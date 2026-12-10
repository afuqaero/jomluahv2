import { createClient } from "@neondatabase/neon-js";
import { auth } from "./auth/server";

const dataApiUrl = process.env.NEON_DATA_API_URL;

export async function createRouteNeonClient() {
  // The session token is the Neon Auth JWT used by the Data API. Request the
  // uncached session so the token is available even when the short-lived
  // session-data cookie only contains the user/session metadata.
  const { data: session, error: sessionError } = await auth.getSession({
    query: { disableCookieCache: "true" },
  });
  const accessToken = session?.session?.token ?? null;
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
