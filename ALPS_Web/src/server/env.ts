// The only place that reads environment variables. See .env.example for what each one does.
import "server-only";
import { z } from "zod";

const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

const schema = z.object({
  ADMIN_PASSWORD: z.preprocess(blankToUndefined, z.string().optional()),
  DATABASE_URL: z.preprocess(blankToUndefined, z.string().default("file:./data/alps.db")),
  DATABASE_AUTH_TOKEN: z.preprocess(blankToUndefined, z.string().optional()),
});

let cached: z.infer<typeof schema> | undefined;

export function env() {
  cached ??= schema.parse(process.env);
  return cached;
}
