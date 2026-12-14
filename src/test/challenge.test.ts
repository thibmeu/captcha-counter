import { expect, it, vi } from "vitest";
import { correlate, parseChallenge, challengeType } from "../background/challenge";

it("matches opaque IDs exactly once in their original tab and origin, even across redirects", async () => {
  const count = vi.fn();
  const required = parseChallenge([
    {
      name: "Problem-Details",
      value: `title=%"Challenge, Required", type="${challengeType}", instance="/a,b"`,
    },
  ]);
  const resolved = parseChallenge([{ name: "problem-resolved", value: '"other", "/a,b"' }]);
  await correlate("1 example", required, count);
  await correlate("1 example", required, count);
  await correlate("2 example", resolved, count);
  expect(count.mock.calls).toEqual([["seen"]]);
  await correlate("1 example", resolved, count);
  await correlate("1 example", resolved, count);
  expect(count.mock.calls).toEqual([["seen"], ["success"]]);
});

it("ignores lookalike problems and never converts expiry into an outcome", async () => {
  const count = vi.fn();
  const details = (type: string) =>
    parseChallenge([{ name: "Problem-Details", value: `type="${type}", instance="a"` }]);
  await correlate("scope", details(challengeType + "-other"), count);
  await correlate("scope", details(challengeType), count);
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 601000);
  await correlate("scope", parseChallenge([{ name: "Problem-Resolved", value: '"a"' }]), count);
  vi.restoreAllMocks();
  expect(count.mock.calls).toEqual([["seen"]]);
});
