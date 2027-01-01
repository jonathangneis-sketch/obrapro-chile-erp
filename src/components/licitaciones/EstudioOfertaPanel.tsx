"use client";

import { useMemo, useState } from "react";
import { Calculator, Plus, Trash2 } from "lucide-react";
import { formatCLP, formatNumeroDecimal } from "@/lib/formato";
import {
  B2BBadge,
  B2BButton,
  B2BEmptyState,
  B2BInput,
  B2BKpi,
  B2BPanel,
  B2BSelect,
  B2BTable,
} from "@/components/b2b";
import {
  barridoPrecio,
  evaluarPrecio,
  validarPauta,
  ventanaGanadora,
  type CriterioPauta,
  type EntradaEstrategia,
  type FormulaCriterio,
  type RivalConocido,
} from "@/lib/domain/licitaciones/estudio";
import type { CriterioEvaluacion, EstudioOferta } from "@/lib/stores/useLicitacionesStore";
import MercadoHistoricoPanel from "./MercadoHistoricoPanel";
import CostoDesdePresupuesto from "./CostoDesdePresupuesto";
import FinanciamientoPanel from "./FinanciamientoPanel";

interface Props {
  estudio: EstudioOferta | undefined;
  /** Presupuesto oficial que figura en el catálogo de Mercado Público, si lo hay. */
  presupuestoCatalogo?: number;
  /** Criterios que extrajo el análisis de las bases (se pueden importar). */
  criteriosDeBases?: CriterioEvaluacion[];
  /** Organismo y región de la licitación: acotan el histórico comparable. */
  organismo?: string;
  region?: string;
  onCambiar: (e: EstudioOferta) => void;
}

const VACIO: EstudioOferta = { pauta: [], nuestrosValores: {}, rivales: [] };
const TH = "px-4 py-2 text-left font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]";
const TITULO = "mb-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]";

const num = (v: string): number | undefined => {
  if (v.trim() === "") return undefined;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
};

/** Convierte lo que extrajo el análisis de bases en criterios editables. La escala 0–100 es un supuesto: se debe verificar. */
function desdeBases(cs: CriterioEvaluacion[]): CriterioPauta[] {
  return cs.map((c) => ({
    id: c.id,
    nombre: c.nombre,
    ponderacion: c.ponderacion,
    notaMaxima: 100,
    formula: c.formula === "manual" ? "MANUAL" : "PROPORCIONAL",
    sentido: c.formula === "mayor_es_mejor" ? "MAYOR_ES_MEJOR" : c.formula === "manual" ? undefined : "MENOR_ES_MEJOR",
    esPrecio: c.formula === "precio_minimo",
  }));
}

export default function EstudioOfertaPanel({ estudio, presupuestoCatalogo, criteriosDeBases, organismo, region, onCambiar }: Props) {
  const e = estudio ?? VACIO;
  const [rivalNuevo, setRivalNuevo] = useState("");
  const cambiar = (p: Partial<EstudioOferta>) => onCambiar({ ...e, ...p, actualizadoEn: new Date().toISOString() });

  const problemas = useMemo(() => validarPauta({ criterios: e.pauta }), [e.pauta]);
  const precioCrit = e.pauta.find((c) => c.esPrecio);
  const oficial = e.presupuestoOficial ?? presupuestoCatalogo;

  // Sin tu valor en cada criterio que no es precio, la nota saldría 0 y el
  // resultado sería engañoso: no se calcula hasta completarlos.
  const faltanNuestros = e.pauta.filter((c) => !c.esPrecio && e.nuestrosValores[c.id] === undefined);
  const rivalesIncompletos = e.rivales.filter((r) => e.pauta.some((c) => r.valores[c.id] === undefined));

  const entrada: EntradaEstrategia | null = useMemo(() => {
    if (!precioCrit || e.costoPropio === undefined || e.margenMinimoPct === undefined || problemas.length > 0) return null;
    if (e.pauta.some((c) => !c.esPrecio && e.nuestrosValores[c.id] === undefined)) return null;
    return {
      pauta: { criterios: e.pauta },
      criterioPrecioId: precioCrit.id,
      nuestrosValoresNoPrecio: e.nuestrosValores,
      costoPropio: e.costoPropio,
      margenMinimoPct: e.margenMinimoPct,
      presupuestoOficial: oficial,
      precioTope: e.precioTope,
      precioPisoAdmisible: e.precioPisoAdmisible,
      rivales: e.rivales,
    };
  }, [e, precioCrit, problemas.length, oficial]);

  const ventana = useMemo(() => (entrada ? ventanaGanadora(entrada) : null), [entrada]);
  const tabla = useMemo(() => {
    if (!entrada || !ventana) return [];
    const desde = Math.max(1, entrada.precioPisoAdmisible ?? entrada.costoPropio);
    const hasta = entrada.precioTope ?? oficial ?? ventana.precioMinimoRentable * 1.25;
    return barridoPrecio(entrada, desde, Math.max(desde + 1, hasta), 12);
  }, [entrada, ventana, oficial]);

  const setCrit = (i: number, p: Partial<CriterioPauta>) =>
    cambiar({ pauta: e.pauta.map((c, j) => (j === i ? { ...c, ...p } : c)) });

  const agregarCriterio = () =>
    cambiar({
      pauta: [
        ...e.pauta,
        { id: `c${Date.now().toString(36)}`, nombre: "", ponderacion: 0, formula: "MANUAL", notaMaxima: 100 },
      ],
    });

  const setRival = (id: string, p: Partial<RivalConocido>) =>
    cambiar({ rivales: e.rivales.map((r) => (r.id === id ? { ...r, ...p } : r)) });

  const sugerido = ventana?.precioMaximoGanador ?? null;
  const evSug = entrada && sugerido !== null ? evaluarPrecio(entrada, sugerido) : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Calculator size={20} className="shrink-0 text-[var(--primary)]" aria-hidden />
        <div className="min-w-0">
          <h3 className="font-black text-[var(--text-primary)]">Estudio de oferta</h3>
          <p className="text-caption text-[var(--text-muted)]">
            Transcribe la pauta de las bases, indica tu costo y los rivales: se calcula el rango de precio que gana
            respetando tu margen. Nada viene precargado.
          </p>
        </div>
      </div>

      {/* 1. Pauta */}
      <section aria-label="Pauta de evaluación">
        <h4 className={TITULO}>1 · Pauta de evaluación (según las bases)</h4>
        {e.pauta.length === 0 ? (
          <B2BEmptyState
            titulo="Sin pauta registrada"
            detalle="Cada licitación fija sus criterios y ponderaciones. Agrégalos a mano o impórtalos del análisis de bases."
          />
        ) : (
          <B2BTable className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-cuerpo">
              <thead>
                <tr className="border-b border-[var(--text-primary)] bg-[var(--bg-elevated)]">
                  <th className={TH}>Criterio</th>
                  <th className={TH}>Pond. %</th>
                  <th className={TH}>Fórmula</th>
                  <th className={TH}>Mejor es</th>
                  <th className={TH}>Nota máx.</th>
                  <th className={TH}>Precio</th>
                  <th className={TH}>Tu valor</th>
                  <th className={TH}><span className="sr-only">Quitar</span></th>
                </tr>
              </thead>
              <tbody>
                {e.pauta.map((c, i) => (
                  <tr key={c.id} className="border-b border-[var(--border-subtle)]">
                    <td className="px-4 py-2"><B2BInput aria-label="Nombre del criterio" value={c.nombre} onChange={(ev) => setCrit(i, { nombre: ev.target.value })} /></td>
                    <td className="w-20 px-4 py-2"><B2BInput aria-label="Ponderación" inputMode="decimal" value={c.ponderacion} onChange={(ev) => setCrit(i, { ponderacion: num(ev.target.value) ?? 0 })} /></td>
                    <td className="px-4 py-2">
                      <B2BSelect aria-label="Fórmula" value={c.formula} onChange={(ev) => setCrit(i, { formula: ev.target.value as FormulaCriterio })}>
                        <option value="PROPORCIONAL">Proporcional</option>
                        <option value="LINEAL">Lineal</option>
                        <option value="MANUAL">Nota de la comisión</option>
                      </B2BSelect>
                    </td>
                    <td className="px-4 py-2">
                      <B2BSelect aria-label="Sentido" disabled={c.formula === "MANUAL"} value={c.sentido ?? ""} onChange={(ev) => setCrit(i, { sentido: (ev.target.value || undefined) as CriterioPauta["sentido"] })}>
                        <option value="">—</option>
                        <option value="MENOR_ES_MEJOR">Menor</option>
                        <option value="MAYOR_ES_MEJOR">Mayor</option>
                      </B2BSelect>
                    </td>
                    <td className="w-20 px-4 py-2"><B2BInput aria-label="Nota máxima" inputMode="decimal" value={c.notaMaxima} onChange={(ev) => setCrit(i, { notaMaxima: num(ev.target.value) ?? 0 })} /></td>
                    <td className="px-4 py-2">
                      <input
                        type="radio"
                        name="criterio-precio"
                        aria-label={`${c.nombre || "Criterio"} es el precio`}
                        checked={Boolean(c.esPrecio)}
                        onChange={() => cambiar({ pauta: e.pauta.map((x, j) => ({ ...x, esPrecio: j === i })) })}
                      />
                    </td>
                    <td className="w-28 px-4 py-2">
                      {c.esPrecio ? (
                        <span className="font-mono text-caption text-[var(--text-muted)]">se calcula</span>
                      ) : (
                        <B2BInput aria-label={`Tu valor en ${c.nombre}`} inputMode="decimal" value={e.nuestrosValores[c.id] ?? ""} onChange={(ev) => {
                          const v = num(ev.target.value);
                          const nv = { ...e.nuestrosValores };
                          if (v === undefined) delete nv[c.id]; else nv[c.id] = v;
                          cambiar({ nuestrosValores: nv });
                        }} />
                      )}
                    </td>
                    <td className="px-4 py-2">
                      <B2BButton variant="ghost" tamano="icono" aria-label="Quitar criterio" icon={Trash2} onClick={() => cambiar({ pauta: e.pauta.filter((_, j) => j !== i) })} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </B2BTable>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          <B2BButton variant="outline" tamano="sm" icon={Plus} onClick={agregarCriterio}>Agregar criterio</B2BButton>
          {criteriosDeBases && criteriosDeBases.length > 0 && e.pauta.length === 0 && (
            <B2BButton variant="outline" tamano="sm" onClick={() => cambiar({ pauta: desdeBases(criteriosDeBases) })}>
              Importar del análisis de bases
            </B2BButton>
          )}
        </div>
        {criteriosDeBases && e.pauta.length > 0 && (
          <p className="mt-2 text-caption text-[var(--text-muted)]">Lo importado asume escala de nota 0–100: verifícala con las bases.</p>
        )}
        {problemas.length > 0 && (
          <ul className="mt-2 space-y-2">
            {problemas.map((p, i) => (<li key={i}><B2BBadge tono="alerta">{p.mensaje}</B2BBadge></li>))}
          </ul>
        )}
      </section>

      {/* 2. Costo y límites */}
      <section aria-label="Costo y límites" className="space-y-2">
        <h4 className={TITULO}>2 · Tu costo y los límites de las bases</h4>
        <CostoDesdePresupuesto origen={e.costoOrigen} onAplicar={(costoPropio, costoOrigen) => cambiar({ costoPropio, costoOrigen })} />
        <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-3">
          {([
            ["costoPropio", "Costo propio neto (sin utilidad)", "CD + costos indirectos + GG + imprevistos, en CLP"],
            ["margenMinimoPct", "Margen mínimo sobre el precio, %", "Bajo este margen no postulas"],
            ["presupuestoOficial", "Presupuesto oficial neto", presupuestoCatalogo ? `Catálogo: ${formatCLP(presupuestoCatalogo)}` : "Si las bases lo declaran"],
            ["precioTope", "Precio máximo admisible", "Si las bases lo fijan"],
            ["precioPisoAdmisible", "Umbral de oferta anormalmente baja", "Valor absoluto según las bases"],
          ] as const).map(([k, etiqueta, ayuda]) => (
            <label key={k} className="grid gap-2 text-caption font-semibold text-[var(--text-primary)]">
              {etiqueta}
              <B2BInput inputMode="decimal" value={e[k] ?? ""} onChange={(ev) => cambiar({ [k]: num(ev.target.value) } as Partial<EstudioOferta>)} />
              <span className="font-normal text-[var(--text-muted)]">{ayuda}</span>
            </label>
          ))}
        </div>
      </section>

      {/* 3. Rivales */}
      <section aria-label="Rivales">
        <h4 className={TITULO}>3 · Rivales conocidos o hipotéticos</h4>
        {e.rivales.length === 0 && <p className="text-caption text-[var(--text-muted)]">Sin rivales: el resultado supone que eres el único oferente.</p>}
        <div className="space-y-2">
          {e.rivales.map((r) => (
            <B2BPanel key={r.id} relleno="compacto">
              <div className="mb-2 flex items-center gap-2">
                <B2BInput aria-label="Nombre del rival" value={r.nombre ?? ""} onChange={(ev) => setRival(r.id, { nombre: ev.target.value })} />
                <B2BButton variant="ghost" tamano="icono" aria-label="Quitar rival" icon={Trash2} onClick={() => cambiar({ rivales: e.rivales.filter((x) => x.id !== r.id) })} />
              </div>
              <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-4">
                {e.pauta.map((c) => (
                  <label key={c.id} className="grid gap-2 text-caption text-[var(--text-muted)]">
                    {c.nombre || "Criterio"}
                    <B2BInput inputMode="decimal" value={r.valores[c.id] ?? ""} onChange={(ev) => {
                      const v = num(ev.target.value);
                      const nv = { ...r.valores };
                      if (v === undefined) delete nv[c.id]; else nv[c.id] = v;
                      setRival(r.id, { valores: nv });
                    }} />
                  </label>
                ))}
              </div>
            </B2BPanel>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <B2BInput aria-label="Nombre del nuevo rival" placeholder="Nombre del rival" value={rivalNuevo} onChange={(ev) => setRivalNuevo(ev.target.value)} />
          <B2BButton variant="outline" tamano="md" icon={Plus} onClick={() => { cambiar({ rivales: [...e.rivales, { id: `r${Date.now().toString(36)}`, nombre: rivalNuevo.trim() || undefined, valores: {} }] }); setRivalNuevo(""); }}>
            Agregar
          </B2BButton>
        </div>
      </section>

      {/* 4. Resultado */}
      <section aria-label="Resultado" className="space-y-4">
        <h4 className={TITULO}>4 · Resultado</h4>
        {!entrada || !ventana ? (
          <B2BEmptyState
            titulo="Faltan datos para calcular"
            detalle={
              faltanNuestros.length > 0
                ? `Falta tu valor en: ${faltanNuestros.map((c) => c.nombre || "criterio sin nombre").join(", ")}.`
                : "Completa una pauta válida (suma 100 %, un criterio de precio), tu costo propio y el margen mínimo."
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 @3xl:grid-cols-4">
              <B2BKpi etiqueta="Precio mínimo rentable" valor={formatCLP(Math.round(ventana.precioMinimoRentable))} nota={`Margen ${formatNumeroDecimal(e.margenMinimoPct ?? 0, 1)} %`} />
              <B2BKpi
                etiqueta="Mayor precio que gana"
                valor={ventana.precioMaximoGanador === null ? "Sin registro" : formatCLP(Math.round(ventana.precioMaximoGanador))}
                nota={ventana.precioMaximoGanador === null ? "Ningún precio admisible gana" : `Margen ${formatNumeroDecimal(ventana.margenEnPrecioMaximoGanador ?? 0, 1)} %`}
                alerta={ventana.precioMaximoGanador === null}
              />
              <B2BKpi etiqueta="Puntaje a ese precio" valor={evSug ? formatNumeroDecimal(evSug.total, 1) : "Sin registro"} nota={evSug ? `Lugar ${evSug.lugar}` : undefined} />
              <B2BKpi etiqueta="¿Conviene postular?" valor={ventana.hayVentana ? "Sí" : "No"} nota={ventana.mensaje} alerta={!ventana.hayVentana} />
            </div>
            <B2BTable className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-cuerpo">
                <thead>
                  <tr className="border-b border-[var(--text-primary)] bg-[var(--bg-elevated)]">
                    <th className={TH}>Precio neto</th><th className={TH}>Margen</th><th className={TH}>Puntaje</th><th className={TH}>Lugar</th><th className={TH}>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {tabla.map((t) => (
                    <tr key={t.precio} className="border-b border-[var(--border-subtle)]">
                      <td className="px-4 py-2 font-mono">{formatCLP(Math.round(t.precio))}</td>
                      <td className="px-4 py-2 font-mono">{formatNumeroDecimal(t.margenPct, 1)} %</td>
                      <td className="px-4 py-2 font-mono">{formatNumeroDecimal(t.total, 1)}</td>
                      <td className="px-4 py-2 font-mono">{t.lugar}</td>
                      <td className="px-4 py-2">
                        {!t.admisible ? <B2BBadge tono="alerta">No admisible</B2BBadge>
                          : t.gana && t.margenPct >= (e.margenMinimoPct ?? 0) ? <B2BBadge tono="ok">Gana con margen</B2BBadge>
                          : t.gana ? <B2BBadge tono="pro">Gana, margen bajo el mínimo</B2BBadge>
                          : <B2BBadge tono="neutro">No gana</B2BBadge>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </B2BTable>
            {rivalesIncompletos.length > 0 && (
              <B2BBadge tono="alerta">
                {`Sin todos los valores: ${rivalesIncompletos.map((r) => r.nombre || "rival").join(", ")}. Lo que falta cuenta como nota 0 y favorece tu oferta.`}
              </B2BBadge>
            )}
            <p className="text-caption text-[var(--text-muted)]">
              El resultado vale solo frente a los rivales que ingresaste: si ofrecen distinto, cambia. Los precios son
              netos; si las bases evalúan precio con IVA incluido, ingresa los de tus rivales en la misma base.
            </p>
          </>
        )}
      </section>

      {/* 5. Financiamiento */}
      <FinanciamientoPanel
        costoPropio={e.costoPropio}
        precioSugerido={ventana?.precioMaximoGanador ?? undefined}
        valores={e.financiamiento}
        onCambiar={(financiamiento) => cambiar({ financiamiento })}
      />

      {/* 6. Histórico de mercado */}
      <MercadoHistoricoPanel organismo={organismo} region={region} presupuestoOficial={oficial} />
    </div>
  );
}
