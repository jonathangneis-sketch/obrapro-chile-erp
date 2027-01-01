"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { cambiosDeFichaPorContrato } from "@/lib/domain/hr/fichaDesdeContrato";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import type { ContratoTrabajo } from "@/types/rrhh";
import { fechaCL } from "@/lib/shared/trabajador";
import { Loader2, CheckCircle2, Clock, FileText, FileSignature, AlertTriangle, Download, Mail } from "lucide-react";
import { toast } from "sonner";
import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { B2BButton } from "@/components/b2b/B2BButton";
import AnexoContratoModal from "@/components/rrhh/AnexoContratoModal";
import CartaAviso162Modal from "@/components/rrhh/CartaAviso162Modal";

export default function TabContratos({ trabajadorId }: { trabajadorId: string }) {
  const { sesion } = useAuth();
  const [contratos, setContratos] = useState<ContratoTrabajo[]>([]);
  const [loading, setLoading] = useState(true);
  const [generandoId, setGenerandoId] = useState<string | null>(null);
  const [notificandoId, setNotificandoId] = useState<string | null>(null);
  const [aprobandoId, setAprobandoId] = useState<string | null>(null);
  // Anexo de contrato y carta de aviso (art. 162): modales ya hechos que no
  // tenían ninguna pantalla desde donde abrirse.
  const [anexoDe, setAnexoDe] = useState<ContratoTrabajo | null>(null);
  const [cartaAbierta, setCartaAbierta] = useState(false);

  /** El PDF oficial existe si quedó guardado (la aprobación y el portal lo necesitan). */
  const pdfGenerado = (c: ContratoTrabajo) =>
    Boolean(c.pdfStoragePath || c.documentoUrl);

  const orgId = sesion?.organizationId;

  const recargar = useCallback(() => {
    if (!orgId || !trabajadorId) return;
    rrhhDocumentosApplicationService
      .listContratos(orgId)
      .then((lista) => {
        setContratos((lista as ContratoTrabajo[]).filter((c) => c.trabajadorId === trabajadorId));
      })
      .catch(() => toast.error("No se pudieron cargar los contratos del trabajador."))
      .finally(() => setLoading(false));
  }, [orgId, trabajadorId]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  const handleGenerarOVerPDF = async (c: ContratoTrabajo) => {
    if (!c.id) return;
    // Antes se miraba `documentoUrl`, que la ruta nunca escribe: cada clic
    // regeneraba el PDF (y su hash) en vez de mostrar el ya emitido.
    const yaGenerado = pdfGenerado(c);
    setGenerandoId(c.id);
    // Abrimos la pestaña de inmediato (gesto del usuario) para que el bloqueador
    // de popups no la descarte cuando llegue el PDF.
    const ventana = window.open("", "_blank");
    try {
      // La ruta exige Bearer: un `window.open(url)` directo siempre daba 401.
      const res = await authFetch(`/api/rrhh/contratos/generar/${encodeURIComponent(c.id)}`, {
        method: yaGenerado ? "GET" : "POST",
      });
      if (!res.ok) throw new Error(await mensajeDeError(res, "No se pudo generar el contrato"));
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      if (ventana) ventana.location.href = url;
      else window.open(url, "_blank");
      if (!yaGenerado) {
        toast.success("Contrato generado correctamente.");
        recargar();
      }
    } catch (error) {
      ventana?.close();
      toast.error(mensajeErrorUsuario(error, "Error al generar contrato"));
    } finally {
      setGenerandoId(null);
    }
  };

  /**
   * Borrador → vigente: desde aquí el trabajador ve el contrato en su portal
   * y lo puede firmar. Exige el PDF generado, que es lo que se firma.
   */
  const handleAprobar = async (c: ContratoTrabajo) => {
    if (!c.id) return;
    if (!pdfGenerado(c)) {
      toast.error("Genera el PDF del contrato antes de aprobarlo para firma.");
      return;
    }
    setAprobandoId(c.id);
    try {
      await rrhhDocumentosApplicationService.aprobarContratoParaFirma(c.id);
      toast.success("Contrato aprobado: el trabajador ya puede verlo y firmarlo en su portal.");
      if (!cambiosDeFichaPorContrato(c)) {
        toast.warning("Este contrato parte más adelante: ese día actualiza el sueldo y el tipo de contrato en la ficha, que es lo que usa la liquidación.");
      }
      recargar();
    } catch (error) {
      toast.error(mensajeErrorUsuario(error, "No se pudo aprobar el contrato."));
    } finally {
      setAprobandoId(null);
    }
  };

  /** Avisa por correo al trabajador que su contrato está disponible en el portal. */
  const handleNotificar = async (c: ContratoTrabajo) => {
    if (!c.id) return;
    setNotificandoId(c.id);
    try {
      const res = await authFetch(`/api/rrhh/contratos/${encodeURIComponent(c.id)}/notificar`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data as { error?: string }).error || "No se pudo enviar el aviso");
      toast.success((data as { mensaje?: string }).mensaje ?? "Aviso enviado al trabajador.");
    } catch (error) {
      toast.error(mensajeErrorUsuario(error, "No se pudo enviar el aviso"));
    } finally {
      setNotificandoId(null);
    }
  };

  // Solo un contrato vigente admite anexo o carta de aviso: un borrador aún no
  // rige y uno terminado o finiquitado ya no tiene qué modificar ni avisar.
  const vigentes = contratos.filter((c) => c.estadoContrato === "vigente");
  const contratoVigente = [...vigentes].sort(
    (a, b) => (b.fechaInicio?.seconds ?? 0) - (a.fechaInicio?.seconds ?? 0),
  )[0];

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
            <h3 className="text-titulo font-bold text-[var(--text-primary)]">Contratos</h3>
            <p className="text-cuerpo text-[var(--text-secondary)]">Listado de contratos</p>
          </div>
          {contratoVigente && (
            <B2BButton variant="outline" tamano="sm" onClick={() => setCartaAbierta(true)}>
              <AlertTriangle size={14} aria-hidden /> Carta de aviso (art. 162)
            </B2BButton>
          )}
        </div>
        
        <h4 className="text-cuerpo font-bold text-[var(--text-primary)] uppercase mb-2 tracking-wider">CONTRATOS ({contratos.length})</h4>
        
        <B2BPanel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-cuerpo whitespace-nowrap">
              <thead className="bg-[var(--bg-base)]/80 border-b border-[var(--border-default)]">
                <tr>
                  <th className="px-4 py-4 font-bold text-[var(--text-primary)]">Núm.</th>
                  <th className="px-4 py-4 font-bold text-[var(--text-primary)]">Documento</th>
                  <th className="px-4 py-4 font-bold text-[var(--text-primary)]">Cargo</th>
                  <th className="px-4 py-4 font-bold text-[var(--text-primary)]">Contrato</th>
                  <th className="px-4 py-4 font-bold text-[var(--text-primary)]">Fec. Inicio Contrato</th>
                  <th className="px-4 py-4 font-bold text-[var(--text-primary)]">Fec. Fin Contrato</th>
                  <th className="px-4 py-4 font-bold text-[var(--text-primary)]">Formato Contrato</th>
                  <th className="px-4 py-4 font-bold text-[var(--text-primary)]">Sueldo Base</th>
                  <th className="px-4 py-4 font-bold text-[var(--text-primary)]">Colación</th>
                  <th className="px-4 py-4 font-bold text-[var(--text-primary)]">Movilización</th>
                  <th className="px-4 py-4 font-bold text-[var(--text-primary)]">Firma</th>
                  <th className="px-4 py-4 font-bold text-[var(--text-primary)] text-right">Opción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {contratos.length > 0 ? contratos.map((c, i) => {
                  const firmado = Boolean(c.firmado || c.firmadaEn);
                  const borrador = c.estadoContrato === "borrador";
                  return (
                  <tr key={c.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                    <td className="px-4 py-4 font-medium text-[var(--text-secondary)]">{i + 1}</td>
                    <td className="px-4 py-4 font-semibold text-[var(--status-info)]">{c.tipoContrato.replace("_", " ")}</td>
                    <td className="px-4 py-4 text-[var(--text-secondary)]">{c.cargo || "—"}</td>
                    <td className="px-4 py-4 text-[var(--text-secondary)] capitalize">{c.tipoContrato.replace("_", " ")}</td>
                    <td className="px-4 py-4 text-[var(--text-secondary)] tabular-nums">{fechaCL(c.fechaInicio)}</td>
                    <td className="px-4 py-4 text-[var(--text-secondary)] tabular-nums">{c.fechaTermino ? fechaCL(c.fechaTermino) : "—"}</td>
                    <td className="px-4 py-4 text-[var(--text-secondary)]">Documento PDF</td>
                    <td className="px-4 py-4 font-bold text-[var(--text-primary)] tabular-nums">{c.sueldoBase?.toLocaleString("es-CL") ?? "—"}</td>
                    <td className="px-4 py-4 font-bold text-[var(--text-primary)] tabular-nums">{c.bonoColacion?.toLocaleString("es-CL") ?? 0}</td>
                    <td className="px-4 py-4 font-bold text-[var(--text-primary)] tabular-nums">{c.bonoMovilizacion?.toLocaleString("es-CL") ?? 0}</td>
                    <td className="px-4 py-4">
                      {firmado ? (
                        <span
                          title={c.firmadaEn ? `Firmado el ${formatFechaCL(c.firmadaEn)}` : "Firmado"}
                          className="inline-flex items-center gap-2 px-2 py-1 rounded-md bg-[color-mix(in_srgb,var(--status-success)_14%,transparent)] text-[var(--status-success)] text-caption font-bold"
                        >
                          <CheckCircle2 size={12} /> Firmado
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-2 px-2 py-1 rounded-md bg-[color-mix(in_srgb,var(--status-warning)_14%,transparent)] text-[var(--status-warning)] text-caption font-bold">
                          <Clock size={12} /> {borrador ? "Borrador" : "Por firmar"}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
                      {borrador && (
                        <B2BButton
                          tamano="sm"
                          onClick={() => handleAprobar(c)}
                          cargando={aprobandoId === c.id}
                          title={pdfGenerado(c) ? "Pasa el contrato a vigente para que el trabajador lo firme en su portal" : "Primero genera el PDF"}
                        >
                          <CheckCircle2 size={14} aria-hidden /> Aprobar para firma
                        </B2BButton>
                      )}
                      {c.estadoContrato === "vigente" && (
                        <B2BButton variant="outline" tamano="sm" onClick={() => setAnexoDe(c)} title="Modificar cargo, sueldo, jornada, lugar o plazo con un anexo">
                          <FileSignature size={14} aria-hidden /> Anexo
                        </B2BButton>
                      )}
                      {!firmado && !borrador && (
                        <button
                          onClick={() => handleNotificar(c)}
                          disabled={notificandoId === c.id}
                          title="Avisar al trabajador por correo que su contrato está disponible para firma en el portal"
                          className="inline-flex items-center gap-2 px-4 py-2 rounded border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] transition-colors text-caption font-bold disabled:opacity-50"
                        >
                          {notificandoId === c.id ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />} Notificar
                        </button>
                      )}
                      <button 
                        onClick={() => handleGenerarOVerPDF(c)}
                        disabled={generandoId === c.id}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--bg-elevated)] text-[var(--text-primary)] rounded border border-[var(--border-default)] hover:bg-[var(--bg-base)] transition-colors text-caption font-bold disabled:opacity-50"
                      >
                        {generandoId === c.id ? (
                          <><Loader2 size={14} className="animate-spin" /> Generando...</>
                        ) : pdfGenerado(c) ? (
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
                    <td colSpan={12} className="px-4 py-10 text-center text-[var(--text-secondary)] text-cuerpo">
                      Este trabajador todavía no tiene contratos registrados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          
          <div className="px-6 py-4 border-t border-[var(--border-default)] flex items-center justify-between gap-4 bg-[var(--bg-base)]/50">
            <div className="text-caption font-medium text-[var(--text-secondary)]">
              {contratos.length === 0
                ? "Sin registros"
                : `Mostrando ${contratos.length} de ${contratos.length} registros`}
            </div>
          </div>
        </B2BPanel>
      </div>

      {anexoDe && (
        <AnexoContratoModal
          trabajadorId={trabajadorId}
          trabajadorNombre={anexoDe.trabajadorNombre}
          contratoId={anexoDe.id}
          cargoActual={anexoDe.cargo}
          sueldoActual={anexoDe.sueldoBase}
          onClose={() => setAnexoDe(null)}
        />
      )}
      {cartaAbierta && contratoVigente && (
        <CartaAviso162Modal
          trabajadorId={trabajadorId}
          trabajadorNombre={contratoVigente.trabajadorNombre}
          sueldoBase={contratoVigente.sueldoBase}
          onClose={() => setCartaAbierta(false)}
        />
      )}
    </div>
  );
}
