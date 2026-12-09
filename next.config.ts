import type { NextConfig } from "next";

// PAGES_EXPORT=1 builds a static demo for GitHub Pages (no order API).
const pages = process.env.PAGES_EXPORT === "1";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  ...(pages
    ? {
        output: "export",
        basePath: "/my_portfolio",
        trailingSlash: true,
        images: { unoptimized: true },
        env: { NEXT_PUBLIC_DEMO: "1", NEXT_PUBLIC_BASE_PATH: "/my_portfolio" },
      }
    : {}),
};

export default nextConfig;
