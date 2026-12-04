/**
 * [INPUT]: Uses the Next.js application and server-side security settings.
 * [OUTPUT]: Sets security headers and retains repository-owned agent instructions.
 * [POS]: Supplies headers shared by HTML and API routes.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { NextConfig } from "next";

const config: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
      ],
    }];
  },
};

export default config;
