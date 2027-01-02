"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { contieneTexto } from "@/lib/utils/contieneTexto";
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
import { ROLES_CERTIFICA_F30 } from "@/lib/domain/rbac/permissions";
import { toast } from "sonner";
import { SubcontratoRepository } from "@/lib/repositories/SubcontratoRepo";
import { Subcontrato } from "@/types/subcontratos";
import { projectApplicationService } from "@/lib/services/projectApplicationService";
import { validarRUT } from "@/lib/security/rut";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import { f30SubcontratoAlDia } from "@/lib/domain/abastecimiento/f30Subcontrato";
import { esFechaVencida } from "@/lib/utils/fechaChile";
import {
  EngineeringCard,
  StatusBadge,
  TelemetryCard,
} from "@/components/kernel/BaseElements";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BConfirmModal } from "@/components/b2b/B2BConfirmModal";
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
  if (estado === "F30 pendiente") return "orange" as const;
  if (estado === "Finalizado") return "green" as const;
  return "neutral" as const;
};

const fmt = formatCLP;

export default function SubcontratosPage() {
  const { sesion, user } = useAuth();
  const certificaF30 = ROLES_CERTIFICA_F30.includes(sesion?.rolAplicacion ?? "");
  const [searchTerm, setSearchTerm] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [proyectos, setProyectos] = useState<{ id: string; nombre: string }[]>([]);
  const [form, setForm] = useState({
    proyectoId: "",
    rut: "",
    proveedor: "",
    especialidad: "",
    monto: "",
    retencion: "5",
    tieneF30AlDia: false,
    tieneF30_1AlDia: false,
    vencimientoF30: "",
  });

  // ⚠ Barrido #4 Fase 2 (21-jul): antes esta página mostraba 4 subcontratos
  // ficticios (Excavaciones Robles $45M, etc.) y KPIs quemadas ($450M, 1, 3) como
  // si fueran reales. Ahora lee los subcontratos reales de la organización.
  const [subcontratos, setSubcontratos] = useState<Subcontrato[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmarSinF30, setConfirmarSinF30] = useState(false);

  const cargar = () => {
    const orgId = sesion?.organizationId;
    if (!orgId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const repo = new SubcontratoRepository();
    repo
      .listByOrganizationFlat(orgId)
      .then((data) => setSubcontratos(data))
      .catch((err) => {
        console.error(err);
        toast.error(
          "No se pudieron cargar los subcontratos. Revisa tu conexión y recarga.",
        );
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sesion?.organizationId]);

  useEffect(() => {
    const orgId = sesion?.organizationId;
    if (!orgId) return;
    projectApplicationService
      .listByOrganization(orgId)
      .then((p) => setProyectos(p.map((x) => ({ id: x.id, nombre: x.nombre }))))
      .catch((e) => console.error("Error cargando proyectos:", e));
  }, [sesion?.organizationId]);

  const resetForm = () =>
    setForm({
      proyectoId: "",
      rut: "",
      proveedor: "",
      especialidad: "",
      monto: "",
      retencion: "5",
      tieneF30AlDia: false,
      tieneF30_1AlDia: false,
      vencimientoF30: "",
    });

  const persistirSubcontrato = async () => {
    const orgId = sesion?.organizationId;
    if (!orgId || !user) return;
    const monto = Number(form.monto);
    const retencion = form.retencion.trim() === "" ? 5 : Number(form.retencion);
    const rutLimpio = form.rut.replace(/[.\s]/g, "").toUpperCase();
    setSaving(true);
    try {
      const repo = new SubcontratoRepository();
      await repo.addSubcontrato(form.proyectoId, rutLimpio, {
        organizationId: orgId,
        projectId: form.proyectoId,
        razonSocial: form.proveedor.trim(),
        especialidad: form.especialidad as Subcontrato["especialidad"],
        montoContratoNeto: monto,
        porcentajeRetencionGarantia: retencion,
        tieneF30AlDia: form.tieneF30AlDia,
        tieneF30_1AlDia: form.tieneF30_1AlDia,
        vencimientoF30: form.vencimientoF30 || undefined,
        creadoPor: user.uid,
      });
      toast.success("Subcontrato registrado.");
      setConfirmarSinF30(false);
      setModalOpen(false);
      resetForm();
      cargar();
    } catch (error) {
      console.error("Error creando subcontrato:", error);
      toast.error(
        mensajeErrorUsuario(error, "No se pudo guardar el subcontrato."),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCrear = async (e: React.FormEvent) => {
    e.preventDefault();
    const orgId = sesion?.organizationId;
    if (!orgId || !user) return;

    if (!validarRUT(form.rut)) {
      toast.error("El RUT del subcontratista no es válido. Revisa el dígito verificador.");
      return;
    }
    if (!form.proyectoId) {
      toast.error("Selecciona el proyecto de este subcontrato.");
      return;
    }
    const monto = Number(form.monto);
    if (!Number.isFinite(monto) || monto <= 0) {
      toast.error("El monto del contrato debe ser mayor a 0.");
      return;
    }
    // `Number("0") || 5` convertía una retención de 0% en 5%.
    const retencion = form.retencion.trim() === "" ? 5 : Number(form.retencion);
    if (!Number.isFinite(retencion) || retencion < 0 || retencion > 100) {
      toast.error("La retención de garantía debe estar entre 0 y 100%.");
      return;
    }
    if (!form.proveedor.trim() || !form.especialidad) {
      toast.error("Indica la razón social y la especialidad del subcontratista.");
      return;
    }
    if (!form.tieneF30AlDia || !form.tieneF30_1AlDia) {
      setConfirmarSinF30(true);
      return;
    }

    await persistirSubcontrato();
  };

  // View-model: mapea el dominio Subcontrato a las columnas de la tabla.
  // Los campos que el dominio NO rastrea (avance, estado de ciclo de vida)
  // usan valores honestos por defecto — nunca un porcentaje inventado.
  const rows = useMemo(
    () =>
      subcontratos.map((s) => ({
        id: s.id,
        rut: s.rut ?? s.id.split("__")[1] ?? s.id,
        proyecto: proyectos.find((p) => p.id === s.projectId)?.nombre ?? "",
        proveedor: s.razonSocial,
        especialidad: s.especialidad,
        monto: s.montoContratoNeto,
        retencion: Math.round(
          s.montoContratoNeto * (s.porcentajeRetencionGarantia / 100),
        ),
        // Misma regla que Reportes: un F30 vencido por fecha no está al día.
        f30: s.tieneF30AlDia && !esFechaVencida(s.vencimientoF30) ? "Al Día" : "Pendiente",
        estado: f30SubcontratoAlDia(s) ? "Vigente" : "F30 pendiente",
      })),
    [subcontratos, proyectos],
  );

  const [estadoFiltro, setEstadoFiltro] = useState("");
  const filtered = rows.filter(
    (s) =>
      (!estadoFiltro || s.estado === estadoFiltro) &&
      (contieneTexto(s.proveedor, searchTerm.toLowerCase()) ||
        contieneTexto(s.rut, searchTerm.toLowerCase()) ||
        contieneTexto(s.especialidad, searchTerm.toLowerCase())),
  );

  // KPIs reales computadas desde los subcontratos cargados.
  const kpiActivos = subcontratos.length;
  const kpiMonto = subcontratos.reduce(
    (acc, s) => acc + s.montoContratoNeto,
    0,
  );
  const kpiAlertasF30 = subcontratos.filter((s) => !f30SubcontratoAlDia(s)).length;
  const kpiRetencion = subcontratos.reduce(
    (acc, s) =>
      acc + Math.round(s.montoContratoNeto * (s.porcentajeRetencionGarantia / 100)),
    0,
  );

  return (
    <div
      className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "24px",
        paddingBottom: "96px",
      }}
    >
      <EncabezadoPagina
        className="!mb-0"
        seccion="Abastecimiento"
        icono={FileText}
        titulo="Subcontratos"
        descripcion="Contratos, retenciones y control laboral (F30/F30-1)."
        acciones={
          <button
            onClick={() => setModalOpen(true)}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              padding: "8px 24px",
              background: "var(--accent)",
              color: "var(--text-inverse)",
              fontSize: "var(--tipo-caption)",
              fontWeight: 700,
              borderRadius: "12px",
              cursor: "pointer",
            }}
          >
            <Plus size={16} aria-hidden /> Crear Subcontrato
          </button>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-1 @xl:grid-cols-2 @6xl:grid-cols-4 gap-4">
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
                  paddingLeft: "16px",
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
                className="bg-transparent border-none focus:ring-0 text-cuerpo"
              />
            </InputGroup>
          </div>
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              color: "var(--text-secondary)",
              fontSize: "var(--tipo-caption)",
              fontWeight: 700,
            }}
          >
            <Filter size={16} />
            <select
              aria-label="Filtrar por estado"
              value={estadoFiltro}
              onChange={(e) => setEstadoFiltro(e.target.value)}
              style={{
                padding: "8px 16px",
                background: "var(--bg-elevated)",
                border: "1px solid var(--border-default)",
                color: "var(--text-primary)",
                fontSize: "var(--tipo-caption)",
                borderRadius: "8px",
                maxWidth: "100%",
                minWidth: 0,
              }}
            >
              <option value="">Todos los estados</option>
              <option value="Vigente">Vigente</option>
              <option value="F30 pendiente">F30 pendiente</option>
            </select>
          </label>
        </div>

        <div style={{ overflowX: "auto" }}>
          <div className="overflow-x-auto">
            <table
              style={{
                width: "100%",
                minWidth: 960,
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
                    "RUT",
                    "Proveedor",
                    "Especialidad",
                    "Monto Total",
                    "Avance",
                    "Retención garantía",
                    "Estado F30",
                    "Estado",
                  ].map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: "16px 16px",
                        fontSize: "var(--tipo-caption)",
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
                        fontSize: "var(--tipo-caption)",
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
                        fontSize: "var(--tipo-caption)",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {sub.rut}
                      {sub.proyecto && (
                        <div style={{ fontFamily: "inherit", fontWeight: 500, color: "var(--text-muted)", fontSize: "var(--tipo-caption)" }}>
                          {sub.proyecto}
                        </div>
                      )}
                    </td>
                    <td
                      style={{
                        padding: "16px",
                        fontWeight: 600,
                        color: "var(--text-primary)",
                        fontSize: "var(--tipo-caption)",
                      }}
                    >
                      {sub.proveedor}
                    </td>
                    <td
                      style={{
                        padding: "16px",
                        color: "var(--text-secondary)",
                        fontSize: "var(--tipo-caption)",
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
                        fontSize: "var(--tipo-caption)",
                        whiteSpace: "nowrap",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {fmt(sub.monto)}
                    </td>
                    <td
                      style={{
                        padding: "16px",
                        fontSize: "var(--tipo-caption)",
                        color: "var(--text-muted)",
                      }}
                      title="El avance físico del subcontrato aún no se registra en el sistema"
                    >
                      Sin registro
                    </td>
                    <td
                      style={{
                        padding: "16px",
                        fontFamily: "monospace",
                        color: "var(--text-secondary)",
                        fontSize: "var(--tipo-caption)",
                        whiteSpace: "nowrap",
                        fontVariantNumeric: "tabular-nums",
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
        </div>
      </EngineeringCard>

      {/* Modal Crear Subcontrato */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent
          style={{ background: "var(--bg-surface)", maxWidth: "min(480px, calc(100vw - 2rem))", maxHeight: "90dvh", overflowY: "auto" }}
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
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <label htmlFor="subcontratos-proyecto"
                style={{
                  fontSize: "var(--tipo-caption)",
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                }}
              >
                Proyecto
              </label>
              <select id="subcontratos-proyecto"
                value={form.proyectoId}
                onChange={(e) => setForm({ ...form, proyectoId: e.target.value })}
                style={{
                  width: "100%",
                  padding: "8px 16px",
                  borderRadius: 8,
                  border: "1px solid var(--border-default)",
                  background: "var(--bg-base)",
                  color: "var(--text-primary)",
                  fontSize: "var(--tipo-cuerpo)",
                }}
                required
              >
                <option value="">Selecciona un proyecto…</option>
                {proyectos.map((p) => (
                  <option key={p.id} value={p.id}>{p.nombre}</option>
                ))}
              </select>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <label htmlFor="subcontratos-rut-empresa-subcontratista"
                style={{
                  fontSize: "var(--tipo-caption)",
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                }}
              >
                RUT Empresa Subcontratista
              </label>
              <input id="subcontratos-rut-empresa-subcontratista"
                type="text"
                value={form.rut}
                onChange={(e) => setForm({ ...form, rut: e.target.value })}
                style={{
                  width: "100%",
                  padding: "8px 16px",
                  borderRadius: 8,
                  border: "1px solid var(--border-default)",
                  background: "var(--bg-base)",
                  color: "var(--text-primary)",
                  fontSize: "var(--tipo-cuerpo)",
                }}
                placeholder="76.543.210-K"
                required
              />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <label htmlFor="subcontratos-razon-social-proveedor"
                style={{
                  fontSize: "var(--tipo-caption)",
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                }}
              >
                Razón Social Proveedor
              </label>
              <input id="subcontratos-razon-social-proveedor"
                type="text"
                value={form.proveedor}
                onChange={(e) =>
                  setForm({ ...form, proveedor: e.target.value })
                }
                style={{
                  width: "100%",
                  padding: "8px 16px",
                  borderRadius: 8,
                  border: "1px solid var(--border-default)",
                  background: "var(--bg-base)",
                  color: "var(--text-primary)",
                  fontSize: "var(--tipo-cuerpo)",
                }}
                placeholder="Ej. Excavaciones Robles SPA"
                required
              />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <label htmlFor="subcontratos-especialidad-partida"
                style={{
                  fontSize: "var(--tipo-caption)",
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                }}
              >
                Especialidad / Partida
              </label>
              <select id="subcontratos-especialidad-partida"
                value={form.especialidad}
                onChange={(e) =>
                  setForm({ ...form, especialidad: e.target.value })
                }
                style={{
                  width: "100%",
                  padding: "8px 16px",
                  borderRadius: 8,
                  border: "1px solid var(--border-default)",
                  background: "var(--bg-base)",
                  color: "var(--text-primary)",
                  fontSize: "var(--tipo-cuerpo)",
                }}
                required
              >
                <option value="">Seleccione especialidad...</option>
                <option value="movimiento_tierra">Movimiento de Tierras</option>
                <option value="estructura">Obra Gruesa / Estructura</option>
                <option value="electrico">Eléctrico</option>
                <option value="clima">Climatización (HVAC)</option>
                <option value="sanitario">Instalaciones Sanitarias</option>
                <option value="terminaciones">Terminaciones</option>
                <option value="pintura">Pintura</option>
                <option value="ascensores">Ascensores</option>
                <option value="otro">Otro</option>
              </select>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <label htmlFor="subcontratos-monto-total-contrato-neto"
                style={{
                  fontSize: "var(--tipo-caption)",
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                }}
              >
                Monto Total Contrato (Neto)
              </label>
              <input id="subcontratos-monto-total-contrato-neto"
                type="number"
                min="0"
                value={form.monto}
                onChange={(e) => setForm({ ...form, monto: e.target.value })}
                style={{
                  width: "100%",
                  padding: "8px 16px",
                  borderRadius: 8,
                  border: "1px solid var(--border-default)",
                  background: "var(--bg-base)",
                  color: "var(--text-primary)",
                  fontSize: "var(--tipo-cuerpo)",
                }}
                placeholder="$0"
                required
              />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <label htmlFor="subcontratos-retencion-garantia"
                style={{
                  fontSize: "var(--tipo-caption)",
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                }}
              >
                Retención Garantía (%)
              </label>
              <input id="subcontratos-retencion-garantia"
                type="number"
                min="0"
                max="100"
                value={form.retencion}
                onChange={(e) => setForm({ ...form, retencion: e.target.value })}
                style={{
                  width: "100%",
                  padding: "8px 16px",
                  borderRadius: 8,
                  border: "1px solid var(--border-default)",
                  background: "var(--bg-base)",
                  color: "var(--text-primary)",
                  fontSize: "var(--tipo-cuerpo)",
                }}
              />
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
                padding: 16,
                borderRadius: 10,
                border: "1px solid color-mix(in srgb, var(--accent) 25%, transparent)",
                background: "color-mix(in srgb, var(--accent) 6%, transparent)",
              }}
            >
              <span style={{ fontSize: "var(--tipo-caption)", fontWeight: 700, color: "var(--text-primary)" }}>
                Cumplimiento Laboral (Ley 20.123 — Responsabilidad Solidaria)
              </span>
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "var(--tipo-caption)", color: "var(--text-secondary)" }}>
                <input
                  type="checkbox"
                  checked={form.tieneF30AlDia}
                  onChange={(e) => setForm({ ...form, tieneF30AlDia: e.target.checked })}
                />
                F30 al día (Certificado de Antecedentes Laborales)
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "var(--tipo-caption)", color: "var(--text-secondary)" }}>
                <input
                  type="checkbox"
                  checked={form.tieneF30_1AlDia}
                  disabled={!certificaF30}
                  title={certificaF30 ? undefined : "El F30-1 lo certifica Administración, Gerencia de Proyecto, Contabilidad o RRHH."}
                  onChange={(e) => setForm({ ...form, tieneF30_1AlDia: e.target.checked })}
                />
                F30-1 al día (Cumplimiento Laboral — leyes sociales pagadas)
              </label>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <label htmlFor="subcontratos-vencimiento-f30-opcional" style={{ fontSize: "var(--tipo-caption)", color: "var(--text-secondary)" }}>Vencimiento F30 (opcional)</label>
                <input id="subcontratos-vencimiento-f30-opcional"
                  type="date"
                  value={form.vencimientoF30}
                  onChange={(e) => setForm({ ...form, vencimientoF30: e.target.value })}
                  style={{
                    padding: "8px 8px",
                    borderRadius: 8,
                    border: "1px solid var(--border-default)",
                    background: "var(--bg-base)",
                    color: "var(--text-primary)",
                    fontSize: "var(--tipo-caption)",
                  }}
                />
              </div>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "flex-end",
                gap: 16,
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
                  fontSize: "var(--tipo-caption)",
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
                  padding: "8px 16px",
                  background: "var(--accent)",
                  border: "none",
                  borderRadius: 8,
                  color: "var(--text-inverse)",
                  fontSize: "var(--tipo-caption)",
                  fontWeight: 600,
                  cursor: saving ? "not-allowed" : "pointer",
                  opacity: saving ? 0.7 : 1,
                }}
              >
                {saving ? "Guardando…" : "Crear Contrato"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <B2BConfirmModal
        abierto={confirmarSinF30}
        onCerrar={() => setConfirmarSinF30(false)}
        onConfirmar={persistirSubcontrato}
        titulo="Crear subcontrato sin F30 / F30-1 al día"
        mensaje="Este subcontratista NO tiene F30 y/o F30-1 al día. Por responsabilidad solidaria (Ley 20.123) no podrás emitir su Estado de Pago hasta regularizarlo. ¿Deseas crearlo igual?"
        textoConfirmar="Crear de todas formas"
        cargando={saving}
      />
    </div>
  );
}
