"use client";

/**
 * Paso «Cálculo»: una línea por concepto; las herramientas completas
 * (alimentador, puesta a tierra, auditoría RIC) quedan plegadas.
 */

import {
  DetallePlegable,
  LineaConcepto,
} from "@/components/engineering/flujo/LineaConcepto";
import MemoriaAlimentador from "@/components/engineering/electrico/MemoriaAlimentador";
import { MemoriaElectricaVista } from "@/components/engineering/electrico/MemoriaElectrica";
import MemoriaPuestaTierra from "@/components/engineering/electrico/MemoriaPuestaTierra";
import { useState } from "react";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import CuadroCargasAnexo184 from "./CuadroCargasAnexo184";
import {
  ComplianceStatus,
  type useElectricalState,
} from "@/hooks/useElectricalState";
import type { ClaseLicencia } from "@/lib/ingenieria/licenciaSEC";

type Electrico = ReturnType<typeof useElectricalState>;

const fmt = (n: number, d = 1) =>
  Number.isFinite(n)
    ? n.toLocaleString("es-CL", {
        minimumFractionDigits: d,
        maximumFractionDigits: d,
      })
    : "Sin registro";

export default function PasoCalculoElectrico({
  projectId,
  licencia,
  electrico,
}: {
  projectId: string;
  licencia: ClaseLicencia;
  electrico: Electrico;
}) {
  const { summary, calculatedCircuits } = electrico;
  const [vista, setVista] = useState<"resumen" | "anexo">("resumen");
  if (calculatedCircuits.length === 0) {
    return (
      <B2BPanel relleno="amplio" vacio className="text-sm text-[var(--text-secondary)]">
        Aún no hay circuitos. Agrégalos en el paso «Circuitos» y el cálculo
        aparece aquí.
      </B2BPanel>
    );
  }

  const caidas = calculatedCircuits.flatMap((c) =>
    c.voltageDrop ? [c.voltageDrop] : [],
  );
  const peorCaida = caidas.length
    ? Math.max(...caidas.map((c) => c.dropPct))
    : null;
  const excedeCaida = caidas.some((c) => c.exceeds);
  const conAlertas = calculatedCircuits.filter(
    (c) => c.validation.status !== ComplianceStatus.OK,
  ).length;

  const hayCompletos = calculatedCircuits.some(
    (c) => c.validation.status !== ComplianceStatus.INCOMPLETE,
  );

  return (
    <div className="grid gap-6">
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label="Vista del cálculo"
      >
        <B2BButton
          variant={vista === "resumen" ? "primary" : "outline"}
          aria-pressed={vista === "resumen"}
          onClick={() => setVista("resumen")}
        >
          Resumen
        </B2BButton>
        <B2BButton
          variant={vista === "anexo" ? "primary" : "outline"}
          aria-pressed={vista === "anexo"}
          onClick={() => setVista("anexo")}
        >
          Cuadro Anexo 18.4
        </B2BButton>
      </div>
      {vista === "anexo" ? (
        <CuadroCargasAnexo184
          audit={hayCompletos ? electrico.rawAudit : null}
        />
      ) : (
        <B2BPanel className="px-4">
          <ul>
            <LineaConcepto
              concepto="Potencia instalada"
              valor={`${fmt(summary.totalInstalledW / 1000)} kW`}
            />
            <LineaConcepto
              concepto="Demanda máxima"
              valor={`${fmt(summary.maxDemandW / 1000)} kW`}
            />
            <LineaConcepto
              concepto="Corriente total"
              valor={`${fmt(summary.totalCurrentA)} A`}
            />
            <LineaConcepto
              concepto="Caída de tensión más desfavorable"
              valor={
                peorCaida === null ? "Sin registro" : `${fmt(peorCaida, 2)} %`
              }
              estado={
                peorCaida === null
                  ? "Verificar"
                  : excedeCaida
                    ? "No cumple"
                    : "Cumple"
              }
              tono={peorCaida === null ? "pro" : excedeCaida ? "alerta" : "ok"}
            />
            <LineaConcepto
              concepto="Protecciones y conductores por circuito"
              valor={`${calculatedCircuits.length - conAlertas} de ${calculatedCircuits.length}`}
              estado={conAlertas === 0 ? "Cumple" : "Revisar"}
              tono={conAlertas === 0 ? "ok" : "alerta"}
              nota={
                conAlertas > 0
                  ? "Los circuitos con alerta se corrigen en el paso «Circuitos»."
                  : undefined
              }
            />
          </ul>
        </B2BPanel>
      )}

      <div className="grid gap-3">
        <DetallePlegable titulo="Ver cálculo detallado · Alimentador general (RIC N°03)">
          <MemoriaAlimentador
            projectId={projectId}
            licencia={licencia}
            embebido
          />
        </DetallePlegable>
        <DetallePlegable titulo="Ver cálculo detallado · Puesta a tierra (RIC N°06)">
          <MemoriaPuestaTierra
            projectId={projectId}
            licencia={licencia}
            embebido
          />
        </DetallePlegable>
        <DetallePlegable titulo="Ver auditoría normativa por circuito">
          <MemoriaElectricaVista
            projectId={projectId}
            licencia={licencia}
            electrico={electrico}
            vista="auditoria"
          />
        </DetallePlegable>
      </div>
    </div>
  );
}
