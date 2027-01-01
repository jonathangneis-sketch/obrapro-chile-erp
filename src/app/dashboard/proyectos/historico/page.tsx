"use client";
import { BackLink } from "@/components/kernel/BackLink";
import { contieneTexto } from "@/lib/utils/contieneTexto";
import { toast } from "sonner";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ProyectoRepository } from "@/lib/repositories/ProyectoRepository";
import { vistaProyecto, type VistaProyecto } from "@/lib/domain/proyectos/vistaProyecto";
import { formatMoneda } from "@/lib/utils/formatoMoneda";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import {
  Search,
  MapPin,
  DollarSign,
  Building,
  ChevronRight,
  Archive,
  CalendarCheck,
  Trophy,
} from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { useRouter } from "next/navigation";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";
import { ControlArchivarProyecto } from "@/components/proyectos/ControlArchivarProyecto";

export default function HistoricoPage() {
  const { user, sesion } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<VistaProyecto[]>([]);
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
        // Antes solo entraba `estado === "completado"` (legado); los estados
        // FINALIZADO / cerrado / histórico nunca aparecían.
        const historico = docs
          .map((d) => vistaProyecto(d as unknown as Record<string, unknown>))
          .filter((v) => v.fase === "finalizado" || v.fase === "historico")
          .sort((a, b) => b.fechaTermino.localeCompare(a.fechaTermino));
        if (!cancelado) setItems(historico);
      } catch (err) {
        console.error("Error fetching proyectos", err);
        if (!cancelado) {
          setError(true);
          toast.error("No se pudo cargar el archivo histórico.");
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

  // KPIs reales (se eliminó "Documentos de Cierre = obras × 12", que era inventado).
  const totalEntregadas = items.length;
  const monedas = new Set(items.map((i) => i.moneda));
  const monedaUnica = monedas.size === 1 ? [...monedas][0] : null;
  const inversionTotal = items.reduce((acc, curr) => acc + curr.presupuesto, 0);
  const textoInversion =
    totalEntregadas === 0 ? "—" : monedaUnica ? formatMoneda(inversionTotal, monedaUnica) : "Mixto UF/CLP";
  const mandantes = new Set(items.map((i) => i.cliente).filter(Boolean)).size;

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
          Cargando archivo histórico...
        </p>
      </div>
    );
  }

  return (
    <div
      className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8"
      style={{ minHeight: "100%" }}
    >
      {/* BACK BUTTON */}
      <div style={{ marginBottom: "16px" }}>
        <BackLink href="/dashboard/proyectos" label="Volver a Proyectos" />
      </div>

      <EncabezadoPagina
        seccion="Proyectos"
        icono={Archive}
        titulo="Archivo histórico"
        descripcion="Repositorio y base de conocimiento de obras terminadas."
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
          No se pudo cargar el archivo histórico. Recarga la página para reintentar.
        </div>
      )}

      {/* KPIs SUPERIORES */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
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
              background: "color-mix(in srgb, var(--status-info) 12%, transparent)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Trophy size={24} color="var(--status-info)" />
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
              Obras Entregadas
            </p>
            <p
              style={{
                margin: 0,
                fontSize: "var(--tipo-titulo)",
                fontWeight: 700,
                color: "var(--text-primary)",
              }}
            >
              {totalEntregadas}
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
              Inversión Histórica Ejecutada
            </p>
            <p
              style={{
                margin: 0,
                fontSize: "var(--tipo-titulo)",
                fontWeight: 700,
                color: "var(--text-primary)",
              }}
            >
              {textoInversion}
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
              background: "color-mix(in srgb, var(--accent) 12%, transparent)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Archive size={24} color="var(--accent)" />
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
              Mandantes atendidos
            </p>
            <p
              style={{
                margin: 0,
                fontSize: "var(--tipo-titulo)",
                fontWeight: 700,
                color: "var(--text-primary)",
              }}
            >
              {mandantes}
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
          <input aria-label="Buscar en el archivo..."
            type="text"
            placeholder="Buscar en el archivo..."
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
          <Archive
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
            Archivo histórico vacío
          </p>
          <p
            style={{ color: "var(--text-muted)", fontSize: "var(--tipo-caption)", margin: 0 }}
          >
            Aún no hay obras que hayan finalizado su ciclo completo.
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
                opacity: 0.9,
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
                  background: "var(--bg-elevated)",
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
                      background: "color-mix(in srgb, var(--status-info) 12%, transparent)",
                      color: "var(--status-info)",
                      borderRadius: "4px",
                      fontSize: "var(--tipo-caption)",
                      fontWeight: 700,
                      textTransform: "uppercase",
                    }}
                  >
                    Entregado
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
                    color: "var(--text-secondary)",
                    fontSize: "var(--tipo-caption)",
                  }}
                >
                  <CalendarCheck size={14} color="var(--text-muted)" />
                  Término:{" "}
                  {item.fechaTermino ? formatFechaCL(item.fechaTermino) : "—"}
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
                  <DollarSign size={16} color="var(--status-info)" />{" "}
                  {item.presupuesto > 0 ? formatMoneda(item.presupuesto, item.moneda) : "Sin monto registrado"}
                </div>
              </div>

              <div
                style={{
                  padding: "16px 24px",
                  background: "var(--bg-elevated)",
                  borderTop: "1px solid var(--border-subtle)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "8px",
                }}
              >
                {/* El modal se monta en un portal pero sus eventos suben por React hasta la tarjeta: se cortan aquí para no abrir la ficha. */}
                <div role="presentation" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                  <ControlArchivarProyecto
                    proyectoId={item.id}
                    archivado
                    tamano="sm"
                    onCambio={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                  />
                </div>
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
                  Ver Ficha de Cierre <ChevronRight size={14} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
