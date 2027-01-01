"use client";
import { formatCLP } from "@/lib/formato";
import { contieneTexto } from "@/lib/utils/contieneTexto";

import React, { useState, useEffect } from "react";
import { Search, Package, Database, ChevronRight } from "lucide-react";
import { B2BButton, B2BModal } from "@/components/b2b";
import type { Resource, ResourceCategory } from "@/types/apu";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

interface RecursoPickerProps {
  categoria: ResourceCategory;
  onSelect: (recurso: Resource) => void;
  onClose: () => void;
}

function fmt(n: number): string {
  return formatCLP(n);
}

export default function RecursoPicker({
  categoria,
  onSelect,
  onClose,
}: RecursoPickerProps) {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const fetchResources = async () => {
      if (!user) return;
      setLoading(true);
      try {
        const idToken = await user.getIdToken();
        const res = await fetch(`/api/resources?status=active`, {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (res.ok) {
          const data: Resource[] = await res.json();
          if (active) {
            setResources(data.filter((r) => r.categoria === categoria));
          }
        } else {
          toast.error("Error al cargar el catálogo de recursos.");
        }
      } catch (error) {
        console.error(error);
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchResources();
    return () => {
      active = false;
    };
  }, [user, categoria]);

  const resultados = resources
    .filter(
      (r) =>
        contieneTexto(r.descripcion, query.toLowerCase()) ||
        contieneTexto(r.codigo, query.toLowerCase()),
    )
    .slice(0, 30); // Limitar a 30 resultados para rendimiento visual

  const titulo =
    categoria === "MATERIAL"
      ? "Materiales"
      : categoria === "MANO_OBRA"
        ? "Mano de Obra"
        : "Equipos / Herramientas";

  return (
    <B2BModal
      abierto={true}
      onCerrar={onClose}
      icono={Database}
      tamano="md"
      titulo={`Importar ${titulo} del Catálogo`}
      descripcion="Selecciona un recurso desde tu base de datos centralizada"
      claseCuerpo="p-0"
      pie={
        <B2BButton type="button" variant="outline" onClick={onClose}>
          Cancelar
        </B2BButton>
      }
    >
      {/* Buscador */}
      <div className="sticky top-0 z-10 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-4">
        <div className="relative">
          <Search
            size={13}
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
          />
          <input aria-label="Buscar por descripción o código..."
            autoFocus
            placeholder="Buscar por descripción o código..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full border border-[var(--border-default)] bg-[var(--bg-base)] py-2 pl-8 pr-2.5 text-caption text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--text-primary)] focus:bg-[var(--bg-surface)]"
          />
        </div>
        {!query && (
          <p className="ml-0.5 mt-2 text-caption text-[var(--text-muted)]">
            Mostrando {Math.min(resultados.length, 30)} recursos de{" "}
            {resources.length}
          </p>
        )}
      </div>

      {/* Resultados */}
      <div className="min-h-[250px]">
        {loading ? (
          <div className="p-8 text-center text-caption text-[var(--text-muted)]">
            Cargando recursos...
          </div>
        ) : resultados.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-8 text-center">
            <Package
              size={24}
              aria-hidden
              className="text-[var(--text-muted)]"
            />
            <p className="m-0 text-caption text-[var(--text-muted)]">
              Sin resultados para &ldquo;{query}&rdquo;
            </p>
          </div>
        ) : (
          <ul className="m-0 list-none py-1">
            {resultados.map((res) => {
              return (
                <li key={res.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(res);
                      onClose();
                    }}
                    className="flex w-full items-center gap-4 border-b border-[var(--border-subtle)] px-6 py-2 text-left transition-colors hover:bg-[var(--bg-elevated)]"
                  >
                    {/* Código */}
                    <div className="w-[70px] shrink-0">
                      <span className="block whitespace-nowrap border border-[var(--border-default)] bg-[var(--bg-elevated)] px-2 py-0.5 text-center font-mono text-caption font-extrabold text-[var(--text-secondary)]">
                        {res.codigo}
                      </span>
                    </div>

                    {/* Descripción */}
                    <div className="min-w-0 flex-1">
                      <p className="m-0 truncate text-caption font-bold text-[var(--text-primary)]">
                        {res.descripcion}
                      </p>
                    </div>

                    {/* Precio + unidad */}
                    <div className="shrink-0 text-right">
                      <p className="m-0 font-mono text-caption font-extrabold text-[var(--text-primary)]">
                        {fmt(res.precioBase)}
                      </p>
                      <p className="m-0 text-caption text-[var(--text-muted)]">
                        / {res.unidad}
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
      </div>
    </B2BModal>
  );
}
