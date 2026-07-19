"use client";

/**
 * EmpresaTabs — navegación compartida entre las 3 vistas de Empresa.
 * Agregado 03-07-2026: perfil/documentos/sucursales existían como páginas
 * completas y funcionales pero sin ningún link cruzado entre ellas — solo
 * "Perfil" era alcanzable desde el Sidebar. Este tab bar las conecta.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, FileArchive, Store } from "lucide-react";

const TABS = [
  { href: "/dashboard/empresa/perfil", label: "Perfil", icon: Building2 },
  {
    href: "/dashboard/empresa/documentos",
    label: "Documentos",
    icon: FileArchive,
  },
  { href: "/dashboard/empresa/sucursales", label: "Sucursales", icon: Store },
];

export default function EmpresaTabs() {
  const pathname = usePathname();

  return (
    <div
      style={{
        display: "flex",
        gap: "4px",
        marginBottom: "20px",
        borderBottom: "1px solid var(--border-subtle)",
        paddingBottom: "0",
      }}
    >
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 14px",
              fontSize: "12.5px",
              fontWeight: 600,
              textDecoration: "none",
              color: active ? "var(--primary)" : "var(--text-secondary)",
              borderBottom: active
                ? "2px solid var(--primary)"
                : "2px solid transparent",
              marginBottom: "-1px",
              transition: "color 150ms ease",
            }}
          >
            <tab.icon size={14} />
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
