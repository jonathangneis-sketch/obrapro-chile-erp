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
import { DetallePlegable } from "@/components/engineering/flujo/LineaConcepto";
import type { TableroAuditResult } from "@/lib/engines/electric";
import type { ProyectoRIC } from "@/lib/electrico/pliegos/verificador";
import {
  bloqueosExportacion,
  dibujarUnilineal,
  entradaUnilinealDesdeAuditoria,
} from "@/lib/electrico/unilineal";
import { unilinealADxf } from "@/lib/electrico/unilinealDxf";
import { AVISO_BORRADOR_LARGO } from "@/lib/electrico/avisoBorrador";
import type { ProteccionGuardada } from "@/lib/electrico/protecciones";
import type { CajetinUnilineal } from "@/lib/electrico/cajetin";
import type { EstimacionIcc } from "@/lib/electrico/iccTablero";
import { NOTA_CRITERIO_PE, criterioPE, FUENTE_PE } from "@/lib/electrico/criterioPE";
import {
  FUENTE_SIMBOLOGIA,
  NOTA_SIMBOLOGIA,
  simbologiaUsada,
} from "@/lib/electrico/simbologia";
import type { CircuitRow } from "@/hooks/useElectricalState";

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
  rows = [],
  proteccionGeneral,
  alimentadorLargoM,
  cajetin,
  icc,
}: {
  audit: TableroAuditResult | null;
  proyecto: ProyectoRIC | null;
  /** Filas del cuadro de cargas: de ahí salen marca, modelo, Icu y curva. */
  rows?: CircuitRow[];
  proteccionGeneral?: ProteccionGuardada;
  /** Largo declarado en «Datos»; sin él no se exporta. */
  alimentadorLargoM?: number | null;
  cajetin?: CajetinUnilineal;
  icc?: EstimacionIcc;
}) {
  const entrada = useMemo(
    () =>
      audit && audit.computedTablero.circuits.length > 0
        ? entradaUnilinealDesdeAuditoria(audit, {
            alimentadorSeccionMm2: proyecto?.alimentadorSeccionMm2,
            alimentadorLargoM: alimentadorLargoM ?? undefined,
            esquemaTierra: proyecto?.esquemaTierra,
            resistenciaTierraOhm: proyecto?.resistenciaTierraServicioOhm,
            cajetin,
            icc,
            proteccionGeneral,
            protecciones: Object.fromEntries(
              rows.map((r) => [
                r.id,
                {
                  marca: r.protMarca,
                  modelo: r.protModelo,
                  icuKA: r.protIcuKA,
                  curva: r.protCurva,
                },
              ]),
            ),
          })
        : null,
    [audit, proyecto, rows, proteccionGeneral, alimentadorLargoM, cajetin, icc],
  );
  const bloqueos = useMemo(
    () => (entrada ? bloqueosExportacion(entrada) : []),
    [entrada],
  );
  const unilineal = useMemo(
    () => (entrada ? dibujarUnilineal(entrada) : null),
    [entrada],
  );

  if (!unilineal) {
    return (
      <B2BPanel relleno="normal" vacio className="text-cuerpo text-[var(--text-secondary)]">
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
      className="grid gap-4"
    >
      <B2BPanel relleno="compacto" className="overflow-x-auto">
        <div
          className="text-[var(--text-primary)]"
          style={{ width: unilineal.ancho, height: unilineal.alto }}
          dangerouslySetInnerHTML={{ __html: unilineal.svg }}
        />
      </B2BPanel>
      <div className="flex flex-wrap gap-2">
        <B2BButton
          variant="outline"
          icon={Download}
          disabled={bloqueos.length > 0}
          onClick={() => {
            if (entrada && bloqueos.length === 0) {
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
          disabled={bloqueos.length > 0}
          onClick={() =>
            bloqueos.length === 0 &&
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
      {bloqueos.length > 0 && (
        <ul
          role="alert"
          className="grid gap-2 border border-[var(--status-warning)] p-4 text-caption text-[var(--status-warning)]"
        >
          {bloqueos.map((b) => (
            <li key={b}>Exportación bloqueada: {b}</li>
          ))}
        </ul>
      )}
      <DetallePlegable titulo={`Simbología del esquema · ${FUENTE_SIMBOLOGIA}`}>
        <ul className="grid gap-2 text-caption text-[var(--text-secondary)]">
          {simbologiaUsada(entrada!).map((sm, i) => (
            <li key={sm.id}>
              <span className="font-mono font-bold text-[var(--text-primary)]">
                {i + 1}. {sm.representacion}:
              </span>{" "}
              {sm.significado}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-caption text-[var(--text-muted)]">{NOTA_SIMBOLOGIA}</p>
      </DetallePlegable>
      <DetallePlegable titulo={`Conductor de protección (PE) por circuito · ${FUENTE_PE}`}>
        <ul className="grid gap-2 text-caption text-[var(--text-secondary)]">
          {entrada!.circuitos.map((c) => {
            const k = criterioPE(c.seccionMm2);
            return (
              <li key={c.id}>
                <span className="font-mono font-bold text-[var(--text-primary)]">
                  {c.nombre}:
                </span>{" "}
                fase {k.faseMm2} mm² → PE {k.peMm2} mm² ({k.regla}) · verificar
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-caption text-[var(--text-muted)]">{NOTA_CRITERIO_PE}</p>
      </DetallePlegable>
      <p className="text-caption text-[var(--text-muted)]">
        Generado desde el cuadro de cargas. El esquema de tierra, la resistencia
        y la sección del alimentador salen de la verificación de abajo.
        {unilineal.pendientes.length > 0 &&
          ` Por verificar: ${unilineal.pendientes.join(", ").toLowerCase()}.`}
      </p>
      <p className="text-caption font-semibold text-[var(--text-secondary)]">
        {AVISO_BORRADOR_LARGO}
      </p>
    </motion.div>
  );
}
