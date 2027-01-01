"use client";

/**
 * Costos indirectos, gastos generales y cierre del presupuesto.
 *
 * Una sola fuente de verdad: la configuración económica versionada del
 * proyecto (`configuracionEconomicaService`), la misma que lee el presupuesto
 * maestro, la exportación a Excel y el análisis. Antes esta pantalla guardaba
 * en `config/pie_presupuesto`, que nadie más leía: lo que se configuraba aquí
 * no cambiaba el presupuesto.
 *
 * Costos indirectos de obra (terreno, dependen del plazo) y gastos generales
 * de la empresa (oficina central; garantías, seguros y costos financieros) son
 * conceptos distintos y se itemizan por separado, cada línea con su forma de
 * cálculo real (mensual × plazo, global o % del CD).
 * Ver `lib/domain/economia/costosIndirectos.ts`.
 */

import React, { useEffect, useMemo, useState } from "react";
import { Calculator, FileDown, Plus, Printer, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BConfirmModal } from "@/components/b2b/B2BConfirmModal";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { B2BInput, B2BSelect } from "@/components/b2b/B2BInput";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { useAuth } from "@/contexts/AuthContext";
import { formatCLP } from "@/lib/formato";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { parseNumeroChile } from "@/lib/utils/numeroChile";
import {
  presupuestoMaestroService,
  type Partida,
} from "@/lib/services/presupuestoMaestroService";
import { configuracionEconomicaService } from "@/lib/services/configuracionEconomicaService";
import { projectApplicationService } from "@/lib/services/projectApplicationService";
import { EstructuraPrecio } from "@/components/presupuesto/EstructuraPrecio";
import {
  calcularCierreFinanciero,
  CATEGORIA_DE_GRUPO,
  DESCRIPCION_GRUPO,
  ETIQUETA_CATEGORIA,
  ETIQUETA_GRUPO,
  ETIQUETA_MODO,
  GRUPOS_DESGLOSE,
  nuevoIdLinea,
  plantillaDesglose,
  plazoEnMeses,
  type CategoriaNoDirecta,
  type BaseCalculo,
  type ConfiguracionEconomica,
  type GrupoDesglose,
  type LineaDesglose,
  type ModoLinea,
} from "@/lib/domain/economia";

const ETIQUETA_BASE: Record<BaseCalculo, string> = {
  CD: "Sobre costo directo",
  CD_GG: "Sobre costo total (CD + indirectos + GG)",
  CD_GG_IMPREVISTOS: "Sobre costo total + imprevistos",
};

const pct = (v: number) =>
  `${v.toLocaleString("es-CL", { maximumFractionDigits: 2 })} %`;

/** Texto → número al estilo chileno ("3.500.000", "12,5"); vacío → undefined. */
function aNumero(texto: string): number | undefined {
  return parseNumeroChile(texto) ?? undefined;
}
const ETIQUETA_CAMPO =
  "mb-2 block font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]";

function Campo({
  etiqueta,
  children,
  className = "",
}: {
  etiqueta: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className={ETIQUETA_CAMPO}>{etiqueta}</span>
      {children}
    </label>
  );
}

function CampoNumero({
  etiqueta,
  valor,
  onCambio,
  sufijo,
  className,
}: {
  etiqueta: string;
  valor: number | undefined;
  onCambio: (v: number | undefined) => void;
  sufijo?: string;
  className?: string;
}) {
  // Texto local para no pelear con lo que el usuario está escribiendo
  // ("12," todavía no es número). Se resincroniza cuando el valor cambia
  // desde afuera (plantilla, importación, recarga).
  const formatear = (v: number | undefined) =>
    v === undefined ? "" : v.toLocaleString("es-CL", { maximumFractionDigits: 2 });
  const [texto, setTexto] = useState(formatear(valor));
  const [valorPrevio, setValorPrevio] = useState(valor);
  if (valor !== valorPrevio) {
    setValorPrevio(valor);
    if (aNumero(texto) !== valor) setTexto(formatear(valor));
  }
  return (
    <Campo etiqueta={sufijo ? `${etiqueta} (${sufijo})` : etiqueta} className={className}>
      <B2BInput
        inputMode="decimal"
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          onCambio(aNumero(e.target.value));
        }}
        onBlur={() => {
          const n = aNumero(texto);
          if (n !== undefined) setTexto(n.toLocaleString("es-CL", { maximumFractionDigits: 2 }));
        }}
        className="min-h-10 text-right tabular-nums"
      />
    </Campo>
  );
}

function LineaEditor({
  linea,
  total,
  aviso,
  onCambio,
  onEliminar,
}: {
  linea: LineaDesglose;
  total: number;
  aviso?: string;
  onCambio: (cambios: Partial<LineaDesglose>) => void;
  onEliminar: () => void;
}) {
  return (
    <div className="grid gap-4 border-t border-[var(--border-subtle)] py-4 first:border-t-0 @xl:grid-cols-12">
      <Campo etiqueta="Descripción" className="@xl:col-span-7">
        <B2BInput
          value={linea.descripcion}
          onChange={(e) => onCambio({ descripcion: e.target.value })}
          className="min-h-10"
        />
      </Campo>
      <Campo etiqueta="Cálculo" className="@xl:col-span-5">
        <B2BSelect
          value={linea.modo}
          onChange={(e) => onCambio({ modo: e.target.value as ModoLinea })}
          className="min-h-10"
        >
          {(Object.keys(ETIQUETA_MODO) as ModoLinea[]).map((m) => (
            <option key={m} value={m}>
              {ETIQUETA_MODO[m]}
            </option>
          ))}
        </B2BSelect>
      </Campo>

      <div className="grid grid-cols-2 gap-4 @xl:col-span-9 @xl:grid-cols-4">
        {linea.modo === "pct_cd" ? (
          <CampoNumero
            etiqueta="Porcentaje"
            sufijo="%"
            valor={linea.pct}
            onCambio={(v) => onCambio({ pct: v })}
            className="col-span-2"
          />
        ) : (
          <>
            <CampoNumero
              etiqueta={linea.modo === "mensual" ? "Monto mensual" : "Monto"}
              valor={linea.monto}
              onCambio={(v) => onCambio({ monto: v })}
              className="col-span-2 @xl:col-span-1"
            />
            <CampoNumero
              etiqueta="Cantidad"
              valor={linea.cantidad}
              onCambio={(v) => onCambio({ cantidad: v })}
            />
            {linea.modo === "mensual" && (
              <>
                <CampoNumero
                  etiqueta="Meses"
                  valor={linea.meses}
                  onCambio={(v) => onCambio({ meses: v })}
                />
                <CampoNumero
                  etiqueta="Dedicación"
                  sufijo="%"
                  valor={linea.dedicacionPct}
                  onCambio={(v) => onCambio({ dedicacionPct: v })}
                />
              </>
            )}
          </>
        )}
      </div>

      <div className="flex items-end justify-between gap-2 @xl:col-span-3 @xl:justify-end">
        <span className="pb-2 font-mono text-cuerpo font-bold tabular-nums text-[var(--text-primary)]">
          {formatCLP(total)}
        </span>
        <B2BButton
          variant="ghost"
          tamano="icono"
          aria-label={`Eliminar ${linea.descripcion || "línea"}`}
          onClick={onEliminar}
        >
          <Trash2 size={14} aria-hidden />
        </B2BButton>
      </div>
      {aviso && (
        <p className="font-mono text-caption text-[var(--status-warning)] @xl:col-span-12">{aviso}</p>
      )}
    </div>
  );
}

export default function CostosIndirectosPage() {
  const { proyecto, proyectoId } = useProyectoActivo();
  const { user } = useAuth();

  const [partidas, setPartidas] = useState<Partida[]>([]);
  const [vigente, setVigente] = useState<ConfiguracionEconomica | null>(null);
  const [lineas, setLineas] = useState<LineaDesglose[]>([]);
  const [ggPct, setGgPct] = useState<number | undefined>(undefined);
  const [imprevistos, setImprevistos] = useState<{ pct?: number; base: BaseCalculo }>({ base: "CD" });
  const [utilidad, setUtilidad] = useState<{ pct?: number; base: BaseCalculo }>({ base: "CD" });
  const [ivaPct, setIvaPct] = useState(19);
  const [razon, setRazon] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [anterior, setAnterior] = useState<LineaDesglose[] | null>(null);
  const [esPropia, setEsPropia] = useState(false);
  const [confirmarPorcentajeFijo, setConfirmarPorcentajeFijo] = useState(false);

  const [plazoDias, setPlazoDias] = useState<number | undefined>(undefined);
  const plazoMeses = plazoEnMeses(plazoDias);

  function cargar(cfg: ConfiguracionEconomica) {
    setVigente(cfg);
    setLineas(cfg.desgloseIndirectosYGG ?? []);
    setGgPct(cfg.gastosGenerales.pct);
    setImprevistos({ ...cfg.imprevistos });
    setUtilidad({ ...cfg.utilidad });
    setIvaPct(cfg.ivaPct);
  }

  useEffect(() => {
    if (!proyectoId) return;
    let activo = true;
    configuracionEconomicaService.getVigente(proyectoId).then((cfg) => {
      if (!activo) return;
      cargar(cfg);
      setEsPropia(cfg.ambito === "proyecto");
    });
    configuracionEconomicaService.leerDesgloseAnterior(proyectoId).then((l) => {
      if (activo) setAnterior(l);
    });
    projectApplicationService
      .getById(proyectoId)
      .then((p) => {
        if (activo && typeof p?.plazoDias === "number") setPlazoDias(p.plazoDias);
      })
      .catch(() => {
        /* sin plazo: las líneas mensuales piden los meses a mano */
      });
    const unsub = presupuestoMaestroService.subscribeToPartidas(proyectoId, setPartidas);
    return () => {
      activo = false;
      unsub();
    };
  }, [proyectoId]);

  const costoDirecto = useMemo(
    () => partidas.reduce((s, p) => s + p.cantidad * p.precioUnitario, 0),
    [partidas],
  );

  const enEdicion = useMemo<ConfiguracionEconomica | null>(
    () =>
      vigente
        ? {
            ...vigente,
            gastosGenerales: { pct: ggPct ?? 0, base: "CD" },
            desgloseIndirectosYGG: lineas,
            imprevistos: { pct: imprevistos.pct ?? 0, base: imprevistos.base },
            utilidad: { pct: utilidad.pct ?? 0, base: utilidad.base },
            ivaPct,
          }
        : null,
    [vigente, ggPct, lineas, imprevistos, utilidad, ivaPct],
  );

  const { cierre, error } = useMemo(() => {
    if (!enEdicion) return { cierre: null, error: null };
    try {
      return { cierre: calcularCierreFinanciero(costoDirecto, enEdicion), error: null };
    } catch (e) {
      return { cierre: null, error: mensajeErrorUsuario(e, "Revisa los valores ingresados.") };
    }
  }, [costoDirecto, enEdicion]);

  const firma = (c: ConfiguracionEconomica) =>
    JSON.stringify([c.gastosGenerales, c.desgloseIndirectosYGG ?? [], c.imprevistos, c.utilidad, c.ivaPct]);
  const hayCambios = !!vigente && !!enEdicion && firma(enEdicion) !== firma(vigente);

  const cambiarLinea = (id: string, cambios: Partial<LineaDesglose>) =>
    setLineas((prev) => prev.map((l) => (l.id === id ? { ...l, ...cambios } : l)));

  const agregarLinea = (grupo: GrupoDesglose) =>
    setLineas((prev) => [
      ...prev,
      grupo === "indirectos_obra"
        ? { id: nuevoIdLinea(), grupo, descripcion: "", modo: "mensual", cantidad: 1, meses: plazoMeses, dedicacionPct: 100 }
        : { id: nuevoIdLinea(), grupo, descripcion: "", modo: "global", cantidad: 1 },
    ]);

  async function guardar() {
    if (!enEdicion || !proyectoId || !user) return;
    if (!razon.trim()) {
      toast.error("Escribe el motivo del cambio: queda en el historial del presupuesto.");
      return;
    }
    if (error) {
      toast.error(error);
      return;
    }
    setGuardando(true);
    try {
      const { version: _version, vigenciaDesde: _vigencia, ...resto } = enEdicion;
      void _version;
      void _vigencia;
      const guardada = await configuracionEconomicaService.guardar(
        { ...resto, ambito: "proyecto", proyectoId },
        user.uid,
        razon.trim(),
      );
      cargar(guardada);
      setEsPropia(true);
      setRazon("");
      toast.success(`Guardado (versión ${guardada.version}). El presupuesto maestro ya usa estos valores.`);
    } catch (e) {
      toast.error(mensajeErrorUsuario(e, "No se pudo guardar. Intenta de nuevo."));
    } finally {
      setGuardando(false);
    }
  }

  const resultadoLinea = (id: string) =>
    cierre?.desglose
      ? [...cierre.desglose.costosIndirectos.grupos, ...cierre.desglose.gastosGenerales.grupos]
          .flatMap((g) => g.lineas)
          .find((l) => l.id === id)
      : undefined;
  const subtotalGrupo = (grupo: GrupoDesglose) =>
    cierre?.desglose
      ? [...cierre.desglose.costosIndirectos.grupos, ...cierre.desglose.gastosGenerales.grupos].find(
          (g) => g.grupo === grupo,
        )
      : undefined;
  const subtotalCategoria = (c: CategoriaNoDirecta) =>
    c === "costos_indirectos" ? cierre?.desglose?.costosIndirectos : cierre?.desglose?.gastosGenerales;

  return (
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6">
      <EncabezadoPagina
        seccion="Presupuesto"
        icono={Calculator}
        titulo="Indirectos, gastos generales y cierre"
        descripcion={
          <>
            {proyecto?.nombre ?? "Proyecto"} · costo directo {formatCLP(costoDirecto)}
            {plazoMeses
              ? ` · plazo ${plazoDias} días (≈ ${plazoMeses.toLocaleString("es-CL")} meses)`
              : " · sin plazo declarado"}
          </>
        }
        acciones={
          <>
            <B2BButton variant="outline" icon={Printer} onClick={() => window.print()} disabled={!cierre}>
              Imprimir
            </B2BButton>
            <B2BButton icon={Save} cargando={guardando} disabled={!hayCambios} onClick={guardar}>
              Guardar
            </B2BButton>
          </>
        }
      />

      {vigente && !esPropia && (
        <B2BPanel relleno="normal" className="mb-6 text-cuerpo text-[var(--text-secondary)]">
          Este proyecto usa la configuración general de la empresa
          {vigente.ambito === "global" ? ` (versión ${vigente.version})` : ""}. Al guardar se crea una
          configuración propia de esta obra; la de la empresa no cambia.
        </B2BPanel>
      )}

      <div className="grid gap-6 @5xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 content-start gap-6">
          {lineas.length === 0 ? (
            <B2BPanel relleno="amplio" className="grid gap-4">
              <p className={ETIQUETA_CAMPO}>Costos indirectos y gastos generales</p>
              <p className="max-w-2xl text-cuerpo leading-relaxed text-[var(--text-secondary)]">
                Hoy se cargan como un solo porcentaje fijo del costo directo, sin distinguir los costos
                indirectos de la obra (supervisión en terreno, faena, consumos, equipos generales: se
                pagan por mes y dependen del plazo) de los gastos generales de la empresa (oficina
                central, garantías, seguros y costos financieros). Lo correcto es itemizarlos por
                separado.
              </p>
              <div className="flex flex-wrap gap-2">
                <B2BButton icon={Plus} onClick={() => setLineas(plantillaDesglose(plazoMeses))}>
                  Itemizar con la lista típica
                </B2BButton>
                {anterior && (
                  <B2BButton variant="outline" icon={FileDown} onClick={() => setLineas(anterior)}>
                    Importar el desglose anterior ({anterior.length} líneas)
                  </B2BButton>
                )}
              </div>
              <p className="text-caption text-[var(--text-muted)]">
                La lista típica trae las líneas sin montos: los costos los pones tú según tu empresa y el
                contrato. Mientras tanto se usa el porcentaje de abajo.
              </p>
              <CampoNumero
                etiqueta="Indirectos + gastos generales"
                sufijo="% del costo directo"
                valor={ggPct}
                onCambio={setGgPct}
                className="max-w-xs"
              />
            </B2BPanel>
          ) : (
            (["costos_indirectos", "gastos_generales"] as CategoriaNoDirecta[]).map((categoria) => {
              const sub = subtotalCategoria(categoria);
              return (
                <section key={categoria} className="grid gap-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-4 border-b-2 border-[var(--text-primary)] pb-2">
                    <h2 className="font-mono text-cuerpo font-bold uppercase tracking-widest text-[var(--text-primary)]">
                      {ETIQUETA_CATEGORIA[categoria]}
                    </h2>
                    <p className="font-mono text-cuerpo font-bold tabular-nums">
                      {formatCLP(sub?.total ?? 0)}{" "}
                      <span className="text-caption font-normal text-[var(--text-muted)]">
                        {pct(sub?.pctSobreCD ?? 0)} del CD
                      </span>
                    </p>
                  </div>
                  {GRUPOS_DESGLOSE.filter((g) => CATEGORIA_DE_GRUPO[g] === categoria).map((grupo) => {
                    const delGrupo = lineas.filter((l) => l.grupo === grupo);
                    const subtotal = subtotalGrupo(grupo);
                    return (
                      <B2BPanel key={grupo} relleno="normal" className="@container min-w-0">
                        <div className="mb-2 flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-default)] pb-4">
                          <div className="min-w-0">
                            <h3 className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
                              {ETIQUETA_GRUPO[grupo]}
                            </h3>
                            <p className="mt-2 max-w-xl text-caption text-[var(--text-secondary)]">{DESCRIPCION_GRUPO[grupo]}</p>
                          </div>
                          <div className="text-right font-mono">
                            <p className="text-cuerpo font-bold tabular-nums">{formatCLP(subtotal?.total ?? 0)}</p>
                            <p className="text-caption text-[var(--text-muted)]">{pct(subtotal?.pctSobreCD ?? 0)} del CD</p>
                          </div>
                        </div>
                        {delGrupo.length === 0 && <p className="py-4 text-caption text-[var(--text-muted)]">Sin líneas.</p>}
                        {delGrupo.map((l) => {
                          const r = resultadoLinea(l.id);
                          return (
                            <LineaEditor
                              key={l.id}
                              linea={l}
                              total={r?.total ?? 0}
                              aviso={r?.aviso}
                              onCambio={(c) => cambiarLinea(l.id, c)}
                              onEliminar={() => setLineas((prev) => prev.filter((x) => x.id !== l.id))}
                            />
                          );
                        })}
                        <B2BButton variant="ghost" tamano="sm" icon={Plus} onClick={() => agregarLinea(grupo)} className="mt-2">
                          Agregar línea
                        </B2BButton>
                      </B2BPanel>
                    );
                  })}
                </section>
              );
            })
          )}

          <B2BPanel relleno="normal" className="@container grid gap-4">
            <p className={ETIQUETA_CAMPO}>Imprevistos, utilidad e IVA</p>
            <div className="grid gap-4 @2xl:grid-cols-2">
              <div className="grid grid-cols-2 gap-4">
                <CampoNumero
                  etiqueta="Imprevistos"
                  sufijo="%"
                  valor={imprevistos.pct}
                  onCambio={(v) => setImprevistos((p) => ({ ...p, pct: v }))}
                />
                <Campo etiqueta="Base">
                  <B2BSelect
                    value={imprevistos.base}
                    onChange={(e) => setImprevistos((p) => ({ ...p, base: e.target.value as BaseCalculo }))}
                    className="min-h-10"
                  >
                    {(["CD", "CD_GG"] as BaseCalculo[]).map((b) => (
                      <option key={b} value={b}>
                        {ETIQUETA_BASE[b]}
                      </option>
                    ))}
                  </B2BSelect>
                </Campo>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <CampoNumero
                  etiqueta="Utilidad"
                  sufijo="%"
                  valor={utilidad.pct}
                  onCambio={(v) => setUtilidad((p) => ({ ...p, pct: v }))}
                />
                <Campo etiqueta="Base">
                  <B2BSelect
                    value={utilidad.base}
                    onChange={(e) => setUtilidad((p) => ({ ...p, base: e.target.value as BaseCalculo }))}
                    className="min-h-10"
                  >
                    {(Object.keys(ETIQUETA_BASE) as BaseCalculo[]).map((b) => (
                      <option key={b} value={b}>
                        {ETIQUETA_BASE[b]}
                      </option>
                    ))}
                  </B2BSelect>
                </Campo>
              </div>
              <Campo etiqueta="IVA (DL 825)">
                <B2BSelect value={ivaPct} onChange={(e) => setIvaPct(Number(e.target.value))} className="min-h-10">
                  <option value={19}>Afecto · 19 %</option>
                  <option value={0}>Exento · 0 %</option>
                </B2BSelect>
              </Campo>
            </div>
            {lineas.length > 0 && (
              <p className="text-caption text-[var(--text-muted)]">
                Con el desglose itemizado, el porcentaje fijo no se usa.{" "}
                <button
                  type="button"
                  className="inline-flex min-h-6 items-center underline"
                  onClick={() => setConfirmarPorcentajeFijo(true)}
                >
                  Volver al porcentaje fijo
                </button>
              </p>
            )}
          </B2BPanel>

          <B2BPanel relleno="normal" className="grid gap-4">
            <Campo etiqueta="Motivo del cambio (queda en el historial)">
              <B2BInput aria-label="Ej.: itemizado según la oferta adjudicada"
                value={razon}
                onChange={(e) => setRazon(e.target.value)}
                placeholder="Ej.: itemizado según la oferta adjudicada"
                className="min-h-10"
              />
            </Campo>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <B2BButton icon={Save} cargando={guardando} disabled={!hayCambios} onClick={guardar}>
                Guardar cambios
              </B2BButton>
              {cierre && (
                <p className="font-mono text-caption text-[var(--text-secondary)]">
                  Indirectos {formatCLP(cierre.costosIndirectos.monto)} · GG {formatCLP(cierre.gastosGenerales.monto)} · Neto {formatCLP(cierre.subtotalNeto)} ·{" "}
                  <strong className="text-[var(--text-primary)]">Total {formatCLP(cierre.totalPresupuesto)}</strong>
                </p>
              )}
            </div>
          </B2BPanel>
        </div>

        <div className="min-w-0 @5xl:sticky @5xl:top-4 @5xl:self-start">
          {error && (
            <B2BPanel relleno="normal" className="mb-4 border-[var(--status-error)] text-cuerpo text-[var(--status-error)]">
              {error}
            </B2BPanel>
          )}
          {cierre && <EstructuraPrecio cierre={cierre} />}
          {!!cierre?.desglose?.avisos.length && (
            <B2BPanel relleno="normal" className="mt-4">
              <p className={ETIQUETA_CAMPO}>Líneas incompletas (cuentan como $0)</p>
              <ul className="grid list-disc gap-2 pl-4 text-caption text-[var(--text-secondary)]">
                {cierre.desglose.avisos.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </B2BPanel>
          )}
        </div>
      </div>

      <B2BConfirmModal
        abierto={confirmarPorcentajeFijo}
        onCerrar={() => setConfirmarPorcentajeFijo(false)}
        onConfirmar={() => {
          setLineas([]);
          setConfirmarPorcentajeFijo(false);
        }}
        titulo="Volver al porcentaje fijo"
        mensaje="¿Quitar el detalle y volver al porcentaje fijo? Lo itemizado se pierde al guardar."
        textoConfirmar="Quitar detalle"
      />
    </div>
  );
}
