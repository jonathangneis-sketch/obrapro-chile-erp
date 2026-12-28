"use client";
import { formatCLP } from "@/lib/formato";
import { contieneTexto } from "@/lib/utils/contieneTexto";

/**
 * CatalogoPicker — ObraPro Chile
 * Modal de búsqueda y selección del catálogo maestro.
 *
 * Modos:
 *   "apu"     → devuelve APUDetallado pre-poblado para /herramientas/apu
 *   "partida" → devuelve PartidaAPU con precio directo para /herramientas/presupuesto
 */

import React, { useState, useMemo, useEffect } from "react";
import {
  Search,
  Database,
  ChevronRight,
  Package,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { B2BButton, B2BModal } from "@/components/b2b";
import {
  seedToAPUDetallado,
  seedToPartidaAPU,
  apuRealToAPUDetallado,
  obtenerApuRealConDetalle,
} from "@/lib/services/catalogoBridge";
import {
  getCapitulosDisponiblesAction,
  buscarAPUSeedAction,
} from "@/app/actions/catalogoActions";
import type { APUSeed } from "@/lib/data/catalogo-maestro-seed";
import type { APUDetallado, PartidaAPU } from "@/lib/engines/apuEngine";
import type { APU } from "@/types/apu";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(n: number): string {
  return formatCLP(n);
}

// ─── Props ────────────────────────────────────────────────────────────────────

interface CatalogPickerProps {
  mode: "apu" | "partida";
  capituloActivo?: string;
  onSelectAPU?: (apu: APUDetallado) => void;
  onSelectPartida?: (partida: PartidaAPU) => void;
  onClose: () => void;
}

// ─── Componente ───────────────────────────────────────────────────────────────

export default function CatalogoPicker({
  mode,
  capituloActivo = "1",
  onSelectAPU,
  onSelectPartida,
  onClose,
}: CatalogPickerProps) {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [capFiltro, setCapFiltro] = useState<string>("Todos");

  // ── Catálogo dinámico real del usuario (/api/apus) ────────────────────────
  // Agregado 03-07-2026: antes esta ventana solo mostraba el seed estático
  // (Ñuñoa 2024 + Biblioteca 2026); los APUs reales que el usuario arma en
  // /dashboard/apus no aparecían aquí. Se muestran primero, distinguidos.
  const [misAPUs, setMisAPUs] = useState<APU[]>([]);
  const [loadingMisAPUs, setLoadingMisAPUs] = useState(mode === "apu");

  useEffect(() => {
    if (mode !== "apu" || !user) {
      setLoadingMisAPUs(false);
      return;
    }
    let activo = true;
    (async () => {
      try {
        const token = await user.getIdToken();
        const res = await fetch("/api/apus", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data: APU[] = await res.json();
          if (activo) setMisAPUs(data);
        }
      } catch (err) {
        console.error(
          "[CatalogoPicker] Error cargando catálogo real de APU:",
          err,
        );
      } finally {
        if (activo) setLoadingMisAPUs(false);
      }
    })();
    return () => {
      activo = false;
    };
  }, [mode, user]);

  const misAPUsFiltrados = useMemo<APU[]>(() => {
    if (mode !== "apu") return [];
    const q = query.trim().toLowerCase();
    if (!q) return misAPUs;
    return misAPUs.filter(
      (a) =>
        contieneTexto(a.descripcion, q) ||
        contieneTexto(a.codigo, q),
    );
  }, [misAPUs, query, mode]);

  // Capítulos distintos presentes en el catálogo (para chips de filtro)
  const [capitulos, setCapitulos] = useState<string[]>(["Todos"]);

  useEffect(() => {
    getCapitulosDisponiblesAction().then(setCapitulos).catch(console.error);
  }, []);

  const [resultados, setResultados] = useState<APUSeed[]>([]);
  const [, setLoadingSeed] = useState(false);

  useEffect(() => {
    let activo = true;
    setLoadingSeed(true);
    buscarAPUSeedAction(query, capFiltro)
      .then((res) => {
        if (activo) setResultados(res);
      })
      .catch(console.error)
      .finally(() => {
        if (activo) setLoadingSeed(false);
      });
    return () => {
      activo = false;
    };
  }, [query, capFiltro]);

  function handleSelect(seed: APUSeed) {
    if (mode === "apu" && onSelectAPU) {
      onSelectAPU(seedToAPUDetallado(seed));
    } else if (mode === "partida" && onSelectPartida) {
      onSelectPartida(seedToPartidaAPU(seed, capituloActivo));
    }
    onClose();
  }

  // La lista trae los APU sin recursos: se pide el detalle del elegido antes de convertirlo
  // (si no, la partida entra con costo 0).
  const [cargandoDetalleId, setCargandoDetalleId] = useState<string | null>(null);
  async function handleSelectReal(apu: APU) {
    if (cargandoDetalleId) return;
    if (mode === "apu" && onSelectAPU) {
      if (!user) return;
      setCargandoDetalleId(apu.id);
      try {
        const token = await user.getIdToken();
        const completo = await obtenerApuRealConDetalle(apu.id, token);
        onSelectAPU(apuRealToAPUDetallado(completo));
      } catch (err) {
        console.error("[CatalogoPicker] No se pudo cargar el detalle del APU:", err);
        toast.error("No se pudo cargar el detalle de ese APU. Inténtalo de nuevo.");
        setCargandoDetalleId(null);
        return;
      }
      setCargandoDetalleId(null);
    }
    onClose();
  }

  function fmtReal(n: number): string {
    return formatCLP(n);
  }

  // Eliminado total estático para evitar bundling.
  const total = resultados.length;

  return (
    <B2BModal
      abierto={true}
      onCerrar={onClose}
      icono={Database}
      tamano="md"
      titulo={
        mode === "apu"
          ? "Importar APU del Catálogo Maestro"
          : "Agregar Partida del Catálogo"
      }
      descripcion={`Edificio Ñuñoa 2024 · ${total} APUs con recursos desagregados`}
      claseCuerpo="p-0"
      pie={
        <>
          <p className="mr-auto text-[10px] text-[var(--text-muted)]">
            Fuente: Edificio Ñuñoa 2024 · Precios referenciales CLP — actualizar
            semestralmente
          </p>
          <B2BButton type="button" variant="outline" onClick={onClose}>
            Cancelar
          </B2BButton>
        </>
      }
    >
      {/* Buscador */}
      <div className="sticky top-0 z-10 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3">
        <div className="relative">
          <Search
            size={13}
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
          />
          <input aria-label="Buscar por descripción, código o capítulo…"
            autoFocus
            placeholder="Buscar por descripción, código o capítulo…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full border border-[var(--border-default)] bg-[var(--bg-base)] py-2 pl-8 pr-2.5 text-[13px] text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--text-primary)] focus:bg-[var(--bg-surface)]"
          />
        </div>
        {!query && (
          <p className="ml-0.5 mt-1.5 text-[10px] text-[var(--text-muted)]">
            Mostrando los primeros 20 resultados — escribe para filtrar
          </p>
        )}

        {/* Chips de filtro por capítulo */}
        <div className="mt-2 flex flex-wrap gap-1.5">
          {capitulos.map((cap) => {
            const active = capFiltro === cap;
            return (
              <button
                key={cap}
                type="button"
                onClick={() => setCapFiltro(cap)}
                aria-pressed={active}
                className={cn(
                  "whitespace-nowrap border px-2.5 py-0.5 text-[9.5px] font-extrabold tracking-wide transition-colors",
                  active
                    ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]"
                    : "border-[var(--border-default)] bg-[var(--bg-base)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]",
                )}
              >
                {cap}
              </button>
            );
          })}
        </div>
      </div>

      {/* Resultados */}
      {/* ── Tus APUs (catálogo dinámico real, /dashboard/apus) ── */}
      {mode === "apu" && (loadingMisAPUs || misAPUsFiltrados.length > 0) && (
        <div className="border-b border-[var(--border-subtle)]">
          <p className="m-0 flex items-center gap-1.5 px-5 pb-1 pt-2 text-[9.5px] font-black uppercase tracking-wider text-[var(--text-primary)]">
            <Sparkles size={10} aria-hidden /> Tus APUs — catálogo real
          </p>
          {loadingMisAPUs ? (
            <p className="px-5 pb-2.5 pt-1 text-xs text-[var(--text-muted)]">
              Cargando…
            </p>
          ) : (
            <ul className="m-0 list-none pb-1">
              {misAPUsFiltrados.map((apu) => (
                <li key={apu.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectReal(apu)}
                    className="flex w-full items-center gap-3 px-5 py-2.5 text-left transition-colors hover:bg-[var(--bg-elevated)]"
                  >
                    <div className="w-[52px] shrink-0">
                      <span className="block whitespace-nowrap bg-[var(--text-primary)] px-1.5 py-0.5 text-center font-mono text-[9.5px] font-extrabold text-[var(--bg-surface)]">
                        {apu.codigo}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="m-0 truncate text-[13px] font-bold text-[var(--text-primary)]">
                        {apu.descripcion}
                      </p>
                      <span className="text-[10px] text-[var(--text-muted)]">
                        {cargandoDetalleId === apu.id ? "Cargando recursos…" : "Catálogo propio"}
                      </span>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="m-0 font-mono text-[13px] font-extrabold text-[var(--text-primary)]">
                        {fmtReal(apu.costoDirecto)}
                      </p>
                      <p className="m-0 text-[10px] text-[var(--text-muted)]">
                        / {apu.unidad}
                      </p>
                    </div>
                    <ChevronRight
                      size={14}
                      aria-hidden
                      className="shrink-0 text-[var(--text-muted)]"
                    />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {mode === "apu" && (
        <p className="m-0 px-5 pb-1 pt-2 text-[9.5px] font-black uppercase tracking-wider text-[var(--text-muted)]">
          Biblioteca de referencia
        </p>
      )}

      {resultados.length === 0 ? (
        <div className="flex flex-col items-center gap-2 p-8 text-center">
          <Package size={24} aria-hidden className="text-[var(--text-muted)]" />
          <p className="m-0 text-[13px] text-[var(--text-muted)]">
            Sin resultados para &ldquo;{query}&rdquo;
          </p>
          <p className="m-0 text-[11px] text-[var(--text-muted)]">
            Prueba con términos como: hormigón, moldaje, enfierradura, tabique
          </p>
        </div>
      ) : (
        <ul className="m-0 list-none py-1">
          {resultados.map((seed) => {
            const nRecursos = seed.recursos.length;
            return (
              <li key={seed.codigo}>
                <button
                  type="button"
                  onClick={() => handleSelect(seed)}
                  className="flex w-full items-center gap-3 border-b border-[var(--border-subtle)] px-5 py-2.5 text-left transition-colors hover:bg-[var(--bg-elevated)]"
                >
                  {/* Código + capítulo */}
                  <div className="w-[52px] shrink-0">
                    <span className="block whitespace-nowrap border border-[var(--text-primary)] px-1.5 py-0.5 text-center font-mono text-[9.5px] font-extrabold text-[var(--text-primary)]">
                      {seed.codigo}
                    </span>
                  </div>

                  {/* Descripción */}
                  <div className="min-w-0 flex-1">
                    <p className="m-0 truncate text-[13px] font-bold text-[var(--text-primary)]">
                      {seed.descripcion}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2">
                      <span className="text-[10px] text-[var(--text-muted)]">
                        {seed.capitulo}
                      </span>
                      {seed.subcapitulo && (
                        <>
                          <span className="text-[9.5px] text-[var(--text-muted)]">
                            ·
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)]">
                            {seed.subcapitulo}
                          </span>
                        </>
                      )}
                      <span className="bg-[var(--bg-elevated)] px-1.5 py-px text-[9.5px] text-[var(--text-muted)]">
                        {nRecursos} recurso{nRecursos !== 1 ? "s" : ""}
                      </span>
                    </div>
                  </div>

                  {/* Precio + unidad */}
                  <div className="shrink-0 text-right">
                    <p className="m-0 font-mono text-[13px] font-extrabold text-[var(--text-primary)]">
                      {fmt(seed.precio_unitario_clp)}
                    </p>
                    <p className="m-0 text-[10px] text-[var(--text-muted)]">
                      / {seed.unidad}
                    </p>
                  </div>

                  <ChevronRight
                    size={14}
                    aria-hidden
                    className="shrink-0 text-[var(--text-muted)]"
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </B2BModal>
  );
}
