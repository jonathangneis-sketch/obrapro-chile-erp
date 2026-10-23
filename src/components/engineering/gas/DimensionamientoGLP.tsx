"use client";

/**
 * Dimensionamiento de equipos de cilindros de GLP — DS N°66/2007, Arts. 62 a 66.
 *
 * Flujo: Proyecto → Artefactos → Ubicación → Resultado (equipo, gabinete, distancias).
 * Toda cifra sale de `dimensionarEquipoGLP` y funciones hermanas (cálculo puro, con
 * pruebas). Este componente sólo captura datos y presenta.
 *
 * Honestidad: las Tablas XVI, XVII, XVIII, XIX, las temperaturas por comuna y la
 * fórmula f.7 vienen como imagen del Diario Oficial y NO están contrastadas
 * (ver `glpTablasTranscritas.ts`). Mientras sea así, el resultado se rotula
 * «ESTIMATIVO» en pantalla y nunca se presenta como cumplimiento.
 */

import { useEffect, useMemo } from "react";
import { B2BBadge, B2BKpi, B2BPanel, B2BSectionTitle } from "@/components/b2b";
import { B2BInput, B2BSelect } from "@/components/b2b/B2BInput";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import {
  ARTEFACTOS_GLP_REFERENCIA,
  comunasConTemperatura,
  dimensionarEquipoGLP,
  distanciasSeguridadGLP,
  evaluarUbicacionGLP,
  gabineteGLP,
  nivelConsumoPorSuperficie,
  type EstadoHallazgoGLP,
  resumirEquipoGLP,
  type FrecuenciaConsumo,
  type ResumenEquipoGLP,
  type TipoUbicacionGLP,
} from "@/lib/gas/ds66";

interface ArtefactoFila {
  nombre: string;
  cantidad: number;
}

export interface EstadoDimensionamientoGLP {
  comuna: string;
  temperaturaManual: string;
  superficieM2: string;
  frecuencia: FrecuenciaConsumo;
  capacidadKg: 15 | 45;
  artefactos: ArtefactoFila[];
  transitoPublico: boolean;
  ubicacion: TipoUbicacionGLP;
  patioSuperficieM2: string;
  patioCieloAbierto: "" | "si" | "no";
  patioNivelNoInferior: "" | "si" | "no";
  recintoVolumenM3: string;
  recintoSuperficieM2: string;
  recintoVentilacionM2: string;
  recintoPisoNivelCalle: "" | "si" | "no";
  techoJustificadoSEC: "" | "si" | "no";
  techoSinDanoEstructural: "" | "si" | "no";
  techoAireLibreDistancias: "" | "si" | "no";
  techoSinMurosEncerrados: "" | "si" | "no";
}

const ESTADO_INICIAL: EstadoDimensionamientoGLP = {
  comuna: "",
  temperaturaManual: "",
  superficieM2: "",
  frecuencia: "intermitente",
  capacidadKg: 45,
  artefactos: [{ nombre: "Cocina", cantidad: 1 }],
  transitoPublico: false,
  ubicacion: "patio",
  patioSuperficieM2: "",
  patioCieloAbierto: "",
  patioNivelNoInferior: "",
  recintoVolumenM3: "",
  recintoSuperficieM2: "",
  recintoVentilacionM2: "",
  recintoPisoNivelCalle: "",
  techoJustificadoSEC: "",
  techoSinDanoEstructural: "",
  techoAireLibreDistancias: "",
  techoSinMurosEncerrados: "",
};

interface Props {
  projectId: string | null;
  /** Comuna del proyecto, para prellenar la temperatura de cálculo. */
  comunaProyecto?: string;
  /** Entrega el resumen para la memoria (PDF). `null` si todavía no hay equipo calculado. */
  onResumen?: (resumen: ResumenEquipoGLP | null) => void;
}

function num(v: string): number | undefined {
  if (v.trim() === "") return undefined;
  const n = parseFloat(v.replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
}

function triestado(v: "" | "si" | "no"): boolean | undefined {
  return v === "" ? undefined : v === "si";
}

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

function SiNo({
  etiqueta,
  valor,
  onChange,
}: {
  etiqueta: string;
  valor: "" | "si" | "no";
  onChange: (v: "" | "si" | "no") => void;
}) {
  return (
    <Campo etiqueta={etiqueta}>
      <B2BSelect
        value={valor}
        onChange={(e) => onChange(e.target.value as "" | "si" | "no")}
      >
        <option value="">Sin declarar</option>
        <option value="si">Sí</option>
        <option value="no">No</option>
      </B2BSelect>
    </Campo>
  );
}

const TONO_HALLAZGO: Record<EstadoHallazgoGLP, "ok" | "alerta" | "pro"> = {
  cumple: "ok",
  incumple: "alerta",
  verificar: "pro",
};
const TEXTO_HALLAZGO: Record<EstadoHallazgoGLP, string> = {
  cumple: "Cumple",
  incumple: "No cumple",
  verificar: "Verificar",
};

/** Esquema del equipo: cilindros en fila, colector, regulador y salida. Sólo estructura, sin cotas inventadas. */
function EsquemaEquipo({
  enServicio,
  reposicion,
}: {
  enServicio: number;
  reposicion: number;
}) {
  const n = enServicio + reposicion;
  const ancho = Math.max(320, 40 + n * 34 + 150);
  const x0 = 24;
  return (
    <svg
      viewBox={`0 0 ${ancho} 150`}
      role="img"
      aria-label={`Esquema del equipo: ${enServicio} cilindros en servicio y ${reposicion} de reposición`}
      className="w-full max-w-[560px]"
      style={{ color: "var(--text-primary)" }}
    >
      <line
        x1={x0}
        y1={40}
        x2={x0 + n * 34}
        y2={40}
        stroke="currentColor"
        strokeWidth={1.5}
      />
      {Array.from({ length: n }).map((_, i) => {
        const enServ = i < enServicio;
        const x = x0 + i * 34;
        return (
          <g key={i}>
            <line
              x1={x + 12}
              y1={40}
              x2={x + 12}
              y2={62}
              stroke="currentColor"
              strokeWidth={1}
            />
            <rect
              x={x}
              y={62}
              width={24}
              height={62}
              fill={enServ ? "var(--text-primary)" : "none"}
              stroke="currentColor"
              strokeWidth={1.2}
              strokeDasharray={enServ ? undefined : "3 2"}
            />
          </g>
        );
      })}
      <line
        x1={x0 + n * 34}
        y1={40}
        x2={x0 + n * 34 + 40}
        y2={40}
        stroke="currentColor"
        strokeWidth={1.5}
      />
      <rect
        x={x0 + n * 34 + 40}
        y={28}
        width={26}
        height={24}
        fill="none"
        stroke="var(--primary)"
        strokeWidth={1.5}
      />
      <line
        x1={x0 + n * 34 + 66}
        y1={40}
        x2={x0 + n * 34 + 110}
        y2={40}
        stroke="currentColor"
        strokeWidth={1.5}
      />
      <text
        x={x0 + n * 34 + 53}
        y={20}
        textAnchor="middle"
        fontSize={10}
        fill="currentColor"
        fontFamily="var(--font-mono, monospace)"
      >
        REG.
      </text>
      <text
        x={x0}
        y={142}
        fontSize={10}
        fill="currentColor"
        fontFamily="var(--font-mono, monospace)"
      >
        {enServicio} en servicio (sólido) + {reposicion} reposición (trazo)
      </text>
    </svg>
  );
}

export default function DimensionamientoGLP({
  projectId,
  comunaProyecto,
  onResumen,
}: Props) {
  const { estado, setEstado } = useEstadoHerramienta<EstadoDimensionamientoGLP>(
    projectId,
    "glp-dimensionamiento",
    ESTADO_INICIAL,
  );
  const e = useMemo(() => ({ ...ESTADO_INICIAL, ...estado }), [estado]);
  const patch = (p: Partial<EstadoDimensionamientoGLP>) =>
    setEstado((prev) => ({ ...ESTADO_INICIAL, ...prev, ...p }));

  const comunas = useMemo(() => comunasConTemperatura(), []);
  const comunaEfectiva =
    e.comuna ||
    (comunaProyecto && comunas.includes(comunaProyecto) ? comunaProyecto : "");
  const superficie = num(e.superficieM2) ?? 0;
  const nivel = superficie > 0 ? nivelConsumoPorSuperficie(superficie) : null;

  const r = useMemo(
    () =>
      dimensionarEquipoGLP({
        comuna: comunaEfectiva || undefined,
        temperaturaC: num(e.temperaturaManual),
        superficieM2: superficie,
        frecuencia: e.frecuencia,
        capacidadKg: e.capacidadKg,
        artefactos: e.artefactos.map((a) => ({
          nombre: a.nombre,
          cantidad: a.cantidad,
        })),
      }),
    [
      comunaEfectiva,
      e.temperaturaManual,
      superficie,
      e.frecuencia,
      e.capacidadKg,
      e.artefactos,
    ],
  );

  const cil = r.equipo?.cilindrosTotales ?? 0;
  const enServicio = r.equipo?.cilindrosEnServicio ?? 0;
  const gab = cil > 0 ? gabineteGLP(cil, e.transitoPublico) : null;
  const dist = cil > 0 ? distanciasSeguridadGLP(cil) : null;
  const ubic = useMemo(
    () =>
      cil > 0
        ? evaluarUbicacionGLP({
            tipo: e.ubicacion,
            cilindros: cil,
            patioSuperficieM2: num(e.patioSuperficieM2),
            patioCieloAbierto: triestado(e.patioCieloAbierto),
            patioNivelNoInferior: triestado(e.patioNivelNoInferior),
            recintoVolumenM3: num(e.recintoVolumenM3),
            recintoSuperficieM2: num(e.recintoSuperficieM2),
            recintoVentilacionM2: num(e.recintoVentilacionM2),
            recintoPisoNivelCalle: triestado(e.recintoPisoNivelCalle),
            techoJustificadoSEC: triestado(e.techoJustificadoSEC),
            techoSinDanoEstructural: triestado(e.techoSinDanoEstructural),
            techoAireLibreDistancias: triestado(e.techoAireLibreDistancias),
            techoSinMurosEncerrados: triestado(e.techoSinMurosEncerrados),
          })
        : [],
    [cil, e],
  );

  useEffect(() => {
    if (!onResumen) return;
    onResumen(
      r.equipo
        ? resumirEquipoGLP(
            { frecuencia: e.frecuencia, capacidadKg: e.capacidadKg },
            r,
            {
              gabinete: gab,
              distancias: dist,
              ubicacion: ubic,
            },
          )
        : null,
    );
  }, [onResumen, r, e.frecuencia, e.capacidadKg, gab, dist, ubic]);

  const setArt = (i: number, p: Partial<ArtefactoFila>) =>
    patch({
      artefactos: e.artefactos.map((a, j) => (j === i ? { ...a, ...p } : a)),
    });

  return (
    <section
      className="flex flex-col gap-4"
      aria-label="Dimensionamiento de equipo de cilindros de GLP"
    >
      <B2BSectionTitle
        numero="01"
        titulo="Equipo de cilindros GLP · DS 66 arts. 62–66"
      />

      {!r.contrastado && (
        <B2BPanel className="p-3" style={{ borderColor: "var(--primary)" }}>
          <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
            <B2BBadge tono="pro">Estimativo</B2BBadge> Las Tablas XVI a XIX, las
            temperaturas por comuna y la fórmula f.7 del DS 66 se publicaron
            como imagen en el Diario Oficial (19-07-2007, pp. 37–38) y aún no se
            contrastan contra el original. Úselo para anteproyecto; no lo
            presente a la SEC sin verificar esos valores.
          </p>
        </B2BPanel>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* ── Proyecto ─────────────────────────────────────────────── */}
        <B2BPanel className="flex flex-col gap-3 p-4">
          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--primary)]">
            Proyecto
          </span>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo etiqueta="Comuna (temperatura de cálculo)">
              <B2BSelect
                value={comunaEfectiva}
                onChange={(ev) => patch({ comuna: ev.target.value })}
              >
                <option value="">Seleccione…</option>
                {comunas.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </B2BSelect>
            </Campo>
            <Campo etiqueta="Temperatura manual °C (opcional)">
              <B2BInput
                inputMode="decimal"
                value={e.temperaturaManual}
                placeholder="según Tabla XVIII"
                onChange={(ev) => patch({ temperaturaManual: ev.target.value })}
              />
            </Campo>
            <Campo etiqueta="Superficie construida m²">
              <B2BInput
                inputMode="decimal"
                value={e.superficieM2}
                onChange={(ev) => patch({ superficieM2: ev.target.value })}
              />
            </Campo>
            <Campo
              etiqueta={`Nivel de consumo${nivel ? "" : " (según superficie)"}`}
            >
              <div className="py-2 font-mono text-[11px] text-[var(--text-primary)]">
                {nivel ?? "—"}
              </div>
            </Campo>
            <Campo etiqueta="Consumo">
              <B2BSelect
                value={e.frecuencia}
                onChange={(ev) =>
                  patch({ frecuencia: ev.target.value as FrecuenciaConsumo })
                }
              >
                <option value="intermitente">Intermitente</option>
                <option value="continuo">Continuo</option>
              </B2BSelect>
            </Campo>
            <Campo etiqueta="Cilindro">
              <B2BSelect
                value={String(e.capacidadKg)}
                onChange={(ev) =>
                  patch({ capacidadKg: ev.target.value === "15" ? 15 : 45 })
                }
              >
                <option value="45">45 kg</option>
                <option value="15">15 kg</option>
              </B2BSelect>
            </Campo>
          </div>
        </B2BPanel>

        {/* ── Artefactos ───────────────────────────────────────────── */}
        <B2BPanel className="flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--primary)]">
              Artefactos
            </span>
            <button
              type="button"
              className="border border-[var(--text-primary)] px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)]"
              onClick={() =>
                patch({
                  artefactos: [
                    ...e.artefactos,
                    { nombre: "Cocina", cantidad: 1 },
                  ],
                })
              }
            >
              + Agregar
            </button>
          </div>
          {e.artefactos.map((a, i) => (
            <div
              key={i}
              className="grid grid-cols-[1fr_72px_auto] items-end gap-2"
            >
              <Campo etiqueta="Artefacto">
                <B2BSelect
                  value={a.nombre}
                  onChange={(ev) => setArt(i, { nombre: ev.target.value })}
                >
                  {Object.entries(ARTEFACTOS_GLP_REFERENCIA).map(([k, v]) => (
                    <option key={k} value={k}>
                      {k} · {v.kw} kW
                    </option>
                  ))}
                </B2BSelect>
              </Campo>
              <Campo etiqueta="Cant.">
                <B2BInput
                  inputMode="numeric"
                  value={String(a.cantidad)}
                  onChange={(ev) =>
                    setArt(i, {
                      cantidad: Math.max(
                        0,
                        Math.floor(Number(ev.target.value) || 0),
                      ),
                    })
                  }
                />
              </Campo>
              <button
                type="button"
                aria-label="Quitar artefacto"
                className="border border-[var(--border-default)] px-2 py-2 font-mono text-[11px] text-[var(--text-muted)]"
                onClick={() =>
                  patch({ artefactos: e.artefactos.filter((_, j) => j !== i) })
                }
              >
                ×
              </button>
            </div>
          ))}
          <p className="text-[9.5px] text-[var(--text-muted)]">
            Potencias de referencia de tabla; si el artefacto certificado
            declara otra, use la de su placa (63.3.1).
          </p>
        </B2BPanel>
      </div>

      {/* ── Resultado ──────────────────────────────────────────────── */}
      <B2BSectionTitle numero="02" titulo="Resultado" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <B2BKpi
          etiqueta="Potencia instalada"
          valor={r.pitKw.toFixed(1)}
          unidad="kW"
        />
        <B2BKpi
          etiqueta="Temperatura de cálculo"
          valor={r.temperaturaC === null ? "—" : r.temperaturaC}
          unidad="°C"
        />
        <B2BKpi
          etiqueta="Cilindros en servicio"
          valor={r.equipo ? enServicio : "—"}
          nota={
            r.gobernadoPor
              ? `Gobierna ${r.gobernadoPor === "vaporizacion" ? "vaporización (f.6)" : "consumo diario (f.7)"}`
              : undefined
          }
        />
        <B2BKpi
          etiqueta="Total con reposición"
          valor={r.equipo ? cil : "—"}
          nota={r.equipo ? "63.3.4 y 63.3.5" : undefined}
          alerta={r.errores.length > 0}
        />
      </div>

      {r.equipo && (
        <B2BPanel className="p-4">
          <EsquemaEquipo
            enServicio={enServicio}
            reposicion={cil - enServicio}
          />
        </B2BPanel>
      )}

      {(r.errores.length > 0 || r.avisos.length > 0) && (
        <B2BPanel className="flex flex-col gap-2 p-4">
          {r.errores.map((m, i) => (
            <p key={`e${i}`} className="text-[11px] text-[var(--status-error)]">
              <B2BBadge tono="alerta">Error</B2BBadge> {m}
            </p>
          ))}
          {r.avisos.map((m, i) => (
            <p
              key={`a${i}`}
              className="text-[11px] text-[var(--text-secondary)]"
            >
              <B2BBadge tono="neutro">Aviso</B2BBadge> {m}
            </p>
          ))}
        </B2BPanel>
      )}

      {/* ── Ubicación, gabinete y distancias ───────────────────────── */}
      {cil > 0 && gab && dist && (
        <>
          <B2BSectionTitle numero="03" titulo="Ubicación (Art. 64)" />
          <B2BPanel className="flex flex-col gap-3 p-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Campo etiqueta="Tipo de ubicación">
                <B2BSelect
                  value={e.ubicacion}
                  onChange={(ev) =>
                    patch({ ubicacion: ev.target.value as TipoUbicacionGLP })
                  }
                >
                  <option value="patio">Patio</option>
                  <option value="recinto">Recinto interior</option>
                  <option value="techo">Techo</option>
                  <option value="prohibida">
                    Sótano / pasillo / terraza (prohibida)
                  </option>
                </B2BSelect>
              </Campo>
              {e.ubicacion === "patio" && (
                <>
                  <Campo etiqueta="Superficie del patio m²">
                    <B2BInput
                      inputMode="decimal"
                      value={e.patioSuperficieM2}
                      onChange={(ev) =>
                        patch({ patioSuperficieM2: ev.target.value })
                      }
                    />
                  </Campo>
                  <SiNo
                    etiqueta="Cielo abierto"
                    valor={e.patioCieloAbierto}
                    onChange={(v) => patch({ patioCieloAbierto: v })}
                  />
                  <SiNo
                    etiqueta="No está bajo el nivel circundante"
                    valor={e.patioNivelNoInferior}
                    onChange={(v) => patch({ patioNivelNoInferior: v })}
                  />
                </>
              )}
              {e.ubicacion === "recinto" && (
                <>
                  <Campo etiqueta="Volumen m³">
                    <B2BInput
                      inputMode="decimal"
                      value={e.recintoVolumenM3}
                      onChange={(ev) =>
                        patch({ recintoVolumenM3: ev.target.value })
                      }
                    />
                  </Campo>
                  <Campo etiqueta="Superficie m²">
                    <B2BInput
                      inputMode="decimal"
                      value={e.recintoSuperficieM2}
                      onChange={(ev) =>
                        patch({ recintoSuperficieM2: ev.target.value })
                      }
                    />
                  </Campo>
                  <Campo etiqueta="Ventilación a ras de suelo m²">
                    <B2BInput
                      inputMode="decimal"
                      value={e.recintoVentilacionM2}
                      onChange={(ev) =>
                        patch({ recintoVentilacionM2: ev.target.value })
                      }
                    />
                  </Campo>
                  <SiNo
                    etiqueta="Piso a nivel de calle o más alto"
                    valor={e.recintoPisoNivelCalle}
                    onChange={(v) => patch({ recintoPisoNivelCalle: v })}
                  />
                </>
              )}
              {e.ubicacion === "techo" && (
                <>
                  <SiNo
                    etiqueta="Justificado ante la SEC"
                    valor={e.techoJustificadoSEC}
                    onChange={(v) => patch({ techoJustificadoSEC: v })}
                  />
                  <SiNo
                    etiqueta="Techo sin daño estructural ante incendio"
                    valor={e.techoSinDanoEstructural}
                    onChange={(v) => patch({ techoSinDanoEstructural: v })}
                  />
                  <SiNo
                    etiqueta="Aire libre, ≥3 m aberturas, ≥6 m clima"
                    valor={e.techoAireLibreDistancias}
                    onChange={(v) => patch({ techoAireLibreDistancias: v })}
                  />
                  <SiNo
                    etiqueta="Sin encierro por muros >40 cm"
                    valor={e.techoSinMurosEncerrados}
                    onChange={(v) => patch({ techoSinMurosEncerrados: v })}
                  />
                </>
              )}
            </div>
            <ul className="flex flex-col gap-1.5">
              {ubic.map((h) => (
                <li
                  key={h.id}
                  className="flex flex-wrap items-start gap-2 text-[11px] text-[var(--text-secondary)]"
                >
                  <B2BBadge tono={TONO_HALLAZGO[h.estado]}>
                    {TEXTO_HALLAZGO[h.estado]}
                  </B2BBadge>
                  <span className="font-mono text-[10px] text-[var(--text-muted)]">
                    {h.norma}
                  </span>
                  <span className="min-w-0 flex-1 break-words">
                    {h.detalle}
                  </span>
                </li>
              ))}
            </ul>
          </B2BPanel>

          <B2BSectionTitle
            numero="04"
            titulo="Gabinete (66.1) y distancias (Art. 65)"
          />
          <div className="grid gap-4 lg:grid-cols-2">
            <B2BPanel className="flex flex-col gap-2 p-4">
              <label className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={e.transitoPublico}
                  onChange={(ev) =>
                    patch({ transitoPublico: ev.target.checked })
                  }
                />
                Lugar con tránsito de público
              </label>
              <div className="flex items-center gap-2">
                <B2BBadge tono={gab.obligatorio ? "pro" : "neutro"}>
                  {gab.obligatorio
                    ? "Gabinete obligatorio"
                    : "Gabinete no exigido"}
                </B2BBadge>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {gab.motivo}
              </p>
              <p className="font-mono text-[11px] text-[var(--text-primary)]">
                Mín. {gab.dimensionesMinimasM.alto.toFixed(2)} m alto ×{" "}
                {gab.dimensionesMinimasM.fondo.toFixed(2)} m fondo ×{" "}
                {gab.dimensionesMinimasM.ancho.toFixed(2)} m ancho
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {gab.aberturasVentilacion.total} aberturas de ventilación (2 por
                cilindro), ≥ {gab.aberturasVentilacion.areaMinimaCm2Cada} cm²
                cada una
                {gab.aberturasVentilacion.rejillaTramaMinMm
                  ? `; rejilla con trama ≥ ${gab.aberturasVentilacion.rejillaTramaMinMm} mm`
                  : ""}
                .
              </p>
              <p className="text-[9.5px] text-[var(--text-muted)]">
                El incremento de 0,90 m por par adicional se aplicó al ancho
                (disposición lineal). Confírmelo si el equipo va en más de una
                fila.
              </p>
            </B2BPanel>
            <B2BPanel className="flex flex-col gap-2 p-4">
              {dist.banda ? (
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[11px] text-[var(--text-primary)]">
                  <span className="text-[var(--text-muted)]">
                    Aberturas de edificios
                  </span>
                  <span>{dist.banda.aberturasM} m</span>
                  <span className="text-[var(--text-muted)]">
                    Conductores &lt; 380 V
                  </span>
                  <span>{dist.banda.conductoresMenor380VM} m</span>
                  <span className="text-[var(--text-muted)]">
                    Conductores ≥ 380 V
                  </span>
                  <span>{dist.banda.conductoresMayorIgual380VM} m</span>
                  <span className="text-[var(--text-muted)]">
                    Cámaras / vías
                  </span>
                  <span>{dist.banda.camarasViasM} m</span>
                </div>
              ) : (
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Sin banda de distancias para {cil} cilindros.
                </p>
              )}
              {!dist.contrastada && (
                <p className="text-[9.5px] text-[var(--text-muted)]">
                  Tabla XIX sin contrastar con el Diario Oficial: verifique las
                  distancias antes de presentar.
                </p>
              )}
              <ul className="mt-1 flex flex-col gap-1">
                {dist.notas.map((n) => (
                  <li
                    key={n.ref}
                    className="text-[10px] leading-snug text-[var(--text-secondary)]"
                  >
                    <span className="font-mono font-bold text-[var(--text-muted)]">
                      {n.ref}
                    </span>{" "}
                    {n.texto}
                  </li>
                ))}
              </ul>
            </B2BPanel>
          </div>
        </>
      )}

      <div className="flex flex-wrap gap-2">
        {r.tablasUsadas.map((t) => (
          <B2BBadge key={t.tabla} tono={t.contrastada ? "ok" : "neutro"}>
            {t.tabla.split(" — ")[0]} ·{" "}
            {t.contrastada ? "contrastada" : "sin contrastar"}
          </B2BBadge>
        ))}
      </div>
    </section>
  );
}
