import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  logging: {
    // Server action arguments include story text and email addresses.
    serverFunctions: false,
    // Invitation paths carry the link token.
    incomingRequests: { ignore: [/^\/g\//, /^\/b\//, /^\/desk\/join\//] },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Stops another site from framing a page to steal a click.
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        source: "/g/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      {
        source: "/b/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      {
        source: "/desk/join/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
};

export default nextConfig;
