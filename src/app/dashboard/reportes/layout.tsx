import type { Metadata } from "next";
import { ModuleBackBar } from "@/components/kernel/ModuleBackBar";
export const metadata: Metadata = { title: "Reportes" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* /dashboard/reportes redirige a /reportes/dashboard (índice de facto):
          no mostrar "Volver a Reportes" ahí, rebotaría a sí misma. */}
      <ModuleBackBar
        root="/dashboard/reportes"
        label="Reportes"
        skip={["/reportes/dashboard"]}
      />
      {children}
    </>
  );
}
