/**
 * Borrador del correo de seguimiento, armado por CÓDIGO desde el acta ya
 * revisada: sin IA, sin adivinar nada. La persona lo ve, lo edita, lo copia o lo
 * envía tras confirmar explícitamente (el asistente nunca envía solo).
 */

import { ETIQUETA_TIPO_REUNION, INFO_CAUSAS, type Acta, type PpcConfirmado, type Reunion } from "./tipos";

export interface BorradorCorreo {
  asunto: string;
  cuerpo: string;
  /** Correos de los asistentes registrados que tienen email (sin duplicar). */
  destinatariosSugeridos: string[];
}

const fmt = (iso: string | null | undefined): string =>
  iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}` : "";

const EMAIL = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]{2,}$/;

export function esCorreoValido(v: string): boolean {
  return v.length <= 254 && EMAIL.test(v);
}

function lineaPpc(p: PpcConfirmado): string {
  const valor =
    p.ppc === null ? "sin actividades planificadas" : `${p.ppc.toLocaleString("es-CL")} % (${p.cumplidas} de ${p.planificadas} actividades)`;
  const causas = p.pareto
    .slice(0, 3)
    .map((c) => `${INFO_CAUSAS[c.causa].etiqueta} (${c.cantidad})`)
    .join(", ");
  return `PPC de la semana del ${fmt(p.semana.inicio)} al ${fmt(p.semana.fin)}: ${valor}.${causas ? ` Principales causas de incumplimiento: ${causas}.` : ""}`;
}

export function redactarCorreoSeguimiento(entrada: {
  reunion: Pick<Reunion, "titulo" | "fecha" | "tipo" | "asistentes" | "ppc">;
  acta: Acta;
  obraNombre?: string;
  autorNombre?: string;
}): BorradorCorreo {
  const { reunion, acta } = entrada;
  const tipo = ETIQUETA_TIPO_REUNION[reunion.tipo];
  const obra = entrada.obraNombre ? ` — ${entrada.obraNombre}` : "";
  const asunto = `Seguimiento: ${reunion.titulo || tipo} del ${fmt(reunion.fecha)}${obra}`;

  const l: string[] = [];
  l.push("Estimados:", "");
  l.push(
    `Junto con saludar, comparto el resumen de la reunión «${reunion.titulo || tipo}» del ${fmt(reunion.fecha)}${entrada.obraNombre ? ` (${entrada.obraNombre})` : ""}.`,
    "",
  );

  if (acta.acuerdos.length > 0) {
    l.push("ACUERDOS");
    acta.acuerdos.forEach((a, i) => l.push(`${i + 1}. ${a.descripcion}`));
    l.push("");
  }
  if (acta.compromisos.length > 0) {
    l.push("COMPROMISOS");
    for (const c of acta.compromisos) {
      const plazo = c.fechaCompromiso ? `plazo ${fmt(c.fechaCompromiso)}` : c.plazoTexto ? `plazo indicado: «${c.plazoTexto}»` : "sin plazo definido";
      l.push(`- ${c.descripcion} — Responsable: ${c.responsable} — ${plazo}.`);
    }
    l.push("");
  }
  if (acta.riesgos.length > 0) {
    l.push("RIESGOS Y PREOCUPACIONES");
    acta.riesgos.forEach((r) => l.push(`- (${r.severidad}) ${r.descripcion}`));
    l.push("");
  }
  if (reunion.ppc) {
    l.push(lineaPpc(reunion.ppc), "");
  }
  if (acta.acuerdos.length + acta.compromisos.length + acta.riesgos.length === 0) {
    l.push("(El acta no registra acuerdos, compromisos ni riesgos.)", "");
  }
  l.push("Si algo de lo anterior no refleja lo conversado, les agradezco avisar a la brevedad.", "", "Saludos cordiales,");
  if (entrada.autorNombre) l.push(entrada.autorNombre);

  const vistos = new Set<string>();
  const destinatariosSugeridos: string[] = [];
  for (const a of reunion.asistentes) {
    const e = a.email?.trim().toLowerCase();
    if (e && a.presente && esCorreoValido(e) && !vistos.has(e)) {
      vistos.add(e);
      destinatariosSugeridos.push(e);
    }
  }
  return { asunto, cuerpo: l.join("\n"), destinatariosSugeridos };
}
