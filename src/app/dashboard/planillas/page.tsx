"use client";

import React, { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import {
  collection,
  query,
  where,
  getDocs,
  getCountFromServer,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import Link from "next/link";
import {
  HardHat,
  FileSpreadsheet,
  SlidersHorizontal,
  Cpu,
  ArrowRight,
  FolderOpen,
  Plus,
  ChevronRight,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Proyecto {
  id: string;
  nombre: string;
  presupuestoTotal?: number;
  estado?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatCLP(monto: number): string {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    minimumFractionDigits: 0,
    notation: monto >= 1_000_000 ? "compact" : "standard",
    maximumFractionDigits: monto >= 1_000_000 ? 1 : 0,
  }).format(monto);
}

// ─── Card Global ──────────────────────────────────────────────────────────────

function CardGlobal({
  icono,
  iconoColor,
  iconoBg,
  titulo,
  descripcion,
  badge,
  badgeColor,
  badgeBg,
  href,
  btnLabel,
  extra,
  delay,
}: {
  icono: React.ReactNode;
  iconoColor: string;
  iconoBg: string;
  titulo: string;
  descripcion: string;
  badge: string;
  badgeColor: string;
  badgeBg: string;
  href: string;
  btnLabel: string;
  extra?: React.ReactNode;
  delay: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.22 }}
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-default)",
        borderRadius: 12,
        padding: "22px 24px",
        display: "flex",
        flexDirection: "column",
        gap: 16,
        height: "100%",
        boxSizing: "border-box",
      }}
    >
      {/* Top row */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
        <div style={{ background: iconoBg, borderRadius: 9, padding: 10 }}>
          <span style={{ color: iconoColor }}>{icono}</span>
        </div>
        <span style={{
          fontSize: 9,
          fontWeight: 800,
          padding: "3px 8px",
          borderRadius: 4,
          background: badgeBg,
          color: badgeColor,
          letterSpacing: "0.07em",
          textTransform: "uppercase",
          fontFamily: "var(--font-mono)",
        }}>
          {badge}
        </span>
      </div>

      {/* Content */}
      <div style={{ flex: 1 }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, color: "var(--text-primary)", margin: "0 0 8px" }}>
          {titulo}
        </h3>
        <p style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.6, margin: 0 }}>
          {descripcion}
        </p>
      </div>

      {/* Extra content (parámetros, contadores) */}
      {extra && <div>{extra}</div>}

      {/* CTA */}
      <Link
        href={href}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          padding: "8px 16px",
          borderRadius: 7,
          background: "var(--primary)",
          color: "#fff",
          fontSize: 12,
          fontWeight: 600,
          textDecoration: "none",
          width: "fit-content",
        }}
      >
        {btnLabel}
        <ChevronRight size={13} />
      </Link>
    </motion.div>
  );
}

// ─── Diagrama de flujo ────────────────────────────────────────────────────────

function DiagramaFlujo() {
  const nodos = [
    { label: "Precios de Mercado", href: "/dashboard/herramientas", color: "var(--text-muted)", border: "var(--border-default)" },
    { label: "APU Catálogo", href: "/dashboard/apus", color: "var(--accent)", border: "rgba(255,107,43,0.4)" },
    { label: "Presupuesto Maestro", href: "/dashboard/finanzas/presupuestos", color: "var(--primary)", border: "rgba(45,107,228,0.4)" },
    { label: "Curva de Avance", href: "/dashboard/proyectos", color: "var(--status-success)", border: "rgba(22,163,74,0.4)" },
  ];

  const nodosSub = [
    { label: "Cubicaciones", href: "/dashboard/proyectos", color: "var(--text-secondary)", border: "var(--border-default)" },
    { label: "Itemizado", href: "/dashboard/proyectos", color: "var(--text-secondary)", border: "var(--border-default)" },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.55, duration: 0.22 }}
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-default)",
        borderRadius: 12,
        padding: "22px 24px",
      }}
    >
      <h2 style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.07em", margin: "0 0 20px" }}>
        Conexión entre Planillas
      </h2>

      {/* Fila principal */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        {nodos.map((n, i) => (
          <React.Fragment key={n.label}>
            <Link
              href={n.href}
              style={{
                padding: "8px 14px",
                borderRadius: 7,
                border: `1px solid ${n.border}`,
                background: "var(--bg-elevated)",
                color: n.color,
                fontSize: 12,
                fontWeight: 600,
                textDecoration: "none",
                whiteSpace: "nowrap",
              }}
            >
              {n.label}
            </Link>
            {i < nodos.length - 1 && (
              <ArrowRight size={14} style={{ color: "var(--text-muted)", flexShrink: 0 }} />
            )}
          </React.Fragment>
        ))}
      </div>

      {/* Fila secundaria — derivada del APU */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, paddingLeft: 48, flexWrap: "wrap" }}>
        <div style={{ width: 1, height: 24, background: "var(--border-default)", marginLeft: -8, alignSelf: "flex-start" }} />
        <ArrowRight size={12} style={{ color: "var(--text-muted)", flexShrink: 0, transform: "rotate(90deg)", marginLeft: -16 }} />
        {nodosSub.map((n, i) => (
          <React.Fragment key={n.label}>
            <Link
              href={n.href}
              style={{
                padding: "6px 12px",
                borderRadius: 6,
                border: `1px solid ${n.border}`,
                background: "var(--bg-elevated)",
                color: n.color,
                fontSize: 11,
                fontWeight: 500,
                textDecoration: "none",
                whiteSpace: "nowrap",
              }}
            >
              {n.label}
            </Link>
            {i < nodosSub.length - 1 && (
              <span style={{ color: "var(--text-muted)", fontSize: 12 }}>·</span>
            )}
          </React.Fragment>
        ))}
        <span style={{ fontSize: 11, color: "var(--text-muted)", marginLeft: 4 }}>(via APU y Presupuesto)</span>
      </div>
    </motion.div>
  );
}

// ─── Main Module ──────────────────────────────────────────────────────────────

function PlanillasModule() {
  const { user, sesion } = useAuth();
  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [apuCount, setApuCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");

  const cargarDatos = useCallback(async () => {
    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }
    try {
      // Cargar proyectos
      const qProyectos = query(
        collection(db, "proyectos"),
        where("organizationId", "==", sesion.organizationId)
      );
      const snapProyectos = await getDocs(qProyectos);
      const listaProyectos: Proyecto[] = snapProyectos.docs.map((d) => ({
        id: d.id,
        nombre: (d.data().nombre as string) ?? "Proyecto sin nombre",
        presupuestoTotal: d.data().presupuestoTotal as number | undefined,
        estado: d.data().estado as string | undefined,
      }));
      setProyectos(listaProyectos);

      // Contar APUs
      try {
        const qApus = query(
          collection(db, "apus"),
          where("organizationId", "==", sesion.organizationId)
        );
        const countSnap = await getCountFromServer(qApus);
        setApuCount(countSnap.data().count);
      } catch {
        setApuCount(null);
      }
    } catch {
      // Silencioso — permisos Firestore
    } finally {
      setLoading(false);
    }
  }, [sesion?.organizationId, isGuest]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  // ── Render

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        <h1 style={{ fontSize: 24, fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>
          Planillas de Cálculo
        </h1>
        <p style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 4 }}>
          Centro de análisis económico: APU, Presupuesto, Cubicaciones e Itemizado
        </p>
      </motion.div>

      {/* ── Sección 1: Planillas Globales */}
      <section>
        <motion.h2
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.05 }}
          style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.07em", margin: "0 0 16px" }}
        >
          Planillas Globales
        </motion.h2>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 16 }}>

          {/* Card 1: APU */}
          <CardGlobal
            delay={0.08}
            icono={<HardHat size={20} />}
            iconoColor="#D97706"
            iconoBg="rgba(217,119,6,0.10)"
            titulo="APU — Análisis de Precios Unitarios"
            descripcion="Catálogo de análisis de precios unitarios con motores de cálculo NCh 1156. Recursos: materiales, mano de obra, equipos y leyes sociales."
            badge="NORMATIVA NCh 1156"
            badgeColor="#D97706"
            badgeBg="rgba(217,119,6,0.10)"
            href="/dashboard/apus"
            btnLabel="Abrir APU"
            extra={
              apuCount !== null ? (
                <p style={{ fontSize: 11, color: "var(--text-muted)", margin: 0 }}>
                  <span style={{ fontFamily: "var(--font-mono)", fontWeight: 700, color: "var(--text-secondary)", fontSize: 16 }}>
                    {apuCount}
                  </span>{" "}
                  APUs en tu organización
                </p>
              ) : undefined
            }
          />

          {/* Card 2: Presupuesto Maestro */}
          <CardGlobal
            delay={0.12}
            icono={<FileSpreadsheet size={20} />}
            iconoColor="var(--primary)"
            iconoBg="var(--primary-muted, rgba(45,107,228,0.08))"
            titulo="Presupuesto Maestro"
            descripcion="Presupuesto por partidas con cierre financiero automático: CD → GG → Imprevistos → Utilidad → IVA según NCh 1156."
            badge="NCh 1156 COMPLETO"
            badgeColor="var(--primary)"
            badgeBg="var(--primary-muted, rgba(45,107,228,0.08))"
            href="/dashboard/finanzas/presupuestos"
            btnLabel="Ver Presupuestos"
          />

          {/* Card 3: Configuración Económica */}
          <CardGlobal
            delay={0.16}
            icono={<SlidersHorizontal size={20} />}
            iconoColor="#7C3AED"
            iconoBg="rgba(124,58,237,0.09)"
            titulo="Parámetros Económicos"
            descripcion="Leyes sociales, Gastos Generales, Imprevistos, Utilidad, IVA. Configuración versionada e inmutable."
            badge="AUDITADO"
            badgeColor="#7C3AED"
            badgeBg="rgba(124,58,237,0.09)"
            href="/dashboard/configuracion/catalogos"
            btnLabel="Configurar"
            extra={
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {[
                  { label: "Leyes Sociales", valor: "65%" },
                  { label: "Gastos Generales", valor: "12%" },
                  { label: "Imprevistos", valor: "3%" },
                  { label: "Utilidad", valor: "8%" },
                ].map((p) => (
                  <div key={p.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{p.label}</span>
                    <span style={{ fontSize: 11, fontWeight: 700, color: "var(--text-secondary)", fontFamily: "var(--font-mono)" }}>
                      {p.valor}
                    </span>
                  </div>
                ))}
              </div>
            }
          />

          {/* Card 4: IA Copiloto */}
          <CardGlobal
            delay={0.20}
            icono={<Cpu size={20} />}
            iconoColor="var(--accent)"
            iconoBg="rgba(255,107,43,0.09)"
            titulo="IA ObraPro — Análisis Económico"
            descripcion="Auditar presupuestos, detectar sobreprecios, generar cubicaciones desde descripción de plano y revisar memorias de cálculo."
            badge="BETA"
            badgeColor="var(--accent)"
            badgeBg="rgba(255,107,43,0.09)"
            href="/dashboard/ia"
            btnLabel="Abrir Copiloto"
          />

        </div>
      </section>

      {/* ── Sección 2: Planillas por Proyecto */}
      <section>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.28 }}
        >
          <h2 style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.07em", margin: "0 0 6px" }}>
            Planillas por Proyecto
          </h2>
          <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: "0 0 16px" }}>
            Selecciona un proyecto para abrir sus planillas específicas
          </p>
        </motion.div>

        {loading ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {[...Array(3)].map((_, i) => (
              <div key={i} style={{ height: 64, background: "var(--bg-surface)", borderRadius: 8, opacity: 0.5, animation: "pulse 1.5s infinite" }} />
            ))}
          </div>
        ) : proyectos.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.32 }}
            style={{
              background: "var(--bg-surface)",
              border: "1px dashed var(--border-default)",
              borderRadius: 12,
              padding: "48px 24px",
              textAlign: "center",
            }}
          >
            <FolderOpen size={32} style={{ color: "var(--text-muted)", margin: "0 auto 12px" }} />
            <p style={{ fontSize: 14, fontWeight: 600, color: "var(--text-secondary)", margin: "0 0 6px" }}>
              Sin proyectos activos
            </p>
            <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "0 0 20px" }}>
              Crea tu primer proyecto para acceder a sus planillas.
            </p>
            <Link
              href="/dashboard/proyectos/nuevo"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "9px 18px",
                borderRadius: 7,
                background: "var(--primary)",
                color: "#fff",
                fontSize: 13,
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              <Plus size={14} />
              Crear Proyecto
            </Link>
          </motion.div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {proyectos.map((p, i) => (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + i * 0.05, duration: 0.2 }}
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                  borderRadius: 10,
                  padding: "14px 20px",
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                  flexWrap: "wrap",
                }}
              >
                {/* Info */}
                <div style={{ flex: 1, minWidth: 180 }}>
                  <p style={{ fontSize: 14, fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>
                    {p.nombre}
                  </p>
                  {p.presupuestoTotal ? (
                    <p style={{ fontSize: 11, color: "var(--text-muted)", margin: "2px 0 0", fontFamily: "var(--font-mono)" }}>
                      Presupuesto: {formatCLP(p.presupuestoTotal)}
                    </p>
                  ) : (
                    <p style={{ fontSize: 11, color: "var(--text-muted)", margin: "2px 0 0" }}>Sin presupuesto asignado</p>
                  )}
                </div>

                {/* Botones de herramientas */}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {[
                    { label: "APU", path: "apu", color: "#D97706", bg: "rgba(217,119,6,0.08)" },
                    { label: "Presupuesto", path: "presupuesto", color: "var(--primary)", bg: "var(--primary-muted, rgba(45,107,228,0.08))" },
                    { label: "Cubicaciones", path: "cubicaciones", color: "var(--status-success)", bg: "rgba(22,163,74,0.08)" },
                    { label: "Itemizado", path: "itemizado", color: "#7C3AED", bg: "rgba(124,58,237,0.08)" },
                  ].map((h) => (
                    <Link
                      key={h.path}
                      href={`/dashboard/proyectos/${p.id}/herramientas/${h.path}`}
                      style={{
                        padding: "5px 12px",
                        borderRadius: 6,
                        border: `1px solid ${h.color}`,
                        background: h.bg,
                        color: h.color,
                        fontSize: 11,
                        fontWeight: 600,
                        textDecoration: "none",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {h.label}
                    </Link>
                  ))}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      {/* ── Sección 3: Diagrama de Flujo */}
      <DiagramaFlujo />
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function Page() {
  return (
    <div style={{ padding: "24px 32px", maxWidth: 1200, margin: "0 auto" }}>
      <PlanillasModule />
    </div>
  );
}
