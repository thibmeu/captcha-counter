import { expect, it } from "vitest";
import { toCSV, formatSummary } from "../options/csv";

it("keeps CSV columns intact for quoted sites and exports new event names with UTC dates", () => {
  const events = [
    { id: "id", site: 'a,"b"', captcha_type: "http", event_type: "seen", timestamp: 0 },
  ] as const;
  expect(toCSV([...events])).toBe(
    'id,site,captcha_type,event_type,timestamp,date\r\n"id","a,""b""","http","seen",0,"1970-01-01T00:00:00.000Z"',
  );
  expect(formatSummary([...events])).toMatch(/^1 event recorded/);
});
