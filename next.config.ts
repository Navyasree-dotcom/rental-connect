import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Note: no "output": "standalone" — plain output is the recommended
  // setting for Vercel deployments. For local production serving use
  // `npm run build` followed by `npm start` (next start).
  typescript: {
    // The project must typecheck cleanly — errors fail the build.
    ignoreBuildErrors: false,
  },
  reactStrictMode: false,
};

export default nextConfig;
