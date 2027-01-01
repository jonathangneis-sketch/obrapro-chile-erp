"use client";

/**
 * Cubicación de materiales del tablero (RIC N°18 6.2.5): protecciones por
 * amperaje, conductor por sección y ducto por diámetro, sumados por la
 * función pura `cubicarTablero` desde los circuitos reales.
 */

import { motion } from "framer-motion";
import { useMemo } from "react";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { LineaConcepto } from "@/components/engineering/flujo/LineaConcepto";
import type { TableroAuditResult } from "@/lib/engines/electric";
import { cubicarTablero, FUENTE_CUBICACION } from "@/lib/electrico/cubicacion";

const mm2 = (n: number) =>
  n.toLocaleString("es-CL", { maximumFractionDigits: 1 });
const metros = (n: number) =>
  `${n.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m`;

function Bloque({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <B2BPanel relleno="normal">
      <p className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
        {titulo}
      </p>
      <ul>{children}</ul>
    </B2BPanel>
  );
}

export default function CubicacionMateriales({
  audit,
}: {
  audit: TableroAuditResult | null;
}) {
  const cub = useMemo(() => (audit ? cubicarTablero(audit) : null), [audit]);
  if (!cub || cub.disyuntores.length === 0) {
    return (
      <B2BPanel relleno="normal" vacio className="text-cuerpo text-[var(--text-secondary)]">
        Sin circuitos completos: la cubicación se suma desde el cuadro de
        cargas.
      </B2BPanel>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.175 }}
      className="grid gap-4"
    >
      <Bloque titulo="Protecciones">
        {cub.general && (
          <LineaConcepto concepto={cub.general.descripcion} valor="1 un" />
        )}
        {cub.diferenciales.map((d) => (
          <LineaConcepto
            key={d.descripcion}
            concepto={d.descripcion}
            valor={`${d.cantidad} un`}
            nota={d.circuitos.join(", ")}
          />
        ))}
        {cub.disyuntores.map((d) => (
          <LineaConcepto
            key={d.descripcion}
            concepto={d.descripcion}
            valor={`${d.cantidad} un`}
            nota={d.circuitos.join(", ")}
          />
        ))}
      </Bloque>
      <Bloque titulo="Conductores por sección">
        {cub.conductores.map((c) => (
          <LineaConcepto
            key={`${c.funcion}-${c.seccionMm2}`}
            concepto={`${mm2(c.seccionMm2)} mm² · ${c.funcion === "fase-neutro" ? "fase y neutro" : "protección (PE)"}`}
            valor={metros(c.metros)}
          />
        ))}
      </Bloque>
      <Bloque titulo="Ductos por diámetro">
        {cub.ductos.map((d) => (
          <LineaConcepto
            key={`${d.diametroMm}-${d.estado}`}
            concepto={
              d.diametroMm === null
                ? "Ducto sin diámetro tabulado"
                : `PVC Ø ${d.diametroMm} mm`
            }
            valor={metros(d.metros)}
            estado={d.estado === "verificar" ? "Verificar" : undefined}
            tono={d.estado === "verificar" ? "pro" : "neutro"}
            nota={d.nota ?? d.fuente}
          />
        ))}
      </Bloque>
      <p className="text-caption text-[var(--text-muted)]">
        {FUENTE_CUBICACION}. Largos tal como se declararon en el cuadro de
        cargas, sin mermas. {cub.pendientes.join(" ")}
      </p>
    </motion.div>
  );
}
