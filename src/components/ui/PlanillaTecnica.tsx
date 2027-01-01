import { formatFechaConOpciones } from "@/lib/formato";
import React from "react";
import { DS, Especialidad } from "@/lib/design-system";
import {
  ShieldCheck,
  Calendar,
  User,
  FileText,
  Zap,
  Droplets,
  Flame,
  Thermometer,
} from "lucide-react";

interface PlanillaProps {
  titulo: string;
  especialidad: Especialidad;
  normativa: string;
  proyectista?: string;
  fecha?: string;
  proyecto?: string;
  children: React.ReactNode;
}

const SPECIALTY_META: Record<
  Especialidad,
  { label: string; Icon: React.ElementType; color: string; headerBg: string }
> = {
  electrico: {
    label: "Instalación Eléctrica",
    Icon: Zap,
    color: DS.specialty.electrico.header,
    headerBg: "var(--bg-elevated)",
  },
  sanitario: {
    label: "Instalación Sanitaria",
    Icon: Droplets,
    color: DS.specialty.sanitario.header,
    headerBg: "var(--bg-elevated)",
  },
  gas: {
    label: "Instalación de Gas",
    Icon: Flame,
    color: DS.specialty.gas.header,
    headerBg: "var(--bg-elevated)",
  },
  termico: {
    label: "Cálculo Térmico",
    Icon: Thermometer,
    color: DS.specialty.termico.header,
    headerBg: "var(--bg-elevated)",
  },
};

export const PlanillaTecnica: React.FC<PlanillaProps> = ({
  titulo,
  especialidad,
  normativa,
  proyectista = "ObraPro Chile",
  fecha = formatFechaConOpciones(new Date()),
  proyecto,
  children,
}) => {
  const meta = SPECIALTY_META[especialidad];
  const Icon = meta.Icon;

  return (
    <div
      className="planilla-container @container w-full max-w-5xl mx-auto print:max-w-full"
      style={{
        fontFamily: DS.fonts.body,
        borderRadius: DS.radius.lg,
        boxShadow: DS.shadow.lg,
        border: `1px solid ${DS.colors.border}`,
        overflow: "hidden",
        background: "var(--bg-surface)",
      }}
    >
      {/* ── CABECERA PREMIUM ── */}
      <div
        style={{
          background: meta.headerBg,
          borderBottom: "1px solid var(--border-default)",
          padding:
            "clamp(16px, 4cqi, 28px) clamp(16px, 5cqi, 36px) clamp(16px, 3.5cqi, 24px)",
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
          {/* Logo / Ícono especialidad */}
          <div className="flex min-w-0 items-center gap-4">
            <div
              style={{
                flexShrink: 0,
                width: 52,
                height: 52,
                borderRadius: 12,
                background: "var(--bg-surface)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "1px solid var(--border-default)",
              }}
            >
              <Icon size={28} color="var(--primary)" strokeWidth={1.5} aria-hidden />
            </div>
            <div style={{ minWidth: 0 }}>
              <p
                style={{
                  fontSize: "var(--tipo-caption)",
                  fontWeight: 700,
                  letterSpacing: "0.15em",
                  color: "var(--text-muted)",
                  textTransform: "uppercase",
                  marginBottom: 4.0,
                }}
              >
                {meta.label}
              </p>
              {/* h2: la planilla va incrustada en páginas que ya tienen su <h1>. */}
              <h2
                style={{
                  fontSize: "var(--tipo-titulo)",
                  fontWeight: 800,
                  color: "var(--text-primary)",
                  lineHeight: 1.2,
                  letterSpacing: "-0.02em",
                  overflowWrap: "anywhere",
                }}
              >
                {titulo}
              </h2>
            </div>
          </div>

          {/* Metadata */}
          <div style={{ textAlign: "right", minWidth: 0, maxWidth: "100%" }}>
            <div
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-default)",
                borderRadius: 8,
                padding: "8px 16px",
                display: "inline-block",
                maxWidth: "100%",
                overflowWrap: "anywhere",
              }}
            >
              <div
                style={{
                  fontSize: "var(--tipo-caption)",
                  fontWeight: 700,
                  letterSpacing: "0.15em",
                  color: "var(--text-muted)",
                  textTransform: "uppercase",
                  marginBottom: 8,
                }}
              >
                Referencia Normativa
              </div>
              <div style={{ fontSize: "var(--tipo-caption)", fontWeight: 700, color: "var(--text-primary)" }}>
                {normativa}
              </div>
            </div>
          </div>
        </div>

        {/* Franja inferior de metadatos */}
        <div
          style={{
            marginTop: 24,
            paddingTop: 16,
            borderTop: "1px solid var(--border-subtle)",
            display: "flex",
            gap: 24,
            flexWrap: "wrap",
          }}
        >
          {proyecto && (
            <MetaItem
              icon={<FileText size={12} />}
              label="Proyecto"
              value={proyecto}
            />
          )}
          <MetaItem
            icon={<User size={12} />}
            label="Proyectista"
            value={proyectista}
          />
          <MetaItem icon={<Calendar size={12} />} label="Fecha" value={fecha} />
          <MetaItem
            icon={<ShieldCheck size={12} />}
            label="Versión"
            value="Rev A — Borrador"
          />
        </div>
      </div>

      {/* ── BARRA DIVISORIA SPECIALTY ── */}
      <div
        style={{
          height: 3,
          background: "var(--primary)",
        }}
      />

      {/* ── CUERPO ── */}
      <div
        style={{
          background: "var(--bg-surface)",
          padding: "clamp(16px, 5cqi, 32px) clamp(16px, 5cqi, 36px)",
          color: DS.colors.text,
          overflowX: "auto",
        }}
      >
        {children}
      </div>

      {/* ── PIE DE PÁGINA ── */}
      <div
        style={{
          background: DS.colors.surfaceMuted,
          borderTop: `1px solid ${DS.colors.border}`,
          padding: "12px clamp(16px, 5cqi, 36px)",
          display: "flex",
          flexWrap: "wrap",
          gap: "8px 16px",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span
          style={{ fontSize: "var(--tipo-caption)", color: DS.colors.textFaint, fontWeight: 500 }}
        >
          Rev A — Generado por ObraPro Chile · Sistema de Auditoría Normativa
        </span>
        <span
          style={{ fontSize: "var(--tipo-caption)", color: DS.colors.textFaint, fontWeight: 500 }}
        >
          {fecha}
        </span>
      </div>

      {/* ── ESTILOS DE IMPRESIÓN ── */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
          @media print {
            .no-print { display: none !important; }
            .planilla-container {
              box-shadow: none !important;
              border: 1px solid var(--border-default) !important;
              max-width: 100% !important;
              border-radius: 0 !important;
            }
            @page { margin: 15mm 20mm; }
          }
        `,
        }}
      />
    </div>
  );
};

// Helper component
const MetaItem = ({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: 8,
      minWidth: 0,
      flexWrap: "wrap",
    }}
  >
    <span style={{ color: "var(--text-muted)" }}>{icon}</span>
    <span
      style={{
        fontSize: "var(--tipo-caption)",
        fontWeight: 500,
        color: "var(--text-muted)",
        textTransform: "uppercase",
        letterSpacing: "0.08em",
      }}
    >
      {label}:
    </span>
    <span
      style={{
        fontSize: "var(--tipo-caption)",
        fontWeight: 700,
        color: "var(--text-primary)",
        minWidth: 0,
        overflowWrap: "anywhere",
      }}
    >
      {value}
    </span>
  </div>
);

// ── SECCIÓN DENTRO DE PLANILLA ──
interface SeccionProps {
  titulo: string;
  descripcion?: string;
  children: React.ReactNode;
  variant?: "default" | "highlight";
}

export const SeccionPlanilla: React.FC<SeccionProps> = ({
  titulo,
  descripcion,
  children,
}) => (
  <div style={{ marginBottom: 32 }}>
    <div style={{ marginBottom: 16 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          marginBottom: description ? 6 : 0,
        }}
      >
        <div
          style={{
            width: 3,
            height: 18,
            borderRadius: 2,
            background: DS.colors.primary,
          }}
        />
        <h2
          style={{
            fontSize: "var(--tipo-caption)",
            fontWeight: 800,
            color: DS.colors.primary,
            textTransform: "uppercase",
            letterSpacing: "0.08em",
          }}
        >
          {titulo}
        </h2>
      </div>
      {descripcion && (
        <p
          style={{
            fontSize: "var(--tipo-caption)",
            color: DS.colors.textMuted,
            marginLeft: 16,
            lineHeight: 1.6,
          }}
        >
          {descripcion}
        </p>
      )}
    </div>
    {children}
  </div>
);

// Helper to avoid TypeScript issue
const description = true;
