"use client";

/**
 * Licencias médicas y permisos del trabajador, leídos de `/api/portal/ausencias`
 * (la colección `rrhh_ausencias` que administra RRHH). Usa las mismas
 * etiquetas que el panel: vienen del servidor.
 */
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useCallback, useEffect, useState } from "react";
import { FileText } from "lucide-react";
import { Esqueleto, ErrorCarga, Estado, FilaDato, Seccion, Vacio } from "@/components/portal/ui";
import { claveDia, fechaCorta } from "@/lib/portal/fechas";
import {
  ETIQUETA_MOMENTO,
  momentoDeAusencia,
  normalizarAusencias,
  textoDias,
  textoEfecto,
  type AusenciaVista,
} from "./solicitudes";

export function LicenciasPermisos({
  authFetch,
  alExpirarSesion,
  recarga,
}: {
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
  alExpirarSesion: () => void;
  /** Cambia cuando la página recarga: vuelve a pedir los datos. */
  recarga: number;
}) {
  const [ausencias, setAusencias] = useState<AusenciaVista[]>([]);
  const [hoy, setHoy] = useState<string>(() => claveDia(new Date()) ?? "");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const res = await authFetch("/api/portal/ausencias");
      if (res.status === 401) {
        alExpirarSesion();
        return;
      }
      const cuerpo = (await res.json().catch(() => ({}))) as { error?: string; ausencias?: unknown; hoy?: unknown };
      if (!res.ok) throw new Error(cuerpo.error ?? "No pudimos cargar tus licencias y permisos.");
      setAusencias(normalizarAusencias(cuerpo.ausencias));
      if (typeof cuerpo.hoy === "string" && cuerpo.hoy) setHoy(cuerpo.hoy);
    } catch (e) {
      setError(mensajeErrorUsuario(e, "No pudimos cargar tus licencias y permisos."));
    } finally {
      setCargando(false);
    }
  }, [authFetch, alExpirarSesion]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga ligada a la sesión y a la recarga de la página.
    void cargar();
  }, [cargar, recarga]);

  return (
    <Seccion titulo="Licencias y permisos">
      {cargando && ausencias.length === 0 && !error ? (
        <Esqueleto filas={2} alto={96} />
      ) : error ? (
        <ErrorCarga mensaje={error} onReintentar={() => void cargar()} />
      ) : ausencias.length === 0 ? (
        <Vacio
          icono={FileText}
          titulo="No tienes licencias ni permisos registrados"
          texto="Si entregaste una licencia médica o un permiso y no aparece, pídele a Recursos Humanos que lo registre."
        />
      ) : (
        <div className="flex flex-col gap-3">
          {ausencias.map((a) => {
            const momento = momentoDeAusencia(a, hoy);
            const efecto = textoEfecto(a.efecto);
            return (
              <article key={a.id} className="border border-[var(--pt-border)] bg-[var(--pt-surface)]">
                <div className="flex items-start justify-between gap-3 px-4 pt-4">
                  <div className="min-w-0">
                    <p className="text-[16px] font-semibold leading-snug text-[var(--pt-text)]">{a.etiqueta}</p>
                    {a.categoria === "licencia" && a.tipoLicenciaEtiqueta && (
                      <p className="mt-0.5 text-[13px] text-[var(--pt-text-muted)]">{a.tipoLicenciaEtiqueta}</p>
                    )}
                  </div>
                  <Estado tono="neutro" sinIcono>
                    {ETIQUETA_MOMENTO[momento]}
                  </Estado>
                </div>
                <dl className="mt-3 divide-y divide-[var(--pt-border-subtle)] border-t border-[var(--pt-border-subtle)]">
                    <FilaDato etiqueta="Desde" valor={a.fechaInicio ? fechaCorta(a.fechaInicio) : null} />
                    <FilaDato etiqueta="Hasta" valor={a.fechaFin ? fechaCorta(a.fechaFin) : null} />
                    <FilaDato etiqueta="Duración" valor={textoDias(a.dias, a.computo)} />
                    {a.categoria === "licencia" && <FilaDato etiqueta="Folio de la licencia" valor={a.folioLicencia} mono vacio="Sin folio registrado" />}
                    {a.categoria === "permiso" && a.baseLegal && <FilaDato etiqueta="Base" valor={a.baseLegal} />}
                </dl>
                {efecto && <p className="border-t border-[var(--pt-border-subtle)] px-4 py-3 text-[13px] leading-relaxed text-[var(--pt-text-muted)]">{efecto}</p>}
              </article>
            );
          })}
        </div>
      )}
    </Seccion>
  );
}
