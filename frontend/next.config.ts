import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "via.placeholder.com",
      },
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
  // Use Turbopack for faster, often more memory-efficient dev cycles in v16
  turbopack: {
    root: __dirname,
  },
  outputFileTracingRoot: __dirname,
  productionBrowserSourceMaps: false,
  experimental: {
    serverSourceMaps: false,
    // Prevents preloading all page modules into memory on startup
    preloadEntriesOnStart: false,
    // Reduces Webpack's max memory usage during compilation
    webpackMemoryOptimizations: true,
    // (Optional) If build memory is still high, consider this
    // webpackBuildWorker: true,
  },
  // If memory remains high, disable the persistent cache entirely
  webpack: (config, { dev }) => {
    if (dev) {
      config.cache = false;
    }
    return config;
  },
};

export default nextConfig;
