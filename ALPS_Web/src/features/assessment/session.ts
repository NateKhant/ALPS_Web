// A student's progress through the test, kept in the browser so a reload can resume.
import { IDK, type OptionKey, type PublicItemBank, type ResponseKey, type Scores } from "@/contracts";

export const STORAGE_KEY = "alps-session-v1";
export const MAX_SESSION_AGE_MS = 12 * 60 * 60 * 1000; // discard unfinished sessions older than 12 h

export type Step = "info" | "partA" | "partBIntro" | "partB" | "results";

export type DemographicsDraft = {
  age: string;
  gender: string;
  university: string;
  major: string;
  aiCourse: boolean | null;
  aiFrequency: number | null;
};

/** What is recorded for one Part B item while the student works on it. */
export type ItemState = {
  response?: ResponseKey;
  confidence?: 0 | 1 | null;
  firstResponse?: ResponseKey;
  changes?: number;
  visits?: number;
  timeMs?: number;
  flagged?: boolean;
};

export type Session = {
  step: Step;
  sessionId: string;
  demographics: DemographicsDraft;
  partA: Record<string, number>;
  partAOrder: string[];
  partB: Record<string, ItemState>;
  partBOrder: string[];
  optionOrders: Record<string, OptionKey[]>;
  current: number;
  partBView: "item" | "review";
  timing: {
    clientStartedAt: number;
    infoStart: number;
    partAStart?: number;
    partBIntroStart?: number;
    partBStart?: number;
    hiddenMs: number;
    tabLeaves: number;
  };
  scores?: Scores;
};

const LETTERS: OptionKey[] = ["A", "B", "C"];

export function newSession(sessionId: string, bank: PublicItemBank): Session {
  const now = Date.now();
  return {
    step: "info",
    sessionId,
    demographics: { age: "", gender: "", university: "", major: "", aiCourse: null, aiFrequency: null },
    partA: {},
    partAOrder: shuffle(bank.partA.items.map((i) => i.id)),
    partB: {},
    partBOrder: shuffle(bank.partB.items.map((i) => i.id)),
    optionOrders: Object.fromEntries(bank.partB.items.map((i) => [i.id, shuffle(LETTERS)])),
    current: 0,
    partBView: "item",
    timing: { clientStartedAt: now, infoStart: now, hiddenMs: 0, tabLeaves: 0 },
  };
}

export function loadSession(): Session | null {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (!s || !s.step) return null;
    if (s.timing?.clientStartedAt && Date.now() - s.timing.clientStartedAt > MAX_SESSION_AGE_MS && s.step !== "results") {
      return null;
    }
    return s;
  } catch {
    return null;
  }
}

/** Returns false when the browser refused to store the session (private mode, storage blocked or full).
 *  The test still works then, it just can't resume after a reload. */
export function saveSession(s: Session | null): boolean {
  try {
    if (s) localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    else localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A Part B item is complete when it has an answer, and a confidence rating unless the answer is "I don't know". */
export function isComplete(r: ItemState | undefined): boolean {
  return !!r && !!r.response && (r.response === IDK || r.confidence === 0 || r.confidence === 1);
}
