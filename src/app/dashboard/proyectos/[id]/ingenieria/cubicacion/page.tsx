"use client";

/**
 * Cubicaciones — punto de entrada honesto.
 *
 * Antes esta página mostraba 3 filas HARDCODEADAS (MOCK_CUBICACIONES: CUB-001..003)
 * como si fueran cubicaciones reales del proyecto, con un botón "Procesar y
 * Guardar" que guardaba un resumen fijo. Era una maqueta.
 *
 * La cubicación REAL del ERP se hace por partida, dentro del presupuesto:
 * presupuesto/itemizado → partida → cubicaciones (react-hook-form + zod +
 * calcularCubicacion + CubicacionRepository, ~940 líneas). Esta página ya no
 * finge datos: explica el flujo y lleva a donde la cubicación ocurre de verdad.
 */

import Link from "next/link";
import { useParams } from "next/navigation";
import { Calculator, ArrowRight, ListTree, FunctionSquare } from "lucide-react";

export default function CubicacionEntryPage() {
  const { id } = useParams<{ id: string }>();

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-8 py-12">
      <div className="flex items-center gap-2 mb-3">
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center border"
          style={{ background: "#10b9811a", color: "#10b981", borderColor: "#10b98133" }}
        >
          <Calculator size={16} />
        </div>
        <span className="text-[11px] font-black uppercase tracking-[0.2em]" style={{ color: "var(--text-muted)" }}>
          Ingeniería / Cubicaciones
        </span>
      </div>

      <h1 className="text-3xl font-black tracking-tight font-sora mb-3" style={{ color: "var(--text-primary)" }}>
        Cubicaciones del Proyecto
      </h1>
      <p className="text-sm leading-relaxed mb-8" style={{ color: "var(--text-secondary)" }}>
        La cubicación se realiza <strong>por partida</strong>, dentro del
        presupuesto. Cada partida guarda su memoria de cálculo geométrico (con
        fórmula, cantidades y factor de pérdida) y el resultado se sincroniza
        automáticamente con su cantidad y costo en el itemizado.
      </p>

      <div className="space-y-4">
        <Link
          href={`/dashboard/proyectos/${id}/presupuesto/itemizado`}
          className="group flex items-center gap-4 rounded-2xl border p-5 transition-all hover:-translate-y-0.5"
          style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
        >
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center border shrink-0"
            style={{ background: "#3b82f61a", color: "#3b82f6", borderColor: "#3b82f633" }}
          >
            <ListTree size={20} />
          </div>
          <div className="flex-1">
            <h2 className="font-bold text-sm" style={{ color: "var(--text-primary)" }}>
              Ir al Presupuesto Itemizado
            </h2>
            <p className="text-[13px]" style={{ color: "var(--text-secondary)" }}>
              Elige una partida y abre su cubicación para cargar la memoria de cálculo.
            </p>
          </div>
          <ArrowRight
            size={18}
            className="group-hover:translate-x-1 transition-transform"
            style={{ color: "var(--text-muted)" }}
          />
        </Link>

        <div
          className="flex items-start gap-4 rounded-2xl border p-5"
          style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
        >
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center border shrink-0"
            style={{ background: "#a855f71a", color: "#a855f7", borderColor: "#a855f733" }}
          >
            <FunctionSquare size={20} />
          </div>
          <div>
            <h2 className="font-bold text-sm mb-1" style={{ color: "var(--text-primary)" }}>
              Cómo funciona
            </h2>
            <p className="text-[13px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              Dentro de cada partida defines los ítems de cubicación (largo, ancho,
              alto, cantidad), el motor calcula el volumen/área teórico y aplica el
              factor de pérdida para obtener la cantidad de compra. El total
              actualiza la partida en el presupuesto y su costo.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
