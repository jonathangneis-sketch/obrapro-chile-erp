"use client";

/**
 * Portal del Trabajador — Ley Karín (Ley N° 21.643).
 *
 * Esta pantalla NO recibe denuncias. Deriva al canal oficial de la Dirección
 * del Trabajo.
 *
 * Por qué: la versión anterior era un formulario que simulaba el envío con un
 * `setTimeout` y luego afirmaba "tu caso fue encriptado y enviado a Recursos
 * Humanos". No guardaba nada en ninguna parte — una mentira sobre un canal
 * legalmente obligatorio. Y aunque se hubiera conectado a un backend, no es
 * donde corresponde ingresar este trámite: el canal formal es el de la DT
 * (denuncia en línea con ClaveÚnica en MiDT, o presencial en cualquier
 * Inspección del Trabajo).
 *
 * Enlaces verificados contra la ficha oficial de la DT:
 * https://www.dt.gob.cl/portal/1626/w3-article-126452.html
 */

import React from "react";
import { motion } from "framer-motion";
import { ShieldAlert, ExternalLink, Download, Info, Building2 } from "lucide-react";

/** Portal MiDT: denuncia en línea con ClaveÚnica (perfil Trabajador). */
const URL_DENUNCIA_DT = "https://midt.dirtrab.cl/welcome";

/** Manual paso a paso de la DT para completar el trámite (PDF). */
const URL_MANUAL_DT = "https://www.dt.gob.cl/portal/1626/articles-126452_recurso_1.pdf";

/** Ficha oficial del trámite, con requisitos y casos que exigen ir presencial. */
const URL_FICHA_DT = "https://www.dt.gob.cl/portal/1626/w3-article-126452.html";

/** Buscador de oficinas de la Inspección del Trabajo. */
const URL_OFICINAS_DT = "https://www.dt.gob.cl/portal/1626/w3-propertyvalue-22792.html";

export default function LeyKarinPortal() {
  return (
    <div className="flex-1 p-5 sm:p-8 max-w-3xl mx-auto w-full space-y-8">
      {/* ENCABEZADO */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center space-y-3 pt-2"
      >
        <div className="w-16 h-16 mx-auto bg-[var(--pt-accent-soft)] text-[var(--pt-accent)] border border-[var(--pt-accent-ring)] flex items-center justify-center relative">
          <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-[var(--pt-accent)]" />
          <div className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-[var(--pt-accent)]" />
          <ShieldAlert size={32} strokeWidth={1.5} />
        </div>
        <h2 className="text-[26px] sm:text-[32px] font-black font-sora text-[var(--pt-text)] tracking-widest uppercase">
          LEY KARÍN
        </h2>
        <p className="text-[12px] font-mono text-[var(--pt-text-muted)] max-w-lg mx-auto uppercase tracking-wide">
          PREVENCIÓN, INVESTIGACIÓN Y SANCIÓN DEL ACOSO LABORAL, EL ACOSO SEXUAL Y LA VIOLENCIA EN EL TRABAJO (LEY N° 21.643).
        </p>
      </motion.div>

      {/* LOS DOS ACCESOS OFICIALES
          Mismo formato que ya usaba la empresa: dos botones naranjos en fila,
          uno que sale al canal de la DT y otro que baja el manual. */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="grid sm:grid-cols-2 gap-4"
      >
        <a
          href={URL_DENUNCIA_DT}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex items-center gap-4 bg-[var(--pt-accent)] hover:bg-[var(--pt-accent-hover)] text-[#000] px-5 py-5 transition-colors active:scale-[0.98] border border-[var(--pt-accent-ring)]"
        >
          <ExternalLink size={34} strokeWidth={1.5} className="shrink-0" />
          <span className="text-[12px] font-mono font-bold uppercase tracking-widest leading-snug">
            INGRESO DE DENUNCIAS LABORALES Y POR VULNERACIÓN DE DERECHOS FUNDAMENTALES (LEY KARIN)
          </span>
        </a>

        <a
          href={URL_MANUAL_DT}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex items-center gap-4 bg-[var(--pt-accent)] hover:bg-[var(--pt-accent-hover)] text-[#000] px-5 py-5 transition-colors active:scale-[0.98] border border-[var(--pt-accent-ring)]"
        >
          <Download size={34} strokeWidth={1.5} className="shrink-0" />
          <span className="text-[12px] font-mono font-bold uppercase tracking-widest leading-snug">
            DESCARGA EL MANUAL PARA CONOCER EL PASO A PASO Y REALIZAR LA DENUNCIA
          </span>
        </a>
      </motion.div>

      {/* QUÉ CUBRE */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="pt-card border border-[var(--pt-border)] p-6 space-y-4"
      >
        <h3 className="text-[14px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)]">QUÉ PUEDES DENUNCIAR POR ESTA VÍA</h3>
        <ul className="space-y-4">
          {[
            ["ACOSO LABORAL", "AGRESIÓN U HOSTIGAMIENTO REITERADO QUE TE HUMILLE, MENOSCABE O AFECTE TU SITUACIÓN LABORAL."],
            ["ACOSO SEXUAL", "REQUERIMIENTOS DE CARÁCTER SEXUAL NO CONSENTIDOS QUE AMENACEN TU EMPLEO O TUS CONDICIONES DE TRABAJO."],
            ["VIOLENCIA EN EL TRABAJO", "CONDUCTAS EJERCIDAS POR TERCEROS AJENOS A LA EMPRESA —CLIENTES, PROVEEDORES, USUARIOS— CONTRA TI."],
          ].map(([titulo, desc]) => (
            <li key={titulo} className="flex gap-3">
              <span className="text-[var(--pt-accent)] mt-0.5">■</span>
              <div>
                <span className="text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)] block mb-1">{titulo}</span>
                <span className="text-[11px] font-mono uppercase tracking-wide text-[var(--pt-text-muted)] leading-relaxed">{desc}</span>
              </div>
            </li>
          ))}
        </ul>
      </motion.div>

      {/* AVISOS PRÁCTICOS */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="space-y-4"
      >
        <div className="flex gap-4 p-5 bg-[var(--pt-warn-soft)] border border-[var(--pt-warn-border)]">
          <Info size={20} className="text-[var(--pt-warn)] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)]">
              TAMBIÉN PUEDES DENUNCIAR DENTRO DE TU EMPRESA
            </p>
            <p className="text-[11px] font-mono uppercase tracking-wide text-[var(--pt-text-muted)] leading-relaxed">
              LA LEY TE PERMITE PRESENTAR LA DENUNCIA ANTE TU EMPLEADOR O DIRECTAMENTE ANTE LA DIRECCIÓN DEL TRABAJO — TÚ ELIGES. SI LA PRESENTAS EN LA EMPRESA, ESTA DEBE INICIAR LA INVESTIGACIÓN O REMITIRLA A LA DT DENTRO DE 3 DÍAS HÁBILES.
            </p>
          </div>
        </div>

        <div className="flex gap-4 p-5 bg-[var(--pt-bg)] border border-[var(--pt-border)]">
          <Building2 size={20} className="text-[var(--pt-text-muted)] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)]">ALGUNOS CASOS SON SOLO PRESENCIALES</p>
            <p className="text-[11px] font-mono uppercase tracking-wide text-[var(--pt-text-muted)] leading-relaxed">
              LAS DENUNCIAS DE DIRIGENTES SINDICALES Y LAS DE ACOSO SEXUAL DE PERSONAS SIN RELACIÓN LABORAL VIGENTE DEBEN HACERSE EN UNA OFICINA DE LA INSPECCIÓN DEL TRABAJO.{" "}
              <a
                href={URL_OFICINAS_DT}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[var(--pt-accent)] hover:underline"
              >
                VER OFICINAS
              </a>
              .
            </p>
          </div>
        </div>
      </motion.div>

      <p className="text-[10px] font-mono uppercase tracking-wide text-[var(--pt-text-muted)] text-center leading-relaxed pb-2">
        OBRAPRO NO RECIBE NI ALMACENA ESTAS DENUNCIAS. LOS ENLACES TE LLEVAN AL CANAL OFICIAL DE LA DIRECCIÓN DEL TRABAJO.{" "}
        <a
          href={URL_FICHA_DT}
          target="_blank"
          rel="noopener noreferrer"
          className="font-bold text-[var(--pt-text)] hover:text-[var(--pt-accent)] hover:underline"
        >
          VER EL TRÁMITE EN DT.GOB.CL
        </a>
        .
      </p>
    </div>
  );
}
