import { Metadata } from "next";
import HighEndLanding from "./page-client";

export const metadata: Metadata = {
  title: "ObraPro Chile | Gana más Licitaciones con Automatización Extrema",
  description:
    "El único ERP para constructoras enfocado en ganar licitaciones. Auditor IA para Mercado Público, Motores Normativos y Control Extremo a Extremo.",
  keywords: [
    "ganar licitaciones construccion",
    "mercado publico constructoras",
    "software licitaciones chile",
    "erp automatizacion obras",
    "auditor IA mercado publico",
    "cubicacion automatica",
    "control de estados de pago",
  ],
  openGraph: {
    title: "ObraPro Chile | El Motor que Gana Licitaciones",
    description:
      "De la licitación en Mercado Público hasta el último Estado de Pago. Ingeniería Normativa, APU automático y control financiero de nivel NASA.",
    url: "https://obrapro.cl",
    siteName: "ObraPro",
    locale: "es_CL",
    type: "website",
  },
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "¿El software cumple con la normativa chilena?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Sí, ObraPro está construido específicamente para la normativa chilena. Incluye motores de cálculo para RIC (eléctrico), RIDAA (sanitario), DS 66 (gas) y NCh 853 (térmico), generando las memorias requeridas por DOM y SEC.",
      },
    },
    {
      "@type": "Question",
      name: "¿Puedo controlar licitaciones de Mercado Público?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Absolutamente. Nuestro Auditor IA analiza las bases de Mercado Público y verifica automáticamente los requisitos de capital, anexos (como el F30) y equipo técnico para evitar que tus ofertas queden inadmisibles.",
      },
    },
    {
      "@type": "Question",
      name: "¿El Plan Freelancer realmente es gratis?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Sí, el Plan Freelancer es 100% gratuito para personas naturales, ideal para ingenieros y arquitectos independientes que necesitan calculadoras normativas y gestión de 1 proyecto activo sin tarjeta de crédito.",
      },
    },
    {
      "@type": "Question",
      name: "¿Se integra con facturación electrónica o SII?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "La integración directa con SII y Factura Electrónica está disponible exclusivamente en nuestro Plan Enterprise, enfocado a constructoras multi-obra y empresas de desarrollo inmobiliario.",
      },
    },
    {
      "@type": "Question",
      name: "¿Los Estados de Pago se conectan con el avance real?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Efectivamente, el avance reportado desde terreno (porcentage de Gantt) se encadena matemáticamente a tus Análisis de Precios Unitarios (APU) para generar automáticamente el Estado de Pago mensual exacto.",
      },
    },
  ],
};

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <HighEndLanding />
    </>
  );
}
