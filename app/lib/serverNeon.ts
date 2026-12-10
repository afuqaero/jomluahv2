import { createClient } from "@neondatabase/neon-js";
import { auth } from "./auth/server";

const dataApiUrl = process.env.NEON_DATA_API_URL;

export async function createRouteNeonClient() {
  const [{ data: session, error: sessionError }, accessTokenResult] = await Promise.all([
    auth.getSession(),
    // Neon Data API requires the JWT returned by get-access-token. The
    // Better Auth token() endpoint returns the session token, which is not
    // interchangeable with the Data API JWT.
    auth.getAccessToken({ useAccountCookie: true }),
  ]);

  const accessToken = accessTokenResult.data?.accessToken ?? null;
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
          error: sessionError ?? null,
        };
      },
    },
    from: dataClient.from.bind(dataClient),
    rpc: dataClient.rpc.bind(dataClient),
  };
}
