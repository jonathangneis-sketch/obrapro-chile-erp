"use client";

import { toast } from "sonner";
import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { Plus, BookOpen, DollarSign, Calendar, Target, Search, AlertTriangle } from "lucide-react";
import { formatCLP } from "@/lib/utils/formatoMoneda";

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
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [reintento, setReintento] = useState(0);
  const [actualizandoId, setActualizandoId] = useState<string | null>(null);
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
        setErrorCarga(null);
        const orgId = sesion.organizationId;
        const docs =
          await rrhhDocumentosApplicationService.listCursosSence<CursoSence>(orgId);
        // `fechaEjecucion` es "YYYY-MM": se ordena como texto (sin pasar por Date/UTC).
        docs.sort((a, b) => (b.fechaEjecucion ?? "").localeCompare(a.fechaEjecucion ?? ""));
        setItems(docs);
      } catch (error) {
        console.error("Error fetching sence", error);
        setErrorCarga("No se pudieron cargar los cursos SENCE.");
        toast.error(
          "No se pudieron cargar los cursos SENCE. Revisa tu conexión y recarga.",
        );
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion, reintento]);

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

    if ((formData.montoImputable ?? 0) > (formData.costoTotal ?? 0)) {
      toast.error("El monto imputable a la franquicia no puede superar el costo facturado del curso.");
      return;
    }

    setSaving(true);
    try {
      const id = await rrhhDocumentosApplicationService.crearCursoSence(
        sesion.organizationId,
        formData,
      );
      setItems((prev) => [
        {
          id,
          ...formData,
          organizationId: sesion.organizationId,
        } as CursoSence,
        ...prev,
      ]);
      toast.success("Curso SENCE registrado.");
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
      (it.nombreCurso ?? "").toLowerCase().includes(search.toLowerCase()) ||
      (it.otec ?? "").toLowerCase().includes(search.toLowerCase()),
  );

  const totales = items.reduce(
    (acc, it) => {
      acc.costo += it.costoTotal || 0;
      acc.imputable += it.montoImputable || 0;
      if (it.estado !== "Liquidado SENCE") acc.porRecuperar += it.montoImputable || 0;
      return acc;
    },
    { costo: 0, imputable: 0, porRecuperar: 0 },
  );

  /** Avanza el curso en su flujo (Planificado -> Ejecutado -> Liquidado). */
  const cambiarEstado = async (item: CursoSence, estado: CursoSence["estado"]) => {
    if (estado === item.estado) return;
    setActualizandoId(item.id);
    try {
      await rrhhDocumentosApplicationService.actualizarCursoSence(item.id, { estado });
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, estado } : x)));
      toast.success("Estado del curso actualizado.");
    } catch (error) {
      console.error("Error actualizando curso sence", error);
      toast.error("No se pudo actualizar el estado del curso. No se guardó ningún cambio.");
    } finally {
      setActualizandoId(null);
    }
  };

  /** "2026-08" -> "ago 2026" (no pasa por Date: sin desfase de zona horaria). */
  const fmtMes = (periodo: string) => {
    const m = /^(\d{4})-(\d{2})$/.exec(periodo ?? "");
    if (!m) return periodo || "—";
    const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
    return `${meses[Number(m[2]) - 1] ?? m[2]} ${m[1]}`;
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
          minHeight: "50dvh",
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
    <div style={{ padding: "clamp(20px, 4vw, 40px) clamp(16px, 4vw, 48px) 80px" }}>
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
        <div style={{ display: "flex", alignItems: "center", gap: "16px", minWidth: 0 }}>
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "16px",
              background: "color-mix(in srgb, var(--status-warning) 10%, transparent)",
              border: "1px solid color-mix(in srgb, var(--status-warning) 20%, transparent)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <BookOpen size={22} color="var(--status-warning)" />
          </div>
          <div style={{ minWidth: 0 }}>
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
            boxShadow: "0 4px 16px color-mix(in srgb, var(--primary) 30%, transparent)",
          }}
        >
          <Plus size={16} />
          Registrar Curso
        </button>
      </div>

      {errorCarga && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            padding: "14px 18px",
            marginBottom: "24px",
            borderRadius: "12px",
            border: "1px solid color-mix(in srgb, var(--status-error) 30%, transparent)",
            background: "color-mix(in srgb, var(--status-error) 8%, transparent)",
            color: "var(--status-error)",
            fontSize: "13px",
            fontWeight: 700,
          }}
        >
          <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <AlertTriangle size={16} style={{ flexShrink: 0 }} /> {errorCarga}
          </span>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setReintento((n) => n + 1);
            }}
            style={{
              background: "transparent",
              color: "var(--status-error)",
              border: "1px solid var(--status-error)",
              borderRadius: "8px",
              padding: "6px 12px",
              fontSize: "12px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Reintentar
          </button>
        </div>
      )}

      {items.length > 0 && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "16px",
            marginBottom: "24px",
          }}
        >
          {[
            { label: "Costo total facturado", valor: formatCLP(totales.costo), color: "var(--text-primary)" },
            { label: "Imputable a franquicia", valor: formatCLP(totales.imputable), color: "var(--status-success)" },
            { label: "Por recuperar (sin liquidar)", valor: formatCLP(totales.porRecuperar), color: "var(--status-warning)" },
          ].map((k) => (
            <div
              key={k.label}
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
                borderRadius: "16px",
                padding: "16px 20px",
              }}
            >
              <div style={{ fontSize: "10px", fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--text-muted)" }}>
                {k.label}
              </div>
              <div style={{ fontSize: "22px", fontWeight: 900, color: k.color, marginTop: "4px" }}>{k.valor}</div>
            </div>
          ))}
        </div>
      )}

      {items.length > 0 && (
        <div style={{ position: "relative", maxWidth: "384px", marginBottom: "20px" }}>
          <Search
            size={16}
            color="var(--text-muted)"
            style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }}
          />
          <input
            type="text"
            placeholder="Buscar por curso u OTEC…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ ...inputStyle, paddingLeft: "36px" }}
          />
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSave}
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "20px",
            padding: "clamp(16px, 4vw, 28px)",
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
            style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: "12px" }}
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

      {items.length === 0 && !showForm && !errorCarga ? (
        <div
          style={{
            padding: "clamp(24px, 6vw, 64px)",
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
              <table style={{ width: "100%", minWidth: "760px", borderCollapse: "collapse" }}>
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
                  {filteredItems.map((item) => (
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
                          <Calendar size={12} /> {fmtMes(item.fechaEjecucion)}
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
                          color: "var(--status-success)",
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
                          <DollarSign size={12} color="var(--status-success)" />{" "}
                          {formatCLP(item.montoImputable)}
                        </div>
                      </td>
                      <td style={{ padding: "14px 16px" }}>
                        <select
                          value={item.estado}
                          disabled={actualizandoId === item.id}
                          onChange={(e) => void cambiarEstado(item, e.target.value as CursoSence["estado"])}
                          aria-label={`Estado del curso ${item.nombreCurso}`}
                          style={{
                            padding: "4px 8px",
                            background:
                              item.estado === "Liquidado SENCE"
                                ? "color-mix(in srgb, var(--status-success) 10%, transparent)"
                                : item.estado === "Ejecutado"
                                  ? "color-mix(in srgb, var(--status-warning) 10%, transparent)"
                                  : "var(--bg-elevated)",
                            color:
                              item.estado === "Liquidado SENCE"
                                ? "var(--status-success)"
                                : item.estado === "Ejecutado"
                                  ? "var(--status-warning)"
                                  : "var(--text-secondary)",
                            border: "1px solid var(--border-subtle)",
                            borderRadius: "4px",
                            fontSize: "11px",
                            fontWeight: 700,
                            cursor: actualizandoId === item.id ? "wait" : "pointer",
                          }}
                        >
                          <option value="Planificado">Planificado</option>
                          <option value="Ejecutado">Pendiente liquidar</option>
                          <option value="Liquidado SENCE">Liquidado SENCE</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredItems.length === 0 && (
                <p style={{ padding: "32px", textAlign: "center", color: "var(--text-muted)", fontSize: "13px", margin: 0 }}>
                  No se encontraron cursos con esa búsqueda.
                </p>
              )}
            </div>
          </div>
        )
      )}
    </div>
  );
}
