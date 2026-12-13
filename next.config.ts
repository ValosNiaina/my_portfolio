import type { NextConfig } from "next";

// PAGES_EXPORT=1 builds a static demo for GitHub Pages (no order API).
const pages = process.env.PAGES_EXPORT === "1";

const nextConfig: NextConfig = {
  // image decoders loaded at runtime on the server (WebAssembly / CommonJS)
  serverExternalPackages: ["heic-decode", "libheif-js", "decode-bmp", "decode-ico"],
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
    : {
        // share-card fonts are read from disk at runtime
        outputFileTracingIncludes: { "/api/og": ["./assets/fonts/*.woff"], "/api/quote": ["./assets/fonts/*.ttf"], "/api/admin/quotes/**": ["./assets/fonts/*.ttf"] },
        // Security headers (served by Vercel; static exports can't set headers)
        async headers() {
          return [
            {
              source: "/:path*",
              headers: [
                { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                { key: "X-Content-Type-Options", value: "nosniff" },
                { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
              ],
            },
            {
              source: "/admin/:path*",
              headers: [
                { key: "X-Robots-Tag", value: "noindex, nofollow" },
                { key: "X-Frame-Options", value: "DENY" },
              ],
            },
          ];
        },
      }),
};

export default nextConfig;
