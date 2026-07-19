import type { Metadata } from "next";
export const metadata: Metadata = { title: "Capital Humano" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
