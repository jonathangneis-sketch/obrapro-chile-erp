import type { Metadata } from "next";
import { ModuleBackBar } from "@/components/kernel/ModuleBackBar";
export const metadata: Metadata = { title: "Capital Humano" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ModuleBackBar root="/dashboard/rrhh" label="Capital Humano" />
      {children}
    </>
  );
}
