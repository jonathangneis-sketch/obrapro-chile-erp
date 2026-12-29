"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { usePlanCompartido } from "@/contexts/SubscriptionContext";
import { HREF_PLANES } from "@/config/navegacion";
import {
  mensajeModuloNoIncluido,
  planIncluyeModulo,
  type ModuloPlan,
} from "@/lib/domain/billing/moduloAcceso";

/** Clave de permisos de la ruta → módulo del plan que la cubre. */
const MODULO_PLAN_DE_RUTA: Record<string, ModuloPlan> = {
  rrhh: "rrhh",
  finanzas: "finanzas",
  abastecimiento: "abastecimiento",
  activos: "activos",
  reportes: "bi",
};

/**
 * Aviso sobre las pantallas de un módulo que el plan no incluye. No bloquea:
 * los datos ya registrados se siguen viendo (ver `moduloAcceso.ts`). Sin esto,
 * con el plan gratis Capital Humano parecía una falla ("No se pudieron
 * verificar los vencimientos") y nadie explicaba que faltaba contratarlo.
 */
/**
 * Pantallas de una obra que guardan datos de un módulo pagado: por la ruta
 * pertenecen a "proyectos", así que se reconocen aparte.
 */
const MODULO_PLAN_DE_OBRA: ReadonlyArray<[RegExp, ModuloPlan]> = [
  [/^\/dashboard\/proyectos\/[^/]+\/(compras|abastecimiento|ejecucion\/subcontratos)(\/|$)/, "abastecimiento"],
  [/^\/dashboard\/proyectos\/[^/]+\/ejecucion\/rrhh(\/|$)/, "rrhh"],
];

/** Módulo del plan que cubre una ruta del panel; undefined = no depende del plan. */
export function moduloPlanDeRuta(modulo: string | null, ruta = ""): ModuloPlan | undefined {
  return (
    MODULO_PLAN_DE_OBRA.find(([patron]) => patron.test(ruta))?.[1] ??
    (modulo ? MODULO_PLAN_DE_RUTA[modulo] : undefined)
  );
}

export function AvisoPlanModulo({ modulo, ruta = "" }: { modulo: string | null; ruta?: string }) {
  const { plan, loading } = usePlanCompartido();
  const moduloPlan = moduloPlanDeRuta(modulo, ruta);
  if (loading || !moduloPlan || planIncluyeModulo(plan, moduloPlan)) return null;

  return (
    <div
      role="status"
      data-testid="aviso-plan-modulo"
      className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-3 @xl:px-6"
    >
      <p className="flex min-w-0 flex-1 basis-64 items-start gap-2 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
        <Lock size={15} className="mt-0.5 shrink-0 text-[var(--primary)]" aria-hidden />
        {mensajeModuloNoIncluido(moduloPlan)}
      </p>
      <Link
        href={HREF_PLANES}
        className="inline-flex min-h-10 shrink-0 items-center border border-[var(--text-primary)] bg-[var(--text-primary)] px-4 text-[12px] font-bold text-[var(--bg-surface)] hover:opacity-90"
      >
        Ver planes
      </Link>
    </div>
  );
}
