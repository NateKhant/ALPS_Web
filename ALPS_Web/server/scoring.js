// Validation and scoring of a submission. Runs on the server only (uses the answer key).
import { constructs, key, partAIds } from "./key.js";

export const IDK = "D"; // "I don't know" is always option D in the item bank

const GENDERS = ["female", "male", "non-binary", "prefer-not-to-say"];
const FREQUENCIES = [1, 2, 3, 4, 5]; // 1 Never ... 5 Daily

/** Returns an error string, or null if the payload is complete and valid. */
export function validate(p) {
  if (!p || typeof p !== "object") return "Missing payload";
  const d = p.demographics || {};
  const age = Number(d.age);
  if (!Number.isInteger(age) || age < 15 || age > 99) return "Invalid age";
  if (!GENDERS.includes(d.gender)) return "Invalid gender";
  if (!str(d.university) || !str(d.major)) return "Missing university or major";
  if (typeof d.aiCourse !== "boolean") return "Missing AI course answer";
  if (!FREQUENCIES.includes(d.aiFrequency)) return "Invalid AI use frequency";

  const a = p.partA || {};
  for (const id of partAIds) {
    if (![1, 2, 3, 4, 5].includes(a[id])) return `Part A item ${id} not answered`;
  }

  const b = p.partB || {};
  for (const id of Object.keys(key)) {
    const r = b[id];
    if (!r || !["A", "B", "C", "D"].includes(r.response)) return `Part B item ${id} not answered`;
    if (r.response !== IDK && ![0, 1].includes(r.confidence)) return `Part B item ${id} missing confidence`;
  }
  return null;
}

/** Per-construct raw scores. Correct = 1; wrong or "I don't know" = 0. */
export function score(partB) {
  const byConstruct = Object.fromEntries(
    constructs.map((c) => [c.code, { code: c.code, name: c.name, score: 0, max: 0 }])
  );
  for (const [id, k] of Object.entries(key)) {
    const c = byConstruct[k.construct];
    c.max += 1;
    if (partB[id].response === k.answer) c.score += 1;
  }
  const list = constructs.map((c) => byConstruct[c.code]);
  const total = list.reduce((s, c) => s + c.score, 0);
  const max = list.reduce((s, c) => s + c.max, 0);
  return { constructs: list, total, max };
}

function str(v) {
  return typeof v === "string" && v.trim().length > 0 && v.length <= 200;
}
