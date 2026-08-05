"use client";
import { toast } from "sonner";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import { SubcontratoRepository } from "@/lib/repositories/SubcontratoRepo";
import type { Trabajador } from "@/types/rrhh";
import type { Subcontrato } from "@/types/subcontratos";

/** Forma que esta vista de reportes consume del proyecto — subconjunto
 * suelto de ProjectRecord (cuyo índice es `unknown`) para no encadenar
 * casts en cada acceso de campo. */
interface ProyectoDashboard {
  id: string;
  nombre: string;
  tipo?: string;
  cliente?: string;
  estado?: string;
  presupuesto?: number;
  presupuestoTotal?: number;
  avance?: number;
  avanceFisico?: number;
  fechaTermino?: string;
}

// Formatters
const formatCLP = (amount: number) => {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(amount || 0);
};

const formatDate = (dateStr: string) => {
  if (!dateStr) return "N/A";
  try {
    return new Date(dateStr + "T00:00:00").toLocaleDateString("es-CL");
  } catch {
    return dateStr;
  }
};

const isUpcoming = (dateStr: string) => {
  if (!dateStr) return false;
  try {
    const d = new Date(dateStr + "T00:00:00");
    const now = new Date();
    const diffTime = d.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 30;
  } catch {
    return false;
  }
};

export default function DashboardReportesPage() {
  const { sesion, loading: authLoading , isAnonymous } = useAuth();
  const [loading, setLoading] = useState(true);

  const [proyectos, setProyectos] = useState<ProyectoDashboard[]>([]);
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [subcontratos, setSubcontratos] = useState<Subcontrato[]>([]);

  useEffect(() => {
    if (!sesion?.organizationId || isAnonymous) return;

    const fetchData = async () => {
      try {
        setLoading(true);
        const orgId = sesion.organizationId;

        // Fetch Proyectos
        const projectRepo = new ProjectRepository();
        const pData = await projectRepo.listByOrganization(orgId);

        // Fetch Trabajadores
        const tData = await RRHHDocumentosRepository.listTrabajadores(orgId);

        // Fetch Subcontratos
        const subcontratoRepo = new SubcontratoRepository();
        const sData = await subcontratoRepo.listByOrganizationFlat(orgId);

        setProyectos(pData as unknown as ProyectoDashboard[]);
        setTrabajadores(tData);
        setSubcontratos(sData);
      } catch (error) {
        console.error("Error al cargar los datos del dashboard", error);
        toast.error("Ocurrió un error en la operación.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [sesion?.organizationId, isAnonymous]);

  if (loading) {
    return (
      <div
        style={{
          padding: "2rem",
          backgroundColor: "var(--bg-base)",
          minHeight: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <p style={{ color: "var(--text-muted)" }}>
          Cargando métricas de la empresa...
        </p>
      </div>
    );
  }

  // KPI Computations
  const activosProyectos = proyectos.filter(
    (p) => (p.estado || "").toLowerCase() === "activo",
  );
  const presuTotal = activosProyectos.reduce(
    (acc, p) => acc + (Number(p.presupuestoTotal || p.presupuesto) || 0),
    0,
  );
  const trabActivos = trabajadores.filter(
    (t) => (t.estado || "").toLowerCase() === "activo",
  ).length;
  // El dominio Subcontrato no rastrea "estado" ni "avance" (ver
  // abastecimiento/subcontratos/page.tsx) — "vigente" se deriva de los
  // certificados legales reales (F30/F30-1), no de un campo inventado.
  const subVigentes = subcontratos.filter(
    (s) => s.tieneF30AlDia && s.tieneF30_1AlDia,
  ).length;

  // Alerts Computations — riesgo real de Responsabilidad Solidaria (Ley
  // 20.123), no un umbral de "avance" que el dominio no registra.
  const alertSubcontratos = subcontratos.filter(
    (s) => !s.tieneF30AlDia || !s.tieneF30_1AlDia,
  );
  const alertProyectos = proyectos.filter(
    (p) =>
      isUpcoming(p.fechaTermino || "") &&
      (p.estado || "").toLowerCase() !== "terminado" &&
      (p.estado || "").toLowerCase() !== "finalizado",
  );

  // Badge Helper
  const getProyBadgeColor = (estado: string) => {
    const e = (estado || "").toLowerCase();
    if (e === "activo") return "var(--status-success)";
    if (e === "pausado") return "var(--status-warning)";
    if (e === "terminado") return "var(--primary)";
    return "var(--text-muted)"; // borrador u otro
  };

  return (
    <div
      style={{
        padding: "2rem",
        backgroundColor: "var(--bg-base)",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        gap: "2.5rem",
        color: "var(--text-primary)",
      }}
    >
      {/* Header */}
      <div>
        <h1
          style={{
            fontSize: "1.75rem",
            fontWeight: "bold",
            margin: "0 0 0.5rem 0",
          }}
        >
          Centro de Reportes
        </h1>
        <p style={{ color: "var(--text-secondary)", margin: 0 }}>
          Métricas consolidadas en tiempo real
        </p>
      </div>

      {/* SECCIÓN 1 — KPI Cards */}
      <section>
        <h2
          style={{
            fontSize: "1.125rem",
            fontWeight: 600,
            margin: "0 0 1rem 0",
            color: "var(--text-primary)",
            borderBottom: "1px solid var(--border-subtle)",
            paddingBottom: "0.5rem",
          }}
        >
          Resumen Ejecutivo
        </h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: "1rem",
          }}
        >
          <div
            style={{
              backgroundColor: "var(--bg-surface)",
              padding: "1.5rem",
              borderRadius: "0.75rem",
              border: "1px solid var(--border-default)",
            }}
          >
            <p
              style={{
                color: "var(--text-secondary)",
                fontSize: "0.875rem",
                margin: "0 0 0.5rem 0",
              }}
            >
              Proyectos Activos
            </p>
            <p style={{ fontSize: "1.75rem", fontWeight: "bold", margin: 0 }}>
              {activosProyectos.length}
            </p>
          </div>
          <div
            style={{
              backgroundColor: "var(--bg-surface)",
              padding: "1.5rem",
              borderRadius: "0.75rem",
              border: "1px solid var(--border-default)",
            }}
          >
            <p
              style={{
                color: "var(--text-secondary)",
                fontSize: "0.875rem",
                margin: "0 0 0.5rem 0",
              }}
            >
              Ppto. Comprometido (Activos)
            </p>
            <p
              style={{
                fontSize: "1.75rem",
                fontWeight: "bold",
                margin: 0,
                color: "var(--primary)",
              }}
            >
              {formatCLP(presuTotal)}
            </p>
          </div>
          <div
            style={{
              backgroundColor: "var(--bg-surface)",
              padding: "1.5rem",
              borderRadius: "0.75rem",
              border: "1px solid var(--border-default)",
            }}
          >
            <p
              style={{
                color: "var(--text-secondary)",
                fontSize: "0.875rem",
                margin: "0 0 0.5rem 0",
              }}
            >
              Trabajadores Activos
            </p>
            <p style={{ fontSize: "1.75rem", fontWeight: "bold", margin: 0 }}>
              {trabActivos}
            </p>
          </div>
          <div
            style={{
              backgroundColor: "var(--bg-surface)",
              padding: "1.5rem",
              borderRadius: "0.75rem",
              border: "1px solid var(--border-default)",
            }}
          >
            <p
              style={{
                color: "var(--text-secondary)",
                fontSize: "0.875rem",
                margin: "0 0 0.5rem 0",
              }}
            >
              Subcontratos Vigentes
            </p>
            <p style={{ fontSize: "1.75rem", fontWeight: "bold", margin: 0 }}>
              {subVigentes}
            </p>
          </div>
        </div>
      </section>

      {/* SECCIÓN 2 — Tabla "Estado de Proyectos" */}
      <section>
        <h2
          style={{
            fontSize: "1.125rem",
            fontWeight: 600,
            margin: "0 0 1rem 0",
            color: "var(--text-primary)",
            borderBottom: "1px solid var(--border-subtle)",
            paddingBottom: "0.5rem",
          }}
        >
          Estado de Proyectos
        </h2>
        <div
          style={{
            backgroundColor: "var(--bg-surface)",
            borderRadius: "0.75rem",
            border: "1px solid var(--border-default)",
            overflowX: "auto",
          }}
        >
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              textAlign: "left",
            }}
          >
            <thead>
              <tr
                style={{
                  borderBottom: "1px solid var(--border-default)",
                  backgroundColor: "var(--bg-elevated)",
                }}
              >
                <th
                  style={{
                    padding: "1rem",
                    color: "var(--text-secondary)",
                    fontWeight: 600,
                    fontSize: "0.875rem",
                  }}
                >
                  Nombre
                </th>
                <th
                  style={{
                    padding: "1rem",
                    color: "var(--text-secondary)",
                    fontWeight: 600,
                    fontSize: "0.875rem",
                  }}
                >
                  Tipo
                </th>
                <th
                  style={{
                    padding: "1rem",
                    color: "var(--text-secondary)",
                    fontWeight: 600,
                    fontSize: "0.875rem",
                  }}
                >
                  Cliente
                </th>
                <th
                  style={{
                    padding: "1rem",
                    color: "var(--text-secondary)",
                    fontWeight: 600,
                    fontSize: "0.875rem",
                  }}
                >
                  Presupuesto
                </th>
                <th
                  style={{
                    padding: "1rem",
                    color: "var(--text-secondary)",
                    fontWeight: 600,
                    fontSize: "0.875rem",
                    minWidth: "150px",
                  }}
                >
                  Avance %
                </th>
                <th
                  style={{
                    padding: "1rem",
                    color: "var(--text-secondary)",
                    fontWeight: 600,
                    fontSize: "0.875rem",
                  }}
                >
                  Estado
                </th>
              </tr>
            </thead>
            <tbody>
              {proyectos.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    style={{
                      padding: "1rem",
                      textAlign: "center",
                      color: "var(--text-muted)",
                    }}
                  >
                    No hay proyectos
                  </td>
                </tr>
              ) : (
                proyectos.map((p) => {
                  const avance = Number(p.avance || p.avanceFisico || 0);
                  return (
                    <tr
                      key={p.id}
                      style={{ borderBottom: "1px solid var(--border-subtle)" }}
                    >
                      <td
                        style={{
                          padding: "1rem",
                          fontSize: "0.875rem",
                          fontWeight: 500,
                        }}
                      >
                        {p.nombre}
                      </td>
                      <td
                        style={{
                          padding: "1rem",
                          fontSize: "0.875rem",
                          color: "var(--text-secondary)",
                        }}
                      >
                        {p.tipo || "N/A"}
                      </td>
                      <td style={{ padding: "1rem", fontSize: "0.875rem" }}>
                        {p.cliente || "N/A"}
                      </td>
                      <td style={{ padding: "1rem", fontSize: "0.875rem" }}>
                        {formatCLP(p.presupuestoTotal || p.presupuesto || 0)}
                      </td>
                      <td style={{ padding: "1rem", fontSize: "0.875rem" }}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "0.5rem",
                          }}
                        >
                          <div
                            style={{
                              flex: 1,
                              height: "6px",
                              backgroundColor: "var(--bg-elevated)",
                              borderRadius: "3px",
                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                height: "100%",
                                width: `${avance}%`,
                                backgroundColor: "var(--primary)",
                              }}
                            ></div>
                          </div>
                          <span
                            style={{ minWidth: "30px", textAlign: "right" }}
                          >
                            {avance}%
                          </span>
                        </div>
                      </td>
                      <td style={{ padding: "1rem", fontSize: "0.875rem" }}>
                        <span
                          style={{
                            padding: "0.25rem 0.5rem",
                            borderRadius: "9999px",
                            fontSize: "0.75rem",
                            fontWeight: 600,
                            border: `1px solid ${getProyBadgeColor(p.estado || "")}`,
                            color: getProyBadgeColor(p.estado || ""),
                          }}
                        >
                          {p.estado || "Desconocido"}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: "2rem",
        }}
      >
        {/* SECCIÓN 3 — Tabla "Fuerza Laboral" */}
        <section style={{ flex: 2, minWidth: "300px" }}>
          <h2
            style={{
              fontSize: "1.125rem",
              fontWeight: 600,
              margin: "0 0 1rem 0",
              color: "var(--text-primary)",
              borderBottom: "1px solid var(--border-subtle)",
              paddingBottom: "0.5rem",
            }}
          >
            Fuerza Laboral (Top 10)
          </h2>
          <div
            style={{
              backgroundColor: "var(--bg-surface)",
              borderRadius: "0.75rem",
              border: "1px solid var(--border-default)",
              overflowX: "auto",
            }}
          >
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                textAlign: "left",
              }}
            >
              <thead>
                <tr
                  style={{
                    borderBottom: "1px solid var(--border-default)",
                    backgroundColor: "var(--bg-elevated)",
                  }}
                >
                  <th
                    style={{
                      padding: "0.75rem 1rem",
                      color: "var(--text-secondary)",
                      fontWeight: 600,
                      fontSize: "0.875rem",
                    }}
                  >
                    Nombre
                  </th>
                  <th
                    style={{
                      padding: "0.75rem 1rem",
                      color: "var(--text-secondary)",
                      fontWeight: 600,
                      fontSize: "0.875rem",
                    }}
                  >
                    RUT
                  </th>
                  <th
                    style={{
                      padding: "0.75rem 1rem",
                      color: "var(--text-secondary)",
                      fontWeight: 600,
                      fontSize: "0.875rem",
                    }}
                  >
                    Cargo
                  </th>
                  <th
                    style={{
                      padding: "0.75rem 1rem",
                      color: "var(--text-secondary)",
                      fontWeight: 600,
                      fontSize: "0.875rem",
                    }}
                  >
                    Sueldo Base
                  </th>
                  <th
                    style={{
                      padding: "0.75rem 1rem",
                      color: "var(--text-secondary)",
                      fontWeight: 600,
                      fontSize: "0.875rem",
                    }}
                  >
                    Estado
                  </th>
                </tr>
              </thead>
              <tbody>
                {trabajadores.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      style={{
                        padding: "1rem",
                        textAlign: "center",
                        color: "var(--text-muted)",
                      }}
                    >
                      No hay trabajadores
                    </td>
                  </tr>
                ) : (
                  trabajadores.slice(0, 10).map((t) => (
                    <tr
                      key={t.id}
                      style={{ borderBottom: "1px solid var(--border-subtle)" }}
                    >
                      <td
                        style={{
                          padding: "0.75rem 1rem",
                          fontSize: "0.875rem",
                          fontWeight: 500,
                        }}
                      >
                        {`${t.nombres} ${t.apellidos}`.trim()}
                      </td>
                      <td
                        style={{
                          padding: "0.75rem 1rem",
                          fontSize: "0.875rem",
                          color: "var(--text-secondary)",
                        }}
                      >
                        {t.rut || "N/A"}
                      </td>
                      <td
                        style={{
                          padding: "0.75rem 1rem",
                          fontSize: "0.875rem",
                        }}
                      >
                        {t.cargoId || "N/A"}
                      </td>
                      <td
                        style={{
                          padding: "0.75rem 1rem",
                          fontSize: "0.875rem",
                        }}
                      >
                        {formatCLP(t.sueldoBase)}
                      </td>
                      <td
                        style={{
                          padding: "0.75rem 1rem",
                          fontSize: "0.875rem",
                        }}
                      >
                        <span
                          style={{
                            color:
                              (t.estado || "").toLowerCase() === "activo"
                                ? "var(--status-success)"
                                : "var(--text-muted)",
                          }}
                        >
                          {t.estado || "N/A"}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* SECCIÓN 4 — Card "Alertas Financieras" */}
        <section style={{ flex: 1, minWidth: "300px" }}>
          <h2
            style={{
              fontSize: "1.125rem",
              fontWeight: 600,
              margin: "0 0 1rem 0",
              color: "var(--text-primary)",
              borderBottom: "1px solid var(--border-subtle)",
              paddingBottom: "0.5rem",
            }}
          >
            Alertas Financieras y Operativas
          </h2>
          <div
            style={{
              backgroundColor: "var(--bg-surface)",
              padding: "1.5rem",
              borderRadius: "0.75rem",
              border: "1px solid var(--border-default)",
              display: "flex",
              flexDirection: "column",
              gap: "1rem",
            }}
          >
            {alertSubcontratos.length === 0 && alertProyectos.length === 0 ? (
              <div
                style={{
                  padding: "1rem",
                  backgroundColor: "rgba(0, 128, 0, 0.05)",
                  border: "1px solid var(--status-success)",
                  borderRadius: "0.5rem",
                  color: "var(--status-success)",
                  textAlign: "center",
                  fontWeight: 500,
                }}
              >
                Sin alertas activas
              </div>
            ) : (
              <>
                {alertSubcontratos.map((s) => (
                  <div
                    key={s.id}
                    style={{
                      padding: "1rem",
                      backgroundColor: "var(--bg-elevated)",
                      borderRadius: "0.5rem",
                      borderLeft: "4px solid var(--status-warning)",
                    }}
                  >
                    <p
                      style={{
                        margin: "0 0 0.25rem 0",
                        fontWeight: 600,
                        fontSize: "0.875rem",
                        color: "var(--text-primary)",
                      }}
                    >
                      Certificados Laborales Pendientes
                    </p>
                    <p
                      style={{
                        margin: 0,
                        fontSize: "0.875rem",
                        color: "var(--text-secondary)",
                      }}
                    >
                      Subcontrato: <strong>{s.razonSocial}</strong> con
                      F30/F30-1 vencido — riesgo de Responsabilidad Solidaria
                      (Ley 20.123).
                    </p>
                  </div>
                ))}

                {alertProyectos.map((p) => (
                  <div
                    key={p.id}
                    style={{
                      padding: "1rem",
                      backgroundColor: "var(--bg-elevated)",
                      borderRadius: "0.5rem",
                      borderLeft: "4px solid var(--status-error)",
                    }}
                  >
                    <p
                      style={{
                        margin: "0 0 0.25rem 0",
                        fontWeight: 600,
                        fontSize: "0.875rem",
                        color: "var(--text-primary)",
                      }}
                    >
                      Fecha de Término Próxima
                    </p>
                    <p
                      style={{
                        margin: 0,
                        fontSize: "0.875rem",
                        color: "var(--text-secondary)",
                      }}
                    >
                      Proyecto: <strong>{p.nombre}</strong> (Cierre estipulado:{" "}
                      {formatDate(p.fechaTermino || "")})
                    </p>
                  </div>
                ))}
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
