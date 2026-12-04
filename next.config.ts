import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  outputFileTracingExcludes: {
    "/**": ["./DA/**", "./EC/**"],
  },
};

export default nextConfig;
