import type { Metadata } from "next";
import { ModuleBackBar } from "@/components/kernel/ModuleBackBar";
export const metadata: Metadata = { title: "Reportes" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ModuleBackBar root="/dashboard/reportes" label="Reportes" />
      {children}
    </>
  );
}
