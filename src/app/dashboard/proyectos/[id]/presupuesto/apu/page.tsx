"use client";

/**
 * APU DETALLADO — Análisis de Precios Unitarios
 * Leyes Sociales editable (la NCh 353 citada como fuente de mermas no está verificada)
 * Motor: APUEngine.calcularAPUDetallado() — PRESERVADO INTACTO
 * Persistencia: estadoHerramientaService (Firestore verdad · localStorage caché)
 * Leyes sociales: semilla desde configuración económica de dominio versionada
 *
 * UI: High-Density Engineering Terminal — /industrial-brutalist-ui
 * — Topbar sticky h:52px
 * — Tabs MAT / MO+LS / HERR por partida
 * — Spreadsheet inputs: transparente, borderBottom foco, JetBrains Mono
 * — Flash-on-change Set<string>: rendimiento/sueldo → costo MO + PU total
 * — Fila alerta si rendimiento ≤ 0 (división por cero)
 * — Bottom RESUMEN: barras % MAT/MO/HERR + PU Total clamp(24px,3vw,32px)
 */

import React, {
  useState,
  useMemo,
  startTransition,
  useEffect,
  useCallback,
} from "react";
import Link from "next/link";
import {
  Plus,
  ChevronLeft,
  FileDown,
  Calculator,
  BookOpen,
  TrendingUp,
  Users,
} from "lucide-react";
import jsPDF from "jspdf";
import { dibujarMembreteJsPdf, estamparIdentidadJsPdf, ESTILO_TABLA_OBRAPRO } from "@/lib/pdf/marca/jspdfMarca";
import { empresaDocumentosActual } from "@/lib/pdf/marca/empresaActual";
import autoTable from "jspdf-autotable";
import {
  APUEngine,
  LEYES_SOCIALES_PCT,
  LEYES_SOCIALES,
  type APUDetallado,
  type MaterialAPU,
  type ManoObraAPU,
  type HerramientaAPU,
} from "@/lib/engines/apuEngine";
import { CAPITULOS_NCH1156 } from "@/lib/data/apuData";
import CatalogoPicker from "@/components/engineering/presupuesto/CatalogoPicker";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { configuracionEconomicaService } from "@/lib/services/configuracionEconomicaService";
import { useProGate } from "@/hooks/useProGate";
import RecursoPicker from "@/components/engineering/presupuesto/RecursoPicker";
import type { Resource, ResourceCategory } from "@/types/apu";
import PartidaCard from "@/components/engineering/presupuesto/PartidaCard";
import { MONO, pesos, SectionHeader } from "@/components/engineering/presupuesto/apuShared";
import { ApuResumenHero } from "@/components/engineering/presupuesto/ApuResumenHero";
import { B2BButton } from "@/components/b2b";
import { cn } from "@/lib/utils";

// ── Utilidades ────────────────────────────────────────────────────────────────

let _uidCtr = 0;
function uid() {
  return `item_${++_uidCtr}`;
}


function newMaterial(): MaterialAPU {
  return {
    id: uid(),
    descripcion: "Material",
    unidad: "m2",
    precioComercial: 5000,
    consumo: 1,
  };
}
function newManoObra(): ManoObraAPU {
  // Jornada $45.000, rendimiento 0.10 HD/UO (≈10 UO por jornada)
  return {
    id: uid(),
    cargo: "Maestro 1ª Categoría",
    sueldoDiarioCLP: 45000,
    rendimientoHD: 0.1,
  };
}
function newHerramienta(): HerramientaAPU {
  return {
    id: uid(),
    descripcion: "Herramienta",
    precioHerramienta: 50000,
    factorDesgaste: 0.01,
  };
}

function partidaVacia(n: number): APUDetallado {
  return {
    id: uid(),
    codigo: `1.${n}`,
    descripcion: `Partida ${n}`,
    unidad: "m2",
    cantidad: 100,
    materiales: [newMaterial()],
    manoObra: [newManoObra()],
    herramientas: [newHerramienta()],
  };
}


// ════════════════════════════════════════════════════════════════════════════
//  PÁGINA PRINCIPAL
// ════════════════════════════════════════════════════════════════════════════

/** Estado persistido de la herramienta APU (versionado + auditoría). */
interface EstadoAPU {
  partidas: APUDetallado[];
  /** Factor de leyes sociales DECIMAL — semilla desde la config de dominio. */
  leyesPct: number;
}

const ESTADO_APU_DEFAULT: EstadoAPU = {
  partidas: [partidaVacia(1)],
  leyesPct: LEYES_SOCIALES_PCT,
};

export default function APUPage() {
  // "" = Todas (sin filtro). Antes el default era "1" y los botones de
  // capítulo solo cambiaban el resaltado visual — no filtraban realmente la
  // lista de partidas (bug: filtro decorativo que no filtraba nada, y con
  // "1" fijo de entrada las partidas de otros capítulos quedaban ocultas
  // sin que hubiera forma de volver a verlas). Ahora "Todas" es el estado
  // inicial real y el filtro sí se aplica a la lista renderizada.
  const [capituloFiltro, setCapituloFiltro] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [flashGlobal, setFlashGlobal] = useState(false);
  const [recursoPicker, setRecursoPicker] = useState<{
    open: boolean;
    type: ResourceCategory | null;
    partidaId: string | null;
  }>({ open: false, type: null, partidaId: null });

  // ── Proyecto activo + persistencia (Firestore verdad · localStorage caché) ──
  const { proyectoId } = useProyectoActivo();
  const { requirePro } = useProGate();
  const { estado, setEstado, version } = useEstadoHerramienta<EstadoAPU>(
    proyectoId,
    "apu",
    ESTADO_APU_DEFAULT,
  );

  const partidas = estado.partidas?.length
    ? estado.partidas
    : ESTADO_APU_DEFAULT.partidas;
  const leyesPct =
    estado.leyesPct > 0 ? estado.leyesPct : ESTADO_APU_DEFAULT.leyesPct;

  // Setters con la firma previa — la persistencia vive en el servicio
  const setPartidas = useCallback(
    (u: APUDetallado[] | ((p: APUDetallado[]) => APUDetallado[])) =>
      setEstado(
        (prev) => ({
          ...prev,
          partidas:
            typeof u === "function"
              ? u(
                  prev.partidas?.length
                    ? prev.partidas
                    : ESTADO_APU_DEFAULT.partidas,
                )
              : u,
        }),
        "Edición de partidas APU",
      ),
    [setEstado],
  );
  const setLeyesPct = useCallback(
    (v: number) =>
      setEstado(
        (prev) => ({ ...prev, leyesPct: v }),
        "Ajuste del factor de leyes sociales",
      ),
    [setEstado],
  );

  // Semilla de leyes sociales desde la configuración económica de dominio
  // (solo si el proyecto aún no tiene estado APU guardado).
  useEffect(() => {
    if (!proyectoId || version > 0) return;
    let cancelado = false;
    configuracionEconomicaService.getVigente(proyectoId).then((cfg) => {
      if (!cancelado && cfg.leyesSocialesPct > 0) {
        setEstado((prev) => ({ ...prev, leyesPct: cfg.leyesSocialesPct }));
      }
    });
    return () => {
      cancelado = true;
    };
  }, [proyectoId, version, setEstado]);

  // ── Totales globales (MOTOR INTACTO) ──────────────────────────────────────
  const totales = useMemo(() => {
    const calcds = partidas.map((p) =>
      APUEngine.calcularAPUDetallado(p, leyesPct),
    );
    const costoDirecto = calcds.reduce((s, c) => s + (c.totalNeto ?? 0), 0);
    const totalMat = calcds.reduce(
      (s, c) =>
        s +
        (c.costoMateriales ?? 0) *
          (partidas.find((p) => p.id === (c as APUDetallado).id)?.cantidad ??
            0),
      0,
    );
    const totalMO = calcds.reduce(
      (s, c) =>
        s +
        (c.costoManoObra ?? 0) *
          (partidas.find((p) => p.id === (c as APUDetallado).id)?.cantidad ??
            0),
      0,
    );
    const totalHerr = calcds.reduce(
      (s, c) =>
        s +
        (c.costoHerramientas ?? 0) *
          (partidas.find((p) => p.id === (c as APUDetallado).id)?.cantidad ??
            0),
      0,
    );
    const pctMat = costoDirecto > 0 ? (totalMat / costoDirecto) * 100 : 0;
    const pctMO = costoDirecto > 0 ? (totalMO / costoDirecto) * 100 : 0;
    const pctHerr = costoDirecto > 0 ? (totalHerr / costoDirecto) * 100 : 0;
    return {
      costoDirecto,
      n: partidas.length,
      totalMat,
      totalMO,
      totalHerr,
      pctMat,
      pctMO,
      pctHerr,
    };
  }, [partidas, leyesPct]);

  // Partidas visibles según el filtro de capítulo ("" = Todas).
  const partidasVisibles = useMemo(
    () =>
      capituloFiltro
        ? partidas.filter(
            (p) => (p.codigo || "").split(".")[0] === capituloFiltro,
          )
        : partidas,
    [partidas, capituloFiltro],
  );

  const addPartida = () => {
    startTransition(() =>
      setPartidas((prev) => {
        // Si hay un filtro de capítulo activo, la nueva partida nace en ese
        // capítulo (para que aparezca en la vista filtrada actual) con un
        // correlativo propio dentro de ese capítulo.
        if (capituloFiltro) {
          const enCapitulo = prev.filter(
            (p) => (p.codigo || "").split(".")[0] === capituloFiltro,
          ).length;
          return [
            ...prev,
            {
              ...partidaVacia(prev.length + 1),
              codigo: `${capituloFiltro}.${enCapitulo + 1}`,
            },
          ];
        }
        return [...prev, partidaVacia(prev.length + 1)];
      }),
    );
    setFlashGlobal(true);
    setTimeout(() => setFlashGlobal(false), 420);
  };

  const handleSelectRecurso = (resource: Resource) => {
    if (!recursoPicker.partidaId) return;
    setPartidas((prev) =>
      prev.map((p) => {
        if (p.id !== recursoPicker.partidaId) return p;
        if (resource.categoria === "MATERIAL") {
          return {
            ...p,
            materiales: [
              ...p.materiales,
              {
                id: uid(),
                descripcion: resource.descripcion,
                unidad: resource.unidad,
                precioComercial: resource.precioBase,
                consumo: 1,
              },
            ],
          };
        }
        if (resource.categoria === "MANO_OBRA") {
          return {
            ...p,
            manoObra: [
              ...p.manoObra,
              {
                id: uid(),
                cargo: resource.descripcion,
                sueldoDiarioCLP: resource.precioBase,
                rendimientoHD: 1,
              },
            ],
          };
        }
        if (resource.categoria === "EQUIPO") {
          return {
            ...p,
            herramientas: [
              ...p.herramientas,
              {
                id: uid(),
                descripcion: resource.descripcion,
                precioHerramienta: resource.precioBase,
                factorDesgaste: 0.01,
              },
            ],
          };
        }
        return p;
      }),
    );
    setRecursoPicker({ open: false, type: null, partidaId: null });
  };

  const removePartida = (id: string) =>
    startTransition(() =>
      setPartidas((prev) => prev.filter((p) => p.id !== id)),
    );
  const updatePartida = useCallback(
    (p: APUDetallado) =>
      startTransition(() =>
        setPartidas((prev) => prev.map((x) => (x.id === p.id ? p : x))),
      ),
    [setPartidas],
  );

  // ── Export PDF ────────────────────────────────────────────────────────────
  // Rediseñado 0.20.0: antes era una página con fondo negro completo (gasta
  // tinta y casi no se lee impresa), sin membrete ni logo. Ahora usa la
  // identidad ObraPro (fondo blanco, cabeceras negras) y el logo de la empresa.
  const exportarPDF = useCallback(() => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const empresa = empresaDocumentosActual();
    let y = dibujarMembreteJsPdf(doc, {
      empresa,
      tipo: `Leyes sociales ${(leyesPct * 100).toFixed(0)}%`,
      titulo: "Análisis de precios unitarios",
      subtitulo: `${partidas.length} partida(s)`,
    });

    for (const p of partidas) {
      const c = APUEngine.calcularAPUDetallado(p, leyesPct);
      if (y > 250) {
        doc.addPage();
        y = 20;
      }
      doc.setFillColor(249, 115, 22);
      doc.rect(14, y - 2.6, 1.6, 1.6, "F");
      doc.setFontSize(9);
      doc.setTextColor(10, 10, 10);
      doc.setFont("helvetica", "bold");
      doc.text(`${p.codigo} — ${p.descripcion} (${p.unidad})`, 18, y);
      y += 3;

      autoTable(doc, {
        ...ESTILO_TABLA_OBRAPRO,
        startY: y,
        head: [["Ítem", "Descripción", "Precio / rendimiento", "Costo unitario"]],
        body: [
          ...c.materiales.map((m) => [
            "Material",
            m.descripcion,
            `${pesos(m.precioComercial)} × ${m.consumo}`,
            pesos(m.costoUnitario ?? 0),
          ]),
          ...c.manoObra.map((m) => [
            "M.O. + L.S.",
            m.cargo,
            `${pesos(m.sueldoDiarioCLP ?? 0)} × ${m.rendimientoHD} HD`,
            pesos(m.costoUnitario ?? 0),
          ]),
          ...c.herramientas.map((h) => [
            "Herramientas",
            h.descripcion,
            `Factor ${h.factorDesgaste}`,
            pesos(h.costoUnitario ?? 0),
          ]),
        ],
        foot: [
          ["", "", "Precio unitario", pesos(c.precioUnitario ?? 0)],
          ["", `Cantidad: ${p.cantidad} ${p.unidad}`, "Total neto", pesos(c.totalNeto ?? 0)],
        ],
        columnStyles: { 2: { halign: "right" }, 3: { halign: "right", font: "courier" } },
        margin: { left: 14, right: 14, bottom: 24 },
      });
      y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 9;
    }

    if (y > 262) {
      doc.addPage();
      y = 20;
    }
    doc.setFillColor(10, 10, 10);
    doc.rect(14, y, 182, 11, "F");
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(255, 255, 255);
    doc.text("COSTO DIRECTO TOTAL", 18, y + 7.2);
    doc.setFont("courier", "bold");
    doc.text(pesos(totales.costoDirecto), 192, y + 7.2, { align: "right" });

    estamparIdentidadJsPdf(doc, { empresa, omitirLogoEnPrimera: true });
    doc.save("APU_Detallado.pdf");
  }, [partidas, totales, leyesPct]);

  // ── Factor Leyes Sociales: setter con clamp 40%–85% + flash global ─────────
  // Rango: 40% mínimo (solo cargas legales + feriado, sin gratificación completa)
  //        85% máximo (obra pesada con muchos días no productivos)
  // ⚠️ Valores < 60% son sub-valuación — solo usar bajo justificación explícita.
  const onChangeLeyes = (pctEntero: number) => {
    const clamped = Math.min(
      Math.round(LEYES_SOCIALES.max * 100),
      Math.max(
        Math.round(LEYES_SOCIALES.minAcademico * 100),
        isNaN(pctEntero) ? Math.round(LEYES_SOCIALES.default * 100) : pctEntero,
      ),
    );
    setLeyesPct(clamped / 100);
    setFlashGlobal(true);
    setTimeout(() => setFlashGlobal(false), 420);
  };

  // ════════════════════════════════════════════════════════════════════════
  //  RENDER
  // ════════════════════════════════════════════════════════════════════════

  return (
    <div className="pb-40 bg-[var(--bg-base)] text-[var(--text-primary)]">
      {/* ══ TOPBAR ══════════════════════════════════ */}
      <div
        style={{ height: "52px", background: "var(--bg-surface)" }}
        className="sticky top-0 z-20 flex items-center justify-between px-5 gap-4 border-b border-[var(--border-default)]"
      >
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 min-w-0">
          <Link
            href={`/dashboard/proyectos/${proyectoId ?? ""}/presupuesto`}
            className="flex min-h-6 items-center gap-1 text-[10.5px] font-black uppercase tracking-widest text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
          >
            <ChevronLeft size={11} /> Presupuesto
          </Link>
          <span className="text-[var(--text-muted)] text-[10.5px]">/</span>
          <div className="flex items-center gap-1.5 min-w-0">
            <Calculator size={11} className="text-[var(--primary)] shrink-0" />
            <span className="text-[12.5px] font-black truncate text-[var(--text-primary)]">
              APU Detallado
            </span>
            <span className="text-[9.5px] font-bold uppercase tracking-widest px-2 py-0.5 border border-[var(--border-default)] text-[var(--text-muted)] hidden sm:inline">
              NCh 353
            </span>
          </div>
        </div>

        {/* Costo Directo — única cifra en el topbar (el detalle vive en el Resumen) */}
        <div className="hidden md:flex items-baseline gap-2 ml-auto">
          <span className="text-[9.5px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
            Costo Directo
          </span>
          <span
            style={{ fontFamily: MONO }}
            className="text-[12px] font-black text-[var(--primary)]"
          >
            {pesos(totales.costoDirecto)}
          </span>
        </div>

        {/* Acción única del topbar */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <B2BButton
            onClick={() => requirePro(exportarPDF, "pdfExport")}
            tamano="sm"
            variant="outline"
          >
            <FileDown size={11} className="mr-1.5" /> PDF
          </B2BButton>
        </div>
      </div>

      {/* ══ CONTENIDO ══════════════════════════════════════════════════════════ */}
      <div className="px-4 md:px-6 pt-4 space-y-3">
        {/* ════════════════════════════════════════════════════════════════════
            PASO 1 — Parámetros del análisis (Factor LS + clasificación)
        ════════════════════════════════════════════════════════════════════ */}
        <SectionHeader
          step="1"
          title="Parámetros del análisis"
          hint="El Factor LS aplica a toda la mano de obra · la clasificación define el código de cada partida"
        />
        <div
          style={{ background: "var(--bg-surface)" }}
          className="border border-[var(--border-default)] px-4 py-3 space-y-3"
        >
          {/* Factor Leyes Sociales — único punto de edición */}
          <div className="flex items-center gap-3 flex-wrap">
            <div
              style={{ background: "var(--bg-base)" }}
              className="flex items-center gap-1.5 px-2 py-1 border border-[var(--border-default)]"
              title="Leyes Sociales = AFP (10%) + Salud (7%) + Seg.Cesantía (2.4%) + Mutual (1–3.4%) + Gratificación (25%) + Feriado (6.2%) + Aguinaldo (8.3%) + No Productivos (9–19%). Total real: 60%–85%. Fuente: CChC / ONDAC / MINVU 2024."
            >
              <Users size={11} className="text-[var(--primary)]" />
              <span className="text-[9.5px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
                Factor Leyes Sociales
              </span>
              <input
                type="number"
                aria-label="Factor leyes sociales (%)"
                min={Math.round(LEYES_SOCIALES.minAcademico * 100)}
                max={Math.round(LEYES_SOCIALES.max * 100)}
                step={5}
                value={Math.round(leyesPct * 100)}
                onChange={(e) => onChangeLeyes(Number(e.target.value))}
                className="text-[12.5px] font-bold text-center border border-[var(--border-default)] text-[var(--text-primary)] focus:outline-none w-11"
                style={{ fontFamily: MONO, background: "var(--bg-surface)" }}
              />
              <span className="text-[10.5px] font-bold text-[var(--text-muted)]">
                %
              </span>
            </div>
            <span
              className={cn(
                "text-[10.5px] font-semibold",
                leyesPct < LEYES_SOCIALES.minProfesional
                  ? "text-[var(--status-warning-text)]"
                  : "text-[var(--text-muted)]"
              )}
            >
              {leyesPct < LEYES_SOCIALES.minProfesional
                ? "⚠️ Bajo el mínimo profesional (60%) — solo análisis académico"
                : "AFP + Salud + Gratificación + Feriado · CChC 2024 · CT · DL 3.500 · Ley 16.744"}
            </span>
          </div>

          {/* Clasificación */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[9.5px] font-bold uppercase tracking-widest text-[var(--text-muted)] mr-1">
              Capítulo:
            </span>
            <button
              onClick={() => setCapituloFiltro("")}
              style={!capituloFiltro ? undefined : { background: "var(--bg-surface)" }}
              className={cn(
                "px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-wider border transition-colors",
                !capituloFiltro
                  ? "bg-[var(--primary)] text-[var(--text-inverse)] border-[var(--primary)]"
                  : "text-[var(--text-muted)] border-[var(--border-default)] hover:text-[var(--text-primary)]"
              )}
            >
              Todas
            </button>
            {CAPITULOS_NCH1156.map((c) => {
              const active = capituloFiltro === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setCapituloFiltro(c.id)}
                  style={active ? undefined : { background: "var(--bg-surface)" }}
                  className={cn(
                    "px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-wider border transition-colors",
                    active
                      ? "bg-[var(--primary)] text-[var(--text-inverse)] border-[var(--primary)]"
                      : "text-[var(--text-muted)] border-[var(--border-default)] hover:text-[var(--text-primary)]"
                  )}
                >
                  {c.id}. {c.nombre}
                </button>
              );
            })}
            <span className="text-[9.5px] ml-1 text-[var(--text-muted)]">
              El código de cada partida inicia con el número del capítulo (ej:
              1.1, 2.3…) — filtra la lista de abajo por capítulo.
            </span>
          </div>
        </div>

        {/* ════════════════════════════════════════════════════════════════════
            PASO 2 — Partidas APU
        ════════════════════════════════════════════════════════════════════ */}
        <SectionHeader
          step="2"
          title="Partidas APU"
          hint={
            capituloFiltro
              ? `Mostrando ${partidasVisibles.length} de ${totales.n} partidas (Cap. ${capituloFiltro}) · cada una con Materiales / MO+LS / Herramientas`
              : `${totales.n} partida${totales.n !== 1 ? "s" : ""} · cada una con Materiales / MO+LS / Herramientas`
          }
        />
        {partidasVisibles.length === 0 && (
          <div
            style={{ background: "var(--bg-surface)" }}
            className="border border-[var(--border-default)] px-5 py-4 text-center text-[11px] font-semibold text-[var(--text-muted)]"
          >
            Sin partidas en este capítulo. Usa “Agregar Partida APU” para crear
            una o selecciona “Todas” para ver el resto.
          </div>
        )}
        {partidasVisibles.map((p) => (
          <PartidaCard
            key={p.id}
            partida={p}
            leyesPct={leyesPct}
            proyectoId={proyectoId ?? null}
            onUpdate={updatePartida}
            onRemove={() => removePartida(p.id)}
            onOpenRecursoPicker={(partidaId, type) =>
              setRecursoPicker({ open: true, type, partidaId })
            }
          />
        ))}

        {/* ══ BOTONES ACCIÓN ═══════════════════════════════════════════════════ */}
        <div className="flex flex-col @md:flex-row gap-3">
          <B2BButton
            onClick={addPartida}
            tamano="md"
            variant="outline"
            className="flex-1 justify-center"
          >
            <Plus size={14} className="mr-2" /> Agregar Partida APU
          </B2BButton>
          <B2BButton
            onClick={() => setPickerOpen(true)}
            tamano="md"
            variant="outline"
            className="justify-center"
            title="Importar APU pre-calculado del Catálogo Maestro"
          >
            <BookOpen size={14} className="mr-2" /> Desde Catálogo
          </B2BButton>
        </div>

        {/* ══════════════════════════════════════════════════════════════════════
            PASO 3 — RESUMEN APU (única fuente de totales y composición)
        ══════════════════════════════════════════════════════════════════════ */}
        <SectionHeader
          step="3"
          title="Resumen del análisis"
          hint="Composición Mat/MO/Herr y Costo Directo total"
        />
        <ApuResumenHero totales={totales} leyesPct={leyesPct} />
      </div>
      {/* fin px-4 */}

      {/* ══ CATÁLOGO PICKER (INTACTO) ═══════════════════════════════════════════ */}
      {pickerOpen && (
        <CatalogoPicker
          mode="apu"
          onSelectAPU={(apu) => {
            startTransition(() => setPartidas((prev) => [...prev, apu]));
          }}
          onClose={() => setPickerOpen(false)}
        />
      )}

      {recursoPicker.open && recursoPicker.type && (
        <RecursoPicker
          categoria={recursoPicker.type}
          onSelect={handleSelectRecurso}
          onClose={() =>
            setRecursoPicker({ open: false, type: null, partidaId: null })
          }
        />
      )}
    </div>
  );
}
