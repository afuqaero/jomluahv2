import { createClient } from "@neondatabase/neon-js";
import { headers } from "next/headers";
import { auth } from "./auth/server";
import { fetchNeonAuthJwt } from "./serverAuthToken";

const dataApiUrl = process.env.NEON_DATA_API_URL;

export async function createRouteNeonClient() {
  const { data: session, error: sessionError } = await auth.getSession({
    query: { disableCookieCache: "true" },
  });
  // Better Auth's session token is an opaque session identifier. The Data API
  // requires the short-lived JWT returned by Neon Auth's get-session response.
  // Forward the request cookie so this route uses the same session the browser
  // just established after sign-in.
  const requestHeaders = await headers();
  const accessToken = await fetchNeonAuthJwt({
    baseUrl: process.env.NEON_AUTH_BASE_URL,
    cookieHeader: requestHeaders.get("cookie"),
    origin: requestHeaders.get("origin"),
  });
  const dataClient = createClient({
    dataApi: {
      url: dataApiUrl ?? "https://placeholder.invalid/rest/v1",
      getToken: async () => accessToken,
    },
  });

  return {
    auth: {
      async getUser() {
        return {
          data: { user: session?.user ?? null },
          error: sessionError ?? (accessToken ? null : new Error("Neon Auth did not return a Data API JWT.")),
        };
      },
    },
    from: dataClient.from.bind(dataClient),
    rpc: dataClient.rpc.bind(dataClient),
  };
}
