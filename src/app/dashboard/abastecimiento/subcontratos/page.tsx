"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  FileText,
  Search,
  Filter,
  Plus,
  FileSignature,
  AlertCircle,
  DollarSign,
  Calendar,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { SubcontratoRepository } from "@/lib/repositories/SubcontratoRepo";
import { Subcontrato } from "@/types/subcontratos";
import {
  EngineeringCard,
  StatusBadge,
  TelemetryCard,
} from "@/components/kernel/BaseElements";
import { InputGroup, InputGroupInput } from "@/components/ui/input-group";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { motion } from "framer-motion";


const getF30Variant = (f30: string) => {
  if (f30 === "Al Día") return "green" as const;
  if (f30 === "Pendiente") return "red" as const;
  return "neutral" as const;
};

const getEstadoVariant = (estado: string) => {
  if (estado === "Vigente") return "navy" as const;
  if (estado === "Firma Pendiente") return "orange" as const;
  if (estado === "Finalizado") return "green" as const;
  return "neutral" as const;
};

const fmt = (n: number) => "$" + n.toLocaleString("es-CL");

export default function SubcontratosPage() {
  const { sesion } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    proveedor: "",
    especialidad: "",
    monto: "",
  });

  // ⚠ Barrido #4 Fase 2 (21-jul): antes esta página mostraba 4 subcontratos
  // MOCK (Excavaciones Robles $45M, etc.) y KPIs quemadas ($450M, 1, 3) como
  // si fueran reales. Ahora lee los subcontratos reales de la organización.
  const [subcontratos, setSubcontratos] = useState<Subcontrato[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const orgId = sesion?.organizationId;
    if (!orgId) {
      setLoading(false);
      return;
    }
    let vigente = true;
    const repo = new SubcontratoRepository();
    repo
      .listByOrganizationFlat(orgId)
      .then((data) => {
        if (vigente) setSubcontratos(data);
      })
      .catch((err) => {
        console.error(err);
        if (vigente)
          toast.error(
            "No se pudieron cargar los subcontratos. Revisa tu conexión y recarga.",
          );
      })
      .finally(() => {
        if (vigente) setLoading(false);
      });
    return () => {
      vigente = false;
    };
  }, [sesion?.organizationId]);

  const handleCrear = (e: React.FormEvent) => {
    e.preventDefault();
    // TODO: crear subcontrato real requiere RUT + F30 (fuera de este form).
    setModalOpen(false);
    setForm({ proveedor: "", especialidad: "", monto: "" });
  };

  // View-model: mapea el dominio Subcontrato a las columnas de la tabla.
  // Los campos que el dominio NO rastrea (avance, estado de ciclo de vida)
  // usan valores honestos por defecto — nunca un porcentaje inventado.
  const rows = useMemo(
    () =>
      subcontratos.map((s) => ({
        id: s.id,
        proveedor: s.razonSocial,
        especialidad: s.especialidad,
        monto: s.montoContratoNeto,
        avance: 0, // sin avance registrado en el dominio (honesto, no inventado)
        retencion: Math.round(
          s.montoContratoNeto * (s.porcentajeRetencionGarantia / 100),
        ),
        f30: s.tieneF30AlDia ? "Al Día" : "Pendiente",
        estado:
          s.tieneF30AlDia && s.tieneF30_1AlDia ? "Vigente" : "Firma Pendiente",
      })),
    [subcontratos],
  );

  const filtered = rows.filter(
    (s) =>
      s.proveedor.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.especialidad.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  // KPIs reales computadas desde los subcontratos cargados.
  const kpiActivos = subcontratos.length;
  const kpiMonto = subcontratos.reduce(
    (acc, s) => acc + s.montoContratoNeto,
    0,
  );
  const kpiAlertasF30 = subcontratos.filter(
    (s) => !s.tieneF30AlDia || !s.tieneF30_1AlDia,
  ).length;
  const kpiRetencion = subcontratos.reduce(
    (acc, s) =>
      acc + Math.round(s.montoContratoNeto * (s.porcentajeRetencionGarantia / 100)),
    0,
  );

  return (
    <div
      style={{
        padding: "32px 32px 96px",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        gap: "32px",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: "16px",
        }}
      >
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              marginBottom: "8px",
            }}
          >
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "12px",
                background: "rgba(139,92,246,0.1)",
                border: "1px solid rgba(139,92,246,0.2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <FileText size={20} color="#8B5CF6" />
            </div>
            <h1
              style={{
                fontSize: "24px",
                fontWeight: 900,
                color: "var(--text-primary)",
                letterSpacing: "-0.02em",
                margin: 0,
              }}
            >
              Subcontratos
            </h1>
          </div>
          <p
            style={{
              fontSize: "13px",
              color: "var(--text-secondary)",
              paddingLeft: "52px",
              margin: 0,
            }}
          >
            Gestión de estados de pago (EDP), retenciones y control laboral
            (F30/F30-1).
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "8px 20px",
            background: "#8B5CF6",
            color: "#fff",
            fontSize: "13px",
            fontWeight: 700,
            borderRadius: "12px",
            cursor: "pointer",
            boxShadow: "0 4px 16px rgba(139,92,246,0.25)",
          }}
        >
          <Plus size={16} /> Crear Subcontrato
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <TelemetryCard
          label="Subcontratos Activos"
          value={loading ? "…" : String(kpiActivos)}
          icon={FileSignature}
          color="navy"
        />
        <TelemetryCard
          label="Monto Comprometido"
          value={loading ? "…" : fmt(kpiMonto)}
          icon={DollarSign}
          color="navy"
        />
        <TelemetryCard
          label="Alertas F30/F30-1"
          value={loading ? "…" : String(kpiAlertasF30)}
          icon={AlertCircle}
          color="red"
        />
        <TelemetryCard
          label="Retención Total"
          value={loading ? "…" : fmt(kpiRetencion)}
          icon={Calendar}
          color="orange"
        />
      </div>

      {/* Tabla */}
      <EngineeringCard title="Registro de Contratos" variant="navy">
        {/* Filtros */}
        <div
          style={{
            padding: "16px",
            borderBottom: "1px solid var(--border-default)",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
            background: "var(--bg-base)",
          }}
        >
          <div style={{ width: "100%", maxWidth: "384px" }}>
            <InputGroup>
              <div
                style={{
                  paddingLeft: "12px",
                  paddingRight: "8px",
                  display: "flex",
                  alignItems: "center",
                  color: "var(--text-muted)",
                }}
              >
                <Search size={16} />
              </div>
              <InputGroupInput
                placeholder="Buscar por ID, proveedor o especialidad..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-transparent border-none focus:ring-0 text-sm"
              />
            </InputGroup>
          </div>
          <button
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "8px 16px",
              background: "var(--bg-elevated)",
              border: "1px solid var(--border-default)",
              color: "var(--text-secondary)",
              fontSize: "13px",
              fontWeight: 700,
              borderRadius: "8px",
              cursor: "pointer",
            }}
          >
            <Filter size={16} /> Estado
          </button>
        </div>

        <div style={{ overflowX: "auto" }}>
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
                  background: "var(--bg-elevated)",
                  borderBottom: "1px solid var(--border-default)",
                }}
              >
                {[
                  "ID Contrato",
                  "Proveedor",
                  "Especialidad",
                  "Monto Total",
                  "Avance",
                  "Retenciones (5%)",
                  "Estado F30",
                  "Estado",
                ].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "12px 16px",
                      fontSize: "10px",
                      textTransform: "uppercase",
                      letterSpacing: "0.12em",
                      color: "var(--text-muted)",
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(loading || filtered.length === 0) && (
                <tr>
                  <td
                    colSpan={8}
                    style={{
                      padding: "48px 16px",
                      textAlign: "center",
                      color: "var(--text-muted)",
                      fontSize: "13px",
                    }}
                  >
                    {loading
                      ? "Cargando subcontratos…"
                      : "Sin subcontratos registrados. Crea el primero para comenzar el control de contratos y F30."}
                  </td>
                </tr>
              )}
              {!loading &&
                filtered.map((sub, i) => (
                <motion.tr
                  key={sub.id}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  style={{
                    borderBottom: "1px solid var(--border-subtle)",
                    cursor: "pointer",
                  }}
                  onMouseEnter={(e) =>
                    ((e.currentTarget as HTMLTableRowElement).style.background =
                      "var(--bg-elevated)")
                  }
                  onMouseLeave={(e) =>
                    ((e.currentTarget as HTMLTableRowElement).style.background =
                      "transparent")
                  }
                >
                  <td
                    style={{
                      padding: "16px",
                      fontFamily: "monospace",
                      fontWeight: 700,
                      color: "var(--text-primary)",
                      fontSize: "12px",
                    }}
                  >
                    {sub.id}
                  </td>
                  <td
                    style={{
                      padding: "16px",
                      fontWeight: 600,
                      color: "var(--text-primary)",
                      fontSize: "13px",
                    }}
                  >
                    {sub.proveedor}
                  </td>
                  <td
                    style={{
                      padding: "16px",
                      color: "var(--text-secondary)",
                      fontSize: "13px",
                    }}
                  >
                    {sub.especialidad}
                  </td>
                  <td
                    style={{
                      padding: "16px",
                      fontFamily: "monospace",
                      fontWeight: 700,
                      color: "var(--text-primary)",
                      fontSize: "13px",
                    }}
                  >
                    {fmt(sub.monto)}
                  </td>
                  <td style={{ padding: "16px" }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <div
                        style={{
                          width: "64px",
                          height: "6px",
                          background: "var(--border-subtle)",
                          borderRadius: "999px",
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            height: "100%",
                            borderRadius: "999px",
                            background:
                              sub.avance === 100 ? "#10b981" : "#8B5CF6",
                            width: `${sub.avance}%`,
                          }}
                        />
                      </div>
                      <span
                        style={{
                          fontSize: "10px",
                          fontFamily: "monospace",
                          color: "var(--text-muted)",
                        }}
                      >
                        {sub.avance}%
                      </span>
                    </div>
                  </td>
                  <td
                    style={{
                      padding: "16px",
                      fontFamily: "monospace",
                      color: "var(--text-secondary)",
                      fontSize: "13px",
                    }}
                  >
                    {fmt(sub.retencion)}
                  </td>
                  <td style={{ padding: "16px" }}>
                    <StatusBadge
                      status={sub.f30}
                      variant={getF30Variant(sub.f30)}
                    />
                  </td>
                  <td style={{ padding: "16px" }}>
                    <StatusBadge
                      status={sub.estado}
                      variant={getEstadoVariant(sub.estado)}
                    />
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </EngineeringCard>

      {/* Modal Crear Subcontrato */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent
          style={{ background: "var(--bg-surface)", maxWidth: 480 }}
        >
          <DialogHeader>
            <DialogTitle style={{ color: "var(--text-primary)" }}>
              Nuevo Subcontrato
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={handleCrear}
            style={{ display: "flex", flexDirection: "column", gap: 16 }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                }}
              >
                Razón Social Proveedor
              </label>
              <input
                type="text"
                value={form.proveedor}
                onChange={(e) =>
                  setForm({ ...form, proveedor: e.target.value })
                }
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid var(--border-default)",
                  background: "var(--bg-base)",
                  color: "var(--text-primary)",
                  fontSize: 14,
                }}
                placeholder="Ej. Excavaciones Robles SPA"
                required
              />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                }}
              >
                Especialidad / Partida
              </label>
              <select
                value={form.especialidad}
                onChange={(e) =>
                  setForm({ ...form, especialidad: e.target.value })
                }
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid var(--border-default)",
                  background: "var(--bg-base)",
                  color: "var(--text-primary)",
                  fontSize: 14,
                }}
                required
              >
                <option value="">Seleccione especialidad...</option>
                <option value="Movimiento de Tierras">
                  Movimiento de Tierras
                </option>
                <option value="Obra Gruesa">Obra Gruesa</option>
                <option value="Eléctrico">Eléctrico</option>
                <option value="Clima">Climatización (HVAC)</option>
                <option value="Sanitario">Instalaciones Sanitarias</option>
                <option value="Terminaciones">Terminaciones</option>
              </select>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                }}
              >
                Monto Total Contrato (Neto)
              </label>
              <input
                type="number"
                min="0"
                value={form.monto}
                onChange={(e) => setForm({ ...form, monto: e.target.value })}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid var(--border-default)",
                  background: "var(--bg-base)",
                  color: "var(--text-primary)",
                  fontSize: 14,
                }}
                placeholder="$0"
                required
              />
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 12,
                marginTop: 16,
              }}
            >
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                style={{
                  padding: "8px 16px",
                  background: "transparent",
                  border: "1px solid var(--border-default)",
                  borderRadius: 8,
                  color: "var(--text-secondary)",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                style={{
                  padding: "8px 16px",
                  background: "#8B5CF6",
                  border: "none",
                  borderRadius: 8,
                  color: "#fff",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Crear Contrato
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
