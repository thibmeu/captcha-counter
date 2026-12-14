import { providers, type CaptchaEvent } from "../types";

// Independent keys avoid lost updates across tabs and rewriting the entire history.
export function appendEvent(event: CaptchaEvent) {
  return chrome.storage.local.set({ [`event:${event.id}`]: event });
}

export async function getEvents(): Promise<CaptchaEvent[]> {
  const data = await chrome.storage.local.get(null);
  const events = (data.captcha_events as CaptchaEvent[] | undefined) ?? [];
  for (const [key, value] of Object.entries(data)) {
    if (key.startsWith("event:")) events.push(value as CaptchaEvent);
  }
  return events.filter(
    (e) =>
      e &&
      Object.hasOwn(providers, e.captcha_type) &&
      ["seen", "clicked", "success", "failure"].includes(e.event_type),
  );
}

export async function clearEvents() {
  await chrome.storage.session.remove(["pending"]);
  const keys = await chrome.storage.local.getKeys();
  await chrome.storage.local.remove(
    keys.filter((k) => k === "captcha_events" || k.startsWith("event:")),
  );
}
