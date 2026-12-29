"use client";

/**
 * Botón principal de marcación de asistencia para el trabajador en terreno.
 *
 * Características:
 * - Reloj oficial en vivo en hora chilena (HH:mm:ss).
 * - Botón táctil grande de acción inmediata (Entrada, Colación, Salida).
 * - Opción de abrir cámara / foto de comprobación en obra (selfie o faena).
 * - Geolocalización no bloqueante: la marca se registra siempre, registrando
 *   coordenadas para revisión de RR.HH.
 * - Confirmación protegida para evitar marcajes accidentales con guantes o en bolsillo.
 */
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useEffect, useRef, useState } from "react";
import {
  LogIn,
  LogOut,
  Coffee,
  MapPin,
  Camera,
  X,
  RefreshCw,
  CheckCircle2,
  WifiOff,
} from "lucide-react";
import { Aviso, Boton, Tarjeta } from "@/components/portal/ui";
import { hora, claveDia } from "@/lib/portal/fechas";
import { guardarMarcaOffline } from "@/lib/portal/colaOffline";
import { useSincronizadorOffline } from "@/hooks/useSincronizadorOffline";
import {
  codigoLegible,
  ETIQUETA_MARCA,
  normalizarMarca,
  type MarcaVista,
  type TipoMarca,
} from "./marcas";
import { MarcasNoRegistradas } from "./MarcasNoRegistradas";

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

/** Pide la ubicación al celular de forma no bloqueante */
function obtenerUbicacion(): Promise<Ubicacion> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("Navegador sin geolocalización satelital."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          precision: Math.round(pos.coords.accuracy),
        }),
      (err) => reject(new Error(`GPS no disponible (${err.message})`)),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 },
    );
  });
}

/** Comprime una foto tomada con la cámara a un tamaño ligero (~30-50 KB) para faenas con baja señal */
function comprimirFoto(archivo: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxDim = 480;
        let w = img.width;
        let h = img.height;
        if (w > h && w > maxDim) {
          h = Math.round((h * maxDim) / w);
          w = maxDim;
        } else if (h > maxDim) {
          w = Math.round((w * maxDim) / h);
          h = maxDim;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.7);
        resolve(dataUrl);
      };
      img.onerror = () =>
        reject(new Error("No se pudo procesar la foto de la cámara"));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error("No se pudo leer la imagen"));
    reader.readAsDataURL(archivo);
  });
}

export function MarcarAsistencia({
  opciones,
  authFetch,
  trabajadorId,
  onMarcada,
  onMarcasSincronizadas,
}: {
  opciones: TipoMarca[];
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
  trabajadorId?: string | null;
  /** Se llama con la marca ya registrada (con su código de verificación). */
  onMarcada: (marca: MarcaVista | null) => void;
  onMarcasSincronizadas?: (cantidad: number) => void;
}) {
  const [elegido, setElegido] = useState<TipoMarca | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fotoDataUrl, setFotoDataUrl] = useState<string | null>(null);
  const [procesandoFoto, setProcesandoFoto] = useState(false);
  const [relojVivo, setRelojVivo] = useState<string>("");
  const inputCamaraRef = useRef<HTMLInputElement | null>(null);

  const {
    pendientes,
    sincronizando,
    sincronizarAhora,
    estaOnline,
    marcasRechazadas,
    descartarRechazada,
  } = useSincronizadorOffline({
      authFetch,
      trabajadorId,
      onSincronizadas: onMarcasSincronizadas,
    });

  // Reloj en tiempo real oficial de Chile
  useEffect(() => {
    const formateador = new Intl.DateTimeFormat("es-CL", {
      timeZone: "America/Santiago",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const actualizar = () => setRelojVivo(formateador.format(new Date()));
    actualizar();
    const interval = setInterval(actualizar, 1000);
    return () => clearInterval(interval);
  }, []);

  const noRegistradas = (
    <MarcasNoRegistradas
      marcas={marcasRechazadas}
      authFetch={authFetch}
      onDescartar={(id) => void descartarRechazada(id)}
    />
  );

  async function procesarArchivoCamara(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcesandoFoto(true);
    setError(null);
    try {
      const dataUrl = await comprimirFoto(file);
      setFotoDataUrl(dataUrl);
    } catch {
      setError(
        "No se pudo cargar la foto. Puedes marcar sin foto o intentar de nuevo.",
      );
    } finally {
      setProcesandoFoto(false);
    }
  }

  async function marcar(tipo: TipoMarca) {
    setEnviando(true);
    setError(null);
    const ahoraMs = Date.now();
    try {
      let geolocalizacion: Ubicacion | null = null;
      try {
        geolocalizacion = await obtenerUbicacion();
      } catch {
        // La marca no se rechaza si no hay señal de GPS; queda anotada para RR.HH.
      }

      // Si el celular está sin conexión a internet, guardar de inmediato en la cola offline
      const sinConexion = typeof navigator !== "undefined" && !navigator.onLine;
      if (sinConexion) {
        const itemOffline = await guardarMarcaOffline({
          trabajadorId,
          tipo,
          timestampOfflineMs: ahoraMs,
          geolocalizacion,
          fotoComprobacion: fotoDataUrl || null,
        });

        // Que la cola se entere: la muestra como pendiente y la reintenta.
        void sincronizarAhora();
        setElegido(null);
        setFotoDataUrl(null);
        onMarcada({
          id: itemOffline.id,
          tipo,
          timestamp: ahoraMs,
          dia: claveDia(new Date(ahoraMs)) ?? "",
          obra: null,
          codigo: `OFF-${itemOffline.id.slice(-4).toUpperCase()}`,
          hash: null,
          offline: true,
          conGps: geolocalizacion !== null,
        });
        return;
      }

      // Conectado: enviar a la API
      try {
        const res = await authFetch("/api/portal/asistencia", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tipo,
            geolocalizacion,
            fotoComprobacion: fotoDataUrl || null,
          }),
        });
        const cuerpo = (await res.json().catch(() => ({}))) as {
          error?: string;
          marcaje?: unknown;
        };
        if (!res.ok)
          throw new Error(
            cuerpo.error ??
              "No se pudo registrar tu marca. Inténtalo de nuevo.",
          );
        setElegido(null);
        setFotoDataUrl(null);
        onMarcada(normalizarMarca(cuerpo.marcaje));
      } catch (errApi) {
        // Si falló por caída repentina de cobertura en faena (Network Error / Failed to fetch), fallback seguro a cola offline
        const esErrorRed =
          errApi instanceof TypeError ||
          (errApi instanceof Error &&
            (errApi.message.includes("fetch") ||
              errApi.message.includes("network") ||
              errApi.message.includes("Failed to fetch") ||
              errApi.message.includes("señal")));

        if (esErrorRed) {
          const itemOffline = await guardarMarcaOffline({
            trabajadorId,
            tipo,
            timestampOfflineMs: ahoraMs,
            geolocalizacion,
            fotoComprobacion: fotoDataUrl || null,
          });

          void sincronizarAhora();
          setElegido(null);
          setFotoDataUrl(null);
          onMarcada({
            id: itemOffline.id,
            tipo,
            timestamp: ahoraMs,
            dia: claveDia(new Date(ahoraMs)) ?? "",
            obra: null,
            codigo: `OFF-${itemOffline.id.slice(-4).toUpperCase()}`,
            hash: null,
            offline: true,
            conGps: geolocalizacion !== null,
          });
          return;
        }

        throw errApi;
      }
    } catch (e) {
      setError(
        mensajeErrorUsuario(
          e,
          "No se pudo registrar tu marca. Inténtalo de nuevo.",
        ),
      );
    } finally {
      setEnviando(false);
    }
  }

  const proximaOpcion = opciones[0];

  // Sin nada que marcar el componente sigue montado: la cola sin señal se
  // tiene que enviar igual y sus rechazos se tienen que ver.
  if (opciones.length === 0) {
    return (
      <>
        {noRegistradas}
        {pendientes > 0 && (
          <Aviso tono="alerta">
            {pendientes === 1
              ? "1 marca pendiente por sincronizar."
              : `${pendientes} marcas pendientes por sincronizar.`}
          </Aviso>
        )}
      </>
    );
  }

  // Pantalla de confirmación tras tocar el botón
  if (elegido) {
    const etiqueta = ETIQUETA_MARCA[elegido].toLowerCase();
    return (
      <Tarjeta className="flex flex-col gap-4 border-2 border-[var(--pt-accent)]">
        {/* Input oculto para activar la cámara del teléfono */}
        <input aria-label="Tomar foto de asistencia"
          ref={inputCamaraRef}
          type="file"
          accept="image/*"
          capture="user"
          className="hidden"
          onChange={(e) => void procesarArchivoCamara(e)}
        />

        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[12px] font-bold uppercase tracking-wider text-[var(--pt-accent)]">
              Confirmación en terreno
            </span>
            <p className="mt-0.5 font-display text-[22px] font-bold leading-tight text-[var(--pt-text)]">
              ¿Marcar {etiqueta} ahora?
            </p>
          </div>
          {relojVivo && (
            <div className="flex flex-col items-end">
              <span className="font-mono text-[20px] font-bold text-[var(--pt-text)]">
                {relojVivo}
              </span>
              <span className="text-[11px] text-[var(--pt-text-muted)]">
                Hora oficial
              </span>
            </div>
          )}
        </div>

        <p className="flex items-center gap-2 text-[14px] text-[var(--pt-text-soft)]">
          <MapPin
            size={16}
            className="shrink-0 text-[var(--pt-accent)]"
            aria-hidden
          />
          Se registra con tu ubicación y queda auditado para Recursos Humanos.
        </p>

        {/* Sección de Foto / Cámara */}
        <div className="rounded border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3">
          {fotoDataUrl ? (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={fotoDataUrl}
                  alt="Foto en obra"
                  className="h-14 w-14 rounded object-cover border border-[var(--pt-border)]"
                />
                <div>
                  <div className="flex items-center gap-1.5 text-[14px] font-semibold text-[var(--pt-ok)]">
                    <CheckCircle2 size={16} /> Foto lista
                  </div>
                  <span className="text-[12px] text-[var(--pt-text-muted)]">
                    Se adjuntará al comprobante
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => inputCamaraRef.current?.click()}
                  className="rounded p-2 text-[13px] font-medium text-[var(--pt-text-soft)] hover:bg-[var(--pt-elevated)]"
                  title="Cambiar foto"
                >
                  <RefreshCw size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setFotoDataUrl(null)}
                  className="rounded p-2 text-[13px] font-medium text-[var(--pt-danger)] hover:bg-[var(--pt-elevated)]"
                  title="Eliminar foto"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => inputCamaraRef.current?.click()}
              disabled={procesandoFoto}
              className="flex w-full items-center justify-center gap-2.5 py-2.5 text-[14px] font-medium text-[var(--pt-text)] transition-colors hover:bg-[var(--pt-elevated)]"
            >
              <Camera size={18} className="text-[var(--pt-accent)]" />
              <span>
                {procesandoFoto
                  ? "Cargando foto…"
                  : "Tomar foto en obra (opcional)"}
              </span>
            </button>
          )}
        </div>

        {error && (
          <Aviso tono="peligro" titulo="No se pudo marcar">
            {error}
          </Aviso>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          <Boton
            completo
            icono={ICONO[elegido]}
            cargando={enviando}
            onClick={() => void marcar(elegido)}
            className="min-h-14 text-[17px] font-bold"
          >
            {enviando
              ? "Marcando en terreno…"
              : error
                ? "Reintentar marcación"
                : `Sí, marcar ${etiqueta}`}
          </Boton>
          <Boton
            completo
            variante="secundario"
            disabled={enviando}
            onClick={() => {
              setElegido(null);
              setError(null);
            }}
            className="min-h-14"
          >
            Cancelar
          </Boton>
        </div>
      </Tarjeta>
    );
  }

  // Vista inicial: Botón grande táctil + Acceso directo a cámara
  return (
    <div className="flex flex-col gap-3">
      {/* Input oculto para activar la cámara del teléfono directamente */}
      <input aria-label="Tomar foto de asistencia"
        ref={inputCamaraRef}
        type="file"
        accept="image/*"
        capture="user"
        className="hidden"
        onChange={async (e) => {
          await procesarArchivoCamara(e);
          setElegido(proximaOpcion);
        }}
      />

      {noRegistradas}

      {/* Banner de estado de red / cola offline */}
      {(!estaOnline || pendientes > 0) && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 border border-[var(--pt-warn)] bg-[var(--pt-surface)] p-3 text-[13px]"
        >
          <div className="flex items-center gap-2 text-[var(--pt-text)]">
            <WifiOff
              size={16}
              className="shrink-0 text-[var(--pt-warn)]"
              aria-hidden
            />
            <span>
              {!estaOnline
                ? "Sin señal de internet en obra. Marcando en modo offline."
                : `${pendientes} ${pendientes === 1 ? "marca pendiente" : "marcas pendientes"} por sincronizar.`}
            </span>
          </div>
          {estaOnline && pendientes > 0 && (
            <button
              type="button"
              onClick={() => void sincronizarAhora()}
              disabled={sincronizando}
              className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--pt-accent)] hover:underline"
            >
              <RefreshCw
                size={13}
                className={sincronizando ? "animate-spin" : ""}
                aria-hidden
              />
              {sincronizando ? "Enviando…" : "Sincronizar"}
            </button>
          )}
        </div>
      )}

      {/* Reloj y Estado */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-[13px] text-[var(--pt-text-soft)]">
          {estaOnline ? (
            <>
              <span className="inline-block h-2 w-2 rounded-full bg-[var(--pt-ok)] animate-pulse" />
              <span>Hora oficial Chile</span>
            </>
          ) : (
            <>
              <span className="inline-block h-2 w-2 rounded-full bg-[var(--pt-warn)]" />
              <span>Modo offline (sin señal)</span>
            </>
          )}
        </div>
        {relojVivo && (
          <span className="font-mono text-[16px] font-bold tracking-tight text-[var(--pt-text)]">
            {relojVivo}
          </span>
        )}
      </div>

      {/* Botón Principal Destacado */}
      <Boton
        completo
        variante="primario"
        icono={ICONO[proximaOpcion]}
        onClick={() => {
          setError(null);
          setElegido(proximaOpcion);
        }}
        className="min-h-16 text-[18px] font-bold shadow-sm"
      >
        Marcar {ETIQUETA_MARCA[proximaOpcion].toLowerCase()}
      </Boton>

      {/* Botón de Cámara Rápida para marcar con foto */}
      <button
        type="button"
        onClick={() => inputCamaraRef.current?.click()}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded border border-[var(--pt-border)] bg-[var(--pt-surface)] px-4 py-2 text-[14px] font-medium text-[var(--pt-text)] transition-colors hover:bg-[var(--pt-elevated)]"
      >
        <Camera size={18} className="text-[var(--pt-accent)]" />
        <span>Abrir cámara / Marcar con foto</span>
      </button>

      {/* Otras opciones si existen (ej. salir a colación vs salida de jornada) */}
      {opciones.length > 1 && (
        <div className="mt-1 flex flex-col gap-2">
          <span className="text-[12px] font-medium text-[var(--pt-text-muted)]">
            Otras marcas posibles:
          </span>
          {opciones.slice(1).map((tipo) => (
            <Boton
              key={tipo}
              completo
              variante="secundario"
              icono={ICONO[tipo]}
              onClick={() => {
                setError(null);
                setElegido(tipo);
              }}
              className="min-h-12 text-[15px]"
            >
              Marcar {ETIQUETA_MARCA[tipo].toLowerCase()}
            </Boton>
          ))}
        </div>
      )}
    </div>
  );
}

/** Aviso que se muestra tras marcar: la hora y el código para guardar o mostrar. */
export function MarcaRegistrada({ marca }: { marca: MarcaVista }) {
  if (marca.offline) {
    return (
      <Aviso
        tono="alerta"
        titulo={`Guardado en celular: ${ETIQUETA_MARCA[marca.tipo as TipoMarca]?.toLowerCase() ?? "marca"} a las ${hora(marca.timestamp)}`}
      >
        Tu marcaje se guardó en tu dispositivo sin señal de internet (código
        local{" "}
        <span className="font-mono font-semibold text-[var(--pt-text)]">
          {codigoLegible(marca.codigo)}
        </span>
        ). Se sincronizará automáticamente con Recursos Humanos al volver la
        señal.
      </Aviso>
    );
  }

  return (
    <Aviso
      tono="ok"
      titulo={`Listo: ${ETIQUETA_MARCA[marca.tipo as TipoMarca]?.toLowerCase() ?? "marca"} a las ${hora(marca.timestamp)}`}
    >
      Tu código de verificación es{" "}
      <span className="font-mono font-semibold text-[var(--pt-text)]">
        {codigoLegible(marca.codigo)}
      </span>
      {marca.obra ? <> · {marca.obra}</> : null}. Lo ves siempre en tu
      historial.
    </Aviso>
  );
}
