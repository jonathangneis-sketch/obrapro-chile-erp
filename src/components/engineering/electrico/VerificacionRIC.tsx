"use client";

/**
 * Verificación del proyecto contra los pliegos RIC (N°02, N°03, N°05, N°06,
 * N°10, N°14 y N°18). Cada exigencia cita pliego y numeral. Los datos
 * ingresados viven en el estado local de la pestaña: son declaraciones del
 * proyectista, no resultados del motor de cálculo.
 */

import { useMemo } from "react";
import { B2BBadge, B2BKpi, B2BPanel, B2BSectionTitle } from "@/components/b2b";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { B2BInput, B2BSelect } from "@/components/b2b/B2BInput";
import { B2BButton } from "@/components/b2b/B2BButton";
import {
  aplicaRicN14,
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

const INICIAL: ProyectoRIC = {
  tipo: "VIVIENDA",
  nuevo: true,
  superficieM2: 80,
  potenciaInstaladaKw: 6,
  empalmeMT: false,
  esquemaTierra: "TN-S",
  empalmeAmp: 32,
  alimentadorSeccionMm2: 6,
  caidaAlimentadorPct: 1,
  caidaDerivacionPct: 2,
  circuitos: [
    {
      id: "C1",
      tipo: "ILUMINACION",
      inA: 10,
      seccionMm2: 1.5,
      diferencial30mA: true,
    },
    {
      id: "C2",
      tipo: "ENCHUFES",
      inA: 16,
      seccionMm2: 2.5,
      diferencial30mA: true,
    },
    {
      id: "C3",
      tipo: "COCINA_LAVADERO",
      inA: 16,
      seccionMm2: 2.5,
      diferencial30mA: true,
    },
  ],
  tablero: {
    omnipolarGeneral: true,
    lucesPilotoPorFase: false,
    instrumentosVyI: false,
    reservaPct: 25,
    gradoIP: 20,
    ubicacion: "INTERIOR",
  },
  memoria: {},
};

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
    <label className="flex flex-col gap-1">
      <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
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
}: {
  etiqueta: string;
  valor: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-[11px] text-[var(--text-primary)]">
      <input
        type="checkbox"
        checked={valor}
        onChange={(e) => onChange(e.target.checked)}
        className="h-3.5 w-3.5 accent-[var(--primary)]"
      />
      {etiqueta}
    </label>
  );
}

function num(v: string, def = 0): number {
  const n = parseFloat(v.replace(",", "."));
  return Number.isFinite(n) ? n : def;
}

/**
 * Estado de la pestaña, persistido por proyecto.
 *
 * Antes vivía en `useState`: el proyectista llenaba treinta campos, cambiaba
 * de pestaña y los perdía. Ahora va a
 * `proyectos/{id}/herramientas/verificacion-ric` (mismo servicio que el resto
 * de las memorias de ingeniería), y con `projectId` nulo sigue funcionando en
 * memoria, como el modo herramienta suelta.
 */
export interface VerificacionRICEstado {
  /** Declaraciones del proyectista y datos del proyecto. */
  proyecto: ProyectoRIC;
  /** Filtro de la tabla: mostrar solo las exigencias que no se cumplen. */
  soloIncumplen: boolean;
}

export function construirEstadoInicial(): VerificacionRICEstado {
  return { proyecto: INICIAL, soloIncumplen: false };
}

/**
 * Migra un estado guardado antes de que existiera la pestaña.
 *
 * Un documento guardado con la forma anterior (el `ProyectoRIC` suelto, sin
 * envoltorio) se acepta y se normaliza: si falta un campo, se completa con el
 * valor inicial en vez de romper la pantalla.
 */
export function normalizarEstado(bruto: unknown): VerificacionRICEstado {
  const base = construirEstadoInicial();
  if (!bruto || typeof bruto !== "object") return base;
  const dato = bruto as Partial<VerificacionRICEstado> & {
    proyecto?: Partial<ProyectoRIC>;
  };
  // Forma nueva: { proyecto, soloIncumplen }.
  // Forma anterior: el ProyectoRIC se guardaba suelto, sin envoltorio. Se
  // reconoce por NO traer la clave `proyecto` y traer alguna del proyecto.
  const esFormaAnterior =
    dato.proyecto === undefined &&
    (dato as Partial<ProyectoRIC>).tipo !== undefined;
  const proyecto = esFormaAnterior
    ? (bruto as Partial<ProyectoRIC>)
    : (dato.proyecto ?? {});
  return {
    proyecto: { ...base.proyecto, ...proyecto },
    soloIncumplen:
      typeof dato.soloIncumplen === "boolean" ? dato.soloIncumplen : false,
  };
}

export default function VerificacionRIC({ projectId }: { projectId?: string }) {
  const {
    estado: estadoCrudo,
    setEstado,
    guardando,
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
          {!projectId && (
            <span className="font-mono text-[10px] text-[var(--text-muted)]">
              Sin proyecto: los datos no se guardan
            </span>
          )}
          {guardando && (
            <span className="font-mono text-[10px] text-[var(--text-muted)]">
              Guardando…
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 @3xl:grid-cols-4">
        <B2BKpi etiqueta="Exigencias evaluadas" valor={resumen.total} />
        <B2BKpi etiqueta="Cumplen" valor={resumen.cumplen} />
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

      <B2BPanel className="p-5" marcas>
        <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-4">
          <Campo etiqueta="Tipo de instalación">
            <B2BSelect
              value={p.tipo}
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

        <div className="mt-4 grid grid-cols-2 gap-3 @3xl:grid-cols-4">
          <Casilla
            etiqueta="Proyecto nuevo"
            valor={p.nuevo}
            onChange={(v) => set("nuevo", v)}
          />
          <Casilla
            etiqueta="Empalme en media tensión"
            valor={p.empalmeMT}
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
        </div>
      </B2BPanel>

      <B2BPanel className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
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

      <B2BPanel className="p-5">
        <div className="flex flex-wrap items-center gap-3">
          <B2BBadge tono={memoria.exige ? "pro" : "neutro"}>
            {memoria.exige
              ? "Memoria explicativa exigida"
              : "Memoria explicativa no exigida"}
          </B2BBadge>
          <B2BBadge tono={n14 ? "pro" : "neutro"}>
            {n14 ? "Aplica RIC N°14" : "No aplica RIC N°14"}
          </B2BBadge>
          {memoria.motivos.map((m) => (
            <span key={m} className="text-[11px] text-[var(--text-secondary)]">
              {m}
            </span>
          ))}
        </div>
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
        <B2BPanel
          vacio
          className="p-6 text-center text-[11px] text-[var(--text-muted)]"
        >
          Sin exigencias que mostrar.
        </B2BPanel>
      )}

      {porPliego.map(([pliego, items]) => (
        <B2BPanel key={pliego} className="overflow-hidden">
          <div className="border-b border-[var(--border-default)] bg-[var(--bg-elevated)] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-widest text-[var(--text-primary)]">
            {pliego}
          </div>
          <ul className="divide-y divide-[var(--border-subtle)]">
            {items.map((h) => (
              <li
                key={h.id}
                className="flex flex-col gap-1 px-4 py-3 @3xl:flex-row @3xl:items-start @3xl:gap-4"
              >
                <div className="w-28 shrink-0">
                  <B2BBadge tono={ESTADO_TONO[h.estado]}>
                    {ESTADO_TEXTO[h.estado]}
                  </B2BBadge>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] text-[var(--text-primary)]">
                    {h.exigencia}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {h.detalle}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[10px] text-[var(--text-muted)]">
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
