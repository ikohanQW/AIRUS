import { headers } from "next/headers";
import type { CSSProperties } from "react";
import { Header, Footer } from "@/components/public-shell";
import { Analytics } from "@/components/analytics";
import { directions } from "@/server/public-data";
import { siteSettings } from "@/server/settings";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [settings, items, requestHeaders] = await Promise.all([siteSettings(), directions(), headers()]);
  const nonce = requestHeaders.get("x-airus-nonce") || undefined;
  return <div className="public-site" style={{ "--ink": settings.ink, "--accent": settings.accent } as CSSProperties}>
    <a className="skip-link" href="#main">К содержанию</a>
    <Header settings={settings} directions={items} />
    <main id="main" tabIndex={-1}>{children}</main>
    <Footer settings={settings} directions={items} />
    <Analytics gaId={settings.gaId} metrikaId={settings.metrikaId} nonce={nonce} />
  </div>;
}
