"use client";

import { useEffect } from "react";
import { api } from "@/contracts";
import { callApi } from "@/lib/api-client";
import { STORAGE_KEY } from "@/features/assessment/session";

const MAX_REPORTS = 5; // per page load, so a repeating error cannot flood the log

/** Sends errors that happen in the browser to the server's error.log. Shows nothing. */
export default function ErrorReporter() {
  useEffect(() => {
    let sent = 0;
    const report = (error: unknown, fallback: string) => {
      if (sent >= MAX_REPORTS) return;
      sent += 1;
      const e = error instanceof Error ? error : null;
      let sessionId: string | undefined;
      try {
        sessionId = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null")?.sessionId;
      } catch {
        /* storage blocked */
      }
      callApi(api.reportClientError, {
        message: (e?.message || fallback || "Unknown error").slice(0, 1000),
        stack: e?.stack?.slice(0, 4000),
        page: location.pathname,
        sessionId,
      }).catch(() => {
        /* offline or server down: nothing more to do */
      });
    };
    const onError = (ev: ErrorEvent) => report(ev.error, ev.message);
    const onRejection = (ev: PromiseRejectionEvent) => report(ev.reason, String(ev.reason));
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
