import { Metadata } from "next";
import HighEndLanding from "./page-client";

export const metadata: Metadata = {
  title: "ObraPro Chile | Software ERP para Constructoras",
  description: "Controla tu obra en tiempo real. Presupuestos, abastecimiento, ingeniería y RRHH en una sola plataforma en la nube.",
  keywords: ["software constructoras chile", "erp construccion", "control de obras", "programa para constructoras", "ingenieria", "presupuestos", "cubicacion"],
  openGraph: {
    title: "ObraPro Chile | ERP Técnico de la Construcción",
    description: "De la licitación en Mercado Público hasta el último Estado de Pago. Motores normativos, APU y Gantt en un solo lugar.",
    url: "https://obrapro.cl",
    siteName: "ObraPro",
    locale: "es_CL",
    type: "website",
  }
};

export default function Page() {
  return <HighEndLanding />;
}
