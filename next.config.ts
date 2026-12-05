import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  output: "standalone",
  serverExternalPackages: ["@node-rs/argon2", "sharp"],
  experimental: { serverActions: { bodySizeLimit: "300kb" } },
  images: { unoptimized: true },
};
export default config;
