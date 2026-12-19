import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  compiler: {
    // Drop console.log/info in production builds (errors/warnings kept for observability).
    removeConsole:
      process.env.NODE_ENV === "production" ? { exclude: ["error", "warn"] } : false,
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
          {
            key: "Content-Security-Policy",
            // 'unsafe-inline' is currently required by Next's inline bootstrap/theme
            // scripts; tighten to nonces if/when the shell is fully dynamic.
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline'",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob:",
              "font-src 'self' data:",
              "connect-src 'self'",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              "frame-ancestors 'none'",
            ].join("; "),
          },
        ],
      },
    ];
  },
  async redirects() {
    // Staff modules moved under /admin in the dashboard build — keep old links working.
    const staff = (segment: string) => ({
      // Constrain :lang to real locales so /api/students/export is untouched.
      source: `/:lang(en|ar)${segment}`,
      destination: `/:lang/admin${segment === "/dashboard" ? "" : segment}`,
      permanent: false,
    });
    return [
      staff("/dashboard"),
      staff("/students"),
      staff("/students/:path*"),
      staff("/applications"),
      staff("/applications/:path*"),
      staff("/audit-logs"),
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
