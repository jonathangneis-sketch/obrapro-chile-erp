"use client";

/**
 * Portal del Trabajador — Historial de asistencia.
 *
 * Una tarjeta por día y un comprobante por marca (fecha, hora, tipo, obra y
 * código de verificación). Antes esta pantalla hacía `new Date(Number(timestamp))`
 * sobre lo que mandara la API y se caía con «RangeError: Invalid time value»
 * apenas una marca traía otra forma de fecha. Ahora todo pasa por
 * `normalizarMarcas` + `claveDia`: una marca sin hora válida se omite y el
 * resto se ve.
 */
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock } from "lucide-react";
import { usePortalSession } from "@/hooks/usePortalSession";
import {
  Aviso,
  BotonActualizar,
  BotonEnlace,
  CargandoPagina,
  ErrorCarga,
  Esqueleto,
  Lista,
  PortalPagina,
  Vacio,
} from "@/components/portal/ui";
import { claveDia } from "@/lib/portal/fechas";
import { agruparPorDia, normalizarMarcas, tituloDia, type MarcaVista } from "@/components/portal/asistencia/marcas";
import { ComprobanteMarca } from "@/components/portal/asistencia/ComprobanteMarca";

const LIMITE = 200;

export default function HistorialPage() {
  const router = useRouter();
  const { user, cargando: cargandoSesion, authFetch, salir } = usePortalSession();

  const [marcas, setMarcas] = useState<MarcaVista[]>([]);
  const [hoy, setHoy] = useState<string>(() => claveDia(new Date()) ?? "");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!cargandoSesion && !user) router.replace("/portal/login");
  }, [cargandoSesion, user, router]);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const res = await authFetch(`/api/portal/asistencia?limite=${LIMITE}`);
      if (res.status === 401) {
        await salir();
        router.replace("/portal/login");
        return;
      }
      const cuerpo = (await res.json().catch(() => ({}))) as { error?: string; marcajes?: unknown; hoy?: unknown };
      if (!res.ok) throw new Error(cuerpo.error ?? "No se pudo cargar tu historial.");
      setMarcas(normalizarMarcas(cuerpo.marcajes));
      setHoy(typeof cuerpo.hoy === "string" && cuerpo.hoy ? cuerpo.hoy : (claveDia(new Date()) ?? ""));
    } catch (e) {
      setError(mensajeErrorUsuario(e, "No se pudo cargar tu historial."));
    } finally {
      setCargando(false);
    }
  }, [authFetch, router, salir]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial ligada a la sesión, igual que el resto del portal.
    if (user) void cargar();
  }, [user, cargar]);

  const dias = useMemo(() => agruparPorDia(marcas), [marcas]);

  if (cargandoSesion) return <CargandoPagina />;
  if (!user) return null;

  return (
    <PortalPagina
      titulo="Historial de asistencia"
      descripcion="Todas tus marcas, con su hora, la obra y un código de verificación."
      volver={{ href: "/portal/asistencia", etiqueta: "Asistencia" }}
      acciones={<BotonActualizar onClick={() => void cargar()} cargando={cargando} />}
    >
      <Aviso titulo="Tus marcas son tuyas">
        Tienes derecho a revisar tus marcas. Si alguna no coincide con lo que
        marcaste, avisa a tu jefatura o a Recursos Humanos y muéstrales el código.
      </Aviso>

      {cargando && marcas.length === 0 && !error ? (
        <Esqueleto filas={3} alto={140} />
      ) : error && marcas.length === 0 ? (
        <ErrorCarga mensaje={error} onReintentar={() => void cargar()} />
      ) : dias.length === 0 ? (
        <Vacio
          icono={Clock}
          titulo="Aún no tienes marcas"
          texto="Cuando marques tu entrada, colación o salida, van a aparecer aquí con su código."
          accion={<BotonEnlace href="/portal/asistencia">Ir a marcar</BotonEnlace>}
        />
      ) : (
        <div className="flex flex-col gap-5">
          {error && <ErrorCarga mensaje={error} onReintentar={() => void cargar()} />}
          {dias.map(({ dia, marcas: delDia }) => (
            <section key={dia} className="flex flex-col gap-2">
              <h2 className="flex items-baseline justify-between gap-3">
                <span className="font-display text-[17px] font-bold capitalize text-[var(--pt-text)]">{tituloDia(dia, hoy)}</span>
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--pt-text-muted)]">
                  {delDia.length} {delDia.length === 1 ? "marca" : "marcas"}
                </span>
              </h2>
              <Lista>
                {delDia.map((m) => (
                  <ComprobanteMarca key={m.id} marca={m} />
                ))}
              </Lista>
            </section>
          ))}
          {marcas.length >= LIMITE && (
            <p className="text-center text-[13px] text-[var(--pt-text-muted)]">
              Mostramos tus últimas {LIMITE} marcas. Para ver las anteriores, pídelas a Recursos Humanos.
            </p>
          )}
        </div>
      )}
    </PortalPagina>
  );
}
