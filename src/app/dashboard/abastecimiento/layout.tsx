import type { Metadata } from "next";
import { ModuleBackBar } from "@/components/kernel/ModuleBackBar";
export const metadata: Metadata = { title: "Abastecimiento" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ModuleBackBar
        root="/dashboard/abastecimiento"
        label="Abastecimiento"
        skip={["/ordenes-compra"]}
      />
      {children}
    </>
  );
}
