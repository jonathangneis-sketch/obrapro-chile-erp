"use client";
import { formatFechaConOpciones } from "@/lib/formato";

/**
 * MemoriaTermica — DDD v2
 * Cálculo de referencia NCh 853; DS N°15/2024 pendiente de cotejo
 * Store: useThermalStore (Zustand)
 */

import React, { useCallback, useId, useMemo } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import {
  Thermometer,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  AlertTriangle,
  FileDown,
  RotateCcw,
  Layers,
  FlipHorizontal2,
  Sun,
  Building2,
  Maximize2,
} from "lucide-react";
import { useThermalStore } from "@/hooks/useThermalStore";
import { useThermalPersistence } from "@/hooks/useThermalPersistence";
import { B2BPanel } from "@/components/b2b";
import type {
  ZonaTermicaLetra,
  TipoElemento,
  TipoSolucion,
  OrientacionFachada,
  ElementoTermico,
  CapaHomogenea,
  SeccionHeterogenea,
} from "@/lib/domain/thermal/types";
import { zonasTermicas } from "@/lib/data/thermalData";
import { conductividadMateriales } from "@/lib/data/thermalData";
import { ThermalMemoGenerator } from "@/lib/services/pdf/generators/ThermalMemoGenerator";
import VerificacionCondensacion from "./VerificacionCondensacion";

// ── Helpers ───────────────────────────────────────────────────────────────────

const TIPO_LABELS: Record<TipoElemento, string> = {
  MURO: "Muro",
  TECHO: "Techo",
  PISO: "Piso Ventilado",
  VENTANA: "Ventana",
};
const TIPO_ICONS: Record<
  TipoElemento,
  React.ComponentType<{ size?: number; className?: string }>
> = {
  MURO: Building2,
  TECHO: Layers,
  PISO: Maximize2,
  VENTANA: Sun,
};
const ORIENTACION_LABELS: Record<OrientacionFachada, string> = {
  NORTE: "Norte",
  SUR: "Sur",
  ORIENTE_PONIENTE: "Oriente/Poniente",
  GLOBAL: "Global",
};

// ── Componente raíz ───────────────────────────────────────────────────────────

export default function MemoriaTermica({ projectId }: { projectId?: string }) {
  const router = useRouter();
  const {
    comuna,
    zonaTermica,
    zonaSinCatalogo,
    isPDA,
    elementos,
    resultado,
    setComuna,
    setZonaManual,
    setIsPDA,
    addElemento,
    removeElemento,
    updateElemento,
    addCapa,
    removeCapa,
    updateCapa,
    moveCapa,
    addSeccion,
    removeSeccion,
    updateSeccion,
    calcular,
    reset,
  } = useThermalStore();

  // Persistencia por proyecto (Firestore via estadoHerramientaService).
  // Sin esto el calculador pierde todo al recargar la pagina.
  const { cargando, guardando } = useThermalPersistence(projectId);

  const comunasList = useMemo(
    () => [...new Set(zonasTermicas.map((z) => z.comuna))].sort(),
    [],
  );

  const ZONAS_LETRAS = ["A", "B", "C", "D", "E", "F", "G", "H", "I"] as const;

  const exportPDF = useCallback(async () => {
    if (!resultado) {
      toast.warning("Ejecuta el cálculo primero.");
      return;
    }
    const gen = new ThermalMemoGenerator();
    const doc = gen.generate({
      projectName: projectId ? `Proyecto ${projectId}` : "Estudio Térmico",
      clientName: "Mandante",
      profesional: "Profesional ObraPro",
      location: { address: comuna },
      date: formatFechaConOpciones(new Date()),
      resultado,
      projectId,
    });
    await doc.save(`memoria-termica-${zonaTermica}.pdf`);
  }, [resultado, zonaTermica, comuna, projectId]);

  if (cargando)
    return (
      <div
        style={{
          background: "var(--bg-base)",
          color: "var(--text-secondary)",
          minHeight: "50dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "var(--tipo-caption)",
        }}
      >
        Cargando memoria térmica del proyecto…
      </div>
    );

  return (
    <div
      style={{
        background: "var(--bg-base)",
        color: "var(--text-primary)",
        padding: "24px",
      }}
    >
      {/* ── Header ── */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 16,
          marginBottom: 24,
        }}
      >
        <Thermometer
          size={22}
          style={{ color: "var(--primary)", flexShrink: 0 }}
        />
        <div style={{ minWidth: 0 }}>
          <h1 style={{ fontSize: "var(--tipo-titulo)", fontWeight: 700, margin: 0 }}>
            Memoria Térmica
          </h1>
          <p
            style={{ fontSize: "var(--tipo-caption)", color: "var(--text-secondary)", margin: 0 }}
          >
            NCh 853 · Referencia local · validar DS N°15/2024
          </p>
        </div>
        <div
          style={{
            marginLeft: "auto",
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
          }}
        >
          {projectId && (
            <span
              style={{
                alignSelf: "center",
                fontSize: "var(--tipo-caption)",
                color: "var(--text-secondary)",
              }}
            >
              {guardando ? "Guardando…" : "Guardado"}
            </span>
          )}
          <button
            onClick={calcular}
            style={{
              background: "var(--primary)",
              color: "#fff",
              border: "none",
              borderRadius: 6,
              padding: "8px 16px",
              fontSize: "var(--tipo-caption)",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Calcular
          </button>
          <button
            onClick={exportPDF}
            style={{
              background: "var(--bg-elevated)",
              color: "var(--text-primary)",
              border: "1px solid var(--border-default)",
              borderRadius: 6,
              padding: "8px 16px",
              fontSize: "var(--tipo-caption)",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <FileDown size={13} /> PDF
          </button>
          <button
            onClick={reset}
            title="Reiniciar"
            style={{
              background: "var(--bg-elevated)",
              color: "var(--text-muted)",
              border: "1px solid var(--border-default)",
              borderRadius: 6,
              padding: "8px 8px",
              cursor: "pointer",
              minWidth: 36,
              minHeight: 36,
            }}
          >
            <RotateCcw size={13} />
          </button>
          {projectId && (
            <button
              onClick={() =>
                router.push(`/dashboard/proyectos/${projectId}/presupuesto/apu`)
              }
              title="Ir al APU del proyecto para costear los materiales de la envolvente"
              style={{
                background: "var(--bg-elevated)",
                color: "var(--primary)",
                border: "1px solid var(--primary)",
                borderRadius: 6,
                padding: "8px 16px",
                fontSize: "var(--tipo-caption)",
                cursor: "pointer",
                fontWeight: 700,
              }}
            >
              → APU
            </button>
          )}
        </div>
      </div>

      <B2BPanel relleno="normal" className="mb-6 flex items-start gap-4" style={{ borderColor: "var(--status-warning)" }}>
        <AlertTriangle
          size={18}
          style={{
            color: "var(--status-warning)",
            flexShrink: 0,
            marginTop: 2.0,
          }}
        />
        <div>
          <h4
            style={{
              fontSize: "var(--tipo-caption)",
              fontWeight: 700,
              color: "var(--status-warning)",
              margin: "0 0 4.0px",
            }}
          >
            Comparación de referencia — verificar OGUC 4.1.10
          </h4>
          <p
            style={{
              fontSize: "var(--tipo-caption)",
              color: "var(--text-secondary)",
              margin: 0,
              lineHeight: 1.5,
            }}
          >
            Los límites locales y la zonificación por comuna no están cotejados
            con la tabla oficial vigente del DS N°15/2024. Las cifras son
            comparativas y no acreditan cumplimiento. La tabla oficial
            consultada presenta sus límites como imagen; confirmar antes de
            emitir o presentar una memoria.
          </p>
        </div>
      </B2BPanel>

      {/* ── Configuración zona ── */}
      <ConfigZona
        comunasList={comunasList}
        comuna={comuna}
        zonaTermica={zonaTermica}
        zonaSinCatalogo={zonaSinCatalogo}
        isPDA={isPDA}
        ZONAS_LETRAS={ZONAS_LETRAS}
        setComuna={setComuna}
        setZonaManual={setZonaManual}
        setIsPDA={setIsPDA}
      />

      {/* ── Panel de resultados (cuando calculado) ── */}
      <AnimatePresence>
        {resultado && (
          <motion.div
            key="result"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            style={{
              border: "1px solid var(--status-warning)",
              borderRadius: 8,
              padding: "16px 16px",
              marginBottom: 16,
              background:
                "color-mix(in srgb, var(--status-warning) 7%, var(--bg-surface))",
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <AlertTriangle
              size={18}
              style={{ color: "var(--status-warning)", flexShrink: 0 }}
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: "var(--tipo-caption)", fontWeight: 700 }}>
                VERIFICAR — COMPARACIÓN NO NORMATIVA
                <span
                  style={{
                    marginLeft: 8,
                    fontSize: "var(--tipo-caption)",
                    fontWeight: 400,
                    color: "var(--text-secondary)",
                  }}
                >
                  Zona {resultado.zonaTermica}
                  {resultado.isPDA ? " (PDA)" : ""} —{" "}
                  {resultado.elementosResultados.length} elemento(s)
                  comparado(s); sin dictamen de cumplimiento
                </span>
              </div>
              {resultado.warnings.map((w, i) => (
                <div
                  key={i}
                  style={{
                    fontSize: "var(--tipo-caption)",
                    color: "var(--status-warning)",
                    marginTop: 2.0,
                  }}
                >
                  • {w}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Lista de elementos ── */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 16,
          marginBottom: 16,
        }}
      >
        {elementos.map((el) => {
          const elResult = resultado?.elementosResultados.find(
            (r) => r.elemento.id === el.id,
          );
          return (
            <ElementoCard
              key={el.id}
              el={el}
              resultado={elResult}
              onUpdate={(patch) => updateElemento(el.id, patch)}
              onRemove={() => removeElemento(el.id)}
              onAddCapa={() => addCapa(el.id)}
              onRemoveCapa={(capaId) => removeCapa(el.id, capaId)}
              onUpdateCapa={(capaId, patch) => updateCapa(el.id, capaId, patch)}
              onMoveCapa={(capaId, dir) => moveCapa(el.id, capaId, dir)}
              onAddSeccion={() => addSeccion(el.id)}
              onRemoveSeccion={(sid) => removeSeccion(el.id, sid)}
              onUpdateSeccion={(sid, patch) => updateSeccion(el.id, sid, patch)}
            />
          );
        })}
      </div>

      {/* ── Agregar elemento ── */}
      <AgregarElemento onAdd={addElemento} />

      {/* ── Tabla vidriado ── */}
      {resultado && resultado.vidriazoPorFachada.length > 0 && (
        <TablaVidriazo vidriazos={resultado.vidriazoPorFachada} />
      )}
    </div>
  );
}

// ── Sub-componente: Configuración de zona ─────────────────────────────────────

function ConfigZona({
  comunasList,
  comuna,
  zonaTermica,
  zonaSinCatalogo,
  isPDA,
  ZONAS_LETRAS,
  setComuna,
  setZonaManual,
  setIsPDA,
}: {
  comunasList: string[];
  comuna: string;
  zonaTermica: string;
  zonaSinCatalogo: boolean;
  isPDA: boolean;
  ZONAS_LETRAS: readonly string[];
  setComuna: (c: string) => void;
  setZonaManual: (z: ZonaTermicaLetra) => void;
  setIsPDA: (v: boolean) => void;
}) {
  return (
    <div
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-default)",
        borderRadius: 8,
        padding: "16px 16px",
        marginBottom: 16,
        display: "flex",
        gap: 24,
        flexWrap: "wrap",
        alignItems: "flex-end",
      }}
    >
      <div>
        <label
          style={{
            fontSize: "var(--tipo-caption)",
            color: "var(--text-muted)",
            display: "block",
            marginBottom: 4.0,
          }}
          htmlFor="termico-comuna"
        >
          COMUNA
        </label>
        <select
          id="termico-comuna"
          value={comuna}
          onChange={(e) => setComuna(e.target.value)}
          style={{
            background: "var(--bg-elevated)",
            color: "var(--text-primary)",
            border: "1px solid var(--border-default)",
            borderRadius: 5,
            padding: "8px 8px",
            fontSize: "var(--tipo-caption)",
            minWidth: 180,
          }}
        >
          {comunasList.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
          <option value="">— Otra —</option>
        </select>
      </div>
      <div>
        <label
          style={{
            fontSize: "var(--tipo-caption)",
            color: "var(--text-muted)",
            display: "block",
            marginBottom: 4.0,
          }}
          htmlFor="termico-zona"
        >
          ZONA TÉRMICA (REFERENCIA LOCAL A–I)
        </label>
        <select
          id="termico-zona"
          value={zonaTermica}
          onChange={(e) => setZonaManual(e.target.value as never)}
          style={{
            background: "var(--bg-elevated)",
            color: "var(--text-primary)",
            border: "1px solid var(--border-default)",
            borderRadius: 5,
            padding: "8px 8px",
            fontSize: "var(--tipo-caption)",
            width: 80,
          }}
        >
          {ZONAS_LETRAS.map((z) => (
            <option key={z} value={z}>
              Zona {z}
            </option>
          ))}
        </select>
        {zonaSinCatalogo && (
          <p
            role="status"
            style={{
              fontSize: "var(--tipo-caption)",
              color: "var(--status-warning)",
              marginTop: 4.0,
              maxWidth: 260,
            }}
          >
            Comuna fuera del catálogo: elige la zona según NCh1079:2019
            (verificar).
          </p>
        )}
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          paddingBottom: 2.0,
        }}
      >
        <input
          type="checkbox"
          id="pda-check"
          checked={isPDA}
          onChange={(e) => setIsPDA(e.target.checked)}
          style={{ width: 24, height: 24, flexShrink: 0 }}
        />
        <label
          htmlFor="pda-check"
          style={{
            fontSize: "var(--tipo-caption)",
            color: "var(--text-primary)",
            cursor: "pointer",
          }}
        >
          Aplica PDA
          <span
            style={{ fontSize: "var(--tipo-caption)", color: "var(--text-muted)", marginLeft: 4.0 }}
          >
            (Plan Descontam. Atmosférica)
          </span>
        </label>
      </div>
    </div>
  );
}

// ── Sub-componente: Card de elemento constructivo ─────────────────────────────

interface ElementoCardProps {
  el: ElementoTermico;
  resultado?: {
    rtM2KW: number;
    uCalculadoWm2K: number;
    uExigidoWm2K: number;
    eficienciaPct: number;
    cumple: boolean;
    warnings: string[];
  };
  onUpdate: (patch: Partial<Omit<ElementoTermico, "id">>) => void;
  onRemove: () => void;
  onAddCapa: () => void;
  onRemoveCapa: (capaId: string) => void;
  onUpdateCapa: (capaId: string, patch: Partial<CapaHomogenea>) => void;
  onMoveCapa: (capaId: string, dir: "UP" | "DOWN") => void;
  onAddSeccion: () => void;
  onRemoveSeccion: (sid: string) => void;
  onUpdateSeccion: (sid: string, patch: Partial<SeccionHeterogenea>) => void;
}

function ElementoCard({
  el,
  resultado,
  onUpdate,
  onRemove,
  onAddCapa,
  onRemoveCapa,
  onUpdateCapa,
  onMoveCapa,
  onAddSeccion,
  onRemoveSeccion,
  onUpdateSeccion,
}: ElementoCardProps) {
  const idBase = useId();
  const Icon = TIPO_ICONS[el.tipo];
  const borderColor = resultado
    ? "var(--status-warning)"
    : "var(--border-default)";

  return (
    <div
      style={{
        background: "var(--bg-surface)",
        border: `1px solid ${borderColor}`,
        borderRadius: 8,
        overflow: "hidden",
      }}
    >
      {/* Header del elemento */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 8,
          padding: "8px 16px",
          background: "var(--bg-elevated)",
          borderBottom: "1px solid var(--border-subtle)",
        }}
      >
        <span
          style={{ color: "var(--primary)", flexShrink: 0, display: "flex" }}
        >
          <Icon size={15} />
        </span>
        <input aria-label="Nombre del elemento..."
          value={el.nombre}
          onChange={(e) => onUpdate({ nombre: e.target.value })}
          style={{
            flex: "1 1 160px",
            minWidth: 0,
            background: "transparent",
            border: "none",
            outline: "none",
            fontSize: "var(--tipo-caption)",
            minHeight: 24,
            fontWeight: 600,
            color: "var(--text-primary)",
          }}
          placeholder="Nombre del elemento..."
        />

        {/* Métricas inline cuando hay resultado */}
        {resultado && resultado.uCalculadoWm2K > 0 && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 16,
              alignItems: "center",
            }}
          >
            <span style={{ fontSize: "var(--tipo-caption)", color: "var(--text-secondary)" }}>
              U ={" "}
              <strong style={{ fontFamily: "monospace" }}>
                {resultado.uCalculadoWm2K.toFixed(3)}
              </strong>
              <span style={{ color: "var(--text-muted)" }}>
                {" "}
                / {resultado.uExigidoWm2K.toFixed(3)} W/m²K (límite de
                referencia)
              </span>
            </span>
            <span
              style={{
                fontSize: "var(--tipo-caption)",
                fontWeight: 700,
                padding: "2.0px 8px",
                borderRadius: 4,
                background:
                  "color-mix(in srgb, var(--status-warning) 12%, transparent)",
                color: "var(--status-warning)",
              }}
            >
              {resultado.eficienciaPct.toFixed(0)}%{" · REFERENCIA"}
            </span>
          </div>
        )}

        {/* Controles */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <select
            aria-label="Tipo de elemento"
            value={el.tipo}
            onChange={(e) => onUpdate({ tipo: e.target.value as TipoElemento })}
            style={{
              background: "var(--bg-surface)",
              color: "var(--text-secondary)",
              border: "1px solid var(--border-subtle)",
              borderRadius: 4,
              padding: "3.0px 8px",
              fontSize: "var(--tipo-caption)",
              minHeight: 24,
            }}
          >
            {(Object.keys(TIPO_LABELS) as TipoElemento[]).map((t) => (
              <option key={t} value={t}>
                {TIPO_LABELS[t]}
              </option>
            ))}
          </select>
          {(el.tipo === "MURO" || el.tipo === "VENTANA") && (
            <select
              aria-label="Orientación de la fachada"
              value={el.orientacion ?? "NORTE"}
              onChange={(e) =>
                onUpdate({ orientacion: e.target.value as OrientacionFachada })
              }
              style={{
                background: "var(--bg-surface)",
                color: "var(--text-secondary)",
                border: "1px solid var(--border-subtle)",
                borderRadius: 4,
                padding: "3.0px 8px",
                fontSize: "var(--tipo-caption)",
              minHeight: 24,
              }}
            >
              {(Object.keys(ORIENTACION_LABELS) as OrientacionFachada[]).map(
                (o) => (
                  <option key={o} value={o}>
                    {ORIENTACION_LABELS[o]}
                  </option>
                ),
              )}
            </select>
          )}
          <select
            aria-label="Tipo de solución constructiva"
            value={el.solucion}
            onChange={(e) =>
              onUpdate({ solucion: e.target.value as TipoSolucion })
            }
            style={{
              background: "var(--bg-surface)",
              color: "var(--text-secondary)",
              border: "1px solid var(--border-subtle)",
              borderRadius: 4,
              padding: "3.0px 8px",
              fontSize: "var(--tipo-caption)",
              minHeight: 24,
            }}
          >
            <option value="HOMOGENEA">Homogéneo</option>
            <option value="HETEROGENEA">Heterogéneo</option>
          </select>
          <button
            onClick={onRemove}
            aria-label="Eliminar elemento"
            style={{
              background: "rgba(220,38,38,0.08)",
              color: "var(--status-error)",
              border: "none",
              borderRadius: 4,
              padding: "3.0px 8px",
              cursor: "pointer",
              minWidth: 32,
              minHeight: 28,
            }}
          >
            <Trash2 size={12} aria-hidden />
          </button>
        </div>
      </div>

      {/* Cuerpo: superficie + capas/secciones */}
      <div style={{ padding: "16px 16px" }}>
        {/* Superficie */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 16,
            marginBottom: 8,
            alignItems: "center",
          }}
        >
          <div>
            <label
              style={{
                fontSize: "var(--tipo-caption)",
                color: "var(--text-muted)",
                display: "block",
                marginBottom: 2.0,
              }}
              htmlFor={`${idBase}-superficie`}
            >
              SUPERFICIE (m²)
            </label>
            <input
              id={`${idBase}-superficie`}
              type="number"
              min={0}
              step={0.5}
              value={el.superficieM2}
              onChange={(e) =>
                onUpdate({ superficieM2: parseFloat(e.target.value) || 0 })
              }
              style={{
                width: 80,
                background: "var(--bg-elevated)",
                color: "var(--text-primary)",
                border: "1px solid var(--border-subtle)",
                borderRadius: 4,
                padding: "4.0px 8px",
                fontSize: "var(--tipo-caption)",
                fontFamily: "monospace",
              }}
            />
          </div>

          {/* U ventana directa */}
          {el.tipo === "VENTANA" && (
            <div>
              <label
                style={{
                  fontSize: "var(--tipo-caption)",
                  color: "var(--text-muted)",
                  display: "block",
                  marginBottom: 2.0,
                }}
                htmlFor={`${idBase}-u-ventana`}
              >
                U VENTANA (W/m²K)
              </label>
              <input
                id={`${idBase}-u-ventana`}
                type="number"
                min={0}
                step={0.1}
                value={el.uVentanaDirectaWm2K ?? ""}
                onChange={(e) =>
                  onUpdate({
                    uVentanaDirectaWm2K:
                      parseFloat(e.target.value) || undefined,
                  })
                }
                style={{
                  width: 90,
                  background: "var(--bg-elevated)",
                  color: "var(--text-primary)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: 4,
                  padding: "4.0px 8px",
                  fontSize: "var(--tipo-caption)",
                  fontFamily: "monospace",
                }}
                placeholder="2.70"
              />
              <span
                style={{
                  fontSize: "var(--tipo-caption)",
                  color: "var(--text-muted)",
                  marginLeft: 4.0,
                }}
              >
                ej: VS=5.8 / DVH=2.7 / DVH Low-E=1.9
              </span>
            </div>
          )}
        </div>

        {/* Capas homogéneas */}
        {el.solucion === "HOMOGENEA" && el.tipo !== "VENTANA" && (
          <>
            <CapasTable
              capas={el.capas ?? []}
              onAdd={onAddCapa}
              onRemove={onRemoveCapa}
              onUpdate={onUpdateCapa}
              onMove={onMoveCapa}
            />
            {/*
              Verificación de condensación intersticial (07-ago-2026).
              Exigencia incorporada por la actualización de la Reglamentación
              Térmica (art. 4.1.10 OGUC), vigente desde el 28-nov-2025. El
              motor `engines/condensation.ts` ya existía pero no lo usaba
              ningún componente. Se calcula sobre las mismas capas que el
              proyectista acaba de definir, sin pedirle que las reingrese.
            */}
            <VerificacionCondensacion capas={el.capas ?? []} tipo={el.tipo} />
          </>
        )}

        {/* Secciones heterogéneas */}
        {el.solucion === "HETEROGENEA" && el.tipo !== "VENTANA" && (
          <SeccionesTable
            secciones={el.secciones ?? []}
            onAdd={onAddSeccion}
            onRemove={onRemoveSeccion}
            onUpdate={onUpdateSeccion}
          />
        )}

        {/* Warnings */}
        {resultado && resultado.warnings.length > 0 && (
          <div style={{ marginTop: 8 }}>
            {resultado.warnings.map((w, i) => (
              <div
                key={i}
                style={{
                  fontSize: "var(--tipo-caption)",
                  color: "var(--status-error)",
                  display: "flex",
                  gap: 8,
                  marginBottom: 2.0,
                }}
              >
                <AlertTriangle
                  size={10}
                  style={{ flexShrink: 0, marginTop: 1.0 }}
                />
                {w}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Sub-componente: Tabla de capas (homogéneo) ────────────────────────────────

function CapasTable({
  capas,
  onAdd,
  onRemove,
  onUpdate,
  onMove,
}: {
  capas: CapaHomogenea[];
  onAdd: () => void;
  onRemove: (id: string) => void;
  onUpdate: (id: string, patch: Partial<CapaHomogenea>) => void;
  onMove: (id: string, dir: "UP" | "DOWN") => void;
}) {
  const mats = useMemo(() => conductividadMateriales, []);

  return (
    <div>
      <div
        style={{
          fontSize: "var(--tipo-caption)",
          color: "var(--text-muted)",
          marginBottom: 8,
          textTransform: "uppercase",
          letterSpacing: "0.05em",
        }}
      >
        Capas en serie (exterior → interior)
      </div>
      <div className="overflow-x-auto">
        <table
          style={{
            width: "100%",
            minWidth: 560,
            borderCollapse: "collapse",
            fontSize: "var(--tipo-caption)",
          }}
        >
          <thead>
            <tr style={{ background: "var(--bg-elevated)" }}>
              <th
                style={{
                  padding: "4.0px 8px",
                  textAlign: "left",
                  fontSize: "var(--tipo-caption)",
                  color: "var(--text-muted)",
                  fontWeight: 600,
                }}
              >
                #
              </th>
              <th
                style={{
                  padding: "4.0px 8px",
                  textAlign: "left",
                  fontSize: "var(--tipo-caption)",
                  color: "var(--text-muted)",
                  fontWeight: 600,
                  width: "40%",
                }}
              >
                MATERIAL
              </th>
              <th
                style={{
                  padding: "4.0px 8px",
                  textAlign: "right",
                  fontSize: "var(--tipo-caption)",
                  color: "var(--text-muted)",
                  fontWeight: 600,
                }}
              >
                e (m)
              </th>
              <th
                style={{
                  padding: "4.0px 8px",
                  textAlign: "right",
                  fontSize: "var(--tipo-caption)",
                  color: "var(--text-muted)",
                  fontWeight: 600,
                }}
              >
                λ (W/mK)
              </th>
              <th
                style={{
                  padding: "4.0px 8px",
                  textAlign: "right",
                  fontSize: "var(--tipo-caption)",
                  color: "var(--text-muted)",
                  fontWeight: 600,
                }}
              >
                R (m²K/W)
              </th>
              <th style={{ padding: "4.0px 8px", width: 60 }} />
            </tr>
          </thead>
          <tbody>
            {capas.map((c, i) => {
              const R =
                c.lambdaWmK > 0 && c.espesormM > 0
                  ? c.espesormM / c.lambdaWmK
                  : 0;
              return (
                <tr
                  key={c.id}
                  style={{ borderBottom: "1px solid var(--border-subtle)" }}
                >
                  <td
                    style={{
                      padding: "4.0px 8px",
                      color: "var(--text-muted)",
                      fontFamily: "monospace",
                    }}
                  >
                    {i + 1}
                  </td>
                  <td style={{ padding: "4.0px 8px" }}>
                    <div style={{ display: "flex", gap: 8 }}>
                      <input aria-label="Material..."
                        value={c.nombre}
                        onChange={(e) =>
                          onUpdate(c.id, { nombre: e.target.value })
                        }
                        style={{
                          flex: 1,
                          background: "transparent",
                          border: "none",
                          outline: "none",
                          fontSize: "var(--tipo-caption)",
                          minHeight: 24,
                          color: "var(--text-primary)",
                        }}
                        placeholder="Material..."
                      />
                      <select
                        aria-label="Material del catálogo"
                        onChange={(e) => {
                          const mat = mats.find(
                            (m) => m.nombre === e.target.value,
                          );
                          if (mat)
                            onUpdate(c.id, {
                              nombre: mat.nombre,
                              lambdaWmK: mat.lambdaWmK,
                            });
                        }}
                        value=""
                        style={{
                          background: "var(--bg-elevated)",
                          color: "var(--text-muted)",
                          border: "1px solid var(--border-subtle)",
                          borderRadius: 3,
                          padding: "2.0px 4.0px",
                          fontSize: "var(--tipo-caption)",
                          minHeight: 24,
                        }}
                      >
                        <option value="" disabled>
                          Catálogo
                        </option>
                        {mats.map((m) => (
                          <option key={m.nombre} value={m.nombre}>
                            {m.nombre} (λ={m.lambdaWmK})
                          </option>
                        ))}
                      </select>
                    </div>
                  </td>
                  <td style={{ padding: "4.0px 8px" }}>
                    <input
                      type="number"
                      min={0}
                      step={0.001}
                      aria-label="Espesor e (m)"
                      value={c.espesormM}
                      onChange={(e) =>
                        onUpdate(c.id, {
                          espesormM: parseFloat(e.target.value) || 0,
                        })
                      }
                      style={{
                        width: 64,
                        background: "var(--bg-elevated)",
                        color: "var(--text-primary)",
                        border: "1px solid var(--border-subtle)",
                        borderRadius: 3,
                        padding: "3.0px 8px",
                        fontSize: "var(--tipo-caption)",
                        minHeight: 24,
                        fontFamily: "monospace",
                        textAlign: "right",
                      }}
                    />
                  </td>
                  <td style={{ padding: "4.0px 8px" }}>
                    <input
                      type="number"
                      min={0}
                      step={0.001}
                      aria-label="Conductividad λ (W/mK)"
                      value={c.lambdaWmK}
                      onChange={(e) =>
                        onUpdate(c.id, {
                          lambdaWmK: parseFloat(e.target.value) || 0,
                        })
                      }
                      style={{
                        width: 68,
                        background: "var(--bg-elevated)",
                        color: "var(--text-primary)",
                        border: "1px solid var(--border-subtle)",
                        borderRadius: 3,
                        padding: "3.0px 8px",
                        fontSize: "var(--tipo-caption)",
                        minHeight: 24,
                        fontFamily: "monospace",
                        textAlign: "right",
                      }}
                    />
                  </td>
                  <td
                    style={{
                      padding: "4.0px 8px",
                      textAlign: "right",
                      fontFamily: "monospace",
                      fontSize: "var(--tipo-caption)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    {R > 0 ? R.toFixed(3) : "—"}
                  </td>
                  <td style={{ padding: "4.0px 8px" }}>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        onClick={() => onMove(c.id, "UP")}
                        style={btnSmall}
                        aria-label="Subir capa"
                        title="Subir capa"
                      >
                        <ChevronUp size={10} aria-hidden />
                      </button>
                      <button
                        onClick={() => onMove(c.id, "DOWN")}
                        style={btnSmall}
                        aria-label="Bajar capa"
                        title="Bajar capa"
                      >
                        <ChevronDown size={10} aria-hidden />
                      </button>
                      <button
                        onClick={() => onRemove(c.id)}
                        style={{ ...btnSmall, color: "var(--status-error)" }}
                        aria-label="Eliminar capa"
                        title="Eliminar capa"
                      >
                        <Trash2 size={10} aria-hidden />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <button onClick={onAdd} style={addRowBtn}>
        <Plus size={11} /> Agregar capa
      </button>
    </div>
  );
}

// ── Sub-componente: Tabla de secciones (heterogéneo) ─────────────────────────

function SeccionesTable({
  secciones,
  onAdd,
  onRemove,
  onUpdate,
}: {
  secciones: SeccionHeterogenea[];
  onAdd: () => void;
  onRemove: (id: string) => void;
  onUpdate: (id: string, patch: Partial<SeccionHeterogenea>) => void;
}) {
  const mats = useMemo(() => conductividadMateriales, []);
  const sumaFracciones = secciones.reduce((s, c) => s + c.fraccion, 0);

  return (
    <div>
      <div
        style={{
          fontSize: "var(--tipo-caption)",
          color: "var(--text-muted)",
          marginBottom: 8,
          textTransform: "uppercase",
          letterSpacing: "0.05em",
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <FlipHorizontal2 size={11} /> Secciones en paralelo
        <span
          style={{
            color: Math.abs(sumaFracciones - 1) < 0.01 ? "var(--status-success)" : "var(--status-error)",
            fontWeight: 700,
          }}
        >
          Σ fracciones = {(sumaFracciones * 100).toFixed(0)}%
          {Math.abs(sumaFracciones - 1) > 0.01 && " (debe ser 100%)"}
        </span>
      </div>
      <div className="overflow-x-auto">
        <table
          style={{
            width: "100%",
            minWidth: 560,
            borderCollapse: "collapse",
            fontSize: "var(--tipo-caption)",
          }}
        >
          <thead>
            <tr style={{ background: "var(--bg-elevated)" }}>
              <th
                style={{
                  padding: "4.0px 8px",
                  textAlign: "left",
                  fontSize: "var(--tipo-caption)",
                  color: "var(--text-muted)",
                  fontWeight: 600,
                  width: "35%",
                }}
              >
                SECCIÓN
              </th>
              <th
                style={{
                  padding: "4.0px 8px",
                  textAlign: "right",
                  fontSize: "var(--tipo-caption)",
                  color: "var(--text-muted)",
                  fontWeight: 600,
                }}
              >
                Fracción (%)
              </th>
              <th
                style={{
                  padding: "4.0px 8px",
                  textAlign: "right",
                  fontSize: "var(--tipo-caption)",
                  color: "var(--text-muted)",
                  fontWeight: 600,
                }}
              >
                e (m)
              </th>
              <th
                style={{
                  padding: "4.0px 8px",
                  textAlign: "right",
                  fontSize: "var(--tipo-caption)",
                  color: "var(--text-muted)",
                  fontWeight: 600,
                }}
              >
                λ (W/mK)
              </th>
              <th
                style={{
                  padding: "4.0px 8px",
                  textAlign: "right",
                  fontSize: "var(--tipo-caption)",
                  color: "var(--text-muted)",
                  fontWeight: 600,
                }}
              >
                U_sec
              </th>
              <th style={{ padding: "4.0px 8px", width: 32 }} />
            </tr>
          </thead>
          <tbody>
            {secciones.map((s) => {
              const uSec =
                s.lambdaWmK > 0 && s.espesormM > 0
                  ? 1 / (0.13 + s.espesormM / s.lambdaWmK + 0.04)
                  : 0;
              return (
                <tr
                  key={s.id}
                  style={{ borderBottom: "1px solid var(--border-subtle)" }}
                >
                  <td style={{ padding: "4.0px 8px" }}>
                    <div style={{ display: "flex", gap: 8 }}>
                      <input
                        aria-label="Nombre de la sección"
                        value={s.nombre}
                        onChange={(e) =>
                          onUpdate(s.id, { nombre: e.target.value })
                        }
                        style={{
                          flex: 1,
                          background: "transparent",
                          border: "none",
                          outline: "none",
                          fontSize: "var(--tipo-caption)",
                          minHeight: 24,
                          color: "var(--text-primary)",
                        }}
                      />
                      <select
                        aria-label="Material del catálogo"
                        onChange={(e) => {
                          const mat = mats.find(
                            (m) => m.nombre === e.target.value,
                          );
                          if (mat)
                            onUpdate(s.id, {
                              nombre: mat.nombre,
                              lambdaWmK: mat.lambdaWmK,
                            });
                        }}
                        value=""
                        style={{
                          background: "var(--bg-elevated)",
                          color: "var(--text-muted)",
                          border: "1px solid var(--border-subtle)",
                          borderRadius: 3,
                          padding: "2.0px 4.0px",
                          fontSize: "var(--tipo-caption)",
                          minHeight: 24,
                        }}
                      >
                        <option value="" disabled>
                          Catálogo
                        </option>
                        {mats.map((m) => (
                          <option key={m.nombre} value={m.nombre}>
                            {m.nombre}
                          </option>
                        ))}
                      </select>
                    </div>
                  </td>
                  <td style={{ padding: "4.0px 8px" }}>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      aria-label="Fracción (%)"
                      value={Math.round(s.fraccion * 100)}
                      onChange={(e) =>
                        onUpdate(s.id, {
                          fraccion: (parseFloat(e.target.value) || 0) / 100,
                        })
                      }
                      style={{
                        width: 56,
                        background: "var(--bg-elevated)",
                        color: "var(--text-primary)",
                        border: "1px solid var(--border-subtle)",
                        borderRadius: 3,
                        padding: "3.0px 8px",
                        fontSize: "var(--tipo-caption)",
                        minHeight: 24,
                        fontFamily: "monospace",
                        textAlign: "right",
                      }}
                    />
                  </td>
                  <td style={{ padding: "4.0px 8px" }}>
                    <input
                      type="number"
                      min={0}
                      step={0.001}
                      aria-label="Espesor e (m)"
                      value={s.espesormM}
                      onChange={(e) =>
                        onUpdate(s.id, {
                          espesormM: parseFloat(e.target.value) || 0,
                        })
                      }
                      style={{
                        width: 64,
                        background: "var(--bg-elevated)",
                        color: "var(--text-primary)",
                        border: "1px solid var(--border-subtle)",
                        borderRadius: 3,
                        padding: "3.0px 8px",
                        fontSize: "var(--tipo-caption)",
                        minHeight: 24,
                        fontFamily: "monospace",
                        textAlign: "right",
                      }}
                    />
                  </td>
                  <td style={{ padding: "4.0px 8px" }}>
                    <input
                      type="number"
                      min={0}
                      step={0.001}
                      aria-label="Conductividad λ (W/mK)"
                      value={s.lambdaWmK}
                      onChange={(e) =>
                        onUpdate(s.id, {
                          lambdaWmK: parseFloat(e.target.value) || 0,
                        })
                      }
                      style={{
                        width: 68,
                        background: "var(--bg-elevated)",
                        color: "var(--text-primary)",
                        border: "1px solid var(--border-subtle)",
                        borderRadius: 3,
                        padding: "3.0px 8px",
                        fontSize: "var(--tipo-caption)",
                        minHeight: 24,
                        fontFamily: "monospace",
                        textAlign: "right",
                      }}
                    />
                  </td>
                  <td
                    style={{
                      padding: "4.0px 8px",
                      textAlign: "right",
                      fontFamily: "monospace",
                      fontSize: "var(--tipo-caption)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    {uSec > 0 ? uSec.toFixed(3) : "—"}
                  </td>
                  <td style={{ padding: "4.0px 8px" }}>
                    <button
                      onClick={() => onRemove(s.id)}
                      style={{ ...btnSmall, color: "var(--status-error)" }}
                      aria-label="Eliminar sección"
                      title="Eliminar sección"
                    >
                      <Trash2 size={10} aria-hidden />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <button onClick={onAdd} style={addRowBtn}>
        <Plus size={11} /> Agregar sección
      </button>
    </div>
  );
}

// ── Sub-componente: Agregar elemento ─────────────────────────────────────────

function AgregarElemento({
  onAdd,
}: {
  onAdd: (tipo: TipoElemento, solucion: TipoSolucion) => void;
}) {
  return (
    <div
      style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 24 }}
    >
      {(Object.keys(TIPO_LABELS) as TipoElemento[]).map((tipo) => {
        const Icon = TIPO_ICONS[tipo];
        return (
          <button
            key={tipo}
            onClick={() => onAdd(tipo, "HOMOGENEA")}
            style={{
              background: "var(--bg-elevated)",
              color: "var(--text-secondary)",
              border: "1px dashed var(--border-default)",
              borderRadius: 6,
              padding: "8px 16px",
              fontSize: "var(--tipo-caption)",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 8,
              transition: "border-color 0.15s",
            }}
          >
            <Plus size={12} /> <Icon size={12} /> {TIPO_LABELS[tipo]}
          </button>
        );
      })}
    </div>
  );
}

// ── Sub-componente: Tabla vidriado ────────────────────────────────────────────

function TablaVidriazo({
  vidriazos,
}: {
  vidriazos: Array<{
    orientacion: OrientacionFachada;
    superficieMuroM2: number;
    superficieVentanasM2: number;
    porcentajeReal: number;
    porcentajeMaximoPct: number;
    uVentanaPromedio: number;
    uVentanaMaximaZona: number;
    cumplePorcentaje: boolean;
    cumpleU: boolean;
    cumple: boolean;
    warnings: string[];
  }>;
}) {
  return (
    <div
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-default)",
        borderRadius: 8,
        padding: "16px 16px",
        marginTop: 8,
      }}
    >
      <div
        style={{
          fontSize: "var(--tipo-caption)",
          fontWeight: 600,
          marginBottom: 8,
          display: "flex",
          alignItems: "center",
          gap: 8,
        }}
      >
        <Sun size={14} style={{ color: "var(--accent)" }} />
        Superficie vidriada — referencias locales por orientación
      </div>
      <div className="overflow-x-auto">
        <table
          style={{
            width: "100%",
            minWidth: 560,
            borderCollapse: "collapse",
            fontSize: "var(--tipo-caption)",
          }}
        >
          <thead>
            <tr style={{ background: "var(--bg-elevated)" }}>
              {[
                "Fachada",
                "A_muro (m²)",
                "A_vent (m²)",
                "% Real",
                "% ref.",
                "Estado",
                "U_prom",
                "U ref.",
                "Estado",
                "Estado normativo",
              ].map((h) => (
                <th
                  key={h}
                  style={{
                    padding: "8px 8px",
                    fontSize: "var(--tipo-caption)",
                    color: "var(--text-muted)",
                    fontWeight: 600,
                    textAlign: "right",
                    whiteSpace: "nowrap",
                  }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {vidriazos.map((v) => (
              <tr
                key={v.orientacion}
                style={{ borderBottom: "1px solid var(--border-subtle)" }}
              >
                <td style={{ padding: "8px 8px", fontSize: "var(--tipo-caption)" }}>
                  {ORIENTACION_LABELS[v.orientacion]}
                </td>
                <td
                  style={{
                    padding: "8px 8px",
                    textAlign: "right",
                    fontFamily: "monospace",
                  }}
                >
                  {v.superficieMuroM2.toFixed(1)}
                </td>
                <td
                  style={{
                    padding: "8px 8px",
                    textAlign: "right",
                    fontFamily: "monospace",
                  }}
                >
                  {v.superficieVentanasM2.toFixed(1)}
                </td>
                <td
                  style={{
                    padding: "8px 8px",
                    textAlign: "right",
                    fontFamily: "monospace",
                  }}
                >
                  {v.porcentajeReal.toFixed(1)}%
                </td>
                <td
                  style={{
                    padding: "8px 8px",
                    textAlign: "right",
                    fontFamily: "monospace",
                  }}
                >
                  {v.porcentajeMaximoPct}%
                </td>
                <td
                  style={{
                    padding: "8px 8px",
                    textAlign: "right",
                    fontWeight: 700,
                    color: "var(--status-warning)",
                  }}
                >
                  VERIFICAR
                </td>
                <td
                  style={{
                    padding: "8px 8px",
                    textAlign: "right",
                    fontFamily: "monospace",
                  }}
                >
                  {v.superficieVentanasM2 > 0
                    ? v.uVentanaPromedio.toFixed(2)
                    : "—"}
                </td>
                <td
                  style={{
                    padding: "8px 8px",
                    textAlign: "right",
                    fontFamily: "monospace",
                  }}
                >
                  {v.uVentanaMaximaZona.toFixed(2)}
                </td>
                <td
                  style={{
                    padding: "8px 8px",
                    textAlign: "right",
                    fontWeight: 700,
                    color: "var(--status-warning)",
                  }}
                >
                  VERIFICAR
                </td>
                <td
                  style={{
                    padding: "8px 8px",
                    textAlign: "right",
                    fontWeight: 700,
                    color: "var(--status-warning)",
                    fontSize: "var(--tipo-caption)",
                  }}
                >
                  VERIFICAR
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Estilos compartidos ────────────────────────────────────────────────────────

const btnSmall: React.CSSProperties = {
  background: "var(--bg-elevated)",
  color: "var(--text-muted)",
  border: "1px solid var(--border-subtle)",
  borderRadius: 3,
  // Mínimo táctil 24 × 24 px (auditoría responsive en móvil y tablet).
  minWidth: 24,
  minHeight: 24,
  padding: "2.0px 8px",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

const addRowBtn: React.CSSProperties = {
  marginTop: 8,
  background: "transparent",
  color: "var(--primary)",
  border: "1px dashed var(--border-default)",
  borderRadius: 4,
  padding: "4.0px 8px",
  fontSize: "var(--tipo-caption)",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  gap: 8,
};
