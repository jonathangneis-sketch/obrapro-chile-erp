"use client";

import React from "react";
import Link from "next/link";
import { HelpCircle } from "lucide-react";
import { Tarjeta } from "@/components/portal/ui";

const PASOS = [
  "Enciende el GPS (ubicación) del celular y permite que esta página lo use. Es lo que comprueba que estás en la obra.",
  "Acércate a la entrada de la obra y vuelve a intentar. Si estás muy lejos del punto de la obra, el sistema no deja marcar.",
  "También puedes marcar escaneando el código QR que está instalado en la obra, con la cámara del celular.",
  "Si nada resulta, avisa de inmediato a tu jefatura o capataz y anota la hora a la que llegaste o te fuiste. Ellos pueden pedir que Recursos Humanos registre o corrija tu marca.",
];

/** «¿No puedes marcar?»: qué hacer, en pasos cortos. No promete plazos ni teléfonos que no conocemos. */
export function AyudaSinMarcar() {
  return (
    <Tarjeta relleno={false}>
      <details className="group">
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
          <HelpCircle size={20} strokeWidth={1.75} className="shrink-0 text-[var(--pt-text)]" aria-hidden />
          <span className="flex-1 text-[15px] font-semibold text-[var(--pt-text)]">¿No puedes marcar?</span>
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--pt-text-muted)] group-open:hidden">Ver qué hacer</span>
          <span className="hidden font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--pt-text-muted)] group-open:inline">Cerrar</span>
        </summary>
        <div className="border-t border-[var(--pt-border-subtle)] px-4 py-4">
          <ol className="flex flex-col gap-3">
            {PASOS.map((paso, i) => (
              <li key={i} className="flex gap-3 text-[14px] leading-relaxed text-[var(--pt-text-soft)]">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center border border-[var(--pt-border)] font-mono text-[12px] font-bold text-[var(--pt-text)]">
                  {i + 1}
                </span>
                <span>{paso}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-[14px] leading-relaxed text-[var(--pt-text-soft)]">
            Después revisa tu marca en el{" "}
            <Link href="/portal/historial" className="font-semibold text-[var(--pt-text)] underline underline-offset-4">
              historial de asistencia
            </Link>
            : ahí queda cada una, con la hora y la obra.
          </p>
        </div>
      </details>
    </Tarjeta>
  );
}
