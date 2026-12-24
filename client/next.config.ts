import type { NextConfig } from "next";

const apiUrl = process.env.API_URL;
const apiOrigin = apiUrl ? new URL(apiUrl).origin : undefined;

if (process.env.VERCEL_ENV === "production") {
  if (!apiOrigin?.startsWith("https://") || !process.env.APP_ORIGIN?.startsWith("https://")) {
    throw new Error("Set API_URL and APP_ORIGIN to HTTPS origins in Vercel Production settings.");
  }
}

const config: NextConfig = {
  async rewrites() {
    if (!apiOrigin) return [];

    // Match these paths before the App Router API catch-all.
    return {
      beforeFiles: [
        { source: "/api/auth/callback/:provider", destination: `${apiOrigin}/api/auth/callback/:provider` },
        { source: "/api/auth/jwks", destination: `${apiOrigin}/api/auth/jwks` },
        { source: "/webhooks/stripe", destination: `${apiOrigin}/webhooks/stripe` },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default config;
