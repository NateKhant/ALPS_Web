// The API contract: every endpoint the app exposes, with the shape of what goes in and out.
//
// Both sides read this one list:
//   - the server wraps each handler with route() (src/server/http.ts), which checks the
//     password, validates the input and validates the output;
//   - the browser calls callApi() (src/lib/api-client.ts), which is typed from the same schemas.
//
// To add an endpoint:
//   1. describe it here;
//   2. write the logic in src/server/services/;
//   3. add src/app/<path>/route.ts with one line: export const POST = route(api.x, handler).
import { z } from "zod";
import { Scores, Submission } from "./submission";

export type Endpoint<I extends z.ZodType = z.ZodType, O extends z.ZodType | null = z.ZodType | null> = {
  method: "GET" | "POST";
  path: string;
  /** "admin" endpoints need the admin password in the x-admin-password header. */
  auth: "public" | "admin";
  /** JSON body for POST, query string for GET. */
  input: I;
  /** JSON response, or null when the endpoint returns a file. */
  output: O;
};

function endpoint<I extends z.ZodType, O extends z.ZodType | null>(e: Endpoint<I, O>) {
  return e;
}

export const ADMIN_PASSWORD_HEADER = "x-admin-password";

/** Every failed request answers with this body and a 4xx/5xx status. */
export const ApiErrorBody = z.object({ error: z.string() });

export const AdminStats = z.object({
  started: z.number(),
  completed: z.number(),
  lastSubmitted: z.string().nullable(),
  meanTotal: z.number().nullable(),
  maxTotal: z.number(),
  medianMinutes: z.number().nullable(),
});
export type AdminStats = z.infer<typeof AdminStats>;

export const api = {
  /** Creates an anonymous session when the student presses Start. */
  startSession: endpoint({
    method: "POST",
    path: "/api/start",
    auth: "public",
    input: z.object({}),
    output: z.object({ id: z.string().min(1) }),
  }),

  /** Saves a finished test and returns the scores. Sending it twice returns the stored scores. */
  submitSession: endpoint({
    method: "POST",
    path: "/api/submit",
    auth: "public",
    input: z.object({ id: z.string().min(1), payload: Submission }),
    output: z.object({ scores: Scores }),
  }),

  /** A browser reports an error it ran into, so it can be found in error.log. */
  reportClientError: endpoint({
    method: "POST",
    path: "/api/client-error",
    auth: "public",
    input: z.object({
      message: z.string().max(1000),
      stack: z.string().max(4000).nullish(),
      page: z.string().max(300).nullish(),
      sessionId: z.string().max(64).nullish(),
    }),
    output: z.object({ ok: z.literal(true) }),
  }),

  adminStats: endpoint({
    method: "GET",
    path: "/api/admin/stats",
    auth: "admin",
    input: z.object({}),
    output: AdminStats,
  }),

  /** CSV download of completed tests. wide = one row per student, long = one row per student x item. */
  adminExport: endpoint({
    method: "GET",
    path: "/api/admin/export",
    auth: "admin",
    input: z.object({ format: z.enum(["wide", "long"]).default("wide") }),
    output: null,
  }),
};
