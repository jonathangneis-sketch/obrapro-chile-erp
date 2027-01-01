"use client";

import { motion } from "framer-motion";
import type { MensajeChat } from "@/lib/domain/asistentes/expediente/tipos";
import { ComparacionVista, RespuestaVista } from "./RespuestaVista";

/** Un mensaje de la conversación: pregunta del usuario o respuesta del asistente. */
export function MensajeVista({ mensaje, proyectoId }: { mensaje: MensajeChat; proyectoId: string }) {
  if (mensaje.rol === "usuario") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.175 }}
        className="ml-auto max-w-[92%] break-words bg-[var(--ink)] px-4 py-4 text-cuerpo leading-relaxed text-[var(--bg-surface)] @md:max-w-[80%]"
      >
        <p className="mb-2 font-mono text-caption font-bold uppercase tracking-widest opacity-70">
          {mensaje.tipo === "comparar" ? "Comparar" : "Tú"}
        </p>
        {mensaje.texto}
      </motion.div>
    );
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.175 }}
      className="min-w-0 border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 @md:p-4"
    >
      <p className="mb-4 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">Asistente del expediente</p>
      {mensaje.tipo === "respuesta" ? (
        <RespuestaVista respuesta={mensaje.respuesta} proyectoId={proyectoId} desdeCache={mensaje.desdeCache} />
      ) : (
        <ComparacionVista comparacion={mensaje.comparacion} proyectoId={proyectoId} desdeCache={mensaje.desdeCache} />
      )}
    </motion.div>
  );
}
