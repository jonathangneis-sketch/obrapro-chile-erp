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
  Mail,
} from "lucide-react";
import { PremiumModuleCard } from "@/components/ui/PremiumModuleCard";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";

export default function ConfiguracionHubPage() {
  return (
    <div className="flex flex-col p-4 @xl:p-6 @5xl:p-8 bg-[var(--bg-surface)] min-h-full">
      <div className="max-w-[1400px] mx-auto w-full space-y-8">
        <EncabezadoPagina
          seccion="Configuración"
          icono={Settings}
          titulo="Configuración del sistema"
          descripcion="Parámetros globales, acceso del equipo, datos maestros e integraciones de la organización."
        />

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
                badge: "Activo",
              },
              {
                label: "Roles y Accesos (RBAC)",
                icon: <ShieldCheck size={16} />,
                href: "/dashboard/configuracion/roles-rbac",
              },
              {
                label: "Seguridad y Accesos",
                icon: <ShieldCheck size={16} />,
                href: "/dashboard/configuracion/seguridad",
              },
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
                badge: "Global",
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
              },
              {
                label: "Correo y avisos",
                icon: <Mail size={16} />,
                href: "/dashboard/configuracion/correo",
              },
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
                badge: "Pro",
              },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
