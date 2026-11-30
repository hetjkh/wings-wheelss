import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Assets under /public/images are already ready WebP (and logos/SVG).
    // Skip /_next/image so first visits never wait on on-demand AVIF/WebP encodes.
    unoptimized: true,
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
