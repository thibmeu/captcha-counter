import type { CaptchaEvent, CaptchaType, EventType } from "../types";

export type Counts = Record<EventType, number>;

export function computeStats(events: CaptchaEvent[]) {
  const providers = new Map<CaptchaType, Counts>();
  const sites = new Map<string, Counts>();
  function count<K extends string>(map: Map<K, Counts>, key: K, type: EventType) {
    const counts = map.get(key) ?? { seen: 0, clicked: 0, success: 0, failure: 0 };
    counts[type]++;
    map.set(key, counts);
  }
  for (const event of events) {
    count(providers, event.captcha_type, event.event_type);
    count(sites, event.site, event.event_type);
  }
  return { providers, sites };
}
