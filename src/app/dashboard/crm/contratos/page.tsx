"use client";

import { toast } from "sonner";
import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { CRMRepository } from "@/lib/repositories/CRMRepo";
import {
  Plus,
  FileSignature,
  Building,
  DollarSign,
  Calendar,
  Filter,
  Link2,
} from "lucide-react";

type EstadoContrato = "Borrador" | "Vigente" | "Vencido" | "Liquidado";

interface Contrato {
  id: string;
  oportunidadId?: string;
  numero: string;
  cliente: string;
  proyecto: string;
  montoTotal: number;
  fechaInicio: string;
  fechaTermino: string;
  estado: EstadoContrato;
  descripcion: string;
  organizationId: string;
}

function ContratosModule() {
  const { user, sesion } = useAuth();
  const searchParams = useSearchParams();
  const oportunidadId = searchParams.get("oportunidadId");

  const [items, setItems] = useState<Contrato[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtroEstado, setFiltroEstado] = useState<EstadoContrato | "Todos">(
    "Todos",
  );

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<Partial<Contrato>>({
    oportunidadId: undefined,
    numero: "",
    cliente: "",
    proyecto: "",
    montoTotal: 0,
    fechaInicio: "",
    fechaTermino: "",
    estado: "Vigente",
    descripcion: "",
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
        const docs = await CRMRepository.getContratos(sesion.organizationId);
        setItems(docs as Contrato[]);
        if (oportunidadId) {
          setFormData({
            oportunidadId,
            numero: "",
            cliente: searchParams.get("cliente") ?? "",
            proyecto: searchParams.get("proyecto") ?? "",
            montoTotal: Number(searchParams.get("monto") ?? 0),
            fechaInicio: new Date().toISOString().slice(0, 10),
            fechaTermino: "",
            estado: "Vigente",
            descripcion: "",
          });
          setShowForm(true);
        }
      } catch (error: unknown) {
        console.error("Error fetching contratos", error);
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, sesion]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === "montoTotal" ? Number(value) : value,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;

    setSaving(true);
    try {
      const nuevoContrato = await CRMRepository.createContrato(
        sesion.organizationId,
        formData,
      );
      setItems([nuevoContrato as Contrato, ...items]);
      setShowForm(false);
      setFormData({
        oportunidadId: undefined,
        numero: "",
        cliente: "",
        proyecto: "",
        montoTotal: 0,
        fechaInicio: "",
        fechaTermino: "",
        estado: "Borrador",
        descripcion: "",
      });
    } catch (error) {
      console.error("Error guardando contrato", error);
      toast.error(
        "No se pudo guardar el contrato comercial. No se registró nada — inténtalo de nuevo.",
      );
    } finally {
      setSaving(false);
    }
  };

  const filteredItems = items.filter(
    (it) => filtroEstado === "Todos" || it.estado === filtroEstado,
  );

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

  const getBadgeStyle = (estado: EstadoContrato) => {
    switch (estado) {
      case "Borrador":
        return {
          bg: "var(--bg-elevated)",
          color: "var(--text-secondary)",
          border: "var(--border-subtle)",
        };
      case "Vigente":
        return {
          bg: "rgba(46, 204, 113, 0.1)",
          color: "#2ecc71",
          border: "rgba(46, 204, 113, 0.2)",
        };
      case "Vencido":
        return {
          bg: "rgba(231, 76, 60, 0.1)",
          color: "#e74c3c",
          border: "rgba(231, 76, 60, 0.2)",
        };
      case "Liquidado":
        return {
          bg: "rgba(52, 152, 219, 0.1)",
          color: "#3498db",
          border: "rgba(52, 152, 219, 0.2)",
        };
      default:
        return {
          bg: "var(--bg-elevated)",
          color: "var(--text-secondary)",
          border: "var(--border-subtle)",
        };
    }
  };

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
          Cargando contratos...
        </p>
      </div>
    );
  }

  const formatCLP = (val: number) =>
    val.toLocaleString("es-CL", {
      style: "currency",
      currency: "CLP",
      maximumFractionDigits: 0,
    });

  return (
    <div
      style={{ padding: "24px", background: "transparent", minHeight: "100vh" }}
    >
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
              fontSize: "24px",
              fontWeight: 600,
              color: "var(--text-primary)",
              margin: 0,
            }}
          >
            Contratos Comerciales
          </h1>
          <p
            style={{
              color: "var(--text-secondary)",
              fontSize: "13px",
              marginTop: "4px",
              marginBottom: "16px",
            }}
          >
            Gestión de contratos con clientes y subcontratos maestros.
          </p>

          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <Filter size={14} color="var(--text-muted)" />
            <select
              value={filtroEstado}
              onChange={(e) =>
                setFiltroEstado(e.target.value as EstadoContrato | "Todos")
              }
              style={{ ...inputStyle, width: "150px", padding: "6px 10px" }}
            >
              <option value="Todos">Todos los Estados</option>
              <option value="Borrador">Borrador</option>
              <option value="Vigente">Vigente</option>
              <option value="Vencido">Vencido</option>
              <option value="Liquidado">Liquidado</option>
            </select>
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
            borderRadius: "6px",
            padding: "8px 16px",
            fontSize: "13px",
            fontWeight: 600,
            cursor: "pointer",
            height: "36px",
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
            borderRadius: "12px",
            padding: "24px",
            marginBottom: "24px",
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
            Registrar Contrato
          </h2>

          {formData.oportunidadId && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                fontSize: "12px",
                fontWeight: 700,
                color: "var(--primary)",
                background: "var(--primary)",
                backgroundColor: "color-mix(in srgb, var(--primary) 8%, transparent)",
                border: "1px solid color-mix(in srgb, var(--primary) 25%, transparent)",
                borderRadius: "10px",
                padding: "10px 14px",
                marginBottom: "20px",
              }}
            >
              <Link2 size={14} /> Generado desde una oportunidad del Pipeline Comercial — se guardará el enlace.
            </div>
          )}

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "20px",
              marginBottom: "20px",
            }}
          >
            <div>
              <label style={labelStyle}>Nº de Contrato</label>
              <input
                type="text"
                name="numero"
                value={formData.numero}
                onChange={handleChange}
                style={inputStyle}
                required
                placeholder="ej. CT-2024-001"
              />
            </div>
            <div style={{ gridColumn: "span 2" }}>
              <label style={labelStyle}>Cliente</label>
              <input
                type="text"
                name="cliente"
                value={formData.cliente}
                onChange={handleChange}
                style={inputStyle}
                required
              />
            </div>
            <div>
              <label style={labelStyle}>Proyecto Asociado</label>
              <input
                type="text"
                name="proyecto"
                value={formData.proyecto}
                onChange={handleChange}
                style={inputStyle}
                required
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
              <label style={labelStyle}>Monto Total (CLP)</label>
              <input
                type="number"
                name="montoTotal"
                value={formData.montoTotal}
                onChange={handleChange}
                style={inputStyle}
                required
                min="0"
              />
            </div>
            <div>
              <label style={labelStyle}>Fecha Inicio</label>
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
              <label style={labelStyle}>Fecha Término</label>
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
              <label style={labelStyle}>Estado</label>
              <select
                name="estado"
                value={formData.estado}
                onChange={handleChange}
                style={inputStyle}
                required
              >
                <option value="Borrador">Borrador</option>
                <option value="Vigente">Vigente</option>
                <option value="Vencido">Vencido</option>
                <option value="Liquidado">Liquidado</option>
              </select>
            </div>
          </div>

          <div style={{ marginBottom: "20px" }}>
            <label style={labelStyle}>Descripción / Notas</label>
            <textarea
              name="descripcion"
              value={formData.descripcion}
              onChange={handleChange}
              style={{ ...inputStyle, resize: "vertical", minHeight: "60px" }}
            />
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
                borderRadius: "6px",
                padding: "8px 16px",
                fontSize: "13px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              style={{
                background: "var(--primary)",
                color: "#ffffff",
                border: "none",
                borderRadius: "6px",
                padding: "8px 16px",
                fontSize: "13px",
                fontWeight: 600,
                cursor: saving ? "not-allowed" : "pointer",
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving ? "Guardando..." : "Guardar Contrato"}
            </button>
          </div>
        </form>
      )}

      {filteredItems.length === 0 ? (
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
            {items.length === 0
              ? "Sin contratos registrados."
              : "No hay contratos para este filtro."}
          </p>
        </div>
      ) : (
        <div
          style={{
            background: "var(--bg-surface)",
            borderRadius: "12px",
            border: "1px solid var(--border-subtle)",
            overflow: "hidden",
          }}
        >
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "var(--bg-elevated)" }}>
                {[
                  "Contrato",
                  "Cliente / Proyecto",
                  "Monto Total",
                  "Plazo",
                  "Estado",
                ].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "10px 14px",
                      textAlign: "left",
                      fontSize: "9.5px",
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
              {filteredItems.map((item, i) => {
                const badge = getBadgeStyle(item.estado);
                return (
                  <tr
                    key={item.id}
                    style={{
                      borderTop: "1px solid var(--border-subtle)",
                      background:
                        i % 2 === 0 ? "var(--bg-surface)" : "var(--bg-base)",
                    }}
                  >
                    <td style={{ padding: "10px 14px" }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <FileSignature size={14} color="var(--text-muted)" />
                        <div>
                          <div
                            style={{
                              fontSize: "12px",
                              fontWeight: 600,
                              color: "var(--text-primary)",
                              fontFamily: "monospace",
                            }}
                          >
                            {item.numero}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "4px",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "4px",
                            fontSize: "12px",
                            color: "var(--text-primary)",
                            fontWeight: 500,
                          }}
                        >
                          <Building size={12} color="var(--primary)" />{" "}
                          {item.cliente}
                        </div>
                        <div
                          style={{
                            fontSize: "11px",
                            color: "var(--text-secondary)",
                          }}
                        >
                          Proyecto: {item.proyecto}
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: "10px 14px", fontSize: "12px" }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "4px",
                          fontWeight: 600,
                          color: "var(--text-primary)",
                        }}
                      >
                        <DollarSign size={12} color="#2ecc71" />{" "}
                        {formatCLP(item.montoTotal)}
                      </div>
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "4px",
                          fontSize: "11px",
                          color: "var(--text-secondary)",
                        }}
                      >
                        <Calendar size={12} color="var(--text-muted)" />
                        {new Date(item.fechaInicio).toLocaleDateString(
                          "es-CL",
                        )}{" "}
                        -{" "}
                        {new Date(item.fechaTermino).toLocaleDateString(
                          "es-CL",
                        )}
                      </div>
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <span
                        style={{
                          background: badge.bg,
                          color: badge.color,
                          border: `1px solid ${badge.border}`,
                          padding: "4px 8px",
                          borderRadius: "4px",
                          fontSize: "10px",
                          fontWeight: 700,
                          textTransform: "uppercase",
                        }}
                      >
                        {item.estado}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function ContratosComercialesPage() {
  return (
    <Suspense fallback={null}>
      <ContratosModule />
    </Suspense>
  );
}
