"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useEffect, useState } from "react";
import { FileText, AlertCircle, Building2 } from "lucide-react";
import { B2BModal, B2BButton, B2BPanel, B2BBadge } from "@/components/b2b";
import { formatCLP } from "@/lib/formato";
import { IVA_TASA } from "@/lib/kernel/constants/tributario";
import { useAuthToken } from "@/hooks/useAuthToken";
import { generarFacturaDesdeEdpAction } from "@/app/actions/edpFacturacionActions";
import { ModalFacturarEdpExito } from "./ModalFacturarEdpExito";
import {
  consultarProveedorDTE,
  emitirDTE,
  type ErrorDTEApi,
} from "@/lib/services/sii/dteCliente";
import type { EstadoDePago } from "@/types/finanzas";

interface ModalFacturarEdpProps {
  abierto: boolean;
  onCerrar: () => void;
  edp: EstadoDePago;
  projectId: string;
  nombreProyecto?: string;
  mandanteDefecto?: string;
  onFacturaGenerada?: (numeroFactura: string) => void;
}

export function ModalFacturarEdp({
  abierto,
  onCerrar,
  edp,
  projectId,
  nombreProyecto,
  mandanteDefecto,
  onFacturaGenerada,
}: ModalFacturarEdpProps) {
  const getAuthToken = useAuthToken();

  const [rut, setRut] = useState("");
  const [razonSocial, setRazonSocial] = useState(mandanteDefecto || "");
  const [giro, setGiro] = useState("");
  const [direccion, setDireccion] = useState("");
  const [comuna, setComuna] = useState("");
  const [afecta, setAfecta] = useState(true);
  const [confirmado, setConfirmado] = useState(false);

  const [procesando, setProcesando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exitoNumero, setExitoNumero] = useState<string | null>(null);
  const [facturaId, setFacturaId] = useState<string | null>(null);
  const [dteDisponible, setDteDisponible] = useState(false);
  const [dteAmbiente, setDteAmbiente] = useState<"sandbox" | "produccion" | undefined>();
  const [emitiendo, setEmitiendo] = useState(false);
  const [folioDTE, setFolioDTE] = useState<number | null>(null);
  const [errorEmision, setErrorEmision] = useState<string | null>(null);
  const [resultadoIncierto, setResultadoIncierto] = useState(false);

  useEffect(() => {
    if (!abierto) return;
    let cancelado = false;
    void (async () => {
      try {
        const token = await getAuthToken();
        if (!token) return;
        const estado = await consultarProveedorDTE(token);
        if (cancelado) return;
        setDteDisponible(estado.configurado);
        setDteAmbiente(estado.ambiente);
      } catch {
        if (!cancelado) setDteDisponible(false);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [abierto, getAuthToken]);

  if (!abierto) return null;

  const netoCobrado = Math.round(edp.montoNetoCobrado || edp.montoTotalBruto || 0);
  const ivaCobrado = afecta ? Math.round(netoCobrado * IVA_TASA) : 0;
  const totalFactura = netoCobrado + ivaCobrado;
  const retencionGarantia =
    edp.montoRetencionGarantia ||
    Math.round((netoCobrado * (edp.porcentajeRetencionGarantia || 0)) / 100);

  const handleEmitir = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmado) {
      setErrorMsg("Debe confirmar expresamente la exactitud de los montos antes de generar el documento tributario.");
      return;
    }

    try {
      setProcesando(true);
      setErrorMsg(null);
      const token = await getAuthToken();

      const res = await generarFacturaDesdeEdpAction(
        token,
        projectId,
        edp.id,
        {
          rut,
          razonSocial,
          giro,
          direccion,
          comuna,
        },
        afecta,
      );

      if (!res.ok || !res.numeroFactura) {
        setErrorMsg(res.error || "No fue posible generar el borrador de factura.");
        return;
      }

      setExitoNumero(res.numeroFactura);
      setFacturaId(res.facturaId ?? null);
      onFacturaGenerada?.(res.numeroFactura);
    } catch (err) {
      setErrorMsg(mensajeErrorUsuario(err, "Error inesperado al conectar con el servidor."));
    } finally {
      setProcesando(false);
    }
  };

  const handleEmitirDte = async () => {
    if (!facturaId) return;
    try {
      setEmitiendo(true);
      setErrorEmision(null);
      setResultadoIncierto(false);
      const token = await getAuthToken();
      const r = await emitirDTE(token, { documento: "factura", facturaId });
      setFolioDTE(r.folio);
      setExitoNumero(String(r.folio));
    } catch (err) {
      const e = err as ErrorDTEApi;
      setResultadoIncierto(e.resultadoIncierto === true);
      setErrorEmision(
        mensajeErrorUsuario(e, "No fue posible emitir el DTE ante el proveedor certificado."),
      );
    } finally {
      setEmitiendo(false);
    }
  };

  return (
    <B2BModal
      abierto={abierto}
      onCerrar={onCerrar}
      titulo={`Generar Borrador de Factura — EDP N° ${edp.numeroEdp}`}
      tamano="lg"
      descripcion="Crea el borrador local de la factura respaldado por el estado de pago aprobado. La emisión al SII es un segundo paso explícito."
    >
      {exitoNumero ? (
        <ModalFacturarEdpExito
          numeroFactura={exitoNumero}
          folioDTE={folioDTE}
          ambienteDTE={dteAmbiente}
          dteDisponible={dteDisponible}
          emitiendo={emitiendo}
          errorEmision={errorEmision}
          resultadoIncierto={resultadoIncierto}
          onEmitir={() => void handleEmitirDte()}
          onCerrar={onCerrar}
        />
      ) : (
        <form onSubmit={handleEmitir} className="space-y-4">
          {errorMsg && (
            <div
              className="p-4 border border-[var(--status-error)] text-[var(--status-error)] text-caption flex items-center gap-2"
              style={{ background: "var(--bg-surface)" }}
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Desglose de importes */}
          <B2BPanel relleno="normal" marcas className="space-y-2">
            <div className="flex justify-between items-center text-caption pb-2 border-b border-[var(--border-subtle)]">
              <span className="font-bold text-[var(--text-primary)]">
                EDP N° {edp.numeroEdp}: {edp.nombreCorto || nombreProyecto}
              </span>
              <B2BBadge tono="ok">Avance {edp.porcentajeAvanceAcumulado}%</B2BBadge>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-caption">
              <div>
                <span className="text-caption uppercase font-mono text-[var(--text-muted)] block">Neto Cobrado</span>
                <span className="font-mono font-bold text-[var(--text-primary)]">{formatCLP(netoCobrado)}</span>
              </div>
              <div>
                <span className="text-caption uppercase font-mono text-[var(--text-muted)] block">IVA (19%)</span>
                <span className="font-mono text-[var(--text-primary)]">{formatCLP(ivaCobrado)}</span>
              </div>
              <div>
                <span className="text-caption uppercase font-mono text-[var(--text-muted)] block">Retención Garantía</span>
                <span className="font-mono text-[var(--status-error)]">−{formatCLP(retencionGarantia)}</span>
              </div>
              <div>
                <span className="text-caption uppercase font-mono text-[var(--text-muted)] block">Total Factura</span>
                <span className="font-mono font-bold text-[var(--primary)]">{formatCLP(totalFactura)}</span>
              </div>
            </div>
          </B2BPanel>

          {/* Datos del Mandante (Receptor SII) */}
          <B2BPanel relleno="normal" className="space-y-4">
            <h3 className="text-caption font-bold uppercase tracking-wider text-[var(--text-primary)] flex items-center gap-2">
              <Building2 className="w-3.5 h-3.5 text-[var(--primary)]" />
              Receptor del DTE (Mandante)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-caption">
              <div>
                <label htmlFor="modal-facturar-edp-rut-mandante" className="block text-caption uppercase font-mono text-[var(--text-muted)] mb-2">
                  RUT Mandante *
                </label>
                <input id="modal-facturar-edp-rut-mandante"
                  type="text"
                  placeholder="76.123.456-7"
                  value={rut}
                  onChange={(e) => setRut(e.target.value)}
                  style={{ background: "var(--bg-surface)" }}
                  className="w-full px-2 py-2 border border-[var(--border-default)] text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--primary)]"
                  required
                />
              </div>

              <div>
                <label htmlFor="modal-facturar-edp-razon-social" className="block text-caption uppercase font-mono text-[var(--text-muted)] mb-2">
                  Razón Social *
                </label>
                <input id="modal-facturar-edp-razon-social"
                  type="text"
                  placeholder="Inmobiliaria Constructora SpA"
                  value={razonSocial}
                  onChange={(e) => setRazonSocial(e.target.value)}
                  style={{ background: "var(--bg-surface)" }}
                  className="w-full px-2 py-2 border border-[var(--border-default)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                  required
                />
              </div>

              <div>
                <label htmlFor="modal-facturar-edp-giro-comercial" className="block text-caption uppercase font-mono text-[var(--text-muted)] mb-2">
                  Giro Comercial *
                </label>
                <input id="modal-facturar-edp-giro-comercial"
                  type="text"
                  value={giro}
                  onChange={(e) => setGiro(e.target.value)}
                  style={{ background: "var(--bg-surface)" }}
                  className="w-full px-2 py-2 border border-[var(--border-default)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                  required
                />
              </div>

              <div>
                <label htmlFor="modal-facturar-edp-comuna" className="block text-caption uppercase font-mono text-[var(--text-muted)] mb-2">
                  Comuna *
                </label>
                <input id="modal-facturar-edp-comuna"
                  type="text"
                  placeholder="Las Condes"
                  value={comuna}
                  onChange={(e) => setComuna(e.target.value)}
                  style={{ background: "var(--bg-surface)" }}
                  className="w-full px-2 py-2 border border-[var(--border-default)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                  required
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="modal-facturar-edp-direccion-tributaria" className="block text-caption uppercase font-mono text-[var(--text-muted)] mb-2">
                  Dirección Tributaria *
                </label>
                <input id="modal-facturar-edp-direccion-tributaria"
                  type="text"
                  placeholder="Av. Apoquindo 4500, Piso 12"
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                  style={{ background: "var(--bg-surface)" }}
                  className="w-full px-2 py-2 border border-[var(--border-default)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                  required
                />
              </div>
            </div>

            <div className="flex items-center gap-4 pt-1">
              <label className="inline-flex items-center gap-2 text-caption text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="radio"
                  name="tipoFactura"
                  checked={afecta}
                  onChange={() => setAfecta(true)}
                  className="accent-[var(--primary)]"
                />
                <span>DTE 33 (Factura Afecta con 19% IVA)</span>
              </label>
              <label className="inline-flex items-center gap-2 text-caption text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="radio"
                  name="tipoFactura"
                  checked={!afecta}
                  onChange={() => setAfecta(false)}
                  className="accent-[var(--primary)]"
                />
                <span>DTE 34 (Factura Exenta)</span>
              </label>
            </div>
          </B2BPanel>

          {/* Confirmación explícita obligatoria */}
          <div className="p-4 border border-[var(--border-default)] bg-[var(--bg-elevated)] space-y-2">
            <label className="flex items-start gap-2 text-caption text-[var(--text-primary)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={confirmado}
                onChange={(e) => setConfirmado(e.target.checked)}
                className="mt-2 accent-[var(--primary)]"
              />
              <span className="leading-tight">
                <strong>Confirmación Explícita:</strong> Confirmo que el avance físico y los montos netos
                coinciden con la aprobación del mandante y autorizo la creación del borrador
                local. Entiendo que este paso <strong>no envía el documento al SII</strong>.
              </span>
            </label>
          </div>

          <div className="flex justify-end gap-4 pt-2">
            <B2BButton type="button" variant="ghost" tamano="md" onClick={onCerrar} disabled={procesando}>
              Cancelar
            </B2BButton>
            <B2BButton
              type="submit"
              variant="primary"
              tamano="md"
              icon={FileText}
              cargando={procesando}
              disabled={procesando || !confirmado}
            >
              Crear Borrador (sin emitir)
            </B2BButton>
          </div>
        </form>
      )}
    </B2BModal>
  );
}
