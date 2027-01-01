"use client";

/**
 * Aviso de conexión del panel (30-dic-2026).
 *
 * Reemplaza la franja de color de advertencia que cruzaba la pantalla y
 * empujaba el contenido hacia abajo cada vez que se cortaba la señal. En obra
 * la señal va y viene todo el día: estar sin conexión es normal, no una
 * alarma, y con la calma visual (`DESIGN.md`) lo normal no se pinta.
 *
 * Es una píldora de vidrio que flota bajo la barra superior, sin mover nada:
 *   · Sin señal: «Sin conexión · se guarda en este equipo», y cuántos cambios
 *     esperan salir.
 *   · Con señal y cambios saliendo: «Enviando N cambios…» (solo si tarda más
 *     de un segundo y medio, para no parpadear en cada guardado).
 *   · Al terminar de enviar lo de la cola: «Cambios enviados» por 3 segundos.
 *   · Si el servidor rechaza algo que ya se había guardado en el equipo, queda
 *     a la vista hasta que la persona lo cierre: es lo único que no se pierde
 *     en silencio.
 *
 * Con señal, además, programa que el service worker guarde de antemano las
 * pantallas de uso diario (`lib/pwa/precalentar.ts`), para que abran aunque la
 * señal se corte antes de visitarlas.
 *
 * Los cambios en cola vienen de la cola propia (`offlineQueueService`, la
 * maneja `DashboardShell`) y de las escrituras de Firestore seguidas con
 * `guardarSinColgarse` (`lib/offline/cambiosPendientes.ts`).
 */

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CloudUpload, Check, WifiOff, AlertCircle, X } from "lucide-react";
import { B2BButton } from "@/components/b2b";
import {
  descartarRechazo,
  leerCambios,
  leerCambiosServidor,
  suscribirCambios,
} from "@/lib/offline/cambiosPendientes";
import { programarPrecalentado } from "@/lib/pwa/precalentar";

/** Un guardado normal con señal no debe hacer aparecer nada. */
const DEMORA_ENVIANDO_MS = 1500;

export interface AvisoConexionProps {
  enLinea: boolean;
  /** Registros en la cola propia (parte diario, avance, materiales, NC). */
  enCola: number;
  /** Registros recién sincronizados de esa cola, o null. */
  sincronizados: number | null;
}

function plural(n: number, uno: string, varios: string) {
  return n === 1 ? `1 ${uno}` : `${n.toLocaleString("es-CL")} ${varios}`;
}

export function AvisoConexion({ enLinea, enCola, sincronizados }: AvisoConexionProps) {
  const cambios = useSyncExternalStore(suscribirCambios, leerCambios, leerCambiosServidor);
  const porEnviar = cambios.porEnviar + enCola;

  useEffect(() => {
    if (enLinea) return programarPrecalentado();
  }, [enLinea]);

  const [mostrarEnviando, setMostrarEnviando] = useState(false);
  useEffect(() => {
    if (!enLinea || porEnviar === 0) {
      const t = setTimeout(() => setMostrarEnviando(false), 0);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setMostrarEnviando(true), DEMORA_ENVIANDO_MS);
    return () => clearTimeout(t);
  }, [enLinea, porEnviar]);

  let contenido: { clave: string; icono: ReactNode; texto: string } | null = null;
  if (!enLinea) {
    contenido = {
      clave: "sin-senal",
      icono: <WifiOff size={14} aria-hidden />,
      texto:
        porEnviar > 0
          ? `Sin conexión · ${plural(porEnviar, "cambio guardado", "cambios guardados")} en este equipo`
          : "Sin conexión · lo que guardes queda en este equipo",
    };
  } else if (mostrarEnviando && porEnviar > 0) {
    contenido = {
      clave: "enviando",
      icono: <CloudUpload size={14} aria-hidden />,
      texto: `Enviando ${plural(porEnviar, "cambio", "cambios")}…`,
    };
  } else if (sincronizados !== null && sincronizados > 0) {
    contenido = {
      clave: "enviados",
      icono: <Check size={14} aria-hidden />,
      texto: `Conexión de vuelta · ${plural(sincronizados, "cambio enviado", "cambios enviados")}`,
    };
  }

  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-50 flex flex-col items-center gap-2 px-4"
      style={{ top: "calc(var(--shell-header-h, 56px) + 8px)" }}
    >
      <div role="status" aria-live="polite" className="flex w-full flex-col items-center">
        <AnimatePresence initial={false}>
          {contenido && (
            <motion.div
              key={contenido.clave}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.175 }}
              className="vidrio vidrio-filo flex min-h-8 max-w-full items-center gap-2 border px-4 py-2 text-caption font-medium"
              style={{
                color: "var(--text-primary)",
                borderColor: "var(--border-default)",
                borderRadius: "var(--radius-full)",
              }}
            >
              <span className="shrink-0" style={{ color: "var(--text-secondary)" }}>
                {contenido.icono}
              </span>
              <span className="min-w-0 truncate">{contenido.texto}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div role="alert" className="flex w-full flex-col items-center gap-2">
        <AnimatePresence initial={false}>
          {cambios.rechazados.map((r) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.175 }}
              className="pointer-events-auto flex w-full max-w-md items-center gap-2 border py-1 pl-3 pr-1 text-caption"
              style={{
                borderRadius: "var(--radius-lg)",
                background: "var(--bg-surface)",
                color: "var(--text-primary)",
                borderColor: "var(--border-default)",
              }}
            >
              <AlertCircle size={14} aria-hidden className="shrink-0" style={{ color: "var(--status-error)" }} />
              <span className="min-w-0 flex-1 break-words">
                <strong className="font-semibold">{r.etiqueta} no se envió.</strong> {r.mensaje}
              </span>
              <B2BButton
                type="button"
                variant="ghost"
                tamano="icono"
                icon={X}
                onClick={() => descartarRechazo(r.id)}
                aria-label="Cerrar aviso"
                className="shrink-0"
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
