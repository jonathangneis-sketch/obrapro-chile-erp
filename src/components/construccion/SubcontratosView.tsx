"use client";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import { contieneTexto } from "@/lib/utils/contieneTexto";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { ROLES_CERTIFICA_F30 } from "@/lib/domain/rbac/permissions";
import { SubcontratoRepository } from "@/lib/repositories/SubcontratoRepo";
import { Subcontrato, EspecialidadSubcontrato } from "@/types/subcontratos";
import {
  ShieldCheck,
  ShieldAlert,
  Plus,
  Search,
  Building2,
  FileCheck,
  FileWarning,
  Loader2,
  X,
} from "lucide-react";
import { B2BButton } from "@/components/b2b/B2BButton";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";

const ESPECIALIDADES: EspecialidadSubcontrato[] = [
  "clima",
  "ascensores",
  "pintura",
  "estructura",
  "electrico",
  "sanitario",
  "terminaciones",
  "movimiento_tierra",
  "otro",
];

const sty = {
  page: {
    padding: "1.5rem",
    maxWidth: 1600,
    margin: "0 auto",
    display: "flex",
    flexDirection: "column" as const,
    gap: "1.5rem",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    flexWrap: "wrap" as const,
    gap: "1rem",
  },
  titleRow: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    color: "var(--text-primary)",
    fontSize: "1.25rem",
    fontWeight: 700,
  },
  subtitle: {
    color: "var(--text-secondary)",
    fontSize: "0.8rem",
    marginTop: "0.25rem",
  },
  search: {
    background: "var(--bg-surface)",
    border: "1px solid var(--border-default)",
    borderRadius: "0.5rem",
    padding: "0.75rem",
    display: "flex",
    gap: "0.75rem",
    alignItems: "center",
  },
  searchInner: { flex: 1, minWidth: 0, position: "relative" as const },
  searchInput: {
    width: "100%",
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    borderRadius: "0.375rem",
    padding: "0.5rem 0.75rem 0.5rem 2.25rem",
    color: "var(--text-primary)",
    fontSize: "0.875rem",
    outline: "none",
    boxSizing: "border-box" as const,
  },
  searchIcon: {
    position: "absolute" as const,
    left: "0.625rem",
    top: "50%",
    transform: "translateY(-50%)",
    color: "var(--text-muted)",
    pointerEvents: "none" as const,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
    gap: "1rem",
  },
  card: {
    background: "var(--bg-surface)",
    borderRadius: "0.75rem",
    border: "1px solid var(--border-default)",
    overflow: "hidden",
    display: "flex",
    flexDirection: "column" as const,
  },
  cardBlocked: {
    background: "var(--bg-surface)",
    borderRadius: "0.75rem",
    border: "1px solid var(--status-error)",
    overflow: "hidden",
    display: "flex",
    flexDirection: "column" as const,
  },
  cardBody: {
    padding: "1rem",
    flex: 1,
    display: "flex",
    flexDirection: "column" as const,
    gap: "0.5rem",
  },
  row: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "0.5rem",
    fontSize: "0.8rem",
  },
  divider: { borderTop: "1px solid var(--border-subtle)", margin: "0.5rem 0" },
  tag: {
    fontSize: "0.65rem",
    padding: "0.15rem 0.5rem",
    borderRadius: "9999px",
    fontWeight: 700,
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
    background: "var(--bg-elevated)",
    border: "1px solid var(--border-default)",
    color: "var(--text-secondary)",
  },
  mono: {
    fontFamily: "var(--font-mono, monospace)",
    fontSize: "0.75rem",
    color: "var(--text-muted)",
  },
  emptyState: {
    textAlign: "center" as const,
    padding: "5rem 1rem",
    border: "2px dashed var(--border-subtle)",
    borderRadius: "0.75rem",
    background: "var(--bg-surface)",
  },
  primaryBtn: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    background: "var(--primary)",
    color: "var(--text-inverse)",
    padding: "0.5rem 1rem",
    borderRadius: "0.5rem",
    fontWeight: 600,
    fontSize: "0.875rem",
    border: "none",
    cursor: "pointer",
  },
  modal: {
    position: "fixed" as const,
    inset: 0,
    background: "rgba(0,0,0,0.6)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 50,
  },
  modalBox: {
    background: "var(--bg-surface)",
    borderRadius: "0.75rem",
    border: "1px solid var(--border-default)",
    padding: "1.5rem",
    width: "min(520px, 90vw)",
    maxHeight: "90dvh",
    overflowY: "auto" as const,
    display: "flex",
    flexDirection: "column" as const,
    gap: "1rem",
  },
  modalTitle: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    color: "var(--text-primary)",
    fontWeight: 700,
    fontSize: "1rem",
  },
  label: {
    color: "var(--text-secondary)",
    fontSize: "0.75rem",
    fontWeight: 600,
    display: "block",
    marginBottom: "0.25rem",
  },
  input: {
    width: "100%",
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    borderRadius: "0.375rem",
    padding: "0.5rem 0.75rem",
    color: "var(--text-primary)",
    fontSize: "0.875rem",
    outline: "none",
    boxSizing: "border-box" as const,
  },
  // 2 columnas cuando caben (~2×200 px); en móvil, 1 sola.
  formGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))",
    gap: "0.75rem",
  },
  checkRow: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    fontSize: "0.8rem",
    color: "var(--text-primary)",
  },
  alertBox: {
    background: "color-mix(in srgb, var(--status-warning) 12%, transparent)",
    border: "1px solid color-mix(in srgb, var(--status-warning) 35%, transparent)",
    borderRadius: "0.375rem",
    padding: "0.5rem 0.75rem",
    display: "flex",
    gap: "0.5rem",
    alignItems: "flex-start",
    fontSize: "0.75rem",
    color: "var(--status-warning)",
    marginTop: "0.25rem",
  },
};

interface FormData {
  razonSocial: string;
  rut: string;
  especialidad: EspecialidadSubcontrato;
  montoContratoNeto: string;
  porcentajeRetencionGarantia: string;
  tieneF30AlDia: boolean;
  tieneF30_1AlDia: boolean;
  vencimientoF30: string;
}

const emptyForm = (): FormData => ({
  razonSocial: "",
  rut: "",
  especialidad: "otro",
  montoContratoNeto: "",
  porcentajeRetencionGarantia: "5",
  // Default seguro: un subcontratista recién creado no tiene aún ningún
  // certificado F30/F30-1 verificado. Antes el formulario partía marcado
  // como "al día" (true), lo que dejaba pasar el hard-block de compliance
  // en edpService.aprobarEDP/SubcontratoRepo/KanbanAprobacionesView desde
  // el día 1 salvo que alguien desmarcara la casilla a mano — exactamente
  // al revés de lo que protege la responsabilidad solidaria (Ley de
  // Subcontratación). Debe quedar en falso hasta que se verifique y marque
  // explícitamente.
  tieneF30AlDia: false,
  tieneF30_1AlDia: false,
  vencimientoF30: "",
});

const formatCLP = (n: number) => formatCLPCanonical(n);

export function SubcontratosView({ projectId }: { projectId: string }) {
  const [subcontratos, setSubcontratos] = useState<Subcontrato[]>([]);
  const [filtro, setFiltro] = useState("");
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState<FormData>(emptyForm());
  const [saving, setSaving] = useState(false);

  const { sesion, user } = useAuth();
  const repo = new SubcontratoRepository();
  const certificaF30 = ROLES_CERTIFICA_F30.includes(sesion?.rolAplicacion ?? "");

  async function loadData() {
    if (!sesion?.organizationId) return;
    setLoading(true);
    try {
      const data = await repo.listSubcontratos(
        projectId,
        sesion.organizationId,
      );
      setSubcontratos(data);
    } catch (error: unknown) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, sesion?.organizationId]);

  const handleSubmit = async () => {
    if (!sesion?.organizationId || !form.rut || !form.razonSocial) return;
    setSaving(true);
    try {
      await repo.addSubcontrato(projectId, form.rut, {
        organizationId: sesion.organizationId,
        projectId,
        razonSocial: form.razonSocial,
        especialidad: form.especialidad,
        montoContratoNeto:
          parseFloat(form.montoContratoNeto.replace(/\./g, "")) || 0,
        porcentajeRetencionGarantia:
          parseFloat(form.porcentajeRetencionGarantia) || 5,
        tieneF30AlDia: form.tieneF30AlDia,
        tieneF30_1AlDia: form.tieneF30_1AlDia,
        vencimientoF30: form.vencimientoF30 || undefined,
        creadoPor: user?.uid || "",
      });
      setShowModal(false);
      setForm(emptyForm());
      await loadData();
    } catch (error: unknown) {
      console.error(error);
      toast.error(mensajeErrorUsuario(error, "No se pudo guardar el subcontrato."));
    } finally {
      setSaving(false);
    }
  };

  const filtrados = subcontratos.filter(
    (s) =>
      filtro === "" ||
      contieneTexto(s.razonSocial, filtro.toLowerCase()) ||
      contieneTexto(s.id, filtro.toLowerCase()) ||
      contieneTexto(s.especialidad, filtro),
  );

  return (
    <div style={sty.page}>
      <EncabezadoPagina
        icono={ShieldCheck}
        seccion="Obra"
        titulo="Control de subcontratos"
        descripcion="Compliance laboral y financiero para evitar responsabilidad solidaria."
        acciones={
          <B2BButton icon={Plus} onClick={() => setShowModal(true)}>
            Nuevo subcontrato
          </B2BButton>
        }
      />

      {/* Búsqueda */}
      <div style={sty.search}>
        <div style={sty.searchInner}>
          <Search size={16} style={sty.searchIcon} />
          <input aria-label="Buscar por Razón Social, RUT o Especialidad..."
            type="text"
            placeholder="Buscar por Razón Social, RUT o Especialidad..."
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            style={sty.searchInput}
          />
        </div>
      </div>

      {/* Contenido */}
      {loading ? (
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            padding: "3rem 0",
          }}
        >
          <Loader2
            size={32}
            className="animate-spin"
            style={{ color: "var(--text-muted)" }}
          />
        </div>
      ) : filtrados.length === 0 ? (
        <div style={sty.emptyState}>
          <Building2
            size={48}
            style={{ margin: "0 auto 1rem", color: "var(--text-muted)" }}
          />
          <h3
            style={{
              color: "var(--text-primary)",
              fontWeight: 700,
              fontSize: "1rem",
            }}
          >
            {subcontratos.length === 0
              ? "No hay subcontratos registrados"
              : "Sin resultados"}
          </h3>
          <p
            style={{
              color: "var(--text-secondary)",
              fontSize: "0.875rem",
              marginTop: "0.25rem",
            }}
          >
            {subcontratos.length === 0
              ? "Registra al primer contratista para comenzar el control de compliance."
              : "Intenta con otro término de búsqueda."}
          </p>
        </div>
      ) : (
        <div style={sty.grid}>
          <AnimatePresence>
            {filtrados.map((s) => (
              <motion.div
                key={s.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                style={s.tieneF30_1AlDia ? sty.card : sty.cardBlocked}
              >
                <div
                  style={{
                    height: 4,
                    background: s.tieneF30_1AlDia
                      ? "var(--primary)"
                      : "var(--status-error)",
                  }}
                />
                <div style={sty.cardBody}>
                  <div style={sty.row}>
                    <div style={{ minWidth: 0 }}>
                      <h3
                        style={{
                          fontWeight: 700,
                          color: "var(--text-primary)",
                          fontSize: "0.875rem",
                          lineHeight: 1.3,
                        }}
                      >
                        {s.razonSocial}
                      </h3>
                      <span style={{ ...sty.mono, wordBreak: "break-all" }}>
                        {s.id}
                      </span>
                    </div>
                    <span style={sty.tag}>
                      {(s.especialidad ?? "Sin especialidad").replace("_", " ")}
                    </span>
                  </div>

                  <div style={sty.divider} />

                  <div style={sty.row}>
                    <span
                      style={{
                        color: "var(--text-secondary)",
                        fontSize: "0.75rem",
                      }}
                    >
                      Monto Contrato
                    </span>
                    <span
                      style={{
                        ...sty.mono,
                        color: "var(--text-primary)",
                        fontWeight: 600,
                      }}
                    >
                      {formatCLP(s.montoContratoNeto)}
                    </span>
                  </div>
                  <div style={sty.row}>
                    <span
                      style={{
                        color: "var(--text-secondary)",
                        fontSize: "0.75rem",
                      }}
                    >
                      Retención ({s.porcentajeRetencionGarantia}%)
                    </span>
                    <span
                      style={{ ...sty.mono, color: "var(--text-secondary)" }}
                    >
                      {formatCLP(
                        s.montoContratoNeto *
                          (s.porcentajeRetencionGarantia / 100),
                      )}
                    </span>
                  </div>

                  <div style={sty.divider} />

                  <div style={sty.row}>
                    <span
                      style={{
                        color: "var(--text-secondary)",
                        fontSize: "0.75rem",
                        fontWeight: 600,
                      }}
                    >
                      Cert. F30 (Antecedentes)
                    </span>
                    {s.tieneF30AlDia ? (
                      <FileCheck size={16} style={{ color: "var(--status-success)" }} />
                    ) : (
                      <FileWarning size={16} style={{ color: "var(--status-error)" }} />
                    )}
                  </div>
                  <div style={sty.row}>
                    <span
                      style={{
                        color: "var(--text-secondary)",
                        fontSize: "0.75rem",
                        fontWeight: 600,
                      }}
                    >
                      Cert. F30-1 (Cumplimiento)
                    </span>
                    {s.tieneF30_1AlDia ? (
                      <FileCheck size={16} style={{ color: "var(--status-success)" }} />
                    ) : (
                      <FileWarning size={16} style={{ color: "var(--status-error)" }} />
                    )}
                  </div>

                  {!s.tieneF30_1AlDia && (
                    <div
                      style={{
                        background: "color-mix(in srgb, var(--status-error) 10%, transparent)",
                        border: "1px solid color-mix(in srgb, var(--status-error) 35%, transparent)",
                        borderRadius: "0.375rem",
                        padding: "0.5rem 0.75rem",
                        display: "flex",
                        gap: "0.5rem",
                        alignItems: "flex-start",
                        marginTop: "0.25rem",
                      }}
                    >
                      <ShieldAlert
                        size={14}
                        style={{
                          color: "var(--status-error)",
                          flexShrink: 0,
                          marginTop: 1,
                        }}
                      />
                      <p
                        style={{
                          fontSize: "0.7rem",
                          color: "var(--status-error)",
                          lineHeight: 1.4,
                        }}
                      >
                        Morosidad Laboral: Los pagos están bloqueados
                        preventivamente.
                      </p>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Modal Nuevo Subcontrato */}
      <AnimatePresence>
        {showModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={sty.modal}
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowModal(false);
            }}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              style={sty.modalBox}
            >
              <div style={sty.modalTitle}>
                <span>Registrar Subcontratista</span>
                <button
                  onClick={() => setShowModal(false)}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: "var(--text-muted)",
                  }}
                >
                  <X size={20} />
                </button>
              </div>

              <div style={sty.formGrid}>
                <div style={{ gridColumn: "1 / -1" }}>
                  <label htmlFor="subcontratos-view-razon-social" style={sty.label}>Razón Social</label>
                  <input id="subcontratos-view-razon-social"
                    value={form.razonSocial}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, razonSocial: e.target.value }))
                    }
                    placeholder="Ej: Instalaciones Eléctricas SpA"
                    style={sty.input}
                  />
                </div>
                <div>
                  <label htmlFor="subcontratos-view-rut-sin-puntos-con-guion" style={sty.label}>RUT (sin puntos, con guión)</label>
                  <input id="subcontratos-view-rut-sin-puntos-con-guion"
                    value={form.rut}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, rut: e.target.value }))
                    }
                    placeholder="76123456-9"
                    style={sty.input}
                  />
                </div>
                <div>
                  <label htmlFor="subcontratos-view-especialidad" style={sty.label}>Especialidad</label>
                  <select id="subcontratos-view-especialidad"
                    value={form.especialidad}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        especialidad: e.target.value as EspecialidadSubcontrato,
                      }))
                    }
                    style={sty.input}
                  >
                    {ESPECIALIDADES.map((e) => (
                      <option key={e} value={e}>
                        {e.replace("_", " ")}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="subcontratos-view-monto-contrato-neto-clp" style={sty.label}>Monto Contrato Neto (CLP)</label>
                  <input id="subcontratos-view-monto-contrato-neto-clp"
                    type="number"
                    value={form.montoContratoNeto}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        montoContratoNeto: e.target.value,
                      }))
                    }
                    placeholder="15000000"
                    style={sty.input}
                  />
                </div>
                <div>
                  <label htmlFor="subcontratos-view-retencion-garantia" style={sty.label}>% Retención Garantía</label>
                  <input id="subcontratos-view-retencion-garantia"
                    type="number"
                    value={form.porcentajeRetencionGarantia}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        porcentajeRetencionGarantia: e.target.value,
                      }))
                    }
                    step="0.5"
                    min="0"
                    max="20"
                    style={sty.input}
                  />
                </div>
                <div>
                  <label htmlFor="subcontratos-view-vencimiento-f30-fecha" style={sty.label}>Vencimiento F30 (Fecha)</label>
                  <input id="subcontratos-view-vencimiento-f30-fecha"
                    type="date"
                    value={form.vencimientoF30}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, vencimientoF30: e.target.value }))
                    }
                    style={sty.input}
                  />
                </div>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.5rem",
                    gridColumn: "1 / -1",
                  }}
                >
                  <label style={{ ...sty.label, marginBottom: 0 }}>
                    Estado Certificados Compliance
                  </label>
                  <label style={sty.checkRow}>
                    <input
                      type="checkbox"
                      checked={form.tieneF30AlDia}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          tieneF30AlDia: e.target.checked,
                        }))
                      }
                    />
                    Cert. F30 al día (Antecedentes Laborales)
                  </label>
                  <label style={sty.checkRow}>
                    <input
                      type="checkbox"
                      checked={form.tieneF30_1AlDia}
                      disabled={!certificaF30}
                      title={certificaF30 ? undefined : "El F30-1 lo certifica Administración, Gerencia de Proyecto, Contabilidad o RRHH."}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          tieneF30_1AlDia: e.target.checked,
                        }))
                      }
                    />
                    Cert. F30-1 al día (Cumplimiento Laboral)
                  </label>
                  {!form.tieneF30_1AlDia && (
                    <div style={sty.alertBox}>
                      <ShieldAlert
                        size={14}
                        style={{ color: "var(--status-warning)", flexShrink: 0 }}
                      />
                      Sin F30-1 al día, los pagos a este subcontratista quedarán
                      bloqueados por Responsabilidad Solidaria.
                    </div>
                  )}
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  flexWrap: "wrap",
                  gap: "0.75rem",
                }}
              >
                <button
                  onClick={() => setShowModal(false)}
                  style={{
                    padding: "0.5rem 1rem",
                    borderRadius: "0.375rem",
                    border: "1px solid var(--border-default)",
                    background: "var(--bg-base)",
                    color: "var(--text-secondary)",
                    cursor: "pointer",
                    fontSize: "0.875rem",
                  }}
                >
                  Cancelar
                </button>
                <button
                  onClick={() => void handleSubmit()}
                  disabled={saving || !form.rut || !form.razonSocial}
                  style={{
                    ...sty.primaryBtn,
                    opacity: saving || !form.rut || !form.razonSocial ? 0.5 : 1,
                  }}
                >
                  {saving ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Plus size={16} />
                  )}
                  Registrar
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
