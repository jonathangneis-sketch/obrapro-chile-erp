import type { Metadata } from "next";
import { FlujoFirma } from "@/components/firma/FlujoFirma";

/** Destino PÚBLICO del QR de firma. `portal-theme`: claro y legible al sol. */
export const metadata: Metadata = {
  title: "Firmar registro de prevención",
  robots: { index: false, follow: false },
  // El enlace es la llave para firmar: no se filtra al abrir otra página.
  referrer: "no-referrer",
};

export default async function FirmaPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <main className="portal-theme min-h-dvh pb-[env(safe-area-inset-bottom)] font-sans">
      <FlujoFirma token={token} />
    </main>
  );
}
