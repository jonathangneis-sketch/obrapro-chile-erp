"use client";

/**
 * CORRECCIÓN, CANCELACIÓN U OPOSICIÓN — derechos ARCOP (Ley 21.719).
 *
 * Complementa a `/portal/mis-datos` (Acceso y Portabilidad, que se sirven al
 * instante): esto es lo que pasa cuando el trabajador SÍ necesita que alguien
 * decida algo. La decisión no es de ObraPro: es de tu empleador, el responsable
 * del tratamiento. Esta pantalla presenta la solicitud y muestra el plazo legal
 * (30 días corridos, prorrogables una vez) mientras se resuelve.
 *
 * Cancelación se presenta con una advertencia explícita de que NO es un borrado
 * inmediato: para un trabajador la supresión choca con obligaciones legales de
 * conservación (nómina, contrato, finiquito, asistencia). Prometer un borrado
 * instantáneo sería mentirle al titular y exponer a la empresa a borrar prueba
 * que la ley obliga a mantener.
 */

import React, { useState } from "react";
import { Ban, FileEdit, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  Aviso,
  Boton,
  BotonActualizar,
  CargandoPagina,
  ErrorCarga,
  Esqueleto,
  Estado,
  PortalPagina,
  Seccion,
  Tarjeta,
  Vacio,
  type TonoEstado,
} from "@/components/portal/ui";
import { AreaTexto, CampoTexto } from "@/components/portal/perfil/CampoTexto";
import { useCargaPortal } from "@/components/portal/perfil/useCargaPortal";
import { fechaCorta } from "@/lib/portal/fechas";
import { explicarCancelacionTrabajador } from "@/lib/domain/legal/derechosArcop";

type Derecho = "rectificacion" | "cancelacion" | "oposicion";

interface SolicitudDTO {
  id: string;
  derecho: Derecho;
  derechoLabel: string;
  detalle: string;
  campoObjetado: string | null;
  estado: "pendiente" | "prorrogada" | "respondida" | "rechazada";
  respuesta: string | null;
  fechaSolicitud: string;
  plazoTexto: string;
  severidad: "ok" | "por_vencer" | "vencido";
}

const ESTADO_TEXTO: Record<SolicitudDTO["estado"], string> = {
  pendiente: "En trámite",
  prorrogada: "En trámite (prorrogada)",
  respondida: "Acogida",
  rechazada: "Rechazada",
};

/** El tono sale del estado real; en trámite solo se pone en rojo si el plazo ya venció. */
function tonoDe(s: SolicitudDTO): TonoEstado {
  if (s.estado === "respondida") return "ok";
  if (s.estado === "rechazada") return "alerta";
  return s.severidad === "vencido"
    ? "alerta"
    : s.severidad === "por_vencer"
      ? "pendiente"
      : "neutro";
}

const OPCIONES: {
  derecho: Derecho;
  titulo: string;
  ayuda: string;
  icono: typeof FileEdit;
}[] = [
  {
    derecho: "rectificacion",
    titulo: "Corregir un dato",
    ayuda:
      "Úsalo cuando un dato tuyo está incorrecto, desactualizado o incompleto.",
    icono: FileEdit,
  },
  {
    derecho: "cancelacion",
    titulo: "Borrar mis datos",
    ayuda: explicarCancelacionTrabajador(),
    icono: Trash2,
  },
  {
    derecho: "oposicion",
    titulo: "Oponerme a un uso",
    ayuda:
      "Úsalo cuando no quieres que se siga tratando un dato tuyo y no hay una obligación legal que lo impida.",
    icono: Ban,
  },
];

export default function DerechosArcopPage() {
  const { cargandoSesion, authFetch, datos, cargando, error, recargar } =
    useCargaPortal<{ solicitudes: SolicitudDTO[] }>(
      "/api/portal/derechos-arcop",
      "No se pudieron cargar tus solicitudes.",
    );

  const [mostrarForm, setMostrarForm] = useState(false);
  const [derecho, setDerecho] = useState<Derecho>("rectificacion");
  const [campoObjetado, setCampoObjetado] = useState("");
  const [detalle, setDetalle] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [errorForm, setErrorForm] = useState<string | null>(null);

  if (cargandoSesion) return <CargandoPagina />;

  const solicitudes = datos?.solicitudes ?? [];
  const opcion = OPCIONES.find((o) => o.derecho === derecho) ?? OPCIONES[0];

  const enviar = async () => {
    if (detalle.trim().length < 10) {
      setErrorForm(
        "Cuéntanos con más detalle qué dato está mal o a qué te opones (mínimo 10 letras).",
      );
      return;
    }
    setEnviando(true);
    setErrorForm(null);
    try {
      const res = await authFetch("/api/portal/derechos-arcop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          derecho,
          detalle: detalle.trim(),
          campoObjetado: campoObjetado.trim() || undefined,
        }),
      });
      const cuerpo = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(cuerpo?.error ?? "No se pudo enviar tu solicitud.");
      toast.success(
        "Enviamos tu solicitud. Tu empleador tiene 30 días corridos para responder.",
      );
      setDetalle("");
      setCampoObjetado("");
      setMostrarForm(false);
      await recargar();
    } catch (e) {
      setErrorForm(
        e instanceof TypeError
          ? "Revisa tu conexión e inténtalo de nuevo."
          : e instanceof Error
            ? e.message
            : "No se pudo enviar tu solicitud.",
      );
    } finally {
      setEnviando(false);
    }
  };

  return (
    <PortalPagina
      titulo="Corrección, cancelación u oposición"
      descripcion="Pide corregir un dato, eliminar tus datos u oponerte a un uso. Tu empleador tiene 30 días corridos para responder."
      volver={{ href: "/portal/mis-datos", etiqueta: "Mis datos personales" }}
      acciones={
        <BotonActualizar onClick={() => void recargar()} cargando={cargando} />
      }
    >
      {!mostrarForm ? (
        <Boton icono={Send} completo onClick={() => setMostrarForm(true)}>
          Nueva solicitud
        </Boton>
      ) : (
        <Seccion titulo="Nueva solicitud">
          <Tarjeta className="flex flex-col gap-4">
            <div
              role="group"
              aria-label="Qué quieres pedir"
              className="grid gap-2 sm:grid-cols-3"
            >
              {OPCIONES.map((o) => (
                <Boton
                  key={o.derecho}
                  variante={derecho === o.derecho ? "primario" : "secundario"}
                  icono={o.icono}
                  aria-pressed={derecho === o.derecho}
                  onClick={() => setDerecho(o.derecho)}
                >
                  {o.titulo}
                </Boton>
              ))}
            </div>

            {derecho === "cancelacion" ? (
              <Aviso tono="info" titulo="Antes de pedirlo, esto es lo que pasa">
                {opcion.ayuda}
              </Aviso>
            ) : (
              <p className="text-[14px] leading-relaxed text-[var(--pt-text-soft)]">
                {opcion.ayuda}
              </p>
            )}

            {derecho === "rectificacion" && (
              <CampoTexto
                etiqueta="Dato a corregir (opcional)"
                placeholder="Por ejemplo: dirección, nacionalidad, estado civil"
                value={campoObjetado}
                onChange={(e) => setCampoObjetado(e.target.value)}
              />
            )}
            <AreaTexto
              etiqueta="Explica tu solicitud"
              placeholder={
                derecho === "rectificacion"
                  ? "Por ejemplo: mi dirección registrada es la antigua, me mudé en marzo de 2026 a…"
                  : derecho === "cancelacion"
                    ? "Por ejemplo: quiero que eliminen mis datos de contacto personales que ya no son necesarios…"
                    : "Por ejemplo: no quiero que se siga usando mi número personal para…"
              }
              value={detalle}
              onChange={(e) => setDetalle(e.target.value)}
            />

            {errorForm && (
              <Aviso tono="peligro" titulo="No pudimos enviar tu solicitud">
                {errorForm}
              </Aviso>
            )}

            <div className="flex flex-col gap-2 sm:flex-row-reverse">
              <Boton
                icono={Send}
                cargando={enviando}
                onClick={() => void enviar()}
              >
                Enviar solicitud
              </Boton>
              <Boton
                variante="secundario"
                disabled={enviando}
                onClick={() => {
                  setMostrarForm(false);
                  setErrorForm(null);
                }}
              >
                Cancelar
              </Boton>
            </div>
          </Tarjeta>
        </Seccion>
      )}

      <Seccion titulo="Tus solicitudes">
        {!datos &&
          (error ? (
            <ErrorCarga mensaje={error} onReintentar={() => void recargar()} />
          ) : (
            <Esqueleto filas={2} alto={110} />
          ))}

        {datos && solicitudes.length === 0 && (
          <Vacio
            titulo="Todavía no has hecho solicitudes"
            texto="Si un dato tuyo está mal, o no quieres que se use para algo, pídelo con «Nueva solicitud»."
          />
        )}

        {solicitudes.map((s) => (
          <Tarjeta key={s.id}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="min-w-0 text-[15px] font-semibold text-[var(--pt-text)]">
                {s.derechoLabel}
                {s.campoObjetado ? ` · ${s.campoObjetado}` : ""}
              </p>
              <Estado tono={tonoDe(s)}>{ESTADO_TEXTO[s.estado]}</Estado>
            </div>
            <p className="mt-2 whitespace-pre-line break-words text-[14px] leading-relaxed text-[var(--pt-text-soft)]">
              {s.detalle}
            </p>
            {s.respuesta && (
              <div className="mt-3 border-l-[3px] border-l-[var(--pt-ink)] bg-[var(--pt-elevated)] p-3">
                <p className="text-[13px] font-semibold text-[var(--pt-text)]">
                  Respuesta de tu empleador
                </p>
                <p className="mt-1 whitespace-pre-line break-words text-[14px] leading-relaxed text-[var(--pt-text-soft)]">
                  {s.respuesta}
                </p>
              </div>
            )}
            <p className="mt-3 text-[13px] text-[var(--pt-text-muted)]">
              {fechaCorta(s.fechaSolicitud)} · {s.plazoTexto}
            </p>
          </Tarjeta>
        ))}
      </Seccion>

      <p className="text-[13px] leading-relaxed text-[var(--pt-text-muted)]">
        Si no estás de acuerdo con la respuesta, puedes reclamar ante la Agencia
        de Protección de Datos Personales.
      </p>
    </PortalPagina>
  );
}
