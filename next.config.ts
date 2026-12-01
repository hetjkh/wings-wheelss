import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Prebuilt lossless variants: responsive delivery without runtime re-encoding.
    loader: "custom",
    loaderFile: "./app/components/responsive-image-loader.ts",
    deviceSizes: [640, 768, 960, 1200, 1600, 1920, 2560, 3840],
    imageSizes: [32, 64, 96, 128, 256, 320, 480],
    qualities: [75, 92, 95, 100],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "wwtravels.net",
        pathname: "/uploads/**",
      },
      {
        protocol: "https",
        hostname: "www.wwtravels.net",
        pathname: "/uploads/**",
      },
      {
        protocol: "http",
        hostname: "localhost",
        port: "3000",
        pathname: "/uploads/**",
      },
      {
        protocol: "http",
        hostname: "127.0.0.1",
        port: "3000",
        pathname: "/uploads/**",
      },
    ],
  },
  async headers() {
    const cache = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];
    return [
      { source: "/:path*.mp4", headers: cache },
      { source: "/:path*.webm", headers: cache },
      { source: "/images/:path*", headers: cache },
      { source: "/brands/:path*", headers: cache },
      { source: "/_next/static/:path*", headers: cache },
    ];
  },
};

export default nextConfig;
