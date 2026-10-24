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
  { label: string; Icon: React.ElementType; color: string; gradient: string }
> = {
  electrico: {
    label: "Instalación Eléctrica",
    Icon: Zap,
    color: DS.specialty.electrico.header,
    gradient: "linear-gradient(135deg, #1e3a8a 0%, #1e40af 60%, #2563eb 100%)",
  },
  sanitario: {
    label: "Instalación Sanitaria",
    Icon: Droplets,
    color: DS.specialty.sanitario.header,
    gradient: "linear-gradient(135deg, #064e3b 0%, #065f46 60%, #047857 100%)",
  },
  gas: {
    label: "Instalación de Gas",
    Icon: Flame,
    color: DS.specialty.gas.header,
    gradient: "linear-gradient(135deg, #7c2d12 0%, #9a3412 60%, #c2410c 100%)",
  },
  termico: {
    label: "Cálculo Térmico",
    Icon: Thermometer,
    color: DS.specialty.termico.header,
    gradient: "linear-gradient(135deg, #4a044e 0%, #6b21a8 60%, #7c3aed 100%)",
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
  const spec = DS.specialty[especialidad];

  return (
    <div
      className="planilla-container @container w-full max-w-5xl mx-auto print:max-w-full"
      style={{
        fontFamily: DS.fonts.body,
        borderRadius: DS.radius.lg,
        boxShadow: DS.shadow.lg,
        border: `1px solid ${DS.colors.border}`,
        overflow: "hidden",
        background: "#ffffff",
      }}
    >
      {/* ── CABECERA PREMIUM ── */}
      <div
        style={{
          background: meta.gradient,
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
                background: "rgba(255,255,255,0.15)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "1px solid rgba(255,255,255,0.25)",
              }}
            >
              <Icon size={28} color="white" strokeWidth={1.5} aria-hidden />
            </div>
            <div style={{ minWidth: 0 }}>
              <p
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "0.15em",
                  color: "rgba(255,255,255,0.65)",
                  textTransform: "uppercase",
                  marginBottom: 4,
                }}
              >
                {meta.label}
              </p>
              {/* h2: la planilla va incrustada en páginas que ya tienen su <h1>. */}
              <h2
                style={{
                  fontSize: 22,
                  fontWeight: 800,
                  color: "#ffffff",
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
                background: "rgba(255,255,255,0.12)",
                border: "1px solid rgba(255,255,255,0.2)",
                borderRadius: 8,
                padding: "10px 16px",
                display: "inline-block",
                maxWidth: "100%",
                overflowWrap: "anywhere",
              }}
            >
              <div
                style={{
                  fontSize: 9.5,
                  fontWeight: 700,
                  letterSpacing: "0.15em",
                  color: "rgba(255,255,255,0.6)",
                  textTransform: "uppercase",
                  marginBottom: 6,
                }}
              >
                Referencia Normativa
              </div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#ffffff" }}>
                {normativa}
              </div>
            </div>
          </div>
        </div>

        {/* Franja inferior de metadatos */}
        <div
          style={{
            marginTop: 20,
            paddingTop: 16,
            borderTop: "1px solid rgba(255,255,255,0.15)",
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
          background: `linear-gradient(90deg, ${spec.icon} 0%, ${spec.text} 100%)`,
        }}
      />

      {/* ── CUERPO ── */}
      <div
        style={{
          background: "#ffffff",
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
          gap: "4px 16px",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span
          style={{ fontSize: 10, color: DS.colors.textFaint, fontWeight: 500 }}
        >
          Rev A — Generado por ObraPro Chile · Sistema de Auditoría Normativa
        </span>
        <span
          style={{ fontSize: 10, color: DS.colors.textFaint, fontWeight: 500 }}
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
              border: 1px solid #e5e9f0 !important;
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
      gap: 6,
      minWidth: 0,
      flexWrap: "wrap",
    }}
  >
    <span style={{ color: "rgba(255,255,255,0.5)" }}>{icon}</span>
    <span
      style={{
        fontSize: 10,
        fontWeight: 500,
        color: "rgba(255,255,255,0.55)",
        textTransform: "uppercase",
        letterSpacing: "0.08em",
      }}
    >
      {label}:
    </span>
    <span
      style={{
        fontSize: 10,
        fontWeight: 700,
        color: "rgba(255,255,255,0.9)",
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
  variant = "default",
}) => (
  <div style={{ marginBottom: 32 }}>
    <div style={{ marginBottom: 16 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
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
            fontSize: 13,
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
            fontSize: 12,
            color: DS.colors.textMuted,
            marginLeft: 13,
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
