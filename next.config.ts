import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  logging: {
    // Server action arguments include story text and email addresses.
    serverFunctions: false,
    // Invitation paths carry the link token.
    incomingRequests: { ignore: [/^\/g\//] },
  },
  async headers() {
    return [
      {
        source: "/g/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
};

export default nextConfig;
