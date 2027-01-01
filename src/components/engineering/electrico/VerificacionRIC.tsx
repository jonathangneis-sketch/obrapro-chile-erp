"use client";

/**
 * Verificación del proyecto contra los pliegos RIC (N°02, N°03, N°05, N°06,
 * N°10, N°14 y N°18). Cada exigencia cita pliego y numeral. Los datos
 * ingresados viven en el estado local de la pestaña: son declaraciones del
 * proyectista, no resultados del motor de cálculo.
 */

import { useEffect, useMemo } from "react";
import { B2BBadge, B2BKpi, B2BPanel, B2BSectionTitle } from "@/components/b2b";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import {
  construirEstadoInicial,
  esProyectoDeReferencia,
  normalizarEstado,
  INICIAL,
  type VerificacionRICEstado,
} from "@/lib/electrico/estadoVerificacionRIC";
import {
  actualizarDesdeCuadroDeCargas,
  sembrarProyectoRIC,
  type DatosRealesRIC,
} from "@/lib/electrico/semillaVerificacion";
import { B2BInput, B2BSelect } from "@/components/b2b/B2BInput";
import { B2BButton } from "@/components/b2b/B2BButton";
import PliegosRICDeclaraciones from "@/components/engineering/electrico/PliegosRICDeclaraciones";
import DeclaracionTierraServicio from "@/components/engineering/electrico/DeclaracionTierraServicio";
import {
  aplicaRicN14,
  criteriosMemoriaExplicativa,
  exigeMemoriaExplicativa,
  resumenHallazgos,
  verificarProyectoRIC,
  type CircuitoProyecto,
  type EsquemaTierra,
  type HallazgoRIC,
  type ProyectoRIC,
  type TipoCircuito,
  type TipoInstalacion,
} from "@/lib/electrico/pliegos";

const TIPOS_INSTALACION: { v: TipoInstalacion; l: string }[] = [
  { v: "VIVIENDA", l: "Vivienda" },
  { v: "EDIFICIO_VIVIENDAS", l: "Edificio de viviendas" },
  { v: "OFICINA", l: "Oficina" },
  { v: "LOCAL_COMERCIAL", l: "Local comercial" },
  { v: "INDUSTRIAL", l: "Industrial" },
  { v: "LOCAL_REUNION", l: "Local de reunión" },
  { v: "AMBIENTE_EXPLOSIVO", l: "Ambiente explosivo" },
  { v: "OTRO", l: "Otro" },
];

const TIPOS_CIRCUITO: { v: TipoCircuito; l: string }[] = [
  { v: "ILUMINACION", l: "Iluminación" },
  { v: "ENCHUFES", l: "Enchufes" },
  { v: "MIXTO", l: "Mixto" },
  { v: "COCINA_LAVADERO", l: "Cocina / lavadero" },
  { v: "HORNO_COCINA", l: "Horno / cocina eléctrica" },
  { v: "FUERZA", l: "Fuerza" },
  { v: "CLIMA", l: "Climatización" },
  { v: "OTRO", l: "Otro" },
];

const ESTADO_TONO = {
  cumple: "ok",
  incumple: "alerta",
  verificar: "pro",
  no_aplica: "neutro",
} as const;

const ESTADO_TEXTO = {
  cumple: "Cumple",
  incumple: "No cumple",
  verificar: "Verificar",
  no_aplica: "No aplica",
} as const;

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

function Casilla({
  etiqueta,
  valor,
  onChange,
  bloqueada = false,
  titulo,
}: {
  etiqueta: string;
  valor: boolean;
  onChange: (v: boolean) => void;
  /** Lo declara el flujo guiado: aquí no se edita para no tener dos verdades. */
  bloqueada?: boolean;
  titulo?: string;
}) {
  return (
    <label
      title={titulo}
      className={`flex items-center gap-2 text-caption ${
        bloqueada ? "text-[var(--text-muted)]" : "text-[var(--text-primary)]"
      }`}
    >
      <input
        type="checkbox"
        checked={valor}
        disabled={bloqueada}
        onChange={(e) => onChange(e.target.checked)}
        className="h-6 w-6 shrink-0 accent-[var(--primary)]"
      />
      {etiqueta}
    </label>
  );
}

function num(v: string, def = 0): number {
  const n = parseFloat(v.replace(",", "."));
  return Number.isFinite(n) ? n : def;
}

export { construirEstadoInicial, normalizarEstado, INICIAL };
export type { VerificacionRICEstado };

export default function VerificacionRIC({
  projectId,
  semilla,
  alCambiarProyecto,
}: {
  projectId?: string;
  /** Avisa el proyecto declarado (lo usa el unilineal del paso Revisión). */
  alCambiarProyecto?: (p: ProyectoRIC) => void;
  /**
   * Datos reales del proyecto (flujo guiado). Si vienen, la verificación se
   * siembra con ellos en vez del proyecto de referencia y ofrece actualizarse
   * desde el cuadro de cargas.
   */
  semilla?: DatosRealesRIC;
}) {
  const {
    estado: estadoCrudo,
    setEstado,
    guardando,
    cargando,
  } = useEstadoHerramienta<VerificacionRICEstado>(
    projectId ?? null,
    "verificacion-ric",
    construirEstadoInicial(),
  );

  // El documento guardado puede venir con la forma anterior (sin envoltorio)
  // o con campos que la normativa actual ya no pide: se normaliza para que la
  // pantalla no se rompa.
  const estado = useMemo(() => normalizarEstado(estadoCrudo), [estadoCrudo]);

  const p = estado.proyecto;
  const soloIncumplen = estado.soloIncumplen;

  // Siembra única: solo si nadie ha tocado el proyecto de referencia.
  const semillaClave = semilla ? JSON.stringify(semilla) : "";
  const datosSemilla = useMemo(
    () => (semillaClave ? (JSON.parse(semillaClave) as DatosRealesRIC) : null),
    [semillaClave],
  );
  useEffect(() => {
    if (!datosSemilla || cargando || estado.sembrado) return;
    setEstado((prev) => {
      const actual = normalizarEstado(prev);
      return esProyectoDeReferencia(actual.proyecto)
        ? {
            ...actual,
            sembrado: true,
            proyecto: sembrarProyectoRIC(actual.proyecto, datosSemilla),
          }
        : { ...actual, sembrado: true };
    }, "Verificación sembrada con los datos del proyecto");
  }, [cargando, estado.sembrado, datosSemilla, setEstado]);

  // El tipo de instalación lo fija el paso «Tipo» del flujo: se sincroniza solo
  // (no es una declaración del tablero) para que el verificador no use una
  // clase distinta de la que eligió el proyectista.
  const tipoFlujo = semilla?.tipo ?? null;
  const conjuntoFlujo = semilla?.conjuntoHabitacional;
  const empalmeMTFlujo = semilla?.empalmeMT;
  useEffect(() => {
    if (!tipoFlujo || cargando || estado.sembrado !== true) return;
    const p0 = estado.proyecto;
    if (
      p0.tipo === tipoFlujo &&
      (conjuntoFlujo === undefined ||
        !!p0.conjuntoHabitacional === conjuntoFlujo) &&
      (empalmeMTFlujo === undefined || p0.empalmeMT === empalmeMTFlujo)
    )
      return;
    setEstado((prev) => {
      const actual = normalizarEstado(prev);
      return {
        ...actual,
        proyecto: {
          ...actual.proyecto,
          tipo: tipoFlujo,
          conjuntoHabitacional:
            conjuntoFlujo ?? actual.proyecto.conjuntoHabitacional,
          empalmeMT: empalmeMTFlujo ?? actual.proyecto.empalmeMT,
        },
      };
    }, "Tipo y empalme sincronizados con el flujo guiado");
  }, [
    tipoFlujo,
    conjuntoFlujo,
    empalmeMTFlujo,
    cargando,
    estado.sembrado,
    estado.proyecto,
    setEstado,
  ]);

  const cuadroCambio =
    !!semilla &&
    estado.sembrado === true &&
    JSON.stringify(estado.proyecto.circuitos) !==
      JSON.stringify(semilla.circuitos);
  const actualizarDesdeCuadro = () => {
    if (!semilla) return;
    setEstado((prev) => {
      const actual = normalizarEstado(prev);
      return {
        ...actual,
        proyecto: actualizarDesdeCuadroDeCargas(actual.proyecto, semilla),
      };
    }, "Verificación actualizada desde el cuadro de cargas");
  };

  // `setP` y `setSoloIncumplen` mantienen la firma de un setter de React para
  // no tocar el resto del componente: solo cambia de `useState` al setter del
  // hook, que además persiste.
  const setP = (accion: (o: ProyectoRIC) => ProyectoRIC) =>
    setEstado((prev) => ({ ...prev, proyecto: accion(prev.proyecto) }));
  const setSoloIncumplen = (v: React.SetStateAction<boolean>) =>
    setEstado((prev) => ({
      ...prev,
      soloIncumplen: typeof v === "function" ? v(prev.soloIncumplen) : v,
    }));

  const hallazgos = useMemo(() => verificarProyectoRIC(p), [p]);
  const resumen = useMemo(() => resumenHallazgos(hallazgos), [hallazgos]);
  const memoria = useMemo(() => exigeMemoriaExplicativa(p), [p]);
  const criteriosMemoria = useMemo(() => criteriosMemoriaExplicativa(p), [p]);
  useEffect(() => {
    alCambiarProyecto?.(p);
  }, [p, alCambiarProyecto]);
  const n14 = useMemo(() => aplicaRicN14(p), [p]);

  const porPliego = useMemo(() => {
    const m = new Map<string, HallazgoRIC[]>();
    for (const h of hallazgos) {
      if (soloIncumplen && h.estado !== "incumple") continue;
      m.set(h.pliego, [...(m.get(h.pliego) ?? []), h]);
    }
    return Array.from(m.entries());
  }, [hallazgos, soloIncumplen]);

  const set = <K extends keyof ProyectoRIC>(k: K, v: ProyectoRIC[K]) =>
    setP((o) => ({ ...o, [k]: v }));
  const setTab = (patch: Partial<ProyectoRIC["tablero"]>) =>
    setP((o) => ({ ...o, tablero: { ...o.tablero, ...patch } }));
  const setCirc = (i: number, patch: Partial<CircuitoProyecto>) =>
    setP((o) => ({
      ...o,
      circuitos: o.circuitos.map((c, k) => (k === i ? { ...c, ...patch } : c)),
    }));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <B2BSectionTitle
          numero="01"
          titulo="Verificación contra los pliegos RIC"
        />
        <div className="flex items-center gap-2">
          {cuadroCambio && (
            <B2BButton variant="outline" onClick={actualizarDesdeCuadro}>
              Actualizar desde el cuadro de cargas
            </B2BButton>
          )}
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
        <B2BKpi etiqueta="Exigencias evaluadas" valor={resumen.total} />
        <B2BKpi
          etiqueta="Cumplen"
          valor={resumen.cumplen}
          nota={
            resumen.porVerificar > 0
              ? `${resumen.porVerificar} por verificar (sin datos)`
              : undefined
          }
        />
        <B2BKpi
          etiqueta="No cumplen"
          valor={resumen.incumplen}
          alerta={resumen.incumplen > 0}
          nota={
            resumen.bloqueantes > 0
              ? `${resumen.bloqueantes} bloqueante(s)`
              : undefined
          }
        />
        <B2BKpi
          etiqueta="Estado"
          valor={resumen.aprobado ? "Sin bloqueos" : "Con bloqueos"}
          alerta={!resumen.aprobado}
          nota="No reemplaza la revisión del instalador"
        />
      </div>

      <B2BPanel relleno="normal" marcas>
        <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-4">
          <Campo etiqueta="Tipo de instalación">
            <B2BSelect
              value={p.tipo}
              disabled={!!tipoFlujo}
              title={
                tipoFlujo
                  ? "Lo fija el tipo de proyecto elegido en el paso «Tipo»"
                  : undefined
              }
              onChange={(e) => set("tipo", e.target.value as TipoInstalacion)}
            >
              {TIPOS_INSTALACION.map((t) => (
                <option key={t.v} value={t.v}>
                  {t.l}
                </option>
              ))}
            </B2BSelect>
          </Campo>
          <Campo etiqueta="Superficie (m²)">
            <B2BInput
              type="number"
              value={p.superficieM2}
              onChange={(e) => set("superficieM2", num(e.target.value))}
            />
          </Campo>
          <Campo etiqueta="Potencia instalada (kW)">
            <B2BInput
              type="number"
              value={p.potenciaInstaladaKw}
              onChange={(e) => set("potenciaInstaladaKw", num(e.target.value))}
            />
          </Campo>
          <Campo etiqueta="Esquema de tierra">
            <B2BSelect
              value={p.esquemaTierra}
              onChange={(e) =>
                set("esquemaTierra", e.target.value as EsquemaTierra)
              }
            >
              {["TN-S", "TN-C-S", "TN-C", "TT", "IT"].map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </B2BSelect>
          </Campo>
          <Campo etiqueta="Empalme (A)">
            <B2BInput
              type="number"
              value={p.empalmeAmp ?? ""}
              onChange={(e) => set("empalmeAmp", num(e.target.value))}
            />
          </Campo>
          <Campo etiqueta="Alimentador (mm²)">
            <B2BInput
              type="number"
              value={p.alimentadorSeccionMm2 ?? ""}
              onChange={(e) =>
                set("alimentadorSeccionMm2", num(e.target.value))
              }
            />
          </Campo>
          <Campo etiqueta="ΔV alimentador (%)">
            <B2BInput
              type="number"
              step="0.1"
              value={p.caidaAlimentadorPct ?? ""}
              onChange={(e) => set("caidaAlimentadorPct", num(e.target.value))}
            />
          </Campo>
          <Campo etiqueta="ΔV derivación (%)">
            <B2BInput
              type="number"
              step="0.1"
              value={p.caidaDerivacionPct ?? ""}
              onChange={(e) => set("caidaDerivacionPct", num(e.target.value))}
            />
          </Campo>
          <Campo etiqueta="Resistencia de tierra de servicio (Ω)">
            <B2BInput
              type="number"
              value={p.resistenciaTierraServicioOhm ?? ""}
              onChange={(e) =>
                set(
                  "resistenciaTierraServicioOhm",
                  e.target.value === "" ? undefined : num(e.target.value),
                )
              }
            />
          </Campo>
          <Campo etiqueta="Reserva en tablero (%)">
            <B2BInput
              type="number"
              value={p.tablero.reservaPct}
              onChange={(e) => setTab({ reservaPct: num(e.target.value) })}
            />
          </Campo>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 @3xl:grid-cols-4">
          <Casilla
            etiqueta="Proyecto nuevo"
            valor={p.nuevo}
            onChange={(v) => set("nuevo", v)}
          />
          <Casilla
            etiqueta="Empalme en media tensión"
            valor={p.empalmeMT}
            bloqueada={empalmeMTFlujo !== undefined}
            titulo={
              empalmeMTFlujo !== undefined
                ? "Lo fija la tensión del empalme declarada en el paso «Datos»"
                : undefined
            }
            onChange={(v) => set("empalmeMT", v)}
          />
          <Casilla
            etiqueta="Horno/cocina eléctrica"
            valor={!!p.hornoCocinaElectrica}
            onChange={(v) => set("hornoCocinaElectrica", v)}
          />
          <Casilla
            etiqueta="Interruptor general omnipolar"
            valor={p.tablero.omnipolarGeneral}
            onChange={(v) => setTab({ omnipolarGeneral: v })}
          />
          <Casilla
            etiqueta="Luz piloto por fase"
            valor={p.tablero.lucesPilotoPorFase}
            onChange={(v) => setTab({ lucesPilotoPorFase: v })}
          />
          <Casilla
            etiqueta="Instrumentos V e I"
            valor={p.tablero.instrumentosVyI}
            onChange={(v) => setTab({ instrumentosVyI: v })}
          />
          <Casilla
            etiqueta="Conjunto habitacional (RIC N°18 6.2.1.2)"
            valor={!!p.conjuntoHabitacional}
            onChange={(v) => set("conjuntoHabitacional", v)}
          />
        </div>
        <DeclaracionTierraServicio
          valor={p.tierraServicio}
          onChange={(v) => set("tierraServicio", v)}
        />
      </B2BPanel>

      <PliegosRICDeclaraciones
        proyecto={p}
        onChange={(pliegos) => set("pliegos", pliegos)}
      />

      <B2BPanel relleno="normal">
        <div className="mb-4 flex items-center justify-between">
          <span className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
            Circuitos declarados
          </span>
          <B2BButton
            variant="outline"
            onClick={() =>
              setP((o) => ({
                ...o,
                circuitos: [
                  ...o.circuitos,
                  {
                    id: `C${o.circuitos.length + 1}`,
                    tipo: "ENCHUFES",
                    inA: 16,
                    seccionMm2: 2.5,
                    diferencial30mA: true,
                  },
                ],
              }))
            }
          >
            Agregar circuito
          </B2BButton>
        </div>
        <div className="flex flex-col gap-2">
          {p.circuitos.map((c, i) => (
            <div
              key={i}
              className="grid grid-cols-2 items-end gap-2 @3xl:grid-cols-6"
            >
              <Campo etiqueta="Id">
                <B2BInput
                  value={c.id}
                  onChange={(e) => setCirc(i, { id: e.target.value })}
                />
              </Campo>
              <Campo etiqueta="Tipo">
                <B2BSelect
                  value={c.tipo}
                  onChange={(e) =>
                    setCirc(i, { tipo: e.target.value as TipoCircuito })
                  }
                >
                  {TIPOS_CIRCUITO.map((t) => (
                    <option key={t.v} value={t.v}>
                      {t.l}
                    </option>
                  ))}
                </B2BSelect>
              </Campo>
              <Campo etiqueta="In (A)">
                <B2BInput
                  type="number"
                  value={c.inA}
                  onChange={(e) => setCirc(i, { inA: num(e.target.value) })}
                />
              </Campo>
              <Campo etiqueta="Sección (mm²)">
                <B2BInput
                  type="number"
                  step="0.5"
                  value={c.seccionMm2}
                  onChange={(e) =>
                    setCirc(i, { seccionMm2: num(e.target.value) })
                  }
                />
              </Campo>
              <Casilla
                etiqueta="Diferencial ≤ 30 mA"
                valor={c.diferencial30mA}
                onChange={(v) => setCirc(i, { diferencial30mA: v })}
              />
              <B2BButton
                variant="ghost"
                onClick={() =>
                  setP((o) => ({
                    ...o,
                    circuitos: o.circuitos.filter((_, k) => k !== i),
                  }))
                }
              >
                Quitar
              </B2BButton>
            </div>
          ))}
        </div>
      </B2BPanel>

      <B2BPanel relleno="normal">
        <div className="flex flex-wrap items-center gap-4">
          <B2BBadge tono={memoria.exige ? "pro" : "neutro"}>
            {memoria.exige
              ? "Memoria explicativa exigida"
              : "Memoria explicativa no exigida"}
          </B2BBadge>
          <B2BBadge tono={n14 ? "pro" : "neutro"}>
            {n14 ? "Aplica RIC N°14" : "No aplica RIC N°14"}
          </B2BBadge>
        </div>
        <ul className="mt-4 grid gap-2">
          {criteriosMemoria.map((c) => (
            <li
              key={c.numeral + c.criterio}
              className="flex flex-wrap items-baseline gap-x-2 text-caption text-[var(--text-secondary)]"
            >
              <span className="font-mono text-caption text-[var(--text-muted)]">
                RIC N°18 {c.numeral}
              </span>
              <span className="text-[var(--text-primary)]">{c.criterio}</span>
              <span>· {c.aplica ? "aplica" : "no aplica"} ({c.detalle})</span>
            </li>
          ))}
        </ul>
      </B2BPanel>

      <div className="flex items-center justify-between">
        <B2BSectionTitle
          numero="02"
          titulo="Exigencias por pliego"
          className="flex-1"
        />
        <Casilla
          etiqueta="Solo las que no cumplen"
          valor={soloIncumplen}
          onChange={setSoloIncumplen}
        />
      </div>

      {porPliego.length === 0 && (
        <B2BPanel relleno="amplio" vacio className="text-center text-caption text-[var(--text-muted)]">
          Sin exigencias que mostrar.
        </B2BPanel>
      )}

      {porPliego.map(([pliego, items]) => (
        <B2BPanel key={pliego} className="overflow-hidden">
          <div className="border-b border-[var(--border-default)] bg-[var(--bg-elevated)] px-4 py-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
            {pliego}
          </div>
          <ul className="divide-y divide-[var(--border-subtle)]">
            {items.map((h) => (
              <li
                key={h.id}
                className="flex flex-col gap-2 px-4 py-4 @3xl:flex-row @3xl:items-start @3xl:gap-4"
              >
                <div className="w-28 shrink-0">
                  <B2BBadge tono={ESTADO_TONO[h.estado]}>
                    {ESTADO_TEXTO[h.estado]}
                  </B2BBadge>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-caption text-[var(--text-primary)]">
                    {h.exigencia}
                  </p>
                  <p className="text-caption text-[var(--text-secondary)]">
                    {h.detalle}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-caption text-[var(--text-muted)]">
                  {h.pliego} · {h.numeral}
                </span>
              </li>
            ))}
          </ul>
        </B2BPanel>
      ))}
    </div>
  );
}
