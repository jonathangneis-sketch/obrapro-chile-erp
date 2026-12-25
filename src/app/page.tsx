import { Metadata } from "next";
import LandingPage from "./page-client";
import { faqJsonLd } from "@/components/landing/faqData";
import "./landing.css";
import { origenPublicoApp } from "@/lib/utils/appOrigin";

// Ver layout.tsx (18-sep-2026): mismo fallback, mismo motivo — no hardcodear
// un dominio que todavía no se posee.
const siteUrl = origenPublicoApp();

export const metadata: Metadata = {
  title: "ObraPro Chile | ERP para constructoras — de la cubicación al estado de pago",
  description:
    "ERP de construcción para el mercado chileno: cubicación, APU, presupuesto con cierre financiero, programación Gantt, terreno, remuneraciones y estados de pago en un solo sistema.",
  keywords: [
    "erp construccion chile",
    "presupuesto de obra nch 1156",
    "cubicacion por partidas",
    "software presupuestos construccion",
    "carta gantt obra",
    "estados de pago construccion",
    "remuneraciones construccion previred",
  ],
  openGraph: {
    title: "ObraPro Chile | De la cubicación al estado de pago",
    description:
      "Cubicación, presupuesto con cierre financiero, programación Gantt, terreno, remuneraciones y estados de pago en un solo sistema, con la normativa chilena.",
    url: siteUrl,
    siteName: "ObraPro",
    locale: "es_CL",
    type: "website",
  },
};

export default function Page() {
  return (
    <>
      {/* Mismas preguntas que ve el visitante: ver components/landing/faqData.ts */}
      {/* <script> plano (no next/script): así el JSON-LD sale en el HTML del servidor y lo ve el rastreador. */}
      <script
        id="faq-schema"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd()) }}
      />
      <LandingPage />
    </>
  );
}
