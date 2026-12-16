import { auth } from "../../../lib/auth/server";
import { rejectUntrustedOrigin } from "../../../lib/apiSecurity";

const handler = auth.handler();
async function guarded(request: Request, method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH", context: unknown) {
  const originResponse = rejectUntrustedOrigin(request);
  if (originResponse) return originResponse;
  return handler[method](request, context as never);
}
export const GET = (request: Request, context: unknown) => guarded(request, "GET", context);
export const POST = (request: Request, context: unknown) => guarded(request, "POST", context);
export const PUT = (request: Request, context: unknown) => guarded(request, "PUT", context);
export const DELETE = (request: Request, context: unknown) => guarded(request, "DELETE", context);
export const PATCH = (request: Request, context: unknown) => guarded(request, "PATCH", context);
