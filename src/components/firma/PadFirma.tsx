"use client";

/**
 * Recuadro para firmar con el dedo. Guarda el trazo en 1000 × 400 unidades, así
 * la firma se ve igual en cualquier teléfono y en el PDF.
 */
import React, { useRef } from "react";
import { ALTO_TRAZO, ANCHO_TRAZO, trazoARutaSvg, type Trazo } from "@/lib/domain/prevencion/firma/reglas";

export function PadFirma({ trazo, onCambio }: { trazo: Trazo; onCambio: (actualizar: (t: Trazo) => Trazo) => void }) {
  const firmando = useRef<number | null>(null);

  const punto = (e: React.PointerEvent<SVGSVGElement>): [number, number] => {
    const caja = e.currentTarget.getBoundingClientRect();
    const dentro = (v: number, max: number) => Math.round(Math.min(max, Math.max(0, v * max)));
    return [
      dentro((e.clientX - caja.left) / caja.width, ANCHO_TRAZO),
      dentro((e.clientY - caja.top) / caja.height, ALTO_TRAZO),
    ];
  };

  return (
    <svg
      viewBox={`0 0 ${ANCHO_TRAZO} ${ALTO_TRAZO}`}
      role="img"
      aria-label={trazo.length > 0 ? "Tu firma" : "Recuadro para firmar con el dedo"}
      className="block aspect-[5/2] w-full touch-none select-none border border-dashed border-[var(--pt-text-muted)] bg-[var(--pt-surface)]"
      onPointerDown={(e) => {
        // Un segundo dedo o la palma apoyada no empiezan otra línea.
        if (firmando.current !== null) return;
        firmando.current = e.pointerId;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        const p = punto(e);
        onCambio((t) => [...t, [p]]);
      }}
      onPointerMove={(e) => {
        if (firmando.current !== e.pointerId) return;
        const p = punto(e);
        onCambio((t) => {
          const ultima = t[t.length - 1];
          const [x, y] = ultima?.[ultima.length - 1] ?? [-99, -99];
          // Menos de 6 unidades no se ve: se descarta para no inflar el envío.
          return !ultima || Math.hypot(p[0] - x, p[1] - y) < 6 ? t : [...t.slice(0, -1), [...ultima, p]];
        });
      }}
      onPointerUp={() => (firmando.current = null)}
      onPointerCancel={() => (firmando.current = null)}
    >
      <line x1={80} x2={920} y1={320} y2={320} stroke="var(--pt-border)" strokeWidth={3} />
      <path d={trazoARutaSvg(trazo)} fill="none" stroke="var(--pt-ink)" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
