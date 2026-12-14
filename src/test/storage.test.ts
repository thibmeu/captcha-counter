import { it, expect } from "vitest";
import { appendEvent, clearEvents, getEvents } from "../storage";
import { computeStats } from "../popup/stats";
import type { CaptchaEvent } from "../types";

it("keeps simultaneous events and legacy history in both breakdowns, then resets only counters", async () => {
  const old: CaptchaEvent = {
    id: "old",
    site: "a.test",
    captcha_type: "recaptcha",
    event_type: "success",
    timestamp: 1,
  };
  await chrome.storage.local.set({
    captcha_events: [old, { ...old, captcha_type: "bogus" }],
    popup_range: "today",
  });
  await Promise.all([
    appendEvent({ ...old, id: "a", timestamp: 3, captcha_type: "hcaptcha", event_type: "clicked" }),
    appendEvent({ ...old, id: "b", timestamp: 2, site: "b.test", event_type: "seen" }),
  ]);
  const events = await getEvents();
  expect(events.map((e) => e.id).sort()).toEqual(["a", "b", "old"]);
  const { providers, sites } = computeStats(events);
  expect(providers.get("recaptcha")).toEqual({ seen: 1, clicked: 0, success: 1, failure: 0 });
  expect(sites.get("a.test")).toEqual({ seen: 0, clicked: 1, success: 1, failure: 0 });
  await clearEvents();
  expect(await chrome.storage.local.get(null)).toEqual({ popup_range: "today" });
});
