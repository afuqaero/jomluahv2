import assert from "node:assert/strict";
import test from "node:test";
import { fetchNeonAuthJwt } from "../app/lib/serverAuthToken.ts";

test("server auth uses Neon JWT response header, not the opaque session token", async () => {
  let requestUrl: string | undefined;
  let requestCookie: string | null | undefined;
  const result = await fetchNeonAuthJwt({
    baseUrl: "https://auth.example.test/neondb/auth",
    cookieHeader: "__Secure-neon-auth.session_token=session-cookie",
    fetchImpl: async (input, init) => {
      const request = new Request(input, init);
      requestUrl = request.url;
      requestCookie = request.headers.get("cookie");
      return new Response(JSON.stringify({ session: { token: "opaque-session-token" } }), {
        status: 200,
        headers: { "set-auth-jwt": "header.jwt.token", "content-type": "application/json" },
      });
    },
  });

  assert.equal(result, "header.jwt.token");
  assert.equal(requestUrl, "https://auth.example.test/neondb/auth/get-session");
  assert.equal(requestCookie, "__Secure-neon-auth.session_token=session-cookie");
});

test("server auth fails closed when Neon does not return a JWT header", async () => {
  const result = await fetchNeonAuthJwt({
    baseUrl: "https://auth.example.test/neondb/auth",
    cookieHeader: "__Secure-neon-auth.session_token=session-cookie",
    fetchImpl: async () => new Response(JSON.stringify({ session: { token: "opaque-session-token" } }), { status: 200 }),
  });

  assert.equal(result, null);
});
