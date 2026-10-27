import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Copiloto IA",
  description:
    "Consulta el presupuesto, el avance, los RDIs y los pagos de la obra con el Copiloto IA de ObraPro.",
};

export default function CopilotoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
