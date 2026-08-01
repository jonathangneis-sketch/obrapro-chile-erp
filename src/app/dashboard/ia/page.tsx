import { redirect } from "next/navigation";

// "ObraPro AI" era una maqueta estática: el botón Enviar no llamaba a ninguna
// IA (0 fetch/API). El asistente real —chat normativo y analista de datos de
// proyectos— vive en /dashboard/ia/chat. El sidebar ya apunta directo ahí;
// esta redirección cubre marcadores y enlaces antiguos.
export default function Page() {
  redirect("/dashboard/ia/chat");
}
