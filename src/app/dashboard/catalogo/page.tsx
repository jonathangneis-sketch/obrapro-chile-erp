"use client";

/**
 * Catálogo Maestro de Recursos — /dashboard/catalogo
 *
 * Base de datos de insumos de la organización (materiales, mano de obra,
 * equipos y subcontratos) que alimenta los APU y los presupuestos.
 *
 * Lectura/escritura vía las rutas `/api/resources` y `/api/resources/[id]`
 * (mismo patrón que `ResourcePickerModal`): el `organizationId` se resuelve
 * server-side desde el claim del ID Token, nunca se envía desde el cliente.
 * La UI nunca toca Firestore directamente.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { contieneTexto } from "@/lib/utils/contieneTexto";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Boxes, Plus, Search, RotateCcw, Archive } from "lucide-react";
import type { Resource, ResourceCategory } from "@/types/apu";
import { useAuth } from "@/contexts/AuthContext";
import { useAuthToken } from "@/hooks/useAuthToken";
import { usePermissions } from "@/hooks/usePermissions";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BButton } from "@/components/b2b/B2BButton";
import ResourceTable from "@/components/catalogo/ResourceTable";
import ResourceModal from "@/components/catalogo/ResourceModal";

type CategoryFilter = ResourceCategory | "ALL";
type StatusFilter = "active" | "inactive";

const CATEGORIAS: ResourceCategory[] = [
  "MATERIAL",
  "MANO_OBRA",
  "EQUIPO",
  "SUBCONTRATO",
];

const CATEGORIA_LABEL: Record<ResourceCategory, string> = {
  MATERIAL: "Materiales",
  MANO_OBRA: "Mano de Obra",
  EQUIPO: "Equipos",
  SUBCONTRATO: "Subcontratos",
};

/** Clases Tailwind literales completas — nunca interpolar (el JIT las elimina). */
const CATEGORIA_ACCENT: Record<ResourceCategory, string> = {
  MATERIAL: "text-[var(--status-warning)]",
  MANO_OBRA: "text-[var(--status-success)]",
  EQUIPO: "text-[var(--primary)]",
  SUBCONTRATO: "text-[var(--primary)]",
};

const STATUS_FILTROS: StatusFilter[] = ["active", "inactive"];

/** Narrowing sin `as`: el value de un <select> llega siempre como string. */
function toCategoryFilter(value: string): CategoryFilter {
  const match = CATEGORIAS.find((c) => c === value);
  return match ?? "ALL";
}

function isResourceArray(value: unknown): value is Resource[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as { id?: unknown }).id === "string" &&
        typeof (item as { codigo?: unknown }).codigo === "string",
    )
  );
}

export default function CatalogoRecursosPage() {
  const { sesion, loading: authLoading } = useAuth();
  const getAuthToken = useAuthToken();
  const { canWrite, getRole, isReadOnly } = usePermissions();
  // Mismo criterio que la API (denyIfSinEscrituraRecursos).
  const puedeEscribir = canWrite("proyectos") || (getRole() === "BODEGUERO" && !isReadOnly());

  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoria, setCategoria] = useState<CategoryFilter>("ALL");
  const [status, setStatus] = useState<StatusFilter>("active");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Resource | null>(null);

  const organizationId = sesion?.organizationId ?? null;

  const fetchResources = useCallback(async () => {
    if (!organizationId) return;
    setLoading(true);
    try {
      const token = await getAuthToken();
      const res = await fetch(`/api/resources?status=${status}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        toast.error("No se pudo cargar el catálogo de recursos.");
        setResources([]);
        return;
      }
      const data: unknown = await res.json();
      setResources(isResourceArray(data) ? data : []);
    } catch {
      toast.error("Error de red. Verifica tu conexión.");
      setResources([]);
    } finally {
      setLoading(false);
    }
  }, [organizationId, status, getAuthToken]);

  useEffect(() => {
    void fetchResources();
  }, [fetchResources]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return resources.filter((r) => {
      const matchTerm =
        term === "" ||
        contieneTexto(r.descripcion, term) ||
        contieneTexto(r.codigo, term) ||
        (r.proveedor ?? "").toLowerCase().includes(term);
      const matchCat = categoria === "ALL" || r.categoria === categoria;
      return matchTerm && matchCat;
    });
  }, [resources, search, categoria]);

  const conteoPorCategoria = useMemo(() => {
    const base: Record<ResourceCategory, number> = {
      MATERIAL: 0,
      MANO_OBRA: 0,
      EQUIPO: 0,
      SUBCONTRATO: 0,
    };
    for (const r of resources) base[r.categoria] += 1;
    return base;
  }, [resources]);

  const handleNew = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const handleEdit = (resource: Resource) => {
    setEditing(resource);
    setModalOpen(true);
  };

  const handleSaved = () => {
    setModalOpen(false);
    setEditing(null);
    toast.success("Recurso guardado");
    void fetchResources();
  };

  const esperandoSesion = authLoading || !organizationId;

  const fieldCls =
    "rounded-lg text-[12px] px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 transition-colors";

  return (
    <div className="min-h-full bg-[var(--bg-base)] text-[var(--text-primary)]">
      <div className="mx-auto w-full max-w-7xl space-y-5 p-4 @md:p-6 @3xl:p-8">
        <EncabezadoPagina
          seccion="Recursos"
          icono={Boxes}
          titulo="Catálogo de recursos"
          descripcion={
            loading
              ? "Cargando…"
              : `${filtered.length} de ${resources.length} recurso${resources.length === 1 ? "" : "s"} ${status === "active" ? "activos" : "archivados"}`
          }
          acciones={
            <>
              <button
                onClick={() => void fetchResources()}
                disabled={esperandoSesion || loading}
                title="Recargar catálogo"
                aria-label="Recargar catálogo"
                className="h-9 w-9 flex items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors disabled:opacity-50"
              >
                <RotateCcw size={14} aria-hidden />
              </button>
              <B2BButton
                variant="primary"
                tamano="sm"
                onClick={handleNew}
                disabled={esperandoSesion || !puedeEscribir}
              >
                <Plus size={14} strokeWidth={2.5} aria-hidden />
                Nuevo recurso
              </B2BButton>
            </>
          }
        />

        {/* KPIs por categoría */}
        <div className="grid grid-cols-2 @3xl:grid-cols-4 gap-3">
          {CATEGORIAS.map((cat, i) => (
            <motion.button
              key={cat}
              type="button"
              onClick={() => setCategoria((prev) => (prev === cat ? "ALL" : cat))}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.175, delay: i * 0.03 }}
              className={`text-left p-4 rounded-xl bg-[var(--bg-surface)] border transition-colors ${
                categoria === cat
                  ? "border-[var(--primary)]"
                  : "border-[var(--border-subtle)] hover:border-[var(--border-default)]"
              }`}
            >
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)] mb-1.5">
                {CATEGORIA_LABEL[cat]}
              </p>
              <p
                className={`text-2xl font-black tracking-tighter ${CATEGORIA_ACCENT[cat]}`}
              >
                {loading ? "…" : conteoPorCategoria[cat]}
              </p>
            </motion.button>
          ))}
        </div>

        {/* Filtros */}
        <div className="flex flex-wrap gap-3">
          <div className="relative w-full min-w-0 @md:w-auto @md:flex-1 @md:min-w-[220px]">
            <Search
              size={14}
              aria-hidden
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
            />
            <input aria-label="Buscar por código, descripción o proveedor…"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por código, descripción o proveedor…"
              className={`${fieldCls} w-full pl-9`}
            />
          </div>
          <select
            aria-label="Filtrar por categoría"
            value={categoria}
            onChange={(e) => setCategoria(toCategoryFilter(e.target.value))}
            className={`${fieldCls} w-full @md:w-auto`}
          >
            <option value="ALL">Todas las categorías</option>
            {CATEGORIAS.map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORIA_LABEL[cat]}
              </option>
            ))}
          </select>
          <div className="flex rounded-lg bg-[var(--bg-relleno)] p-0.5">
            {STATUS_FILTROS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-semibold transition-colors ${
                  status === s
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {s === "inactive" && <Archive size={12} />}
                {s === "active" ? "Activos" : "Archivados"}
              </button>
            ))}
          </div>
        </div>

        {/* Tabla */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.175 }}
          className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden"
        >
          <ResourceTable
            resources={filtered}
            loading={loading || esperandoSesion}
            onEdit={handleEdit}
            onRefresh={() => void fetchResources()}
            soloLectura={!puedeEscribir}
          />
        </motion.div>
      </div>

      {/* `key` fuerza el remount al alternar entre edición y creación: el form
          interno de ResourceModal sólo hidrata su estado cuando `resource` != null. */}
      <ResourceModal
        key={editing?.id ?? "nuevo"}
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        resource={editing}
        onSaved={handleSaved}
      />

    </div>
  );
}
