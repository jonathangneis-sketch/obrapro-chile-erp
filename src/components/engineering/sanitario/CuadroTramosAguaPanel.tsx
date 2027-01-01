"use client";

/**
 * Cuadro de cálculo por tramos de agua potable (RIDAA Art. 52 b.e).
 * El proyectista declara origen y tramos (nodos desde/hasta); la presión se
 * acumula por recorrido hasta cada artefacto y se controla el más
 * desfavorable. Los datos que faltan se listan; nada se completa por defecto.
 * La fórmula de pérdida de carga (Hazen-Williams) es elección del proyectista
 * (Art. 52 d.a), no una fórmula impuesta por el reglamento.
 */

import { useMemo } from "react";
import { Plus, Trash2 } from "lucide-react";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BInput, B2BSelect } from "@/components/b2b/B2BInput";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { DetallePlegable } from "@/components/engineering/flujo/LineaConcepto";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import {
  calcularCuadroDesdeEstado,
  estadoCuadroInicial,
  filaCuadroVacia,
  normalizarEstadoCuadro,
  type EstadoCuadroTramos,
  type EstadoCuadro,
  type FilaEntradaCuadro,
} from "@/lib/sanitario/ridaa";

const TONO: Record<EstadoCuadro, "ok" | "alerta" | "pro"> = {
  CUMPLE: "ok",
  NO_CUMPLE: "alerta",
  VERIFICAR: "pro",
};
const TEXTO: Record<EstadoCuadro, string> = {
  CUMPLE: "Cumple",
  NO_CUMPLE: "No cumple",
  VERIFICAR: "Verificar",
};
const f2 = (n: number) => n.toLocaleString("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const f3 = (n: number) => n.toLocaleString("es-CL", { minimumFractionDigits: 3, maximumFractionDigits: 3 });

const CAMPOS_FILA: {
  clave: keyof FilaEntradaCuadro;
  etiqueta: string;
}[] = [
  { clave: "longitudRealM", etiqueta: "Longitud real (m)" },
  { clave: "longitudEquivalenteM", etiqueta: "Long. equivalente (m)" },
  { clave: "gastoInstaladoLmin", etiqueta: "Gasto instalado (L/min)" },
  { clave: "gastoDisenoLmin", etiqueta: "Gasto de diseño (L/min)" },
  { clave: "diametroInteriorMm", etiqueta: "Ø interior (mm)" },
  { clave: "cotaTerrenoHastaM", etiqueta: "Cota terreno «hasta» (m)" },
  { clave: "alturaArtefactoM", etiqueta: "Altura artefacto (m)" },
];

export default function CuadroTramosAguaPanel({ projectId }: { projectId: string }) {
  const { estado: crudo, setEstado, cargando } = useEstadoHerramienta<EstadoCuadroTramos>(
    projectId,
    "cuadro-tramos-agua",
    estadoCuadroInicial(),
  );
  const estado = useMemo(() => normalizarEstadoCuadro(crudo), [crudo]);
  const calculo = useMemo(() => calcularCuadroDesdeEstado(estado), [estado]);

  const parchar = (fn: (e: EstadoCuadroTramos) => EstadoCuadroTramos) =>
    setEstado((prev) => fn(normalizarEstadoCuadro(prev)));
  const setFila = (i: number, patch: Partial<FilaEntradaCuadro>) =>
    parchar((e) => ({ ...e, tramos: e.tramos.map((t, k) => (k === i ? { ...t, ...patch } : t)) }));
  const agregar = () =>
    parchar((e) => {
      const n = e.tramos.length + 1;
      const ultimo = e.tramos[e.tramos.length - 1];
      return {
        ...e,
        tramos: [...e.tramos, filaCuadroVacia(`T${n}`, ultimo?.hasta ?? e.origen.nodo, String(n + 1))],
      };
    });
  const quitar = (i: number) => parchar((e) => ({ ...e, tramos: e.tramos.filter((_, k) => k !== i) }));

  const r = calculo.resultado;
  return (
    <B2BPanel relleno="normal" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h3 className="font-mono text-cuerpo font-bold uppercase tracking-wider text-[var(--text-primary)]">
          Cuadro por tramos — RIDAA Art. 52 b.e
        </h3>
        {r ? (
          <B2BBadge tono={TONO[r.resumen.estadoGeneral]}>{TEXTO[r.resumen.estadoGeneral]}</B2BBadge>
        ) : (
          <B2BBadge tono="neutro">Sin calcular</B2BBadge>
        )}
      </div>
      <p className="text-caption text-[var(--text-secondary)]">
        La pérdida de carga se acumula por recorrido, desde el origen hasta cada artefacto; la
        presión se controla en el más desfavorable. Velocidad máxima: 2,5 m/s en red exterior y
        distribución principal, 2,0 m/s en red interior (Art. 52 d.a).
      </p>

      <div className="grid grid-cols-2 gap-4 @md:grid-cols-4">
        <label className="grid gap-2 font-mono text-caption uppercase text-[var(--text-muted)]">
          Abastecimiento
          <B2BSelect
            value={estado.abastecimiento}
            onChange={(e) =>
              parchar((s) => ({ ...s, abastecimiento: e.target.value === "MECANICO" ? "MECANICO" : "MATRIZ" }))
            }
          >
            <option value="MATRIZ">Desde la matriz</option>
            <option value="MECANICO">Con medios mecánicos</option>
          </B2BSelect>
        </label>
        <label className="grid gap-2 font-mono text-caption uppercase text-[var(--text-muted)]">
          Nodo de origen
          <B2BInput
            value={estado.origen.nodo}
            onChange={(e) => parchar((s) => ({ ...s, origen: { ...s.origen, nodo: e.target.value } }))}
          />
        </label>
        <label className="grid gap-2 font-mono text-caption uppercase text-[var(--text-muted)]">
          Cota terreno origen (m)
          <B2BInput
            inputMode="decimal"
            value={estado.origen.cotaTerrenoM}
            onChange={(e) => parchar((s) => ({ ...s, origen: { ...s.origen, cotaTerrenoM: e.target.value } }))}
          />
        </label>
        <label className="grid gap-2 font-mono text-caption uppercase text-[var(--text-muted)]">
          Presión en origen (m.c.a.)
          <B2BInput
            inputMode="decimal"
            value={estado.origen.presionMca}
            onChange={(e) => parchar((s) => ({ ...s, origen: { ...s.origen, presionMca: e.target.value } }))}
          />
        </label>
      </div>

      {estado.tramos.map((t, i) => (
        <div key={i} className="grid gap-4 border border-[var(--border-subtle)] p-4">
          <div className="flex flex-wrap items-end gap-4">
            <label className="grid w-20 gap-2 font-mono text-caption uppercase text-[var(--text-muted)]">
              Tramo
              <B2BInput value={t.id} onChange={(e) => setFila(i, { id: e.target.value })} />
            </label>
            <label className="grid w-20 gap-2 font-mono text-caption uppercase text-[var(--text-muted)]">
              Desde
              <B2BInput value={t.desde} onChange={(e) => setFila(i, { desde: e.target.value })} />
            </label>
            <label className="grid w-20 gap-2 font-mono text-caption uppercase text-[var(--text-muted)]">
              Hasta
              <B2BInput value={t.hasta} onChange={(e) => setFila(i, { hasta: e.target.value })} />
            </label>
            <label className="grid w-28 gap-2 font-mono text-caption uppercase text-[var(--text-muted)]">
              Material
              <B2BSelect value={t.material} onChange={(e) => setFila(i, { material: e.target.value })}>
                <option value="Cobre">Cobre</option>
                <option value="PPR">PPR</option>
                <option value="PVC">PVC</option>
              </B2BSelect>
            </label>
            <label className="grid w-32 gap-2 font-mono text-caption uppercase text-[var(--text-muted)]">
              Red
              <B2BSelect
                value={t.esInterior ? "INT" : "EXT"}
                onChange={(e) => setFila(i, { esInterior: e.target.value === "INT" })}
              >
                <option value="INT">Interior (2,0 m/s)</option>
                <option value="EXT">Exterior / principal (2,5 m/s)</option>
              </B2BSelect>
            </label>
            <B2BButton variant="ghost" icon={Trash2} onClick={() => quitar(i)} aria-label={`Quitar ${t.id}`}>
              Quitar
            </B2BButton>
          </div>
          <div className="grid grid-cols-2 gap-4 @md:grid-cols-4">
            {CAMPOS_FILA.map((c) => (
              <label key={c.clave} className="grid gap-2 font-mono text-caption uppercase text-[var(--text-muted)]">
                {c.etiqueta}
                <B2BInput
                  inputMode="decimal"
                  value={String(t[c.clave])}
                  onChange={(e) => setFila(i, { [c.clave]: e.target.value } as Partial<FilaEntradaCuadro>)}
                />
              </label>
            ))}
          </div>
        </div>
      ))}

      <div className="flex flex-wrap items-center gap-4">
        <B2BButton variant="outline" icon={Plus} onClick={agregar} disabled={cargando}>
          Agregar tramo
        </B2BButton>
        <span className="text-caption text-[var(--text-muted)]">
          Si dejas vacíos longitud equivalente, gasto instalado o altura del artefacto, se toman como 0 m, 0 L/min y 0 m.
        </span>
      </div>

      {!r && calculo.faltantes.length > 0 && (
        <p className="text-caption text-[var(--text-secondary)]">
          Sin registro para calcular: {calculo.faltantes.join("; ")}.
        </p>
      )}
      {r && r.errores.length > 0 && (
        <p className="text-caption text-[var(--status-error)]">{r.errores.join(" ")}</p>
      )}

      {r && r.errores.length === 0 && (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse font-mono text-caption text-[var(--text-primary)]">
              <thead>
                <tr className="text-left uppercase text-[var(--text-muted)]">
                  {["Tramo", "L total (m)", "Q dis. (L/min)", "Ø int. (mm)", "v (m/s)", "v máx.", "j (m/m)", "ΔH (m)", "ΔH acum. (m)", "Presión (m.c.a.)", "Vel."].map((h) => (
                    <th key={h} className="border border-[var(--border-subtle)] p-2 font-bold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {r.filas.map((f) => (
                  <tr key={f.id} className={f.esArtefacto ? "" : "text-[var(--text-secondary)]"}>
                    <td className="border border-[var(--border-subtle)] p-2">{f.id} ({f.desde}→{f.hasta})</td>
                    <td className="border border-[var(--border-subtle)] p-2">{f2(f.longitudTotalM)}</td>
                    <td className="border border-[var(--border-subtle)] p-2">{f2(f.gastoDisenoLmin)}</td>
                    <td className="border border-[var(--border-subtle)] p-2">{f2(f.diametroInteriorMm)}</td>
                    <td className="border border-[var(--border-subtle)] p-2">{f2(f.velocidadMs)}</td>
                    <td className="border border-[var(--border-subtle)] p-2">{f2(f.velocidadMaxMs)}</td>
                    <td className="border border-[var(--border-subtle)] p-2">{f3(f.perdidaUnitaria)}</td>
                    <td className="border border-[var(--border-subtle)] p-2">{f2(f.perdidaTramoMca)}</td>
                    <td className="border border-[var(--border-subtle)] p-2">{f2(f.perdidaAcumuladaMca)}</td>
                    <td className="border border-[var(--border-subtle)] p-2">{f2(f.presionMca)}{f.esArtefacto ? " (artefacto)" : ""}</td>
                    <td className="border border-[var(--border-subtle)] p-2">{TEXTO[f.estadoVelocidad]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-caption text-[var(--text-secondary)]">
            <B2BBadge tono={TONO[r.resumen.estadoPresion]}>Presión: {TEXTO[r.resumen.estadoPresion]}</B2BBadge>
            <B2BBadge tono={TONO[r.resumen.estadoVelocidad]}>Velocidad: {TEXTO[r.resumen.estadoVelocidad]}</B2BBadge>
            {r.resumen.nodoCritico && r.resumen.presionMinimaMca !== null && (
              <span>
                Artefacto más desfavorable: nodo {r.resumen.nodoCritico} con {f2(r.resumen.presionMinimaMca)} m.c.a.
                (recorrido {r.resumen.recorridoCritico.join(" → ")}).
              </span>
            )}
          </div>
          <DetallePlegable titulo={`Pendientes y supuestos (${r.resumen.pendientes.length})`}>
            <ul className="grid gap-2 text-caption text-[var(--text-secondary)]">
              {r.resumen.pendientes.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </DetallePlegable>
        </>
      )}
    </B2BPanel>
  );
}
