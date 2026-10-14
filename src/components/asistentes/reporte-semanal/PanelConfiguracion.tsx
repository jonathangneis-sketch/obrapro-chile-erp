"use client";

import { useState } from "react";
import { Save } from "lucide-react";
import { B2BBadge, B2BButton } from "@/components/b2b";
import { MAX_DESTINATARIOS, validarDestinatarios } from "@/lib/domain/asistentes/reporteSemanal";
import type { RespuestaConfig } from "./clienteReporte";
import { Aviso, BOTON, CAMPO, Etiquetado, fechaHoraCL } from "./ui";

/**
 * Configuración del envío por correo de la obra. APAGADO por defecto: nada sale
 * sin una activación explícita guardada aquí (queda registrado quién y cuándo).
 */
export function PanelConfiguracion({
  datos,
  ocupado,
  onGuardar,
}: {
  datos: RespuestaConfig;
  ocupado: boolean;
  onGuardar: (b: { envioHabilitado: boolean; envioAutomatico: boolean; destinatarios: string[] }) => Promise<boolean>;
}) {
  const { config, puedeEditar } = datos;
  const [destTxt, setDestTxt] = useState(config.destinatarios.join("\n"));
  const [habilitado, setHabilitado] = useState(config.envioHabilitado);
  const [automatico, setAutomatico] = useState(config.envioAutomatico);

  const { validos, invalidos } = validarDestinatarios(destTxt);
  const cambio =
    habilitado !== config.envioHabilitado ||
    automatico !== config.envioAutomatico ||
    validos.join("\n") !== config.destinatarios.join("\n");
  const error =
    invalidos.length > 0
      ? `Estas direcciones no son válidas: ${invalidos.join(", ")}.`
      : validos.length > MAX_DESTINATARIOS
        ? `Máximo ${MAX_DESTINATARIOS} destinatarios.`
        : habilitado && validos.length === 0
          ? "Para habilitar el envío agrega al menos un destinatario."
          : automatico && !habilitado
            ? "El envío automático requiere tener habilitado el envío por correo."
            : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <B2BBadge tono={config.envioHabilitado ? "ok" : "neutro"}>Envío manual {config.envioHabilitado ? "habilitado" : "desactivado"}</B2BBadge>
        <B2BBadge tono="neutro">Envío automático {config.envioAutomatico ? "activado" : "desactivado"}</B2BBadge>
      </div>

      <Aviso>
        Cada domingo el asistente deja un <strong>borrador</strong> del reporte en esta pantalla y no envía nada por su cuenta. El correo solo sale cuando
        una persona pulsa «Enviar» sobre un reporte revisado, o si activas aquí el envío automático. Ambos están desactivados por defecto.
      </Aviso>

      {!puedeEditar ? (
        <p className="text-[12.5px] text-[var(--text-secondary)]">
          Solo quien administra la organización puede cambiar esta configuración.
          {config.destinatarios.length > 0 ? ` Destinatarios actuales: ${config.destinatarios.join(", ")}.` : " No hay destinatarios configurados."}
        </p>
      ) : (
        <>
          <Etiquetado
            etiqueta="Destinatarios"
            htmlFor="rs-dest"
            ayuda="Uno por línea o separados por coma. Cada persona recibe su propio correo, sin ver a las demás."
          >
            <textarea id="rs-dest" className={CAMPO} rows={4} value={destTxt} onChange={(e) => setDestTxt(e.target.value)} placeholder="residente@empresa.cl" spellCheck={false} autoComplete="off" />
          </Etiquetado>

          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[13px] text-[var(--text-primary)]">
            <input
              type="checkbox"
              className="mt-1 h-5 w-5 shrink-0 accent-[var(--text-primary)]"
              checked={habilitado}
              onChange={(e) => {
                setHabilitado(e.target.checked);
                if (!e.target.checked) setAutomatico(false);
              }}
            />
            <span>
              Permitir el envío por correo desde esta pantalla (botón «Enviar»)
              {config.habilitadoPor && config.envioHabilitado ? (
                <span className="block text-[11.5px] text-[var(--text-muted)]">Habilitado el {fechaHoraCL(config.habilitadoEn)}.</span>
              ) : null}
            </span>
          </label>

          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[13px] text-[var(--text-primary)]">
            <input
              type="checkbox"
              className="mt-1 h-5 w-5 shrink-0 accent-[var(--text-primary)]"
              checked={automatico}
              disabled={!habilitado}
              onChange={(e) => setAutomatico(e.target.checked)}
            />
            <span>
              Enviar automáticamente el borrador cada domingo, sin revisión previa
              <span className="block text-[11.5px] text-[var(--text-muted)]">
                El correo dirá que es un borrador sin revisar. Déjalo desactivado si prefieres revisar antes de que algo salga.
                {config.automaticoPor && config.envioAutomatico ? ` Activado el ${fechaHoraCL(config.automaticoEn)}.` : ""}
              </span>
            </span>
          </label>

          {error && cambio ? <Aviso tono="alerta">{error}</Aviso> : null}

          <B2BButton
            className={BOTON}
            icon={Save}
            disabled={ocupado || !cambio || error !== null}
            onClick={async () => {
              await onGuardar({ envioHabilitado: habilitado, envioAutomatico: automatico, destinatarios: validos });
            }}
          >
            Guardar configuración
          </B2BButton>
        </>
      )}
    </div>
  );
}
