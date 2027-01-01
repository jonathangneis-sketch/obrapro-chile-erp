import type { Metadata } from "next";
import { BackLink } from "@/components/kernel/BackLink";
export const metadata: Metadata = { title: "Empresa" };

// El módulo Empresa no tiene página índice; sus sub-páginas (documentos,
// perfil, sucursales) retornan al panel principal.
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div data-fila-volver="panel" className="w-full max-w-[1400px] mx-auto px-4 md:px-8 pt-4">
        <BackLink href="/dashboard" label="Volver al Panel" />
      </div>
      {children}
    </>
  );
}
