"use client";

/**
 * Muestra en el parte la charla ya registrada en Prevención ese día y la copia a
 * los campos del parte con un toque, para no escribirla otra vez.
 *
 * No toca el cierre ni el hash: solo llena los mismos campos de texto que se
 * llenan a mano, y viajan al servidor cuando la persona guarda el borrador.
 */
import { useEffect, useState } from "react";
import { B2BButton, B2BPanel } from "@/components/b2b";
import { textoCharlasParaParte, type CharlaSeguridad } from "@/lib/domain/obra/prevencion";
import { prevencionService } from "@/lib/services/prevencionService";
import { useParteDiarioStore } from "../store";

export function CharlaDelDia({
  proyectoId,
  fecha,
  cerrado,
}: {
  proyectoId: string;
  fecha: string;
  cerrado: boolean;
}) {
  const { operativo, actualizarOperativo } = useParteDiarioStore();
  const [charlas, setCharlas] = useState<CharlaSeguridad[]>([]);

  useEffect(
    // Si falla la lectura no se muestra nada: el campo de texto sigue disponible.
    () => prevencionService.suscribirCharlas(proyectoId, setCharlas, () => setCharlas([]), fecha),
    [proyectoId, fecha],
  );

  if (charlas.length === 0) return null;
  const texto = textoCharlasParaParte(charlas);
  const copiada =
    operativo.charlaSeguridad === texto.charla && operativo.asistentesCharla === texto.asistentes;

  return (
    <B2BPanel relleno="normal" className="space-y-2">
      <p className="text-caption font-bold text-[var(--text-primary)]">Charla registrada en Prevención</p>
      <p className="break-words text-cuerpo text-[var(--text-primary)]">{texto.charla}</p>
      <p className="break-words text-caption text-[var(--text-secondary)]">Asistentes: {texto.asistentes}</p>
      {!cerrado &&
        (copiada ? (
          <p role="status" className="text-caption text-[var(--text-secondary)]">
            Ya está en el parte. Guarda el borrador para conservarla.
          </p>
        ) : (
          <B2BButton
            type="button"
            variant="outline"
            onClick={() => {
              actualizarOperativo("charlaSeguridad", texto.charla);
              actualizarOperativo("asistentesCharla", texto.asistentes);
            }}
          >
            {operativo.charlaSeguridad.trim() ? "Reemplazar lo escrito" : "Usar en el parte"}
          </B2BButton>
        ))}
    </B2BPanel>
  );
}
