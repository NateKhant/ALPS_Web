import { api } from "@/contracts";
import { route } from "@/server/http";
import { logClientError } from "@/server/logger";

export const POST = route(api.reportClientError, async ({ message, stack, page, sessionId }, { request }) => {
  logClientError(message, { page, session: sessionId, ua: request.headers.get("user-agent") }, stack);
  return { ok: true as const };
});
