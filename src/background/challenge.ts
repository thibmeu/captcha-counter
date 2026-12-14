// draft-authors-httpbis-challenge-problem-detail-00 uses a placeholder type.
export const challengeType = "https://todo.example/challenge-required";

function members(value: string) {
  // Split structured fields only outside strings (including display strings).
  return value.match(/(?:[^",]|"(?:[^"\\]|\\["\\])*")+/g)?.map((s) => s.trim()) ?? [];
}

function stringValue(value: string) {
  return /^"([\x20-\x21\x23-\x5b\x5d-\x7e]|\\["\\])*"$/.test(value)
    ? (JSON.parse(value) as string)
    : undefined;
}

export function parseChallenge(headers: chrome.webRequest.HttpHeader[]) {
  let required = false;
  let instance: string | undefined;
  const resolved: string[] = [];
  for (const { name, value } of headers) {
    if (!value) continue;
    switch (name.toLowerCase()) {
      case "problem-details":
        for (const member of members(value)) {
          if (member.startsWith("type=")) required = stringValue(member.slice(5)) === challengeType;
          if (member.startsWith("instance=")) instance = stringValue(member.slice(9));
        }
        break;
      case "problem-resolved":
        for (const member of members(value)) {
          const id = stringValue(member);
          if (id) resolved.push(id);
        }
    }
  }
  return { required, instance, resolved };
}

type Pending = { scope: string; id: string; expires: number };
let queue = Promise.resolve();

// Serialize only challenge responses. Session storage survives MV3 worker suspension.
export function correlate(
  scope: string,
  { required, instance, resolved }: ReturnType<typeof parseChallenge>,
  count: (type: "seen" | "success") => void,
) {
  if (!instance && !resolved.length) {
    if (required) count("seen");
    return;
  }
  queue = queue
    .then(async () => {
      const { pending = [] } = (await chrome.storage.session.get("pending")) as {
        pending?: Pending[];
      };
      const now = Date.now();
      const active = pending.filter((p) => {
        if (p.expires <= now) return false;
        if (p.scope !== scope || !resolved.includes(p.id)) return true;
        count("success");
        return false;
      });
      if (required && !active.some((p) => p.scope === scope && p.id === instance)) {
        count("seen");
        if (instance && instance.length <= 2048)
          active.push({ scope, id: instance, expires: now + 600000 });
      }
      await chrome.storage.session.set({ pending: active.slice(-256) });
    })
    .catch(console.error);
  return queue;
}
