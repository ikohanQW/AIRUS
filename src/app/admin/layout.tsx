import type { Metadata } from "next";
import "@/styles/admin.css";
export const metadata: Metadata = {
  title: "Управление сайтом | Аирус", robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="admin-root">{children}</div>;
}
