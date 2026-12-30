"use client";

/**
 * Configuración > Correo y avisos (Parte 21, 19-nov-2026).
 *
 * Muestra lo que responde `GET /api/salud/correo`: si el correo del sistema
 * puede llegarle a alguien además del dueño de la cuenta de Resend, si hay a
 * quién avisar cuando algo falla y qué pasó con los correos de la organización
 * en los últimos 7 días. Solo SUPER_ADMIN y ADMIN (lo decide la ruta). Desde
 * dic-2026 la configuración interna (proveedor, remitente, dominio, variables)
 * solo llega al operador de la plataforma; el cliente ve el estado de sus correos.
 *
 * Existe porque el problema más grave del correo (remitente de pruebas: los
 * trabajadores no recibían nada) no se veía en ninguna pantalla.
 *
 * No usa Firestore directo: todo pasa por la ruta, que filtra por la
 * organización de la sesión y nunca devuelve la clave de Resend.
 */
import { useEffect, useState } from "react";
import { Mail, RefreshCw } from "lucide-react";
import { auth } from "@/lib/firebase";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import {
  B2BBadge,
  B2BButton,
  B2BErrorState,
  B2BKpi,
  B2BLoadingState,
  B2BPanel,
} from "@/components/b2b";

interface SaludCorreo {
  ok: boolean;
  revisadoEn: string;
  /** «cliente»: sin la configuración interna de la plataforma (dic-2026). */
  vista?: "cliente" | "operador";
  configuracion: {
    /** Ausente en respuestas anteriores a la Parte 22. */
    proveedor?: "smtp" | "resend" | "ninguno";
    clavePresente: boolean;
    remitente: string;
    remitenteDePrueba: boolean;
    dominio: string | null;
    dominioVerificado: boolean | null;
    dominiosConsultados: boolean;
    alertasEmailConfigurado: boolean;
  } | null;
  bitacora: {
    total: number;
    sinOrganizacion: number;
    sinOrganizacionFallidos: number;
    porEstado: { pendiente: number; enviado: number; fallido: number };
    ultimoFallo: {
      evento: string;
      asunto: string;
      motivo: string | null;
      error: string | null;
      cuando: string;
    } | null;
    disponible: boolean;
  };
  problemas: string[];
}

const MOTIVOS: Record<string, string> = {
  sin_clave: "falta la clave de Resend",
  destinatario_invalido: "la dirección no tiene forma de correo",
  remitente_de_prueba: "el remitente es el de pruebas de Resend",
  rechazado: "el proveedor lo rechazó",
  error_proveedor: "el proveedor no respondió tras 3 intentos",
  credencial_invalida: "el servidor de correo rechazó la cuenta o la contraseña",
};

function fechaLegible(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "fecha desconocida";
  return d.toLocaleString("es-CL", { timeZone: "America/Santiago" });
}

function Fila({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-[var(--border-subtle)] py-3 last:border-b-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <span className="text-[0.875rem] text-[var(--text-secondary)]">{etiqueta}</span>
      <span className="flex flex-wrap items-center gap-2 text-[0.9375rem] text-[var(--text-primary)]">
        {children}
      </span>
    </div>
  );
}

export default function CorreoAvisosPage() {
  const [datos, setDatos] = useState<SaludCorreo | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Cada clic en «Volver a revisar» sube la versión y el efecto vuelve a pedir.
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const user = auth.currentUser;
        if (!user) {
          if (activo) setError("No hay una sesión activa.");
          return;
        }
        const token = await user.getIdToken();
        const res = await fetch("/api/salud/correo", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const body = (await res.json().catch(() => ({}))) as Partial<SaludCorreo> & { error?: string };
        if (!activo) return;
        if (!res.ok) {
          setError(body.error ?? "No se pudo revisar el estado del correo.");
          return;
        }
        setError(null);
        setDatos(body as SaludCorreo);
      } catch {
        if (activo) setError("No se pudo revisar el estado del correo.");
      } finally {
        if (activo) setCargando(false);
      }
    })();
    return () => {
      activo = false;
    };
  }, [version]);

  const revisarDeNuevo = () => {
    setCargando(true);
    setVersion((v) => v + 1);
  };

  const c = datos?.configuracion;
  const b = datos?.bitacora;

  return (
    <div className="flex flex-col p-4 @xl:p-6 @5xl:p-8 bg-[var(--bg-surface)] min-h-full">
      <div className="max-w-[1100px] mx-auto w-full space-y-6">
        <EncabezadoPagina
          seccion="Configuración"
          icono={Mail}
          titulo="Correo y avisos"
          descripcion="Si los correos del sistema llegan a los trabajadores y al equipo, y a quién se avisa cuando algo falla."
        />

        <div className="flex justify-end">
          <B2BButton variant="outline" tamano="md" icon={RefreshCw} onClick={revisarDeNuevo} cargando={cargando}>
            Volver a revisar
          </B2BButton>
        </div>

        {cargando && !datos && <B2BLoadingState mensaje="Revisando el correo del sistema" />}
        {!cargando && error && <B2BErrorState mensaje={error} />}

        {datos && b && (
          <>
            <B2BPanel relleno="normal" marcas={!datos.ok}>
              <div className="flex flex-wrap items-center gap-2">
                <B2BBadge tono={datos.ok ? "ok" : "alerta"}>{datos.ok ? "Todo en orden" : "Requiere acción"}</B2BBadge>
                <span className="text-[0.8125rem] text-[var(--text-secondary)]">
                  Revisado el {fechaLegible(datos.revisadoEn)}
                </span>
              </div>
              {datos.problemas.length > 0 ? (
                <ol className="mt-4 list-decimal space-y-3 pl-5 text-[0.9375rem] text-[var(--text-primary)]">
                  {datos.problemas.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ol>
              ) : (
                <p className="mt-4 text-[0.9375rem] text-[var(--text-primary)]">
                  Los correos pueden salir a cualquier destinatario y las fallas se avisan.
                </p>
              )}
            </B2BPanel>

            {c && (
            <B2BPanel relleno="normal">
              <h2 className="mb-2 text-[0.9375rem] font-semibold text-[var(--text-primary)]">Configuración</h2>
              <Fila etiqueta="Proveedor de correo">
                <B2BBadge tono={c.clavePresente ? "ok" : "alerta"}>
                  {c.proveedor === "smtp" ? "SMTP" : c.clavePresente ? "Resend" : "Ninguno"}
                </B2BBadge>
              </Fila>
              <Fila etiqueta="Remitente">
                <span className="break-all font-mono text-[0.8125rem]">{c.remitente}</span>
                {c.remitenteDePrueba && <B2BBadge tono="alerta">De pruebas</B2BBadge>}
              </Fila>
              <Fila etiqueta="Dominio del remitente">
                <span className="font-mono text-[0.8125rem]">{c.dominio ?? "—"}</span>
                {c.dominioVerificado === true && <B2BBadge tono="ok">Verificado</B2BBadge>}
                {c.dominioVerificado === false && <B2BBadge tono="alerta">Sin verificar</B2BBadge>}
                {c.proveedor === "smtp" && <B2BBadge tono="neutro">No aplica con SMTP</B2BBadge>}
                {c.proveedor !== "smtp" && c.dominioVerificado === null && !c.remitenteDePrueba && (
                  <B2BBadge tono="neutro">{c.dominiosConsultados ? "No está en Resend" : "No se pudo consultar"}</B2BBadge>
                )}
              </Fila>
              <Fila etiqueta="Avisos de fallas (ALERTAS_EMAIL)">
                <B2BBadge tono={c.alertasEmailConfigurado ? "ok" : "alerta"}>
                  {c.alertasEmailConfigurado ? "Configurado" : "Falta"}
                </B2BBadge>
              </Fila>
            </B2BPanel>
            )}

            <section aria-label="Correos de los últimos 7 días" className="space-y-3">
              <h2 className="text-[0.9375rem] font-semibold text-[var(--text-primary)]">Correos de tu organización, últimos 7 días</h2>
              {!b.disponible ? (
                <B2BPanel relleno="normal" vacio>
                  <p className="text-[0.875rem] text-[var(--text-secondary)]">
                    La bitácora no está disponible en este momento.
                  </p>
                </B2BPanel>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <B2BKpi etiqueta="Enviados" valor={b.porEstado.enviado} nota="El servicio de correo los aceptó" />
                    <B2BKpi
                      etiqueta="No salieron"
                      valor={b.porEstado.fallido}
                      alerta={b.porEstado.fallido > 0}
                      nota="Ver el último fallo abajo"
                    />
                    <B2BKpi
                      etiqueta="Sin respuesta"
                      valor={b.porEstado.pendiente}
                      nota="El envío se cortó a medias"
                    />
                  </div>
                  {b.ultimoFallo && (
                    <B2BPanel relleno="normal">
                      <h3 className="text-[0.875rem] font-semibold text-[var(--text-primary)]">Último correo que no salió</h3>
                      <p className="mt-2 text-[0.9375rem] text-[var(--text-primary)]">{b.ultimoFallo.asunto}</p>
                      <p className="mt-1 text-[0.8125rem] text-[var(--text-secondary)]">
                        {fechaLegible(b.ultimoFallo.cuando)} ·{" "}
                        {b.ultimoFallo.motivo
                          ? (MOTIVOS[b.ultimoFallo.motivo] ?? b.ultimoFallo.motivo)
                          : datos.vista === "cliente"
                            ? "no se pudo entregar"
                            : "motivo no registrado"}
                      </p>
                    </B2BPanel>
                  )}
                  {b.sinOrganizacion > 0 && (
                    <p className="text-[0.8125rem] text-[var(--text-secondary)]">
                      Además, el sistema envió {b.sinOrganizacion} correo(s) que no pertenecen a una organización
                      (recuperación de clave, invitaciones, avisos); {b.sinOrganizacionFallidos} no salieron.
                    </p>
                  )}
                </>
              )}
            </section>

            <p className="text-[0.8125rem] text-[var(--text-secondary)]">
              «Enviado» significa que el proveedor aceptó el correo. Si llegó a la bandeja, rebotó o se marcó como spam
              todavía no se sabe: eso requiere un aviso de entrega del proveedor, que aún no está conectado.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
