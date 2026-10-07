"use client";
import { toast } from "sonner";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ProyectoRepository } from "@/lib/repositories/ProyectoRepository";
import { vistaProyecto, type VistaProyecto } from "@/lib/domain/proyectos/vistaProyecto";
import { formatMoneda } from "@/lib/utils/formatoMoneda";
import {
  Search,
  MapPin,
  DollarSign,
  Building,
  ChevronRight,
  Activity,
  Calculator,
  Plus,
  ChevronLeft,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

/** Documento con `creadoEn` para ordenar (Timestamp, ISO o ausente). */
type ItemEstudio = VistaProyecto & { creadoMs: number };

function aMs(v: unknown): number {
  if (!v) return 0;
  if (typeof v === "object" && v !== null && "toMillis" in v && typeof (v as { toMillis: unknown }).toMillis === "function") {
    return (v as { toMillis: () => number }).toMillis();
  }
  if (typeof v === "object" && v !== null && "seconds" in v) return Number((v as { seconds: number }).seconds) * 1000;
  const t = new Date(v as string).getTime();
  return Number.isFinite(t) ? t : 0;
}

export default function EstudioLicitacionesPage() {
  const { user, sesion } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<ItemEstudio[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");

    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }

    let cancelado = false;
    const fetchData = async () => {
      try {
        const docs = await ProyectoRepository.getAll();
        // `faseDeProyecto` entiende EN_ESTUDIO (proyectos nuevos) y "estudio" /
        // "licitacion" (documentos antiguos); antes solo coincidía "estudio".
        const estudio = docs
          .map((d) => ({
            ...vistaProyecto(d as unknown as Record<string, unknown>),
            creadoMs: aMs((d as unknown as Record<string, unknown>).creadoEn),
          }))
          .filter((v) => v.fase === "estudio")
          .sort((a, b) => b.creadoMs - a.creadoMs);
        if (!cancelado) setItems(estudio);
      } catch (err) {
        console.error("Error fetching proyectos", err);
        if (!cancelado) {
          setError(true);
          toast.error("No se pudieron cargar los estudios.");
        }
      } finally {
        if (!cancelado) setLoading(false);
      }
    };
    void fetchData();
    return () => {
      cancelado = true;
    };
  }, [user, sesion]);

  const q = search.trim().toLowerCase();
  const filteredItems = items.filter(
    (it) => !q || it.nombre.toLowerCase().includes(q) || it.cliente.toLowerCase().includes(q),
  );

  // KPIs — no se suman UF con CLP: solo se totaliza en una moneda única.
  const totalLicitaciones = items.length;
  const monedas = new Set(items.map((i) => i.moneda));
  const monedaUnica = monedas.size === 1 ? [...monedas][0] : null;
  const presupuestoTotal = items.reduce((acc, curr) => acc + curr.presupuesto, 0);
  const mayor = items.reduce<ItemEstudio | null>((m, c) => (!m || c.presupuesto > m.presupuesto ? c : m), null);
  const textoTotal =
    totalLicitaciones === 0 ? "—" : monedaUnica ? formatMoneda(presupuestoTotal, monedaUnica) : "Mixto UF/CLP";
  const textoMayor = mayor && mayor.presupuesto > 0 ? formatMoneda(mayor.presupuesto, mayor.moneda) : "—";

  if (loading) {
    return (
      <div
        style={{
          padding: "24px",
          background: "transparent",
          minHeight: "50dvh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
          Cargando licitaciones...
        </p>
      </div>
    );
  }

  return (
    <div
      style={{ padding: "24px", background: "transparent", minHeight: "100%" }}
    >
      {/* BACK BUTTON */}
      <div style={{ marginBottom: "16px" }}>
        <Link href="/dashboard/proyectos" style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: "var(--text-secondary)", textDecoration: "none", fontSize: "14px", fontWeight: 500 }}>
          <ChevronLeft size={16} /> Volver a Proyectos
        </Link>
      </div>

      {/* HEADER & ACTIONS */}
      <div
        style={{
          marginBottom: "24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          flexWrap: "wrap",
          gap: "16px",
        }}
      >
        <div style={{ minWidth: 0 }}>
          <h1
            style={{
              fontFamily: "Sora, sans-serif",
              fontSize: "28px",
              fontWeight: 700,
              color: "var(--text-primary)",
              margin: 0,
            }}
          >
            Estudio y Licitaciones
          </h1>
          <p
            style={{
              color: "var(--text-secondary)",
              fontSize: "14px",
              marginTop: "4px",
            }}
          >
            Presupuestos en evaluación y propuestas comerciales.
          </p>
        </div>
        <Link
          href="/dashboard/proyectos/nuevo"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            background: "var(--primary)",
            color: "var(--primary-foreground, #fff)",
            textDecoration: "none",
            borderRadius: "6px",
            padding: "10px 20px",
            fontSize: "13px",
            fontWeight: 600,
            cursor: "pointer",
            height: "40px",
          }}
        >
          <Plus size={16} />
          Nueva Licitación
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            marginBottom: "20px",
            padding: "12px 16px",
            borderRadius: "10px",
            border: "1px solid var(--status-error)",
            color: "var(--status-error)",
            fontSize: "13px",
          }}
        >
          No se pudieron cargar los estudios. Recarga la página para reintentar.
        </div>
      )}

      {/* KPIs SUPERIORES */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
          gap: "20px",
          marginBottom: "32px",
        }}
      >
        <div
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "12px",
            padding: "20px",
            display: "flex",
            alignItems: "center",
            gap: "16px",
          }}
        >
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "10px",
              background: "color-mix(in srgb, var(--primary) 12%, transparent)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Calculator size={24} color="var(--primary)" />
          </div>
          <div>
            <p
              style={{
                margin: 0,
                fontSize: "12px",
                color: "var(--text-secondary)",
                fontWeight: 600,
                textTransform: "uppercase",
              }}
            >
              Licitaciones en Estudio
            </p>
            <p
              style={{
                margin: 0,
                fontSize: "24px",
                fontWeight: 700,
                color: "var(--text-primary)",
              }}
            >
              {totalLicitaciones}
            </p>
          </div>
        </div>
        <div
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "12px",
            padding: "20px",
            display: "flex",
            alignItems: "center",
            gap: "16px",
          }}
        >
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "10px",
              background: "color-mix(in srgb, var(--status-success) 12%, transparent)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <DollarSign size={24} color="var(--status-success)" />
          </div>
          <div>
            <p
              style={{
                margin: 0,
                fontSize: "12px",
                color: "var(--text-secondary)",
                fontWeight: 600,
                textTransform: "uppercase",
              }}
            >
              Presupuesto Total en Juego
            </p>
            <p
              style={{
                margin: 0,
                fontSize: "24px",
                fontWeight: 700,
                color: "var(--text-primary)",
              }}
            >
              {textoTotal}
            </p>
          </div>
        </div>
        <div
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "12px",
            padding: "20px",
            display: "flex",
            alignItems: "center",
            gap: "16px",
          }}
        >
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "10px",
              background: "color-mix(in srgb, var(--status-warning) 12%, transparent)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Activity size={24} color="var(--status-warning)" />
          </div>
          <div>
            <p
              style={{
                margin: 0,
                fontSize: "12px",
                color: "var(--text-secondary)",
                fontWeight: 600,
                textTransform: "uppercase",
              }}
            >
              Mayor Propuesta
            </p>
            <p
              style={{
                margin: 0,
                fontSize: "24px",
                fontWeight: 700,
                color: "var(--text-primary)",
              }}
            >
              {textoMayor}
            </p>
          </div>
        </div>
      </div>

      {/* FILTROS */}
      <div style={{ display: "flex", gap: "16px", marginBottom: "24px" }}>
        <div style={{ position: "relative", width: "100%", maxWidth: "300px" }}>
          <Search
            size={14}
            color="var(--text-muted)"
            style={{ position: "absolute", left: "12px", top: "11px" }}
          />
          <input
            type="text"
            placeholder="Buscar licitación o cliente..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              width: "100%",
              padding: "10px 12px 10px 36px",
              background: "var(--bg-surface)",
              border: "1px solid var(--border-default)",
              borderRadius: "8px",
              color: "var(--text-primary)",
              fontSize: "13px",
              outline: "none",
            }}
          />
        </div>
      </div>

      {/* GRID CARDS */}
      {filteredItems.length === 0 ? (
        <div
          style={{
            padding: "80px 24px",
            textAlign: "center",
            background: "var(--bg-surface)",
            border: `1px dashed var(--border-default)`,
            borderRadius: "12px",
          }}
        >
          <Calculator
            size={48}
            color="var(--text-muted)"
            style={{ margin: "0 auto 16px" }}
          />
          <p
            style={{
              color: "var(--text-primary)",
              fontSize: "16px",
              fontWeight: 600,
              margin: "0 0 8px 0",
            }}
          >
            No hay licitaciones en estudio
          </p>
          <p
            style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}
          >
            Crea una nueva propuesta para comenzar a cubicar.
          </p>
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 350px), 1fr))",
            gap: "24px",
          }}
        >
          {filteredItems.map((item) => (
            <div
              key={item.id}
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
                borderRadius: "12px",
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
                transition: "transform 0.2s, box-shadow 0.2s",
                cursor: "pointer",
              }}
              role="link"
              tabIndex={0}
              onClick={() => router.push(`/dashboard/proyectos/${item.id}/resumen`)}
              onKeyDown={(e) => {
                if (e.key === "Enter") router.push(`/dashboard/proyectos/${item.id}/resumen`);
              }}
            >
              <div
                style={{
                  padding: "20px",
                  borderBottom: "1px solid var(--border-subtle)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    flexWrap: "wrap",
                    gap: "8px",
                    marginBottom: "12px",
                  }}
                >
                  <span
                    style={{
                      padding: "4px 8px",
                      background: "color-mix(in srgb, var(--primary) 12%, transparent)",
                      color: "var(--primary)",
                      borderRadius: "4px",
                      fontSize: "11px",
                      fontWeight: 700,
                      textTransform: "uppercase",
                    }}
                  >
                    En Estudio
                  </span>
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: 600,
                      color: "var(--text-muted)",
                      textTransform: "uppercase",
                    }}
                  >
                    {item.codigo}
                  </span>
                </div>
                <h3
                  style={{
                    fontSize: "18px",
                    fontWeight: 700,
                    color: "var(--text-primary)",
                    margin: "0 0 8px 0",
                    lineHeight: 1.2,
                    overflowWrap: "anywhere",
                  }}
                >
                  {item.nombre}
                </h3>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    color: "var(--text-secondary)",
                    fontSize: "13px",
                  }}
                >
                  <Building size={14} color="var(--primary)" />{" "}
                  {item.cliente || "Sin cliente"}
                </div>
              </div>

              <div
                style={{
                  padding: "20px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                  flexGrow: 1,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    color: "var(--text-secondary)",
                    fontSize: "12px",
                  }}
                >
                  <MapPin size={14} color="var(--text-muted)" />{" "}
                  {[item.comuna, item.region].filter(Boolean).join(", ") || "Sin ubicación"}
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    color: "var(--text-primary)",
                    fontSize: "14px",
                    fontWeight: 600,
                    marginTop: "4px",
                  }}
                >
                  <DollarSign size={16} color="var(--status-success)" />{" "}
                  {item.presupuesto > 0 ? formatMoneda(item.presupuesto, item.moneda) : "Sin presupuesto"}
                </div>
              </div>

              <div
                style={{
                  padding: "16px 20px",
                  background: "var(--bg-elevated)",
                  borderTop: "1px solid var(--border-subtle)",
                  display: "flex",
                  justifyContent: "flex-end",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "4px",
                    color: "var(--primary)",
                    fontSize: "13px",
                    fontWeight: 600,
                  }}
                >
                  Ver Licitación <ChevronRight size={14} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
