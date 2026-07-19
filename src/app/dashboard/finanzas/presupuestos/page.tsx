"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { FinanzasRepository } from "@/lib/repositories/FinanzasRepository";
import type { Presupuesto } from "@/lib/repositories/FinanzasRepository";
import {
  Plus,
  Search,
  PieChart,
  TrendingUp,
  AlertTriangle,
} from "lucide-react";

// Presupuesto importado desde FinanzasRepository — no redeclarar

export default function PresupuestosPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<Presupuesto[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState<Partial<Presupuesto>>({
    proyecto: "",
    montoTotal: 0,
    montoConsumido: 0,
    fechaInicio: new Date().toISOString().slice(0, 10),
    estado: "Aprobado",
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
        const docs = await FinanzasRepository.getPresupuestos(
          sesion.organizationId,
        );
        setItems(docs);
      } catch (error) {
        console.error("Error fetching presupuestos", error);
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
      [name]: name.includes("monto") ? Number(value) : value,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId || !formData.proyecto) return;

    setSaving(true);
    let estadoReal: Presupuesto["estado"] = "Aprobado";
    if (Number(formData.montoConsumido) > Number(formData.montoTotal)) {
      estadoReal = "Sobrepasado";
    }

    try {
      const nuevo = await FinanzasRepository.crearPresupuesto(
        sesion.organizationId,
        {
          proyecto: formData.proyecto!,
          montoTotal: formData.montoTotal ?? 0,
          montoConsumido: formData.montoConsumido ?? 0,
          fechaInicio:
            formData.fechaInicio ?? new Date().toISOString().slice(0, 10),
          estado: estadoReal,
        },
      );
      setItems((prev) => [nuevo, ...prev]);
      setShowForm(false);
      setFormData({
        proyecto: "",
        montoTotal: 0,
        montoConsumido: 0,
        fechaInicio: new Date().toISOString().slice(0, 10),
        estado: "Aprobado",
      });
    } catch (error) {
      console.error("Error guardando presupuesto", error);
    } finally {
      setSaving(false);
    }
  };

  const filteredItems = items.filter((it) =>
    it.proyecto.toLowerCase().includes(search.toLowerCase()),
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
          Cargando presupuestos...
        </p>
      </div>
    );
  }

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
            Control Presupuestario
          </h1>
          <p
            style={{
              color: "var(--text-secondary)",
              fontSize: "13px",
              marginTop: "4px",
            }}
          >
            Monitor de costos directos (Mano de obra, materiales) vs.
            Presupuesto Original.
          </p>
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
          Asignar Presupuesto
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
            Definición Presupuestaria de Obra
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
              <label style={labelStyle}>Proyecto / Centro de Costo</label>
              <input
                type="text"
                name="proyecto"
                value={formData.proyecto}
                onChange={handleChange}
                style={inputStyle}
                required
              />
            </div>
            <div>
              <label style={labelStyle}>Fecha de Inicio Contable</label>
              <input
                type="date"
                name="fechaInicio"
                value={formData.fechaInicio}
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
              <label style={labelStyle}>Presupuesto Total Aprobado (CLP)</label>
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
              <label style={labelStyle}>
                Monto Consumido / Ejecutado a la Fecha
              </label>
              <input
                type="number"
                name="montoConsumido"
                value={formData.montoConsumido}
                onChange={handleChange}
                style={inputStyle}
                required
                min="0"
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
              {saving ? "Guardando..." : "Crear Presupuesto"}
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
          <PieChart
            size={32}
            color="var(--text-muted)"
            style={{ margin: "0 auto 12px" }}
          />
          <p
            style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}
          >
            No hay presupuestos activos registrados.
          </p>
        </div>
      ) : (
        items.length > 0 && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
              gap: "20px",
            }}
          >
            {filteredItems.map((item) => {
              const porcentaje = Math.min(
                (item.montoConsumido / item.montoTotal) * 100,
                100,
              );
              const isOver = item.montoConsumido > item.montoTotal;
              return (
                <div
                  key={item.id}
                  style={{
                    background: "var(--bg-surface)",
                    border: isOver
                      ? "1px solid rgba(231, 76, 60, 0.4)"
                      : "1px solid var(--border-subtle)",
                    borderRadius: "12px",
                    padding: "20px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "16px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                    }}
                  >
                    <h3
                      style={{
                        fontSize: "14px",
                        fontWeight: 700,
                        color: "var(--text-primary)",
                        margin: 0,
                      }}
                    >
                      {item.proyecto}
                    </h3>
                    {isOver ? (
                      <span
                        style={{
                          padding: "2px 6px",
                          background: "rgba(231, 76, 60, 0.1)",
                          color: "#e74c3c",
                          borderRadius: "4px",
                          fontSize: "9px",
                          fontWeight: 800,
                          textTransform: "uppercase",
                          display: "flex",
                          alignItems: "center",
                          gap: "2px",
                        }}
                      >
                        <AlertTriangle size={10} /> Sobrepasado
                      </span>
                    ) : (
                      <span
                        style={{
                          padding: "2px 6px",
                          background: "rgba(46, 204, 113, 0.1)",
                          color: "#2ecc71",
                          borderRadius: "4px",
                          fontSize: "9px",
                          fontWeight: 800,
                          textTransform: "uppercase",
                        }}
                      >
                        Al Día
                      </span>
                    )}
                  </div>

                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "12px",
                      }}
                    >
                      <span style={{ color: "var(--text-secondary)" }}>
                        Presupuesto Total:
                      </span>
                      <span
                        style={{
                          color: "var(--text-primary)",
                          fontWeight: 600,
                        }}
                      >
                        {formatCLP(item.montoTotal)}
                      </span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "12px",
                      }}
                    >
                      <span style={{ color: "var(--text-secondary)" }}>
                        Consumido:
                      </span>
                      <span
                        style={{
                          color: isOver ? "#e74c3c" : "var(--text-primary)",
                          fontWeight: 600,
                        }}
                      >
                        {formatCLP(item.montoConsumido)}
                      </span>
                    </div>
                  </div>

                  <div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "10px",
                        fontWeight: 600,
                        color: "var(--text-secondary)",
                        marginBottom: "4px",
                      }}
                    >
                      <span>Avance de Gasto</span>
                      <span>{porcentaje.toFixed(1)}%</span>
                    </div>
                    <div
                      style={{
                        width: "100%",
                        height: "6px",
                        background: "var(--bg-elevated)",
                        borderRadius: "3px",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          width: `${porcentaje}%`,
                          height: "100%",
                          background: isOver ? "#e74c3c" : "var(--primary)",
                          transition: "width 0.3s ease",
                        }}
                      ></div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}
