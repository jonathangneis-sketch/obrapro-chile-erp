import type { Metadata } from "next";
import { ModuleBackBar } from "@/components/kernel/ModuleBackBar";
export const metadata: Metadata = { title: "Configuración" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ModuleBackBar root="/dashboard/configuracion" label="Configuración" />
      {children}
    </>
  );
}
