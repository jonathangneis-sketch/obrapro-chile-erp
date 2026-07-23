import type { Metadata } from "next";
import { ModuleBackBar } from "@/components/kernel/ModuleBackBar";
export const metadata: Metadata = { title: "Legal" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ModuleBackBar root="/dashboard/legal" label="Legal" skip={["/permisos-dom"]} />
      {children}
    </>
  );
}
