"use client";

import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import { Plus, FileX, User, AlertTriangle, FileMinus } from "lucide-react";
import {
  calcularIndemnizacionAniosServicio,
  calcularIndemnizacionAvisoPrevio,
  calcularFeriadoProporcional,
} from "@/lib/domain/hr/finiquitoCalculos";
import { obtenerIndicadoresChile } from "@/lib/precios/indicadoresChile";
import type { Timestamp } from "firebase/firestore";

interface Finiquito {
  id: string;
  trabajadorId: string;
  trabajadorNombre: string;
  rut: string;
  fechaFiniquito: string;
  causal: string;
  montoTotal: number;
  estado: "Generado" | "Firmado" | "Pagado";
  organizationId: string;
}

interface TrabajadorOption {
  id: string;
  nombre: string;
  rut: string;
  sueldoBase: number;
  fechaIngreso: Date | null;
}

export default function FiniquitosPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<Finiquito[]>([]);
  const [trabajadores, setTrabajadores] = useState<TrabajadorOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [valorUF, setValorUF] = useState<number | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  // Valores SUGERIDOS por las fórmulas legales (Art. 161/163/172/73 CT) —
  // el usuario puede editarlos: un finiquito real puede incluir negociación
  // u otros ajustes que el cálculo automático no cubre. Ver
  // src/lib/domain/hr/finiquitoCalculos.ts.
  const [indemnizacionMesAviso, setIndemnizacionMesAviso] = useState(0);
  const [indemnizacionAnos, setIndemnizacionAnos] = useState(0);
  const [feriadoProporcional, setFeriadoProporcional] = useState(0);

  const [formData, setFormData] = useState<Partial<Finiquito>>({
    trabajadorId: "",
    trabajadorNombre: "",
    rut: "",
    fechaFiniquito: new Date().toISOString().slice(0, 10),
    causal:
      "Art. 159 N°5 (Conclusión de trabajo o servicio que dio origen al contrato)",
    montoTotal: 0,
    estado: "Generado",
  });

  useEffect(() => {
    obtenerIndicadoresChile()
      .then((ind) => setValorUF(ind.uf))
      .catch((e) => console.warn("[Finiquitos] No se pudo obtener UF del día:", e));
  }, []);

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
          await RRHHDocumentosRepository.listFiniquitos<Finiquito>(orgId);
        docs.sort(
          (a, b) =>
            new Date(b.fechaFiniquito).getTime() -
            new Date(a.fechaFiniquito).getTime(),
        );
        setItems(docs);

        // Solo listar trabajadores activos para finiquitar
        const activos =
          await RRHHDocumentosRepository.listTrabajadoresActivos(orgId);
        setTrabajadores(
          activos.map((t) => ({
            id: t.id,
            nombre: `${t.nombres} ${t.apellidos}`.trim(),
            rut: t.rut,
            sueldoBase: t.sueldoBase ?? 0,
            fechaIngreso: t.fechaIngreso
              ? (t.fechaIngreso as unknown as Timestamp).toDate()
              : null,
          })),
        );
      } catch (error) {
        console.error("Error fetching finiquitos", error);
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion]);

  /** Recalcula los 3 montos sugeridos para un trabajador + causal + fecha dados. */
  const recalcularSugeridos = (
    trab: TrabajadorOption | undefined,
    causal: string | undefined,
    fechaFiniquitoStr: string | undefined,
  ) => {
    if (!trab) {
      setIndemnizacionMesAviso(0);
      setIndemnizacionAnos(0);
      setFeriadoProporcional(0);
      return;
    }
    const fechaTermino = fechaFiniquitoStr
      ? new Date(fechaFiniquitoStr)
      : new Date();

    // Feriado proporcional aplica sin importar la causal.
    setFeriadoProporcional(
      trab.fechaIngreso
        ? calcularFeriadoProporcional(trab.sueldoBase, trab.fechaIngreso, fechaTermino)
        : 0,
    );

    // Indemnizaciones Art. 161/162/163: solo aplican en "necesidades de la empresa".
    if (causal?.includes("161") && trab.fechaIngreso) {
      setIndemnizacionMesAviso(
        calcularIndemnizacionAvisoPrevio(trab.sueldoBase, valorUF),
      );
      setIndemnizacionAnos(
        calcularIndemnizacionAniosServicio(
          trab.sueldoBase,
          trab.fechaIngreso,
          fechaTermino,
          valorUF,
        ),
      );
    } else {
      setIndemnizacionMesAviso(0);
      setIndemnizacionAnos(0);
    }
  };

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
      recalcularSugeridos(trab, formData.causal, formData.fechaFiniquito);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    if (name === "causal" || name === "fechaFiniquito") {
      const trab = trabajadores.find((t) => t.id === formData.trabajadorId);
      recalcularSugeridos(
        trab,
        name === "causal" ? value : formData.causal,
        name === "fechaFiniquito" ? value : formData.fechaFiniquito,
      );
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId || !formData.trabajadorId) return;

    const totalCalculado =
      indemnizacionMesAviso + indemnizacionAnos + feriadoProporcional;

    setSaving(true);
    try {
      const id = await RRHHDocumentosRepository.crearFiniquito(
        sesion.organizationId,
        formData.trabajadorId,
        { ...formData, montoTotal: totalCalculado },
      );

      setItems([
        {
          id,
          ...formData,
          montoTotal: totalCalculado,
          organizationId: sesion.organizationId,
        } as Finiquito,
        ...items,
      ]);
      setShowForm(false);
      setFormData({
        trabajadorId: "",
        trabajadorNombre: "",
        rut: "",
        fechaFiniquito: new Date().toISOString().slice(0, 10),
        causal:
          "Art. 159 N°5 (Conclusión de trabajo o servicio que dio origen al contrato)",
        montoTotal: 0,
        estado: "Generado",
      });
      setTrabajadores(
        trabajadores.filter((t) => t.id !== formData.trabajadorId),
      ); // Remove from active list
    } catch (error) {
      console.error("Error guardando finiquito", error);
      toast.error(
        "No se pudo guardar el finiquito. No se registró nada — revisa los datos e inténtalo de nuevo.",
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

  const hintStyle = {
    marginTop: "5px",
    fontSize: "10.5px",
    color: "var(--text-muted)",
    lineHeight: 1.4,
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
          Cargando finiquitos...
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
              background: "rgba(239,68,68,0.1)",
              border: "1px solid rgba(239,68,68,0.2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <FileMinus size={22} color="#ef4444" />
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
              Finiquitos
            </h1>
            <p
              style={{
                color: "var(--text-secondary)",
                fontSize: "13px",
                margin: "4px 0 0 0",
              }}
            >
              Término de contratos · Cálculo de indemnizaciones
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
          Nuevo Finiquito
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
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              marginBottom: "20px",
            }}
          >
            <AlertTriangle size={20} color="#ef4444" />
            <h2
              style={{
                fontSize: "16px",
                fontWeight: 600,
                color: "var(--text-primary)",
                margin: 0,
              }}
            >
              Proceso de Desvinculación
            </h2>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
              gap: "20px",
              marginBottom: "24px",
            }}
          >
            <div style={{ gridColumn: "span 2" }}>
              <label style={labelStyle}>Trabajador Activo</label>
              <select
                name="trabajadorId"
                value={formData.trabajadorId}
                onChange={handleTrabajadorSelect}
                style={inputStyle}
                required
              >
                <option value="" disabled>
                  Seleccione un trabajador para finiquitar...
                </option>
                {trabajadores.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombre} ({t.rut})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Fecha de Desvinculación</label>
              <input
                type="date"
                name="fechaFiniquito"
                value={formData.fechaFiniquito}
                onChange={handleChange}
                style={inputStyle}
                required
              />
            </div>
          </div>

          <div style={{ marginBottom: "24px" }}>
            <label style={labelStyle}>
              Causal de Término (Código del Trabajo)
            </label>
            <select
              name="causal"
              value={formData.causal}
              onChange={handleChange}
              style={inputStyle}
              required
            >
              <option value="Art. 159 N°1 (Mutuo acuerdo de las partes)">
                Art. 159 N°1 (Mutuo acuerdo)
              </option>
              <option value="Art. 159 N°2 (Renuncia voluntaria)">
                Art. 159 N°2 (Renuncia voluntaria)
              </option>
              <option value="Art. 159 N°4 (Vencimiento del plazo)">
                Art. 159 N°4 (Vencimiento del plazo)
              </option>
              <option value="Art. 159 N°5 (Conclusión de trabajo o servicio)">
                Art. 159 N°5 (Conclusión de trabajo o servicio - FAENA)
              </option>
              <option value="Art. 161 (Necesidades de la empresa)">
                Art. 161 (Necesidades de la empresa)
              </option>
              <option value="Art. 160 (Falta grave / Sin derecho a indemnización)">
                Art. 160 (Falta grave - Sin derecho a indemnización por años)
              </option>
            </select>
          </div>

          <div
            style={{
              background: "var(--bg-base)",
              padding: "20px",
              borderRadius: "8px",
              border: "1px solid var(--border-subtle)",
              marginBottom: "24px",
            }}
          >
            <h3
              style={{
                fontSize: "13px",
                fontWeight: 700,
                color: "var(--text-primary)",
                textTransform: "uppercase",
                marginBottom: "16px",
              }}
            >
              Desglose de Pago
            </h3>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr 1fr",
                gap: "20px",
              }}
            >
              <div>
                <label style={labelStyle}>
                  Indemnización Sustitutiva Mes de Aviso
                </label>
                <input
                  type="number"
                  value={indemnizacionMesAviso}
                  onChange={(e) =>
                    setIndemnizacionMesAviso(Number(e.target.value))
                  }
                  style={inputStyle}
                  disabled={!formData.causal?.includes("161")}
                />
                <p style={hintStyle}>
                  Sugerido: 1 mes de renta, tope 90 UF (Art. 172 CT). Editable.
                </p>
              </div>
              <div>
                <label style={labelStyle}>
                  Indemnización por Años de Servicio
                </label>
                <input
                  type="number"
                  value={indemnizacionAnos}
                  onChange={(e) => setIndemnizacionAnos(Number(e.target.value))}
                  style={inputStyle}
                  disabled={!formData.causal?.includes("161")}
                />
                <p style={hintStyle}>
                  Sugerido: Art. 163 CT, tope 11 años y base 90 UF. Editable.
                </p>
              </div>
              <div>
                <label style={labelStyle}>
                  Feriado Proporcional (Vacaciones no tomadas)
                </label>
                <input
                  type="number"
                  value={feriadoProporcional}
                  onChange={(e) =>
                    setFeriadoProporcional(Number(e.target.value))
                  }
                  style={inputStyle}
                />
                <p style={hintStyle}>
                  Sugerido: estimación Art. 73 CT desde el último aniversario
                  laboral. No reemplaza el historial real de vacaciones tomadas.
                </p>
              </div>
            </div>
            <div
              style={{
                marginTop: "16px",
                padding: "16px",
                background: "var(--bg-surface)",
                border: "1px solid var(--border-default)",
                borderRadius: "6px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span
                style={{
                  fontSize: "14px",
                  fontWeight: 700,
                  color: "var(--text-primary)",
                }}
              >
                Monto Total a Pagar en Finiquito:
              </span>
              <span
                style={{ fontSize: "20px", fontWeight: 800, color: "#ef4444" }}
              >
                {formatCLP(
                  indemnizacionMesAviso +
                    indemnizacionAnos +
                    feriadoProporcional,
                )}
              </span>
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
                background: "#ef4444",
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
              {saving ? "Procesando..." : "Emitir Finiquito"}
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
          <FileX
            size={32}
            color="var(--text-muted)"
            style={{ margin: "0 auto 12px" }}
          />
          <p
            style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}
          >
            No hay finiquitos emitidos.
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
                    "Causal Legal",
                    "Fecha Finiquito",
                    "Monto Total",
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
                {items.map((item, i) => (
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
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <User size={14} color="var(--text-muted)" />
                        <div>
                          <div
                            style={{
                              fontSize: "13px",
                              fontWeight: 600,
                              color: "var(--text-primary)",
                            }}
                          >
                            {item.trabajadorNombre}
                          </div>
                          <div
                            style={{
                              fontSize: "11px",
                              color: "var(--text-secondary)",
                              fontFamily: "monospace",
                            }}
                          >
                            {item.rut}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td
                      style={{
                        padding: "14px 16px",
                        fontSize: "11px",
                        color: "var(--text-primary)",
                        fontWeight: 500,
                      }}
                    >
                      {item.causal}
                    </td>
                    <td
                      style={{
                        padding: "14px 16px",
                        fontSize: "12px",
                        color: "var(--text-secondary)",
                      }}
                    >
                      {new Date(item.fechaFiniquito).toLocaleDateString(
                        "es-CL",
                      )}
                    </td>
                    <td
                      style={{
                        padding: "14px 16px",
                        fontSize: "13px",
                        color: "var(--text-primary)",
                        fontWeight: 700,
                      }}
                    >
                      {formatCLP(item.montoTotal)}
                    </td>
                    <td style={{ padding: "14px 16px" }}>
                      {item.estado === "Generado" && (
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
                          Por Firmar
                        </span>
                      )}
                      {item.estado === "Firmado" && (
                        <span
                          style={{
                            padding: "4px 8px",
                            background: "rgba(52, 152, 219, 0.1)",
                            color: "var(--primary)",
                            borderRadius: "4px",
                            fontSize: "10px",
                            fontWeight: 700,
                            textTransform: "uppercase",
                          }}
                        >
                          Firmado (Notaría)
                        </span>
                      )}
                      {item.estado === "Pagado" && (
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
                          Pagado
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
