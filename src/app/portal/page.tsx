"use client";

/**
 * Portal del Trabajador — Inicio.
 *
 * Responde tres preguntas: ¿qué me falta firmar?, ¿cómo va mi jornada de hoy? y
 * ¿cuánto me pagaron la última vez? Lleva a la página que ejecuta cada tarea; no
 * reimplementa ninguna. Los datos salen de las mismas APIs que usa cada página
 * de destino, así no hay dos fuentes de verdad que se desincronicen.
 *
 * Cada bloque se degrada solo: si una API falla, ese bloque lo dice y el resto de
 * la pantalla sigue funcionando. Solo si TODO falla (por ejemplo, sin señal) se
 * muestra el error completo con «Reintentar».
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Aviso,
  Boton,
  BotonActualizar,
  BotonEnlace,
  CargandoPagina,
  ErrorCarga,
  Esqueleto,
  PortalPagina,
  Seccion,
  Tarjeta,
  pesos,
} from "@/components/portal/ui";
import { AccesosInicio } from "@/components/portal/inicio/AccesosInicio";
import { JornadaHoy, TarjetaCifra } from "@/components/portal/inicio/ResumenInicio";
import { usePortalSession } from "@/hooks/usePortalSession";
import { fechaLarga, periodoLargo } from "@/lib/portal/fechas";
import {
  contarPendientes,
  contarPorFirmar,
  estadoJornada,
  marcasDeHoy,
  pluralizar,
  type DocumentoFirmable,
  type MarcaDTO,
} from "@/lib/portal/inicio";
import { obtenerMarcasOffline, obtenerMarcasRechazadas } from "@/lib/portal/colaOffline";

/* ───────────────────────── Tipos de las APIs ───────────────────────── */

interface LiquidacionDTO {
  id: string;
  periodo: string;
  alcanceLiquido: number;
  firmadaEn?: unknown;
  tienePdf?: boolean;
}
interface SolicitudDTO {
  id: string;
  estado?: string;
}
interface PerfilDTO {
  trabajador?: { nombres?: string };
  empresa?: { nombre?: string };
}

interface Datos {
  nombre: string;
  empresa: string | null;
  liquidaciones: LiquidacionDTO[];
  contratos: DocumentoFirmable[];
  finiquitos: DocumentoFirmable[];
  solicitudes: SolicitudDTO[];
  diasVacaciones: number | null;
  marcajes: MarcaDTO[];
  /** Qué bloques no se pudieron cargar. */
  fallos: { liquidaciones: boolean; documentos: boolean; solicitudes: boolean; asistencia: boolean };
}

interface Respuesta<T> {
  ok: boolean;
  status: number;
  data: T | null;
}

type AuthFetch = (input: string, init?: RequestInit) => Promise<Response>;

async function pedir<T>(authFetch: AuthFetch, url: string): Promise<Respuesta<T>> {
  try {
    const r = await authFetch(url);
    const data = r.ok ? ((await r.json().catch(() => null)) as T | null) : null;
    return { ok: r.ok && data !== null, status: r.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

/* ───────────────────────── Página ───────────────────────── */

export default function PortalInicio() {
  const router = useRouter();
  const { user, cargando: cargandoSesion, authFetch, salir } = usePortalSession();

  const [datos, setDatos] = useState<Datos | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!cargandoSesion && !user) router.replace("/portal/login");
  }, [cargandoSesion, user, router]);

  // Marcas sin señal que siguen en el teléfono: se envían y se revisan en Asistencia.
  const [marcasSinRegistrar, setMarcasSinRegistrar] = useState(0);
  useEffect(() => {
    if (!user) return;
    let cancelado = false;
    Promise.all([obtenerMarcasOffline(user.uid), obtenerMarcasRechazadas(user.uid)])
      .then(([pendientes, rechazadas]) => {
        if (!cancelado) setMarcasSinRegistrar(pendientes.length + rechazadas.length);
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, [user]);

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError(null);
    const [perfil, liq, contratos, finiquitos, solicitudes, asistencia] = await Promise.all([
      pedir<PerfilDTO>(authFetch, "/api/portal/perfil"),
      pedir<{ liquidaciones?: LiquidacionDTO[] }>(authFetch, "/api/portal/liquidaciones"),
      pedir<{ contratos?: DocumentoFirmable[] }>(authFetch, "/api/portal/contratos"),
      pedir<{ finiquitos?: DocumentoFirmable[] }>(authFetch, "/api/portal/finiquitos"),
      pedir<{ solicitudes?: SolicitudDTO[]; diasDisponibles?: number | null }>(authFetch, "/api/portal/solicitudes"),
      pedir<{ marcajes?: MarcaDTO[] }>(authFetch, "/api/portal/asistencia"),
    ]);
    const todas = [perfil, liq, contratos, finiquitos, solicitudes, asistencia];

    if (todas.some((r) => r.status === 401)) {
      await salir();
      router.replace("/portal/login");
      return;
    }

    if (todas.every((r) => !r.ok)) {
      setError("Revisa tu señal e inténtalo de nuevo. Si sigue igual, avisa a Recursos Humanos.");
      setCargando(false);
      return;
    }

    const primerNombre = perfil.data?.trabajador?.nombres?.trim().split(/\s+/)[0] ?? "";
    setDatos({
      nombre: primerNombre,
      empresa: perfil.data?.empresa?.nombre?.trim() || null,
      liquidaciones: liq.data?.liquidaciones ?? [],
      contratos: contratos.data?.contratos ?? [],
      finiquitos: finiquitos.data?.finiquitos ?? [],
      solicitudes: solicitudes.data?.solicitudes ?? [],
      diasVacaciones: typeof solicitudes.data?.diasDisponibles === "number" ? solicitudes.data.diasDisponibles : null,
      marcajes: asistencia.data?.marcajes ?? [],
      fallos: {
        liquidaciones: !liq.ok,
        documentos: !contratos.ok || !finiquitos.ok,
        solicitudes: !solicitudes.ok,
        asistencia: !asistencia.ok,
      },
    });
    setCargando(false);
  }, [authFetch, router, salir]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial ligada a la sesión, igual que el resto del portal.
    if (user) void cargarDatos();
  }, [user, cargarDatos]);

  /* ── Derivados ── */

  const ultima = useMemo(
    () => [...(datos?.liquidaciones ?? [])].sort((a, b) => (b.periodo ?? "").localeCompare(a.periodo ?? ""))[0] ?? null,
    [datos],
  );
  const porFirmar = useMemo(
    () =>
      contarPorFirmar({
        liquidaciones: datos?.liquidaciones ?? [],
        contratos: datos?.contratos ?? [],
        finiquitos: datos?.finiquitos ?? [],
      }),
    [datos],
  );
  const pendientes = useMemo(() => contarPendientes(datos?.solicitudes ?? []), [datos]);
  const marcas = useMemo(() => marcasDeHoy(datos?.marcajes ?? []), [datos]);

  if (cargandoSesion) return <CargandoPagina />;
  if (!user) return null;

  const nombre = datos?.nombre ?? "";
  const descripcion = [datos?.empresa, fechaLarga(Date.now())].filter(Boolean).join(" · ");
  const hayFallos = datos ? Object.values(datos.fallos).some(Boolean) : false;

  return (
    <PortalPagina
      titulo={nombre ? `Hola, ${nombre}` : "Hola"}
      descripcion={descripcion}
      acciones={<BotonActualizar onClick={() => void cargarDatos()} cargando={cargando} />}
      ancho="amplio"
    >
      {error && !datos && <ErrorCarga mensaje={error} onReintentar={() => void cargarDatos()} />}

      {cargando && !datos && !error && (
        <>
          <Esqueleto filas={1} alto={96} />
          <Esqueleto filas={3} alto={112} />
          <Esqueleto filas={1} alto={200} />
        </>
      )}

      {marcasSinRegistrar > 0 && (
        <Aviso
          tono="alerta"
          titulo={`Tienes ${pluralizar(marcasSinRegistrar, "marca", "marcas")} sin registrar`}
          accion={<BotonEnlace href="/portal/asistencia" variante="secundario">Revisar</BotonEnlace>}
        >
          Están guardadas en este teléfono. Entra a Asistencia para revisarlas.
        </Aviso>
      )}

      {datos && (
        <>
          {hayFallos && (
            <Aviso
              tono="alerta"
              titulo="Parte de tu información no cargó"
              accion={
                <Boton variante="secundario" onClick={() => void cargarDatos()} cargando={cargando}>
                  Reintentar
                </Boton>
              }
            >
              Lo que ves abajo puede estar incompleto. Vuelve a intentar en un momento.
            </Aviso>
          )}

          {porFirmar.total > 0 && (
            <Tarjeta destacada>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-display text-[19px] font-bold leading-snug text-[var(--pt-text)]">
                    Tienes {pluralizar(porFirmar.total, "documento", "documentos")} esperando tu firma
                  </p>
                  <p className="mt-1 text-[14px] leading-relaxed text-[var(--pt-text-soft)]">
                    Revísalos con calma antes de firmar. Si algo no te cuadra, habla primero con Recursos Humanos.
                  </p>
                </div>
                <BotonEnlace
                  href={porFirmar.documentos > 0 || porFirmar.liquidaciones === 0 ? "/portal/documentos" : "/portal/remuneraciones"}
                  className="w-full sm:w-auto"
                >
                  Ver y firmar
                </BotonEnlace>
              </div>
            </Tarjeta>
          )}

          <Seccion titulo="Tu resumen">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <JornadaHoy marcas={marcas} estado={estadoJornada(marcas)} disponible={!datos.fallos.asistencia} />
              <TarjetaCifra
                href="/portal/remuneraciones"
                etiqueta="Última liquidación"
                valor={ultima ? pesos(ultima.alcanceLiquido) : "—"}
                detalle={
                  datos.fallos.liquidaciones
                    ? "No pudimos cargarla"
                    : ultima
                      ? `${periodoLargo(ultima.periodo, "Periodo no registrado")}${ultima.firmadaEn ? "" : " · por firmar"}`
                      : "Aún no tienes liquidaciones"
                }
              />
              <TarjetaCifra
                href="/portal/solicitudes"
                etiqueta="Vacaciones"
                valor={datos.diasVacaciones !== null ? String(datos.diasVacaciones) : "—"}
                unidad={datos.diasVacaciones !== null ? (datos.diasVacaciones === 1 ? "día" : "días") : undefined}
                detalle={
                  datos.fallos.solicitudes
                    ? "No pudimos cargarlas"
                    : datos.diasVacaciones === null
                      ? "Saldo no registrado. Pídelo a Recursos Humanos."
                      : pendientes > 0
                        ? `${pluralizar(pendientes, "solicitud", "solicitudes")} en revisión`
                        : "Disponibles para pedir"
                }
              />
            </div>
          </Seccion>

          <Seccion titulo="Todo el portal">
            <AccesosInicio
              globos={{
                documentos: porFirmar.documentos,
                liquidaciones: porFirmar.liquidaciones,
                solicitudes: pendientes,
              }}
            />
          </Seccion>
        </>
      )}
    </PortalPagina>
  );
}
