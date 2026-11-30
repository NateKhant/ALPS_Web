// Turns an endpoint from the contract into a Next.js route handler.
// It checks the admin password, validates the input, runs the handler and validates the output,
// so the handlers themselves only contain logic.
import "server-only";
import { timingSafeEqual } from "node:crypto";
import type { z } from "zod";
import { ADMIN_PASSWORD_HEADER, type Endpoint } from "@/contracts";
import { env } from "./env";
import { logAccess, logError, logRejected } from "./logger";

/** Throw this from a handler to answer with a specific status and message. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

type Context = { request: Request };
type Result<O> = O extends z.ZodType ? z.input<O> : Response;

export function route<I extends z.ZodType, O extends z.ZodType | null>(
  endpoint: Endpoint<I, O>,
  handler: (input: z.output<I>, context: Context) => Promise<Result<O>>
) {
  return async (request: Request): Promise<Response> => {
    const started = performance.now();
    const { method, path } = endpoint;
    let session: string | undefined; // the session id, when the request carries or creates one
    let response: Response;
    try {
      if (endpoint.auth === "admin" && !isAdmin(request)) throw new ApiError(401, "Wrong or missing password");

      const raw =
        method === "GET"
          ? Object.fromEntries(new URL(request.url).searchParams)
          : await request.json().catch(() => ({}));
      session = sessionIdOf(raw);
      const input = endpoint.input.safeParse(raw ?? {});
      if (!input.success) throw new ApiError(400, describe(input.error));

      const result = await handler(input.data, { request });
      session ??= sessionIdOf(result);
      response = endpoint.output === null ? (result as Response) : Response.json(endpoint.output.parse(result));
    } catch (e) {
      if (e instanceof ApiError) {
        logRejected(method, path, e.status, e.message, { session });
        response = Response.json({ error: e.message }, { status: e.status });
      } else {
        logError(`${method} ${path}`, e, { session });
        response = Response.json({ error: "Something went wrong on the server" }, { status: 500 });
      }
    }
    logAccess(method, path, response.status, performance.now() - started, { session });
    return response;
  };
}

function sessionIdOf(value: unknown) {
  const id = (value as { id?: unknown; sessionId?: unknown } | null)?.id ?? (value as { sessionId?: unknown } | null)?.sessionId;
  return typeof id === "string" && id.length <= 64 ? id : undefined;
}

function isAdmin(request: Request) {
  const expected = env().ADMIN_PASSWORD;
  const given = request.headers.get(ADMIN_PASSWORD_HEADER) ?? "";
  if (!expected || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function describe(error: z.ZodError) {
  const issue = error.issues[0];
  const where = issue.path.join(".");
  return where ? `${where}: ${issue.message}` : issue.message;
}
