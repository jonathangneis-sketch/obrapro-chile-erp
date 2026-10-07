"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  FileText,
  MapPin,
  Target,
  FileSignature,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { PremiumModuleCard } from "@/components/ui/PremiumModuleCard";
import { EmpresaCompliancePanel } from "@/components/empresa/EmpresaCompliancePanel";
import { useAuth } from "@/contexts/AuthContext";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import { validarRUT } from "@/lib/security/rut";

interface Requisito {
  etiqueta: string;
  ok: boolean;
}
interface Preparacion {
  titulo: string;
  requisitos: Requisito[];
}

const texto = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/**
 * Qué datos del perfil de empresa necesita cada proceso. Son los campos que
 * leen de verdad la emisión de DTE, el archivo Previred y los contratos/finiquitos.
 * Reemplaza tres indicadores inventados ("6/6 módulos activos", "Operación
 * normal", "Certificado ISO") que no se calculaban de ningún dato.
 */
function evaluarPreparacion(perfil: Record<string, unknown>): Preparacion[] {
  const rutOk = validarRUT(texto(perfil.rut));
  return [
    {
      titulo: "Facturación electrónica (DTE)",
      requisitos: [
        { etiqueta: "Razón social", ok: !!texto(perfil.razonSocial) },
        { etiqueta: "RUT válido", ok: rutOk },
        { etiqueta: "Giro", ok: !!texto(perfil.giro) },
        { etiqueta: "Código de actividad SII (6 dígitos)", ok: /^\d{6}$/.test(texto(perfil.codigoActividadSII)) },
        { etiqueta: "Dirección y comuna", ok: !!texto(perfil.direccion) && !!texto(perfil.comuna) },
      ],
    },
    {
      titulo: "Previred / Remuneraciones",
      requisitos: [
        { etiqueta: "Razón social", ok: !!texto(perfil.razonSocial) },
        { etiqueta: "RUT válido", ok: rutOk },
        { etiqueta: "Dirección y comuna", ok: !!texto(perfil.direccion) && !!texto(perfil.comuna) },
      ],
    },
    {
      titulo: "Contratos y finiquitos",
      requisitos: [
        { etiqueta: "Razón social y RUT", ok: !!texto(perfil.razonSocial) && rutOk },
        { etiqueta: "Representante legal", ok: !!texto(perfil.representanteLegal) },
        { etiqueta: "Cargo del representante", ok: !!texto(perfil.cargoRL) },
        { etiqueta: "Domicilio", ok: !!texto(perfil.direccion) && !!texto(perfil.comuna) },
      ],
    },
  ];
}

function PerfilEmpresaEstado() {
  const { sesion, isAnonymous, loading: authLoading } = useAuth();
  const [estado, setEstado] = useState<"cargando" | "ok" | "error" | "sin-org">("cargando");
  const [bloques, setBloques] = useState<Preparacion[]>([]);

  useEffect(() => {
    if (authLoading) return;
    if (isAnonymous || !sesion?.organizationId) {
      setEstado("sin-org");
      return;
    }
    let cancelado = false;
    organizacionRepository
      .getPerfil(sesion.organizationId)
      .then((perfil) => {
        if (cancelado) return;
        setBloques(evaluarPreparacion((perfil ?? {}) as Record<string, unknown>));
        setEstado("ok");
      })
      .catch((err) => {
        console.error("Estado del perfil de empresa:", err);
        if (!cancelado) setEstado("error");
      });
    return () => {
      cancelado = true;
    };
  }, [sesion?.organizationId, isAnonymous, authLoading]);

  if (estado === "sin-org") return null;

  return (
    <section
      aria-label="Datos de empresa requeridos por cada proceso"
      className="grid grid-cols-1 @3xl:grid-cols-3 gap-4"
    >
      {estado === "cargando" && (
        <p className="@3xl:col-span-3 text-[11px] font-mono font-bold text-[var(--text-muted)] uppercase tracking-widest">
          Revisando perfil de empresa...
        </p>
      )}
      {estado === "error" && (
        <p role="alert" className="@3xl:col-span-3 text-[11px] font-mono font-bold text-[var(--status-error)]">
          No se pudo leer el perfil de la empresa. Recarga la página.
        </p>
      )}
      {estado === "ok" &&
        bloques.map((b) => {
          const faltan = b.requisitos.filter((r) => !r.ok);
          const completo = faltan.length === 0;
          return (
            <Link
              key={b.titulo}
              href="/dashboard/empresa/perfil"
              className="min-w-0 border border-[var(--text-primary)] bg-[var(--bg-surface)] p-4 sm:p-5 flex flex-col gap-3 hover:bg-[var(--bg-elevated)] transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono font-black text-[var(--text-muted)] uppercase tracking-widest">
                  {b.titulo}
                </span>
                {completo ? (
                  <CheckCircle2 size={16} className="text-[var(--status-success)] shrink-0" />
                ) : (
                  <AlertTriangle size={16} className="text-[var(--status-warning)] shrink-0" />
                )}
              </div>
              <p className="text-sm font-mono font-black text-[var(--text-primary)]">
                {completo
                  ? "Datos completos"
                  : `${b.requisitos.length - faltan.length} de ${b.requisitos.length} datos`}
              </p>
              {!completo && (
                <p className="break-words text-[10px] font-mono text-[var(--text-secondary)] leading-relaxed">
                  Falta: {faltan.map((f) => f.etiqueta).join(" · ")}
                </p>
              )}
            </Link>
          );
        })}
    </section>
  );
}

export default function EmpresaHubPage() {
  return (
    <div className="flex flex-col p-4 @xl:p-6 @5xl:p-8 bg-[var(--bg-surface)] min-h-full">
      <div className="max-w-[1400px] mx-auto w-full space-y-8">
        {/* ── ROW 1: Header ── */}
        <div className="flex flex-col @3xl:flex-row @3xl:items-end justify-between gap-6 border-b border-[var(--text-primary)] pb-6">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[var(--bg-base)] border border-[var(--text-primary)] mb-4">
              <span className="w-2 h-2 bg-[var(--border-strong)]" />
              <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--text-primary)]">
                Centro de Operaciones / Módulo Principal
              </p>
            </div>
            
            <h1 className="break-words text-3xl @md:text-4xl @3xl:text-5xl font-mono font-black text-[var(--text-primary)] uppercase tracking-tight">
              Gestión Corporativa
            </h1>
            <p className="text-sm font-mono text-[var(--text-primary)] mt-4 max-w-2xl leading-relaxed">
              Control general de la empresa. Planificación estratégica, gestión de directorio, auditoría interna y cumplimiento de normativas de calidad.
            </p>
          </div>
        </div>

        {/* ── ROW 2: Estado real del perfil de empresa ── */}
        <PerfilEmpresaEstado />

        {/* ── ROW 3: Módulos del Sistema ── */}
        <div className="grid grid-cols-1 @6xl:grid-cols-3 gap-6 items-start">
          
          {/* Main Modules (Left Column) */}
          <div className="min-w-0 @6xl:col-span-2 grid grid-cols-1 @2xl:grid-cols-2 gap-6">
            
            <PremiumModuleCard
              title="Datos de la Empresa"
              icon={<Building2 size={22} />}
              themeColor="gray"
              links={[
                { label: "Perfil de la Empresa", href: "/dashboard/empresa/perfil", icon: <Building2 size={18} />, badge: "Datos Maestros" },
                { label: "Documentos de Empresa", href: "/dashboard/empresa/documentos", icon: <FileText size={18} />, badge: "Repositorio Legal" },
                { label: "Sucursales", href: "/dashboard/empresa/sucursales", icon: <MapPin size={18} />, badge: "Presencia Territorial" },
              ]}
            />

            <PremiumModuleCard
              title="Visión y Objetivos"
              icon={<Target size={22} />}
              themeColor="blue"
              links={[
                { label: "Estrategia y Metas", href: "/dashboard/empresa/estrategia", icon: <Target size={18} />, badge: "KPIs Corporativos" },
              ]}
            />

            <PremiumModuleCard
              title="Gobierno Corporativo"
              icon={<FileSignature size={22} />}
              themeColor="indigo"
              links={[
                { label: "Directorio y Actas", href: "/dashboard/empresa/directorio", icon: <FileSignature size={18} />, badge: "Gobernanza" },
              ]}
            />

            <PremiumModuleCard
              title="Control y Auditoría"
              icon={<ShieldAlert size={22} />}
              themeColor="rose"
              links={[
                { label: "Auditoría Interna", href: "/dashboard/empresa/auditoria", icon: <ShieldAlert size={18} />, badge: "ISO 9001 / Compliance" },
              ]}
            />
          </div>

          {/* Compliance Panel (Right Column) */}
          <div className="min-w-0 @6xl:col-span-1 border border-[var(--text-primary)] bg-[var(--bg-surface)] overflow-hidden">
            <EmpresaCompliancePanel />
          </div>
        </div>
      </div>
    </div>
  );
}
