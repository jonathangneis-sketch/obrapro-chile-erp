"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { FileText, Download, CheckCircle2, ChevronDown, AlertCircle, ShieldCheck, Loader2, Clock, AlertTriangle, Info, RefreshCw } from "lucide-react";
import { usePortalSession } from "@/hooks/usePortalSession";
import { FirmaSeguraModal } from "@/components/portal/FirmaSeguraModal";
import { toast } from "sonner";

const fmt = (n: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(Math.round(n ?? 0));

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

function periodoLegible(periodo: string): string {
  const [anio, mes] = periodo.split("-");
  const i = Number(mes) - 1;
  if (!anio || Number.isNaN(i) || i < 0 || i > 11) return periodo;
  return `${MESES[i]} ${anio}`;
}

interface DescuentoPrevisionalDTO { porcentaje: number; monto: number; institucion?: string; }
interface LiquidacionDTO {
  id: string; periodo: string; estado: "borrador" | "emitida" | "pagada";
  alcanceLiquido: number; totalHaberes: number; totalDescuentos: number;
  totalImponible: number; totalNoImponible: number; sueldoBase: number;
  horasExtrasMonto: number; gratificacionLegal: number; asignacionMovilizacion: number;
  asignacionColacion: number; viaticos: number; descuentoAFP: DescuentoPrevisionalDTO;
  descuentoSalud: DescuentoPrevisionalDTO; descuentoSeguroCesantia: number;
  impuestoUnico: number; otrosDescuentos: number; emitidaEn: string | null;
  firmadaEn: string | null; tienePdf: boolean; contenidoHash: string | null;
}

export default function RemuneracionesPage() {
  const router = useRouter();
  const { user, cargando: cargandoSesion, authFetch, salir } = usePortalSession();

  const [liquidaciones, setLiquidaciones] = useState<LiquidacionDTO[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandida, setExpandida] = useState<string | null>(null);
  const [descargando, setDescargando] = useState<string | null>(null);
  const [firmando, setFirmando] = useState<string | null>(null);

  // Firma Digital State
  const [liqAFirmar, setLiqAFirmar] = useState<LiquidacionDTO | null>(null);

  useEffect(() => {
    if (!cargandoSesion && !user) router.replace("/portal/login");
  }, [cargandoSesion, user, router]);

  const cargarDatos = useCallback(async () => {
    setCargando(true); setError(null);
    try {
      const res = await authFetch("/api/portal/liquidaciones");
      if (res.status === 401) { await salir(); router.replace("/portal/login"); return; }
      if (!res.ok) throw new Error("No se pudieron cargar tus liquidaciones.");
      const json = await res.json();
      setLiquidaciones(json.liquidaciones ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    } finally { setCargando(false); }
  }, [authFetch, router, salir]);

  useEffect(() => { if (user) void cargarDatos(); }, [user, cargarDatos]);

  const descargarPdf = async (liq: LiquidacionDTO) => {
    setDescargando(liq.id);
    try {
      const res = await authFetch(`/api/portal/liquidaciones/${liq.id}/pdf`);
      if (!res.ok) throw new Error("No se pudo abrir el documento.");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `Liquidacion_${liq.periodo}.pdf`;
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    } catch (e) { setError(e instanceof Error ? e.message : "Error al descargar."); } 
    finally { setDescargando(null); }
  };

  const handleFirmarDocumento = async (pin: string) => {
    if (!liqAFirmar) return;

    setFirmando(liqAFirmar.id);
    setError(null);
    try {
      const res = await authFetch(`/api/portal/liquidaciones/${liqAFirmar.id}/firmar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const cuerpo = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (cuerpo?.pinNoConfigurado) {
          throw new Error("No has configurado tu PIN de Firma. Ve a tu Perfil para configurarlo.");
        }
        throw new Error(cuerpo?.error ?? "No se pudo registrar tu firma.");
      }
      // Se relee del servidor en vez de asumir el nuevo estado en memoria:
      // la fecha de la firma la pone el servidor y es la que vale.
      await cargarDatos();
      toast.success("Liquidación firmada exitosamente con firma electrónica.");
      setLiqAFirmar(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al firmar.");
      throw e;
    } finally {
      setFirmando(null);
    }
  };

  const pendientesDeFirma = useMemo(() => liquidaciones.filter((l) => !l.firmadaEn && l.tienePdf).length, [liquidaciones]);

  if (cargandoSesion || cargando) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[50vh]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-orange-500/20 border-t-orange-600 rounded-full animate-spin" />
          <p className="text-[14px] text-[var(--pt-text-muted)] font-medium">Cargando tus remuneraciones...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 p-4 sm:p-8 max-w-4xl mx-auto w-full space-y-6 sm:space-y-8 animate-in fade-in duration-500">
      
      <FirmaSeguraModal
        isOpen={liqAFirmar !== null}
        onClose={() => setLiqAFirmar(null)}
        onSuccess={handleFirmarDocumento}
        title="Firma de Liquidación"
        subtitle={`Ingresa tu PIN secreto para declarar recibida conforme la liquidación de ${liqAFirmar ? periodoLegible(liqAFirmar.periodo) : ""}.`}
        actionText="VALIDANDO FIRMA..."
      />

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-[var(--pt-border)]">
        <div>
          <h2 className="text-[28px] sm:text-[34px] font-black font-sora text-[var(--pt-text)] tracking-widest uppercase">
            REMUNERACIONES
          </h2>
          <p className="text-[12px] font-mono text-[var(--pt-text-muted)] mt-2 uppercase tracking-wide">
            HISTORIAL DE LIQUIDACIONES Y DOCUMENTOS DE PAGO.
          </p>
        </div>
        <button
          onClick={() => void cargarDatos()}
          disabled={cargando}
          className="self-start md:self-auto flex items-center justify-center gap-2 text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text-muted)] hover:text-[var(--pt-text)] bg-[var(--pt-bg)] hover:pt-card border border-[var(--pt-border)] h-12 px-5 transition-all active:scale-95 disabled:opacity-50"
        >
          <RefreshCw size={16} className={cargando ? "animate-spin" : ""} /> ACTUALIZAR
        </button>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-3 border border-[var(--pt-danger-border)] bg-[var(--pt-danger-soft)] px-5 py-4">
          <AlertCircle size={20} className="text-[var(--pt-danger)] shrink-0 mt-0.5" />
          <p className="text-[12px] font-mono font-bold uppercase text-[var(--pt-danger)]">{error}</p>
        </div>
      )}

      {pendientesDeFirma > 0 && (
        <div className="flex items-start gap-4 p-5 bg-[var(--pt-warn-soft)] border border-[var(--pt-warn-border)] relative">
          <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-[var(--pt-warn)]" />
          <div className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-[var(--pt-warn)]" />
          
          <div className="w-10 h-10 bg-[var(--pt-bg)] border border-[var(--pt-warn-border)] flex items-center justify-center shrink-0">
            <AlertTriangle size={20} className="text-[var(--pt-warn)]" />
          </div>
          <div>
            <h3 className="text-[13px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)] mb-1">
              TIENES {pendientesDeFirma} LIQUIDACIÓN{pendientesDeFirma > 1 ? "ES" : ""} PENDIENTE{pendientesDeFirma > 1 ? "S" : ""} DE FIRMA
            </h3>
            <p className="text-[11px] font-mono uppercase tracking-wide text-[var(--pt-text-muted)] leading-relaxed">
              REVISA Y DECLARA CONFORMES TUS LIQUIDACIONES CON TU PIN DE FIRMA ELECTRÓNICA.
            </p>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {liquidaciones.length === 0 ? (
          <div className="pt-card p-16 text-center border border-dashed border-[var(--pt-border)] flex flex-col items-center">
            <div className="w-16 h-16 bg-[var(--pt-bg)] border border-[var(--pt-border)] flex items-center justify-center mb-4">
              <FileText size={28} className="text-[var(--pt-text-muted)]" strokeWidth={1.5} />
            </div>
            <h3 className="text-[14px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)] mb-2">SIN LIQUIDACIONES</h3>
            <p className="text-[var(--pt-text-muted)] text-[11px] font-mono uppercase tracking-wide max-w-sm leading-relaxed">
              TUS COMPROBANTES DE PAGO APARECERÁN AQUÍ AUTOMÁTICAMENTE EN CUANTO TU EMPLEADOR LOS EMITA.
            </p>
          </div>
        ) : (
          liquidaciones.map((liq) => (
            <TarjetaLiquidacion 
              key={liq.id} liq={liq} abierta={expandida === liq.id} 
              onToggle={() => setExpandida(expandida === liq.id ? null : liq.id)}
              onDescargar={() => void descargarPdf(liq)} onFirmar={() => setLiqAFirmar(liq)}
              descargando={descargando === liq.id} firmando={firmando === liq.id}
            />
          ))
        )}
      </div>
    </div>
  );
}

function TarjetaLiquidacion({ 
  liq, abierta, onToggle, onDescargar, onFirmar, descargando, firmando 
}: { 
  liq: LiquidacionDTO, abierta: boolean, onToggle: () => void,
  onDescargar: () => void, onFirmar: () => void, descargando: boolean, firmando: boolean,
}) {
  return (
    <motion.div
      layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      className={`pt-card border transition-all duration-300 relative ${
        abierta ? "border-[var(--pt-accent)]" : "border-[var(--pt-border)] hover:border-[var(--pt-accent)]"
      }`}
    >
      {abierta && (
        <>
          <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-[var(--pt-accent)]" />
          <div className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-[var(--pt-accent)]" />
        </>
      )}
      {/* HEADER CARD */}
      <button onClick={onToggle} className="w-full p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left bg-transparent">
        <div className="flex items-center gap-5 min-w-0">
          <div className={`w-12 h-12 flex items-center justify-center shrink-0 border transition-colors ${
              liq.firmadaEn ? "bg-[var(--pt-ok-soft)] border-[var(--pt-ok-border)] text-[var(--pt-ok)]" : "bg-[var(--pt-accent-soft)] border-[var(--pt-accent-ring)] text-[var(--pt-accent)]"
            }`}>
            {liq.firmadaEn ? <CheckCircle2 size={22} strokeWidth={2} /> : <FileText size={22} strokeWidth={1.5} />}
          </div>
          <div className="min-w-0">
            <h3 className="text-[14px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)] truncate mb-1.5">
              LIQUIDACIÓN {periodoLegible(liq.periodo)}
            </h3>
            <div className="flex items-center gap-2">
              {liq.firmadaEn ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[var(--pt-ok-soft)] border border-[var(--pt-ok-border)] text-[var(--pt-ok)] text-[10px] font-mono font-bold uppercase tracking-widest">
                  <CheckCircle2 size={12} /> FIRMADA
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[var(--pt-warn-soft)] border border-[var(--pt-warn-border)] text-[var(--pt-warn)] text-[10px] font-mono font-bold uppercase tracking-widest">
                  <Clock size={12} /> PENDIENTE FIRMA
                </span>
              )}
              {liq.firmadaEn && (
                <span className="text-[10px] text-[var(--pt-text-muted)] font-mono uppercase tracking-widest">{new Date(liq.firmadaEn).toLocaleDateString("es-CL")}</span>
              )}
            </div>
          </div>
        </div>
        
        <div className="flex items-center justify-between sm:justify-end gap-5 shrink-0 border-t sm:border-t-0 border-[var(--pt-border)] pt-4 sm:pt-0 mt-2 sm:mt-0">
          <div className="flex flex-col sm:items-end">
            <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text-muted)] mb-1">LÍQUIDO A PAGAR</span>
            <span className="text-[22px] font-black text-[var(--pt-text)] font-mono tracking-tight pt-num">{fmt(liq.alcanceLiquido)}</span>
          </div>
          <div className={`w-8 h-8 flex items-center justify-center transition-colors border ${abierta ? "bg-[var(--pt-bg)] border-[var(--pt-border)]" : "bg-transparent border-transparent"}`}>
            <ChevronDown size={20} className={`text-[var(--pt-text-muted)] transition-transform duration-300 ${abierta ? "rotate-180" : ""}`} strokeWidth={1.5} />
          </div>
        </div>
      </button>

      {/* DETALLE ACORDEÓN */}
      <AnimatePresence initial={false}>
        {abierta && (
          <motion.div
            initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }} className="border-t border-[var(--pt-border)] overflow-hidden bg-[var(--pt-bg)]"
          >
            <div className="p-5 sm:p-8 space-y-8">
              <div className="grid lg:grid-cols-2 gap-8">
                <DetalleBloque titulo="HABERES (INGRESOS)" color="emerald"
                  filas={[
                    ["Sueldo base", liq.sueldoBase], ["Horas extras", liq.horasExtrasMonto],
                    ["Gratificación legal", liq.gratificacionLegal], ["Movilización", liq.asignacionMovilizacion],
                    ["Colación", liq.asignacionColacion], ["Viáticos", liq.viaticos],
                  ]}
                  total={["TOTAL HABERES", liq.totalHaberes]}
                />
                <DetalleBloque titulo="DESCUENTOS (DEDUCCIONES)" color="rose" negativo
                  filas={[
                    [`AFP${liq.descuentoAFP.institucion ? ` (${liq.descuentoAFP.institucion})` : ""}`, liq.descuentoAFP.monto],
                    [`Salud${liq.descuentoSalud.institucion ? ` (${liq.descuentoSalud.institucion})` : ""}`, liq.descuentoSalud.monto],
                    ["Seguro de Cesantía", liq.descuentoSeguroCesantia], ["Impuesto Único", liq.impuestoUnico],
                    ["Otros Descuentos", liq.otrosDescuentos],
                  ]}
                  total={["TOTAL DESCUENTOS", liq.totalDescuentos]}
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-4 pt-4 border-t border-[var(--pt-border)]">
                <button onClick={onDescargar} disabled={!liq.tienePdf || descargando}
                  className="flex-1 flex justify-center items-center gap-2.5 pt-card hover:bg-[var(--pt-elevated)] border border-[var(--pt-border)] text-[var(--pt-text)] h-[52px] text-[12px] font-mono font-bold uppercase tracking-widest transition-all disabled:opacity-50"
                >
                  {descargando ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                  {liq.tienePdf ? "DESCARGAR PDF" : "PDF NO DISPONIBLE"}
                </button>

                {liq.firmadaEn ? (
                  <div className="flex-[2] flex justify-center items-center gap-2.5 bg-[var(--pt-ok-soft)] text-[var(--pt-ok)] h-[52px] text-[12px] font-mono font-bold uppercase tracking-widest border border-[var(--pt-ok-border)] cursor-default">
                    <CheckCircle2 size={18} strokeWidth={2} /> FIRMADA ELECTRÓNICAMENTE
                  </div>
                ) : (
                  <button onClick={onFirmar} disabled={!liq.tienePdf || firmando}
                    className="flex-[2] flex justify-center items-center gap-2.5 bg-[var(--pt-text)] hover:bg-[var(--pt-accent)] border border-transparent hover:border-[var(--pt-accent)] text-[#000] h-[52px] text-[12px] font-mono font-bold uppercase tracking-widest transition-all disabled:opacity-50"
                  >
                    {firmando ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} strokeWidth={1.5} />}
                    FIRMAR LIQUIDACIÓN
                  </button>
                )}
              </div>

              {!liq.firmadaEn && (
                <div className="flex items-start gap-3 px-4 py-3 bg-[var(--pt-warn-soft)] border border-[var(--pt-warn-border)]">
                  <Info size={16} className="text-[var(--pt-warn)] shrink-0 mt-0.5" />
                  <p className="text-[10px] font-mono uppercase tracking-wide text-[var(--pt-text-muted)] leading-relaxed font-bold">
                    AL FIRMAR ESTE DOCUMENTO CON TU PIN SECRETO, DECLARAS HABER RECIBIDO CONFORME LOS 
                    MONTOS DESCRITOS, VALIDANDO LEGALMENTE LA ENTREGA DE ESTA LIQUIDACIÓN.
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function DetalleBloque({ titulo, filas, total, color, negativo = false }: { titulo: string; filas: [string, number][]; total: [string, number]; color: "emerald" | "rose"; negativo?: boolean; }) {
  const visibles = filas.filter(([, monto]) => (monto ?? 0) > 0);
  const colorText = color === "emerald" ? "text-[var(--pt-ok)]" : "text-[var(--pt-danger)]";
  const colorBg = color === "emerald" ? "bg-[var(--pt-ok-soft)]" : "bg-[var(--pt-danger-soft)]";
  const colorBorder = color === "emerald" ? "border-[var(--pt-ok-border)]" : "border-[var(--pt-danger-border)]";

  return (
    <div className={`pt-card border ${colorBorder} overflow-hidden`}>
      <div className={`px-5 py-3 border-b ${colorBorder} ${colorBg}`}>
        <h4 className={`text-[11px] font-mono font-black uppercase tracking-widest ${colorText}`}>{titulo}</h4>
      </div>
      <div className="p-5">
        <div className="space-y-3.5 min-h-[160px]">
          {visibles.length === 0 ? (
            <p className="text-[11px] font-mono uppercase text-[var(--pt-text-muted)]">NO HAY REGISTROS EN ESTE PERIODO.</p>
          ) : (
            visibles.map(([etiqueta, monto]) => (
              <div key={etiqueta} className="flex justify-between items-end gap-4">
                <span className="text-[12px] font-mono font-bold uppercase tracking-wide text-[var(--pt-text-soft)] leading-tight">{etiqueta}</span>
                <span className="font-bold text-[14px] text-[var(--pt-text)] font-mono whitespace-nowrap pt-num">{negativo ? "−" : ""}{fmt(monto)}</span>
              </div>
            ))
          )}
        </div>
        <div className="flex justify-between items-center gap-3 border-t-2 border-[var(--pt-border)] mt-5 pt-4">
          <span className="text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)]">{total[0]}</span>
          <span className="text-[18px] font-black text-[var(--pt-text)] font-mono whitespace-nowrap tracking-tight pt-num">{negativo ? "−" : ""}{fmt(total[1])}</span>
        </div>
      </div>
    </div>
  );
}
