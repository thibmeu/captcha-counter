import { getEvents, clearEvents } from "../storage";
import { toCSV, formatSummary } from "./csv";

function download(content: string, filename: string): void {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Init ──────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  let events = await getEvents();

  const summary = document.getElementById("summary")!;
  const exportBtn = document.getElementById("export") as HTMLButtonElement;
  const clearBtn = document.getElementById("clear") as HTMLButtonElement;

  function refresh() {
    summary.textContent = formatSummary(events);
    exportBtn.disabled = clearBtn.disabled = events.length === 0;
  }
  refresh();
  chrome.storage.local.onChanged.addListener(async () => {
    events = await getEvents();
    refresh();
  });

  exportBtn.addEventListener("click", () => {
    const date = new Date().toISOString().slice(0, 10);
    download(toCSV(events.sort((a, b) => a.timestamp - b.timestamp)), `captcha-events-${date}.csv`);
  });

  clearBtn.addEventListener("click", async () => {
    if (!confirm(`Delete all ${events.length} events? This cannot be undone.`)) return;
    await clearEvents();
  });
}

main();
