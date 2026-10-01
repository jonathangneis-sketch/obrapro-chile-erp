"use client";

import { toast } from "sonner";
import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { Plus, BookOpen, DollarSign, Calendar, Target } from "lucide-react";

interface CursoSence {
  id: string;
  nombreCurso: string;
  otec: string;
  fechaEjecucion: string;
  costoTotal: number;
  montoImputable: number;
  participantes: number;
  estado: "Planificado" | "Ejecutado" | "Liquidado SENCE";
  organizationId: string;
}

export default function SencePage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<CursoSence[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState<Partial<CursoSence>>({
    nombreCurso: "",
    otec: "",
    fechaEjecucion: "",
    costoTotal: 0,
    montoImputable: 0,
    participantes: 1,
    estado: "Planificado",
  });

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");

     
    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        const orgId = sesion.organizationId;
        const docs =
          await rrhhDocumentosApplicationService.listCursosSence<CursoSence>(orgId);
        docs.sort(
          (a, b) =>
            new Date(b.fechaEjecucion).getTime() -
            new Date(a.fechaEjecucion).getTime(),
        );
        setItems(docs);
      } catch (error) {
        console.error("Error fetching sence", error);
        toast.error(
          "No se pudieron cargar los cursos SENCE. Revisa tu conexión y recarga.",
        );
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
      [name]: ["costoTotal", "montoImputable", "participantes"].includes(name)
        ? Number(value)
        : value,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;

    setSaving(true);
    try {
      const id = await rrhhDocumentosApplicationService.crearCursoSence(
        sesion.organizationId,
        formData,
      );
      setItems([
        {
          id,
          ...formData,
          organizationId: sesion.organizationId,
        } as CursoSence,
        ...items,
      ]);
      setShowForm(false);
      setFormData({
        nombreCurso: "",
        otec: "",
        fechaEjecucion: "",
        costoTotal: 0,
        montoImputable: 0,
        participantes: 1,
        estado: "Planificado",
      });
    } catch (error) {
      console.error("Error guardando curso sence", error);
      toast.error(
        "No se pudo guardar el curso SENCE. No se registró nada — inténtalo de nuevo.",
      );
    } finally {
      setSaving(false);
    }
  };

  const filteredItems = items.filter(
    (it) =>
      it.nombreCurso.toLowerCase().includes(search.toLowerCase()) ||
      it.otec.toLowerCase().includes(search.toLowerCase()),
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
          minHeight: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
          Cargando franquicias SENCE...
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
              background: "rgba(245,158,11,0.1)",
              border: "1px solid rgba(245,158,11,0.2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <BookOpen size={22} color="#f59e0b" />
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
              Capacitaciones SENCE
            </h1>
            <p
              style={{
                color: "var(--text-secondary)",
                fontSize: "13px",
                margin: "4px 0 0 0",
              }}
            >
              Franquicia tributaria 1% planilla · Cursos OTEC homologados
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
            color: "var(--text-inverse)",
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
          Registrar Curso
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
            Nuevo Curso vía Franquicia Tributaria SENCE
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
              <label style={labelStyle}>Nombre del Curso</label>
              <input
                type="text"
                name="nombreCurso"
                value={formData.nombreCurso}
                onChange={handleChange}
                style={inputStyle}
                required
              />
            </div>
            <div>
              <label style={labelStyle}>Organismo Técnico (OTEC)</label>
              <input
                type="text"
                name="otec"
                value={formData.otec}
                onChange={handleChange}
                style={inputStyle}
                required
              />
            </div>
            <div>
              <label style={labelStyle}>Fecha Ejecución</label>
              <input
                type="month"
                name="fechaEjecucion"
                value={formData.fechaEjecucion}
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
              <label style={labelStyle}>Costo Total Facturado (CLP)</label>
              <input
                type="number"
                name="costoTotal"
                value={formData.costoTotal}
                onChange={handleChange}
                style={inputStyle}
                required
                min="0"
              />
            </div>
            <div>
              <label style={labelStyle}>
                Monto Imputable (Franquicia SENCE)
              </label>
              <input
                type="number"
                name="montoImputable"
                value={formData.montoImputable}
                onChange={handleChange}
                style={inputStyle}
                required
                min="0"
              />
            </div>
            <div>
              <label style={labelStyle}>
                Nº de Participantes (Trabajadores)
              </label>
              <input
                type="number"
                name="participantes"
                value={formData.participantes}
                onChange={handleChange}
                style={inputStyle}
                required
                min="1"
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
                <option value="Planificado">Planificado / Inscrito</option>
                <option value="Ejecutado">Ejecutado (Pendiente Factura)</option>
                <option value="Liquidado SENCE">
                  Liquidado en SII / SENCE
                </option>
              </select>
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
              disabled={saving}
              style={{
                background: "var(--primary)",
                color: "var(--text-inverse)",
                border: "none",
                borderRadius: "999px",
                padding: "9px 18px",
                fontSize: "13px",
                fontWeight: 700,
                cursor: saving ? "not-allowed" : "pointer",
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving ? "Guardando..." : "Registrar Curso"}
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
          <BookOpen
            size={32}
            color="var(--text-muted)"
            style={{ margin: "0 auto 12px" }}
          />
          <p
            style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}
          >
            No hay cursos SENCE registrados en este ejercicio contable.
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
            <div className="overflow-x-auto">
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr
                    style={{
                      background: "var(--bg-elevated)",
                      borderBottom: "1px solid var(--border-default)",
                    }}
                  >
                    {[
                      "Curso & OTEC",
                      "Periodo",
                      "Participantes",
                      "Costo Facturado",
                      "A Recuperar (SENCE)",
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
                  {filteredItems.map((item, i) => (
                    <tr
                      key={item.id}
                      style={{
                        borderBottom: "1px solid var(--border-subtle)",
                        background: "transparent",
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
                            alignItems: "flex-start",
                            gap: "8px",
                          }}
                        >
                          <Target
                            size={14}
                            color="var(--primary)"
                            style={{ marginTop: "2px" }}
                          />
                          <div>
                            <div
                              style={{
                                fontSize: "13px",
                                fontWeight: 600,
                                color: "var(--text-primary)",
                              }}
                            >
                              {item.nombreCurso}
                            </div>
                            <div
                              style={{
                                fontSize: "11px",
                                color: "var(--text-secondary)",
                              }}
                            >
                              OTEC: {item.otec}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td
                        style={{
                          padding: "14px 16px",
                          fontSize: "12px",
                          color: "var(--text-secondary)",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "4px",
                          }}
                        >
                          <Calendar size={12} /> {item.fechaEjecucion}
                        </div>
                      </td>
                      <td
                        style={{
                          padding: "14px 16px",
                          fontSize: "12px",
                          color: "var(--text-primary)",
                          fontWeight: 500,
                        }}
                      >
                        {item.participantes} Personas
                      </td>
                      <td
                        style={{
                          padding: "14px 16px",
                          fontSize: "12px",
                          color: "var(--text-primary)",
                        }}
                      >
                        {formatCLP(item.costoTotal)}
                      </td>
                      <td
                        style={{
                          padding: "14px 16px",
                          fontSize: "13px",
                          color: "#10b981",
                          fontWeight: 700,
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
                          {formatCLP(item.montoImputable)}
                        </div>
                      </td>
                      <td style={{ padding: "14px 16px" }}>
                        {item.estado === "Planificado" && (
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
                            Planificado
                          </span>
                        )}
                        {item.estado === "Ejecutado" && (
                          <span
                            style={{
                              padding: "4px 8px",
                              background: "rgba(243, 156, 18, 0.1)",
                              color: "#f59e0b",
                              borderRadius: "4px",
                              fontSize: "10px",
                              fontWeight: 700,
                              textTransform: "uppercase",
                            }}
                          >
                            Pendiente Liquidar
                          </span>
                        )}
                        {item.estado === "Liquidado SENCE" && (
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
                            Liquidado SII
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}
    </div>
  );
}
