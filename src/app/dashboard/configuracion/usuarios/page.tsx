import { redirect } from "next/navigation";

// "Usuarios y Roles" era un CRUD paralelo desconectado del sistema real de
// permisos (ver nota en ConfiguracionRepository.ts) — se fusionó con
// Gestión de Equipo, que sí es la fuente real de miembros/roles/invitaciones.
export default function Page() {
  redirect("/dashboard/configuracion/equipo");
}
