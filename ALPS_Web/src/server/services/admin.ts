// What the admin page shows and downloads.
import "server-only";
import type { AdminStats } from "@/contracts";
import { toLongCsv, toWideCsv, type ResponseRow } from "../csv";
import { db } from "../db";
import { partBIds } from "../item-bank";

export async function getStats(): Promise<AdminStats> {
  const c = await db();
  const r = (
    await c.execute(`SELECT COUNT(*) AS started,
                            COUNT(submitted_at) AS completed,
                            MAX(submitted_at) AS last_submitted,
                            AVG(CASE WHEN submitted_at IS NOT NULL THEN total END) AS mean_total
                     FROM responses`)
  ).rows[0];
  const durations = (await c.execute("SELECT payload FROM responses WHERE submitted_at IS NOT NULL")).rows
    .map((row) => JSON.parse(String(row.payload))?.timing?.totalMs)
    .filter((v): v is number => typeof v === "number")
    .sort((a, b) => a - b);
  const median = durations.length ? durations[Math.floor((durations.length - 1) / 2)] : null;
  return {
    started: Number(r.started),
    completed: Number(r.completed),
    lastSubmitted: r.last_submitted == null ? null : String(r.last_submitted),
    meanTotal: r.mean_total == null ? null : Number(r.mean_total),
    maxTotal: partBIds.length,
    medianMinutes: median == null ? null : median / 60000,
  };
}

/** CSV of completed submissions, as a file download. */
export async function exportCsv(format: "wide" | "long"): Promise<Response> {
  const c = await db();
  const rows = (
    await c.execute(
      `SELECT id, started_at, submitted_at, user_agent, payload, scores, item_bank_version
       FROM responses WHERE submitted_at IS NOT NULL ORDER BY submitted_at`
    )
  ).rows as unknown as ResponseRow[];
  const csv = format === "long" ? toLongCsv(rows) : toWideCsv(rows);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="alps_${format}_${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
