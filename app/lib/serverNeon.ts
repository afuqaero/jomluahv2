import { createClient } from "@neondatabase/neon-js";
import { auth } from "./auth/server";

const dataApiUrl = process.env.NEON_DATA_API_URL;

export async function createRouteNeonClient() {
  const { data: session, error: sessionError } = await auth.getSession({
    query: { disableCookieCache: "true" },
  });
  // Better Auth's session token is an opaque session identifier. The Data API
  // requires the short-lived JWT returned by Neon Auth's access-token endpoint.
  const { data: accessTokenData, error: accessTokenError } =
    await auth.getAccessToken({ useAccountCookie: true });
  const accessToken = accessTokenData?.accessToken ?? null;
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
          error: sessionError ?? accessTokenError ?? null,
        };
      },
    },
    from: dataClient.from.bind(dataClient),
    rpc: dataClient.rpc.bind(dataClient),
  };
}
