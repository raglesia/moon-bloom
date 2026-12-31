import type { NextConfig } from "next";
const config: NextConfig = {
  distDir:
    process.env.NODE_ENV === "development" &&
    process.env.CHAPTER_PREVIEW === "1"
      ? ".preview"
      : ".next",
  serverExternalPackages: ["@electric-sql/pglite", "postgres", "sharp"],
  images: { unoptimized: true },
  devIndicators: false,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: Object.entries({
          "Cache-Control": "private, no-store",
          "X-Robots-Tag": "noindex, nofollow",
          "Referrer-Policy": "no-referrer",
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy":
            "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
        }).map(([key, value]) => ({ key, value })),
      },
    ];
  },
};
export default config;
