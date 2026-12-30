"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { usePlanCompartido } from "@/contexts/SubscriptionContext";
import { HREF_PLANES } from "@/config/navegacion";
import {
  mensajeModuloNoIncluido,
  NOMBRE_MODULO,
  planIncluyeModulo,
  type ModuloPlan,
} from "@/lib/domain/billing/moduloAcceso";
import { textoDiasPrueba } from "@/lib/billing/pruebaGratis";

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

/**
 * Prueba gratis (30-dic-2026): sobre las pantallas de un módulo pagado se avisa
 * ANTES de cargar datos que el módulo viene con la prueba y cuántos días
 * quedan. Antes una empresa nueva se enteraba recién al final de cargar su
 * nómina, con un error.
 */
export function textoAvisoPrueba(moduloPlan: ModuloPlan, diasParaVencer: number | null | undefined): string {
  return (
    `${NOMBRE_MODULO[moduloPlan]} viene incluido en tu prueba gratis. ${textoDiasPrueba(diasParaVencer)} ` +
    `Lo que cargues queda guardado; al terminar la prueba lo sigues viendo y para seguir operando el módulo necesitas un plan.`
  );
}

export function textoAvisoPruebaTerminada(moduloPlan: ModuloPlan): string {
  return `Tu prueba gratis terminó. ${mensajeModuloNoIncluido(moduloPlan)}`;
}

export function AvisoPlanModulo({ modulo, ruta = "" }: { modulo: string | null; ruta?: string }) {
  const { plan, loading, prueba, pruebaTerminada } = usePlanCompartido();
  const moduloPlan = moduloPlanDeRuta(modulo, ruta);
  if (loading || !moduloPlan) return null;
  if (prueba && planIncluyeModulo(plan, moduloPlan)) {
    return (
      <div
        role="status"
        data-testid="aviso-prueba-gratis"
        className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-3 @xl:px-6"
      >
        <p className="min-w-0 flex-1 basis-64 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
          {textoAvisoPrueba(moduloPlan, prueba.diasParaVencer)}
        </p>
        <Link
          href={HREF_PLANES}
          className="inline-flex min-h-10 shrink-0 items-center border border-[var(--text-primary)] px-4 text-[12px] font-bold text-[var(--text-primary)] hover:opacity-90"
        >
          Ver planes
        </Link>
      </div>
    );
  }
  if (planIncluyeModulo(plan, moduloPlan)) return null;

  return (
    <div
      role="status"
      data-testid="aviso-plan-modulo"
      className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-3 @xl:px-6"
    >
      <p className="flex min-w-0 flex-1 basis-64 items-start gap-2 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
        <Lock size={15} className="mt-0.5 shrink-0 text-[var(--primary)]" aria-hidden />
        {pruebaTerminada ? textoAvisoPruebaTerminada(moduloPlan) : mensajeModuloNoIncluido(moduloPlan)}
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
