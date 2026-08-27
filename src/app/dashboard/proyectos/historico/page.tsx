"use client";
import { toast } from "sonner";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import {
  Search,
  MapPin,
  DollarSign,
  Building,
  ChevronRight,
  Archive,
  CalendarCheck,
  Trophy,
  ChevronLeft,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface Proyecto {
  id: string;
  nombre: string;
  tipo: string;
  cliente: string;
  direccion: string;
  comuna: string;
  region: string;
  presupuestoTotal: number;
  fechaInicio: string;
  fechaTermino: string;
  estado: string;
  avance: number;
  organizationId: string;
}

export default function HistoricoPage() {
  const { user, sesion } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<Proyecto[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");

    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        const projectRepo = new ProjectRepository();
        const docs = await projectRepo.listByOrganization(
          sesion.organizationId,
        );
        const historicoDocs = docs.filter(
          (d) => d.estado === "completado",
        );
        historicoDocs.sort(
          (a, b) =>
            new Date((b.fechaTermino as string) || 0).getTime() -
            new Date((a.fechaTermino as string) || 0).getTime(),
        );
        setItems(historicoDocs as unknown as Proyecto[]);
      } catch (error) {
        console.error("Error fetching proyectos", error);
        toast.error("Ocurrió un error en la operación.");
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion]);

  const filteredItems = items.filter((it) => {
    return (
      it.nombre.toLowerCase().includes(search.toLowerCase()) ||
      (it.cliente && it.cliente.toLowerCase().includes(search.toLowerCase()))
    );
  });

  // KPIs
  const totalEntregadas = items.length;
  const inversionTotal = items.reduce(
    (acc, curr) => acc + (curr.presupuestoTotal || 0),
    0,
  );

  const formatCLP = (val: number) =>
    val.toLocaleString("es-CL", {
      style: "currency",
      currency: "CLP",
      maximumFractionDigits: 0,
    });

  if (loading) {
    return (
      <div
        style={{
          padding: "24px",
          background: "transparent",
          minHeight: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
          Cargando archivo histórico...
        </p>
      </div>
    );
  }

  return (
    <div
      style={{ padding: "24px", background: "transparent", minHeight: "100vh" }}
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
        }}
      >
        <div>
          <h1
            style={{
              fontFamily: "Sora, sans-serif",
              fontSize: "28px",
              fontWeight: 700,
              color: "var(--text-primary)",
              margin: 0,
            }}
          >
            Archivo Histórico
          </h1>
          <p
            style={{
              color: "var(--text-secondary)",
              fontSize: "14px",
              marginTop: "4px",
            }}
          >
            Repositorio y base de conocimiento de obras terminadas.
          </p>
        </div>
      </div>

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
              background: "rgba(52, 152, 219, 0.1)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Trophy size={24} color="#3498db" />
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
              Obras Entregadas
            </p>
            <p
              style={{
                margin: 0,
                fontSize: "24px",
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
              background: "rgba(46, 204, 113, 0.1)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <DollarSign size={24} color="#2ecc71" />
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
              Inversión Histórica Ejecutada
            </p>
            <p
              style={{
                margin: 0,
                fontSize: "24px",
                fontWeight: 700,
                color: "var(--text-primary)",
              }}
            >
              {formatCLP(inversionTotal)}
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
              background: "rgba(142, 68, 173, 0.1)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Archive size={24} color="#8e44ad" />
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
              Documentos de Cierre
            </p>
            <p
              style={{
                margin: 0,
                fontSize: "24px",
                fontWeight: 700,
                color: "var(--text-primary)",
              }}
            >
              {totalEntregadas * 12}
            </p>
          </div>
        </div>
      </div>

      {/* FILTROS */}
      <div style={{ display: "flex", gap: "16px", marginBottom: "24px" }}>
        <div style={{ position: "relative", width: "300px" }}>
          <Search
            size={14}
            color="var(--text-muted)"
            style={{ position: "absolute", left: "12px", top: "11px" }}
          />
          <input
            type="text"
            placeholder="Buscar en el archivo..."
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
          <Archive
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
            Archivo histórico vacío
          </p>
          <p
            style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}
          >
            Aún no hay obras que hayan finalizado su ciclo completo.
          </p>
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(350px, 1fr))",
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
              onClick={() => router.push(`/dashboard/proyectos/${item.id}`)}
              onMouseEnter={(e) => {
                e.currentTarget.style.boxShadow = "0 8px 24px rgba(0,0,0,0.06)";
                e.currentTarget.style.opacity = "1";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.boxShadow = "none";
                e.currentTarget.style.opacity = "0.9";
              }}
            >
              <div
                style={{
                  padding: "20px",
                  borderBottom: "1px solid var(--border-subtle)",
                  background: "var(--bg-elevated)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    marginBottom: "12px",
                  }}
                >
                  <span
                    style={{
                      padding: "4px 8px",
                      background: "rgba(52, 152, 219, 0.1)",
                      color: "#3498db",
                      borderRadius: "4px",
                      fontSize: "11px",
                      fontWeight: 700,
                      textTransform: "uppercase",
                    }}
                  >
                    Entregado
                  </span>
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: 600,
                      color: "var(--text-muted)",
                      textTransform: "uppercase",
                    }}
                  >
                    {item.tipo}
                  </span>
                </div>
                <h3
                  style={{
                    fontSize: "18px",
                    fontWeight: 700,
                    color: "var(--text-primary)",
                    margin: "0 0 8px 0",
                    lineHeight: 1.2,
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
                  {item.comuna || ""}, {item.region || ""}
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    color: "var(--text-secondary)",
                    fontSize: "12px",
                  }}
                >
                  <CalendarCheck size={14} color="var(--text-muted)" />
                  Término:{" "}
                  {item.fechaTermino
                    ? new Date(item.fechaTermino).toLocaleDateString("es-CL")
                    : "-"}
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
                  <DollarSign size={16} color="#3498db" />{" "}
                  {formatCLP(item.presupuestoTotal)}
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
