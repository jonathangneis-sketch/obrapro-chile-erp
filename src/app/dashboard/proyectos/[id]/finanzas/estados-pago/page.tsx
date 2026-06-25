"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { collection, query, getDocs, addDoc, serverTimestamp, updateDoc, doc, orderBy, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Plus, CheckCircle2, Clock, FileText, Send, DollarSign, X, TrendingUp, Building, Zap } from "lucide-react";
import { EstadoDePago } from "@/types/finanzas";
import { edpToCxc } from "@/lib/domain/integraciones/edpToCxc";

/** Dispara el webhook ERP saliente cuando el EDP llega a "Facturado". Fire-and-forget. */
async function dispararWebhookERP(edp: EdpVisual, proyectoNombre: string, idToken: string) {
  try {
    const iva = edp.montoNetoCobrado * 0.19;
    const total = edp.montoNetoCobrado + iva;
    const retencion = edp.montoNetoCobrado * ((edp.porcentajeRetencionGarantia ?? 5) / 100);

    await fetch('/api/integraciones/erp-webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({
        edp: {
          proyectoId: edp.projectId ?? '',
          proyectoNombre,
          numeroEdp: edp.numeroEdp,
          nombreCorto: edp.nombreCorto ?? '',
          fechaCorte: edp.fechaCorte,
          fechaEmision: edp.fechaEmision ?? new Date().toISOString().split('T')[0],
          porcentajeAvanceAcumulado: edp.porcentajeAvanceAcumulado,
          montoNetoCobrado: edp.montoNetoCobrado,
          iva,
          montoTotal: total,
          porcentajeRetencionGarantia: edp.porcentajeRetencionGarantia ?? 5,
          retencion,
          liquidoAPagar: total - retencion,
          estadoFlujo: 'Facturado',
        },
      }),
    });
  } catch {
    // Fire-and-forget: no bloquea la UI si el webhook falla
  }
}
interface EdpVisual extends EstadoDePago {
  estadoFlujo: "Borrador" | "Enviado" | "Aprobado Mandante" | "Facturado";
}

const formatCLP = (val: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(val);

export default function EstadosPagoPage() {
  const { user, sesion } = useAuth();
  const params = useParams();
  const router = useRouter();
  const projectId = params.id as string;

  const [items, setItems] = useState<EdpVisual[]>([]);
  const [loading, setLoading] = useState(true);
  const [proyectoNombre, setProyectoNombre] = useState("");
  
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const emptyForm: Partial<EdpVisual> = {
    numeroEdp: 1,
    nombreCorto: "",
    fechaCorte: new Date().toISOString().split("T")[0],
    fechaEmision: new Date().toISOString().split("T")[0],
    porcentajeAvanceAcumulado: 0,
    montoNetoCobrado: 0,
    porcentajeRetencionGarantia: 5,
  };
  const [form, setForm] = useState(emptyForm);

  // Derivados del form
  const iva = (form.montoNetoCobrado || 0) * 0.19;
  const total = (form.montoNetoCobrado || 0) + iva;
  const retencion = (form.montoNetoCobrado || 0) * ((form.porcentajeRetencionGarantia || 0) / 100);
  const liquido = total - retencion;

  const fetchData = useCallback(async () => {
    if (!sesion?.organizationId || !projectId) {
      setLoading(false);
      return;
    }
    try {
      const [snap, proyDoc] = await Promise.all([
        getDocs(query(collection(db, `proyectos/${projectId}/estados_de_pago`), orderBy("numeroEdp", "desc"))),
        getDoc(doc(db, "proyectos", projectId)),
      ]);
      const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() } as EdpVisual));
      setItems(docs);
      if (proyDoc.exists()) setProyectoNombre((proyDoc.data().nombre as string) ?? "");
    } catch (e) {
      console.error("Error fetching EDPs", e);
    } finally {
      setLoading(false);
    }
  }, [sesion, projectId]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    const nums = ["numeroEdp", "porcentajeAvanceAcumulado", "montoNetoCobrado", "porcentajeRetencionGarantia"];
    setForm((p) => ({ ...p, [name]: nums.includes(name) ? Number(value) : value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId || !projectId) return;

    setSaving(true);
    try {
      const docData = {
        ...form,
        organizationId: sesion.organizationId,
        projectId,
        montoIvaCobrado: iva,
        montoTotalCobrado: total,
        montoRetencionGarantia: retencion,
        montoLiquidoAPagar: liquido,
        facturado: false,
        estadoPago: "pendiente",
        estadoFlujo: "Borrador",
        creadoPor: user?.uid || "unknown",
        _ts: serverTimestamp(),
      };
      const docRef = await addDoc(collection(db, `proyectos/${projectId}/estados_de_pago`), docData);
      setItems([{ id: docRef.id, ...docData } as EdpVisual, ...items]);
      setShowModal(false);
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const avanzarFlujo = async (edp: EdpVisual) => {
    const estadosFlujo = ["Borrador", "Enviado", "Aprobado Mandante", "Facturado"];
    const curIdx = estadosFlujo.indexOf(edp.estadoFlujo);
    if (curIdx >= estadosFlujo.length - 1) return;

    const nextEstado = estadosFlujo[curIdx + 1] as EdpVisual["estadoFlujo"];
    
    try {
      await updateDoc(doc(db, `proyectos/${projectId}/estados_de_pago`, edp.id), {
        estadoFlujo: nextEstado,
        facturado: nextEstado === "Facturado",
      });

      if (nextEstado === "Aprobado Mandante") {
        await edpToCxc(edp as unknown as Parameters<typeof edpToCxc>[0]);
        toast.success("CxC generada exitosamente");
        router.refresh();
      }

      if (nextEstado === "Facturado") {
        // Webhook ERP: notificar al ERP configurado (Defontana, Nubox, etc.) -- fire & forget
        const idToken = await user?.getIdToken?.() ?? '';
        void dispararWebhookERP({ ...edp, estadoFlujo: nextEstado }, proyectoNombre, idToken);
        toast.success("EDP facturado. Notificando al ERP...", { icon: <Zap size={14} /> });
      }

      setItems(items.map((i) => (i.id === edp.id ? { ...i, estadoFlujo: nextEstado, facturado: nextEstado === "Facturado" } : i)));
    } catch (err) {
      console.error("Error avanzando EDP", err);
    }
  };

  const kpiTotalCobrado = items.reduce((acc, it) => acc + it.montoLiquidoAPagar, 0);
  const kpiPendientes = items.filter(it => it.estadoFlujo === "Borrador" || it.estadoFlujo === "Enviado").length;

  const inputStyle: React.CSSProperties = {
    width: "100%", padding: "10px 14px", background: "var(--bg-base)",
    border: "1px solid var(--border-default)", borderRadius: 8,
    color: "var(--text-primary)", fontSize: 14, outline: "none",
    transition: "border-color 0.2s"
  };

  const labelStyle: React.CSSProperties = {
    display: "block", marginBottom: 6, fontSize: 11, fontWeight: 700,
    color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em"
  };

  if (loading) {
    return (
      <div style={{ padding: 24, minHeight: "100vh", display: "flex", justifyContent: "center", alignItems: "center" }}>
        <motion.div animate={{ opacity: [0.5, 1, 0.5] }} transition={{ repeat: Infinity, duration: 1.5 }} style={{ color: "var(--text-muted)", fontSize: 14, fontWeight: 500 }}>
          Cargando Estados de Pago...
        </motion.div>
      </div>
    );
  }

  return (
    <div style={{ padding: "32px 24px", background: "var(--bg-base)", minHeight: "100vh" }}>
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} style={{ marginBottom: 32, display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 700, color: "var(--text-primary)", margin: 0, letterSpacing: "-0.02em" }}>
            Estados de Pago
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: 14, marginTop: 6, marginBottom: 0, display: "flex", alignItems: "center", gap: 6 }}>
            <Building size={14} /> Control de cobros al mandante. Los EDP aprobados se integran a CxC.
          </p>
        </div>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => { setForm({ ...emptyForm, numeroEdp: items.length + 1 }); setShowModal(true); }}
          style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--primary)", color: "#ffffff", border: "none", borderRadius: 8, padding: "10px 20px", fontSize: 14, fontWeight: 600, cursor: "pointer" }}
        >
          <Plus size={18} /> Nuevo Estado de Pago
        </motion.button>
      </motion.div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16, marginBottom: 32 }}>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
          style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: 16, padding: 20, display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 48, height: 48, borderRadius: 12, background: "rgba(45, 107, 228, 0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <DollarSign size={24} color="var(--primary)" />
          </div>
          <div>
            <div style={{ fontSize: 24, fontWeight: 800, color: "var(--text-primary)", fontFamily: "var(--font-mono)" }}>{formatCLP(kpiTotalCobrado)}</div>
            <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)", marginTop: 2, textTransform: "uppercase" }}>Total Liquido Cobrado</div>
          </div>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: 16, padding: 20, display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 48, height: 48, borderRadius: 12, background: "rgba(245, 158, 11, 0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Clock size={24} color="#f59e0b" />
          </div>
          <div>
            <div style={{ fontSize: 24, fontWeight: 800, color: "var(--text-primary)", fontFamily: "var(--font-mono)" }}>{kpiPendientes}</div>
            <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)", marginTop: 2, textTransform: "uppercase" }}>Pendientes de Aprobacion</div>
          </div>
        </motion.div>
      </div>

      {items.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ padding: 80, textAlign: "center", background: "var(--bg-surface)", border: "1px dashed var(--border-default)", borderRadius: 16 }}>
          <FileText size={48} color="var(--text-muted)" style={{ margin: "0 auto 16px", opacity: 0.5 }} />
          <h3 style={{ margin: "0 0 8px 0", fontSize: 18, fontWeight: 600, color: "var(--text-primary)" }}>No hay Estados de Pago</h3>
          <p style={{ color: "var(--text-muted)", fontSize: 14, margin: 0 }}>Comienza creando el primer Estado de Pago del proyecto.</p>
        </motion.div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {items.map((edp, i) => (
            <motion.div key={edp.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
              style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: 16, overflow: "hidden" }}>
              <div style={{ padding: 24, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
                    <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "var(--text-primary)" }}>EDP N {edp.numeroEdp}</h3>
                    <span style={{ fontSize: 14, color: "var(--text-secondary)", fontWeight: 500 }}>{edp.nombreCorto}</span>
                  </div>
                  <div style={{ display: "flex", gap: 16, fontSize: 13, color: "var(--text-muted)", fontWeight: 500 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 4 }}><Clock size={14} /> Corte: {new Date(edp.fechaCorte).toLocaleDateString("es-CL")}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: 4 }}><TrendingUp size={14} /> Avance: {edp.porcentajeAvanceAcumulado}%</span>
                  </div>
                </div>
                <div style={{ textAlign: "right", background: "var(--bg-elevated)", padding: "12px 20px", borderRadius: 12 }}>
                  <div style={{ fontSize: 22, fontWeight: 800, color: "var(--status-success)", fontFamily: "var(--font-mono)" }}>{formatCLP(edp.montoLiquidoAPagar)}</div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", marginTop: 2, textTransform: "uppercase" }}>Liquido a Pagar</div>
                </div>
              </div>
              <div style={{ background: "var(--bg-elevated)", padding: "20px 24px", borderTop: "1px solid var(--border-subtle)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", flex: 1, maxWidth: 600 }}>
                  {["Borrador", "Enviado", "Aprobado Mandante", "Facturado"].map((step, idx, arr) => {
                    const stepIdx = arr.indexOf(edp.estadoFlujo);
                    const isCompleted = idx <= stepIdx;
                    const isCurrent = idx === stepIdx;
                    return (
                      <React.Fragment key={step}>
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, position: "relative", zIndex: 2 }}>
                          <motion.div initial={false}
                            animate={{ scale: isCurrent ? 1.1 : 1, backgroundColor: isCompleted ? "var(--primary)" : "var(--bg-base)", borderColor: isCompleted ? "var(--primary)" : "var(--border-default)" }}
                            style={{ width: 28, height: 28, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", border: "2px solid", color: isCompleted ? "#fff" : "var(--text-muted)" }}>
                            {isCompleted ? <CheckCircle2 size={16} /> : <span style={{ fontSize: 12, fontWeight: 700 }}>{idx + 1}</span>}
                          </motion.div>
                          <span style={{ fontSize: 11, fontWeight: 700, color: isCurrent ? "var(--primary)" : isCompleted ? "var(--text-primary)" : "var(--text-muted)", textTransform: "uppercase", whiteSpace: "nowrap" }}>{step}</span>
                        </div>
                        {idx < arr.length - 1 && (
                          <div style={{ flex: 1, height: 3, background: idx < stepIdx ? "var(--primary)" : "var(--border-default)", margin: "0 12px", marginTop: -18, borderRadius: 2 }} />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
                {edp.estadoFlujo !== "Facturado" && (
                  <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => avanzarFlujo(edp)}
                    style={{ marginLeft: 32, padding: "8px 16px", background: "var(--bg-base)", border: "1px solid var(--primary)", borderRadius: 8, fontSize: 12, fontWeight: 700, color: "var(--primary)", cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
                    Avanzar <Send size={12} />
                  </motion.button>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {showModal && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowModal(false)}
              style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)", zIndex: 999 }} />
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
              style={{ position: "fixed", top: "50%", left: "50%", transform: "translate(-50%, -50%)", width: "100%", maxWidth: 600, zIndex: 1000 }}>
              <form onSubmit={handleSave} style={{ background: "var(--bg-surface)", borderRadius: 20, display: "flex", flexDirection: "column", overflow: "hidden", boxShadow: "0 24px 48px rgba(0,0,0,0.2)" }}>
                <div style={{ padding: "24px 32px", borderBottom: "1px solid var(--border-subtle)", display: "flex", justifyContent: "space-between", alignItems: "center", background: "var(--bg-elevated)" }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "var(--text-primary)" }}>Nuevo Estado de Pago</h2>
                    <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-muted)" }}>Ingresa los detalles para generar el cobro al mandante.</p>
                  </div>
                  <button type="button" onClick={() => setShowModal(false)} style={{ background: "var(--bg-base)", border: "1px solid var(--border-subtle)", borderRadius: "50%", width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "var(--text-muted)" }}><X size={16} /></button>
                </div>
                <div style={{ padding: 32, display: "flex", flexDirection: "column", gap: 24 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 20 }}>
                    <div>
                      <label style={labelStyle}>N Correlativo</label>
                      <input type="number" name="numeroEdp" value={form.numeroEdp} onChange={handleChange} required style={inputStyle} />
                    </div>
                    <div>
                      <label style={labelStyle}>Nombre / Glosa Corta</label>
                      <input type="text" name="nombreCorto" value={form.nombreCorto} onChange={handleChange} required placeholder="Ej. Fundaciones y Obra Gruesa" style={inputStyle} />
                    </div>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
                    <div>
                      <label style={labelStyle}>Fecha de Corte</label>
                      <input type="date" name="fechaCorte" value={form.fechaCorte} onChange={handleChange} required style={inputStyle} />
                    </div>
                    <div>
                      <label style={labelStyle}>Avance Acumulado (%)</label>
                      <input type="number" name="porcentajeAvanceAcumulado" value={form.porcentajeAvanceAcumulado} onChange={handleChange} required min="0" max="100" style={inputStyle} />
                    </div>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 20 }}>
                    <div>
                      <label style={labelStyle}>Monto Neto a Cobrar ($)</label>
                      <input type="number" name="montoNetoCobrado" value={form.montoNetoCobrado} onChange={handleChange} required min="0" style={{...inputStyle, fontFamily: "var(--font-mono)", fontSize: 16}} />
                    </div>
                    <div>
                      <label style={labelStyle}>Retencion Garantias (%)</label>
                      <input type="number" name="porcentajeRetencionGarantia" value={form.porcentajeRetencionGarantia} onChange={handleChange} required min="0" max="100" style={inputStyle} />
                    </div>
                  </div>
                  <div style={{ background: "var(--bg-base)", padding: 20, borderRadius: 12, border: "1px solid var(--border-subtle)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 8, color: "var(--text-secondary)" }}><span>Monto Neto:</span><span style={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}>{formatCLP(form.montoNetoCobrado || 0)}</span></div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 8, color: "var(--text-secondary)" }}><span>IVA (19%):</span><span style={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}>{formatCLP(iva)}</span></div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 12, color: "var(--status-error)" }}><span>Retencion ({form.porcentajeRetencionGarantia}%):</span><span style={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}>-{formatCLP(retencion)}</span></div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 16, fontWeight: 800, paddingTop: 12, borderTop: "1px dashed var(--border-default)", color: "var(--status-success)" }}>
                      <span>Liquido a Pagar:</span><span style={{ fontFamily: "var(--font-mono)", fontSize: 20 }}>{formatCLP(liquido)}</span>
                    </div>
                  </div>
                </div>
                <div style={{ padding: "20px 32px", borderTop: "1px solid var(--border-subtle)", display: "flex", justifyContent: "flex-end", gap: 16, background: "var(--bg-elevated)" }}>
                  <button type="button" onClick={() => setShowModal(false)} style={{ padding: "10px 20px", border: "1px solid var(--border-default)", background: "var(--bg-base)", color: "var(--text-primary)", borderRadius: 8, cursor: "pointer", fontSize: 14, fontWeight: 600 }}>Cancelar</button>
                  <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} type="submit" disabled={saving} style={{ padding: "10px 24px", border: "none", background: "var(--primary)", color: "#fff", borderRadius: 8, cursor: saving ? "not-allowed" : "pointer", fontSize: 14, fontWeight: 700 }}>
                    {saving ? "Creando..." : "Crear Estado de Pago"}
                  </motion.button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
