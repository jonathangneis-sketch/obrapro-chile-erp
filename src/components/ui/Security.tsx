import { Reveal } from "@/components/landing/Reveal";
import { SectionHeader } from "@/components/landing/SectionHeader";

/**
 * Solo lo verificable en el código y en la infraestructura. Sin cifras de
 * disponibilidad (uptime/SLA), sin "backups diarios" (la recuperación a un
 * punto en el tiempo de Firestore está apagada) y sin sellos de certificación.
 */
const CAPACIDADES = [
  {
    titulo: "Cifrado",
    detalle: "En tránsito y en reposo, en la infraestructura de Google Cloud (Firebase).",
  },
  {
    titulo: "Acceso por rol",
    detalle: "Cada persona ve y edita según el rol que le asigna su empresa.",
  },
  {
    titulo: "Aislamiento entre empresas",
    detalle:
      "Una empresa solo accede a sus propios datos. Se verifica con pruebas automatizadas sobre las reglas de seguridad.",
  },
  {
    titulo: "Datos personales",
    detalle: "El tratamiento se rige por la Política de Privacidad y la Ley 21.719.",
  },
];

export function Security() {
  return (
    <section id="seguridad" className="lp-section lp-section--surface" aria-labelledby="titulo-seguridad">
      <div className="lp-container">
        <SectionHeader
          etiqueta="06 · Seguridad"
          id="titulo-seguridad"
          titulo="Tus presupuestos y contratos, separados de los de otras empresas"
        >
          Esto es lo que podemos afirmar hoy.
        </SectionHeader>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CAPACIDADES.map((c, i) => (
            <Reveal key={c.titulo} delay={i * 0.05} className="h-full">
              <div className="lp-card h-full">
                <h3 className="lp-h3">{c.titulo}</h3>
                <p className="lp-body mt-2">{c.detalle}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
