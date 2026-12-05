import { connection } from "next/server";
import type { Metadata } from "next";
import "@fontsource-variable/manrope";
import "@fontsource-variable/golos-text";
import "@/styles/globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || "http://localhost:3000"),
  icons: { icon: "/images/mark.svg" },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await connection();
  return <html lang="ru"><body>{children}</body></html>;
}
