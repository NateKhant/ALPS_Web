// Starting a test and saving a finished one.
import "server-only";
import { randomUUID } from "node:crypto";
import type { Scores, Submission } from "@/contracts";
import { db } from "../db";
import { ApiError } from "../http";
import { itemBank } from "../item-bank";
import { missingItem, score } from "../scoring";

export async function startSession(userAgent: string | null) {
  const id = randomUUID();
  const c = await db();
  await c.execute({
    sql: "INSERT INTO responses (id, started_at, user_agent, item_bank_version) VALUES (?, ?, ?, ?)",
    args: [id, new Date().toISOString(), (userAgent ?? "").slice(0, 300), itemBank.version],
  });
  return { id };
}

export async function submitSession(id: string, payload: Submission): Promise<{ scores: Scores }> {
  const c = await db();
  const row = (await c.execute({ sql: "SELECT submitted_at, scores FROM responses WHERE id = ?", args: [id] })).rows[0];
  if (!row) throw new ApiError(404, "Unknown session");
  // Already submitted (e.g. double-click or retry after a network error): return the stored result.
  if (row.submitted_at) return { scores: JSON.parse(String(row.scores)) };

  const missing = missingItem(payload);
  if (missing) throw new ApiError(400, missing);

  const scores = score(payload.partB);
  await c.execute({
    sql: `UPDATE responses SET submitted_at = ?, payload = ?, scores = ?, total = ?, item_bank_version = ?
          WHERE id = ? AND submitted_at IS NULL`,
    args: [new Date().toISOString(), JSON.stringify(payload), JSON.stringify(scores), scores.total, itemBank.version, id],
  });
  return { scores };
}
