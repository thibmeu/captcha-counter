import { providers, type CaptchaEvent } from "../types";
import { getEvents, clearEvents } from "../storage";
import { computeStats, type Counts } from "./stats";

type Range = "all" | "today" | "7d" | "30d";

function filterByRange(events: CaptchaEvent[], range: Range): CaptchaEvent[] {
  if (range === "all") return events;
  const now = Date.now();
  let cutoff: number;
  if (range === "today") {
    const d = new Date();
    cutoff = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  } else if (range === "7d") {
    cutoff = now - 7 * 24 * 60 * 60 * 1000;
  } else {
    cutoff = now - 30 * 24 * 60 * 60 * 1000;
  }
  return events.filter((e) => e.timestamp >= cutoff);
}

function renderStats(events: CaptchaEvent[]) {
  const container = document.getElementById("stats")!;
  container.replaceChildren();
  if (!events.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "No CAPTCHAs in this period";
    container.append(empty);
    return;
  }
  function row(name: string, counts?: Counts) {
    const row = document.createElement("div");
    row.className = counts ? "stat-row" : "section-sep";
    const label = document.createElement("span");
    label.className = counts ? "stat-name" : "sep-label";
    label.textContent = name;
    row.append(label);
    for (const [key, title] of Object.entries({
      seen: "Seen",
      clicked: "Clicked",
      success: "Solved",
      failure: "Failed",
    })) {
      const col = document.createElement("span");
      col.className = counts ? "stat-count " + key : "col-label";
      col.textContent = counts ? String(counts[key as keyof Counts]) : title;
      row.append(col);
    }
    container.append(row);
  }
  const stats = computeStats(events);
  row("By provider");
  for (const [key, counts] of stats.providers) row(providers[key], counts);
  row("By site");
  const total = (c: Counts) => c.seen + c.clicked + c.success + c.failure;
  const top = [...stats.sites].sort((a, b) => total(b[1]) - total(a[1])).slice(0, 5);
  for (const [site, counts] of top) row(site, counts);
}

async function main() {
  const range = document.getElementById("range") as HTMLSelectElement;
  range.value = ((await chrome.storage.local.get("popup_range")).popup_range as string) ?? "all";
  async function refresh() {
    renderStats(filterByRange(await getEvents(), range.value as Range));
  }
  chrome.storage.local.onChanged.addListener(refresh);
  range.addEventListener("change", () => chrome.storage.local.set({ popup_range: range.value }));
  document.getElementById("reset")!.addEventListener("click", () => {
    if (confirm("Delete all recorded data? This cannot be undone.")) void clearEvents();
  });
  await refresh();
}

main();

document.getElementById("open-options")?.addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});
