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
    <div className="min-h-screen bg-zinc-50 dark:bg-[#050505] pb-24 pt-12">
      <div className="max-w-[1400px] mx-auto px-6 md:px-12">
        {/* Header Ethereal */}
        <div className="relative mb-14">
          <div className="absolute -top-20 -left-20 w-64 h-64 bg-amber-500/10 blur-[100px] pointer-events-none rounded-full" />
          
          <div className="flex items-center gap-3 mb-6 relative z-10">
            <div className="relative flex items-center justify-center w-8 h-8 rounded-xl border bg-amber-500/10 border-amber-500/20">
              <Settings size={16} className="text-amber-500 relative z-10" />
            </div>
            <span className="text-[11px] font-black uppercase tracking-[0.25em] text-[var(--text-muted)]">
              Sistema / Configuración
            </span>
          </div>
          <h1 className="text-4xl md:text-5xl font-black tracking-tighter leading-[1.1] text-[var(--text-primary)] mb-4 font-sora relative z-10">
            Configuración del{" "}
            <span className="italic font-serif font-normal text-amber-500">
              Sistema
            </span>
          </h1>
          <p className="text-base text-[var(--text-secondary)] leading-relaxed font-medium max-w-3xl relative z-10">
            Parámetros globales, acceso del equipo, datos maestros e integraciones
            de la organización.
          </p>
        </div>

        {/* Bento Grid */}
        <BentoGrid className="grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
          
          {/* Acceso y Seguridad */}
          <BentoGridItem className="lg:col-span-1">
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
          </BentoGridItem>

          {/* Operación y Datos Maestros */}
          <BentoGridItem className="lg:col-span-1">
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
          </BentoGridItem>

          {/* Cuenta */}
          <BentoGridItem className="lg:col-span-1">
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
          </BentoGridItem>

        </BentoGrid>
      </div>
    </div>
  );
}
