"use client";

/**
 * Portal del Trabajador — Solicitudes y permisos.
 *
 * Tres bloques: tu saldo de vacaciones y cómo pedirlas, el historial de lo
 * que has pedido con su estado, y tus licencias y permisos registrados por
 * Recursos Humanos. Todo lo que llega de la API pasa por los normalizadores de
 * `components/portal/asistencia/solicitudes`: ninguna fecha se arma con
 * `new Date(valorDeLaApi)`.
 */
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Plus } from "lucide-react";
import { usePortalSession } from "@/hooks/usePortalSession";
import {
  Aviso,
  Boton,
  BotonActualizar,
  CargandoPagina,
  Cifra,
  ErrorCarga,
  Esqueleto,
  Estado,
  PortalPagina,
  Seccion,
  Tarjeta,
  Vacio,
} from "@/components/portal/ui";
import { fechaCorta } from "@/lib/portal/fechas";
import {
  estadoDeSolicitud,
  normalizarSaldo,
  normalizarSolicitudes,
  textoDias,
  type SaldoVista,
  type SolicitudVista,
} from "@/components/portal/asistencia/solicitudes";
import { FormularioVacaciones } from "@/components/portal/asistencia/FormularioVacaciones";
import { LicenciasPermisos } from "@/components/portal/asistencia/LicenciasPermisos";

export default function SolicitudesPage() {
  const router = useRouter();
  const { user, cargando: cargandoSesion, authFetch, salir } = usePortalSession();

  const [solicitudes, setSolicitudes] = useState<SolicitudVista[]>([]);
  const [saldo, setSaldo] = useState<SaldoVista | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formularioAbierto, setFormularioAbierto] = useState(false);
  const [enviada, setEnviada] = useState<number | null | undefined>(undefined);
  const [recarga, setRecarga] = useState(0);
  /** Por qué ya no puede pedir vacaciones (contrato terminado), si aplica. */
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    if (!cargandoSesion && !user) router.replace("/portal/login");
  }, [cargandoSesion, user, router]);

  const expirarSesion = useCallback(() => {
    void salir().then(() => router.replace("/portal/login"));
  }, [salir, router]);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const res = await authFetch("/api/portal/solicitudes");
      if (res.status === 401) {
        expirarSesion();
        return;
      }
      const cuerpo = (await res.json().catch(() => ({}))) as {
        error?: string;
        solicitudes?: unknown;
        diasDisponibles?: unknown;
        saldo?: unknown;
        aviso?: unknown;
      };
      if (!res.ok) throw new Error(cuerpo.error ?? "No se pudieron cargar tus solicitudes.");
      setSolicitudes(normalizarSolicitudes(cuerpo.solicitudes));
      // Sin fecha de ingreso en la ficha no hay saldo: se dice «No registrado», nunca 0.
      setSaldo(normalizarSaldo(cuerpo));
      setAviso(typeof cuerpo.aviso === "string" ? cuerpo.aviso : null);
    } catch (e) {
      setError(mensajeErrorUsuario(e, "No se pudieron cargar tus solicitudes."));
    } finally {
      setCargando(false);
    }
  }, [authFetch, expirarSesion]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial ligada a la sesión, igual que el resto del portal.
    if (user) void cargar();
  }, [user, cargar]);

  function actualizar() {
    void cargar();
    setRecarga((n) => n + 1);
  }

  if (cargandoSesion) return <CargandoPagina />;
  if (!user) return null;

  return (
    <PortalPagina
      titulo="Solicitudes y permisos"
      descripcion="Tus vacaciones, lo que has pedido y tus licencias y permisos."
      volver={{ href: "/portal/mas", etiqueta: "Más" }}
      acciones={<BotonActualizar onClick={actualizar} cargando={cargando} />}
    >
      <Seccion titulo="Tus vacaciones">
        {cargando && !saldo && solicitudes.length === 0 && !error ? (
          <Esqueleto filas={1} alto={120} />
        ) : error && solicitudes.length === 0 && !saldo ? (
          <ErrorCarga mensaje={error} onReintentar={() => void cargar()} />
        ) : (
          <div className="flex flex-col gap-3">
            <Tarjeta className="flex flex-col gap-4">
              {saldo ? (
                <Cifra
                  etiqueta="Días disponibles"
                  valor={saldo.disponibles}
                  unidad={saldo.disponibles === 1 ? "día hábil" : "días hábiles"}
                  detalle={
                    saldo.devengados !== null && saldo.usados !== null
                      ? `Has ganado ${saldo.devengados.toLocaleString("es-CL")} días y ya usaste ${saldo.usados.toLocaleString("es-CL")}.`
                      : undefined
                  }
                />
              ) : (
                <Cifra
                  etiqueta="Días disponibles"
                  valor="No registrado"
                  detalle="Tu empresa todavía no tiene registrada tu fecha de ingreso, por eso no podemos calcular tu saldo. Igual puedes pedir vacaciones: Recursos Humanos revisa los días al responder."
                />
              )}
              {!formularioAbierto && !aviso && (
                <Boton completo icono={Plus} onClick={() => { setEnviada(undefined); setFormularioAbierto(true); }}>
                  Pedir vacaciones
                </Boton>
              )}
            </Tarjeta>

            {aviso && <Aviso tono="alerta" titulo="Ya no puedes pedir vacaciones">{aviso}</Aviso>}

            {saldo?.advertencia && <Aviso tono="alerta" titulo="Tienes muchos días acumulados">{saldo.advertencia}</Aviso>}

            {enviada !== undefined && (
              <Aviso tono="ok" titulo="Solicitud enviada">
                {enviada !== null
                  ? `Si la aprueban, se descontarán ${enviada} ${enviada === 1 ? "día hábil" : "días hábiles"} de tu saldo.`
                  : "Tu jefatura la va a revisar."}{" "}
                La ves abajo, en «Lo que has pedido».
              </Aviso>
            )}

            {formularioAbierto && !aviso && (
              <FormularioVacaciones
                authFetch={authFetch}
                onCancelar={() => setFormularioAbierto(false)}
                onEnviada={(dias) => {
                  setFormularioAbierto(false);
                  setEnviada(dias);
                  void cargar();
                }}
              />
            )}
          </div>
        )}
      </Seccion>

      <Seccion titulo="Lo que has pedido">
        {cargando && solicitudes.length === 0 && !error ? (
          <Esqueleto filas={2} alto={88} />
        ) : error && solicitudes.length === 0 ? (
          <ErrorCarga mensaje={error} onReintentar={() => void cargar()} />
        ) : solicitudes.length === 0 ? (
          <Vacio
            icono={CalendarDays}
            titulo="Aún no has pedido nada"
            texto="Cuando pidas vacaciones, aparecen aquí con su estado: en revisión, aprobada o rechazada."
          />
        ) : (
          <div className="flex flex-col gap-3">
            {solicitudes.map((s) => {
              const estado = estadoDeSolicitud(s.estado);
              return (
                <article key={s.id} className="border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[16px] font-semibold leading-snug text-[var(--pt-text)]">{s.tipo}</p>
                      <p className="mt-0.5 text-[14px] text-[var(--pt-text-soft)]">
                        {s.fechaInicio ? fechaCorta(s.fechaInicio) : "—"} al {s.fechaFin ? fechaCorta(s.fechaFin) : "—"}
                      </p>
                    </div>
                    <Estado tono={estado.tono}>{estado.texto}</Estado>
                  </div>
                  <p className="mt-2 text-[13px] text-[var(--pt-text-muted)]">
                    {textoDias(s.dias, /vacaci|feriado/i.test(s.tipo) ? "habiles" : null)}
                    {s.creadoEn ? ` · Pedida el ${fechaCorta(s.creadoEn)}` : ""}
                  </p>
                  {estado.ayuda && <p className="mt-1 text-[13px] leading-relaxed text-[var(--pt-text-muted)]">{estado.ayuda}</p>}
                </article>
              );
            })}
          </div>
        )}
      </Seccion>

      <LicenciasPermisos authFetch={authFetch} alExpirarSesion={expirarSesion} recarga={recarga} />
    </PortalPagina>
  );
}
