// Scoring of a submission. Server only (uses the answer key).
import "server-only";
import type { Scores, Submission } from "@/contracts";
import { answerKey, constructs, partAIds, partBIds } from "./item-bank";

/** Returns an error message, or null when every item in the bank has an answer. */
export function missingItem(p: Submission): string | null {
  for (const id of partAIds) if (p.partA[id] == null) return `Part A item ${id} not answered`;
  for (const id of partBIds) if (!p.partB[id]) return `Part B item ${id} not answered`;
  return null;
}

/** Per-construct raw scores. Correct = 1; wrong or "I don't know" = 0. */
export function score(partB: Submission["partB"]): Scores {
  const list = constructs.map((c) => ({ code: c.code, name: c.name, score: 0, max: 0 }));
  const byCode = Object.fromEntries(list.map((c) => [c.code, c]));
  for (const id of partBIds) {
    const c = byCode[answerKey[id].construct];
    c.max += 1;
    if (partB[id].response === answerKey[id].answer) c.score += 1;
  }
  return {
    constructs: list,
    total: list.reduce((s, c) => s + c.score, 0),
    max: list.reduce((s, c) => s + c.max, 0),
  };
}
