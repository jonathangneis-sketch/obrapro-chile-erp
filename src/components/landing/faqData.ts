/**
 * Preguntas frecuentes de la landing — UNA sola fuente.
 *
 * `FAQ.tsx` (lo que se ve en pantalla) y el JSON-LD `FAQPage` de `page.tsx`
 * leen de este arreglo. Google exige que el marcado estructurado coincida con
 * el contenido visible; antes eran dos listas distintas y se desincronizaban.
 *
 * Reglas de redacción (SPEC de contenido honesto): nada de SII integrado, de
 * uptime/SLA, de backups, de firma avanzada ni de plazos de implementación que
 * no se puedan verificar. Si una función está "en desarrollo", se dice.
 */

export interface FaqItem {
  q: string;
  a: string;
}

export const FAQS: readonly FaqItem[] = [
  {
    q: "¿Qué diferencia a ObraPro de un ERP administrativo?",
    a: "Un ERP administrativo parte en la factura. ObraPro parte en la obra: cubica, arma el presupuesto con cierre financiero, programa el Gantt, registra el avance en terreno y llega al estado de pago. La ingeniería y el dinero viven en el mismo sistema.",
  },
  {
    q: "¿Cumple con la normativa chilena?",
    a: "ObraPro calcula con los criterios de RIC, RIDAA, DS 66 y NCh 853, y su módulo de personas sigue la legislación laboral chilena (Previred, Libro de Remuneraciones, Ley 21.643). Los resultados de ingeniería son una ayuda de cálculo, en algunos casos de pre-dimensionamiento: los proyectos y memorias siguen requiriendo la firma del profesional habilitado.",
  },
  {
    q: "¿Los estados de pago se conectan con el avance real?",
    a: "Sí. El avance registrado en terreno se encadena a los análisis de precios unitarios (APU) para generar el estado de pago del período, con retenciones y respaldo documental.",
  },
  {
    q: "¿Puedo revisar licitaciones de Mercado Público?",
    a: "Sí, el módulo de licitaciones sirve para llevar tus procesos. La lectura de las bases la haces tú: ObraPro no la interpreta automáticamente. La decisión de ofertar sigue siendo tuya.",
  },
  {
    q: "¿Se integra con Previred o con la factura electrónica del SII?",
    a: "Con Previred y con el Libro de Remuneraciones Electrónico, mediante los archivos que ObraPro genera para que los subas a cada plataforma. La emisión de factura electrónica ante el SII está en desarrollo y todavía no forma parte del producto.",
  },
  {
    q: "¿Cobran por usuario?",
    a: "Depende del plan. El Gratuito es para una persona y Profesional OGUC incluye hasta 3. En el plan Constructora no se cobra por usuario. En todos, los invitados de solo lectura (ITO, mandante y subcontratos) no ocupan cupo.",
  },
  {
    q: "¿Puedo traer mi presupuesto desde una planilla?",
    a: "Sí. Puedes importar las partidas desde una planilla guardada como CSV o escribirlas directamente en la obra.",
  },
  {
    q: "¿Cuánto toma empezar?",
    a: "ObraPro es una aplicación web: no hay servidores que instalar. Puedes crear una cuenta con el plan Gratuito, sin tarjeta. Si quieres verlo con tu equipo, agenda una demo y definimos juntos cómo partir.",
  },
  {
    q: "¿Qué pasa con los datos de mi empresa?",
    a: "Se guardan en la infraestructura de Google Cloud (Firebase), cifrados en tránsito y en reposo. Cada empresa solo accede a sus propios datos y el acceso se controla por rol; ese aislamiento se verifica con pruebas automatizadas sobre las reglas de seguridad. El tratamiento de datos personales se rige por nuestra Política de Privacidad (Ley 21.719).",
  },
] as const;

/** JSON-LD `FAQPage` generado desde la misma lista que se muestra en pantalla. */
export function faqJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
}
