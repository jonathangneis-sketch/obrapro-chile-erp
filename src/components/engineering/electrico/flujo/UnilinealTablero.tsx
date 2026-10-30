"use client";

/**
 * Esquema unilineal del T.D.A. (RIC N°18 6.3.15) dibujado desde los circuitos
 * reales. El SVG lo produce la función pura `dibujarUnilineal`; esta vista
 * solo lo inserta (hereda el color del tema por `currentColor`) y lista lo
 * que falta declarar. El texto del SVG viene escapado desde la función pura.
 */

import { motion } from "framer-motion";
import { Download } from "lucide-react";
import { useMemo } from "react";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import type { TableroAuditResult } from "@/lib/engines/electric";
import type { ProyectoRIC } from "@/lib/electrico/pliegos/verificador";
import {
  dibujarUnilineal,
  entradaUnilinealDesdeAuditoria,
} from "@/lib/electrico/unilineal";
import { unilinealADxf } from "@/lib/electrico/unilinealDxf";

function descargar(contenido: string, nombre: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function UnilinealTablero({
  audit,
  proyecto,
}: {
  audit: TableroAuditResult | null;
  proyecto: ProyectoRIC | null;
}) {
  const entrada = useMemo(
    () =>
      audit && audit.computedTablero.circuits.length > 0
        ? entradaUnilinealDesdeAuditoria(audit, {
            alimentadorSeccionMm2: proyecto?.alimentadorSeccionMm2,
            esquemaTierra: proyecto?.esquemaTierra,
            resistenciaTierraOhm: proyecto?.resistenciaTierraServicioOhm,
          })
        : null,
    [audit, proyecto],
  );
  const unilineal = useMemo(
    () => (entrada ? dibujarUnilineal(entrada) : null),
    [entrada],
  );

  if (!unilineal) {
    return (
      <B2BPanel relleno="normal" vacio className="text-sm text-[var(--text-secondary)]">
        Sin circuitos completos: el unilineal se dibuja cuando el cuadro de
        cargas tenga al menos un circuito con potencia y largo.
      </B2BPanel>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.175 }}
      className="grid gap-3"
    >
      <div className="overflow-x-auto border border-[var(--border-default)] bg-[var(--bg-surface)] p-3">
        <div
          className="text-[var(--text-primary)]"
          style={{ width: unilineal.ancho, height: unilineal.alto }}
          dangerouslySetInnerHTML={{ __html: unilineal.svg }}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <B2BButton
          variant="outline"
          icon={Download}
          onClick={() => {
            if (entrada) {
              const r = unilinealADxf(entrada);
              descargar(r.dxf, r.nombreArchivo, "application/dxf");
            }
          }}
        >
          Descargar DXF (CAD)
        </B2BButton>
        <B2BButton
          variant="ghost"
          icon={Download}
          onClick={() =>
            descargar(
              `<?xml version="1.0" encoding="UTF-8"?>\n${unilineal.svg}`,
              "Esquema_Unilineal_RIC18.svg",
              "image/svg+xml",
            )
          }
        >
          Descargar SVG
        </B2BButton>
      </div>
      <p className="text-xs text-[var(--text-muted)]">
        Generado desde el cuadro de cargas. El esquema de tierra, la resistencia
        y la sección del alimentador salen de la verificación de abajo.
        {unilineal.pendientes.length > 0 &&
          ` Por verificar: ${unilineal.pendientes.join(", ").toLowerCase()}.`}
      </p>
    </motion.div>
  );
}
