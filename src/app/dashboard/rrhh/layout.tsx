import type { Metadata } from "next";
import { ModuleBackBar } from "@/components/kernel/ModuleBackBar";

export const metadata: Metadata = { title: "Recursos Humanos" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ModuleBackBar root="/dashboard/rrhh" label="Recursos Humanos" skip={["/trabajadores/"]} />
      {children}
    </>
  );
}
