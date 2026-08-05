import { redirect } from "next/navigation";

/**
 * Redirección a la Política de Privacidad real.
 *
 * Esta página (466 líneas, UI de acordeón) era un segundo borrador de
 * política de privacidad, no enlazado desde ninguna parte de la app
 * (huérfana — solo /legal/privacidad está linkeada desde el checkbox de
 * registro en login/page.tsx). Su sección "1. Identificación del
 * responsable" tenía placeholders SIN RELLENAR: "[Razón social]", RUT
 * "[__]", "[dirección]" — un documento legal real publicado con esos
 * placeholders sería peor que no tenerlo. No se inventan esos datos (RUT
 * y razón social reales de la empresa) para "completarlo": eso sería
 * fabricar información legal falsa. Se redirige a la política real y
 * completa que ya está en uso.
 *
 * Si se necesita retomar el contenido más extenso de esta versión
 * (sección de subprocesadores, tabla de finalidades/base de licitud,
 * grilla ARCO+), está en el historial de git de este archivo — solo
 * rellenar el responsable real antes de publicarlo.
 */
export default function Page() {
  redirect("/legal/privacidad");
}
