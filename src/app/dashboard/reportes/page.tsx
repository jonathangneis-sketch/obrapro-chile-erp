"use client";
import { toast } from "sonner";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart2,
  Briefcase,
  Bell,
  ArrowRight,
  CheckCircle,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { db } from "@/lib/firebase";
import { collection, query, where, getCountFromServer } from "firebase/firestore";

const MODULES = [
  {
    href: "/dashboard/reportes/dashboard",
    icon: BarChart2,
    color: "#EC4899",
    bg: "rgba(236,72,153,0.08)",
    title: "Dashboard Ejecutivo",
    desc: "Vista consolidada de KPIs: avance, costo, RRHH, calidad y flujo de caja en un solo panel.",
    kpi: "Vista 360° de la empresa",
  },
];

// Solo mostramos estadísticas con una fuente de datos real detrás — un
// número fijo en "—" que nunca se conecta a nada es peor que no mostrarlo
// (ver auditoría de coherencia: parecía un dashboard roto).
export default function ReportesPage() {
  const { sesion, loading: authLoading } = useAuth();
  const [stats, setStats] = useState<{ proyectosActivos: number | null; alertasAbiertas: number | null }>({
    proyectosActivos: null,
    alertasAbiertas: null,
  });

  useEffect(() => {
    const orgId = sesion?.organizationId;
    if (!orgId) return;
    (async () => {
      try {
        const [proyectosSnap, alertasSnap] = await Promise.all([
          getCountFromServer(
            query(collection(db, "proyectos"), where("organizationId", "==", orgId)),
          ),
          getCountFromServer(
            query(collection(db, `alertas/${orgId}/items`), where("resuelta", "==", false)),
          ),
        ]);
        setStats({
          proyectosActivos: proyectosSnap.data().count,
          alertasAbiertas: alertasSnap.data().count,
        });
      } catch (err) {
        console.error("[ReportesPage] Error al cargar estadísticas:", err);
        toast.error("Ocurrió un error en la operación.");
      }
    })();
  }, [sesion?.organizationId]);

  const STATS = [
    {
      label: "Proyectos activos",
      value: stats.proyectosActivos === null ? "…" : String(stats.proyectosActivos),
      icon: Briefcase,
      color: "#EC4899",
    },
    {
      label: "Alertas abiertas",
      value: stats.alertasAbiertas === null ? "…" : String(stats.alertasAbiertas),
      icon: Bell,
      color: "#F59E0B",
    },
  ];

  return (
    <div
      style={{
        padding: "28px 32px",
        background: "transparent",
        minHeight: "100vh",
      }}
    >
      {/* Header */}
      <div style={{ marginBottom: "32px" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            marginBottom: "6px",
          }}
        >
          <div
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "10px",
              background: "linear-gradient(135deg, #EC4899, #BE185D)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <BarChart2 size={18} color="#fff" />
          </div>
          <h1
            style={{
              fontFamily: "Sora, sans-serif",
              fontSize: "22px",
              fontWeight: 800,
              color: "var(--text-primary)",
              margin: 0,
              letterSpacing: "-0.03em",
            }}
          >
            Reportes y Analytics
          </h1>
        </div>
        <p
          style={{
            color: "var(--text-secondary)",
            fontSize: "13px",
            margin: "0 0 0 48px",
            lineHeight: 1.5,
          }}
        >
          Dashboard ejecutivo, KPIs de obra y exportaciones para gerencia y
          mandante.
        </p>
      </div>

      {/* Stats */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "16px",
          marginBottom: "32px",
        }}
      >
        {STATS.map((s) => (
          <div
            key={s.label}
            style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--border-subtle)",
              borderRadius: "12px",
              padding: "16px 20px",
              display: "flex",
              alignItems: "center",
              gap: "14px",
            }}
          >
            <div
              style={{
                width: "38px",
                height: "38px",
                borderRadius: "10px",
                flexShrink: 0,
                background: `${s.color}18`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <s.icon size={17} color={s.color} />
            </div>
            <div>
              <div
                style={{
                  fontSize: "22px",
                  fontWeight: 800,
                  color: "var(--text-primary)",
                  lineHeight: 1,
                }}
              >
                {s.value}
              </div>
              <div
                style={{
                  fontSize: "10.5px",
                  color: "var(--text-muted)",
                  fontWeight: 600,
                  marginTop: "3px",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                }}
              >
                {s.label}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
          gap: "20px",
        }}
      >
        {MODULES.map((m) => (
          <Link key={m.href} href={m.href} style={{ textDecoration: "none" }}>
            <div
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
                borderRadius: "14px",
                padding: "22px 24px",
                transition: "box-shadow 0.15s, border-color 0.15s",
                cursor: "pointer",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLDivElement).style.boxShadow =
                  "0 4px 24px rgba(0,0,0,0.08)";
                (e.currentTarget as HTMLDivElement).style.borderColor =
                  m.color + "60";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLDivElement).style.boxShadow = "none";
                (e.currentTarget as HTMLDivElement).style.borderColor =
                  "var(--border-subtle)";
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "14px",
                }}
              >
                <div
                  style={{
                    width: "42px",
                    height: "42px",
                    borderRadius: "11px",
                    flexShrink: 0,
                    background: m.bg,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <m.icon size={20} color={m.color} />
                </div>
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      fontSize: "15px",
                      fontWeight: 700,
                      color: "var(--text-primary)",
                      marginBottom: "6px",
                    }}
                  >
                    {m.title}
                  </div>
                  <p
                    style={{
                      fontSize: "12px",
                      color: "var(--text-secondary)",
                      lineHeight: 1.5,
                      margin: "0 0 10px",
                    }}
                  >
                    {m.desc}
                  </p>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "10px",
                        fontWeight: 700,
                        color: m.color,
                        background: m.bg,
                        padding: "3px 8px",
                        borderRadius: "4px",
                        letterSpacing: "0.04em",
                      }}
                    >
                      {m.kpi}
                    </span>
                    <ArrowRight size={13} color="var(--text-muted)" />
                  </div>
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Footer */}
      <div
        style={{
          marginTop: "36px",
          padding: "16px 20px",
          background: "rgba(45,107,228,0.05)",
          border: "1px solid rgba(45,107,228,0.15)",
          borderRadius: "10px",
          display: "flex",
          gap: "12px",
          alignItems: "flex-start",
        }}
      >
        <CheckCircle
          size={15}
          color="#2D6BE4"
          style={{ flexShrink: 0, marginTop: "1px" }}
        />
        <p
          style={{
            fontSize: "12px",
            color: "var(--text-secondary)",
            lineHeight: 1.6,
            margin: 0,
          }}
        >
          Los reportes se generan en tiempo real a partir de los datos
          ingresados en todos los módulos. Exportación a PDF y Excel disponible
          en plan Pro.
        </p>
      </div>
    </div>
  );
}
