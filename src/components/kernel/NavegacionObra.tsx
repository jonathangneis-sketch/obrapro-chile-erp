"use client";

/**
 * Contenido del panel lateral cuando la ruta es de una obra. Lo dibuja el
 * Sidebar del shell (un solo panel), en el mismo lugar que el menú global:
 * arriba "← Proyectos", luego la obra y sus módulos, y abajo "Cambiar de
 * proyecto". Colapsado (escritorio) muestra solo íconos, igual que el menú
 * global, con las mismas reglas de shell.css.
 */

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowLeftRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV_SECTIONS, sufijoActivoObra, type ItemObra } from "@/components/kernel/menuObra";

const PORTADA_PROYECTOS = "/dashboard/proyectos";
/** Directorio con todas las obras: elegir otra queda a un clic. */
const DIRECTORIO_OBRAS = "/dashboard/proyectos/portafolio";

interface Props {
  proyectoId: string;
  pathname: string | null;
  /** Nombre de la obra; null mientras carga. */
  nombre: string | null;
  /** Etiqueta de la fase (p. ej. "En ejecución"); null si no se conoce. */
  etiquetaEstado: string | null;
  onNavegar: () => void;
  /** Escritorio con el panel angosto: solo íconos, sin textos. */
  angosto: boolean;
}

export default function NavegacionObra({
  proyectoId,
  pathname,
  nombre,
  etiquetaEstado,
  onNavegar,
  angosto,
}: Props) {
  const base = `/dashboard/proyectos/${proyectoId}`;
  const activo = sufijoActivoObra(pathname, proyectoId);

  // La lista es más alta que el panel: al entrar a un módulo del final (p. ej.
  // Documentación) hay que dejarlo a la vista. Solo mueve la lista.
  const listaRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const lista = listaRef.current;
    const enlace = lista?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!lista || !enlace) return;
    const caja = lista.getBoundingClientRect();
    const item = enlace.getBoundingClientRect();
    if (item.top < caja.top || item.bottom > caja.bottom) {
      lista.scrollTop += item.top - caja.top - (caja.height - item.height) / 2;
    }
  }, [activo, angosto]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Link
        href={PORTADA_PROYECTOS}
        onClick={onNavegar}
        title="Volver a Proyectos"
        className="sb-fila flex items-center gap-4 rounded-xl p-2 text-caption font-medium text-[var(--text-secondary)] outline-none foco-visible hover:bg-[var(--bg-subtle)]/70 hover:text-[var(--text-primary)]"
      >
        <ArrowLeft size={17} strokeWidth={1.8} className="shrink-0" />
        <span className="sidebar-label truncate">Proyectos</span>
      </Link>

      {!angosto && (
        <div className="mt-4 px-2">
          <p className="text-caption font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
            Obra
          </p>
          <p
            className="truncate text-caption font-semibold text-[var(--text-primary)]"
            title={nombre ?? undefined}
          >
            {nombre ?? "Cargando…"}
          </p>
          {etiquetaEstado && (
            <p className="truncate text-caption text-[var(--text-muted)]">
              {etiquetaEstado}
            </p>
          )}
        </div>
      )}

      {/* Solo la lista de módulos se desplaza; "Cambiar de proyecto" queda fijo abajo. */}
      <nav
        ref={listaRef}
        aria-label="Módulos de la obra"
        className="mt-4 min-h-0 flex-1 space-y-2 overflow-y-auto overflow-x-hidden custom-scrollbar"
      >
        {NAV_SECTIONS.map((seccion, indice) => (
          <div key={seccion.id} className="pt-1">
            {indice > 0 && <div className="sb-linea-rotulo" />}
            {!angosto && (
              <p className="px-2 pb-1 pt-4 text-caption font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                {seccion.label}
              </p>
            )}
            {seccion.items.map((item) => (
              <EnlaceObra
                key={item.suffix}
                href={`${base}${item.suffix}`}
                item={item}
                activo={activo === item.suffix}
                onNavegar={onNavegar}
              />
            ))}
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-[var(--border-subtle)] pt-2">
        <Link
          href={DIRECTORIO_OBRAS}
          onClick={onNavegar}
          title="Cambiar de proyecto"
          className="sb-fila flex items-center gap-4 rounded-xl border border-[var(--border-default)] p-2 text-caption font-medium text-[var(--text-primary)] outline-none foco-visible hover:bg-[var(--bg-subtle)]"
        >
          <ArrowLeftRight size={16} strokeWidth={1.8} className="shrink-0" />
          <span className="sidebar-label truncate">Cambiar de proyecto</span>
        </Link>
      </div>
    </div>
  );
}

function EnlaceObra({
  href,
  item,
  activo,
  onNavegar,
}: {
  href: string;
  item: ItemObra;
  activo: boolean;
  onNavegar: () => void;
}) {
  const Icono = item.icon;
  return (
    <Link
      href={href}
      onClick={onNavegar}
      title={item.label}
      aria-current={activo ? "page" : undefined}
      className={cn(
        "sb-fila relative flex w-full items-center gap-4 rounded-lg px-2 py-2 text-caption outline-none foco-visible transition-colors",
        activo
          ? "bg-[var(--bg-subtle)] font-semibold text-[var(--text-primary)] shadow-xs"
          : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]/70 hover:text-[var(--text-primary)]",
      )}
    >
      {activo && (
        <span
          aria-hidden
          className="absolute inset-y-1.5 left-0 w-[2px] rounded-full bg-[var(--primary)]"
        />
      )}
      <Icono
        size={17}
        strokeWidth={activo ? 2 : 1.6}
        className={cn(
          "shrink-0",
          activo ? "text-[var(--primary)]" : "text-[var(--text-muted)]",
        )}
      />
      <span className="sidebar-label truncate">{item.label}</span>
    </Link>
  );
}
