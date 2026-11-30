import { api } from "@/contracts";
import { route } from "@/server/http";
import { getStats } from "@/server/services/admin";

export const dynamic = "force-dynamic";
export const GET = route(api.adminStats, () => getStats());
