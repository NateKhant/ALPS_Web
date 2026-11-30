// CSV layouts for the data export.
import "server-only";
import { IDK, type Scores, type Submission } from "@/contracts";
import { answerKey, constructs, partAIds, partBIds } from "./item-bank";

export type ResponseRow = {
  id: string;
  started_at: string;
  submitted_at: string;
  user_agent: string | null;
  payload: string;
  scores: string;
  item_bank_version: string | null;
};

type Cell = string | number | null | undefined;
type ItemResponse = Partial<Submission["partB"][string]>;

/** One row per student. */
export function toWideCsv(rows: ResponseRow[]) {
  const head: Cell[] = [
    "id", "started_at_server", "submitted_at_server",
    "age", "gender", "university", "major", "ai_course", "ai_frequency",
    "time_info_sec", "time_partA_sec", "time_partB_sec", "time_total_sec",
    "tab_leaves", "time_hidden_sec", "touch_device", "screen_w", "screen_h",
    ...partAIds,
    ...partAIds.map((i) => `${i}_pos`),
  ];
  for (const i of partBIds) {
    head.push(`${i}_resp`, `${i}_score`, `${i}_conf`, `${i}_pos`, `${i}_opt_order`,
      `${i}_first_resp`, `${i}_changes`, `${i}_visits`, `${i}_time_sec`, `${i}_flagged`);
  }
  head.push(...constructs.map((c) => `score_${c.code}`), "score_total", "user_agent", "item_bank_version");

  const out = [head];
  for (const row of rows) {
    const p: Submission = JSON.parse(row.payload);
    const s: Scores = JSON.parse(row.scores);
    const d = p.demographics, t = p.timing ?? {}, dev = p.device ?? {};
    const line: Cell[] = [
      row.id, row.started_at, row.submitted_at,
      d.age, d.gender, d.university, d.major, d.aiCourse ? 1 : 0, d.aiFrequency,
      sec(t.infoMs), sec(t.partAMs), sec(t.partBMs), sec(t.totalMs),
      t.tabLeaves ?? "", sec(t.hiddenMs), dev.touch ? 1 : 0, dev.screenW ?? "", dev.screenH ?? "",
      ...partAIds.map((i) => p.partA[i]),
      ...partAIds.map((i) => (p.partAOrder ?? []).indexOf(i) + 1 || ""),
    ];
    for (const i of partBIds) line.push(...itemCells(i, p.partB[i]));
    line.push(...constructs.map((c) => s.constructs.find((x) => x.code === c.code)?.score ?? ""), s.total, row.user_agent, row.item_bank_version);
    out.push(line);
  }
  return toCsv(out);
}

/** One row per student x item (handy for IRT / multilevel models). */
export function toLongCsv(rows: ResponseRow[]) {
  const out: Cell[][] = [["id", "item", "construct", "resp", "score", "idk", "conf", "pos", "opt_order",
    "first_resp", "changes", "visits", "time_sec", "flagged"]];
  for (const row of rows) {
    const p: Submission = JSON.parse(row.payload);
    for (const i of partBIds) {
      const [resp, score, conf, ...rest] = itemCells(i, p.partB[i]);
      out.push([row.id, i, answerKey[i].construct, resp, score, resp === "IDK" ? 1 : 0, conf, ...rest]);
    }
  }
  return toCsv(out);
}

/** resp, score, conf, pos, opt_order, first_resp, changes, visits, time_sec, flagged.
 *  Blank when the student's version of the test did not contain this item. */
function itemCells(id: string, r: ItemResponse | undefined): Cell[] {
  if (!r?.response) return ["", "", "", "", "", "", "", "", "", ""];
  const idk = r.response === IDK;
  return [
    idk ? "IDK" : r.response,
    r.response === answerKey[id].answer ? 1 : 0,
    idk ? 0 : r.confidence,
    r.position ?? "", r.optionOrder ?? "",
    r.firstResponse === IDK ? "IDK" : r.firstResponse ?? "",
    r.changes ?? "", r.visits ?? "", sec(r.timeMs), r.flagged ? 1 : 0,
  ];
}

function sec(ms: number | null | undefined) {
  return typeof ms === "number" ? (ms / 1000).toFixed(1) : "";
}

function toCsv(rows: Cell[][]) {
  const esc = (v: Cell) => {
    const s = v == null ? "" : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  // BOM so Excel opens UTF-8 correctly.
  return "﻿" + rows.map((r) => r.map(esc).join(",")).join("\r\n") + "\r\n";
}
