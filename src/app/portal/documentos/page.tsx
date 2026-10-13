"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { FileText, Download, ExternalLink, RefreshCw, FolderOpen, AlertCircle, ShieldCheck, PenTool, CheckCircle2 } from "lucide-react";
import { usePortalSession } from "@/hooks/usePortalSession";
import { FirmaSeguraModal } from "@/components/portal/FirmaSeguraModal";
import { toast } from "sonner";
import { motion } from "framer-motion";

interface DocumentoTrabajador {
  id: string;
  tipo: string;
  titulo: string;
  fecha: string | null;
  url: string | null;
  estado: string; // "activo", "pendiente", "firmado"
  firmado?: boolean;
}

/**
 * Endpoint universal de firma — soporta cualquier tipo de documento laboral.
 * El tipo se mapea al campo que espera el endpoint genérico.
 */
const TIPO_PARA_API: Record<string, string> = {
  Contrato:    "contrato",
  Finiquito:   "finiquito",
  Liquidacion: "liquidacion",
  Permiso:     "permiso",
};

function rutaFirmar(doc: DocumentoTrabajador): string | null {
  // Endpoint universal: /api/portal/documentos/[id]/firmar
  const tipoApi = TIPO_PARA_API[doc.tipo];
  if (tipoApi) return `/api/portal/documentos/${doc.id}/firmar`;
  // Endpoints específicos legacy como fallback
  if (doc.tipo === "Contrato") return `/api/portal/contratos/${doc.id}/firmar`;
  if (doc.tipo === "Finiquito") return `/api/portal/finiquitos/${doc.id}/firmar`;
  return null;
}

function tipoApiParaDoc(doc: DocumentoTrabajador): string {
  return TIPO_PARA_API[doc.tipo] ?? doc.tipo.toLowerCase();
}

export default function DocumentosPage() {
  const router = useRouter();
  const { user, cargando: cargandoSesion, authFetch, salir } = usePortalSession();

  const [documentos, setDocumentos] = useState<DocumentoTrabajador[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Firma Digital State
  const [docAFirmar, setDocAFirmar] = useState<DocumentoTrabajador | null>(null);
  
  useEffect(() => {
    if (!cargandoSesion && !user) router.replace("/portal/login");
  }, [cargandoSesion, user, router]);

  const cargarDocumentos = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const res = await authFetch("/api/portal/documentos");
      if (res.status === 401) { await salir(); router.replace("/portal/login"); return; }
      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(errorText || "No se pudieron cargar los documentos");
      }
      const json = await res.json();
      setDocumentos(json.documentos ?? []);
    } catch (e: any) {
      console.error(e);
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, [authFetch, router, salir]);

  useEffect(() => { if (user) void cargarDocumentos(); }, [user, cargarDocumentos]);

  const handleFirmarDocumento = async (pin: string) => {
    if (!docAFirmar) return;
    const ruta = rutaFirmar(docAFirmar);
    if (!ruta) {
      toast.error("Este documento no se firma desde el portal.");
      throw new Error("Documento no firmable");
    }

    try {
      // Pasamos el tipo en el body para que el endpoint universal sepa
      // qué colección de Firestore debe actualizar.
      const tipo = tipoApiParaDoc(docAFirmar);
      const res = await authFetch(ruta, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin, tipo }),
      });
      const cuerpo = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (cuerpo?.pinNoConfigurado) {
          toast.error("Todavía no configuras tu PIN de Firma. Ve a tu Perfil para configurarlo.");
        } else {
          toast.error(cuerpo?.error ?? "No se pudo firmar el documento.");
        }
        throw new Error(cuerpo?.error ?? "No se pudo firmar el documento.");
      }

      // Se relee del servidor en vez de asumir el nuevo estado en memoria:
      // la fecha de la firma la pone el servidor y es la que vale.
      await cargarDocumentos();
      toast.success(`${docAFirmar.titulo} firmado exitosamente con firma electrónica (Ley 19.799).`);
      setDocAFirmar(null);
    } catch (e) {
      throw e instanceof Error ? e : new Error("No se pudo firmar el documento.");
    }
  };

  if (cargandoSesion || cargando) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[50vh]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-orange-500/20 border-t-blue-600 rounded-full animate-spin" />
          <p className="text-[14px] text-[var(--pt-text-muted)] font-medium">Cargando tus documentos...</p>
        </div>
      </div>
    );
  }

  const parseDate = (d: string | null) => {
    if (!d) return "Fecha no registrada";
    return new Date(d).toLocaleDateString("es-CL", { day: '2-digit', month: 'long', year: 'numeric' });
  };

  const pendientesCount = documentos.filter(d => d.estado === "pendiente").length;

  return (
    <div className="flex-1 p-4 sm:p-8 max-w-5xl mx-auto w-full space-y-6 sm:space-y-8 animate-in fade-in duration-500">
      
      <FirmaSeguraModal
        isOpen={docAFirmar !== null}
        onClose={() => setDocAFirmar(null)}
        onSuccess={handleFirmarDocumento}
        title="Firma Electrónica Avanzada"
        subtitle={`Ingresa tu PIN secreto para firmar: ${docAFirmar?.titulo}`}
        actionText="VALIDANDO IDENTIDAD..."
      />

      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-[var(--pt-border)]">
        <div>
          <h2 className="text-[28px] sm:text-[34px] font-black font-sora text-[var(--pt-text)] tracking-widest uppercase">
            DOCUMENTOS
          </h2>
          <p className="text-[12px] font-mono text-[var(--pt-text-muted)] mt-2 uppercase tracking-wide">
            ACCEDE A TUS CONTRATOS, ANEXOS Y LIQUIDACIONES. FIRMA DOCUMENTOS PENDIENTES.
          </p>
        </div>
        <button
          onClick={() => void cargarDocumentos()}
          disabled={cargando}
          className="self-start md:self-auto flex items-center justify-center gap-2 text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text-muted)] hover:text-[var(--pt-text)] bg-[var(--pt-bg)] hover:pt-card border border-[var(--pt-border)] h-12 px-5 transition-all active:scale-95 disabled:opacity-50"
        >
          <RefreshCw size={16} className={cargando ? "animate-spin" : ""} /> ACTUALIZAR
        </button>
      </div>

      {error && (
        <div className="bg-[var(--pt-danger-soft)] border border-[var(--pt-danger-border)] p-5 flex gap-4 text-[var(--pt-danger)]">
          <AlertCircle size={24} className="shrink-0" />
          <p className="text-[12px] font-mono font-bold uppercase tracking-widest mt-0.5">{error}</p>
        </div>
      )}

      {pendientesCount > 0 && (
        <div className="flex items-start gap-4 p-5 bg-[var(--pt-warn-soft)] border border-[var(--pt-warn-border)] relative">
          <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-[var(--pt-warn)]" />
          <div className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-[var(--pt-warn)]" />

          <div className="w-10 h-10 bg-[var(--pt-bg)] border border-[var(--pt-warn-border)] flex items-center justify-center shrink-0">
            <PenTool size={20} className="text-[var(--pt-warn)]" />
          </div>
          <div>
            <h3 className="text-[13px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)] mb-1">
              TIENES {pendientesCount} DOCUMENTO{pendientesCount > 1 ? "S" : ""} PENDIENTE{pendientesCount > 1 ? "S" : ""} DE FIRMA
            </h3>
            <p className="text-[11px] font-mono uppercase tracking-wide text-[var(--pt-text-muted)] leading-relaxed">
              REVISA Y FIRMA TUS ANEXOS O CONTRATOS PENDIENTES UTILIZANDO TU PIN DE SEGURIDAD.
            </p>
          </div>
        </div>
      )}

      {/* DOCUMENT GRID */}
      {documentos.length === 0 && !error ? (
        <div className="pt-card border border-dashed border-[var(--pt-border)] p-12 flex flex-col items-center justify-center text-center">
          <FolderOpen size={48} className="text-[var(--pt-text-muted)] mb-4" strokeWidth={1.5} />
          <h3 className="text-[14px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)] mb-2">SIN DOCUMENTOS</h3>
          <p className="text-[11px] font-mono uppercase tracking-wide text-[var(--pt-text-muted)] max-w-md">
            AÚN NO TIENES DOCUMENTOS LABORALES REGISTRADOS. APARECERÁN AQUÍ CUANDO SEAN EMITIDOS.
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {documentos.map((doc) => (
            <motion.div 
              layout
              key={doc.id} 
              className={`pt-card border p-6 transition-all flex flex-col relative overflow-hidden ${
                doc.estado === "pendiente" 
                  ? "border-[var(--pt-warn)]" 
                  : "border-[var(--pt-border)]"
              }`}
            >
              <div className="flex items-start justify-between mb-4 relative z-10">
                <div className={`w-12 h-12 border flex items-center justify-center shrink-0 ${
                  doc.estado === "firmado" ? "bg-[var(--pt-ok-soft)] border-[var(--pt-ok-border)] text-[var(--pt-ok)]" :
                  doc.tipo === "Contrato" ? "bg-[var(--pt-accent-soft)] border-[var(--pt-accent-ring)] text-[var(--pt-accent)]" :
                  doc.tipo === "Anexo" ? "bg-[var(--pt-warn-soft)] border-[var(--pt-warn-border)] text-[var(--pt-warn)]" :
                  "bg-[var(--pt-bg)] border-[var(--pt-border)] text-[var(--pt-text-muted)]"
                }`}>
                  {doc.estado === "firmado" ? <ShieldCheck size={20} strokeWidth={1.5} /> : <FileText size={20} strokeWidth={1.5} />}
                </div>
                
                <span className={`px-2.5 py-1 text-[9.5px] font-mono font-bold uppercase tracking-widest border flex items-center gap-1.5 ${
                  doc.estado === "pendiente" ? "bg-[var(--pt-warn-soft)] border-[var(--pt-warn-border)] text-[var(--pt-warn)]" :
                  doc.estado === "firmado" ? "bg-[var(--pt-ok-soft)] border-[var(--pt-ok-border)] text-[var(--pt-ok)]" :
                  "bg-[var(--pt-bg)] border-[var(--pt-border)] text-[var(--pt-text-muted)]"
                }`}>
                  {doc.estado === "pendiente" && <PenTool size={10} />}
                  {doc.estado === "firmado" && <CheckCircle2 size={10} />}
                  {doc.estado}
                </span>
              </div>
              
              <h3 className="text-[14px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)] mb-1 leading-snug relative z-10 truncate">{doc.titulo}</h3>
              <p className="text-[11px] font-mono uppercase tracking-wide text-[var(--pt-text-muted)] font-medium mb-6 relative z-10">EMISIÓN: {parseDate(doc.fecha)}</p>
              
              <div className="mt-auto pt-4 border-t border-[var(--pt-border)] relative z-10 flex flex-col gap-2">
                {doc.estado === "pendiente" && rutaFirmar(doc) ? (
                  <>
                    <button
                      onClick={() => setDocAFirmar(doc)}
                      className="w-full flex items-center justify-center gap-2 text-[12px] font-mono font-bold uppercase tracking-widest text-[#000] bg-[var(--pt-accent)] hover:bg-[var(--pt-accent-hover)] transition-colors h-10 active:scale-95"
                    >
                      <PenTool size={14} /> FIRMAR DOCUMENTO
                    </button>
                    {doc.url && (
                      <a
                         href={doc.url} target="_blank" rel="noopener noreferrer"
                        className="w-full flex items-center justify-center gap-2 text-[11px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text-muted)] hover:text-[var(--pt-text)] transition-colors h-10"
                      >
                        <ExternalLink size={14} /> REVISAR BORRADOR
                      </a>
                    )}
                  </>
                ) : (
                  <>
                    {doc.url ? (
                      <a
                        href={doc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full flex items-center justify-center gap-2 text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)] bg-[var(--pt-bg)] border border-[var(--pt-border)] hover:pt-card transition-colors h-10 active:scale-95"
                      >
                        <Download size={14} /> DESCARGAR COPIA
                      </a>
                    ) : (
                      <button disabled className="w-full flex items-center justify-center gap-2 text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text-muted)] bg-[var(--pt-bg)] border border-[var(--pt-border)] h-10 cursor-not-allowed">
                        <ExternalLink size={14} /> NO DISPONIBLE
                      </button>
                    )}
                  </>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}

    </div>
  );
}
