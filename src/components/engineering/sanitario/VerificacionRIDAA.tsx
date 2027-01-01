"use client";

/**
 * Verificación del proyecto sanitario contra el RIDAA (DS MOP N°50) y sus
 * anexos. Los artefactos, tramos de alcantarillado y cámaras vienen del
 * proyecto cargado en la pestaña; los demás datos son declaraciones del
 * proyectista y viven en el estado local del panel.
 */

import { useEffect, useMemo } from "react";
import { B2BBadge, B2BKpi, B2BPanel, B2BSectionTitle } from "@/components/b2b";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { B2BInput, B2BSelect } from "@/components/b2b/B2BInput";
import {
  resumenChequeos,
  verificarProyectoRIDAA,
  type ChequeoRIDAA,
  type ClaseRIDAA,
  type Estado,
} from "@/lib/sanitario/ridaa";
import type { SewerTramo } from "@/lib/engines/sewer";

interface Props {
  /** artefactos de la red de agua fría del proyecto */
  artefactos: { id: string; cantidad: number }[];
  /** consumo máximo diario del proyecto, m³/día */
  consumoDiarioM3: number;
  tramosAlcantarillado: SewerTramo[];
  camaras: { nombre: string; longitudM: number; diametroMm: number }[];
  /**
   * Proyecto al que se guarda la pestaña. Si viene nulo (modo herramienta
   * suelta) la pantalla funciona igual, pero en memoria: no se persiste nada.
   */
  projectId?: string;
  /**
   * Se llama con los chequeos cada vez que se recalculan. Lo usa la memoria
   * para volcar en el PDF exactamente lo que el proyectista ve en pantalla.
   */
  onChequeos?: (chequeos: ChequeoRIDAA[]) => void;
}

/**
 * Estado de la pestaña, persistido por proyecto
 * (`proyectos/{id}/herramientas/verificacion-ridaa`).
 */
export interface VerificacionRIDAAEstado {
  clase: ClaseRIDAA;
  pisos: number;
  abastecimiento: "MATRIZ" | "MECANICO";
  hospitalario: boolean;
  /** Presión en el llave de paso, m.c.a. (texto vacío = sin declarar). */
  presionLlave: string;
  /** Diámetro del medidor proyectado, mm. */
  medidor: string;
  /** Volumen del estanque total, m³. */
  estTotal: string;
  /** Volumen del estanque superior, m³. */
  estSup: string;
  /** Filtro de la tabla: mostrar solo los chequeos que no se cumplen. */
  soloIncumplen: boolean;
}

export function construirEstadoInicial(): VerificacionRIDAAEstado {
  return {
    clase: 1,
    pisos: 1,
    abastecimiento: "MATRIZ",
    hospitalario: false,
    presionLlave: "",
    medidor: "",
    estTotal: "",
    estSup: "",
    soloIncumplen: false,
  };
}

/** Normaliza un estado guardado: completa lo que falte con el valor inicial. */
export function normalizarEstado(bruto: unknown): VerificacionRIDAAEstado {
  const base = construirEstadoInicial();
  if (!bruto || typeof bruto !== "object") return base;
  const d = bruto as Partial<VerificacionRIDAAEstado>;
  return {
    clase: typeof d.clase === "number" ? d.clase : base.clase,
    pisos: typeof d.pisos === "number" ? d.pisos : base.pisos,
    abastecimiento: d.abastecimiento === "MECANICO" ? "MECANICO" : "MATRIZ",
    hospitalario: typeof d.hospitalario === "boolean" ? d.hospitalario : false,
    presionLlave: typeof d.presionLlave === "string" ? d.presionLlave : "",
    medidor: typeof d.medidor === "string" ? d.medidor : "",
    estTotal: typeof d.estTotal === "string" ? d.estTotal : "",
    estSup: typeof d.estSup === "string" ? d.estSup : "",
    soloIncumplen:
      typeof d.soloIncumplen === "boolean" ? d.soloIncumplen : false,
  };
}

const TONO: Record<Estado, "ok" | "alerta" | "pro" | "neutro"> = {
  CUMPLE: "ok",
  NO_CUMPLE: "alerta",
  ADVERTENCIA: "pro",
  INFO: "neutro",
};
const TEXTO: Record<Estado, string> = {
  CUMPLE: "Cumple",
  NO_CUMPLE: "No cumple",
  ADVERTENCIA: "Verificar",
  INFO: "Dato",
};

function num(v: string): number | undefined {
  if (v.trim() === "") return undefined;
  const n = parseFloat(v.replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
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

export default function VerificacionRIDAA({
  artefactos,
  consumoDiarioM3,
  tramosAlcantarillado,
  camaras,
  projectId,
  onChequeos,
}: Props) {
  const {
    estado: estadoCrudo,
    setEstado,
    guardando,
  } = useEstadoHerramienta<VerificacionRIDAAEstado>(
    projectId ?? null,
    "verificacion-ridaa",
    construirEstadoInicial(),
  );

  // Un documento guardado con campos que ya no aplican se completa con los
  // valores iniciales en vez de romper la pantalla.
  const estado = useMemo(() => normalizarEstado(estadoCrudo), [estadoCrudo]);

  const {
    clase,
    pisos,
    abastecimiento,
    hospitalario,
    presionLlave,
    medidor,
    estTotal,
    estSup,
    soloIncumplen,
  } = estado;

  const setClase = (v: ClaseRIDAA) =>
    setEstado((prev) => ({ ...prev, clase: v }));
  const setPisos = (v: number) => setEstado((prev) => ({ ...prev, pisos: v }));
  const setAbastecimiento = (v: "MATRIZ" | "MECANICO") =>
    setEstado((prev) => ({ ...prev, abastecimiento: v }));
  const setHospitalario = (v: boolean) =>
    setEstado((prev) => ({ ...prev, hospitalario: v }));
  const setPresionLlave = (v: string) =>
    setEstado((prev) => ({ ...prev, presionLlave: v }));
  const setMedidor = (v: string) =>
    setEstado((prev) => ({ ...prev, medidor: v }));
  const setEstTotal = (v: string) =>
    setEstado((prev) => ({ ...prev, estTotal: v }));
  const setEstSup = (v: string) =>
    setEstado((prev) => ({ ...prev, estSup: v }));
  const setSoloIncumplen = (v: React.SetStateAction<boolean>) =>
    setEstado((prev) => ({
      ...prev,
      soloIncumplen: typeof v === "function" ? v(prev.soloIncumplen) : v,
    }));

  const chequeos = useMemo(
    () =>
      verificarProyectoRIDAA({
        clase,
        pisos,
        hospitalario,
        abastecimiento,
        artefactos,
        consumoMaxDiarioM3: consumoDiarioM3,
        presionLlavePasoMca: num(presionLlave),
        medidorProyectadoMm: num(medidor),
        estanqueTotalM3: num(estTotal),
        estanqueSuperiorM3: num(estSup),
        tramosAlcantarillado: tramosAlcantarillado.map((t) => ({
          nombre: `${t.nudoOrigen}→${t.nudoDestino}`,
          diametroMm: t.diametroMm,
          pendientePct: t.pendientePercent,
          uehAcumuladas: t.uehAcumuladas,
          tipo: t.tipo,
        })),
        camaras: camaras.map((c) => ({
          nombre: c.nombre,
          longitudTramoM: c.longitudM,
          diametroMm: c.diametroMm,
        })),
      }),
    [
      clase,
      pisos,
      hospitalario,
      abastecimiento,
      artefactos,
      consumoDiarioM3,
      presionLlave,
      medidor,
      estTotal,
      estSup,
      tramosAlcantarillado,
      camaras,
    ],
  );
  useEffect(() => {
    onChequeos?.(chequeos);
  }, [chequeos, onChequeos]);
  const resumen = useMemo(() => resumenChequeos(chequeos), [chequeos]);
  const visibles: ChequeoRIDAA[] = soloIncumplen
    ? chequeos.filter((c) => c.estado === "NO_CUMPLE")
    : chequeos;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <B2BSectionTitle
          numero="04"
          titulo="Verificación contra el RIDAA (DS 50 MOP)"
        />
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
        <B2BKpi etiqueta="Cumplen" valor={resumen.cumple} />
        <B2BKpi
          etiqueta="No cumplen"
          valor={resumen.noCumple}
          alerta={resumen.noCumple > 0}
        />
        <B2BKpi etiqueta="Por verificar" valor={resumen.advertencia} />
        <B2BKpi
          etiqueta="Estado"
          valor={resumen.noCumple === 0 ? "Sin bloqueos" : "Con bloqueos"}
          alerta={resumen.noCumple > 0}
          nota="No reemplaza la revisión del prestador"
        />
      </div>

      <B2BPanel relleno="normal" marcas>
        <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-4">
          <Campo etiqueta="Clase de artefactos (Anexo 5)">
            <B2BSelect
              value={clase}
              onChange={(e) => setClase(Number(e.target.value) as ClaseRIDAA)}
            >
              <option value={1}>Clase 1 — privado</option>
              <option value={2}>Clase 2 — uso semipúblico</option>
              <option value={3}>Clase 3 — uso público</option>
            </B2BSelect>
          </Campo>
          <Campo etiqueta="Pisos del edificio">
            <B2BInput
              type="number"
              min={1}
              value={pisos}
              onChange={(e) => setPisos(Math.max(1, num(e.target.value) ?? 1))}
            />
          </Campo>
          <Campo etiqueta="Abastecimiento">
            <B2BSelect
              value={abastecimiento}
              onChange={(e) =>
                setAbastecimiento(e.target.value as "MATRIZ" | "MECANICO")
              }
            >
              <option value="MATRIZ">Desde la matriz</option>
              <option value="MECANICO">Medios mecánicos</option>
            </B2BSelect>
          </Campo>
          <Campo etiqueta="Presión tras llave de paso (m.c.a.)">
            <B2BInput
              type="number"
              value={presionLlave}
              onChange={(e) => setPresionLlave(e.target.value)}
            />
          </Campo>
          <Campo etiqueta="Medidor proyectado (mm)">
            <B2BInput
              type="number"
              value={medidor}
              onChange={(e) => setMedidor(e.target.value)}
            />
          </Campo>
          <Campo etiqueta="Estanques, volumen total (m³)">
            <B2BInput
              type="number"
              value={estTotal}
              onChange={(e) => setEstTotal(e.target.value)}
            />
          </Campo>
          <Campo etiqueta="Estanque superior (m³)">
            <B2BInput
              type="number"
              value={estSup}
              onChange={(e) => setEstSup(e.target.value)}
            />
          </Campo>
          <label className="flex items-center gap-2 self-end pb-2 text-caption text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={hospitalario}
              onChange={(e) => setHospitalario(e.target.checked)}
              className="h-6 w-6 shrink-0 accent-[var(--primary)]"
            />
            Establecimiento hospitalario
          </label>
        </div>
        <p className="mt-4 text-caption text-[var(--text-muted)]">
          Consumo máximo diario del proyecto: {consumoDiarioM3.toFixed(2)}{" "}
          m³/día · {artefactos.reduce((s, a) => s + a.cantidad, 0)} artefacto(s)
          · {tramosAlcantarillado.length} tramo(s) de alcantarillado.
        </p>
      </B2BPanel>

      <label className="flex items-center gap-2 text-caption text-[var(--text-primary)]">
        <input
          type="checkbox"
          checked={soloIncumplen}
          onChange={(e) => setSoloIncumplen(e.target.checked)}
          className="h-6 w-6 shrink-0 accent-[var(--primary)]"
        />
        Mostrar sólo incumplimientos
      </label>

      <B2BPanel>
        <ul className="divide-y divide-[var(--border-subtle)]">
          {visibles.length === 0 && (
            <li className="p-4 text-caption text-[var(--text-muted)]">
              Sin incumplimientos.
            </li>
          )}
          {visibles.map((c) => (
            <li
              key={c.id}
              className="flex flex-col gap-2 p-4 @3xl:flex-row @3xl:items-start @3xl:gap-4"
            >
              <div className="w-28 shrink-0">
                <B2BBadge tono={TONO[c.estado]}>{TEXTO[c.estado]}</B2BBadge>
              </div>
              <div className="flex-1">
                <p className="text-caption font-semibold text-[var(--text-primary)]">
                  {c.titulo}
                </p>
                <p className="text-caption text-[var(--text-secondary)]">
                  {c.detalle}
                </p>
              </div>
              <span className="font-mono text-caption text-[var(--text-muted)]">
                {c.referencia}
              </span>
            </li>
          ))}
        </ul>
      </B2BPanel>
    </div>
  );
}
