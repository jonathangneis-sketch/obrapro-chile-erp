"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import {
  Plus, Loader2, FileText,
  Download, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Paperclip, CheckCircle2, Send,
  // Faltaban en el import aunque el JSX ya los usaba: el build fallaba con
  // "Cannot find name". Turbopack en dev no lo detecta, `tsc` sí.
  FileSignature, Clock, AlertCircle, Search
} from "lucide-react";
import { motion } from "framer-motion";
import ContratoFormModal from "@/components/rrhh/ContratoFormModal";
import type { ContratoTrabajo } from "@/types/rrhh";
import Link from "next/link";

interface ErrorBoundaryProps { children: React.ReactNode; }
interface ErrorBoundaryState { hasError: boolean; error: Error | null; }

class LocalErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error): ErrorBoundaryState { return { hasError: true, error }; }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-red-50 text-red-700 rounded-md border border-red-200">
          <h2 className="font-bold text-lg">Error en el módulo</h2>
          <p className="text-sm">{this.state.error?.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

const TIPO_LABEL: Record<ContratoTrabajo["tipoContrato"], string> = {
  indefinido: "Indefinido",
  plazo_fijo: "Plazo Fijo",
  por_faena: "Por Faena",
  subcontrato: "Subcontrato",
};

/**
 * Valor UF de referencia, FIJO.
 *
 * No hay feed de indicadores conectado (no existe repositorio de `indicadores/*`
 * en el código), así que la columna "Base UF" es una conversión aproximada, no
 * el valor del día. Se declara acá y se rotula en la cabecera de la tabla
 * ("Base UF ref.") para que nadie use esa cifra como dato oficial en un
 * contrato o ante la Dirección del Trabajo.
 *
 * PENDIENTE: reemplazar por el valor UF diario cuando exista la fuente.
 */
const VALOR_UF_ACTUAL = 37500;

async function exportarContratoPDF(contrato: ContratoTrabajo) {
  const { default: jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "letter" });
  
  const PRIMARY_COLOR = [37, 99, 235]; 
  const TEXT_DARK = [30, 41, 59]; 
  
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
  doc.text("CONTRATO DE TRABAJO", 107.5, 25, { align: "center" });

  doc.setFontSize(10);
  doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);
  doc.setFont("helvetica", "normal");
  
  let y = 45;
  const lineSpacing = 6;
  const margin = 20;

  const getF = (t: any) => t?.toDate ? t.toDate().toLocaleDateString("es-CL") : (t ? new Date(t).toLocaleDateString("es-CL") : "N/A");

  doc.text(`En Santiago, a ${getF(contrato.creadoEn || new Date())}, entre OBJETIVO PRO SPA, RUT 76.543.210-K,`, margin, y); y += lineSpacing;
  doc.text(`representada por su Gerente General, en adelante "el Empleador", y`, margin, y); y += lineSpacing;
  doc.text(`don/doña ${contrato.trabajadorNombre}, RUT ${contrato.trabajadorRut}, en adelante "el Trabajador",`, margin, y); y += lineSpacing;
  doc.text(`se ha convenido el siguiente contrato de trabajo:`, margin, y); y += lineSpacing * 2;

  doc.setFont("helvetica", "bold"); doc.text("PRIMERO: Naturaleza de los Servicios.", margin, y); y += lineSpacing;
  doc.setFont("helvetica", "normal");
  doc.text(`El trabajador se compromete a prestar servicios en el cargo de ${contrato.cargo}.`, margin, y); y += lineSpacing * 2;

  doc.setFont("helvetica", "bold"); doc.text("SEGUNDO: Remuneración.", margin, y); y += lineSpacing;
  doc.setFont("helvetica", "normal");
  doc.text(`El empleador pagará al trabajador un sueldo base mensual de $${contrato.sueldoBase.toLocaleString("es-CL")}.`, margin, y); y += lineSpacing * 2;

  if (contrato.bonoColacion || contrato.bonoMovilizacion) {
    doc.setFont("helvetica", "bold"); doc.text("TERCERO: Asignaciones No Imponibles.", margin, y); y += lineSpacing;
    doc.setFont("helvetica", "normal");
    doc.text(`Colación: $${(contrato.bonoColacion || 0).toLocaleString("es-CL")} | Movilización: $${(contrato.bonoMovilizacion || 0).toLocaleString("es-CL")}.`, margin, y); y += lineSpacing * 2;
  }

  doc.setFont("helvetica", "bold"); doc.text("CUARTO: Duración de la Jornada.", margin, y); y += lineSpacing;
  doc.setFont("helvetica", "normal");
  doc.text(`La jornada ordinaria será de 44 horas semanales, distribuidas de lunes a viernes.`, margin, y); y += lineSpacing * 2;

  doc.setFont("helvetica", "bold"); doc.text("QUINTO: Vigencia.", margin, y); y += lineSpacing;
  doc.setFont("helvetica", "normal");
  const tipo = TIPO_LABEL[contrato.tipoContrato] || contrato.tipoContrato;
  doc.text(`El presente contrato será de carácter ${tipo}, iniciando el ${getF(contrato.fechaInicio)}.`, margin, y); y += lineSpacing * 4;

  // Firmas
  doc.setDrawColor(200, 200, 200);
  doc.line(40, y, 90, y);
  doc.line(125, y, 175, y);
  y += 5;
  doc.setFont("helvetica", "bold");
  doc.text("EMPLEADOR", 65, y, { align: "center" });
  doc.text("TRABAJADOR", 150, y, { align: "center" });
  
  if (contrato.firmadaEn) {
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(21, 128, 61); // Green
    doc.text(`Firma Electrónica Simple`, 150, y, { align: "center" });
    doc.text(`IP: ${contrato.firmaIp}`, 150, y+4, { align: "center" });
    doc.text(`Fecha: ${new Date(contrato.firmadaEn).toLocaleString("es-CL")}`, 150, y+8, { align: "center" });
  }

  doc.save(`Contrato_${contrato.trabajadorRut}.pdf`);
}

function ContratosModule() {
  const { sesion, loading: authLoading } = useAuth();
  const organizationId = sesion?.organizationId;
  const [contratos, setContratos] = useState<ContratoTrabajo[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [searchContratos, setSearchContratos] = useState("");
  const [searchAnexos, setSearchAnexos] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Pagination states
  const [pageContratos, setPageContratos] = useState(1);
  const [pageAnexos, setPageAnexos] = useState(1);
  const rowsPerPage = 5;

  const cargar = useCallback(async () => {
    if (authLoading || !organizationId) return;
    setLoading(true);
    try {
      const data = await rrhhDocumentosApplicationService.listContratos<ContratoTrabajo>(organizationId);
      setContratos(data);
    } catch (error) {
      console.error("Error cargando contratos:", error);
      toast.error("No se pudieron cargar los contratos.");
    } finally {
      setLoading(false);
    }
  }, [organizationId, authLoading]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  // KPIs
  const kpis = useMemo(() => {
    const en30dias = Date.now() + 30 * 24 * 60 * 60 * 1000;
    const vigentes = contratos.filter((c) => !c.fechaTermino || c.fechaTermino.toMillis() >= Date.now()).length;
    const porVencer = contratos.filter(
      (c) => c.fechaTermino && c.fechaTermino.toMillis() >= Date.now() && c.fechaTermino.toMillis() <= en30dias,
    ).length;
    const sinFirma = contratos.filter((c) => !c.firmado).length;
    return { vigentes, porVencer, sinFirma };
  }, [contratos]);

  // Filtrado y paginado Contratos
  const filteredContratos = contratos.filter(c => {
    if (!searchContratos) return true;
    const q = searchContratos.toLowerCase();
    return c.trabajadorNombre.toLowerCase().includes(q) || c.trabajadorRut.includes(q);
  });
  const totalContratosPages = Math.ceil(filteredContratos.length / rowsPerPage) || 1;
  const currentContratos = filteredContratos.slice((pageContratos - 1) * rowsPerPage, pageContratos * rowsPerPage);

  // Filtrado y paginado Anexos (Extraemos los anexos de los contratos como registros independientes)
  const anexosList = useMemo(() => {
    const lista: any[] = [];
    contratos.forEach(c => {
      if (c.anexosFaena && c.anexosFaena.length > 0) {
        c.anexosFaena.forEach(a => {
          lista.push({
            ...c, // Heredamos datos del contrato base para mostrar rut, sueldo, etc
            idAnexo: a.id,
            anexoDescripcion: a.descripcion,
            anexoFecha: a.fecha,
            anexoFirmado: a.firmado,
            anexoObra: a.obraId
          });
        });
      }
    });
    return lista;
  }, [contratos]);

  const filteredAnexos = anexosList.filter(a => {
    if (!searchAnexos) return true;
    const q = searchAnexos.toLowerCase();
    return a.trabajadorNombre.toLowerCase().includes(q) || a.trabajadorRut.includes(q) || a.anexoDescripcion?.toLowerCase().includes(q);
  });
  const totalAnexosPages = Math.ceil(filteredAnexos.length / rowsPerPage) || 1;
  const currentAnexos = filteredAnexos.slice((pageAnexos - 1) * rowsPerPage, pageAnexos * rowsPerPage);

  const getFecha = (t: any) => {
    if (!t) return "";
    return t.toDate ? t.toDate().toLocaleDateString("es-CL") : new Date(t).toLocaleDateString("es-CL");
  };

  const formatMoney = (amount: number) => {
    return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(amount);
  };

  const PaginationControls = ({ page, setPage, totalPages, totalItems, name }: any) => (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4 text-[13px] text-[var(--text-secondary)]">
      <div>
        Mostrando {Math.min((page - 1) * rowsPerPage + 1, totalItems)} a {Math.min(page * rowsPerPage, totalItems)} de {totalItems} registros
      </div>
      <div className="flex items-center gap-1 bg-[var(--bg-base)] border border-[var(--border-default)] p-1 rounded-lg">
        <button onClick={() => setPage(1)} disabled={page === 1} className="p-1 rounded hover:bg-[var(--bg-elevated)] disabled:opacity-30 transition-colors"><ChevronsLeft size={16}/></button>
        <button onClick={() => setPage(page - 1)} disabled={page === 1} className="p-1 rounded hover:bg-[var(--bg-elevated)] disabled:opacity-30 transition-colors"><ChevronLeft size={16}/></button>
        <div className="px-3 py-1 font-bold text-[var(--text-primary)]">{page}</div>
        <button onClick={() => setPage(page + 1)} disabled={page === totalPages} className="p-1 rounded hover:bg-[var(--bg-elevated)] disabled:opacity-30 transition-colors"><ChevronRight size={16}/></button>
        <button onClick={() => setPage(totalPages)} disabled={page === totalPages} className="p-1 rounded hover:bg-[var(--bg-elevated)] disabled:opacity-30 transition-colors"><ChevronsRight size={16}/></button>
      </div>
    </div>
  );

  return (
    <>
      <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">

        {/* HEADER BENTO KPIs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-[var(--bg-surface)] p-6 rounded-[2rem] border border-[var(--border-subtle)] shadow-sm relative overflow-hidden">
            <div className="flex items-center gap-5 relative z-10">
              <div className="w-14 h-14 rounded-2xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center border border-[var(--primary)]/20 shadow-inner">
                <FileSignature size={26} strokeWidth={2} />
              </div>
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Contratos Vigentes</p>
                <div className="flex items-end gap-2 mt-1">
                  <p className="text-4xl font-black font-sora tracking-tight text-[var(--text-primary)]">{loading ? "—" : kpis.vigentes}</p>
                </div>
              </div>
            </div>
          </div>
          <div className="bg-[var(--bg-surface)] p-6 rounded-[2rem] border border-amber-500/20 shadow-sm relative overflow-hidden">
            <div className="flex items-center gap-5 relative z-10">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center border border-amber-500/20 shadow-inner">
                <Clock size={26} strokeWidth={2} />
              </div>
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-500/80">Próximos a Vencer</p>
                <div className="flex items-end gap-2 mt-1">
                  <p className="text-4xl font-black font-sora text-amber-500 tracking-tight">{loading ? "—" : kpis.porVencer}</p>
                </div>
              </div>
            </div>
          </div>
          <div className="bg-[var(--bg-surface)] p-6 rounded-[2rem] border border-rose-500/20 shadow-sm relative overflow-hidden">
            <div className="flex items-center gap-5 relative z-10">
              <div className="w-14 h-14 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center border border-rose-500/20 shadow-inner">
                <AlertCircle size={26} strokeWidth={2} />
              </div>
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-rose-500/80">Faltan por Firmar</p>
                <div className="flex items-end gap-2 mt-1">
                  <p className="text-4xl font-black font-sora text-rose-500 tracking-tight">{loading ? "—" : kpis.sinFirma}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ACCIONES TOP */}
        <div className="flex justify-end">
          <button
            onClick={() => setIsModalOpen(true)}
            disabled={!organizationId}
            className="shrink-0 flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl px-6 py-3 text-[13px] font-bold shadow-[0_4px_12px_rgba(37,99,235,0.3)] transition-all"
          >
            <Plus size={18} strokeWidth={2.5} /> Nuevo Contrato
          </button>
        </div>

        {/* TABLA CONTRATOS */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[2rem] p-6 shadow-xl shadow-black/5">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
            <h2 className="text-lg font-bold font-sora flex items-center gap-2">
              <FileSignature className="text-blue-500" size={20}/> 
              CONTRATOS ({filteredContratos.length})
            </h2>
            <div className="relative w-full sm:w-80">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                placeholder="Búsqueda en resultados..."
                value={searchContratos}
                onChange={(e) => { setSearchContratos(e.target.value); setPageContratos(1); }}
                className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl pl-10 pr-4 py-2 text-sm focus:border-blue-500 transition-colors text-[var(--text-primary)]"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
            <table className="w-full text-left border-collapse min-w-[1200px]">
              <thead className="bg-[var(--bg-base)]/50 border-b border-[var(--border-subtle)]">
                <tr>
                  {["Núm.", "Documento (RUT)", "Cargo", "Contrato", "Fec. Inicio", "Fec. Fin", "Formato", "Sueldo Base", "Base UF ref.", "Colación", "Movilización", "Adj.", "Opción"].map((h) => (
                    <th key={h} className="px-4 py-3 text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)] whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={13} className="px-4 py-8 text-center text-[var(--text-muted)]"><Loader2 size={20} className="animate-spin inline mr-2" />Cargando...</td></tr>
                ) : currentContratos.length === 0 ? (
                  <tr><td colSpan={13} className="px-4 py-8 text-center text-[var(--text-muted)] text-sm">No se encontraron contratos.</td></tr>
                ) : currentContratos.map((c, i) => {
                  const num = (pageContratos - 1) * rowsPerPage + i + 1;
                  const sueldoUf = c.sueldoBase ? (c.sueldoBase / VALOR_UF_ACTUAL).toFixed(2) : "0";
                  return (
                    <tr key={c.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors text-sm">
                      <td className="px-4 py-3 text-[var(--text-muted)] font-mono">{num}</td>
                      <td className="px-4 py-3 font-semibold text-[var(--text-primary)] whitespace-nowrap">{c.trabajadorRut}</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)] whitespace-nowrap">{c.cargo}</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)] capitalize">{TIPO_LABEL[c.tipoContrato]}</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)] font-mono whitespace-nowrap">{getFecha(c.fechaInicio)}</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)] font-mono whitespace-nowrap">{getFecha(c.fechaTermino)}</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">Automático</td>
                      <td className="px-4 py-3 text-[var(--text-primary)] font-semibold">{formatMoney(c.sueldoBase || 0)}</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)] font-mono">{sueldoUf} UF</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">{formatMoney(c.bonoColacion || 0)}</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">{formatMoney(c.bonoMovilizacion || 0)}</td>
                      <td className="px-4 py-3">
                        {c.documentoUrl ? (
                          <a href={c.documentoUrl} target="_blank" rel="noreferrer" className="text-blue-500 hover:text-blue-600"><Paperclip size={16}/></a>
                        ) : <span className="text-[var(--text-muted)]"><Paperclip size={16} className="opacity-30"/></span>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button 
                            onClick={() => exportarContratoPDF(c)}
                            title="Descargar PDF"
                            className="p-1.5 rounded-md hover:bg-blue-50 text-blue-600 transition-colors"
                          >
                            <Download size={16}/>
                          </button>
                          {!c.firmado && !c.firmadaEn && (
                            // Este botón decía "Notificación de firma enviada" y NO enviaba
                            // nada: era un toast.success sin persistencia ni correo. No hay
                            // integración de firma electrónica ni de envío de documentos
                            // laborales todavía, así que se deja deshabilitado y declarado
                            // en vez de simular un envío que el usuario podría dar por hecho
                            // ante la Dirección del Trabajo.
                            <button
                              disabled
                              title="Envío para firma no disponible: aún no hay integración de firma electrónica. Descarga el PDF y gestiona la firma fuera del sistema."
                              className="p-1.5 rounded-md text-[var(--text-muted)] opacity-40 cursor-not-allowed"
                            >
                              <Send size={16}/>
                            </button>
                          )}
                          {(c.firmado || c.firmadaEn) && (
                            <span title={`Firmado el ${c.firmadaEn ? new Date(c.firmadaEn).toLocaleDateString() : 'N/A'}`} className="p-1.5 text-emerald-500">
                              <CheckCircle2 size={16}/>
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <PaginationControls page={pageContratos} setPage={setPageContratos} totalPages={totalContratosPages} totalItems={filteredContratos.length} name="Contratos" />
        </div>

        {/* TABLA ANEXOS */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[2rem] p-6 shadow-xl shadow-black/5">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
            <h2 className="text-lg font-bold font-sora flex items-center gap-2">
              <FileText className="text-emerald-500" size={20}/> 
              ANEXOS ({filteredAnexos.length})
            </h2>
            <div className="relative w-full sm:w-80">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                placeholder="Búsqueda en resultados..."
                value={searchAnexos}
                onChange={(e) => { setSearchAnexos(e.target.value); setPageAnexos(1); }}
                className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl pl-10 pr-4 py-2 text-sm focus:border-emerald-500 transition-colors text-[var(--text-primary)]"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
            <table className="w-full text-left border-collapse min-w-[1200px]">
              <thead className="bg-[var(--bg-base)]/50 border-b border-[var(--border-subtle)]">
                <tr>
                  {["Núm.", "Documento (RUT)", "Detalle Anexo", "Cargo Base", "Contrato Base", "Fec. Anexo", "Formato", "Sueldo Base", "Base UF ref.", "Colación", "Movilización", "Adj.", "Opción"].map((h) => (
                    <th key={h} className="px-4 py-3 text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)] whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={13} className="px-4 py-8 text-center text-[var(--text-muted)]"><Loader2 size={20} className="animate-spin inline mr-2" />Cargando...</td></tr>
                ) : currentAnexos.length === 0 ? (
                  <tr><td colSpan={13} className="px-4 py-8 text-center text-[var(--text-muted)] text-sm">No se encontraron anexos.</td></tr>
                ) : currentAnexos.map((a, i) => {
                  const num = (pageAnexos - 1) * rowsPerPage + i + 1;
                  const sueldoUf = a.sueldoBase ? (a.sueldoBase / VALOR_UF_ACTUAL).toFixed(2) : "0";
                  return (
                    <tr key={a.idAnexo} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors text-sm">
                      <td className="px-4 py-3 text-[var(--text-muted)] font-mono">{num}</td>
                      <td className="px-4 py-3 font-semibold text-[var(--text-primary)] whitespace-nowrap">{a.trabajadorRut}</td>
                      <td className="px-4 py-3 font-medium text-[var(--text-secondary)] whitespace-nowrap">
                        <span className="bg-emerald-500/10 text-emerald-600 px-2 py-0.5 rounded text-xs">{a.anexoDescripcion}</span>
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)] whitespace-nowrap">{a.cargo}</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)] capitalize">{TIPO_LABEL[a.tipoContrato as keyof typeof TIPO_LABEL] || a.tipoContrato}</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)] font-mono whitespace-nowrap">{getFecha(a.anexoFecha)}</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">Anexo Legal</td>
                      <td className="px-4 py-3 text-[var(--text-primary)] font-semibold">{formatMoney(a.sueldoBase || 0)}</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)] font-mono">{sueldoUf} UF</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">{formatMoney(a.bonoColacion || 0)}</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">{formatMoney(a.bonoMovilizacion || 0)}</td>
                      <td className="px-4 py-3">
                         <span className="text-[var(--text-muted)]"><Paperclip size={16} className="opacity-30"/></span>
                      </td>
                      <td className="px-4 py-3">
                        {/* Antes había aquí un botón "⋮" sin onClick: abría un menú
                            inexistente. Un control que no hace nada al pulsarlo se lee
                            como una función rota, no como una función ausente. */}
                        <span className="text-[var(--text-muted)] text-xs">—</span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <PaginationControls page={pageAnexos} setPage={setPageAnexos} totalPages={totalAnexosPages} totalItems={filteredAnexos.length} name="Anexos" />
        </div>

      </div>

      <ContratoFormModal
        isOpen={isModalOpen}
        organizationId={organizationId}
        onClose={() => setIsModalOpen(false)}
        onSaved={cargar}
      />
    </>
  );
}

export default function Page() {
  return (
    <LocalErrorBoundary>
      <Toaster position="top-right" />
      <div className="p-6 md:p-8 max-w-7xl mx-auto">
        <div className="mb-4">
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">Contratos y Anexos</h1>
          <p className="text-[12px] text-[var(--text-muted)]">Gestión documental, contratos laborales y anexos legales.</p>
        </div>
        <ContratosModule />
      </div>
    </LocalErrorBoundary>
  );
}
