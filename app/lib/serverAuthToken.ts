type FetchImpl = typeof fetch;

/**
 * Neon Auth keeps the browser session id and the Data API JWT separate.
 * The session endpoint returns the short-lived JWT in a response header; the
 * JSON session token is only an opaque Better Auth session identifier.
 */
export async function fetchNeonAuthJwt({
  baseUrl,
  cookieHeader,
  origin,
  fetchImpl = fetch,
}: {
  baseUrl: string | undefined;
  cookieHeader: string | null;
  origin?: string | null;
  fetchImpl?: FetchImpl;
}): Promise<string | null> {
  if (!baseUrl || !cookieHeader) return null;

  const url = new URL("get-session", baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`);
  const requestHeaders = new Headers({
    Cookie: cookieHeader,
    "x-neon-auth-proxy": "nextjs",
  });
  if (origin) requestHeaders.set("Origin", origin);

  try {
    const response = await fetchImpl(url, {
      method: "GET",
      headers: requestHeaders,
      cache: "no-store",
    });
    if (!response.ok) return null;
    return response.headers.get("set-auth-jwt")?.trim() || null;
  } catch {
    return null;
  }
}
