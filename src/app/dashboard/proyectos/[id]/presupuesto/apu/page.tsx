"use client";

/**
 * APU DETALLADO — Análisis de Precios Unitarios
 * NCh 1156 (Estructuración presupuesto) / NCh 353 (mermas) / Leyes Sociales editable
 * Motor: APUEngine.calcularAPUDetallado() — PRESERVADO INTACTO
 * Persistencia: estadoHerramientaService (Firestore verdad · localStorage caché)
 * Leyes sociales: semilla desde configuración económica de dominio versionada
 *
 * UI: High-Density Engineering Terminal — /industrial-brutalist-ui
 * — Topbar sticky Blueprint Glass h:52px
 * — Tabs MAT / MO+LS / HERR por partida (Blueprint #2D6BE4 activo)
 * — Spreadsheet inputs: transparente, borderBottom foco #2D6BE4, JetBrains Mono
 * — Flash-on-change Set<string>: rendimiento/sueldo → costo MO + PU total flash #16A34A
 * — Fila error #FFF8F8 si rendimiento ≤ 0 (división por cero)
 * — Bottom RESUMEN: barras % MAT/MO/HERR + PU Total clamp(24px,3vw,32px) #16A34A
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

  // Partidas visibles según el filtro de capítulo NCh 1156 ("" = Todas).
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
      tipo: `NCh 1156 · Leyes sociales ${(leyesPct * 100).toFixed(0)}%`,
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
    <div
      className="pb-40"
      style={{ background: "#EDF1F6", fontFamily: "'DM Sans', sans-serif" }}
    >
      {/* ══ TOPBAR — sticky Blueprint Glass ══════════════════════════════════ */}
      <div
        className="sticky top-0 z-20 flex items-center justify-between px-5 gap-4"
        style={{
          height: "52px",
          background: "rgba(255,255,255,0.97)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid #E2E8F0",
        }}
      >
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 min-w-0">
          <Link
            href={`/dashboard/proyectos/${proyectoId ?? ""}/presupuesto`}
            className="flex items-center gap-1 text-[10.5px] font-black uppercase tracking-widest opacity-50 hover:opacity-100 transition-opacity"
            style={{ color: "#1E3A5F" }}
          >
            <ChevronLeft size={11} /> Presupuesto
          </Link>
          <span style={{ color: "#94A3B8", fontSize: "10.5px" }}>/</span>
          <div className="flex items-center gap-1.5 min-w-0">
            <Calculator size={11} style={{ color: "#16A34A", flexShrink: 0 }} />
            <span
              className="text-[12.5px] font-black truncate"
              style={{ color: "#1E3A5F" }}
            >
              APU Detallado
            </span>
            <span
              className="text-[9.5px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full hidden sm:inline"
              style={{ background: "rgba(22,163,74,0.10)", color: "#15803D" }}
            >
              NCh 1156 · NCh 353
            </span>
          </div>
        </div>

        {/* Costo Directo — única cifra en el topbar (el detalle vive en el Resumen) */}
        <div className="hidden md:flex items-baseline gap-2 ml-auto">
          <span
            className="text-[9.5px] font-black uppercase tracking-widest"
            style={{ color: "#64748B" }}
          >
            Costo Directo
          </span>
          <span
            style={{
              color: "#16A34A",
              fontFamily: MONO,
              fontSize: "12px",
              fontWeight: 900,
            }}
          >
            {pesos(totales.costoDirecto)}
          </span>
        </div>

        {/* Acción única del topbar — agregar partidas vive junto a la lista */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={() => requirePro(exportarPDF, "pdfExport")}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10.5px] font-black uppercase tracking-widest transition-opacity hover:opacity-80"
            style={{ background: "#2D6BE4", color: "#fff" }}
          >
            <FileDown size={10} /> PDF
          </button>
        </div>
      </div>

      {/* ══ CONTENIDO ══════════════════════════════════════════════════════════ */}
      <div className="px-4 md:px-6 pt-4 space-y-3">
        {/* ════════════════════════════════════════════════════════════════════
            PASO 1 — Parámetros del análisis (Factor LS + clasificación NCh 1156)
        ════════════════════════════════════════════════════════════════════ */}
        <SectionHeader
          step="1"
          title="Parámetros del análisis"
          hint="El Factor LS aplica a toda la mano de obra · la clasificación define el código de cada partida"
        />
        <div
          className="rounded-xl border px-4 py-3 space-y-3"
          style={{ background: "#fff", borderColor: "#E2E8F0" }}
        >
          {/* Factor Leyes Sociales — único punto de edición */}
          <div className="flex items-center gap-3 flex-wrap">
            <div
              className="flex items-center gap-1.5 px-2 py-1 rounded-lg"
              title="Leyes Sociales = AFP (10%) + Salud (7%) + Seg.Cesantía (2.4%) + Mutual (1–3.4%) + Gratificación (25%) + Feriado (6.2%) + Aguinaldo (8.3%) + No Productivos (9–19%). Total real: 60%–85%. Fuente: CChC / ONDAC / MINVU 2024."
              style={{
                background: flashGlobal
                  ? "rgba(22,163,74,0.12)"
                  : "rgba(249,115,22,0.07)",
                border: `1px solid ${flashGlobal ? "rgba(22,163,74,0.35)" : "rgba(249,115,22,0.22)"}`,
                transition: "all 350ms ease",
              }}
            >
              <Users
                size={11}
                style={{ color: flashGlobal ? "#16A34A" : "#F97316" }}
              />
              <span
                className="text-[9.5px] font-black uppercase tracking-widest"
                style={{ color: "#64748B" }}
              >
                Factor Leyes Sociales
              </span>
              <input
                type="number"
                min={Math.round(LEYES_SOCIALES.minAcademico * 100)}
                max={Math.round(LEYES_SOCIALES.max * 100)}
                step={5}
                value={Math.round(leyesPct * 100)}
                onChange={(e) => onChangeLeyes(Number(e.target.value))}
                className="text-[12.5px] font-black text-center rounded focus:outline-none"
                style={{
                  width: "44px",
                  background:
                    leyesPct < LEYES_SOCIALES.minProfesional
                      ? "#FFF7ED"
                      : "#fff",
                  border: `1px solid ${leyesPct < LEYES_SOCIALES.minProfesional ? "#FDBA74" : "#E2E8F0"}`,
                  color: flashGlobal
                    ? "#16A34A"
                    : leyesPct < LEYES_SOCIALES.minProfesional
                      ? "#EA580C"
                      : "#F97316",
                  fontFamily: MONO,
                  transition: "all 350ms ease",
                }}
              />
              <span
                className="text-[10.5px] font-black"
                style={{ color: "#64748B" }}
              >
                %
              </span>
            </div>
            <span
              className="text-[10.5px] font-semibold"
              style={{
                color:
                  leyesPct < LEYES_SOCIALES.minProfesional
                    ? "#EA580C"
                    : "#64748B",
              }}
            >
              {leyesPct < LEYES_SOCIALES.minProfesional
                ? "⚠️ Bajo el mínimo profesional (60%) — solo análisis académico"
                : "AFP + Salud + Gratificación + Feriado · CChC 2024 · CT · DL 3.500 · Ley 16.744"}
            </span>
          </div>

          {/* Clasificación NCh 1156 */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className="text-[9.5px] font-black uppercase tracking-widest mr-1"
              style={{ color: "#64748B" }}
            >
              Capítulo NCh 1156:
            </span>
            <button
              onClick={() => setCapituloFiltro("")}
              className="px-2.5 py-1 rounded-lg text-[9.5px] font-black uppercase tracking-wider border transition-all hover:scale-105"
              style={{
                background: !capituloFiltro ? "rgba(45,107,228,0.10)" : "#F8FAFC",
                border: `1px solid ${!capituloFiltro ? "rgba(45,107,228,0.30)" : "#E2E8F0"}`,
                color: !capituloFiltro ? "#2D6BE4" : "#64748B",
              }}
            >
              Todas
            </button>
            {CAPITULOS_NCH1156.map((c) => {
              const active = capituloFiltro === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setCapituloFiltro(c.id)}
                  className="px-2.5 py-1 rounded-lg text-[9.5px] font-black uppercase tracking-wider border transition-all hover:scale-105"
                  style={{
                    background: active ? "rgba(45,107,228,0.10)" : "#F8FAFC",
                    border: `1px solid ${active ? "rgba(45,107,228,0.30)" : "#E2E8F0"}`,
                    color: active ? "#2D6BE4" : "#64748B",
                  }}
                >
                  {c.id}. {c.nombre}
                </button>
              );
            })}
            <span className="text-[9.5px] ml-1" style={{ color: "#94A3B8" }}>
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
            className="rounded-xl border px-5 py-4 text-center text-[11px] font-semibold"
            style={{
              borderColor: "#E2E8F0",
              color: "#64748B",
              background: "#F8FAFC",
            }}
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
          <button
            onClick={addPartida}
            className="flex-1 flex items-center justify-center gap-2 px-5 py-4 rounded-2xl transition-all hover:scale-[1.01] text-[12.5px] font-black uppercase tracking-wider"
            style={{
              background: "rgba(22,163,74,0.06)",
              border: "1.5px dashed rgba(22,163,74,0.35)",
              color: "#16A34A",
            }}
          >
            <Plus size={14} /> Agregar Partida APU
          </button>
          <button
            onClick={() => setPickerOpen(true)}
            className="flex items-center justify-center gap-2 px-5 py-4 rounded-2xl transition-all hover:scale-[1.01] text-[12.5px] font-black uppercase tracking-wider"
            style={{
              background: "rgba(45,107,228,0.06)",
              border: "1.5px dashed rgba(45,107,228,0.30)",
              color: "#2D6BE4",
            }}
            title="Importar APU pre-calculado del Catálogo Maestro"
          >
            <BookOpen size={14} /> Desde Catálogo
          </button>
        </div>

        {/* ══════════════════════════════════════════════════════════════════════
            PASO 3 — RESUMEN APU (única fuente de totales y composición)
        ══════════════════════════════════════════════════════════════════════ */}
        <SectionHeader
          step="3"
          title="Resumen del análisis"
          hint="Composición Mat/MO/Herr y Costo Directo total"
        />
        <div
          className="rounded-xl overflow-hidden border"
          style={{ borderColor: "#1E3A5F" }}
        >
          {/* Barra título */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 px-4 @xl:px-5 py-3"
            style={{ background: "#0F172A" }}
          >
            <div className="flex items-center gap-2">
              <TrendingUp size={13} style={{ color: "#16A34A" }} />
              <span
                className="text-[11.5px] font-black uppercase tracking-widest"
                style={{ color: "#A8B5C8" }}
              >
                Resumen APU · NCh 1156 / NCh 353
              </span>
            </div>
            <span
              className="text-[10.5px] font-bold"
              style={{ color: "#94A3B8" }}
            >
              {totales.n} partida{totales.n !== 1 ? "s" : ""} · LS{" "}
              {(leyesPct * 100).toFixed(0)}%
            </span>
          </div>

          {/* Tabla oscura */}
          <div className="overflow-x-auto">
            <table className="w-full" style={{ background: "#1A2540" }}>
              <tbody>
                {[
                  {
                    label: "Materiales",
                    val: pesos(totales.totalMat),
                    sub: `${totales.pctMat.toFixed(1)}% del costo directo`,
                    color: "#0EA5E9",
                  },
                  {
                    label: "Mano de Obra + LS",
                    val: pesos(totales.totalMO),
                    sub: `${totales.pctMO.toFixed(1)}% · LS ${(leyesPct * 100).toFixed(0)}% incluido`,
                    color: "#F97316",
                  },
                  {
                    label: "Herramientas",
                    val: pesos(totales.totalHerr),
                    sub: `${totales.pctHerr.toFixed(1)}% del costo directo`,
                    color: "#A855F7",
                  },
                ].map(({ label, val, sub, color }) => (
                  <tr key={label} style={{ borderBottom: "1px solid #1E2D4A" }}>
                    <td
                      style={{
                        padding: "6px 20px",
                        fontSize: "11.5px",
                        color: "#A8B5C8",
                      }}
                    >
                      {label}
                    </td>
                    <td
                      style={{
                        padding: "6px 20px",
                        textAlign: "right",
                        fontFamily: MONO,
                        fontSize: "12.5px",
                        fontWeight: 700,
                        whiteSpace: "nowrap",
                        color,
                      }}
                    >
                      {val}
                    </td>
                    <td
                      style={{
                        padding: "6px 16px",
                        fontSize: "10.5px",
                        color: "#94A3B8",
                      }}
                    >
                      {sub}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Bottom-line hero */}
          <div
            className="flex flex-col @3xl:flex-row items-start @3xl:items-center justify-between gap-4 px-4 @xl:px-6 py-5"
            style={{
              background: "linear-gradient(135deg, #1E3A5F 0%, #0F172A 100%)",
            }}
          >
            {/* Izquierda: descripción */}
            <div>
              <p
                className="text-[10.5px] font-black uppercase tracking-widest mb-0.5"
                style={{ color: "#94A3B8" }}
              >
                ANÁLISIS DE PRECIOS UNITARIOS
              </p>
              <p
                className="text-[10.5px] font-semibold"
                style={{ color: "#94A3B8" }}
              >
                NCh 1156 — Leyes Sociales {(leyesPct * 100).toFixed(0)}% (CT ·
                DL 3.500 · Ley 16.744)
              </p>
            </div>

            {/* Centro: barras % visuales */}
            <div className="flex flex-col gap-2 w-full max-w-52 @3xl:w-52">
              {[
                { label: "MAT", pct: totales.pctMat, color: "#0EA5E9" },
                { label: "MO+LS", pct: totales.pctMO, color: "#F97316" },
                { label: "HERR", pct: totales.pctHerr, color: "#A855F7" },
              ].map(({ label, pct, color }) => (
                <div key={label} className="flex items-center gap-2">
                  <span
                    style={{
                      fontFamily: MONO,
                      fontSize: "9.5px",
                      fontWeight: 900,
                      color: "#94A3B8",
                      width: "36px",
                      flexShrink: 0,
                    }}
                  >
                    {label}
                  </span>
                  <div
                    className="flex-1 h-1.5 rounded-full overflow-hidden"
                    style={{ background: "#1E2D4A" }}
                  >
                    <div
                      style={{
                        width: `${pct}%`,
                        background: color,
                        height: "100%",
                        transition: "width 500ms",
                      }}
                    />
                  </div>
                  <span
                    style={{
                      fontFamily: MONO,
                      fontSize: "9.5px",
                      fontWeight: 900,
                      color,
                      width: "28px",
                      flexShrink: 0,
                      textAlign: "right",
                    }}
                  >
                    {pct.toFixed(0)}%
                  </span>
                </div>
              ))}
            </div>

            {/* Derecha: Costo Directo Total — HERO METRIC */}
            <div className="text-left @3xl:text-right min-w-0">
              <p
                className="text-[10.5px] font-black uppercase tracking-widest mb-0.5"
                style={{ color: "#94A3B8" }}
              >
                COSTO DIRECTO TOTAL
              </p>
              <p
                style={{
                  fontFamily: MONO,
                  fontSize: "clamp(20px, 2.5vw, 28px)",
                  fontWeight: 900,
                  letterSpacing: "-0.01em",
                  color: "#16A34A",
                  textShadow: "0 0 20px rgba(22,163,74,0.30)",
                }}
              >
                {pesos(totales.costoDirecto)}
              </p>
              <p
                className="text-[10.5px] mt-1"
                style={{ color: "#94A3B8", fontFamily: MONO }}
              >
                {totales.n} partida{totales.n !== 1 ? "s" : ""} · Mat+MO+Herr
              </p>
            </div>
          </div>
        </div>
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
