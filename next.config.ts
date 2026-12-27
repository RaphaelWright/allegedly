import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Server action arguments include story text and email addresses.
  logging: { serverFunctions: false },
};

export default nextConfig;
