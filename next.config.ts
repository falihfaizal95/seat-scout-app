import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Profile pictures on the account page. Event artwork uses plain <img>.
    remotePatterns: [
      { protocol: "https", hostname: "img.clerk.com" },
      { protocol: "https", hostname: "images.clerk.dev" },
    ],
  },
};

export default nextConfig;
