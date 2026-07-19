"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft } from "lucide-react";

export function PageBackButton() {
  const pathname = usePathname();
  if (!pathname) return null;

  const pathParts = pathname.split("/").filter(Boolean);

  // Condición para mostrar el botón:
  // 1. Debe estar dentro de /dashboard
  // 2. Debe ser una subpágina (pathParts.length > 2)
  if (pathParts[0] !== "dashboard" || pathParts.length <= 2) return null;

  // Excepciones donde NO queremos inyectar el botón
  if (pathParts[1] === "proyectos" && pathParts.length > 2) {
    const isGlobalProyectosPage = [
      "portafolio",
      "nuevo",
      "mapa",
      "historico",
      "cierre",
      "estudio",
    ].includes(pathParts[2]);
    if (!isGlobalProyectosPage) {
      // Estamos dentro del workspace de un proyecto (ej. /dashboard/proyectos/123/ingenieria)
      // Solo mostrar botón de volver si estamos en un SUB-módulo (length >= 5)
      // Así los Hubs (length == 4) no tienen botón de volver.
      if (pathParts.length < 5) {
        return null;
      }
    }
  }

  const parentUrl = `/${pathParts.slice(0, pathParts.length - 1).join("/")}`;

  return (
    <div style={{ padding: "24px 24px 0 24px", background: "var(--bg-base)" }}>
      <Link
        href={parentUrl}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          color: "var(--text-muted)",
          fontSize: 12,
          fontWeight: 600,
          textDecoration: "none",
          transition: "color 0.2s",
        }}
        className="hover:text-[var(--text-primary)] group"
      >
        <ChevronLeft
          size={14}
          className="group-hover:-translate-x-0.5 transition-transform"
        />{" "}
        Volver al Hub
      </Link>
    </div>
  );
}
