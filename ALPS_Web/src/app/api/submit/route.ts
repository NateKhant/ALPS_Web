import { api } from "@/contracts";
import { route } from "@/server/http";
import { submitSession } from "@/server/services/sessions";

export const POST = route(api.submitSession, ({ id, payload }) => submitSession(id, payload));
