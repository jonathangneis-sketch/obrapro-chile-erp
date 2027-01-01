"use client";

/**
 * Cortocircuito en baja tensión por método de impedancias (IEC 60909
 * simplificado) y verificación de la protección en cada nodo: poder de corte,
 * disparo magnético con la Icc fase-neutro mínima y esfuerzo térmico del cable
 * (RIC N°18 6.2.3.2.7; RIC N°02 6.1.23; RIC N°01 8.2).
 */

import { useMemo } from "react";
import { B2BBadge, B2BKpi, B2BPanel, B2BSectionTitle } from "@/components/b2b";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { B2BInput, B2BSelect } from "@/components/b2b/B2BInput";
import { B2BButton } from "@/components/b2b/B2BButton";
import {
  K_AISLACION,
  calcularCascada,
  verificarProteccion,
  type FuenteCC,
  type TramoCable,
} from "@/lib/electrico/pliegos";

interface TramoUI extends TramoCable {
  inA: number;
  poderCorteKa: number;
  curva: "B" | "C" | "D";
  aislacion: keyof typeof K_AISLACION;
}

function num(v: string, def = 0): number {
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

/**
 * Estado de la pestaña, persistido por proyecto
 * (`proyectos/{id}/herramientas/cortocircuito-ric`).
 */
export interface CortocircuitoRICEstado {
  fuenteTipo: "TRANSFORMADOR" | "RED_BT";
  kva: number;
  ucc: number;
  iccRed: number;
  tramos: TramoUI[];
}

export function construirEstadoInicial(): CortocircuitoRICEstado {
  return {
    fuenteTipo: "RED_BT",
    kva: 630,
    ucc: 4,
    iccRed: 10,
    tramos: [
      {
        nombre: "Alimentador a tablero general",
        seccionMm2: 25,
        largoM: 30,
        inA: 63,
        poderCorteKa: 10,
        curva: "C",
        aislacion: "XLPE_90C",
      },
      {
        nombre: "Circuito terminal",
        seccionMm2: 2.5,
        largoM: 25,
        inA: 16,
        poderCorteKa: 6,
        curva: "C",
        aislacion: "PVC_70C",
      },
    ],
  };
}

/** Normaliza un estado guardado: completa lo que falte con el valor inicial. */
export function normalizarEstado(bruto: unknown): CortocircuitoRICEstado {
  const base = construirEstadoInicial();
  if (!bruto || typeof bruto !== "object") return base;
  const dato = bruto as Partial<CortocircuitoRICEstado>;
  return {
    fuenteTipo:
      dato.fuenteTipo === "TRANSFORMADOR" ? "TRANSFORMADOR" : "RED_BT",
    kva: typeof dato.kva === "number" ? dato.kva : base.kva,
    ucc: typeof dato.ucc === "number" ? dato.ucc : base.ucc,
    iccRed: typeof dato.iccRed === "number" ? dato.iccRed : base.iccRed,
    tramos: Array.isArray(dato.tramos) ? dato.tramos : base.tramos,
  };
}

export default function CortocircuitoRIC({
  projectId,
}: {
  projectId?: string;
}) {
  const {
    estado: estadoCrudo,
    setEstado,
    guardando,
  } = useEstadoHerramienta<CortocircuitoRICEstado>(
    projectId ?? null,
    "cortocircuito-ric",
    construirEstadoInicial(),
  );

  // Un documento guardado con campos que ya no aplican se completa con los
  // valores iniciales en vez de romper la pantalla.
  const estado = useMemo(() => normalizarEstado(estadoCrudo), [estadoCrudo]);

  const { fuenteTipo, kva, ucc, iccRed, tramos } = estado;

  const setFuenteTipo = (v: "TRANSFORMADOR" | "RED_BT") =>
    setEstado((prev) => ({ ...prev, fuenteTipo: v }));
  const setKva = (v: number) => setEstado((prev) => ({ ...prev, kva: v }));
  const setUcc = (v: number) => setEstado((prev) => ({ ...prev, ucc: v }));
  const setIccRed = (v: number) =>
    setEstado((prev) => ({ ...prev, iccRed: v }));
  const setTramos = (accion: (o: TramoUI[]) => TramoUI[]) =>
    setEstado((prev) => ({ ...prev, tramos: accion(prev.tramos) }));

  const fuente: FuenteCC = useMemo(
    () =>
      fuenteTipo === "TRANSFORMADOR"
        ? { tipo: "TRANSFORMADOR", potenciaKva: kva, uccPct: ucc }
        : { tipo: "RED_BT", icc3Ka: iccRed },
    [fuenteTipo, kva, ucc, iccRed],
  );

  const nodos = useMemo(
    () => calcularCascada(fuente, tramos),
    [fuente, tramos],
  );

  const verificaciones = useMemo(
    () =>
      tramos.map((t, i) =>
        verificarProteccion(
          nodos[i + 1],
          {
            nombre: t.nombre,
            inA: t.inA,
            poderCorteKa: t.poderCorteKa,
            curva: t.curva,
          },
          { seccionMm2: t.seccionMm2, k: K_AISLACION[t.aislacion] },
        ),
      ),
    [nodos, tramos],
  );

  const todoOk = verificaciones.every(
    (v) => v.poderCorteOk && v.disparoMagneticoOk && v.cableSoportaOk,
  );
  const setT = (i: number, patch: Partial<TramoUI>) =>
    setTramos((o) => o.map((t, k) => (k === i ? { ...t, ...patch } : t)));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <B2BSectionTitle numero="01" titulo="Cortocircuito y protecciones" />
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
        <B2BKpi
          etiqueta="Icc3 en el origen"
          valor={nodos[0].icc3MaxKa.toFixed(2)}
          unidad="kA"
        />
        <B2BKpi
          etiqueta="Icc3 en el último nodo"
          valor={nodos[nodos.length - 1].icc3MaxKa.toFixed(2)}
          unidad="kA"
        />
        <B2BKpi
          etiqueta="Icc fase-neutro mín. final"
          valor={(nodos[nodos.length - 1].iccFnMinKa * 1000).toFixed(0)}
          unidad="A"
        />
        <B2BKpi
          etiqueta="Protecciones"
          valor={todoOk ? "Conformes" : "Con observaciones"}
          alerta={!todoOk}
        />
      </div>

      <B2BPanel relleno="normal" marcas>
        <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-4">
          <Campo etiqueta="Fuente">
            <B2BSelect
              value={fuenteTipo}
              onChange={(e) =>
                setFuenteTipo(e.target.value as "TRANSFORMADOR" | "RED_BT")
              }
            >
              <option value="RED_BT">
                Nivel informado por la distribuidora
              </option>
              <option value="TRANSFORMADOR">Transformador propio</option>
            </B2BSelect>
          </Campo>
          {fuenteTipo === "RED_BT" ? (
            <Campo etiqueta="Icc3 en el empalme (kA)">
              <B2BInput
                type="number"
                value={iccRed}
                onChange={(e) => setIccRed(num(e.target.value, 1))}
              />
            </Campo>
          ) : (
            <>
              <Campo etiqueta="Potencia (kVA)">
                <B2BInput
                  type="number"
                  value={kva}
                  onChange={(e) => setKva(num(e.target.value, 1))}
                />
              </Campo>
              <Campo etiqueta="ucc (%)">
                <B2BInput
                  type="number"
                  step="0.1"
                  value={ucc}
                  onChange={(e) => setUcc(num(e.target.value, 4))}
                />
              </Campo>
            </>
          )}
        </div>
      </B2BPanel>

      <B2BPanel relleno="normal">
        <div className="mb-4 flex items-center justify-between">
          <span className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
            Tramos y protecciones aguas abajo
          </span>
          <B2BButton
            variant="outline"
            onClick={() =>
              setTramos((o) => [
                ...o,
                {
                  nombre: `Tramo ${o.length + 1}`,
                  seccionMm2: 2.5,
                  largoM: 20,
                  inA: 16,
                  poderCorteKa: 6,
                  curva: "C",
                  aislacion: "PVC_70C",
                },
              ])
            }
          >
            Agregar tramo
          </B2BButton>
        </div>
        <div className="flex flex-col gap-4">
          {tramos.map((t, i) => {
            const nodo = nodos[i + 1];
            const v = verificaciones[i];
            return (
              <div key={i} className="border border-[var(--border-subtle)] p-4">
                <div className="grid grid-cols-2 items-end gap-2 @3xl:grid-cols-7">
                  <Campo etiqueta="Tramo">
                    <B2BInput
                      value={t.nombre}
                      onChange={(e) => setT(i, { nombre: e.target.value })}
                    />
                  </Campo>
                  <Campo etiqueta="Sección (mm²)">
                    <B2BInput
                      type="number"
                      step="0.5"
                      value={t.seccionMm2}
                      onChange={(e) =>
                        setT(i, { seccionMm2: num(e.target.value, 1.5) })
                      }
                    />
                  </Campo>
                  <Campo etiqueta="Largo (m)">
                    <B2BInput
                      type="number"
                      value={t.largoM}
                      onChange={(e) =>
                        setT(i, { largoM: num(e.target.value, 1) })
                      }
                    />
                  </Campo>
                  <Campo etiqueta="In (A)">
                    <B2BInput
                      type="number"
                      value={t.inA}
                      onChange={(e) => setT(i, { inA: num(e.target.value, 1) })}
                    />
                  </Campo>
                  <Campo etiqueta="Icu (kA)">
                    <B2BInput
                      type="number"
                      step="0.5"
                      value={t.poderCorteKa}
                      onChange={(e) =>
                        setT(i, { poderCorteKa: num(e.target.value, 1) })
                      }
                    />
                  </Campo>
                  <Campo etiqueta="Curva">
                    <B2BSelect
                      value={t.curva}
                      onChange={(e) =>
                        setT(i, { curva: e.target.value as "B" | "C" | "D" })
                      }
                    >
                      <option value="B">B</option>
                      <option value="C">C</option>
                      <option value="D">D</option>
                    </B2BSelect>
                  </Campo>
                  <Campo etiqueta="Aislación">
                    <B2BSelect
                      value={t.aislacion}
                      onChange={(e) =>
                        setT(i, {
                          aislacion: e.target.value as keyof typeof K_AISLACION,
                        })
                      }
                    >
                      <option value="PVC_70C">PVC / H07 (70 °C)</option>
                      <option value="XLPE_90C">XLPE / RZ1 (90 °C)</option>
                    </B2BSelect>
                  </Campo>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2 font-mono text-caption text-[var(--text-secondary)]">
                  <span>Icc3 {nodo.icc3MaxKa.toFixed(2)} kA</span>
                  <span>· Icc2 {nodo.icc2Ka.toFixed(2)} kA</span>
                  <span>· ip {nodo.ipKa.toFixed(2)} kA</span>
                  <span>
                    · Icc F-N mín {(nodo.iccFnMinKa * 1000).toFixed(0)} A
                  </span>
                  <span>· t máx cable {v.tiempoMaxCableS.toFixed(2)} s</span>
                  {v.largoMaxProteccionM !== null && (
                    <span>
                      · largo máx protegido {v.largoMaxProteccionM.toFixed(0)} m
                    </span>
                  )}
                  <B2BBadge tono={v.poderCorteOk ? "ok" : "alerta"}>
                    Poder de corte
                  </B2BBadge>
                  <B2BBadge tono={v.disparoMagneticoOk ? "ok" : "alerta"}>
                    Disparo magnético
                  </B2BBadge>
                  <B2BBadge tono={v.cableSoportaOk ? "ok" : "alerta"}>
                    Térmico cable
                  </B2BBadge>
                  <B2BButton
                    variant="ghost"
                    onClick={() =>
                      setTramos((o) => o.filter((_, k) => k !== i))
                    }
                  >
                    Quitar
                  </B2BButton>
                </div>
                {v.mensajes.map((m) => (
                  <p
                    key={m}
                    className="mt-2 text-caption text-[var(--status-error)]"
                  >
                    {m}
                  </p>
                ))}
              </div>
            );
          })}
        </div>
      </B2BPanel>

      <p className="text-caption text-[var(--text-muted)]">
        Método de impedancias con c = 1 en el origen; Icc fase-neutro mínima con
        conductores calientes (×1,5) y 0,8·U0. Sustituye el valor de la fuente
        por el nivel de cortocircuito que informe la distribuidora para el
        empalme (RIC N°18, 6.2.3.2.7).
      </p>
    </div>
  );
}
