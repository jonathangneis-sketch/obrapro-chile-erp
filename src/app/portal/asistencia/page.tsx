"use client";

/**
 * Portal del Trabajador — Asistencia.
 *
 * Muestra lo que llevas marcado hoy, te deja marcar lo que sigue (con
 * confirmación) y explica qué hacer si no puedes. El marcaje real y auditado
 * lo hace `/api/portal/asistencia` (geocerca de la obra + cadena de hashes);
 * acá no se reimplementa nada de eso. Las marcas pasan por `normalizarMarcas`,
 * así que una fecha rara ya no deja «Invalid Date» en pantalla.
 */
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { History } from "lucide-react";
import { usePortalSession } from "@/hooks/usePortalSession";
import {
  Aviso,
  BotonActualizar,
  BotonEnlace,
  CargandoPagina,
  ErrorCarga,
  Esqueleto,
  PortalPagina,
  Seccion,
} from "@/components/portal/ui";
import { claveDia } from "@/lib/portal/fechas";
import {
  estadoDeHoy,
  normalizarMarcas,
  type MarcaVista,
} from "@/components/portal/asistencia/marcas";
import { EstadoHoyTarjeta } from "@/components/portal/asistencia/EstadoHoyTarjeta";
import {
  MarcarAsistencia,
  MarcaRegistrada,
} from "@/components/portal/asistencia/MarcarAsistencia";
import { AyudaSinMarcar } from "@/components/portal/asistencia/AyudaSinMarcar";

export default function AsistenciaPortal() {
  const router = useRouter();
  const {
    user,
    cargando: cargandoSesion,
    authFetch,
    salir,
  } = usePortalSession();

  const [marcas, setMarcas] = useState<MarcaVista[]>([]);
  const [hoy, setHoy] = useState<string>(() => claveDia(new Date()) ?? "");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ultimaRegistrada, setUltimaRegistrada] = useState<MarcaVista | null>(
    null,
  );

  /** Por qué ya no puede marcar (contrato terminado), si aplica. */
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    if (!cargandoSesion && !user) router.replace("/portal/login");
  }, [cargandoSesion, user, router]);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const res = await authFetch("/api/portal/asistencia?limite=60");
      if (res.status === 401) {
        await salir();
        router.replace("/portal/login");
        return;
      }
      const cuerpo = (await res.json().catch(() => ({}))) as {
        error?: string;
        marcajes?: unknown;
        hoy?: unknown;
        aviso?: unknown;
      };
      if (!res.ok)
        throw new Error(cuerpo.error ?? "No se pudo cargar tu asistencia.");
      setMarcas(normalizarMarcas(cuerpo.marcajes));
      setAviso(typeof cuerpo.aviso === "string" ? cuerpo.aviso : null);
      setHoy(
        typeof cuerpo.hoy === "string" && cuerpo.hoy
          ? cuerpo.hoy
          : (claveDia(new Date()) ?? ""),
      );
    } catch (e) {
      setError(
        mensajeErrorUsuario(e, "No se pudo cargar tu asistencia."),
      );
    } finally {
      setCargando(false);
    }
  }, [authFetch, router, salir]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial ligada a la sesión, igual que el resto del portal.
    if (user) void cargar();
  }, [user, cargar]);

  const estado = useMemo(() => estadoDeHoy(marcas, hoy), [marcas, hoy]);

  if (cargandoSesion) return <CargandoPagina />;
  if (!user) return null;

  return (
    <PortalPagina
      titulo="Asistencia"
      descripcion="Marca tu entrada, tu colación y tu salida. Aquí ves lo que llevas hoy."
      acciones={
        <BotonActualizar onClick={() => void cargar()} cargando={cargando} />
      }
    >
      {cargando && marcas.length === 0 && !error ? (
        <Esqueleto filas={3} alto={80} />
      ) : error && marcas.length === 0 ? (
        <ErrorCarga mensaje={error} onReintentar={() => void cargar()} />
      ) : (
        <>
          {error && (
            <ErrorCarga mensaje={error} onReintentar={() => void cargar()} />
          )}
          {ultimaRegistrada && <MarcaRegistrada marca={ultimaRegistrada} />}

          {aviso && (
            <Aviso tono="alerta" titulo="Ya no puedes marcar">
              {aviso}
            </Aviso>
          )}

          {/* Siempre montado: envía la cola sin señal y muestra lo rechazado. */}
          <MarcarAsistencia
            opciones={aviso ? [] : estado.opciones}
            authFetch={authFetch}
            trabajadorId={user?.uid}
            onMarcasSincronizadas={() => {
              // Ya no está pendiente: se quita el "se sincronizará".
              setUltimaRegistrada(null);
              void cargar();
            }}
            onMarcada={(marca) => {
              setUltimaRegistrada(marca);
              // Se agrega de inmediato para que la pantalla no parpadee mientras se recarga la lista.
              if (marca)
                setMarcas((previas) => [
                  ...previas.filter((m) => m.id !== marca.id),
                  marca,
                ]);
              if (
                typeof navigator !== "undefined" &&
                navigator.onLine &&
                !marca?.offline
              ) {
                void cargar();
              }
            }}
          />

          <Seccion titulo="Resumen de hoy">
            <EstadoHoyTarjeta estado={estado} />
          </Seccion>

          {!aviso && <AyudaSinMarcar />}

          <BotonEnlace
            href="/portal/historial"
            variante="secundario"
            icono={History}
            completo
          >
            Ver mi historial de marcas
          </BotonEnlace>
        </>
      )}
    </PortalPagina>
  );
}
