"use client";

/**
 * Botón grande de marcar. Pide confirmación antes de enviar: una marca queda
 * en una cadena de hashes que no se puede borrar, así que un toque sin querer
 * (con guantes, con el celular en el bolsillo) no debe registrar nada.
 */
import React, { useState } from "react";
import { LogIn, LogOut, Coffee, MapPin } from "lucide-react";
import { Aviso, Boton, Tarjeta } from "@/components/portal/ui";
import { hora } from "@/lib/portal/fechas";
import { codigoLegible, ETIQUETA_MARCA, normalizarMarca, type MarcaVista, type TipoMarca } from "./marcas";

const ICONO: Record<TipoMarca, typeof LogIn> = {
  entrada: LogIn,
  inicio_colacion: Coffee,
  fin_colacion: Coffee,
  salida: LogOut,
};

interface Ubicacion {
  lat: number;
  lng: number;
  precision: number;
}

/** Pide la ubicación al celular. Los errores salen con un mensaje que el trabajador pueda resolver. */
function obtenerUbicacion(): Promise<Ubicacion> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("Este celular o navegador no entrega la ubicación. Usa el QR de la obra o avisa a tu jefatura."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, precision: Math.round(pos.coords.accuracy) }),
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error("No diste permiso para usar tu ubicación. Actívalo en los ajustes del celular para esta página y vuelve a intentar."));
        } else if (err.code === err.TIMEOUT) {
          reject(new Error("No logramos ubicarte a tiempo. Sal a un lugar abierto y vuelve a intentar."));
        } else {
          reject(new Error("No pudimos saber dónde estás. Enciende el GPS del celular y vuelve a intentar."));
        }
      },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
  });
}

export function MarcarAsistencia({
  opciones,
  authFetch,
  onMarcada,
}: {
  opciones: TipoMarca[];
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
  /** Se llama con la marca ya registrada (con su código de verificación). */
  onMarcada: (marca: MarcaVista | null) => void;
}) {
  const [elegido, setElegido] = useState<TipoMarca | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (opciones.length === 0) return null;

  async function marcar(tipo: TipoMarca) {
    setEnviando(true);
    setError(null);
    try {
      const geolocalizacion = await obtenerUbicacion();
      const res = await authFetch("/api/portal/asistencia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tipo, geolocalizacion }),
      });
      const cuerpo = (await res.json().catch(() => ({}))) as { error?: string; marcaje?: unknown };
      if (!res.ok) throw new Error(cuerpo.error ?? "No se pudo registrar tu marca. Inténtalo de nuevo.");
      setElegido(null);
      onMarcada(normalizarMarca(cuerpo.marcaje));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo registrar tu marca. Inténtalo de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  if (elegido) {
    const etiqueta = ETIQUETA_MARCA[elegido].toLowerCase();
    return (
      <Tarjeta className="flex flex-col gap-4">
        <div>
          <p className="font-display text-[20px] font-bold leading-tight text-[var(--pt-text)]">¿Marcar {etiqueta} ahora?</p>
          <p className="mt-1.5 flex items-start gap-2 text-[14px] leading-relaxed text-[var(--pt-text-soft)]">
            <MapPin size={16} className="mt-0.5 shrink-0" aria-hidden />
            Se guarda con la hora oficial y tu ubicación, y no se puede borrar después.
          </p>
        </div>
        {error && (
          <Aviso tono="peligro" titulo="No se pudo marcar">
            {error}
          </Aviso>
        )}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Boton completo icono={ICONO[elegido]} cargando={enviando} onClick={() => void marcar(elegido)} className="min-h-14">
            {enviando ? "Marcando…" : error ? "Reintentar" : "Sí, marcar"}
          </Boton>
          <Boton completo variante="secundario" disabled={enviando} onClick={() => { setElegido(null); setError(null); }} className="min-h-14">
            Cancelar
          </Boton>
        </div>
      </Tarjeta>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {opciones.map((tipo, i) => (
        <Boton
          key={tipo}
          completo
          variante={i === 0 ? "primario" : "secundario"}
          icono={ICONO[tipo]}
          onClick={() => { setError(null); setElegido(tipo); }}
          className={i === 0 ? "min-h-16 text-[17px]" : "min-h-14"}
        >
          Marcar {ETIQUETA_MARCA[tipo].toLowerCase()}
        </Boton>
      ))}
    </div>
  );
}

/** Aviso que se muestra tras marcar: la hora y el código para guardar o mostrar. */
export function MarcaRegistrada({ marca }: { marca: MarcaVista }) {
  return (
    <Aviso tono="ok" titulo={`Listo: ${ETIQUETA_MARCA[marca.tipo as TipoMarca]?.toLowerCase() ?? "marca"} a las ${hora(marca.timestamp)}`}>
      Tu código de verificación es <span className="font-mono font-semibold text-[var(--pt-text)]">{codigoLegible(marca.codigo)}</span>
      {marca.obra ? <> · {marca.obra}</> : null}. Lo ves siempre en tu historial.
    </Aviso>
  );
}
