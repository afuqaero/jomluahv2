import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        // connect-src must allow the Neon Data API (browser reads of chats, diary
        // and the private key vault). img-src needs data: for journal photos.
        { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https://*.neon.tech wss://*.neon.tech; worker-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests" },
      ],
    }];
  },
  experimental: {
    agentUpgrade: "security",
    // Tree-shake phosphor-icons automatically — huge icon library, many unused exports.
    // This cuts the JS bundle per page and speeds up both dev compilation and production.
    optimizePackageImports: ["@phosphor-icons/react"],
  },
};

export default nextConfig;
