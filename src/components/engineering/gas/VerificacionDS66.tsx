"use client";

/**
 * Verificación del proyecto de gas contra el texto del DS N°66/2007
 * (MINECON). Sólo evalúa lo que figura en el articulado: material por
 * presión, reguladores, velocidad, prueba de hermeticidad, cilindros de GLP.
 * Las tablas del anexo (V a XXII) vienen como imagen del Diario Oficial y no
 * están incorporadas: la razón de vaporización la ingresa el proyectista.
 */

import { useMemo } from "react";
import { B2BBadge, B2BKpi, B2BPanel, B2BSectionTitle } from "@/components/b2b";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { B2BInput, B2BSelect } from "@/components/b2b/B2BInput";
import {
  cantidadCilindrosGLP,
  clasePresion,
  planPruebaHermeticidad,
  superficiePatioGLPMinM2,
  verificarMaterialPorPresion,
  verificarReguladorSalida,
  verificarVelocidadAltaPresion,
  volumenTuberiaM3,
  type MaterialTuberia,
} from "@/lib/gas/ds66";
import type { GasTramoDomainInput } from "@/lib/domain/gas/types";

interface Props {
  tramos: GasTramoDomainInput[];
  gasType: "GN" | "GLP" | "GC";
  potenciaTotalKw: number;
  maxVelocidadMs: number;
  /**
   * Proyecto al que se guarda la pestaña. Si viene nulo (modo herramienta
   * suelta) la pantalla funciona igual, pero en memoria: no se persiste nada.
   */
  projectId?: string;
}

/**
 * Estado de la pestaña, persistido por proyecto
 * (`proyectos/{id}/herramientas/verificacion-ds66`).
 */
export interface VerificacionDS66Estado {
  /** Presión de servicio, kPa. */
  presionServicio: string;
  /** Presión inicial en la red, kPa. */
  presionInicial: string;
  /** Presión de abastecimiento directo, kPa. */
  presionDirecta: string;
  etapa: "PRIMERA" | "SEGUNDA_O_UNICA";
  /** Presión de salida del regulador, kPa. */
  salidaRegulador: string;
  /** Contenido de H2S, mg/m³ (vacío = sin declarar). */
  h2s: string;
  /** La tubería va enterrada. */
  enterrada: boolean;
  /** La tubería va dentro del edificio. */
  interior: boolean;
  /** Razón de vaporización, kW/h (tabla del Anexo: la declara el proyectista). */
  razonVap: string;
  /** Cilindros de GLP por consumo (vacío = sin declarar). */
  cilConsumo: string;
}

export function construirEstadoInicial(): VerificacionDS66Estado {
  return {
    presionServicio: "2.7",
    presionInicial: "2.7",
    presionDirecta: "5",
    etapa: "SEGUNDA_O_UNICA",
    salidaRegulador: "2.7",
    h2s: "",
    enterrada: false,
    interior: true,
    razonVap: "",
    cilConsumo: "",
  };
}

/** Normaliza un estado guardado: completa lo que falte con el valor inicial. */
export function normalizarEstado(bruto: unknown): VerificacionDS66Estado {
  const base = construirEstadoInicial();
  if (!bruto || typeof bruto !== "object") return base;
  const d = bruto as Partial<VerificacionDS66Estado>;
  return {
    presionServicio:
      typeof d.presionServicio === "string"
        ? d.presionServicio
        : base.presionServicio,
    presionInicial:
      typeof d.presionInicial === "string"
        ? d.presionInicial
        : base.presionInicial,
    presionDirecta:
      typeof d.presionDirecta === "string"
        ? d.presionDirecta
        : base.presionDirecta,
    etapa: d.etapa === "PRIMERA" ? "PRIMERA" : "SEGUNDA_O_UNICA",
    salidaRegulador:
      typeof d.salidaRegulador === "string"
        ? d.salidaRegulador
        : base.salidaRegulador,
    h2s: typeof d.h2s === "string" ? d.h2s : "",
    enterrada: typeof d.enterrada === "boolean" ? d.enterrada : false,
    interior: typeof d.interior === "boolean" ? d.interior : true,
    razonVap: typeof d.razonVap === "string" ? d.razonVap : "",
    cilConsumo: typeof d.cilConsumo === "string" ? d.cilConsumo : "",
  };
}

const MATERIAL: Record<GasTramoDomainInput["material"], MaterialTuberia> = {
  "Cobre Tipo L": "COBRE_L",
  "Cobre Tipo K": "COBRE_K",
  "Acero Sch 40": "ACERO_SCH40",
  "PE SDR 11": "POLIETILENO",
};

type Estado = "CUMPLE" | "NO_CUMPLE" | "VERIFICAR" | "DATO";
interface Fila {
  id: string;
  titulo: string;
  estado: Estado;
  detalle: string;
  ref: string;
}
const TONO = {
  CUMPLE: "ok",
  NO_CUMPLE: "alerta",
  VERIFICAR: "pro",
  DATO: "neutro",
} as const;
const TEXTO = {
  CUMPLE: "Cumple",
  NO_CUMPLE: "No cumple",
  VERIFICAR: "Verificar",
  DATO: "Dato",
} as const;

function num(v: string, def: number): number {
  const n = parseFloat(v.replace(",", "."));
  return Number.isFinite(n) ? n : def;
}

function Campo({
  etiqueta,
  children,
}: {
  etiqueta: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
        {etiqueta}
      </span>
      {children}
    </label>
  );
}

export default function VerificacionDS66({
  tramos,
  gasType,
  potenciaTotalKw,
  maxVelocidadMs,
  projectId,
}: Props) {
  const {
    estado: estadoCrudo,
    setEstado,
    guardando,
  } = useEstadoHerramienta<VerificacionDS66Estado>(
    projectId ?? null,
    "verificacion-ds66",
    construirEstadoInicial(),
  );

  // Un documento guardado con campos que ya no aplican se completa con los
  // valores iniciales en vez de romper la pantalla.
  const estado = useMemo(() => normalizarEstado(estadoCrudo), [estadoCrudo]);

  const {
    presionServicio,
    presionInicial,
    presionDirecta,
    etapa,
    salidaRegulador,
    h2s,
    enterrada,
    interior,
    razonVap,
    cilConsumo,
  } = estado;

  const setPresionServicio = (v: string) =>
    setEstado((prev) => ({ ...prev, presionServicio: v }));
  const setPresionInicial = (v: string) =>
    setEstado((prev) => ({ ...prev, presionInicial: v }));
  const setPresionDirecta = (v: string) =>
    setEstado((prev) => ({ ...prev, presionDirecta: v }));
  const setEtapa = (v: "PRIMERA" | "SEGUNDA_O_UNICA") =>
    setEstado((prev) => ({ ...prev, etapa: v }));
  const setSalidaRegulador = (v: string) =>
    setEstado((prev) => ({ ...prev, salidaRegulador: v }));
  const setH2s = (v: string) => setEstado((prev) => ({ ...prev, h2s: v }));
  const setEnterrada = (v: boolean) =>
    setEstado((prev) => ({ ...prev, enterrada: v }));
  const setInterior = (v: boolean) =>
    setEstado((prev) => ({ ...prev, interior: v }));
  const setRazonVap = (v: string) =>
    setEstado((prev) => ({ ...prev, razonVap: v }));
  const setCilConsumo = (v: string) =>
    setEstado((prev) => ({ ...prev, cilConsumo: v }));

  const filas = useMemo<Fila[]>(() => {
    const out: Fila[] = [];
    const pServ = num(presionServicio, 2.7);
    const pIni = num(presionInicial, pServ);
    const pDir = num(presionDirecta, 5);
    out.push({
      id: "clase",
      titulo: "Clase de presión de la red",
      estado: "DATO",
      detalle: `${pIni} kPa → ${clasePresion(pIni)} (BPS < 5 kPa; MPS 5–600 kPa; APS > 600 kPa).`,
      ref: "Arts. 10, 98.2",
    });

    // Material por tramo
    const materiales = Array.from(
      new Set(tramos.map((t) => MATERIAL[t.material])),
    );
    for (const m of materiales) {
      const r = verificarMaterialPorPresion({
        material: m,
        presionInicialKPa: pIni,
        h2sMgM3S: h2s.trim() === "" ? undefined : num(h2s, 0),
        interiorEdificio: interior && m === "POLIETILENO",
        enterrada: m === "POLIETILENO" ? enterrada : undefined,
      });
      out.push({
        id: `mat_${m}`,
        titulo: `Material ${m.replace("_", " ")}`,
        estado: r.errores.length
          ? "NO_CUMPLE"
          : r.avisos.length
            ? "VERIFICAR"
            : "CUMPLE",
        detalle:
          [...r.errores, ...r.avisos].join(" ") || `Admisible a ${pIni} kPa.`,
        ref: "45.2.2, 45.2.3, 45.3",
      });
    }

    const reg = verificarReguladorSalida(etapa, num(salidaRegulador, pServ));
    out.push({
      id: "regulador",
      titulo: "Presión de salida del regulador",
      estado: reg.ok ? "CUMPLE" : "NO_CUMPLE",
      detalle: reg.ok
        ? `${salidaRegulador} kPa dentro del máximo de la etapa.`
        : reg.errores.join(" "),
      ref: "55.1.7",
    });

    const vel = verificarVelocidadAltaPresion(pIni, pDir, maxVelocidadMs);
    out.push({
      id: "vel",
      titulo: "Velocidad máxima en tubería",
      estado: vel.ok ? "CUMPLE" : "NO_CUMPLE",
      detalle: vel.ok
        ? pIni > pDir
          ? `${maxVelocidadMs.toFixed(1)} m/s < 40 m/s.`
          : "Red a presión de abastecimiento directo: el DS 66 no fija límite de velocidad (el motor usa una guarda de diseño)."
        : vel.errores.join(" "),
      ref: "45.2.9 d",
    });

    // Hermeticidad
    const vol = tramos.reduce(
      (s, t) => s + volumenTuberiaM3(t.diametroInteriorMm, t.longitudFisicaM),
      0,
    );
    const plan = planPruebaHermeticidad({
      volumenM3: vol,
      presionServicioKPa: pServ,
    });
    out.push({
      id: "hermeticidad",
      titulo: "Prueba de hermeticidad",
      estado: "DATO",
      detalle: `Volumen de red ${(vol * 1000).toFixed(1)} L · presión de prueba ${plan.presionPruebaKPa.toFixed(1)} kPa (3 × servicio, en incrementos ≤ 10 %) · estabilizar ${plan.estabilizacionMin} min · duración ${plan.duracionMin.toFixed(0)} min · ${plan.medio}.`,
      ref: "78.3.5",
    });

    // Cilindros GLP
    if (gasType === "GLP") {
      const rv = num(razonVap, 0);
      if (rv <= 0) {
        out.push({
          id: "cilindros",
          titulo: "Equipo de cilindros de GLP",
          estado: "VERIFICAR",
          detalle:
            "Ingrese la razón de vaporización del cilindro (kW por cilindro a la temperatura de cálculo, Tabla XVIII del DS 66) para dimensionar la cantidad de cilindros.",
          ref: "Art. 63",
        });
      } else {
        const cons = cilConsumo.trim() === "" ? undefined : num(cilConsumo, 0);
        const c = cantidadCilindrosGLP({
          potenciaTotalKw,
          razonVaporizacionKwH: rv,
          cilindrosPorConsumo: cons,
        });
        out.push({
          id: "cilindros",
          titulo: "Equipo de cilindros de GLP",
          estado: c.errores.length ? "NO_CUMPLE" : "CUMPLE",
          detalle:
            `${c.cilindrosEnServicio} en servicio + reposición = ${c.cilindrosTotales} cilindros (vaporización ${c.porVaporizacion}${c.porConsumo !== null ? `, consumo ${c.porConsumo}` : ""}) · patio ≥ ${superficiePatioGLPMinM2(c.cilindrosTotales)} m².` +
            (c.errores.length ? ` ${c.errores.join(" ")}` : "") +
            (c.avisos.length ? ` ${c.avisos.join(" ")}` : ""),
          ref: "62.2, 63.3, 64.1.1",
        });
      }
    }

    out.push({
      id: "tablas",
      titulo: "Tablas del anexo no incorporadas",
      estado: "VERIFICAR",
      detalle:
        "Pérdida máxima admisible (Tabla VIII), simultaneidad (Tabla VII), potencias de artefactos y ventilación de recintos (Tablas XX-XXI) no están codificadas: verificar en el Diario Oficial del 19-07-2007.",
      ref: "Anexo DS 66",
    });
    return out;
  }, [
    tramos,
    gasType,
    potenciaTotalKw,
    maxVelocidadMs,
    presionServicio,
    presionInicial,
    presionDirecta,
    etapa,
    salidaRegulador,
    h2s,
    enterrada,
    interior,
    razonVap,
    cilConsumo,
  ]);

  const cumple = filas.filter((f) => f.estado === "CUMPLE").length;
  const noCumple = filas.filter((f) => f.estado === "NO_CUMPLE").length;
  const verificar = filas.filter((f) => f.estado === "VERIFICAR").length;

  return (
    <div className="mt-8 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <B2BSectionTitle numero="05" titulo="Verificación contra el DS N°66" />
        <div className="flex items-center gap-2">
          {!projectId && (
            <span className="font-mono text-caption text-[var(--text-muted)]">
              Sin proyecto: los datos no se guardan
            </span>
          )}
          {guardando && (
            <span className="font-mono text-caption text-[var(--text-muted)]">
              Guardando…
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 @3xl:grid-cols-4">
        <B2BKpi etiqueta="Cumplen" valor={cumple} />
        <B2BKpi etiqueta="No cumplen" valor={noCumple} alerta={noCumple > 0} />
        <B2BKpi etiqueta="Por verificar" valor={verificar} />
        <B2BKpi
          etiqueta="Estado"
          valor={noCumple === 0 ? "Sin bloqueos" : "Con bloqueos"}
          alerta={noCumple > 0}
          nota="No reemplaza la revisión del instalador SEC"
        />
      </div>

      <B2BPanel relleno="normal" marcas>
        <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-4">
          <Campo etiqueta="Presión de servicio (kPa)">
            <B2BInput
              type="number"
              step="0.1"
              value={presionServicio}
              onChange={(e) => setPresionServicio(e.target.value)}
            />
          </Campo>
          <Campo etiqueta="Presión inicial de la red (kPa)">
            <B2BInput
              type="number"
              step="0.1"
              value={presionInicial}
              onChange={(e) => setPresionInicial(e.target.value)}
            />
          </Campo>
          <Campo etiqueta="Presión de abastecimiento directo (kPa)">
            <B2BInput
              type="number"
              step="0.1"
              value={presionDirecta}
              onChange={(e) => setPresionDirecta(e.target.value)}
            />
          </Campo>
          <Campo etiqueta="Etapa del regulador">
            <B2BSelect
              value={etapa}
              onChange={(e) => setEtapa(e.target.value as typeof etapa)}
            >
              <option value="SEGUNDA_O_UNICA">Segunda etapa / única</option>
              <option value="PRIMERA">Primera etapa</option>
            </B2BSelect>
          </Campo>
          <Campo etiqueta="Salida del regulador (kPa)">
            <B2BInput
              type="number"
              step="0.1"
              value={salidaRegulador}
              onChange={(e) => setSalidaRegulador(e.target.value)}
            />
          </Campo>
          <Campo etiqueta="H₂S del gas (mg/m³S)">
            <B2BInput
              type="number"
              value={h2s}
              onChange={(e) => setH2s(e.target.value)}
            />
          </Campo>
          {gasType === "GLP" && (
            <>
              <Campo etiqueta="Razón de vaporización (kW/cilindro)">
                <B2BInput
                  type="number"
                  step="0.1"
                  value={razonVap}
                  onChange={(e) => setRazonVap(e.target.value)}
                />
              </Campo>
              <Campo etiqueta="Cilindros por consumo diario">
                <B2BInput
                  type="number"
                  value={cilConsumo}
                  onChange={(e) => setCilConsumo(e.target.value)}
                />
              </Campo>
            </>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-caption text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={interior}
              onChange={(e) => setInterior(e.target.checked)}
              className="h-6 w-6 shrink-0 accent-[var(--primary)]"
            />
            Red de polietileno dentro de edificio
          </label>
          <label className="flex items-center gap-2 text-caption text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={enterrada}
              onChange={(e) => setEnterrada(e.target.checked)}
              className="h-6 w-6 shrink-0 accent-[var(--primary)]"
            />
            Polietileno enterrado
          </label>
        </div>
        <p className="mt-4 text-caption text-[var(--text-muted)]">
          Potencia instalada: {potenciaTotalKw.toFixed(1)} kW · {tramos.length}{" "}
          tramo(s).
        </p>
      </B2BPanel>

      <B2BPanel>
        <ul className="divide-y divide-[var(--border-subtle)]">
          {filas.map((f) => (
            <li
              key={f.id}
              className="flex flex-col gap-2 p-4 @3xl:flex-row @3xl:items-start @3xl:gap-4"
            >
              <div className="w-28 shrink-0">
                <B2BBadge tono={TONO[f.estado]}>{TEXTO[f.estado]}</B2BBadge>
              </div>
              <div className="flex-1">
                <p className="text-caption font-semibold text-[var(--text-primary)]">
                  {f.titulo}
                </p>
                <p className="text-caption text-[var(--text-secondary)]">
                  {f.detalle}
                </p>
              </div>
              <span className="font-mono text-caption text-[var(--text-muted)]">
                {f.ref}
              </span>
            </li>
          ))}
        </ul>
      </B2BPanel>
    </div>
  );
}
