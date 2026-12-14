/**
 * The canonical production address. Vercel serves the site on www.herbalessentialspro.com and
 * 308-redirects the bare domain to it, so every sitemap, canonical and Open Graph URL must use www.
 */
export const PRODUCTION_URL = "https://www.herbalessentialspro.com";

/**
 * NEXT_PUBLIC_SITE_URL can override the address (e.g. for a staging domain), but a *.vercel.app
 * host or the bare domain that redirects is never used: either would point search engines at URLs
 * that redirect or that duplicate the real site. VERCEL_URL is deliberately not consulted.
 */
function canonicalSiteUrl(raw: string | undefined) {
  const value = raw?.trim();
  if (!value) return PRODUCTION_URL;
  try {
    const u = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (u.hostname.endsWith(".vercel.app")) return PRODUCTION_URL;
    if (u.hostname === "herbalessentialspro.com") return PRODUCTION_URL;
    return `${u.protocol}//${u.host}`;
  } catch {
    return PRODUCTION_URL;
  }
}

export const SITE = {
  name: "Herbal Essentials Pro",
  tagline: "Herbal teas & natural wellness",
  description:
    "Honest, practical guides to herbal teas, essential oils and natural wellness: benefits, brewing tips and safety notes.",
  url: canonicalSiteUrl(process.env.NEXT_PUBLIC_SITE_URL),
};

/** Default share image (1200x630) for pages without their own cover image. */
export const DEFAULT_SHARE_IMAGE = {
  url: "/og-image.png",
  width: 1200,
  height: 630,
  alt: "Herbal Essentials Pro: herbal teas & natural wellness",
};

/** Absolute URL on the canonical host for a site path such as "/blog". */
export const absoluteUrl = (path = "/") => new URL(path, SITE.url).toString();

/**
 * A post's canonical URL: its own address unless an editor set a custom one. A custom URL on the
 * bare domain or a *.vercel.app host is moved to the canonical host so it never points at a redirect.
 */
export function canonicalFor(custom: string | null | undefined, path: string) {
  const value = custom?.trim();
  if (!value) return absoluteUrl(path);
  try {
    const u = new URL(value, SITE.url);
    if (u.hostname === "herbalessentialspro.com" || u.hostname === "www.herbalessentialspro.com" || u.hostname.endsWith(".vercel.app")) {
      return absoluteUrl(u.pathname + u.search);
    }
    return u.toString();
  } catch {
    return absoluteUrl(path);
  }
}
