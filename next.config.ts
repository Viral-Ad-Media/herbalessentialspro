import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Media uploads go through server actions (3 MB file cap without Vercel Blob).
    serverActions: { bodySizeLimit: "4mb" },
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }],
  },
};

export default nextConfig;
