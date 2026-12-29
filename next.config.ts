import type { NextConfig } from "next";

// Client-side routes served by the single-page app (src/app/page.tsx).
// Rewriting them to "/" keeps deep links like /admin or /properties working
// on refresh in every environment instead of returning a 404.
const SPA_ROUTES = [
  "/admin",
  "/admin-login",
  "/properties",
  "/properties/:path*",
  "/cities",
  "/cities/:path*",
  "/about",
  "/contact",
  "/login",
  "/register",
  "/post-property",
  "/edit-property",
  "/favorites",
  "/dashboard",
  "/owner",
  "/tenant",
];

const nextConfig: NextConfig = {
  // Plain output is the recommended setting for Vercel deployments.
  // For local production serving use `npm run build` then `npm start`.
  typescript: {
    ignoreBuildErrors: false,
  },
  reactStrictMode: false,
  // Keep native/driver packages out of the server bundle so they load their
  // own runtime assets on Vercel's serverless functions.
  serverExternalPackages: ["@prisma/client", "@libsql/client", "@prisma/adapter-libsql"],
  async rewrites() {
    return SPA_ROUTES.map((source) => ({ source, destination: "/" }));
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
