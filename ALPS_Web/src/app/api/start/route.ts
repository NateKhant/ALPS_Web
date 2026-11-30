import { api } from "@/contracts";
import { route } from "@/server/http";
import { startSession } from "@/server/services/sessions";

export const POST = route(api.startSession, (_input, { request }) => startSession(request.headers.get("user-agent")));
