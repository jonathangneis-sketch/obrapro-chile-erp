import { redirect } from "next/navigation";

// "Biblioteca de Conocimiento" era un stub — la Biblioteca Técnica real ya
// existe (normativas, densidades, patologías, datos técnicos).
export default function Page() {
  redirect("/dashboard/biblioteca");
}
