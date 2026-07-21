"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import {
  Plus,
  CalendarDays,
  CheckCircle,
  XCircle,
  Clock,
  User,
} from "lucide-react";
import { toast, Toaster } from "sonner";

interface SolicitudVacaciones {
  id: string;
  trabajadorId: string;
  trabajadorNombre: string;
  rut: string;
  fechaInicio: string;
  fechaTermino: string;
  diasHabiles: number;
  estado: "Solicitado" | "Aprobado" | "Rechazado";
  organizationId: string;
}

interface TrabajadorOption {
  id: string;
  nombre: string;
  rut: string;
  fechaIngreso?: string;
}

export default function VacacionesPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<SolicitudVacaciones[]>([]);
  const [trabajadores, setTrabajadores] = useState<TrabajadorOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<Partial<SolicitudVacaciones>>({
    trabajadorId: "",
    trabajadorNombre: "",
    rut: "",
    fechaInicio: "",
    fechaTermino: "",
    diasHabiles: 0,
    estado: "Solicitado",
  });

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");

    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        const orgId = sesion.organizationId;
        const docs =
          await RRHHDocumentosRepository.listVacaciones<SolicitudVacaciones>(
            orgId,
          );
        docs.sort(
          (a, b) =>
            new Date(b.fechaInicio).getTime() -
            new Date(a.fechaInicio).getTime(),
        );
        setItems(docs);

        const activos =
          await RRHHDocumentosRepository.listTrabajadoresActivos(orgId);
        setTrabajadores(
          activos.map((t) => ({
            id: t.id,
            nombre: `${t.nombres} ${t.apellidos}`.trim(),
            rut: t.rut,
            fechaIngreso: t.fechaIngreso
              ? t.fechaIngreso.toDate().toISOString().split("T")[0]
              : "",
          })),
        );
      } catch (error) { 
        toast.error("Ocurrió un error inesperado en la operación.");
        console.error(error);

        console.error("Error fetching vacaciones", error);
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion]);

  useEffect(() => {
    if (formData.fechaInicio && formData.fechaTermino) {
      const fInicio = new Date(formData.fechaInicio + "T12:00:00Z");
      const fTermino = new Date(formData.fechaTermino + "T12:00:00Z");

      if (fInicio <= fTermino) {
        let dias = 0;
        const curr = new Date(fInicio);
        while (curr <= fTermino) {
          if (curr.getDay() !== 0) {
            // Excluir domingo (0), sábado sí cuenta
            dias++;
          }
          curr.setDate(curr.getDate() + 1);
        }
        setFormData((prev) => ({ ...prev, diasHabiles: dias }));
      } else {
        setFormData((prev) => ({ ...prev, diasHabiles: 0 }));
      }
    }
  }, [formData.fechaInicio, formData.fechaTermino]);

  const handleTrabajadorSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = e.target.value;
    const trab = trabajadores.find((t) => t.id === id);
    if (trab) {
      setFormData((prev) => ({
        ...prev,
        trabajadorId: id,
        trabajadorNombre: trab.nombre,
        rut: trab.rut,
      }));
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === "diasHabiles" ? Number(value) : value,
    }));
  };

  const selectedTrabajador = trabajadores.find(
    (t) => t.id === formData.trabajadorId,
  );
  let diasProporcionales = 0;
  let diasUsados = 0;
  let diasDisponibles = 0;

  if (selectedTrabajador && selectedTrabajador.fechaIngreso) {
    const start = new Date(selectedTrabajador.fechaIngreso + "T12:00:00Z");
    const now = new Date();

    let months =
      (now.getFullYear() - start.getFullYear()) * 12 +
      now.getMonth() -
      start.getMonth();
    if (now.getDate() < start.getDate()) {
      months--;
    }
    months = Math.max(0, months);

    diasProporcionales = Math.floor(months * 1.25);
    diasUsados = items
      .filter(
        (it) =>
          it.trabajadorId === formData.trabajadorId && it.estado === "Aprobado",
      )
      .reduce((acc, curr) => acc + (curr.diasHabiles || 0), 0);

    diasDisponibles = diasProporcionales - diasUsados;
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;

    if (formData.diasHabiles && formData.diasHabiles > diasDisponibles) {
      toast.error("Sin saldo de vacaciones suficiente");
      return;
    }

    setSaving(true);
    try {
      const id = await RRHHDocumentosRepository.crearSolicitudVacaciones(
        sesion.organizationId,
        formData,
      );
      setItems([
        {
          id,
          ...formData,
          organizationId: sesion.organizationId,
        } as SolicitudVacaciones,
        ...items,
      ]);
      setShowForm(false);
      setFormData({
        trabajadorId: "",
        trabajadorNombre: "",
        rut: "",
        fechaInicio: "",
        fechaTermino: "",
        diasHabiles: 0,
        estado: "Solicitado",
      });
      toast.success("Solicitud ingresada correctamente");
    } catch (error) { 
        toast.error("Ocurrió un error inesperado en la operación.");
        console.error(error);

      console.error("Error guardando vacaciones", error);
      toast.error("Error al guardar la solicitud");
    } finally {
      setSaving(false);
    }
  };

  const updateEstado = async (
    id: string,
    nuevoEstado: "Aprobado" | "Rechazado",
  ) => {
    if (!sesion?.organizationId) return;
    try {
      await RRHHDocumentosRepository.actualizarEstadoVacaciones(
        id,
        nuevoEstado,
      );
      setItems(
        items.map((it) => (it.id === id ? { ...it, estado: nuevoEstado } : it)),
      );
      toast.success(`Solicitud ${nuevoEstado.toLowerCase()}`);
    } catch (error) { 
        toast.error("Ocurrió un error inesperado en la operación.");
        console.error(error);

      console.error("Error actualizando estado", error);
      toast.error("Error al actualizar el estado");
    }
  };

  const inputStyle = {
    width: "100%",
    padding: "8px 12px",
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    borderRadius: "6px",
    color: "var(--text-primary)",
    fontSize: "13px",
    outline: "none",
  };

  const labelStyle = {
    display: "block",
    marginBottom: "6px",
    fontSize: "11px",
    fontWeight: 600,
    color: "var(--text-secondary)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
  };

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
          Cargando control de vacaciones...
        </p>
      </div>
    );
  }

  return (
    <div style={{ padding: "40px 48px 80px", minHeight: "100vh" }}>
      <Toaster position="top-right" />
      <div
        style={{
          marginBottom: "40px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          flexWrap: "wrap",
          gap: "20px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "16px",
              background: "rgba(255,107,43,0.1)",
              border: "1px solid rgba(255,107,43,0.2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <CalendarDays size={22} color="var(--accent)" />
          </div>
          <div>
            <h1
              style={{
                fontSize: "30px",
                fontWeight: 900,
                color: "var(--text-primary)",
                letterSpacing: "-0.03em",
                margin: 0,
              }}
            >
              Vacaciones y Permisos
            </h1>
            <p
              style={{
                color: "var(--text-secondary)",
                fontSize: "13px",
                margin: "4px 0 0 0",
              }}
            >
              Solicitudes · Saldo proporcional · Ley 16.744
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowForm(!showForm)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            background: "var(--primary)",
            color: "#ffffff",
            border: "none",
            borderRadius: "999px",
            padding: "10px 22px",
            fontSize: "13px",
            fontWeight: 700,
            cursor: "pointer",
            boxShadow: "0 4px 16px rgba(45,107,228,0.3)",
          }}
        >
          <Plus size={16} />
          Nueva Solicitud
        </button>
      </div>

      {showForm && (
        <div style={{ marginBottom: "24px" }}>
          {selectedTrabajador && selectedTrabajador.fechaIngreso && (
            <div
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-default)",
                borderRadius: "12px",
                padding: "16px",
                marginBottom: "16px",
                display: "flex",
                gap: "32px",
                flexWrap: "wrap",
              }}
            >
              <div>
                <p
                  style={{
                    fontSize: "11px",
                    color: "var(--text-secondary)",
                    textTransform: "uppercase",
                    fontWeight: 600,
                    marginBottom: "4px",
                  }}
                >
                  Derecho a Vacaciones
                </p>
                <p
                  style={{
                    fontSize: "13px",
                    color: "var(--text-primary)",
                    margin: 0,
                  }}
                >
                  Desde{" "}
                  {new Date(
                    selectedTrabajador.fechaIngreso + "T12:00:00Z",
                  ).toLocaleDateString("es-CL")}
                </p>
              </div>
              <div
                style={{ width: "1px", background: "var(--border-subtle)" }}
              ></div>
              <div>
                <p
                  style={{
                    fontSize: "11px",
                    color: "var(--text-secondary)",
                    textTransform: "uppercase",
                    fontWeight: 600,
                    marginBottom: "4px",
                  }}
                >
                  Días Proporcionales
                </p>
                <p
                  style={{
                    fontSize: "20px",
                    fontWeight: 700,
                    color: "var(--text-primary)",
                    margin: 0,
                  }}
                >
                  {diasProporcionales}
                </p>
              </div>
              <div>
                <p
                  style={{
                    fontSize: "11px",
                    color: "var(--text-secondary)",
                    textTransform: "uppercase",
                    fontWeight: 600,
                    marginBottom: "4px",
                  }}
                >
                  Días Usados
                </p>
                <p
                  style={{
                    fontSize: "20px",
                    fontWeight: 700,
                    color: "var(--status-error)",
                    margin: 0,
                  }}
                >
                  {diasUsados}
                </p>
              </div>
              <div>
                <p
                  style={{
                    fontSize: "11px",
                    color: "var(--text-secondary)",
                    textTransform: "uppercase",
                    fontWeight: 600,
                    marginBottom: "4px",
                  }}
                >
                  Días Disponibles
                </p>
                <p
                  style={{
                    fontSize: "20px",
                    fontWeight: 700,
                    color: "var(--status-success)",
                    margin: 0,
                  }}
                >
                  {diasDisponibles}
                </p>
              </div>
            </div>
          )}

          <form
            onSubmit={handleSave}
            style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--border-default)",
              borderRadius: "12px",
              padding: "24px",
            }}
          >
            <h2
              style={{
                fontSize: "16px",
                fontWeight: 600,
                color: "var(--text-primary)",
                margin: "0 0 20px 0",
              }}
            >
              Registrar Solicitud / Comprobante Feriado
            </h2>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                gap: "20px",
                marginBottom: "20px",
              }}
            >
              <div style={{ gridColumn: "span 2" }}>
                <label style={labelStyle}>Trabajador</label>
                <select
                  name="trabajadorId"
                  value={formData.trabajadorId}
                  onChange={handleTrabajadorSelect}
                  style={inputStyle}
                  required
                >
                  <option value="" disabled>
                    Seleccione un trabajador...
                  </option>
                  {trabajadores.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nombre} ({t.rut})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Cantidad Días Hábiles</label>
                <input
                  type="number"
                  name="diasHabiles"
                  value={formData.diasHabiles}
                  onChange={handleChange}
                  style={inputStyle}
                  required
                  min="1"
                  max="50"
                />
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                gap: "20px",
                marginBottom: "20px",
              }}
            >
              <div>
                <label style={labelStyle}>Primer Día de Vacaciones</label>
                <input
                  type="date"
                  name="fechaInicio"
                  value={formData.fechaInicio}
                  onChange={handleChange}
                  style={inputStyle}
                  required
                />
              </div>
              <div>
                <label style={labelStyle}>Último Día de Vacaciones</label>
                <input
                  type="date"
                  name="fechaTermino"
                  value={formData.fechaTermino}
                  onChange={handleChange}
                  style={inputStyle}
                  required
                />
              </div>
              <div>
                <label style={labelStyle}>Estado de Aprobación</label>
                <select
                  name="estado"
                  value={formData.estado}
                  onChange={handleChange}
                  style={inputStyle}
                  required
                >
                  <option value="Solicitado">Solicitado (Pendiente)</option>
                  <option value="Aprobado">Aprobado</option>
                  <option value="Rechazado">Rechazado</option>
                </select>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: "12px",
              }}
            >
              <button
                type="button"
                onClick={() => setShowForm(false)}
                style={{
                  background: "transparent",
                  color: "var(--text-secondary)",
                  border: "1px solid var(--border-default)",
                  borderRadius: "999px",
                  padding: "9px 18px",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || !formData.trabajadorId}
                style={{
                  background: "var(--primary)",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "999px",
                  padding: "9px 18px",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor:
                    saving || !formData.trabajadorId
                      ? "not-allowed"
                      : "pointer",
                  opacity: saving || !formData.trabajadorId ? 0.7 : 1,
                }}
              >
                {saving ? "Guardando..." : "Ingresar Solicitud"}
              </button>
            </div>
          </form>
        </div>
      )}

      {items.length === 0 && !showForm ? (
        <div
          style={{
            padding: "64px",
            textAlign: "center",
            background: "var(--bg-surface)",
            border: `1px dashed var(--border-default)`,
            borderRadius: "12px",
          }}
        >
          <CalendarDays
            size={32}
            color="var(--text-muted)"
            style={{ margin: "0 auto 12px" }}
          />
          <p
            style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}
          >
            No hay registros ni solicitudes de vacaciones.
          </p>
        </div>
      ) : (
        items.length > 0 && (
          <div
            style={{
              background: "var(--bg-surface)",
              borderRadius: "20px",
              border: "1px solid var(--border-default)",
              overflow: "hidden",
            }}
          >
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "var(--bg-elevated)" }}>
                  {[
                    "Trabajador",
                    "RUT",
                    "Periodo",
                    "Días Háb.",
                    "Estado",
                    "Acciones",
                  ].map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: "12px 16px",
                        textAlign: "left",
                        fontSize: "10px",
                        fontWeight: 900,
                        color: "var(--text-secondary)",
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((item, i) => (
                  <tr
                    key={item.id}
                    style={{
                      borderBottom: "1px solid var(--border-subtle)",
                      background: "transparent",
                      opacity: item.estado === "Rechazado" ? 0.5 : 1,
                      transition: "background 0.1s",
                    }}
                    onMouseEnter={(e) =>
                      ((
                        e.currentTarget as HTMLTableRowElement
                      ).style.background = "var(--bg-elevated)")
                    }
                    onMouseLeave={(e) =>
                      ((
                        e.currentTarget as HTMLTableRowElement
                      ).style.background = "transparent")
                    }
                  >
                    <td style={{ padding: "14px 16px" }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <User size={14} color="var(--primary)" />
                        <div
                          style={{
                            fontSize: "13px",
                            fontWeight: 600,
                            color: "var(--text-primary)",
                          }}
                        >
                          {item.trabajadorNombre}
                        </div>
                      </div>
                    </td>
                    <td
                      style={{
                        padding: "14px 16px",
                        fontSize: "12px",
                        color: "var(--text-secondary)",
                        fontFamily: "monospace",
                      }}
                    >
                      {item.rut}
                    </td>
                    <td style={{ padding: "14px 16px" }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                          fontSize: "12px",
                          color: "var(--text-primary)",
                          fontWeight: 500,
                        }}
                      >
                        <CalendarDays size={12} color="var(--text-muted)" />
                        {item.fechaInicio
                          ? new Date(
                              item.fechaInicio + "T12:00:00Z",
                            ).toLocaleDateString("es-CL")
                          : ""}{" "}
                        al{" "}
                        {item.fechaTermino
                          ? new Date(
                              item.fechaTermino + "T12:00:00Z",
                            ).toLocaleDateString("es-CL")
                          : ""}
                      </div>
                    </td>
                    <td
                      style={{
                        padding: "14px 16px",
                        fontSize: "13px",
                        color: "var(--text-primary)",
                        fontWeight: 600,
                      }}
                    >
                      {item.diasHabiles} Días
                    </td>
                    <td style={{ padding: "14px 16px" }}>
                      {item.estado === "Solicitado" && (
                        <span
                          style={{
                            padding: "4px 8px",
                            background: "rgba(243, 156, 18, 0.1)",
                            color: "var(--status-warning)",
                            borderRadius: "4px",
                            fontSize: "10px",
                            fontWeight: 700,
                            textTransform: "uppercase",
                          }}
                        >
                          <Clock
                            size={10}
                            style={{
                              display: "inline",
                              marginBottom: "-2px",
                              marginRight: "2px",
                            }}
                          />{" "}
                          Pendiente
                        </span>
                      )}
                      {item.estado === "Aprobado" && (
                        <span
                          style={{
                            padding: "4px 8px",
                            background: "rgba(46, 204, 113, 0.1)",
                            color: "var(--status-success)",
                            borderRadius: "4px",
                            fontSize: "10px",
                            fontWeight: 700,
                            textTransform: "uppercase",
                          }}
                        >
                          <CheckCircle
                            size={10}
                            style={{
                              display: "inline",
                              marginBottom: "-2px",
                              marginRight: "2px",
                            }}
                          />{" "}
                          Aprobado
                        </span>
                      )}
                      {item.estado === "Rechazado" && (
                        <span
                          style={{
                            padding: "4px 8px",
                            background: "rgba(231, 76, 60, 0.1)",
                            color: "var(--status-error)",
                            borderRadius: "4px",
                            fontSize: "10px",
                            fontWeight: 700,
                            textTransform: "uppercase",
                          }}
                        >
                          <XCircle
                            size={10}
                            style={{
                              display: "inline",
                              marginBottom: "-2px",
                              marginRight: "2px",
                            }}
                          />{" "}
                          Rechazado
                        </span>
                      )}
                    </td>
                    <td style={{ padding: "14px 16px" }}>
                      {item.estado === "Solicitado" ? (
                        <div style={{ display: "flex", gap: "8px" }}>
                          <button
                            onClick={() => updateEstado(item.id, "Aprobado")}
                            style={{
                              background: "transparent",
                              border: "1px solid var(--status-success)",
                              color: "var(--status-success)",
                              borderRadius: "4px",
                              padding: "4px 8px",
                              fontSize: "11px",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            Aprobar
                          </button>
                          <button
                            onClick={() => updateEstado(item.id, "Rechazado")}
                            style={{
                              background: "transparent",
                              border: "1px solid var(--status-error)",
                              color: "var(--status-error)",
                              borderRadius: "4px",
                              padding: "4px 8px",
                              fontSize: "11px",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            Rechazar
                          </button>
                        </div>
                      ) : (
                        <span
                          style={{
                            fontSize: "11px",
                            color: "var(--text-muted)",
                          }}
                        >
                          Resuelto
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </div>
  );
}
