import type { Metadata } from "next";
import { AsistenteNormativo } from "@/components/ia/AsistenteNormativo";

export const metadata: Metadata = {
  title: "Asistente IA Normativo",
  description:
    "Consulta normativa chilena de ingeniería y construcción: RIC, OGUC, NCh, RIDAA y prevención.",
};

export default function AsistenteNormativoPage() {
  return <AsistenteNormativo />;
}
