import { expect, it, vi } from "vitest";
import { getEvents } from "../storage";

it("counts a Cloudflare challenge page without a widget and ignores ordinary 403s", async () => {
  const addListener = vi.fn();
  Object.assign(chrome, { webRequest: { onHeadersReceived: { addListener } } });
  Object.assign(chrome.runtime, { onMessage: { addListener: vi.fn() } });
  await import("../background");
  const receive = addListener.mock.calls[0][0];
  const page = {
    tabId: 1,
    type: "main_frame",
    url: "https://www.npmjs.com/package/web-bot-auth",
    statusCode: 403,
  };
  receive({ ...page, responseHeaders: [{ name: "server", value: "cloudflare" }] });
  receive({ ...page, responseHeaders: [{ name: "cf-mitigated", value: "other" }] });
  const responseHeaders = [{ name: "Cf-Mitigated", value: "challenge" }];
  receive({ ...page, tabId: -1, responseHeaders });
  receive({ ...page, responseHeaders });
  expect(await getEvents()).toMatchObject([
    { site: "www.npmjs.com", captcha_type: "cloudflare", event_type: "seen" },
  ]);
});
