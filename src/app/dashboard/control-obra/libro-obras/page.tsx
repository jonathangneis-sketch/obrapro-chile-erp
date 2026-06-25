"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  collection, query, where, getDocs, addDoc, updateDoc,
  doc, serverTimestamp, Timestamp,
} from "firebase/firestore";
import {
  ref as storageRef, uploadBytesResumable, getDownloadURL,
} from "firebase/storage";
import { db, storage } from "@/lib/firebase";
import {
  Plus, ScrollText, Calendar, User, Building2, X, BookOpen,
  Upload, Image as ImageIcon, Lock, FileDown, CheckCircle2, Camera,
  Trash2, Loader2,
} from "lucide-react";

// ── Types ───────────────────────────────────────────────────────────────
type TipoAsiento =
  | "Faena" | "Visita ITO" | "Visita DOM"
  | "Instrucción" | "Incidente" | "Climática" | "Otro";

interface FirmaData {
  firmadoPor: string;
  firmadoEmail: string;
  firmadoEn: string; // ISO string
  firmadoUID: string;
}

interface AsientoLibro {
  id: string;
  numero: number;
  tipo: TipoAsiento;
  fecha: string;
  hora: string;
  contenido: string;
  autor: string;
  cargoAutor: string;
  proyectoId: string;
  proyectoNombre: string;
  condicionClima?: string;
  firmado: boolean;
  firma?: FirmaData;
  fotos: string[]; // URLs de Firebase Storage
  organizationId: string;
  creadoEn?: Timestamp;
}

// ── Estilos badge por tipo ───────────────────────────────────────────────
const TIPO_BADGE: Record<TipoAsiento, { bg: string; color: string; label: string }> = {
  "Faena":       { bg: "rgba(45,107,228,0.12)",  color: "#2D6BE4", label: "FAENA" },
  "Visita ITO":  { bg: "rgba(16,185,129,0.12)",  color: "#059669", label: "ITO" },
  "Visita DOM":  { bg: "rgba(139,92,246,0.12)",  color: "#7C3AED", label: "DOM" },
  "Instrucción": { bg: "rgba(245,158,11,0.12)",  color: "#D97706", label: "INSTRUCCIÓN" },
  "Incidente":   { bg: "rgba(239,68,68,0.12)",   color: "#DC2626", label: "INCIDENTE" },
  "Climática":   { bg: "rgba(100,116,139,0.14)", color: "#475569", label: "CLIMA" },
  "Otro":        { bg: "rgba(100,116,139,0.10)", color: "#64748B", label: "OTRO" },
};

const TIPOS: TipoAsiento[] = [
  "Faena", "Visita ITO", "Visita DOM", "Instrucción", "Incidente", "Climática", "Otro",
];

const EMPTY_FORM = {
  tipo: "Faena" as TipoAsiento,
  fecha: new Date().toISOString().slice(0, 10),
  hora: new Date().toTimeString().slice(0, 5),
  contenido: "",
  autor: "",
  cargoAutor: "",
  proyectoId: "",
  proyectoNombre: "",
  condicionClima: "",
};

// ── Helpers ─────────────────────────────────────────────────────────────
const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit", year: "numeric" });

// ── Component ────────────────────────────────────────────────────────────
export default function LibroObrasPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<AsientoLibro[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [filtroTipo, setFiltroTipo] = useState<string>("todos");
  const [dragOver, setDragOver] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [signingId, setSigningId] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const printRef = useRef<HTMLDivElement>(null);

  // ── Load data ───────────────────────────────────────────────────────
  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");
    if (isGuest || !sesion?.organizationId) { setLoading(false); return; }

    const load = async () => {
      try {
        const q = query(
          collection(db, "libro_obras"),
          where("organizationId", "==", sesion.organizationId)
        );
        const snap = await getDocs(q);
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() } as AsientoLibro));
        docs.sort((a, b) => b.numero - a.numero);
        setItems(docs);
      } catch (err) { console.error(err); }
      finally { setLoading(false); }
    };
    void load();
  }, [user, sesion]);

  // ── Upload fotos ────────────────────────────────────────────────────
  const uploadFotos = useCallback(async (
    asientoId: string, files: File[]
  ): Promise<string[]> => {
    const urls: string[] = [];
    for (const file of files) {
      const path = `libro_obras/${sesion?.organizationId}/${asientoId}/${Date.now()}_${file.name}`;
      const sRef = storageRef(storage, path);
      await new Promise<void>((resolve, reject) => {
        const task = uploadBytesResumable(sRef, file);
        task.on("state_changed", null, reject, async () => {
          const url = await getDownloadURL(task.snapshot.ref);
          urls.push(url);
          resolve();
        });
      });
    }
    return urls;
  }, [sesion]);

  // ── Save nuevo asiento ───────────────────────────────────────────────
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId || !user) return;
    setSaving(true);
    try {
      const payload = {
        ...form,
        numero: items.length + 1,
        organizationId: sesion.organizationId,
        firmado: false,
        fotos: [] as string[],
        creadoEn: serverTimestamp(),
      };
      const docRef = await addDoc(collection(db, "libro_obras"), payload);

      // Subir fotos si hay
      let fotos: string[] = [];
      if (pendingFiles.length > 0) {
        setUploadingId(docRef.id);
        fotos = await uploadFotos(docRef.id, pendingFiles);
        await updateDoc(doc(db, "libro_obras", docRef.id), { fotos });
        setUploadingId(null);
      }

      const newItem: AsientoLibro = {
        id: docRef.id,
        ...payload,
        fotos,
        creadoEn: undefined,
      };
      setItems(prev => [newItem, ...prev]);
      setForm({ ...EMPTY_FORM });
      setPendingFiles([]);
      setShowForm(false);
    } catch (err) { console.error(err); }
    finally { setSaving(false); }
  };

  // ── Firma inmutable ─────────────────────────────────────────────────
  const handleFirmar = async (asiento: AsientoLibro) => {
    if (!user || asiento.firmado) return;
    if (!window.confirm(`¿Firmar el asiento #${asiento.numero.toString().padStart(4,"0")}? Esta acción es IRREVERSIBLE.`)) return;
    setSigningId(asiento.id);
    try {
      const firma: FirmaData = {
        firmadoPor: user.displayName || asiento.autor,
        firmadoEmail: user.email || "",
        firmadoEn: new Date().toISOString(),
        firmadoUID: user.uid,
      };
      await updateDoc(doc(db, "libro_obras", asiento.id), { firmado: true, firma });
      setItems(prev =>
        prev.map(it => it.id === asiento.id ? { ...it, firmado: true, firma } : it)
      );
    } catch (err) { console.error(err); }
    finally { setSigningId(null); }
  };

  // ── Exportar PDF (vía print CSS) ─────────────────────────────────────
  const handleExportarPDF = async (asiento: AsientoLibro) => {
    setExportingId(asiento.id);
    try {
      const { default: jsPDF } = await import("jspdf");
      const { default: html2canvas } = await import("html2canvas");

      const el = document.getElementById(`asiento-print-${asiento.id}`);
      if (!el) return;

      const canvas = await html2canvas(el, { scale: 2, backgroundColor: "#fff", useCORS: true });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const imgW = pageW - 20;
      const imgH = (canvas.height * imgW) / canvas.width;
      const margin = 10;

      // Header
      pdf.setFillColor(30, 41, 59);
      pdf.rect(0, 0, pageW, 20, "F");
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(13);
      pdf.setFont("helvetica", "bold");
      pdf.text("LIBRO DE OBRAS DIGITAL", margin, 13);
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "normal");
      pdf.text(`Asiento #${asiento.numero.toString().padStart(4, "0")} — LGUC Art. 144`, pageW - margin, 13, { align: "right" });

      // Contenido capturado
      const yStart = 25;
      if (imgH > pageH - yStart - 10) {
        // Multi-página
        let yPos = yStart;
        let srcY = 0;
        while (srcY < canvas.height) {
          const sliceH = Math.min(
            ((pageH - yPos - 10) / imgW) * canvas.width,
            canvas.height - srcY
          );
          const sliceCanvas = document.createElement("canvas");
          sliceCanvas.width = canvas.width;
          sliceCanvas.height = sliceH;
          const ctx = sliceCanvas.getContext("2d");
          ctx?.drawImage(canvas, 0, -srcY);
          pdf.addImage(sliceCanvas.toDataURL("image/png"), "PNG", margin, yPos, imgW, (sliceH * imgW) / canvas.width);
          srcY += sliceH;
          if (srcY < canvas.height) { pdf.addPage(); yPos = 10; }
        }
      } else {
        pdf.addImage(imgData, "PNG", margin, yStart, imgW, imgH);
      }

      // Footer
      const totalPages = (pdf.internal as unknown as { getNumberOfPages: () => number }).getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        pdf.setPage(i);
        pdf.setTextColor(150, 150, 150);
        pdf.setFontSize(7);
        pdf.text(
          `Exportado por ObraPro Chile • ${new Date().toLocaleDateString("es-CL")} • Pág. ${i}/${totalPages}`,
          pageW / 2, pageH - 5, { align: "center" }
        );
      }

      pdf.save(`Asiento_${asiento.numero.toString().padStart(4, "0")}_LOD.pdf`);
    } catch (err) { console.error(err); }
    finally { setExportingId(null); }
  };

  // ── Drag & Drop ──────────────────────────────────────────────────────
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false);
    const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith("image/"));
    setPendingFiles(prev => [...prev, ...files].slice(0, 8));
  };

  const filtered = items.filter(i => filtroTipo === "todos" || i.tipo === filtroTipo);

  // ── Styles ───────────────────────────────────────────────────────────
  const inp: React.CSSProperties = {
    width: "100%", padding: "8px 12px", background: "var(--bg-base)",
    border: "1px solid var(--border-default)", borderRadius: "7px",
    color: "var(--text-primary)", fontSize: "13px", outline: "none",
    boxSizing: "border-box",
  };
  const lbl: React.CSSProperties = {
    display: "block", marginBottom: "5px", fontSize: "10.5px",
    fontWeight: 600, color: "var(--text-secondary)",
    textTransform: "uppercase", letterSpacing: "0.06em",
  };

  return (
    <div style={{ padding: "24px 32px", background: "var(--bg-base)", minHeight: "100vh" }}>

      {/* ── Header ── */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "24px" }}>
        <div>
          <h1 style={{ fontFamily: "Sora, sans-serif", fontSize: "22px", fontWeight: 800, color: "var(--text-primary)", margin: "0 0 4px", letterSpacing: "-0.02em" }}>
            Libro de Obras
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "12.5px", margin: 0 }}>
            Registro cronológico oficial. Obligatorio según LGUC Art. 144 — Fotos • Firmas inmutables • Exportación PDF
          </p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          style={{ display: "flex", alignItems: "center", gap: "7px", background: "var(--primary)", color: "#fff", border: "none", borderRadius: "8px", padding: "9px 16px", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
        >
          <Plus size={15} /> Nuevo Asiento
        </button>
      </div>

      {/* ── KPIs ── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px", marginBottom: "24px" }}>
        {[
          { label: "Total Asientos",   val: items.length },
          { label: "Visitas ITO",      val: items.filter(i => i.tipo === "Visita ITO").length },
          { label: "Incidentes",       val: items.filter(i => i.tipo === "Incidente").length },
          { label: "Asientos Firmados",val: items.filter(i => i.firmado).length },
        ].map(k => (
          <div key={k.label} style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: "10px", padding: "14px 18px" }}>
            <div style={{ fontSize: "24px", fontWeight: 800, color: "var(--text-primary)", lineHeight: 1 }}>{k.val}</div>
            <div style={{ fontSize: "10px", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.07em", marginTop: "3px" }}>{k.label}</div>
          </div>
        ))}
      </div>

      {/* ── Filtros ── */}
      <div style={{ display: "flex", gap: "8px", marginBottom: "20px", flexWrap: "wrap" }}>
        <button
          onClick={() => setFiltroTipo("todos")}
          style={{ padding: "5px 12px", borderRadius: "20px", border: "1px solid", fontSize: "11.5px", fontWeight: 600, cursor: "pointer", borderColor: filtroTipo === "todos" ? "var(--primary)" : "var(--border-default)", background: filtroTipo === "todos" ? "var(--primary)" : "transparent", color: filtroTipo === "todos" ? "#fff" : "var(--text-secondary)" }}
        >Todos</button>
        {TIPOS.map(t => (
          <button key={t} onClick={() => setFiltroTipo(t)}
            style={{ padding: "5px 12px", borderRadius: "20px", border: "1px solid", fontSize: "11.5px", fontWeight: 600, cursor: "pointer", borderColor: filtroTipo === t ? TIPO_BADGE[t].color : "var(--border-default)", background: filtroTipo === t ? TIPO_BADGE[t].bg : "transparent", color: filtroTipo === t ? TIPO_BADGE[t].color : "var(--text-secondary)" }}
          >{t}</button>
        ))}
      </div>

      {/* ── Timeline ── */}
      <div style={{ position: "relative", paddingLeft: "32px" }}>
        <div style={{ position: "absolute", left: "11px", top: 0, bottom: 0, width: "2px", background: "var(--border-default)" }} />

        {loading ? (
          <div style={{ padding: "48px 0", textAlign: "center", color: "var(--text-muted)", fontSize: "13px" }}>Cargando asientos...</div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: "64px 0", textAlign: "center" }}>
            <BookOpen size={32} color="var(--text-muted)" style={{ marginBottom: "12px" }} />
            <p style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}>
              {items.length === 0 ? "El Libro de Obras está vacío. Crea el primer asiento." : "No hay asientos de este tipo."}
            </p>
          </div>
        ) : (
          filtered.map(asiento => {
            const badge = TIPO_BADGE[asiento.tipo];
            const isExporting = exportingId === asiento.id;
            const isSigning = signingId === asiento.id;
            return (
              <div key={asiento.id} style={{ position: "relative", marginBottom: "20px" }}>
                {/* Dot */}
                <div style={{ position: "absolute", left: "-26px", top: "20px", width: "12px", height: "12px", borderRadius: "50%", background: asiento.firmado ? "#059669" : badge.color, border: "2px solid var(--bg-base)", flexShrink: 0 }} />

                {/* Card — también sirve como target de impresión */}
                <div id={`asiento-print-${asiento.id}`} style={{ background: "var(--bg-surface)", border: `1px solid ${asiento.firmado ? "rgba(5,150,105,0.3)" : "var(--border-subtle)"}`, borderRadius: "12px", padding: "18px 22px" }}>

                  {/* Top row */}
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "12px", gap: "12px", flexWrap: "wrap" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                      <span style={{ fontFamily: "monospace", fontSize: "12px", fontWeight: 700, color: "var(--text-muted)" }}>#{asiento.numero.toString().padStart(4, "0")}</span>
                      <span style={{ fontSize: "10px", fontWeight: 800, padding: "3px 8px", borderRadius: "4px", background: badge.bg, color: badge.color, letterSpacing: "0.08em" }}>{badge.label}</span>
                      {asiento.firmado && (
                        <span style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "10px", fontWeight: 700, padding: "3px 8px", borderRadius: "4px", background: "rgba(5,150,105,0.1)", color: "#059669" }}>
                          <Lock size={10} /> FIRMADO
                        </span>
                      )}
                    </div>
                    {/* Acciones */}
                    <div style={{ display: "flex", gap: "8px" }}>
                      {!asiento.firmado && (
                        <button
                          onClick={() => handleFirmar(asiento)}
                          disabled={isSigning}
                          title="Firmar asiento (irreversible)"
                          style={{ display: "flex", alignItems: "center", gap: "5px", padding: "5px 11px", background: "rgba(5,150,105,0.1)", color: "#059669", border: "1px solid rgba(5,150,105,0.3)", borderRadius: "6px", fontSize: "11px", fontWeight: 700, cursor: "pointer" }}
                        >
                          {isSigning ? <Loader2 size={11} className="animate-spin" /> : <CheckCircle2 size={11} />}
                          Firmar
                        </button>
                      )}
                      <button
                        onClick={() => handleExportarPDF(asiento)}
                        disabled={isExporting}
                        title="Exportar a PDF"
                        style={{ display: "flex", alignItems: "center", gap: "5px", padding: "5px 11px", background: "rgba(45,107,228,0.08)", color: "var(--primary)", border: "1px solid rgba(45,107,228,0.25)", borderRadius: "6px", fontSize: "11px", fontWeight: 700, cursor: "pointer" }}
                      >
                        {isExporting ? <Loader2 size={11} className="animate-spin" /> : <FileDown size={11} />}
                        PDF
                      </button>
                    </div>
                  </div>

                  {/* Meta */}
                  <div style={{ display: "flex", alignItems: "center", gap: "14px", fontSize: "11.5px", color: "var(--text-muted)", marginBottom: "12px", flexWrap: "wrap" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                      <Calendar size={11} /> {fmt(asiento.fecha)} {asiento.hora}
                    </span>
                    {asiento.proyectoNombre && (
                      <span style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                        <Building2 size={11} /> {asiento.proyectoNombre}
                      </span>
                    )}
                    {asiento.condicionClima && (
                      <span>☁️ {asiento.condicionClima}</span>
                    )}
                  </div>

                  {/* Contenido */}
                  <p style={{ fontSize: "13.5px", color: "var(--text-primary)", lineHeight: 1.7, margin: "0 0 14px", whiteSpace: "pre-wrap" }}>
                    {asiento.contenido}
                  </p>

                  {/* Galería de fotos */}
                  {asiento.fotos && asiento.fotos.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "14px" }}>
                      {asiento.fotos.map((url, i) => (
                        <a key={i} href={url} target="_blank" rel="noreferrer">
                          <img
                            src={url} alt={`Foto ${i + 1}`}
                            style={{ width: "80px", height: "80px", objectFit: "cover", borderRadius: "8px", border: "1px solid var(--border-subtle)", cursor: "pointer" }}
                          />
                        </a>
                      ))}
                      <div style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "11px", color: "var(--text-muted)", alignSelf: "flex-end" }}>
                        <Camera size={11} /> {asiento.fotos.length} foto{asiento.fotos.length > 1 ? "s" : ""}
                      </div>
                    </div>
                  )}

                  {/* Sello de firma */}
                  {asiento.firmado && asiento.firma && (
                    <div style={{ padding: "10px 14px", background: "rgba(5,150,105,0.06)", border: "1px solid rgba(5,150,105,0.2)", borderRadius: "8px", marginBottom: "12px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "3px" }}>
                        <Lock size={11} color="#059669" />
                        <span style={{ fontSize: "10.5px", fontWeight: 800, color: "#059669", textTransform: "uppercase", letterSpacing: "0.07em" }}>Sello de Firma Digital</span>
                      </div>
                      <p style={{ fontSize: "11.5px", color: "var(--text-secondary)", margin: 0, lineHeight: 1.5 }}>
                        Firmado por <strong style={{ color: "var(--text-primary)" }}>{asiento.firma.firmadoPor}</strong>
                        {" "}({asiento.firma.firmadoEmail})<br />
                        <span style={{ fontFamily: "monospace", fontSize: "10.5px" }}>
                          {new Date(asiento.firma.firmadoEn).toLocaleString("es-CL")}
                          {" · UID: "}{asiento.firma.firmadoUID.slice(0, 12)}…
                        </span>
                      </p>
                    </div>
                  )}

                  {/* Autor */}
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", paddingTop: "10px", borderTop: "1px solid var(--border-subtle)" }}>
                    <User size={12} color="var(--text-muted)" />
                    <span style={{ fontSize: "11.5px", color: "var(--text-secondary)" }}>
                      <strong style={{ color: "var(--text-primary)" }}>{asiento.autor}</strong>
                      {asiento.cargoAutor && ` — ${asiento.cargoAutor}`}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* ── Modal nuevo asiento ── */}
      {showForm && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.65)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }}
          onClick={() => setShowForm(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={e => e.stopPropagation()}
            style={{ background: "var(--bg-surface)", borderRadius: "16px", padding: "28px", width: "100%", maxWidth: "600px", maxHeight: "92vh", overflowY: "auto" }}
          >
            {/* Modal Header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "22px" }}>
              <h2 style={{ fontFamily: "Sora, sans-serif", fontSize: "18px", fontWeight: 800, color: "var(--text-primary)", margin: 0 }}>
                Nuevo Asiento — #{(items.length + 1).toString().padStart(4, "0")}
              </h2>
              <button type="button" onClick={() => setShowForm(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}><X size={18} /></button>
            </div>

            {/* Grid campos */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
              <div>
                <label style={lbl}>Tipo de Asiento *</label>
                <select value={form.tipo} onChange={e => setForm(p => ({ ...p, tipo: e.target.value as TipoAsiento }))} style={inp}>
                  {TIPOS.map(t => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label style={lbl}>Fecha *</label>
                <input type="date" required value={form.fecha} onChange={e => setForm(p => ({ ...p, fecha: e.target.value }))} style={inp} />
              </div>
              <div>
                <label style={lbl}>Hora</label>
                <input type="time" value={form.hora} onChange={e => setForm(p => ({ ...p, hora: e.target.value }))} style={inp} />
              </div>
              <div>
                <label style={lbl}>Condición Climática</label>
                <input type="text" value={form.condicionClima} onChange={e => setForm(p => ({ ...p, condicionClima: e.target.value }))} style={inp} placeholder="Ej: Soleado 18°C" />
              </div>
              <div style={{ gridColumn: "span 2" }}>
                <label style={lbl}>Contenido del Asiento *</label>
                <textarea
                  required value={form.contenido}
                  onChange={e => setForm(p => ({ ...p, contenido: e.target.value }))}
                  style={{ ...inp, minHeight: "100px", resize: "vertical" }}
                  placeholder="Describe detalladamente: trabajos ejecutados, personal en obra, visitas, instrucciones, eventos relevantes..."
                />
              </div>
              <div>
                <label style={lbl}>Autor *</label>
                <input type="text" required value={form.autor} onChange={e => setForm(p => ({ ...p, autor: e.target.value }))} style={inp} placeholder="Nombre completo" />
              </div>
              <div>
                <label style={lbl}>Cargo</label>
                <input type="text" value={form.cargoAutor} onChange={e => setForm(p => ({ ...p, cargoAutor: e.target.value }))} style={inp} placeholder="Jefe de Terreno, ITO..." />
              </div>
              <div style={{ gridColumn: "span 2" }}>
                <label style={lbl}>Proyecto</label>
                <input type="text" value={form.proyectoNombre} onChange={e => setForm(p => ({ ...p, proyectoNombre: e.target.value }))} style={inp} placeholder="Nombre del proyecto" />
              </div>

              {/* Drag & Drop fotos */}
              <div style={{ gridColumn: "span 2" }}>
                <label style={lbl}>Evidencia Fotográfica (máx. 8 fotos)</label>
                <div
                  onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={onDrop}
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    border: `2px dashed ${dragOver ? "var(--primary)" : "var(--border-default)"}`,
                    borderRadius: "10px", padding: "20px", textAlign: "center",
                    cursor: "pointer", background: dragOver ? "rgba(45,107,228,0.05)" : "var(--bg-base)",
                    transition: "all 0.2s",
                  }}
                >
                  <Upload size={20} color="var(--text-muted)" style={{ marginBottom: "6px" }} />
                  <p style={{ margin: 0, fontSize: "12px", color: "var(--text-secondary)" }}>
                    Arrastra fotos aquí o <span style={{ color: "var(--primary)", fontWeight: 700 }}>haz clic para seleccionar</span>
                  </p>
                  <p style={{ margin: "4px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>JPG, PNG, WEBP • Se subirán al guardar el asiento</p>
                </div>
                <input
                  ref={fileInputRef} type="file" accept="image/*" multiple
                  style={{ display: "none" }}
                  onChange={e => {
                    const files = Array.from(e.target.files || []);
                    setPendingFiles(prev => [...prev, ...files].slice(0, 8));
                  }}
                />
                {/* Preview de fotos pendientes */}
                {pendingFiles.length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "10px" }}>
                    {pendingFiles.map((f, i) => (
                      <div key={i} style={{ position: "relative" }}>
                        <img
                          src={URL.createObjectURL(f)} alt={f.name}
                          style={{ width: "64px", height: "64px", objectFit: "cover", borderRadius: "7px", border: "1px solid var(--border-subtle)" }}
                        />
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); setPendingFiles(prev => prev.filter((_, j) => j !== i)); }}
                          style={{ position: "absolute", top: "-5px", right: "-5px", background: "#DC2626", border: "none", borderRadius: "50%", width: "16px", height: "16px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}
                        >
                          <Trash2 size={9} color="#fff" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Acciones modal */}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "24px" }}>
              <button type="button" onClick={() => { setShowForm(false); setPendingFiles([]); }}
                style={{ background: "transparent", color: "var(--text-secondary)", border: "1px solid var(--border-default)", borderRadius: "7px", padding: "9px 18px", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}>
                Cancelar
              </button>
              <button type="submit" disabled={saving || !!uploadingId}
                style={{ background: "var(--primary)", color: "#fff", border: "none", borderRadius: "7px", padding: "9px 20px", fontSize: "13px", fontWeight: 700, cursor: (saving || !!uploadingId) ? "not-allowed" : "pointer", opacity: (saving || !!uploadingId) ? 0.7 : 1, display: "flex", alignItems: "center", gap: "7px" }}>
                {saving || uploadingId ? <><Loader2 size={14} className="animate-spin" /> {uploadingId ? "Subiendo fotos..." : "Registrando..."}</> : "Registrar Asiento"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
