import type { Metadata } from "next";
import { VerificarRegistro } from "@/components/firma/VerificarRegistro";

/** Destino PÚBLICO del QR impreso en un registro sellado. */
export const metadata: Metadata = { title: "Verificar registro firmado", robots: { index: false, follow: false } };

export default async function VerificarRegistroPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ c?: string | string[] }>;
}) {
  const [{ id }, { c }] = await Promise.all([params, searchParams]);
  return (
    <main className="portal-theme min-h-dvh pb-[env(safe-area-inset-bottom)] font-sans">
      <VerificarRegistro id={id} codigoInicial={typeof c === "string" ? c : ""} />
    </main>
  );
}
