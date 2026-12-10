import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The floating dev badge sits on top of the mobile tab bar; keep the UI clean.
  devIndicators: false,
};

export default nextConfig;
