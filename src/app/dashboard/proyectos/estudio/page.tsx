"use client";
import { toast } from "sonner";
import { contieneTexto } from "@/lib/utils/contieneTexto";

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
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { BackLink } from "@/components/kernel/BackLink";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";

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
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState("");

  const orgId = sesion?.organizationId;
  const isGuest = esSesionInvitada(user);
  const claveCarga = !isGuest && orgId ? orgId : null;
  const loading = claveCarga !== null && cargadoPara !== claveCarga;

  useEffect(() => {
    if (!claveCarga) return;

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
        if (!cancelado) setCargadoPara(claveCarga);
      }
    };
    void fetchData();
    return () => {
      cancelado = true;
    };
  }, [claveCarga]);

  const q = search.trim().toLowerCase();
  const filteredItems = items.filter(
    (it) => !q || contieneTexto(it.nombre, q) || contieneTexto(it.cliente, q),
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
        <p style={{ color: "var(--text-muted)", fontSize: "var(--tipo-cuerpo)" }}>
          Cargando licitaciones...
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
      <BackLink href="/dashboard/proyectos" label="Volver a Proyectos" />

      <EncabezadoPagina
        seccion="Proyectos"
        icono={Calculator}
        titulo="Estudio y licitaciones"
        descripcion="Presupuestos en evaluación y propuestas comerciales."
        acciones={
          <Link
            href="/dashboard/proyectos/nuevo"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              background: "var(--primary)",
              color: "var(--primary-foreground, #fff)",
              textDecoration: "none",
              padding: "8px 24px",
              fontSize: "var(--tipo-caption)",
              fontWeight: 600,
              cursor: "pointer",
              height: "40px",
            }}
          >
            <Plus size={16} aria-hidden />
            Nueva Licitación
          </Link>
        }
      />

      {error && (
        <div
          role="alert"
          style={{
            marginBottom: "24px",
            padding: "16px 16px",
            borderRadius: "10px",
            border: "1px solid var(--status-error)",
            color: "var(--status-error)",
            fontSize: "var(--tipo-caption)",
          }}
        >
          No se pudieron cargar los estudios. Recarga la página para reintentar.
        </div>
      )}

      {/* KPIs SUPERIORES */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 250px), 1fr))",
          gap: "24px",
          marginBottom: "32px",
        }}
      >
        <div
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "12px",
            padding: "24px",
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
                fontSize: "var(--tipo-caption)",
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
                fontSize: "var(--tipo-titulo)",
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
            padding: "24px",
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
                fontSize: "var(--tipo-caption)",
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
                fontSize: "var(--tipo-titulo)",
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
            padding: "24px",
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
                fontSize: "var(--tipo-caption)",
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
                fontSize: "var(--tipo-titulo)",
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
      <div className="mb-6 flex flex-wrap gap-2">
        <div className="relative w-full @md:w-72">
          <Search
            size={14}
            color="var(--text-muted)"
            style={{ position: "absolute", left: "12px", top: "11px" }}
          />
          <input aria-label="Buscar licitación o cliente..."
            type="text"
            placeholder="Buscar licitación o cliente..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              width: "100%",
              padding: "8px 16px 8px 40px",
              background: "var(--bg-surface)",
              border: "1px solid var(--border-default)",
              borderRadius: "8px",
              color: "var(--text-primary)",
              fontSize: "var(--tipo-caption)",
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
              fontSize: "var(--tipo-cuerpo)",
              fontWeight: 600,
              margin: "0 0 8px 0",
            }}
          >
            No hay licitaciones en estudio
          </p>
          <p
            style={{ color: "var(--text-muted)", fontSize: "var(--tipo-caption)", margin: 0 }}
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
                  padding: "24px",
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
                    marginBottom: "16px",
                  }}
                >
                  <span
                    style={{
                      padding: "4.0px 8px",
                      background: "color-mix(in srgb, var(--primary) 12%, transparent)",
                      color: "var(--primary)",
                      borderRadius: "4px",
                      fontSize: "var(--tipo-caption)",
                      fontWeight: 700,
                      textTransform: "uppercase",
                    }}
                  >
                    En Estudio
                  </span>
                  <span
                    style={{
                      fontSize: "var(--tipo-caption)",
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
                    fontSize: "var(--tipo-titulo)",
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
                    gap: "8px",
                    color: "var(--text-secondary)",
                    fontSize: "var(--tipo-caption)",
                  }}
                >
                  <Building size={14} color="var(--primary)" />{" "}
                  {item.cliente || "Sin cliente"}
                </div>
              </div>

              <div
                style={{
                  padding: "24px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "16px",
                  flexGrow: 1,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    color: "var(--text-secondary)",
                    fontSize: "var(--tipo-caption)",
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
                    fontSize: "var(--tipo-cuerpo)",
                    fontWeight: 600,
                    marginTop: "4.0px",
                  }}
                >
                  <DollarSign size={16} color="var(--status-success)" />{" "}
                  {item.presupuesto > 0 ? formatMoneda(item.presupuesto, item.moneda) : "Sin presupuesto"}
                </div>
              </div>

              <div
                style={{
                  padding: "16px 24px",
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
                    gap: "8px",
                    color: "var(--primary)",
                    fontSize: "var(--tipo-caption)",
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
