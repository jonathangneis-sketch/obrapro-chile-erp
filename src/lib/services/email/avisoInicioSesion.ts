/**
 * Correo «¿Fuiste tú?» — aviso de inicio de sesión desde un equipo nuevo (dic-2026).
 *
 * Función pura: arma asunto, HTML y texto con los datos REALES del acceso. No
 * envía nada; lo llama `accesoPanelService`.
 *
 * Qué hace cada botón:
 *  - «Sí, fui yo»: abre una página que solo agradece. No pide nada ni cambia
 *    nada, para que confirmar nunca sea un riesgo.
 *  - «No fui yo»: abre la página firmada (`/seguridad/acceso?t=…`) desde la que
 *    la persona puede cerrar todas las sesiones y dejar inválida la contraseña
 *    actual. Si el servidor no puede firmar enlaces, va a la página de seguridad.
 *  - «Avisar al administrador»: misma página firmada, con la opción de solo avisar.
 *
 * Las acciones de la lista apuntan a pantallas que existen hoy. La de
 * verificación en dos pasos aparece solo si el interruptor del segundo factor
 * está encendido (`NEXT_PUBLIC_MFA_TOTP=1`): ofrecerla sin que exista sería
 * presentar como disponible algo que no lo está.
 */
import { formatFechaConOpciones } from "@/lib/formato";
import { mfaTotpHabilitado } from "@/lib/auth/mfaPolicy";
import type { TipoDispositivo } from "@/lib/auth/registroAccesos";
import { renderCorreo, type AccionCorreo, type CorreoRenderizado, type IconoCorreo } from "./plantillaCorreo";

export interface DatosAvisoInicioSesion {
  email: string;
  organizacion: string | null;
  dispositivo: string;
  tipoDispositivo: TipoDispositivo;
  ubicacion: string | null;
  fecha: Date;
  /** Proveedor de identidad del inicio de sesión (`password`, `google.com`…). */
  proveedor: string | null;
  /** Token firmado de «No fui yo». Sin él, los botones llevan a la página de seguridad. */
  token: string | null;
  origen: string;
}

export interface CorreoAvisoInicioSesion extends CorreoRenderizado {
  asunto: string;
}

/** «Martes 29 de diciembre de 2026, 19:16» en hora de Chile. */
export function fechaHoraAviso(fecha: Date): string {
  const dia = formatFechaConOpciones(fecha, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const hora = new Intl.DateTimeFormat("es-CL", {
    timeZone: "America/Santiago",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(fecha);
  const d = dia.replace(/,/g, "");
  return `${d.charAt(0).toUpperCase()}${d.slice(1)}, ${hora}`;
}

function iconoEquipo(tipo: TipoDispositivo): IconoCorreo {
  if (tipo === "celular") return "celular";
  if (tipo === "tablet") return "tablet";
  return "computador";
}

export function correoAvisoInicioSesion(d: DatosAvisoInicioSesion): CorreoAvisoInicioSesion {
  const origen = d.origen.replace(/\/+$/, "");
  const paginaSeguridad = `${origen}/dashboard/configuracion/seguridad`;
  const enlaceNoFuiYo = d.token
    ? `${origen}/seguridad/acceso?t=${encodeURIComponent(d.token)}`
    : paginaSeguridad;
  const enlaceAvisar = d.token
    ? `${origen}/seguridad/acceso?t=${encodeURIComponent(d.token)}&accion=avisar`
    : paginaSeguridad;
  const conContrasena = d.proveedor === "password";

  const acciones: AccionCorreo[] = [];
  if (conContrasena) {
    acciones.push({
      texto: "Cambiar contraseña",
      descripcion: "Actualiza la contraseña de tu cuenta",
      url: `${origen}/dashboard/perfil`,
      icono: "candado",
    });
  }
  acciones.push(
    {
      texto: "Cerrar todas las sesiones",
      descripcion: "Finaliza el acceso en todos los dispositivos",
      url: `${origen}/dashboard/perfil`,
      icono: "sesiones",
    },
    {
      texto: "Revisar dispositivos y actividad",
      descripcion: "Consulta los últimos accesos a tu cuenta",
      url: paginaSeguridad,
      icono: "dispositivos",
    },
  );
  if (mfaTotpHabilitado()) {
    acciones.push({
      texto: "Activar verificación en dos pasos",
      descripcion: "Agrega una capa extra de protección a tu cuenta",
      url: `${origen}/dashboard/perfil`,
      icono: "escudo",
    });
  }

  const fecha = fechaHoraAviso(d.fecha);
  const asunto = "¿Fuiste tú? Nuevo inicio de sesión en tu cuenta de OBRA PRO";
  const filas = [
    { etiqueta: "Cuenta", valor: d.email, icono: "cuenta" as const },
    ...(d.organizacion ? [{ etiqueta: "Organización", valor: d.organizacion, icono: "organizacion" as const }] : []),
    { etiqueta: "Dispositivo", valor: d.dispositivo, icono: iconoEquipo(d.tipoDispositivo) },
    { etiqueta: "Ubicación aproximada", valor: d.ubicacion ?? "No disponible", icono: "ubicacion" as const },
    { etiqueta: "Fecha y hora", valor: `${fecha} (hora de Chile)`, icono: "fecha" as const },
  ];

  const r = renderCorreo({
    categoria: "Seguridad de tu cuenta",
    iconoCategoria: "escudo",
    tono: "aviso",
    titulo: "¿Fuiste tú?",
    subtitulo: "Nuevo inicio de sesión en tu cuenta de **OBRA PRO**",
    parrafos: ["Se detectó un inicio de sesión en tu cuenta desde un dispositivo nuevo.\nRevisa los detalles y confirma si fuiste tú."],
    parrafosCentrados: true,
    filas,
    boton: { texto: "Sí, fui yo", url: `${origen}/seguridad/acceso?respuesta=si`, conCheck: true },
    botonSecundario: { texto: "No fui yo", url: enlaceNoFuiYo, tono: "peligro" },
    tituloAcciones: "Acciones de seguridad",
    acciones,
    enlaceDestacado: d.organizacion ? { texto: "Avisar al administrador", url: enlaceAvisar, icono: "correo" } : undefined,
    alerta: { texto: "Si no reconoces este acceso,\n**protege tu cuenta de inmediato.**", tono: "aviso" },
    nota: d.token
      ? d.organizacion
        ? "Los enlaces de «No fui yo» y «Avisar al administrador» vencen en 72 horas."
        : "El enlace de «No fui yo» vence en 72 horas."
      : undefined,
    preheader: `${d.dispositivo} · ${d.ubicacion ?? "ubicación no disponible"} · ${fecha}`,
    fecha: d.fecha,
    mostrarFecha: false,
    // El pie dice a quién se envió: ayuda a distinguir el aviso real de una imitación.
    destinatario: d.email,
    origen,
  });

  return { asunto, ...r };
}
