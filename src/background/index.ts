import { appendEvent } from "../storage";
import { providers, type CaptchaType, type EventType } from "../types";
import { correlate, parseChallenge, challengeType } from "./challenge";

let resetTimer: ReturnType<typeof setTimeout>;
function icon(state: "idle" | "success" | "failure") {
  const path = Object.fromEntries(
    [16, 32, 48, 128].map((size) => [size, `icons/${state}-${size}.png`]),
  );
  void chrome.action.setIcon({ path });
}

function record(site: string, captcha_type: CaptchaType, event_type: EventType) {
  void appendEvent({
    id: crypto.randomUUID(),
    site,
    captcha_type,
    event_type,
    timestamp: Date.now(),
  }).catch(console.error);
  if (event_type === "success" || event_type === "failure") {
    icon(event_type);
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => icon("idle"), 3000);
  }
}

chrome.runtime.onMessage.addListener((message, sender) => {
  if (!sender.url || !sender.tab || !message) return;
  const { hostname, origin } = new URL(sender.url);
  if (message.type === "problem" && message.problemType === challengeType) {
    void correlate(
      `${sender.tab.id} ${origin}`,
      {
        required: true,
        instance: typeof message.instance === "string" ? message.instance : undefined,
        resolved: [],
      },
      (type) => record(hostname, "http", type),
    );
    return;
  }
  const { captcha_type, event_type } = message;
  if (
    message.type === "CAPTCHA_EVENT" &&
    Object.hasOwn(providers, captcha_type) &&
    ["seen", "clicked", "success", "failure"].includes(event_type)
  )
    record(hostname, captcha_type, event_type);
});

chrome.webRequest.onHeadersReceived.addListener(
  ({ tabId, url, statusCode, responseHeaders: headers = [] }) => {
    if (tabId < 0) return;
    if (
      headers.some(
        ({ name, value }) =>
          name.toLowerCase() === "cf-mitigated" && value?.trim().toLowerCase() === "challenge",
      )
    ) {
      record(new URL(url).hostname, "cloudflare", "seen");
      return;
    }
    const challenge = parseChallenge(headers);
    if (challenge.required || challenge.resolved.length) {
      const { origin, hostname } = new URL(url);
      void correlate(`${tabId} ${origin}`, challenge, (type) => record(hostname, "http", type));
    } else if (
      statusCode === 429 &&
      headers.some((h) => h.name.toLowerCase() === "x-kpsdk-r" && h.value)
    ) {
      record(new URL(url).hostname, "kasada", "seen");
    }
  },
  { urls: ["http://*/*", "https://*/*"], types: ["main_frame", "sub_frame", "xmlhttprequest"] },
  ["responseHeaders"],
);
