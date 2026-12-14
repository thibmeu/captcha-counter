// @vitest-environment happy-dom
import type { CaptchaEvent } from "../types";
import { expect, it, vi } from "vitest";

const send = vi.mocked(
  chrome.runtime.sendMessage as (event: Pick<CaptchaEvent, "captcha_type" | "event_type">) => void,
);

it("counts independent solves, ignores mirrored fields, rotation and resets, and stops polling after removal", async () => {
  await import("../content");
  send.mockClear();
  vi.useFakeTimers();
  const calls = send.mock.calls;
  document.body.innerHTML = `
    <div><textarea name="h-captcha-response"></textarea><textarea id="g-recaptcha-response" name="g-recaptcha-response"></textarea></div>
    <div><textarea name="h-captcha-response"></textarea></div>
    <div><textarea id="g-recaptcha-response-1" name="g-recaptcha-response"></textarea></div>
    <input name="cf-turnstile-response"><div class="grecaptcha-badge"><textarea name="g-recaptcha-response"></textarea></div>`;
  await Promise.resolve();
  const fields = document.querySelectorAll<HTMLInputElement>("input,textarea");
  for (const field of fields) field.value = "secret";
  document.dispatchEvent(new Event("submit"));
  expect(calls).toHaveLength(4);
  vi.advanceTimersByTime(600);
  expect(calls.map(([m]) => m.captcha_type)).toEqual([
    "hcaptcha",
    "hcaptcha",
    "recaptcha",
    "turnstile",
  ]);
  expect(JSON.stringify(calls)).not.toContain("secret");
  for (const value of ["rotated", "", "another"]) {
    fields[0].value = value;
    vi.advanceTimersByTime(300);
  }
  expect(calls.map(([m]) => m.event_type)).toEqual(Array(5).fill("success"));
  document.body.replaceChildren();
  vi.advanceTimersByTime(300);
  expect(vi.getTimerCount()).toBe(0);
  vi.useRealTimers();
});

it("handles delayed iframe URLs and Fastly status changes without counting popups or spoofed hosts", async () => {
  send.mockClear();
  const calls = send.mock.calls;
  await import("../content");
  const frame = document.createElement("iframe");
  document.body.append(frame);
  for (const src of [
    "https://evil.test/?www.google.com/recaptcha/api2/anchor",
    "https://www.google.com/recaptcha/api2/bframe",
    "https://newassets.hcaptcha.com/hcaptcha.html#frame=challenge",
    "https://www.recaptcha.net/recaptcha/api2/anchor",
    "https://newassets.hcaptcha.com/hcaptcha.html#frame=checkbox",
    "https://challenges.cloudflare.com/cdn-cgi/challenge-platform/h/b/turnstile/if/abc",
  ]) {
    frame.src = src;
    await Promise.resolve();
    frame.dispatchEvent(new Event("focusin", { bubbles: true }));
    frame.dispatchEvent(new Event("focusin", { bubbles: true }));
  }
  const fastly = document.createElement("fastly-challenge");
  document.body.append(fastly);
  for (const state of ["error", "error", "started", "complete"]) {
    fastly.dataset.challengeStatus = state;
    await Promise.resolve();
  }
  expect(calls.map(([m]) => [m.captcha_type, m.event_type])).toEqual([
    ["recaptcha", "clicked"],
    ["hcaptcha", "clicked"],
    ["turnstile", "clicked"],
    ["fastly", "failure"],
    ["fastly", "success"],
  ]);
});
