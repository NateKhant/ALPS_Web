// Request handlers shared by the local pilot server (Express) and Vercel functions (api/).
// Both pass Node-style (req, res) objects with req.body parsed as JSON.
import { randomUUID, timingSafeEqual } from "node:crypto";
import { db } from "./db.js";
import { validate, score, IDK } from "./scoring.js";
import { constructs, key, partAIds } from "./key.js";

const itemIds = Object.keys(key);

function fail(res, status, error) {
  res.status(status).json({ error });
}

// POST /api/start  -> { id }
export async function start(req, res) {
  if (req.method !== "POST") return fail(res, 405, "POST only");
  try {
    const id = randomUUID();
    const c = await db();
    await c.execute({
      sql: "INSERT INTO responses (id, started_at, user_agent) VALUES (?, ?, ?)",
      args: [id, new Date().toISOString(), String(req.headers["user-agent"] || "").slice(0, 300)],
    });
    res.status(200).json({ id });
  } catch (e) {
    console.error(e);
    fail(res, 500, "Could not start a session");
  }
}

// POST /api/submit { id, payload } -> { scores }
export async function submit(req, res) {
  if (req.method !== "POST") return fail(res, 405, "POST only");
  try {
    const { id, payload } = req.body || {};
    if (typeof id !== "string") return fail(res, 400, "Missing id");
    const c = await db();
    const row = (await c.execute({ sql: "SELECT submitted_at, scores FROM responses WHERE id = ?", args: [id] })).rows[0];
    if (!row) return fail(res, 404, "Unknown session");
    // Already submitted (e.g. double-click or retry after a network error): return the stored result.
    if (row.submitted_at) return res.status(200).json({ scores: JSON.parse(row.scores) });

    const err = validate(payload);
    if (err) return fail(res, 400, err);
    const scores = score(payload.partB);
    await c.execute({
      sql: "UPDATE responses SET submitted_at = ?, payload = ?, scores = ?, total = ? WHERE id = ? AND submitted_at IS NULL",
      args: [new Date().toISOString(), JSON.stringify(payload), JSON.stringify(scores), scores.total, id],
    });
    res.status(200).json({ scores });
  } catch (e) {
    console.error(e);
    fail(res, 500, "Could not save your answers");
  }
}

// ---------- Admin ----------

function authorised(req) {
  const expected = process.env.ADMIN_PASSWORD;
  const given = String(req.headers["x-admin-password"] || "");
  if (!expected || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

// GET /api/admin/stats
export async function adminStats(req, res) {
  if (!authorised(req)) return fail(res, 401, "Wrong or missing password");
  try {
    const c = await db();
    const r = (
      await c.execute(`SELECT COUNT(*) AS started,
                              COUNT(submitted_at) AS completed,
                              MAX(submitted_at) AS last_submitted,
                              AVG(CASE WHEN submitted_at IS NOT NULL THEN total END) AS mean_total
                       FROM responses`)
    ).rows[0];
    const durations = (
      await c.execute("SELECT payload FROM responses WHERE submitted_at IS NOT NULL")
    ).rows
      .map((row) => JSON.parse(row.payload)?.timing?.totalMs)
      .filter((v) => typeof v === "number")
      .sort((a, b) => a - b);
    const median = durations.length ? durations[Math.floor((durations.length - 1) / 2)] : null;
    res.status(200).json({
      started: Number(r.started),
      completed: Number(r.completed),
      lastSubmitted: r.last_submitted,
      meanTotal: r.mean_total == null ? null : Number(r.mean_total),
      maxTotal: itemIds.length,
      medianMinutes: median == null ? null : median / 60000,
    });
  } catch (e) {
    console.error(e);
    fail(res, 500, "Database error");
  }
}

// GET /api/admin/export?format=wide|long  -> CSV (completed submissions only)
export async function adminExport(req, res) {
  if (!authorised(req)) return fail(res, 401, "Wrong or missing password");
  try {
    const format = new URL(req.url, "http://x").searchParams.get("format") === "long" ? "long" : "wide";
    const c = await db();
    const rows = (
      await c.execute(
        "SELECT id, started_at, submitted_at, user_agent, payload, scores FROM responses WHERE submitted_at IS NOT NULL ORDER BY submitted_at"
      )
    ).rows;
    const csv = format === "long" ? toLong(rows) : toWide(rows);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="alps_${format}_${new Date().toISOString().slice(0, 10)}.csv"`);
    res.status(200).send(csv);
  } catch (e) {
    console.error(e);
    fail(res, 500, "Database error");
  }
}

// One row per student.
function toWide(rows) {
  const head = [
    "id", "started_at_server", "submitted_at_server",
    "age", "gender", "university", "major", "ai_course", "ai_frequency",
    "time_info_sec", "time_partA_sec", "time_partB_sec", "time_total_sec",
    "tab_leaves", "time_hidden_sec", "touch_device", "screen_w", "screen_h",
    ...partAIds,
    ...partAIds.map((i) => `${i}_pos`),
  ];
  for (const i of itemIds) {
    head.push(`${i}_resp`, `${i}_score`, `${i}_conf`, `${i}_pos`, `${i}_opt_order`,
      `${i}_first_resp`, `${i}_changes`, `${i}_visits`, `${i}_time_sec`, `${i}_flagged`);
  }
  head.push(...constructs.map((c) => `score_${c.code}`), "score_total", "user_agent");

  const out = [head];
  for (const row of rows) {
    const p = JSON.parse(row.payload);
    const s = JSON.parse(row.scores);
    const d = p.demographics, t = p.timing || {}, dev = p.device || {};
    const line = [
      row.id, row.started_at, row.submitted_at,
      d.age, d.gender, d.university, d.major, d.aiCourse ? 1 : 0, d.aiFrequency,
      sec(t.infoMs), sec(t.partAMs), sec(t.partBMs), sec(t.totalMs),
      t.tabLeaves ?? "", sec(t.hiddenMs), dev.touch ? 1 : 0, dev.screenW ?? "", dev.screenH ?? "",
      ...partAIds.map((i) => p.partA[i]),
      ...partAIds.map((i) => (p.partAOrder || []).indexOf(i) + 1 || ""),
    ];
    for (const i of itemIds) {
      const r = p.partB[i];
      line.push(
        r.response === IDK ? "IDK" : r.response,
        r.response === key[i].answer ? 1 : 0,
        r.response === IDK ? 0 : r.confidence,
        r.position ?? "", r.optionOrder ?? "",
        r.firstResponse === IDK ? "IDK" : r.firstResponse ?? "",
        r.changes ?? "", r.visits ?? "", sec(r.timeMs), r.flagged ? 1 : 0
      );
    }
    line.push(...constructs.map((c) => s.constructs.find((x) => x.code === c.code)?.score ?? ""), s.total, row.user_agent);
    out.push(line);
  }
  return toCsv(out);
}

// One row per student x item (handy for IRT / multilevel models).
function toLong(rows) {
  const out = [["id", "item", "construct", "resp", "score", "idk", "conf", "pos", "opt_order",
    "first_resp", "changes", "visits", "time_sec", "flagged"]];
  for (const row of rows) {
    const p = JSON.parse(row.payload);
    for (const i of itemIds) {
      const r = p.partB[i];
      const idk = r.response === IDK;
      out.push([
        row.id, i, key[i].construct, idk ? "IDK" : r.response, r.response === key[i].answer ? 1 : 0,
        idk ? 1 : 0, idk ? 0 : r.confidence, r.position ?? "", r.optionOrder ?? "",
        r.firstResponse === IDK ? "IDK" : r.firstResponse ?? "", r.changes ?? "", r.visits ?? "",
        sec(r.timeMs), r.flagged ? 1 : 0,
      ]);
    }
  }
  return toCsv(out);
}

function sec(ms) {
  return typeof ms === "number" ? (ms / 1000).toFixed(1) : "";
}

function toCsv(rows) {
  const esc = (v) => {
    const s = v == null ? "" : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  // BOM so Excel opens UTF-8 correctly.
  return "﻿" + rows.map((r) => r.map(esc).join(",")).join("\r\n") + "\r\n";
}
