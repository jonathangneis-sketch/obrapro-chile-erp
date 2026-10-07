"use client";
import { toast } from "sonner";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ProyectoRepository } from "@/lib/repositories/ProyectoRepository";
import { tramitesService } from "@/lib/services/tramitesService";
import { vistaProyecto, type VistaProyecto } from "@/lib/domain/proyectos/vistaProyecto";
import { calcularAvancesFisicos } from "@/lib/services/proyectoAvanceService";
import { formatMoneda, formatPorcentaje } from "@/lib/utils/formatoMoneda";
import {
  Search,
  MapPin,
  DollarSign,
  Building,
  ChevronRight,
  CheckCircle,
  AlertTriangle,
  ChevronLeft,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface ItemCierre extends VistaProyecto {
  avance: number | null;
  /** Trámites DOM sin aprobar; null si no se pudieron leer. */
  tramitesAbiertos: number | null;
}

const TINTE = (token: string) => `color-mix(in srgb, var(${token}) 12%, transparent)`;

export default function CierrePage() {
  const { user, sesion } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<ItemCierre[]>([]);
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
        const vistas = docs
          .map((d) => vistaProyecto(d as unknown as Record<string, unknown>))
          .filter((v) => v.fase === "recepcion");

        const avances = await calcularAvancesFisicos(vistas.map((v) => v.id));
        const conTramites = await Promise.all(
          vistas.map(async (v): Promise<ItemCierre> => {
            let abiertos: number | null = null;
            try {
              const tr = await tramitesService.listByProyecto(v.id);
              abiertos = tr.filter((t) => t.estado !== "aprobado").length;
            } catch {
              abiertos = null;
            }
            return { ...v, avance: avances.get(v.id) ?? v.avanceDoc, tramitesAbiertos: abiertos };
          }),
        );
        conTramites.sort((a, b) => a.nombre.localeCompare(b.nombre, "es-CL"));
        if (!cancelado) setItems(conTramites);
      } catch (err) {
        console.error("Error fetching proyectos", err);
        if (!cancelado) {
          setError(true);
          toast.error("No se pudieron cargar los proyectos en recepción.");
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

  // KPIs: todo sale de datos reales (no se inventan retenciones ni observaciones).
  const totalCierres = items.length;
  const tramitesLeidos = items.filter((i) => i.tramitesAbiertos !== null);
  const tramitesAbiertosTotal = tramitesLeidos.reduce((a, i) => a + (i.tramitesAbiertos ?? 0), 0);
  const monedas = new Set(items.map((i) => i.moneda));
  // Sumar UF con CLP no tiene sentido: solo se totaliza si hay una única moneda.
  const monedaUnica = monedas.size === 1 ? [...monedas][0] : null;
  const presupuestoTotal = items.reduce((a, i) => a + i.presupuesto, 0);

  const kpis = [
    {
      label: "Obras en Recepción",
      valor: String(totalCierres),
      icono: <CheckCircle size={24} color="var(--status-error)" />,
      tinte: TINTE("--status-error"),
    },
    {
      label: "Monto contratado en recepción",
      valor: totalCierres === 0 ? "—" : monedaUnica ? formatMoneda(presupuestoTotal, monedaUnica) : "Mixto UF/CLP",
      icono: <DollarSign size={24} color="var(--status-success)" />,
      tinte: TINTE("--status-success"),
    },
    {
      label: "Trámites DOM sin aprobar",
      valor: tramitesLeidos.length === 0 && totalCierres > 0 ? "—" : String(tramitesAbiertosTotal),
      icono: <AlertTriangle size={24} color="var(--status-warning)" />,
      tinte: TINTE("--status-warning"),
    },
  ];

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
          Cargando proyectos en recepción...
        </p>
      </div>
    );
  }

  return (
    <div style={{ padding: "24px", background: "transparent", minHeight: "100%" }}>
      {/* BACK BUTTON */}
      <div style={{ marginBottom: "16px" }}>
        <Link
          href="/dashboard/proyectos"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            color: "var(--text-secondary)",
            textDecoration: "none",
            fontSize: "14px",
            fontWeight: 500,
          }}
        >
          <ChevronLeft size={16} /> Volver a Proyectos
        </Link>
      </div>

      {/* HEADER */}
      <div style={{ marginBottom: "24px" }}>
        <h1
          style={{
            fontFamily: "Sora, sans-serif",
            fontSize: "28px",
            fontWeight: 700,
            color: "var(--text-primary)",
            margin: 0,
          }}
        >
          Proyectos en Cierre
        </h1>
        <p style={{ color: "var(--text-secondary)", fontSize: "14px", marginTop: "4px" }}>
          Obras en etapa de recepción municipal, observaciones y liquidación.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            marginBottom: "20px",
            padding: "12px 16px",
            borderRadius: "10px",
            border: "1px solid var(--status-error)",
            background: TINTE("--status-error"),
            color: "var(--status-error)",
            fontSize: "13px",
          }}
        >
          No se pudieron cargar los proyectos. Recarga la página para reintentar.
        </div>
      )}

      {/* KPIs SUPERIORES */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
          gap: "20px",
          marginBottom: "32px",
        }}
      >
        {kpis.map((k) => (
          <div
            key={k.label}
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
                flexShrink: 0,
                borderRadius: "10px",
                background: k.tinte,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {k.icono}
            </div>
            <div style={{ minWidth: 0 }}>
              <p
                style={{
                  margin: 0,
                  fontSize: "12px",
                  color: "var(--text-secondary)",
                  fontWeight: 600,
                  textTransform: "uppercase",
                }}
              >
                {k.label}
              </p>
              <p style={{ margin: 0, fontSize: "24px", fontWeight: 700, color: "var(--text-primary)" }}>
                {k.valor}
              </p>
            </div>
          </div>
        ))}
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
            placeholder="Buscar obra o mandante..."
            aria-label="Buscar obra o mandante"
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
            border: "1px dashed var(--border-default)",
            borderRadius: "12px",
          }}
        >
          <CheckCircle size={48} color="var(--text-muted)" style={{ margin: "0 auto 16px" }} />
          <p style={{ color: "var(--text-primary)", fontSize: "16px", fontWeight: 600, margin: "0 0 8px 0" }}>
            {items.length > 0 ? "Ninguna obra coincide con la búsqueda" : "No hay proyectos en fase de cierre"}
          </p>
          <p style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}>
            {items.length > 0
              ? "Prueba con otro nombre u otro mandante."
              : "Actualmente no hay obras en proceso de recepción o liquidación."}
          </p>
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 340px), 1fr))",
            gap: "24px",
          }}
        >
          {filteredItems.map((item) => (
            <div
              key={item.id}
              role="link"
              tabIndex={0}
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
                borderRadius: "12px",
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
                transition: "box-shadow 0.2s",
                cursor: "pointer",
              }}
              onClick={() => router.push(`/dashboard/proyectos/${item.id}/resumen`)}
              onKeyDown={(e) => {
                if (e.key === "Enter") router.push(`/dashboard/proyectos/${item.id}/resumen`);
              }}
            >
              <div style={{ padding: "20px", borderBottom: "1px solid var(--border-subtle)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "8px", marginBottom: "12px" }}>
                  <span
                    style={{
                      padding: "4px 8px",
                      background: TINTE("--status-error"),
                      color: "var(--status-error)",
                      borderRadius: "4px",
                      fontSize: "11px",
                      fontWeight: 700,
                      textTransform: "uppercase",
                    }}
                  >
                    {item.etiquetaFase}
                  </span>
                  {item.codigo && (
                    <span style={{ fontSize: "11px", fontWeight: 600, color: "var(--text-muted)" }}>{item.codigo}</span>
                  )}
                </div>
                <h3 style={{ fontSize: "18px", fontWeight: 700, color: "var(--text-primary)", margin: "0 0 8px 0", lineHeight: 1.2, overflowWrap: "anywhere" }}>
                  {item.nombre}
                </h3>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--text-secondary)", fontSize: "13px" }}>
                  <Building size={14} color="var(--primary)" /> {item.cliente || "Sin cliente"}
                </div>
              </div>

              <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px", flexGrow: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--text-secondary)", fontSize: "12px" }}>
                  <MapPin size={14} color="var(--text-muted)" />
                  {[item.comuna, item.region].filter(Boolean).join(", ") || "Sin ubicación"}
                </div>
                <Fila etiqueta="Monto contratado" valor={formatMoneda(item.presupuesto, item.moneda)} />
                <Fila
                  etiqueta="Avance físico"
                  valor={item.avance === null ? "—" : formatPorcentaje(item.avance)}
                />
                <Fila
                  etiqueta="Trámites DOM sin aprobar"
                  valor={item.tramitesAbiertos === null ? "—" : String(item.tramitesAbiertos)}
                />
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
                <Link
                  href={`/dashboard/proyectos/${item.id}/permisos`}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "4px",
                    color: "var(--primary)",
                    fontSize: "13px",
                    fontWeight: 600,
                    textDecoration: "none",
                  }}
                >
                  Gestionar Recepción <ChevronRight size={14} />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Fila({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: "4px 12px",
        paddingTop: "8px",
        borderTop: "1px dashed var(--border-subtle)",
      }}
    >
      <span style={{ color: "var(--text-secondary)", fontSize: "12px" }}>{etiqueta}</span>
      <span style={{ color: "var(--text-primary)", fontSize: "13px", fontWeight: 600 }}>{valor}</span>
    </div>
  );
}
