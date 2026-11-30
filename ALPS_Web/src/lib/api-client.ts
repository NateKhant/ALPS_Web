// Calls an endpoint from the contract. Input and output types come from the contract's schemas.
import type { z } from "zod";
import { ADMIN_PASSWORD_HEADER, ApiErrorBody, type Endpoint } from "@/contracts";

export class ApiClientError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

type Options = { adminPassword?: string };

export async function callApi<I extends z.ZodType, O extends z.ZodType | null>(
  endpoint: Endpoint<I, O>,
  input: z.input<I>,
  options: Options = {}
): Promise<O extends z.ZodType ? z.output<O> : Response> {
  const headers: Record<string, string> = {};
  if (options.adminPassword) headers[ADMIN_PASSWORD_HEADER] = options.adminPassword;

  let url = endpoint.path;
  let body: string | undefined;
  if (endpoint.method === "GET") {
    const query = new URLSearchParams(input as Record<string, string>).toString();
    if (query) url += `?${query}`;
  } else {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(input ?? {});
  }

  const response = await fetch(url, { method: endpoint.method, headers, body });
  if (!response.ok) {
    const parsed = ApiErrorBody.safeParse(await response.json().catch(() => null));
    throw new ApiClientError(response.status, parsed.success ? parsed.data.error : `Server error (${response.status})`);
  }
  type Out = O extends z.ZodType ? z.output<O> : Response;
  if (endpoint.output === null) return response as Out;
  return endpoint.output.parse(await response.json()) as Out;
}
