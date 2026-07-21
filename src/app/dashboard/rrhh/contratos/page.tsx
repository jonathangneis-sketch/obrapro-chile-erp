"use client";

import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import {
  Plus,
  FileSignature,
  Calendar,
  ExternalLink,
  HardHat,
  DollarSign,
} from "lucide-react";

interface ContratoTrabajo {
  id: string;
  trabajadorId: string;
  trabajadorNombre: string;
  tipo: "Indefinido" | "Plazo Fijo" | "Obra o Faena";
  fechaInicio: string;
  fechaTermino: string;
  sueldoBase: number;
  jornadaSemanal: "40h" | "44h" | "45h" | "Parcial";
  estado: "Vigente" | "Vencido" | "Terminado";
  archivoURL: string;
  organizationId: string;
}

interface TrabajadorOption {
  id: string;
  nombre: string;
  rut: string;
}

export default function ContratosTrabajoPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<ContratoTrabajo[]>([]);
  const [trabajadores, setTrabajadores] = useState<TrabajadorOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<Partial<ContratoTrabajo>>({
    trabajadorId: "",
    trabajadorNombre: "",
    tipo: "Obra o Faena",
    fechaInicio: "",
    fechaTermino: "",
    sueldoBase: 500000,
    jornadaSemanal: "40h", // Nueva norma Ley 40 horas
    estado: "Vigente",
    archivoURL: "",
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

        // Cargar Contratos
        const docs =
          await RRHHDocumentosRepository.listContratos<ContratoTrabajo>(orgId);
        docs.sort(
          (a, b) =>
            new Date(b.fechaInicio).getTime() -
            new Date(a.fechaInicio).getTime(),
        );
        setItems(docs);

        // Cargar Trabajadores Activos para el select
        const activos =
          await RRHHDocumentosRepository.listTrabajadoresActivos(orgId);
        setTrabajadores(
          activos.map((t) => ({
            id: t.id,
            nombre: `${t.nombres} ${t.apellidos}`.trim(),
            rut: t.rut,
          })),
        );
      } catch (error) {
        console.error("Error fetching contratos", error);
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === "sueldoBase" ? Number(value) : value,
    }));
  };

  const handleTrabajadorSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = e.target.value;
    const trab = trabajadores.find((t) => t.id === id);
    setFormData((prev) => ({
      ...prev,
      trabajadorId: id,
      trabajadorNombre: trab ? trab.nombre : "",
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;

    setSaving(true);
    try {
      const id = await RRHHDocumentosRepository.crearContrato(
        sesion.organizationId,
        formData,
      );
      setItems([
        {
          id,
          ...formData,
          organizationId: sesion.organizationId,
        } as ContratoTrabajo,
        ...items,
      ]);
      setShowForm(false);
      setFormData({
        trabajadorId: "",
        trabajadorNombre: "",
        tipo: "Obra o Faena",
        fechaInicio: "",
        fechaTermino: "",
        sueldoBase: 500000,
        jornadaSemanal: "40h",
        estado: "Vigente",
        archivoURL: "",
      });
    } catch (error) {
      console.error("Error guardando contrato", error);
      toast.error(
        "No se pudo guardar el contrato. No se registró nada — revisa los datos e inténtalo de nuevo.",
      );
    } finally {
      setSaving(false);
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

  const formatCLP = (val: number) =>
    val.toLocaleString("es-CL", {
      style: "currency",
      currency: "CLP",
      maximumFractionDigits: 0,
    });

  const isVencido = (fechaTermino: string, estado: string) => {
    if (estado !== "Vigente" || !fechaTermino) return false;
    return new Date(fechaTermino) < new Date();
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
          Cargando contratos...
        </p>
      </div>
    );
  }

  return (
    <div style={{ padding: "40px 48px 80px", minHeight: "100vh" }}>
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
              background: "rgba(45,107,228,0.1)",
              border: "1px solid rgba(45,107,228,0.2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <FileSignature size={22} color="var(--primary)" />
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
              Contratos de Trabajo
            </h1>
            <p
              style={{
                color: "var(--text-secondary)",
                fontSize: "13px",
                margin: "4px 0 0 0",
              }}
            >
              Gestión de anexos laborales · Alertas de vencimiento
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
          Nuevo Contrato
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSave}
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "20px",
            padding: "28px",
            marginBottom: "28px",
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
            Registrar Contrato Laboral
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
              <label style={labelStyle}>Tipo de Contrato</label>
              <select
                name="tipo"
                value={formData.tipo}
                onChange={handleChange}
                style={inputStyle}
                required
              >
                <option value="Obra o Faena">Por Obra o Faena</option>
                <option value="Plazo Fijo">Plazo Fijo</option>
                <option value="Indefinido">Indefinido</option>
              </select>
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
              <label style={labelStyle}>Sueldo Base (CLP)</label>
              <input
                type="number"
                name="sueldoBase"
                value={formData.sueldoBase}
                onChange={handleChange}
                style={inputStyle}
                required
                min="0"
              />
            </div>
            <div>
              <label style={labelStyle}>Jornada Semanal</label>
              <select
                name="jornadaSemanal"
                value={formData.jornadaSemanal}
                onChange={handleChange}
                style={inputStyle}
                required
              >
                <option value="40h">40 Horas (Ley 40 Horas)</option>
                <option value="44h">44 Horas</option>
                <option value="45h">45 Horas (Antigua)</option>
                <option value="Parcial">Jornada Parcial</option>
              </select>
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
              <label style={labelStyle}>Fecha de Inicio</label>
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
              <label style={labelStyle}>Fecha de Término Estimada</label>
              <input
                type="date"
                name="fechaTermino"
                value={formData.fechaTermino}
                onChange={handleChange}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>URL del Documento PDF</label>
              <input
                type="url"
                name="archivoURL"
                value={formData.archivoURL}
                onChange={handleChange}
                style={inputStyle}
                placeholder="https://..."
              />
            </div>
          </div>

          <div
            style={{ display: "flex", justifyContent: "flex-end", gap: "12px" }}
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
                  saving || !formData.trabajadorId ? "not-allowed" : "pointer",
                opacity: saving || !formData.trabajadorId ? 0.7 : 1,
              }}
            >
              {saving ? "Guardando..." : "Guardar Contrato"}
            </button>
          </div>
        </form>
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
          <FileSignature
            size={32}
            color="var(--text-muted)"
            style={{ margin: "0 auto 12px" }}
          />
          <p
            style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}
          >
            No hay contratos registrados.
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
                <tr
                  style={{
                    background: "var(--bg-elevated)",
                    borderBottom: "1px solid var(--border-default)",
                  }}
                >
                  {[
                    "Trabajador",
                    "Tipo & Jornada",
                    "Sueldo Base",
                    "Plazo",
                    "Estado",
                  ].map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: "12px 16px",
                        textAlign: "left",
                        fontSize: "10px",
                        fontWeight: 900,
                        color: "var(--text-muted)",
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
                {items.map((item, i) => {
                  const vencido = isVencido(item.fechaTermino, item.estado);
                  return (
                    <tr
                      key={item.id}
                      style={{
                        borderBottom: "1px solid var(--border-subtle)",
                        background: "transparent",
                        opacity: item.estado === "Terminado" ? 0.6 : 1,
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
                          <HardHat size={14} color="var(--primary)" />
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
                      <td style={{ padding: "14px 16px" }}>
                        <div
                          style={{
                            fontSize: "12px",
                            color: "var(--text-primary)",
                            fontWeight: 500,
                          }}
                        >
                          {item.tipo}
                        </div>
                        <div
                          style={{
                            fontSize: "11px",
                            color: "var(--text-muted)",
                            marginTop: "2px",
                          }}
                        >
                          Jornada: {item.jornadaSemanal}
                        </div>
                      </td>
                      <td
                        style={{
                          padding: "14px 16px",
                          fontSize: "12px",
                          color: "var(--text-primary)",
                          fontWeight: 600,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "4px",
                          }}
                        >
                          <DollarSign size={12} color="#10b981" />{" "}
                          {formatCLP(item.sueldoBase)}
                        </div>
                      </td>
                      <td style={{ padding: "14px 16px" }}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            fontSize: "11px",
                            color: "var(--text-secondary)",
                          }}
                        >
                          <Calendar size={12} color="var(--text-muted)" />
                          {new Date(item.fechaInicio).toLocaleDateString(
                            "es-CL",
                          )}{" "}
                          -{" "}
                          {item.fechaTermino
                            ? new Date(item.fechaTermino).toLocaleDateString(
                                "es-CL",
                              )
                            : "Indef."}
                        </div>
                      </td>
                      <td style={{ padding: "14px 16px" }}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                          }}
                        >
                          {item.estado === "Terminado" ? (
                            <span
                              style={{
                                padding: "4px 8px",
                                background: "var(--bg-elevated)",
                                color: "var(--text-secondary)",
                                borderRadius: "4px",
                                fontSize: "10px",
                                fontWeight: 700,
                                textTransform: "uppercase",
                                border: "1px solid var(--border-subtle)",
                              }}
                            >
                              Terminado
                            </span>
                          ) : vencido ? (
                            <span
                              style={{
                                padding: "4px 8px",
                                background: "rgba(231, 76, 60, 0.1)",
                                color: "#ef4444",
                                borderRadius: "4px",
                                fontSize: "10px",
                                fontWeight: 700,
                                textTransform: "uppercase",
                              }}
                            >
                              Vencido
                            </span>
                          ) : (
                            <span
                              style={{
                                padding: "4px 8px",
                                background: "rgba(46, 204, 113, 0.1)",
                                color: "#10b981",
                                borderRadius: "4px",
                                fontSize: "10px",
                                fontWeight: 700,
                                textTransform: "uppercase",
                              }}
                            >
                              Vigente
                            </span>
                          )}

                          {item.archivoURL && (
                            <a
                              href={item.archivoURL}
                              target="_blank"
                              rel="noreferrer"
                              style={{ color: "var(--primary)" }}
                            >
                              <ExternalLink size={14} />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}
    </div>
  );
}
