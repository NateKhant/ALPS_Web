import { api } from "@/contracts";
import { route } from "@/server/http";
import { exportCsv } from "@/server/services/admin";

export const dynamic = "force-dynamic";
export const GET = route(api.adminExport, ({ format }) => exportCsv(format));
