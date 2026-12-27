import { createInternalNeonAuth } from "@neondatabase/auth";
import { BetterAuthReactAdapter } from "@neondatabase/auth/react/adapters";
import { createClient } from "@neondatabase/neon-js";

const neonBaseUrl = process.env.NEXT_PUBLIC_NEON_URL;

if (!neonBaseUrl) {
  console.warn(
    "NEXT_PUBLIC_NEON_URL is missing. Neon requests will fail until it is configured."
  );
}

// Pin browser auth to our same-origin proxy. The SDK's automatic URL
// discovery can pick up an unrelated Better Auth URL from the deployment
// environment, producing a misleading HTTP 404 during getSession().
const authBaseUrl =
  typeof window !== "undefined"
    ? `${window.location.origin}/api/auth`
    : "http://localhost/api/auth";
const authRuntime = createInternalNeonAuth(authBaseUrl, {
  adapter: BetterAuthReactAdapter(),
});
const authClient = authRuntime.adapter;

function getDataApiUrl(baseUrl: string) {
  const url = new URL(baseUrl);

  // Accept either the Neon endpoint (`...neon.tech/neondb`) or the full
  // Data API endpoint (`...apirest.../neondb/rest/v1`). This keeps Vercel
  // configuration compatible with the URL copied from Neon’s dashboard.
  if (url.hostname.split(".").includes("apirest") || url.pathname.endsWith("/rest/v1")) {
    return url.toString().replace(/\/$/, "");
  }

  const labels = url.hostname.split(".");
  labels.splice(1, 0, "apirest");
  url.hostname = labels.join(".");
  url.pathname = `${url.pathname.replace(/\/$/, "")}/rest/v1`;
  return url.toString();
}

function isJwtToken(token: string | null): token is string {
  const segments = token?.split(".") ?? [];
  return segments.length === 3 && segments.every(Boolean);
}

async function fetchBrowserAuthJwt() {
  if (typeof window === "undefined") return null;

  try {
    // The proxy's cached session response contains Better Auth's opaque
    // session id. Bypass that cache so Neon Auth returns the Data API JWT in
    // the set-auth-jwt response header.
    const response = await fetch(`${window.location.origin}/api/auth/get-session?disableCookieCache=true`, {
      cache: "no-store",
      credentials: "include",
    });
    if (!response.ok) return null;
    const jwt = response.headers.get("set-auth-jwt")?.trim() ?? null;
    return isJwtToken(jwt) ? jwt : null;
  } catch {
    return null;
  }
}

async function requestAccessToken() {
  // Prefer the SDK token when it is already a real JWT. A cached get-session
  // response can otherwise expose the opaque session id, which the Data API
  // rejects with "not a valid JWT encoding".
  try {
    const sdkToken = await authRuntime.getJWTToken();
    if (isJwtToken(sdkToken)) return sdkToken;
  } catch {
    // Fall through to a fresh session request below.
  }
  return fetchBrowserAuthJwt();
}

// Every Data API query asks for a token. Without a cache each query costs an extra
// session round trip, which made pages with many chats take 20+ seconds to open.
const TOKEN_EXPIRY_MARGIN_MS = 60_000;
let cachedToken: { value: string; expiresAt: number } | null = null;
let pendingToken: Promise<string | null> | null = null;

function clearAccessToken() {
  cachedToken = null;
  pendingToken = null;
}

function tokenExpiry(token: string) {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(payload)) as { exp?: number };
    return typeof exp === "number" ? exp * 1000 : 0;
  } catch {
    return 0;
  }
}

async function getAccessToken(): Promise<string | null> {
  if (cachedToken && cachedToken.expiresAt - TOKEN_EXPIRY_MARGIN_MS > Date.now()) return cachedToken.value;
  if (pendingToken) return pendingToken;

  const request = requestAccessToken().then((token) => {
    // A sign-in or sign-out during the request makes this result stale.
    if (pendingToken === request) {
      cachedToken = token ? { value: token, expiresAt: tokenExpiry(token) } : null;
    }
    return token;
  }).finally(() => {
    if (pendingToken === request) pendingToken = null;
  });
  pendingToken = request;
  return request;
}

const dataClient = createClient({
  dataApi: {
    url: neonBaseUrl
      ? getDataApiUrl(neonBaseUrl)
      : "https://placeholder.invalid/rest/v1",
    getToken: getAccessToken,
  },
});

export async function syncPendingProfile(user: { id: string; email: string }) {
  if (typeof window === "undefined") return;

  const raw = localStorage.getItem("jl_pending_profile");
  if (!raw) return;

  try {
    const pending = JSON.parse(raw) as {
      email?: string;
      full_name?: string;
      student_id?: string;
    };
    if (pending.email?.toLowerCase() !== user.email.toLowerCase()) return;

    const { error } = await dataClient.from("profiles").upsert({
      id: user.id,
      email: user.email,
      full_name: pending.full_name?.trim() || null,
      student_id: pending.student_id?.trim() || null,
    });
    if (!error) localStorage.removeItem("jl_pending_profile");
  } catch {
    localStorage.removeItem("jl_pending_profile");
  }
}

async function getCompatibleSession() {
  const { data, error } = await authClient.getSession();
  if (error || !data?.user) {
    clearAccessToken();
    return { data: { session: null }, error: error ?? null };
  }

  const accessToken = await getAccessToken();
  return {
    data: {
      session: {
        ...data.session,
        user: data.user,
        access_token: accessToken ?? "",
      },
    },
    error: null,
  };
}

export const neon = {
  auth: {
    async signUp({
      email,
      password,
      options,
    }: {
      email: string;
      password: string;
      options?: {
        emailRedirectTo?: string;
        data?: { full_name?: string; student_id?: string };
      };
    }) {
      clearAccessToken();
      const result = await authClient.signUp.email({
        email,
        password,
        name: options?.data?.full_name?.trim() || email,
        callbackURL: options?.emailRedirectTo,
      });
      clearAccessToken();
      if (result.error) return { data: null, error: result.error };
      const session = await getCompatibleSession();
      return {
        data: {
          user: result.data?.user ?? session.data.session?.user ?? null,
          session: session.data.session,
        },
        error: null,
      };
    },

    async signInWithPassword({ email, password }: { email: string; password: string }) {
      clearAccessToken();
      const result = await authClient.signIn.email({ email, password });
      clearAccessToken();
      if (result.error) return { data: { user: null, session: null }, error: result.error };
      const session = await getCompatibleSession();
      return {
        data: {
          user: session.data.session?.user ?? result.data?.user ?? null,
          session: session.data.session,
        },
        error: session.error,
      };
    },

    async signInWithGoogle({
      callbackURL,
      newUserCallbackURL,
      errorCallbackURL,
    }: {
      callbackURL?: string;
      newUserCallbackURL?: string;
      errorCallbackURL?: string;
    } = {}) {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: callbackURL ?? (typeof window !== "undefined" ? `${window.location.origin}/onboarding` : "/onboarding"),
        newUserCallbackURL,
        errorCallbackURL,
      });
      return result;
    },

    async linkGoogle({ callbackURL, errorCallbackURL }: { callbackURL?: string; errorCallbackURL?: string } = {}) {
      return authClient.linkSocial({
        provider: "google",
        callbackURL: callbackURL ?? (typeof window !== "undefined" ? window.location.href : "/chat"),
        errorCallbackURL,
      });
    },

    async listAccounts() {
      return authClient.listAccounts();
    },

    async setPassword({ newPassword }: { newPassword: string }) {
      // Neon exposes Better Auth's authenticated set-password endpoint at
      // runtime, but this beta SDK does not include it in its client types yet.
      const setPassword = (authClient as unknown as {
        setPassword: (input: { newPassword: string }) => Promise<{
          data: { status: boolean } | null;
          error: { message?: string } | null;
        }>;
      }).setPassword;
      return setPassword({ newPassword });
    },

    async requestPasswordReset({ email, redirectTo }: { email: string; redirectTo: string }) {
      const requestPasswordReset = (authClient as unknown as {
        requestPasswordReset: (input: { email: string; redirectTo: string }) => Promise<{
          data: unknown;
          error: { message?: string } | null;
        }>;
      }).requestPasswordReset;
      return requestPasswordReset({ email, redirectTo });
    },

    async resetPassword({ newPassword, token }: { newPassword: string; token: string }) {
      const resetPassword = (authClient as unknown as {
        resetPassword: (input: { newPassword: string; token: string }) => Promise<{
          data: unknown;
          error: { message?: string } | null;
        }>;
      }).resetPassword;
      return resetPassword({ newPassword, token });
    },

    getSession: getCompatibleSession,

    async getUser() {
      const { data, error } = await getCompatibleSession();
      return { data: { user: data.session?.user ?? null }, error };
    },

    async signOut() {
      clearAccessToken();
      const { data, error } = await authClient.signOut();
      clearAccessToken();
      return { data, error };
    },
  },

  from: dataClient.from.bind(dataClient),
};
