// Next.js calls this when a page or route crashes on the server outside our own error handling.
import type { Instrumentation } from "next";

export const onRequestError: Instrumentation.onRequestError = async (error, request) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { logError } = await import("@/server/logger");
  logError(`${request.method} ${request.path}`, error);
};
