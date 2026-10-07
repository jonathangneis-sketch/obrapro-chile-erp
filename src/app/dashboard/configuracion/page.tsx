"use client";

import React from "react";
import {
  Settings,
  Users,
  ShieldCheck,
  SlidersHorizontal,
  Plug,
  Boxes,
  CreditCard,
} from "lucide-react";
import { BentoGrid, BentoGridItem } from "@/components/ui/BentoGrid";
import { PremiumModuleCard } from "@/components/ui/PremiumModuleCard";

export default function ConfiguracionHubPage() {
  return (
    <div className="flex flex-col p-4 @xl:p-6 @5xl:p-8 bg-[var(--bg-surface)] min-h-full">
      <div className="max-w-[1400px] mx-auto w-full space-y-8">
        {/* ── ROW 1: Header ── */}
        <div className="flex flex-col @3xl:flex-row @3xl:items-end justify-between gap-6 border-b border-[var(--text-primary)] pb-6">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[var(--bg-base)] border border-[var(--text-primary)] mb-4">
              <span className="w-2 h-2 bg-[var(--status-warning)]" />
              <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--text-primary)]">
                Sistema / Configuración
              </p>
            </div>
            
            <h1 className="break-words text-3xl @md:text-4xl @3xl:text-5xl font-mono font-black text-[var(--text-primary)] uppercase tracking-tight">
              Configuración del Sistema
            </h1>
            <p className="text-sm font-mono text-[var(--text-primary)] mt-4 max-w-3xl leading-relaxed">
              Parámetros globales, acceso del equipo, datos maestros e integraciones de la organización.
            </p>
          </div>
        </div>

        {/* ── ROW 2: Módulos del Sistema ── */}
        <div className="grid grid-cols-1 @2xl:grid-cols-2 @5xl:grid-cols-3 gap-6 items-start">
          
          {/* Acceso y Seguridad */}
          <PremiumModuleCard
            title="Acceso y Seguridad"
            icon={<ShieldCheck size={24} />}
            themeColor="blue"
            links={[
              {
                label: "Equipo y Usuarios",
                icon: <Users size={16} />,
                href: "/dashboard/configuracion/equipo",
                badge: "Activo"
              },
              {
                label: "Roles y Accesos (RBAC)",
                icon: <ShieldCheck size={16} />,
                href: "/dashboard/configuracion/roles-rbac",
              }
            ]}
          />

          {/* Operación y Datos Maestros */}
          <PremiumModuleCard
            title="Datos Maestros"
            icon={<Boxes size={24} />}
            themeColor="blue"
            links={[
              {
                label: "Parámetros Maestros",
                icon: <SlidersHorizontal size={16} />,
                href: "/dashboard/configuracion/parametros",
                badge: "Global"
              },
              {
                label: "Catálogos Base",
                icon: <Boxes size={16} />,
                href: "/dashboard/catalogo",
              },
              {
                label: "Integraciones API",
                icon: <Plug size={16} />,
                href: "/dashboard/configuracion/integraciones",
              }
            ]}
          />

          {/* Cuenta */}
          <PremiumModuleCard
            title="Cuenta Corporativa"
            icon={<CreditCard size={24} />}
            themeColor="amber"
            links={[
              {
                label: "Suscripción y Pagos",
                icon: <CreditCard size={16} />,
                href: "/dashboard/billing",
                badge: "Pro"
              }
            ]}
          />

        </div>
      </div>
    </div>
  );
}
