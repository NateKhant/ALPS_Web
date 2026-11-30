// Small helpers shared by the pages.

export const STORAGE_KEY = "alps-session-v1";
export const MAX_SESSION_AGE_MS = 12 * 60 * 60 * 1000; // discard unfinished sessions older than 12 h

export function loadSession() {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!s || !s.step) return null;
    if (s.timing?.clientStartedAt && Date.now() - s.timing.clientStartedAt > MAX_SESSION_AGE_MS && s.step !== "results") {
      return null;
    }
    return s;
  } catch {
    return null;
  }
}

export function saveSession(s) {
  try {
    if (s) localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* private mode / storage blocked: the test still works, it just can't resume after a reload */
  }
}

export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export async function postJson(url, body) {
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || `Server error (${r.status})`);
  return data;
}

export const IDK = "D";
export const LETTERS = ["A", "B", "C"];

/** A Part B item is complete when it has an answer, and a confidence rating unless the answer is "I don't know". */
export function isComplete(r) {
  return !!r && !!r.response && (r.response === IDK || r.confidence === 0 || r.confidence === 1);
}
