import type { Metadata, Viewport } from "next";
import { Poppins, Bad_Script } from "next/font/google";
import "./globals.css";
import "./content.css";
import { DEFAULT_SHARE_IMAGE, SITE } from "@/lib/site";
import { getSettings } from "@/lib/settings";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});
const badScript = Bad_Script({ variable: "--font-bad-script", subsets: ["latin"], weight: "400" });

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    metadataBase: new URL(SITE.url),
    title: { default: `${s.blogname} | ${s.blogdescription}`, template: `%s | ${s.blogname}` },
    description: SITE.description,
    openGraph: { siteName: s.blogname, type: "website", images: [DEFAULT_SHARE_IMAGE] },
    twitter: { card: "summary_large_image", images: [DEFAULT_SHARE_IMAGE] },
  };
}

export const viewport: Viewport = { themeColor: "#236622" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${poppins.variable} ${badScript.variable} font-sans antialiased`}>{children}</body>
    </html>
  );
}
