"use client";

import { AlertCircle, CheckCircle2, FileText } from "lucide-react";
import { B2BButton, B2BPanel } from "@/components/b2b";

interface ModalFacturarEdpExitoProps {
  numeroFactura: string;
  folioDTE: number | null;
  ambienteDTE?: "sandbox" | "produccion";
  dteDisponible: boolean;
  emitiendo: boolean;
  errorEmision: string | null;
  resultadoIncierto: boolean;
  onEmitir: () => void;
  onCerrar: () => void;
}

/** Panel de cierre del modal: borrador local creado y, si aplica, emisión DTE explícita. */
export function ModalFacturarEdpExito({
  numeroFactura,
  folioDTE,
  ambienteDTE,
  dteDisponible,
  emitiendo,
  errorEmision,
  resultadoIncierto,
  onEmitir,
  onCerrar,
}: ModalFacturarEdpExitoProps) {
  return (
    <div className="text-center py-6 space-y-4">
      <CheckCircle2 className="w-12 h-12 mx-auto text-[var(--status-success)]" />
      <h2 className="text-cuerpo font-bold font-display text-[var(--text-primary)]">
        {folioDTE ? "Factura Electrónica Emitida" : "Borrador de Factura Creado"}
      </h2>
      <p className="text-caption text-[var(--text-secondary)] max-w-md mx-auto">
        {folioDTE ? (
          <>
            El DTE fue emitido con folio <strong>{folioDTE}</strong>
            {ambienteDTE === "sandbox" ? (
              <>
                {" "}
                en ambiente de <strong>Pruebas</strong> (sin validez tributaria)
              </>
            ) : (
              <> y enviado al SII a través de tu proveedor certificado</>
            )}
            .
          </>
        ) : (
          <>
            El documento <strong>{numeroFactura}</strong> quedó registrado como borrador en el
            módulo de Facturación. <strong>Aún no ha sido enviado al SII.</strong>
          </>
        )}
      </p>

      {!folioDTE && (
        <B2BPanel relleno="normal" className="text-left max-w-md mx-auto space-y-2">
          <p className="text-caption text-[var(--text-secondary)]">
            El borrador conserva los montos, el receptor y la retención del EDP. Puedes emitirlo
            ahora con confirmación explícita o dejarlo pendiente y emitirlo más tarde desde
            Finanzas → Facturación.
          </p>
          {dteDisponible ? (
            <p className="text-caption text-[var(--text-muted)]">
              Proveedor configurado
              {ambienteDTE === "sandbox"
                ? " (ambiente de pruebas: el documento no tendrá validez tributaria)"
                : ""}
              .
            </p>
          ) : (
            <p className="text-caption text-[var(--text-muted)]">
              No hay proveedor de facturación configurado. Emite el documento con tu proveedor y
              regístralo manualmente en Facturación.
            </p>
          )}
          {errorEmision && (
            <div className="p-2 border border-[var(--status-error)] text-[var(--status-error)] text-caption flex items-start gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-2" />
              <span>
                {errorEmision}
                {resultadoIncierto && (
                  <>
                    {" "}
                    El resultado es incierto: no vuelvas a emitir a ciegas. Reintenta desde
                    Facturación, que conserva la misma clave de idempotencia.
                  </>
                )}
              </span>
            </div>
          )}
        </B2BPanel>
      )}

      <div className="pt-4 flex flex-wrap justify-center gap-4">
        {!folioDTE && dteDisponible && (
          <B2BButton
            variant="primary"
            tamano="md"
            icon={FileText}
            cargando={emitiendo}
            disabled={emitiendo}
            onClick={onEmitir}
          >
            Emitir DTE al SII
          </B2BButton>
        )}
        <B2BButton variant="ghost" tamano="md" onClick={onCerrar} disabled={emitiendo}>
          Cerrar y Continuar
        </B2BButton>
      </div>
    </div>
  );
}
