import type { CaptchaType, EventType } from "../types";

function send(captcha_type: CaptchaType, event_type: EventType) {
  void chrome.runtime.sendMessage({ type: "CAPTCHA_EVENT", captcha_type, event_type });
}

function frameProvider(frame: HTMLIFrameElement): CaptchaType | undefined {
  const url = URL.parse(frame.src);
  if (!url || !/^https?:$/.test(url.protocol)) return;
  const { hostname, pathname, hash } = url;
  if (hostname === "challenges.cloudflare.com" && pathname.includes("/turnstile/"))
    return "turnstile";
  if (
    /^(www\.)?(google\.com|recaptcha\.net)$/.test(hostname) &&
    /^\/recaptcha\/(api2|enterprise)\/anchor$/.test(pathname) &&
    url.searchParams.get("size") !== "invisible"
  )
    return "recaptcha";
  if (
    /^(new)?assets\.hcaptcha\.com$/.test(hostname) &&
    pathname.endsWith("/hcaptcha.html") &&
    new URLSearchParams(hash.slice(1)).get("frame") === "checkbox"
  )
    return "hcaptcha";
  if (url.origin === location.origin && /^\/_sec\/cp_challenge\/[^/]+\.html?$/.test(pathname))
    return "akamai";
}

const widgets = new WeakMap<Element, CaptchaType>();
const visible = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      const provider = widgets.get(entry.target);
      if (!provider || !entry.isIntersecting || entry.intersectionRatio < 0.1) continue;
      send(provider, "seen");
      visible.unobserve(entry.target);
    }
  },
  { threshold: 0.1 },
);

const clicked = new WeakSet<Element>();
function focusWidget(target: Element | null) {
  if (!target || clicked.has(target)) return;
  const provider = widgets.get(target);
  if (!provider) return;
  clicked.add(target);
  send(provider, "clicked");
}
document.addEventListener("focusin", (event) => focusWidget(event.target as Element));
window.addEventListener("blur", () => setTimeout(() => focusWidget(document.activeElement), 0));

const fields = new Map<HTMLInputElement | HTMLTextAreaElement, CaptchaType>();
const solved = new WeakSet<Element>();
let timer: number | undefined;

// Page scripts set .value without dispatching input or changing an attribute.
function poll() {
  for (const [field, provider] of fields) {
    if (!field.isConnected) {
      fields.delete(field);
      continue;
    }
    if (!field.value) {
      solved.delete(field);
      continue;
    }
    if (solved.has(field)) continue;
    solved.add(field);
    send(provider, "success");
  }
  if (!fields.size) {
    clearInterval(timer);
    timer = undefined;
  }
}

// Catch forms that navigate away between polls.
document.addEventListener("submit", poll, true);
window.addEventListener("pagehide", poll);

const status = new WeakMap<Element, string>();
const selector =
  'iframe,fastly-challenge,input[name="cf-turnstile-response"],textarea[name="h-captcha-response"],textarea[name="g-recaptcha-response"],textarea[id="g-recaptcha-response"]';

function inspect(el: Element) {
  if (!el.isConnected) return;
  let provider: CaptchaType | undefined;
  if (el instanceof HTMLIFrameElement) {
    provider = frameProvider(el);
  } else if (el.localName === "fastly-challenge") {
    provider = "fastly";
    const next = el.getAttribute("data-challenge-status") ?? "";
    if (status.get(el) !== next) {
      status.set(el, next);
      if (next === "complete" || next === "error")
        send(provider, next === "complete" ? "success" : "failure");
    }
  } else if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    const isTurnstile = el instanceof HTMLInputElement;
    const isHcaptcha = el.name === "h-captcha-response";
    // Ignore hCaptcha's reCAPTCHA compatibility field in either insertion order.
    if (
      !isTurnstile &&
      !isHcaptcha &&
      (el.closest(".grecaptcha-badge") ||
        el.parentElement?.querySelector(':scope > textarea[name="h-captcha-response"]'))
    )
      return;
    if (isHcaptcha) {
      const mirror = el.parentElement?.querySelector<HTMLTextAreaElement>(
        ':scope > textarea[name="g-recaptcha-response"]',
      );
      if (mirror) fields.delete(mirror);
    }
    fields.set(el, isTurnstile ? "turnstile" : isHcaptcha ? "hcaptcha" : "recaptcha");
    timer ??= window.setInterval(poll, 300);
    // Recent Turnstile versions put the iframe inside a closed shadow root.
    const host = el.previousElementSibling;
    if (isTurnstile && host instanceof HTMLElement && chrome.dom?.openOrClosedShadowRoot(host)) {
      el = host;
      provider = "turnstile";
    } else return;
  } else return;
  if (widgets.get(el) === provider) return;
  visible.unobserve(el);
  clicked.delete(el);
  widgets.delete(el);
  if (provider) {
    widgets.set(el, provider);
    visible.observe(el);
  }
}

new MutationObserver((records) => {
  for (const record of records) {
    if (record.type === "attributes") {
      const el = record.target as Element;
      if (el instanceof HTMLIFrameElement || el.localName === "fastly-challenge") inspect(el);
      continue;
    }
    for (const node of record.addedNodes) {
      if (!(node instanceof Element)) continue;
      if (node.matches(selector)) inspect(node);
      if (node.childElementCount) node.querySelectorAll(selector).forEach(inspect);
    }
  }
}).observe(document, {
  subtree: true,
  childList: true,
  attributeFilter: ["src", "data-challenge-status"],
});
document.querySelectorAll(selector).forEach(inspect);

if (document.contentType === "application/problem+json") {
  document.addEventListener("DOMContentLoaded", () => {
    const pre = document.querySelector("pre");
    if (!pre || pre.textContent.length > 65536) return;
    try {
      const problem = JSON.parse(pre.textContent);
      if (typeof problem?.type === "string")
        void chrome.runtime.sendMessage({
          type: "problem",
          problemType: problem.type,
          instance: problem.instance,
        });
    } catch {
      /* The browser may render a JSON viewer. */
    }
  });
}
