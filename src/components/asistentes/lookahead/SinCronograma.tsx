import Link from "next/link";
import { CalendarRange } from "lucide-react";
import { B2BPanel } from "@/components/b2b";
import { botonSecundarioClase } from "./estilos";

/** Estado vacío honesto: sin cronograma no hay lookahead, y se explica cómo cargarlo. */
export function SinCronograma({ proyectoId, importador }: { proyectoId: string; importador: React.ReactNode }) {
  return (
    <B2BPanel relleno="amplio" vacio className="space-y-4">
      <CalendarRange size={22} className="text-[var(--text-muted)]" aria-hidden />
      <div>
        <p className="font-display text-titulo font-semibold text-[var(--text-primary)]">Esta obra todavía no tiene cronograma</p>
        <p className="mt-2 max-w-2xl text-cuerpo leading-relaxed text-[var(--text-secondary)]">
          El lookahead parte de las actividades con fecha de inicio y término. Hoy no hay ninguna cargada, así que no se puede calcular qué está listo, qué tiene restricciones ni qué está bloqueado, y no se inventa un resultado.
        </p>
      </div>
      <ol className="max-w-2xl list-decimal space-y-2 pl-5 text-cuerpo leading-relaxed text-[var(--text-secondary)]">
        <li>
          Crea o edita el cronograma en <strong className="text-[var(--text-primary)]">Programación</strong> (actividades, duraciones y predecesoras), o
        </li>
        <li>importa el programa que ya tienes en Primavera P6 o MS Project exportado a Excel, con el botón de abajo.</li>
        <li>Para que se crucen compras y consultas de diseño, vincula cada actividad a su partida del presupuesto.</li>
      </ol>
      <div className="flex flex-col gap-2 @md:flex-row">
        <Link href={`/dashboard/proyectos/${proyectoId}/programacion`} className={botonSecundarioClase}>
          Ir a Programación
        </Link>
      </div>
      {importador}
    </B2BPanel>
  );
}
