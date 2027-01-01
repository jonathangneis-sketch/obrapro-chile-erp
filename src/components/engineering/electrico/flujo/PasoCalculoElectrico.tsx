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
import type {
  AlimentadorAnexo184,
  DesignacionTableros,
} from "@/lib/electrico/cuadroAnexo184";
import {
  ComplianceStatus,
  type useElectricalState,
} from "@/hooks/useElectricalState";
import type { EvaluacionLicenciaElectrica } from "@/lib/electrico/licenciaInstalador";
import type { AlimentadorDeclarado } from "@/hooks/useAlimentadorState";
import {
  circuitosConIcuMenorQueGeneral,
  CURVAS_DISPARO,
  normalizarProteccion,
  proteccionCompleta,
} from "@/lib/electrico/protecciones";
import { B2BField } from "@/components/b2b/B2BField";
import { B2BInput, B2BSelect } from "@/components/b2b/B2BInput";
import type { TableroDeclaradoGuardado } from "@/hooks/useElectricalState";
import type { EstadoFlujoElectrico } from "@/lib/electrico/flujo";
import {
  contrastarIcu,
  hayIcuInsuficiente,
  iccDeclaradaKA,
  type EstimacionIcc,
} from "@/lib/electrico/iccTablero";

type Electrico = ReturnType<typeof useElectricalState>;

const fmt = (n: number, d = 1) =>
  Number.isFinite(n)
    ? n.toLocaleString("es-CL", {
        minimumFractionDigits: d,
        maximumFractionDigits: d,
      })
    : "Sin registro";

function CampoProteccion({
  id,
  etiqueta,
  valor,
  placeholder,
  onChange,
  inputMode,
}: {
  id: string;
  etiqueta: string;
  valor: string;
  placeholder: string;
  onChange: (valor: string) => void;
  inputMode?: "decimal";
}) {
  return (
    <label htmlFor={id} className="grid min-w-0 gap-2">
      <span className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
        {etiqueta}
      </span>
      <input
        id={id}
        type="text"
        inputMode={inputMode}
        value={valor}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 font-mono text-cuerpo text-[var(--text-primary)] outline-none transition-colors placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)]"
      />
    </label>
  );
}

const OPCIONES_DECLARACION: { valor: "" | "si" | "no"; texto: string }[] = [
  { valor: "", texto: "Sin declarar" },
  { valor: "si", texto: "Sí, se instala" },
  { valor: "no", texto: "No se instala" },
];

const DECLARACIONES_TABLERO: {
  campo: keyof TableroDeclaradoGuardado;
  etiqueta: string;
  ref: string;
}[] = [
  { campo: "omnipolar", etiqueta: "Interruptor general omnipolar", ref: "RIC N°02 6.6.2" },
  { campo: "piloto", etiqueta: "Luz piloto por fase", ref: "RIC N°02 6.2.14" },
  { campo: "instrumentos", etiqueta: "Instrumentos de medida V e I", ref: "RIC N°02 6.2.13" },
];

function TableroDeclaraciones({ electrico }: { electrico: Electrico }) {
  return (
    <div className="grid gap-4 @lg:grid-cols-3">
      {DECLARACIONES_TABLERO.map((d) => (
        <B2BField
          key={d.campo}
          id={`el-tablero-${d.campo}`}
          label={`${d.etiqueta} (${d.ref})`}
        >
          <B2BSelect
            value={electrico.tableroDeclarado?.[d.campo] ?? ""}
            onChange={(e) =>
              electrico.handleUpdateTableroDeclarado(
                d.campo,
                e.target.value === "si" || e.target.value === "no"
                  ? e.target.value
                  : undefined,
              )
            }
          >
            {OPCIONES_DECLARACION.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.texto}
              </option>
            ))}
          </B2BSelect>
        </B2BField>
      ))}
    </div>
  );
}

export default function PasoCalculoElectrico({
  projectId,
  evaluacionLicencia,
  electrico,
  largoAlimentadorM = null,
  iccEmpalmeKA = "",
  onIccEmpalme,
  icc = null,
  tableros,
  alimentador,
}: {
  projectId: string;
  /** Licencia evaluada con DS 92 en el flujo; se muestra como aviso en las memorias. */
  evaluacionLicencia: EvaluacionLicenciaElectrica;
  electrico: Electrico;
  /** Largo declarado en «Datos»; null = falta (se avisa y se bloquean los documentos). */
  largoAlimentadorM?: number | null;
  /** Icc del empalme (texto) que informa la distribuidora. */
  iccEmpalmeKA?: EstadoFlujoElectrico["iccEmpalmeKA"];
  onIccEmpalme?: (valor: string) => void;
  /** Icc estimada en el tablero con lo declarado. */
  icc?: EstimacionIcc | null;
  /** Designación de los tableros para los cuadros del Anexo 18.4. */
  tableros?: DesignacionTableros;
  /** Alimentador declarado o calculado, para la figura 18.4.5. */
  alimentador?: AlimentadorAnexo184;
}) {
  const { summary, calculatedCircuits } = electrico;
  const general = normalizarProteccion(electrico.proteccionGeneral, false);
  const declaradoAlimentador: AlimentadorDeclarado = {
    ...(largoAlimentadorM ? { longitudM: largoAlimentadorM } : {}),
    ...(summary.totalInstalledW > 0
      ? { potenciaTotalW: summary.totalInstalledW }
      : {}),
    fases: summary.systemType === "Trifásico" ? 3 : 1,
  };
  const debiles = circuitosConIcuMenorQueGeneral(
    general,
    electrico.rows.map((r) => ({
      nombre: r.ubicacion?.trim() || r.type,
      proteccion: normalizarProteccion(
        {
          marca: r.protMarca,
          modelo: r.protModelo,
          icuKA: r.protIcuKA,
          curva: r.protCurva,
        },
        false,
      ),
    })),
  );
  const contraste = icc
    ? contrastarIcu(icc, [
        { nombre: "General", proteccion: general },
        ...electrico.rows
          .filter((r) => r.protIcuKA !== undefined)
          .map((r) => ({
            nombre: r.ubicacion?.trim() || r.type,
            proteccion: normalizarProteccion(
              {
                marca: r.protMarca,
                modelo: r.protModelo,
                icuKA: r.protIcuKA,
                curva: r.protCurva,
              },
              false,
            ),
          })),
      ])
    : [];
  const [vista, setVista] = useState<"resumen" | "anexo">("resumen");
  if (calculatedCircuits.length === 0) {
    return (
      <B2BPanel relleno="amplio" vacio className="text-cuerpo text-[var(--text-secondary)]">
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
          tableros={tableros}
          alimentador={alimentador}
        />
      ) : (
        <B2BPanel relleno="normal">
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

      {largoAlimentadorM === null && (
        <B2BPanel relleno="normal" className="text-cuerpo text-[var(--status-warning)]">
          Falta el largo del alimentador. Decláralo en el paso «Datos»: sin él
          no se verifica su caída de tensión y no se exportan la memoria ni el
          unilineal.
        </B2BPanel>
      )}

      <B2BPanel relleno="normal" className="grid gap-4">
        <h3 className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
          Protección general · RIC N°18 6.3.15.3{" "}
          <span className="font-normal text-[var(--text-muted)]">
            {proteccionCompleta(general) ? "(declarada)" : "(por declarar)"}
          </span>
        </h3>
        <div className="grid gap-4 @lg:grid-cols-3">
          <CampoProteccion
            id="ig-marca"
            etiqueta="Marca"
            valor={electrico.proteccionGeneral?.marca ?? ""}
            placeholder="Por declarar"
            onChange={(v) => electrico.handleUpdateProteccionGeneral("marca", v)}
          />
          <CampoProteccion
            id="ig-modelo"
            etiqueta="Modelo"
            valor={electrico.proteccionGeneral?.modelo ?? ""}
            placeholder="Por declarar"
            onChange={(v) => electrico.handleUpdateProteccionGeneral("modelo", v)}
          />
          <CampoProteccion
            id="ig-icu"
            etiqueta="Icu (kA)"
            inputMode="decimal"
            valor={electrico.proteccionGeneral?.icuKA ?? ""}
            placeholder="Por declarar"
            onChange={(v) => electrico.handleUpdateProteccionGeneral("icuKA", v)}
          />
        </div>
        <p className="text-caption text-[var(--text-muted)]">
          Curvas disponibles: {CURVAS_DISPARO.join(", ")} (por circuito, en el
          paso «Circuitos»). El poder de corte necesario depende de la Icc en el
          punto de empalme, que entrega la distribuidora; aquí solo se registra
          el Icu del equipo que declaras.
        </p>
        {debiles.length > 0 && (
          <p className="text-caption text-[var(--status-warning)]">
            Icu menor que el de la general en: {debiles.join(", ")}. Verifica la
            coordinación (RIC N°02).
          </p>
        )}
      </B2BPanel>

      <B2BPanel relleno="normal" className="grid gap-4">
        <h3 className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
          Cortocircuito · RIC N°18 6.2.3.2.7{" "}
          <span className="font-normal text-[var(--text-muted)]">
            {iccDeclaradaKA(iccEmpalmeKA) === null ? "(por declarar)" : "(estimación)"}
          </span>
        </h3>
        <B2BField
          id="el-icc-empalme"
          label="Icc en el empalme (kA)"
          help="La informa la empresa distribuidora. Con ella se estima la Icc en el tablero y se contrasta con el Icu de cada protección."
          error={
            iccEmpalmeKA.trim() !== "" && iccDeclaradaKA(iccEmpalmeKA) === null
              ? "Indica un número mayor que 0."
              : undefined
          }
        >
          <B2BInput aria-label="Corriente de cortocircuito del empalme en kA"
            inputMode="decimal"
            placeholder="Por declarar"
            value={iccEmpalmeKA}
            onChange={(e) => onIccEmpalme?.(e.target.value)}
          />
        </B2BField>
        {icc && (
          <p className="text-caption text-[var(--text-secondary)]">{icc.descripcion}</p>
        )}
        {contraste
          .filter((c) => c.estado === "insuficiente")
          .map((c) => (
            <p key={c.nombre} className="text-caption text-[var(--status-warning)]">
              {c.mensaje}
            </p>
          ))}
        {icc?.iccTableroKA != null && !hayIcuInsuficiente(contraste) && (
          <p className="text-caption text-[var(--text-muted)]">
            Los Icu declarados no son menores que la Icc estimada. Es una
            estimación de apoyo: verifica con la Icc que informe la distribuidora.
          </p>
        )}
        <TableroDeclaraciones electrico={electrico} />
      </B2BPanel>

      <div className="grid gap-4">
        <DetallePlegable titulo="Ver cálculo detallado · Alimentador general (RIC N°03)">
          <MemoriaAlimentador
            projectId={projectId}
            evaluacionLicencia={evaluacionLicencia}
            embebido
            declarado={declaradoAlimentador}
          />
        </DetallePlegable>
        <DetallePlegable titulo="Ver cálculo detallado · Puesta a tierra (RIC N°06)">
          <MemoriaPuestaTierra
            projectId={projectId}
            embebido
          />
        </DetallePlegable>
        <DetallePlegable titulo="Ver auditoría normativa por circuito">
          <MemoriaElectricaVista
            projectId={projectId}
            evaluacionLicencia={evaluacionLicencia}
            electrico={electrico}
            vista="auditoria"
          />
        </DetallePlegable>
      </div>
    </div>
  );
}
