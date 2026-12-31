"use client";

import React from "react";
import { ChevronDown, FileText, PenLine } from "lucide-react";
import { Boton, Cifra, Estado, FilaDato, Lista, Seccion, Tarjeta, pesos } from "@/components/portal/ui";
import { fechaLarga, periodoLargo } from "@/lib/portal/fechas";
import { esperaFirma, filasDescuentos, filasHaberes, mesTitulo, type LiquidacionPortal } from "@/lib/portal/documentos/liquidaciones";

/**
 * Una liquidación: el líquido a la vista y, al abrirla, de dónde sale.
 *
 * El código de verificación ya no se muestra aquí (31-dic-2026): al trabajador
 * no le dice nada y sirve solo a quien revisa el documento (banco, arrendador),
 * que lo encuentra en el QR del PDF y en /portal/verificar.
 */
export function TarjetaLiquidacion({
  liq,
  abierta,
  onAlternar,
  onVer,
  onFirmar,
  descargando,
}: {
  liq: LiquidacionPortal;
  abierta: boolean;
  onAlternar: () => void;
  /** Abre el PDF en la vista previa; desde ahí se descarga o se firma. */
  onVer: () => void;
  onFirmar: () => void;
  descargando: boolean;
}) {
  const mes = mesTitulo(periodoLargo(liq.periodo, liq.periodo));
  const firmada = Boolean(liq.firmadaEn);
  const porFirmar = esperaFirma(liq);
  const idDetalle = `detalle-${liq.id}`;
  const haberes = filasHaberes(liq);
  const descuentos = filasDescuentos(liq);

  return (
    <Tarjeta relleno={false}>
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-[20px] font-bold leading-tight tracking-[-0.01em] text-[var(--pt-text)]">{mes}</h3>
          {firmada ? (
            <Estado tono="ok">Firmada</Estado>
          ) : porFirmar ? (
            <Estado tono="pendiente">Por firmar</Estado>
          ) : (
            <Estado tono="neutro">Sin PDF aún</Estado>
          )}
        </div>

        <Cifra etiqueta="Líquido a pagar" valor={pesos(liq.alcanceLiquido)} />

        {firmada && <p className="text-[13px] text-[var(--pt-text-muted)]">Firmaste el {fechaLarga(liq.firmadaEn)}</p>}

        <Boton
          variante="texto"
          className="-ml-5 self-start"
          icono={ChevronDown}
          aria-expanded={abierta}
          aria-controls={idDetalle}
          onClick={onAlternar}
        >
          {abierta ? "Ocultar detalle" : "Ver detalle"}
        </Boton>
      </div>

      {abierta && (
        <div id={idDetalle} className="flex flex-col gap-5 border-t border-[var(--pt-border-subtle)] bg-[var(--pt-elevated)] p-4">
          <Seccion titulo="Lo que ganaste">
            <Lista>
              <dl className="divide-y divide-[var(--pt-border-subtle)]">
                {haberes.map((f, i) => (
                  <FilaDato key={`${i}-${f.etiqueta}`} etiqueta={f.etiqueta} valor={pesos(f.monto)} mono />
                ))}
                <FilaDato etiqueta="Total" valor={pesos(liq.totalHaberes)} mono />
              </dl>
            </Lista>
          </Seccion>

          <Seccion titulo="Lo que se descontó">
            <Lista>
              <dl className="divide-y divide-[var(--pt-border-subtle)]">
                {descuentos.length === 0 && <FilaDato etiqueta="Descuentos" valor="Sin descuentos este mes" />}
                {descuentos.map((f, i) => (
                  <FilaDato key={`${i}-${f.etiqueta}`} etiqueta={f.etiqueta} valor={f.monto < 0 ? `+${pesos(-f.monto)}` : `−${pesos(f.monto)}`} mono />
                ))}
                <FilaDato etiqueta="Total" valor={`−${pesos(liq.totalDescuentos)}`} mono />
              </dl>
            </Lista>
          </Seccion>

          <Lista>
            <dl className="divide-y divide-[var(--pt-border-subtle)]">
              <FilaDato etiqueta="Líquido a pagar" valor={pesos(liq.alcanceLiquido)} mono />
              <FilaDato etiqueta="Emitida" valor={liq.emitidaEn ? fechaLarga(liq.emitidaEn) : null} vacio="Sin fecha" />
            </dl>
          </Lista>
        </div>
      )}

      <div className="flex flex-col gap-3 border-t border-[var(--pt-border-subtle)] p-4">
        {porFirmar && (
          <p className="text-[13px] leading-relaxed text-[var(--pt-text-soft)]">
            Al firmar declaras que recibiste esta liquidación y estás de acuerdo con los montos. Si algo no te cuadra, no firmes: habla primero con
            Recursos Humanos.
          </p>
        )}
        {!liq.tienePdf && !firmada && (
          <p className="text-[13px] leading-relaxed text-[var(--pt-text-soft)]">
            Tu empresa todavía no emite el PDF de esta liquidación. Cuando lo haga podrás verlo y firmarlo aquí.
          </p>
        )}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Boton variante="secundario" icono={FileText} className="w-full sm:w-auto" disabled={!liq.tienePdf} cargando={descargando} onClick={onVer}>
            Ver liquidación
          </Boton>
          {porFirmar && (
            <Boton icono={PenLine} className="w-full sm:w-auto" onClick={onFirmar}>
              Firmar con mi PIN
            </Boton>
          )}
        </div>
      </div>
    </Tarjeta>
  );
}
