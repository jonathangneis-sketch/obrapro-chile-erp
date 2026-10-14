import type { ResumenLookahead } from "@/lib/domain/asistentes/lookahead/tipos";
import { num } from "./util";

interface Cifra {
  etiqueta: string;
  valor: number;
  nota?: string;
  enfasis?: boolean;
}

/** Cifras del resumen. Todas vienen del motor; ninguna se calcula aquí. */
export function CifrasLookahead({ resumen, ejecutarYa }: { resumen: ResumenLookahead; ejecutarYa: number }) {
  const cifras: Cifra[] = [
    { etiqueta: "En la ventana", valor: resumen.actividadesEnVentana },
    { etiqueta: "Listas", valor: resumen.lista, nota: "sin restricciones registradas" },
    { etiqueta: "Con restricción", valor: resumen.con_restriccion },
    { etiqueta: "Bloqueadas", valor: resumen.bloqueada, enfasis: resumen.bloqueada > 0 },
    { etiqueta: "Pueden ejecutarse ya", valor: ejecutarYa, nota: "listas y en la 1.ª semana" },
    { etiqueta: "En riesgo de no llegar", valor: resumen.restriccionesEnRiesgo, nota: `de ${num(resumen.restriccionesAbiertas)} restricciones abiertas`, enfasis: resumen.restriccionesEnRiesgo > 0 },
  ];
  return (
    <dl className="grid grid-cols-2 gap-px border border-[var(--border-default)] bg-[var(--border-default)] @2xl:grid-cols-3 @5xl:grid-cols-6">
      {cifras.map((c) => (
        <div key={c.etiqueta} className="min-w-0 bg-[var(--bg-surface)] p-3">
          <dt className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">{c.etiqueta}</dt>
          <dd className={`mt-1 font-mono text-2xl text-[var(--text-primary)] ${c.enfasis ? "font-extrabold underline decoration-2 underline-offset-4" : "font-bold"}`}>{num(c.valor)}</dd>
          {c.nota ? <p className="mt-0.5 text-[10px] leading-snug text-[var(--text-muted)]">{c.nota}</p> : null}
        </div>
      ))}
    </dl>
  );
}
