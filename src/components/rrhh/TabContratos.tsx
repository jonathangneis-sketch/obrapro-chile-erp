"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import type { ContratoTrabajo } from "@/types/rrhh";
import { fechaCL } from "@/lib/shared/trabajador";
import { Loader2, Search, CheckCircle2, Clock, FileText, Download, Mail } from "lucide-react";
import { toast } from "sonner";

export default function TabContratos({ trabajadorId }: { trabajadorId: string }) {
  const { sesion } = useAuth();
  const [contratos, setContratos] = useState<ContratoTrabajo[]>([]);
  const [loading, setLoading] = useState(true);
  const [generandoId, setGenerandoId] = useState<string | null>(null);
  const [notificandoId, setNotificandoId] = useState<string | null>(null);

  const recargar = () => {
    if (!sesion?.organizationId || !trabajadorId) return;
    rrhhDocumentosApplicationService
      .listContratos(sesion.organizationId)
      .then((lista) => {
        setContratos((lista as ContratoTrabajo[]).filter((c) => c.trabajadorId === trabajadorId));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    recargar();
  }, [sesion, trabajadorId]);

  const handleGenerarOVerPDF = async (c: ContratoTrabajo) => {
    if (c.documentoUrl) {
      // Ya existe el PDF, lo abrimos directamente
      window.open(`/api/rrhh/contratos/generar/${c.id}`, "_blank");
      return;
    }

    // No existe, hay que generarlo
    setGenerandoId(c.id ?? null);
    try {
      const res = await fetch(`/api/rrhh/contratos/generar/${c.id}`, { method: "POST" });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || "No se pudo generar el contrato");
      }
      toast.success("Contrato generado correctamente.");
      
      // Intentar abrir el PDF en una nueva pestaña (puede que el popup blocker lo bloquee,
      // pero actualizamos la lista para que aparezca el botón Descargar).
      recargar();
      
      // Generamos un blob y lo abrimos para evitar popup blocker issue si es posible
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      window.open(url, "_blank");
      
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Error al generar contrato");
    } finally {
      setGenerandoId(null);
    }
  };

  /** Avisa por correo al trabajador que su contrato está disponible en el portal. */
  const handleNotificar = async (c: ContratoTrabajo) => {
    if (!c.id) return;
    setNotificandoId(c.id);
    try {
      const res = await fetch(`/api/rrhh/contratos/${encodeURIComponent(c.id)}/notificar`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data as { error?: string }).error || "No se pudo enviar el aviso");
      toast.success((data as { mensaje?: string }).mensaje ?? "Aviso enviado al trabajador.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo enviar el aviso");
    } finally {
      setNotificandoId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 size={22} className="animate-spin text-[var(--text-muted)]" />
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      
      {/* SECCIÓN CONTRATOS */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-bold text-[var(--text-primary)]">Contratos</h3>
            <p className="text-sm text-[var(--text-secondary)]">Listado de contratos</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-[var(--text-secondary)]">Búsqueda en resultados:</span>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={14} />
              <input type="text" className="pl-8 pr-3 py-1.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-md text-sm focus:border-[var(--status-info)] outline-none" />
            </div>
          </div>
        </div>
        
        <h4 className="text-sm font-bold text-[var(--text-primary)] uppercase mb-2 tracking-wider">CONTRATOS ({contratos.length})</h4>
        
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-[var(--bg-base)]/80 border-b border-[var(--border-default)]">
                <tr>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Núm.</th>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Documento</th>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Cargo</th>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Contrato</th>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Fec. Inicio Contrato</th>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Fec. Fin Contrato</th>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Formato Contrato</th>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Sueldo Base</th>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Colación</th>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Movilización</th>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Firma</th>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)] text-right">Opción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {contratos.length > 0 ? contratos.map((c, i) => {
                  const firmado = Boolean(c.firmado || c.firmadaEn);
                  return (
                  <tr key={c.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                    <td className="px-4 py-3 font-medium text-[var(--text-secondary)]">{i + 1}</td>
                    <td className="px-4 py-3 font-semibold text-[var(--status-info)]">{c.tipoContrato.replace("_", " ")}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{c.cargo || "—"}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)] capitalize">{c.tipoContrato.replace("_", " ")}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)] tabular-nums">{fechaCL(c.fechaInicio)}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)] tabular-nums">{c.fechaTermino ? fechaCL(c.fechaTermino) : "—"}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">Documento PDF</td>
                    <td className="px-4 py-3 font-bold text-[var(--text-primary)] tabular-nums">{c.sueldoBase?.toLocaleString("es-CL") ?? "—"}</td>
                    <td className="px-4 py-3 font-bold text-[var(--text-primary)] tabular-nums">{c.bonoColacion?.toLocaleString("es-CL") ?? 0}</td>
                    <td className="px-4 py-3 font-bold text-[var(--text-primary)] tabular-nums">{c.bonoMovilizacion?.toLocaleString("es-CL") ?? 0}</td>
                    <td className="px-4 py-3">
                      {firmado ? (
                        <span
                          title={c.firmadaEn ? `Firmado el ${new Date(c.firmadaEn).toLocaleDateString("es-CL")}` : "Firmado"}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[var(--status-success)] text-[var(--status-success)]   text-[11px] font-bold"
                        >
                          <CheckCircle2 size={12} /> Firmado
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[var(--status-warning)] text-[var(--status-warning)]   text-[11px] font-bold">
                          <Clock size={12} /> Pendiente
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                      {!firmado && (
                        <button
                          onClick={() => handleNotificar(c)}
                          disabled={notificandoId === c.id}
                          title="Avisar al trabajador por correo que su contrato está disponible para firma en el portal"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] transition-colors text-xs font-bold disabled:opacity-50"
                        >
                          {notificandoId === c.id ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />} Notificar
                        </button>
                      )}
                      <button 
                        onClick={() => handleGenerarOVerPDF(c)}
                        disabled={generandoId === c.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[var(--text-muted)]  text-[var(--text-muted)]  rounded border border-[var(--text-muted)]  hover:bg-[var(--text-muted)]  transition-colors text-xs font-bold disabled:opacity-50"
                      >
                        {generandoId === c.id ? (
                          <><Loader2 size={14} className="animate-spin" /> Generando...</>
                        ) : c.documentoUrl ? (
                          <><Download size={14} /> PDF</>
                        ) : (
                          <><FileText size={14} /> Generar PDF</>
                        )}
                      </button>
                      </div>
                    </td>
                  </tr>
                  );
                }) : (
                  <tr>
                    <td colSpan={12} className="px-4 py-10 text-center text-[var(--text-secondary)] text-sm">
                      Este trabajador todavía no tiene contratos registrados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          
          <div className="px-5 py-3 border-t border-[var(--border-default)] flex items-center justify-between gap-4 bg-[var(--bg-base)]/50">
            <div className="text-xs font-medium text-[var(--text-secondary)]">
              {contratos.length === 0
                ? "Sin registros"
                : `Mostrando ${contratos.length} de ${contratos.length} registros`}
            </div>
          </div>
        </div>
      </div>


      {/* SECCIÓN ANEXOS */}
      <div>
        <h4 className="text-sm font-bold text-[var(--text-primary)] uppercase mb-2 tracking-wider mt-8">ANEXOS (1)</h4>
        
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-[var(--bg-base)]/80 border-b border-[var(--border-default)]">
                <tr>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Núm.</th>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Documento</th>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Cargo</th>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Contrato</th>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Fec. Inicio Contrato</th>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Fec. Fin Contrato</th>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Formato Contrato</th>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Sueldo Base</th>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Colación</th>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Movilización</th>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Adj.</th>
                  <th className="px-4 py-3 font-bold text-[var(--text-primary)] text-right">Opción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                  <tr className="hover:bg-[var(--bg-elevated)] transition-colors">
                    <td className="px-4 py-3 font-medium text-[var(--text-secondary)]">77</td>
                    <td className="px-4 py-3 font-semibold text-[var(--status-info)]">Anexo Actualización</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">Técnico</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)] capitalize">Indefinido</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)] tabular-nums">02/01/2024</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)] tabular-nums">—</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">Documento PDF</td>
                    <td className="px-4 py-3 font-bold text-[var(--text-primary)] tabular-nums">553.553</td>
                    <td className="px-4 py-3 font-bold text-[var(--text-primary)] tabular-nums">0</td>
                    <td className="px-4 py-3 font-bold text-[var(--text-primary)] tabular-nums">0</td>
                    <td className="px-4 py-3 text-center">
                      <span className="inline-flex w-5 h-5 rounded-full bg-[var(--status-success)] text-[var(--status-success)]   items-center justify-center font-bold text-[10px]">1</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button className="px-3 py-1.5 bg-[var(--text-muted)]  text-[var(--text-muted)]  rounded border border-[var(--text-muted)]  hover:bg-[var(--text-muted)]  transition-colors text-xs font-bold">
                        Ver
                      </button>
                    </td>
                  </tr>
              </tbody>
            </table>
          </div>
          
          <div className="px-5 py-3 border-t border-[var(--border-default)] flex items-center justify-between gap-4 bg-[var(--bg-base)]/50">
            <div className="text-xs font-medium text-[var(--text-secondary)]">
              Mostrando 1 a 1 de 1 registros
            </div>
            <div className="flex items-center gap-1">
              <button className="px-3 py-1 rounded border border-[var(--border-default)] text-xs font-semibold text-[var(--status-info)] disabled:opacity-50" disabled>Primero</button>
              <button className="px-3 py-1 rounded border border-[var(--border-default)] text-xs font-semibold text-[var(--status-info)] disabled:opacity-50" disabled>Anterior</button>
              <button className="px-3 py-1 rounded border border-[var(--status-info)] bg-[var(--status-info)] text-[var(--bg-surface)] text-xs font-bold shadow-sm">1</button>
              <button className="px-3 py-1 rounded border border-[var(--border-default)] text-xs font-semibold text-[var(--status-info)] disabled:opacity-50" disabled>Siguiente</button>
              <button className="px-3 py-1 rounded border border-[var(--border-default)] text-xs font-semibold text-[var(--status-info)] disabled:opacity-50" disabled>Último</button>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
