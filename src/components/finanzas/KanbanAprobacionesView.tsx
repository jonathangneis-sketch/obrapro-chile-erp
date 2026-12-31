"use client";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { B2BButton } from "@/components/b2b/B2BButton";
import {
  formatFechaConOpciones,
  formatCLP as formatCLPCanonical,
} from "@/lib/formato";
import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { ROLES_APRUEBA_PAGOS } from "@/lib/domain/rbac/permissions";
import { SubcontratoRepository } from "@/lib/repositories/SubcontratoRepo";
import {
  AprobacionPago,
  EstadoAprobacion,
  Subcontrato,
} from "@/types/subcontratos";
import {
  CheckCircle,
  ShieldAlert,
  Plus,
  Loader2,
  ArrowRight,
  FileSignature,
  X,
  AlertTriangle,
} from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { toast } from "sonner";
import { IVA_TASA, IVA_DIVISOR_BRUTO } from "@/lib/kernel/constants/tributario";

const COLUMNAS: { id: EstadoAprobacion; title: string; accent: string }[] = [
  { id: "recibido", title: "Recibido", accent: "var(--text-muted)" },
  { id: "vb_terreno", title: "V°B° Terreno", accent: "var(--primary)" },
  {
    id: "vb_prevencion",
    title: "V°B° Prevención",
    accent: "var(--status-warning)",
  },
  { id: "vb_finanzas", title: "V°B° Finanzas", accent: "var(--status-info)" },
  { id: "pagado", title: "Pagado", accent: "var(--status-success)" },
];

const sty = {
  page: {
    maxWidth: "100%",
    overflow: "hidden",
    display: "flex",
    flexDirection: "column" as const,
    gap: "1.5rem",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    flexShrink: 0,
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
  board: {
    flex: 1,
    display: "flex",
    gap: "1rem",
    overflowX: "auto" as const,
    paddingBottom: "1rem",
  },
  col: {
    flexShrink: 0,
    background: "var(--bg-surface)",
    borderRadius: "0.75rem",
    border: "1px solid var(--border-default)",
    display: "flex",
    flexDirection: "column" as const,
    maxHeight: "75dvh",
  },
  colHead: {
    padding: "0.75rem 1rem",
    borderBottom: "1px solid var(--border-default)",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    borderRadius: "0.75rem 0.75rem 0 0",
  },
  colBody: {
    padding: "0.75rem",
    flex: 1,
    overflowY: "auto" as const,
    display: "flex",
    flexDirection: "column" as const,
    gap: "0.75rem",
  },
  card: {
    background: "var(--bg-elevated)",
    borderRadius: "0.5rem",
    border: "1px solid var(--border-default)",
    padding: "1rem",
  },
  cardBlocked: {
    background: "var(--bg-elevated)",
    borderRadius: "0.5rem",
    border: "1px solid var(--status-error)",
    padding: "1rem",
  },
  empty: {
    textAlign: "center" as const,
    padding: "2rem 0",
    color: "var(--text-muted)",
    fontSize: "0.75rem",
    border: "2px dashed var(--border-subtle)",
    borderRadius: "0.5rem",
  },
  mono: {
    fontFamily: "var(--font-mono, monospace)",
    fontSize: "0.7rem",
    color: "var(--text-muted)",
  },
  tag: {
    fontSize: "0.65rem",
    padding: "0.15rem 0.5rem",
    borderRadius: "9999px",
    fontWeight: 700,
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
  },
  row: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: "0.75rem",
  },
  amtBox: {
    background: "var(--bg-surface)",
    border: "1px solid var(--border-subtle)",
    borderRadius: "0.375rem",
    padding: "0.5rem",
    display: "flex",
    flexWrap: "wrap" as const,
    gap: "0.25rem 0.5rem",
    justifyContent: "space-between",
    alignItems: "center",
    margin: "0.75rem 0",
  },
  sigLine: {
    display: "flex",
    alignItems: "center",
    gap: "0.25rem",
    fontSize: "0.65rem",
    color: "var(--status-success)",
  },
  btn: {
    width: "100%",
    padding: "0.5rem",
    borderRadius: "0.375rem",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "0.5rem",
    fontSize: "0.75rem",
    fontWeight: 700,
    cursor: "pointer",
    border: "none",
    background: "var(--primary)",
    color: "var(--text-inverse)",
    transition: "opacity 0.15s",
  },
  btnBlock: {
    width: "100%",
    padding: "0.5rem",
    borderRadius: "0.375rem",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "0.5rem",
    fontSize: "0.75rem",
    fontWeight: 700,
    cursor: "not-allowed",
    border: "none",
    background:
      "color-mix(in srgb, var(--status-error) 12%, var(--bg-surface))",
    color: "var(--status-error)",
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
    whiteSpace: "nowrap" as const,
  },
  modal: {
    position: "fixed" as const,
    inset: 0,
    background: "rgba(0,0,0,0.6)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "1rem",
    zIndex: 50,
  },
  modalBox: {
    background: "var(--bg-surface)",
    borderRadius: "0.75rem",
    border: "1px solid var(--border-default)",
    padding: "1.5rem",
    width: "min(480px, 100%)",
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
    gap: "0.75rem",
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
  alertBox: {
    background:
      "color-mix(in srgb, var(--status-warning) 12%, var(--bg-surface))",
    border:
      "1px solid color-mix(in srgb, var(--status-warning) 45%, transparent)",
    borderRadius: "0.5rem",
    padding: "0.75rem 1rem",
    display: "flex",
    gap: "0.5rem",
    alignItems: "flex-start",
  },
};

interface NuevaAprobacionForm {
  subcontratoId: string;
  montoNetoCobrado: string;
  descripcion: string;
}

const formatCLP = (n: number) => formatCLPCanonical(n);

export function KanbanAprobacionesView({ projectId }: { projectId: string }) {
  const [aprobaciones, setAprobaciones] = useState<AprobacionPago[]>([]);
  const [subcontratos, setSubcontratos] = useState<Record<string, Subcontrato>>(
    {},
  );
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState<NuevaAprobacionForm>({
    subcontratoId: "",
    montoNetoCobrado: "",
    descripcion: "",
  });
  const [saving, setSaving] = useState(false);
  const [blockAlert, setBlockAlert] = useState<string | null>(null);

  const { sesion, user } = useAuth();
  const repo = new SubcontratoRepository();

  async function loadData() {
    if (!sesion?.organizationId) return;
    setLoading(true);
    try {
      const [aprobData, subcData] = await Promise.all([
        repo.listAprobaciones(projectId),
        repo.listSubcontratos(projectId, sesion.organizationId),
      ]);
      setAprobaciones(aprobData);
      const dict: Record<string, Subcontrato> = {};
      subcData.forEach((s) => {
        dict[s.id] = s;
      });
      setSubcontratos(dict);
    } catch (error) {
      console.error(error);
      const msg = mensajeErrorUsuario(error, "Error desconocido");
      toast.error("Error al cargar subcontratos: " + msg);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setTimeout(() => void loadData(), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, sesion?.organizationId]);

  const subcList = Object.values(subcontratos);

  const handleSubmit = async () => {
    if (
      !sesion?.organizationId ||
      !form.subcontratoId ||
      !form.montoNetoCobrado
    )
      return;
    const sub = subcontratos[form.subcontratoId];
    if (!sub) return;

    setSaving(true);
    try {
      const neto =
        parseFloat(
          form.montoNetoCobrado.replace(/\./g, "").replace(",", "."),
        ) || 0;
      await repo.addAprobacion(projectId, {
        organizationId: sesion.organizationId,
        projectId,
        subcontratoId: sub.id,
        montoNetoCobrado: neto,
        montoIva: Math.round(neto * IVA_TASA),
        montoTotal: Math.round(neto * IVA_DIVISOR_BRUTO),
        retencionAplicada: Math.round(
          neto * (sub.porcentajeRetencionGarantia / 100),
        ),
        montoLiquido:
          Math.round(neto * IVA_DIVISOR_BRUTO) -
          Math.round(neto * (sub.porcentajeRetencionGarantia / 100)),
        estadoActual: "recibido",
        descripcion: form.descripcion || "Estado de Pago",
      });
      setShowModal(false);
      setForm({ subcontratoId: "", montoNetoCobrado: "", descripcion: "" });
      await loadData();
    } catch (error) {
      console.error(error);
      const msg =
        mensajeErrorUsuario(error, "Inténtalo de nuevo.");
      toast.error("No se pudo registrar el estado de pago. " + msg);
    } finally {
      setSaving(false);
    }
  };

  const moveCard = async (aprobId: string, nuevoEstado: EstadoAprobacion) => {
    if (!user) return;

    if (
      (nuevoEstado === "vb_finanzas" || nuevoEstado === "pagado") &&
      !ROLES_APRUEBA_PAGOS.includes(sesion?.rolAplicacion ?? "")
    ) {
      setBlockAlert(
        "El visto bueno de Finanzas y el pago los registra Administración, Gerencia de Proyecto o Contabilidad.",
      );
      return;
    }

    if (nuevoEstado === "vb_finanzas") {
      const aprob = aprobaciones.find((a) => a.id === aprobId);
      if (aprob) {
        const sub = subcontratos[aprob.subcontratoId];
        if (sub && !sub.tieneF30_1AlDia) {
          setBlockAlert(
            `Bloqueo de Compliance: "${sub.razonSocial}" no tiene su Certificado F30-1 al día. No se puede autorizar el pago (Responsabilidad Solidaria).`,
          );
          return;
        }
      }
    }

    const firmaData: Record<string, { uid: string; fecha: string }> = {};
    const ts = new Date().toISOString();
    if (nuevoEstado === "vb_terreno")
      firmaData.firmaTerreno = { uid: user.uid, fecha: ts };
    if (nuevoEstado === "vb_prevencion")
      firmaData.firmaPrevencion = { uid: user.uid, fecha: ts };
    if (nuevoEstado === "vb_finanzas")
      firmaData.firmaFinanzas = { uid: user.uid, fecha: ts };

    try {
      await repo.updateEstadoAprobacion(
        projectId,
        aprobId,
        nuevoEstado,
        firmaData,
      );
      await loadData();
    } catch (error) {
      console.error(error);
      // El bloqueo de cumplimiento se detecta en el error original; en pantalla
      // va solo el motivo (mensajeErrorUsuario quita el prefijo técnico).
      const crudo = (error as { message?: string } | null)?.message ?? "";
      if (crudo.includes("ComplianceError")) {
        setBlockAlert(mensajeErrorUsuario(error));
      } else {
        const msg = mensajeErrorUsuario(error, "No se pudo actualizar el estado.");
        setBlockAlert(msg);
        toast.error(msg);
      }
    }
  };

  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          height: "50dvh",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Loader2
          style={{ color: "var(--text-muted)", width: 32, height: 32 }}
          className="animate-spin"
        />
      </div>
    );
  }

  return (
    <div className="p-4 @md:p-6" style={sty.page}>
      <EncabezadoPagina
        icono={CheckCircle}
        seccion="Finanzas de obra"
        titulo="Kanban de aprobaciones"
        descripcion="Flujo de liberación de fondos para subcontratos. Firmas digitales automatizadas."
        acciones={
          <B2BButton icon={Plus} onClick={() => setShowModal(true)}>
            Ingresar factura / EDP
          </B2BButton>
        }
      />

      {/* Alerta bloqueo compliance */}
      <AnimatePresence>
        {blockAlert && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            style={sty.alertBox}
          >
            <AlertTriangle
              size={18}
              style={{ color: "var(--status-warning)", flexShrink: 0 }}
            />
            <div
              style={{
                flex: 1,
                minWidth: 0,
                fontSize: "0.8rem",
                color: "var(--text-primary)",
              }}
            >
              <strong>Bloqueo de Compliance —</strong> {blockAlert}
            </div>
            <B2BButton
              onClick={() => setBlockAlert(null)}
              tamano="icono"
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                color: "var(--text-primary)",
              }}
            >
              <X size={16} />
            </B2BButton>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tablero Kanban */}
      <div className="snap-x" style={sty.board} tabIndex={0} role="region" aria-label="Tablero de aprobaciones">
        {COLUMNAS.map((col) => {
          const cards = aprobaciones.filter((a) => a.estadoActual === col.id);
          return (
            <div
              key={col.id}
              className="w-[85%] @md:w-[300px] snap-start"
              style={sty.col}
            >
              <div
                style={{ ...sty.colHead, borderTop: `3px solid ${col.accent}` }}
              >
                <span
                  style={{
                    fontWeight: 700,
                    fontSize: "0.8rem",
                    color: "var(--text-primary)",
                  }}
                >
                  {col.title}
                </span>
                <span
                  style={{
                    ...sty.tag,
                    background: "var(--bg-base)",
                    color: "var(--text-secondary)",
                    border: "1px solid var(--border-default)",
                  }}
                >
                  {cards.length}
                </span>
              </div>
              <div style={sty.colBody}>
                <AnimatePresence>
                  {cards.length === 0 ? (
                    <div style={sty.empty}>Sin elementos</div>
                  ) : (
                    cards.map((card) => {
                      const sub = subcontratos[card.subcontratoId];
                      const colIdx = COLUMNAS.findIndex((c) => c.id === col.id);
                      const nextCol = COLUMNAS[colIdx + 1];
                      const isBlocked =
                        col.id === "vb_prevencion" &&
                        sub &&
                        !sub.tieneF30_1AlDia;

                      return (
                        <motion.div
                          key={card.id}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          style={isBlocked ? sty.cardBlocked : sty.card}
                        >
                          <div style={sty.row}>
                            <span style={sty.mono}>
                              #{card.id.substring(0, 6).toUpperCase()}
                            </span>
                            {isBlocked && (
                              <span
                                style={{
                                  ...sty.tag,
                                  background:
                                    "color-mix(in srgb, var(--status-error) 12%, var(--bg-surface))",
                                  color: "var(--status-error)",
                                }}
                              >
                                <ShieldAlert
                                  size={10}
                                  style={{ display: "inline", marginRight: 2 }}
                                />
                                Bloqueado F30
                              </span>
                            )}
                          </div>
                          <h4
                            style={{
                              fontWeight: 700,
                              color: "var(--text-primary)",
                              fontSize: "0.875rem",
                              margin: "0.5rem 0 0.25rem",
                              overflowWrap: "anywhere",
                            }}
                          >
                            {sub?.razonSocial ?? "Subcontrato Desconocido"}
                          </h4>
                          <p
                            style={{
                              fontSize: "0.75rem",
                              color: "var(--text-secondary)",
                              marginBottom: "0.75rem",
                            }}
                          >
                            {card.descripcion}
                          </p>
                          <div style={sty.amtBox}>
                            <span
                              style={{
                                fontSize: "0.65rem",
                                color: "var(--text-muted)",
                                fontWeight: 700,
                                textTransform: "uppercase",
                                letterSpacing: "0.05em",
                              }}
                            >
                              Líquido a Pagar
                            </span>
                            <span
                              style={{
                                fontFamily: "var(--font-mono, monospace)",
                                fontWeight: 700,
                                color: "var(--primary)",
                                fontSize: "0.875rem",
                                whiteSpace: "nowrap",
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {formatCLP(card.montoLiquido)}
                            </span>
                          </div>
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: "0.2rem",
                              marginBottom: "0.75rem",
                            }}
                          >
                            {card.firmaTerreno && (
                              <div style={sty.sigLine}>
                                <FileSignature size={10} /> V°B° Terreno:{" "}
                                {formatFechaConOpciones(
                                  new Date(card.firmaTerreno.fecha),
                                )}
                              </div>
                            )}
                            {card.firmaPrevencion && (
                              <div style={sty.sigLine}>
                                <FileSignature size={10} /> V°B° Prev.:{" "}
                                {formatFechaConOpciones(
                                  new Date(card.firmaPrevencion.fecha),
                                )}
                              </div>
                            )}
                            {card.firmaFinanzas && (
                              <div style={sty.sigLine}>
                                <FileSignature size={10} /> V°B° Finanzas:{" "}
                                {formatFechaConOpciones(
                                  new Date(card.firmaFinanzas.fecha),
                                )}
                              </div>
                            )}
                          </div>
                          {nextCol && (
                            <B2BButton
                              onClick={() =>
                                !isBlocked && void moveCard(card.id, nextCol.id)
                              }
                              style={isBlocked ? sty.btnBlock : sty.btn}
                              disabled={isBlocked}
                            >
                              <span>Avanzar a {nextCol.title}</span>
                              <ArrowRight size={14} />
                            </B2BButton>
                          )}
                        </motion.div>
                      );
                    })
                  )}
                </AnimatePresence>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal Nueva Aprobación */}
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
                <span style={{ minWidth: 0 }}>
                  Ingresar Factura / EDP Subcontrato
                </span>
                <B2BButton
                  onClick={() => setShowModal(false)}
                  tamano="icono"
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: "var(--text-muted)",
                  }}
                >
                  <X size={20} />
                </B2BButton>
              </div>

              {subcList.length === 0 ? (
                <div style={{ ...sty.alertBox, background: "var(--bg-base)" }}>
                  <AlertTriangle
                    size={16}
                    style={{ color: "var(--status-warning)" }}
                  />
                  <p
                    style={{
                      fontSize: "0.8rem",
                      color: "var(--text-secondary)",
                    }}
                  >
                    Debes registrar al menos un subcontratista antes de ingresar
                    una aprobación.
                  </p>
                </div>
              ) : (
                <>
                  <div>
                    <label htmlFor="kanban-aprobaciones-view-subcontratista" style={sty.label}>Subcontratista</label>
                    <select id="kanban-aprobaciones-view-subcontratista"
                      value={form.subcontratoId}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          subcontratoId: e.target.value,
                        }))
                      }
                      style={sty.input}
                    >
                      <option value="">Seleccionar...</option>
                      {subcList.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.razonSocial} ({s.id})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="kanban-aprobaciones-view-monto-neto-cobrado-clp" style={sty.label}>Monto Neto Cobrado (CLP)</label>
                    <input id="kanban-aprobaciones-view-monto-neto-cobrado-clp"
                      type="number"
                      value={form.montoNetoCobrado}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          montoNetoCobrado: e.target.value,
                        }))
                      }
                      placeholder="Ej: 2500000"
                      style={sty.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="kanban-aprobaciones-view-descripcion" style={sty.label}>Descripción</label>
                    <input id="kanban-aprobaciones-view-descripcion"
                      type="text"
                      value={form.descripcion}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, descripcion: e.target.value }))
                      }
                      placeholder="Ej: Estado de Pago N°1 — Avance 30%"
                      style={sty.input}
                    />
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      justifyContent: "flex-end",
                      gap: "0.75rem",
                    }}
                  >
                    <B2BButton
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
                    </B2BButton>
                    <B2BButton
                      onClick={() => void handleSubmit()}
                      disabled={
                        saving || !form.subcontratoId || !form.montoNetoCobrado
                      }
                      style={{
                        ...sty.primaryBtn,
                        opacity:
                          saving ||
                          !form.subcontratoId ||
                          !form.montoNetoCobrado
                            ? 0.5
                            : 1,
                      }}
                    >
                      {saving ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <Plus size={16} />
                      )}
                      Ingresar
                    </B2BButton>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
