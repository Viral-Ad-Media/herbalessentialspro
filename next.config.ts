import type { NextConfig } from "next";

/**
 * Sitemap URLs the old WordPress site (core, Yoast and Rank Math) published. Search Console and
 * crawlers still request them, so each one is sent permanently to the single Next.js sitemap.
 */
const LEGACY_SITEMAPS = [
  "/sitemap_index.xml",
  "/sitemap-index.xml",
  "/sitemap.xml.gz",
  "/sitemap_index.xml.gz",
  "/wp-sitemap.xml",
  "/wp-sitemap-:rest(.+)\\.xml",
  "/:type(post|page|category|post_tag|tag|author|attachment|local|news|video|image)-sitemap:n(\\d*)\\.xml",
  "/sitemap:n(\\d+)\\.xml",
  "/sitemap",
];

const nextConfig: NextConfig = {
  experimental: {
    // Media uploads go through server actions (3 MB file cap without Vercel Blob).
    serverActions: { bodySizeLimit: "4mb" },
  },
  images: {
    // Vercel bills each generated image variant. Keep a variant for 31 days once it has
    // been made. The default is far shorter, so the same images were regenerated all month.
    minimumCacheTTL: 2678400,
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }],
  },
  async redirects() {
    return LEGACY_SITEMAPS.map((source) => ({ source, destination: "/sitemap.xml", permanent: true }));
  },
  async headers() {
    return [
      {
        // *.vercel.app addresses (production alias and previews) duplicate the real site: keep them
        // out of search results. Canonical tags already point at www.herbalessentialspro.com.
        source: "/:path*",
        has: [{ type: "host", value: "(?<sub>.*)\\.vercel\\.app" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default nextConfig;
