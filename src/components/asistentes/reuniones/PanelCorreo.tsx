"use client";
import { B2BButton } from "@/components/b2b/B2BButton";
import { formatFechaConOpciones } from "@/lib/formato";

import { useState } from "react";
import { Copy, Mail } from "lucide-react";
import { toast } from "sonner";
import {
  esCorreoValido,
  type BorradorCorreo,
} from "@/lib/domain/asistentes/reuniones/correo";
import type { Reunion } from "@/lib/domain/asistentes/reuniones/tipos";
import type { ClienteReuniones } from "./clienteReuniones";
import { mensaje } from "./clienteReuniones";
import {
  Aviso,
  BTN,
  BTN_MINI,
  BTN_SEC,
  Campo,
  Etiqueta,
  INPUT,
  Panel,
} from "./ui";

/**
 * Correo de seguimiento. El asistente solo PREPARA un borrador (armado por
 * código desde el acta); se envía únicamente si la persona lo revisa, marca la
 * confirmación y el acta ya está revisada. Nunca sale solo.
 */
export function PanelCorreo({
  reunion,
  api,
  onCambio,
}: {
  reunion: Reunion;
  api: ClienteReuniones;
  onCambio: (r: Reunion) => void;
}) {
  const [borrador, setBorrador] = useState<BorradorCorreo | null>(null);
  const [asunto, setAsunto] = useState("");
  const [cuerpo, setCuerpo] = useState("");
  const [destinatarios, setDestinatarios] = useState("");
  const [confirmo, setConfirmo] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const puedeEnviar = reunion.estado !== "borrador";
  const lista = destinatarios
    .split(/[\s,;]+/)
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
  const invalidos = lista.filter((d) => !esCorreoValido(d));

  async function preparar() {
    setCargando(true);
    try {
      const b = await api.borradorCorreo(reunion.id);
      setBorrador(b);
      setAsunto(b.asunto);
      setCuerpo(b.cuerpo);
      setDestinatarios(b.destinatariosSugeridos.join(", "));
      setConfirmo(false);
    } catch (e) {
      toast.error(mensaje(e));
    } finally {
      setCargando(false);
    }
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(`Asunto: ${asunto}\n\n${cuerpo}`);
      toast.success("Borrador copiado");
    } catch {
      toast.error("No se pudo copiar. Selecciona el texto y cópialo a mano.");
    }
  }

  async function enviar() {
    setEnviando(true);
    try {
      const { reunion: r } = await api.enviarCorreo(reunion.id, {
        destinatarios: lista,
        asunto,
        cuerpo,
      });
      onCambio(r);
      setConfirmo(false);
      toast.success("Correo enviado");
    } catch (e) {
      toast.error(mensaje(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Panel
      titulo="Correo de seguimiento"
      nota="Es solo un borrador armado con el acta. No se envía nada hasta que lo confirmes."
      acciones={
        <B2BButton
          type="button"
          className={BTN_SEC}
          onClick={preparar}
          disabled={cargando}
        >
          <Mail size={14} aria-hidden />{" "}
          {borrador ? "Rehacer borrador" : "Preparar borrador"}
        </B2BButton>
      }
    >
      {!borrador ? (
        <p className="text-[12.5px] text-[var(--text-secondary)]">
          Prepara un borrador con acuerdos, compromisos, riesgos y el PPC
          confirmado. Podrás editarlo y copiarlo antes de decidir si lo envías
          desde aquí.
        </p>
      ) : (
        <div className="space-y-3">
          <Campo
            etiqueta="Destinatarios"
            ayuda="Separados por coma. Se sugieren los asistentes con correo que asistieron."
          >
            <input aria-label="nombre@empresa.cl"
              className={INPUT}
              value={destinatarios}
              onChange={(e) => setDestinatarios(e.target.value)}
              placeholder="nombre@empresa.cl"
            />
          </Campo>
          {borrador.destinatariosSugeridos.length === 0 ? (
            <p className="text-[12px] text-[var(--text-muted)]">
              Ningún asistente tiene correo registrado (ver pestaña Agenda).
            </p>
          ) : null}
          {invalidos.length > 0 ? (
            <Aviso tono="alerta">
              Correo(s) con formato inválido: {invalidos.slice(0, 3).join(", ")}
            </Aviso>
          ) : null}
          <Campo etiqueta="Asunto">
            <input
              className={INPUT}
              value={asunto}
              maxLength={200}
              onChange={(e) => setAsunto(e.target.value)}
            />
          </Campo>
          <Campo etiqueta="Mensaje">
            <textarea
              className={`${INPUT} min-h-64 text-[13px] leading-relaxed`}
              value={cuerpo}
              onChange={(e) => setCuerpo(e.target.value)}
            />
          </Campo>

          <div className="flex flex-wrap items-center gap-2">
            <B2BButton type="button" className={BTN_MINI} onClick={copiar}>
              <Copy size={13} aria-hidden /> Copiar borrador
            </B2BButton>
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-3">
            {!puedeEnviar ? (
              <Aviso>
                Para enviar desde aquí, primero marca el acta como revisada.
                Mientras tanto puedes copiar el borrador.
              </Aviso>
            ) : (
              <>
                <label className="flex min-h-11 items-start gap-2 text-[13px]">
                  <input
                    type="checkbox"
                    className="mt-1 h-5 w-5"
                    checked={confirmo}
                    onChange={(e) => setConfirmo(e.target.checked)}
                  />
                  <span>
                    Revisé el mensaje y confirmo el envío a {lista.length}{" "}
                    destinatario{lista.length === 1 ? "" : "s"}.
                  </span>
                </label>
                <B2BButton
                  type="button"
                  className={`${BTN} mt-2`}
                  onClick={enviar}
                  disabled={
                    !confirmo ||
                    enviando ||
                    lista.length === 0 ||
                    invalidos.length > 0 ||
                    !asunto.trim() ||
                    !cuerpo.trim()
                  }
                >
                  {enviando ? "Enviando…" : "Enviar correo"}
                </B2BButton>
              </>
            )}
          </div>
        </div>
      )}

      {reunion.envios.length > 0 ? (
        <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
          <h3 className="mb-1 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
            Envíos registrados
          </h3>
          <ul className="space-y-1 text-[12.5px] text-[var(--text-secondary)]">
            {reunion.envios.map((e, i) => (
              <li key={i} className="break-words">
                <Etiqueta>
                  {formatFechaConOpciones(new Date(e.enviadoEn))}
                </Etiqueta>{" "}
                {e.asunto} → {e.destinatarios.join(", ")}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Panel>
  );
}
