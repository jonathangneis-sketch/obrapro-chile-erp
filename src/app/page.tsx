import { Metadata } from "next";
import HighEndLanding from "./page-client";
import Script from "next/script";

// Ver layout.tsx (18-sep-2026): mismo fallback, mismo motivo — no hardcodear
// un dominio que todavía no se posee.
const siteUrl = process.env.NEXT_PUBLIC_APP_URL || "https://obrapro-chile.vercel.app";

export const metadata: Metadata = {
  title: "ObraPro Chile | ERP de Construcción — Cubicación, Presupuesto NCh 1156 y Gantt",
  description:
    "ERP de construcción para el mercado chileno: cubicación por partidas, presupuesto con cierre NCh 1156, programación Gantt y propuesta exportable. Motores normativos RIC, RIDAA, DS 66, NCh 853 y NCh 433.",
  keywords: [
    "erp construccion chile",
    "presupuesto de obra nch 1156",
    "cubicacion por partidas",
    "software presupuestos construccion",
    "carta gantt obra",
    "memoria calculo ric ridaa",
    "estados de pago construccion",
  ],
  openGraph: {
    title: "ObraPro Chile | De la cubicación a la propuesta",
    description:
      "Cubicación, presupuesto con cierre NCh 1156, programación Gantt y propuesta exportable — la cadena completa de una obra en un solo sistema, calculando con la normativa chilena.",
    url: siteUrl,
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
        text: "Sí. El auditor de bases analiza los requisitos de la licitación — capital, anexos como el F30 y equipo técnico — para reducir el riesgo de que tu oferta quede inadmisible.",
      },
    },
    {
      "@type": "Question",
      name: "¿Los Estados de Pago se conectan con el avance real?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Sí. El avance reportado desde terreno se encadena a los Análisis de Precios Unitarios (APU) para generar el Estado de Pago del período, con retenciones y respaldo documental.",
      },
    },
    {
      "@type": "Question",
      name: "¿Se integra con facturación electrónica o SII?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "La integración directa con SII y factura electrónica está en desarrollo y aún no forma parte del producto. Hoy el sistema cubre desde la cubicación hasta el estado de pago y su respaldo documental.",
      },
    },
    {
      "@type": "Question",
      name: "¿Qué diferencia a ObraPro de un ERP administrativo?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Los ERP administrativos parten en la factura. ObraPro parte en la obra: cubica, calcula el presupuesto con cierre NCh 1156, programa el Gantt y genera la propuesta. La ingeniería y el dinero viven en el mismo sistema.",
      },
    },
  ],
};

export default function Page() {
  return (
    <>
      <Script id="faq-schema" type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
        suppressHydrationWarning
      />
      <HighEndLanding />
    </>
  );
}

