"use client";

/**
 * Marcas hechas sin señal que el sistema NO registró. El trabajador las ve con
 * su motivo y decide: avisar a Recursos Humanos o descartarlas.
 */
import React, { useEffect, useState } from "react";
import { Aviso, Boton } from "@/components/portal/ui";
import { fechaCorta, hora } from "@/lib/portal/fechas";
import type { MarcaOffline } from "@/lib/portal/colaOffline";
import { ETIQUETA_MARCA } from "./marcas";

export function MarcasNoRegistradas({
  marcas,
  authFetch,
  onDescartar,
}: {
  marcas: MarcaOffline[];
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
  onDescartar: (id: string) => void;
}) {
  const [correoRrhh, setCorreoRrhh] = useState("");
  const [porDescartar, setPorDescartar] = useState<string | null>(null);
  const hay = marcas.length > 0;

  useEffect(() => {
    if (!hay) return;
    let cancelado = false;
    // Sin correo informado el enlace queda sin destinatario: no es un error.
    authFetch("/api/portal/empresa")
      .then((r) => (r.ok ? r.json() : null))
      .then((c: { empresa?: { emailRrhh?: unknown } } | null) => {
        if (!cancelado && typeof c?.empresa?.emailRrhh === "string") {
          setCorreoRrhh(c.empresa.emailRrhh);
        }
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, [hay, authFetch]);

  if (!hay) return null;

  return (
    <div className="flex flex-col gap-3">
      {marcas.map((m) => {
        const nombre = ETIQUETA_MARCA[m.tipo];
        const cuando = `${fechaCorta(m.timestampOfflineMs)} a las ${hora(m.timestampOfflineMs)}`;
        const motivo = m.rechazo?.motivo ?? "";
        const correo = `mailto:${correoRrhh}?subject=${encodeURIComponent(
          "Marca de asistencia no registrada",
        )}&body=${encodeURIComponent(
          `Mi marca de ${nombre.toLowerCase()} del ${cuando} no quedó registrada. Motivo: ${motivo}`,
        )}`;
        return (
          <Aviso
            key={m.id}
            tono="peligro"
            titulo={`No registrada: ${nombre.toLowerCase()}, ${cuando}`}
          >
            <span className="block">{motivo}</span>
            <span className="mt-1 block">
              Revisa tu historial. Si no aparece, avisa a Recursos Humanos.
            </span>
            <span className="mt-3 flex flex-col gap-2 sm:flex-row">
              <a
                href={correo}
                className="inline-flex min-h-11 items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface)] px-4 text-[14px] font-semibold text-[var(--pt-text)]"
              >
                Avisar a RR.HH.
              </a>
              <Boton
                variante="secundario"
                onClick={() =>
                  porDescartar === m.id
                    ? onDescartar(m.id)
                    : setPorDescartar(m.id)
                }
              >
                {porDescartar === m.id ? "Sí, descartar" : "Descartar"}
              </Boton>
            </span>
          </Aviso>
        );
      })}
    </div>
  );
}
