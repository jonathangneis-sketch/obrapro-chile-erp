"use client";

/**
 * Portal del Trabajador — Ley Karin (Ley N° 21.643).
 *
 * Esta pantalla NO recibe denuncias de la Dirección del Trabajo: deriva a su
 * canal oficial. Una versión anterior era un formulario que simulaba el envío y
 * afirmaba «tu caso fue enviado a Recursos Humanos» sin guardar nada: una
 * mentira sobre un canal legalmente obligatorio. El canal formal es el de la DT
 * (denuncia en línea con ClaveÚnica en MiDT, o presencial en cualquier
 * Inspección del Trabajo).
 *
 * Además, si la empresa tiene su canal interno (`/denuncia-karin?org=…`, el que
 * publica en su Reglamento Interno), se ofrece como segunda vía. Ese enlace lo
 * entrega `GET /api/portal/ley-karin` con la organización de la sesión; si la
 * llamada falla, la pantalla funciona igual con los canales de la DT.
 *
 * Enlaces verificados contra la ficha oficial de la DT:
 * https://www.dt.gob.cl/portal/1626/w3-article-126452.html
 */

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Download, ExternalLink, MapPin, ShieldAlert } from "lucide-react";
import { Aviso, BotonEnlace, CargandoPagina, PortalPagina, Seccion, Tarjeta } from "@/components/portal/ui";
import { usePortalSession } from "@/hooks/usePortalSession";

/** Portal MiDT: denuncia en línea con ClaveÚnica (perfil Trabajador). */
const URL_DENUNCIA_DT = "https://midt.dirtrab.cl/welcome";

/** Manual paso a paso de la DT para completar el trámite (PDF). */
const URL_MANUAL_DT = "https://www.dt.gob.cl/portal/1626/articles-126452_recurso_1.pdf";

/** Ficha oficial del trámite, con requisitos y casos que exigen ir presencial. */
const URL_FICHA_DT = "https://www.dt.gob.cl/portal/1626/w3-article-126452.html";

/** Buscador de oficinas de la Inspección del Trabajo. */
const URL_OFICINAS_DT = "https://www.dt.gob.cl/portal/1626/w3-propertyvalue-22792.html";

const QUE_CUBRE: { titulo: string; texto: string }[] = [
  {
    titulo: "Acoso laboral",
    texto: "Agresión u hostigamiento reiterado que te humilla, te menoscaba o afecta tu situación laboral.",
  },
  {
    titulo: "Acoso sexual",
    texto: "Requerimientos de carácter sexual que no consentiste y que amenazan tu empleo o tus condiciones de trabajo.",
  },
  {
    titulo: "Violencia en el trabajo",
    texto: "Conductas de terceros ajenos a la empresa (clientes, proveedores, usuarios) contra ti.",
  },
];

export default function LeyKarinPortal() {
  const router = useRouter();
  const { user, cargando: cargandoSesion, authFetch } = usePortalSession();
  const [canalInterno, setCanalInterno] = useState<string | null>(null);

  useEffect(() => {
    if (!cargandoSesion && !user) router.replace("/portal/login");
  }, [cargandoSesion, user, router]);

  useEffect(() => {
    if (!user) return;
    let vigente = true;
    (async () => {
      try {
        const res = await authFetch("/api/portal/ley-karin");
        if (!res.ok) return;
        const cuerpo = await res.json();
        if (vigente && typeof cuerpo?.canalInternoUrl === "string") setCanalInterno(cuerpo.canalInternoUrl);
      } catch {
        // Sin canal interno la pantalla sigue sirviendo: los canales de la DT son fijos.
      }
    })();
    return () => {
      vigente = false;
    };
  }, [user, authFetch]);

  if (cargandoSesion) return <CargandoPagina />;

  return (
    <PortalPagina
      titulo="Ley Karin"
      descripcion="Si sufres acoso laboral, acoso sexual o violencia en el trabajo, la Ley 21.643 te protege y hay canales para denunciar."
      volver={{ href: "/portal/mas", etiqueta: "Más" }}
    >
      <Seccion titulo="Cómo denunciar">
        <Tarjeta className="flex flex-col gap-3">
          <p className="text-[14px] leading-relaxed text-[var(--pt-text-soft)]">
            El canal oficial es el de la Dirección del Trabajo. Entras con tu ClaveÚnica y haces la denuncia en línea.
          </p>
          <BotonEnlace href={URL_DENUNCIA_DT} externo icono={ExternalLink} completo>
            Denunciar en la Dirección del Trabajo
          </BotonEnlace>
          <BotonEnlace href={URL_MANUAL_DT} externo variante="secundario" icono={Download} completo>
            Manual paso a paso (PDF)
          </BotonEnlace>
          {canalInterno && (
            <BotonEnlace href={canalInterno} variante="secundario" icono={Building2} completo>
              Denunciar en el canal de tu empresa
            </BotonEnlace>
          )}
        </Tarjeta>
      </Seccion>

      <Aviso titulo="También puedes denunciar dentro de tu empresa">
        La ley te permite presentar la denuncia ante tu empleador o directamente ante la Dirección del Trabajo: tú eliges. Si la
        presentas en la empresa, debe iniciar la investigación o enviarla a la Dirección del Trabajo dentro de 3 días hábiles.
      </Aviso>

      <Seccion titulo="Qué puedes denunciar">
        <div className="divide-y divide-[var(--pt-border-subtle)] border border-[var(--pt-border)] bg-[var(--pt-surface)]">
          {QUE_CUBRE.map((c) => (
            <div key={c.titulo} className="flex gap-3 px-4 py-4">
              <ShieldAlert size={20} strokeWidth={1.75} className="mt-0.5 shrink-0 text-[var(--pt-text)]" aria-hidden />
              <div>
                <p className="text-[15px] font-semibold text-[var(--pt-text)]">{c.titulo}</p>
                <p className="mt-0.5 text-[14px] leading-relaxed text-[var(--pt-text-soft)]">{c.texto}</p>
              </div>
            </div>
          ))}
        </div>
      </Seccion>

      <Aviso titulo="Algunos casos son solo presenciales">
        Las denuncias de dirigentes sindicales y las de acoso sexual de personas sin relación laboral vigente deben hacerse en una
        oficina de la Inspección del Trabajo.
        <div className="mt-3">
          <BotonEnlace href={URL_OFICINAS_DT} externo variante="secundario" icono={MapPin}>
            Ver oficinas
          </BotonEnlace>
        </div>
      </Aviso>

      <p className="text-[13px] leading-relaxed text-[var(--pt-text-muted)]">
        ObraPro no recibe ni guarda las denuncias que haces en la Dirección del Trabajo: los enlaces te llevan a su canal oficial.{" "}
        <a
          href={URL_FICHA_DT}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[var(--pt-text)] underline underline-offset-4"
        >
          Ver el trámite en dt.gob.cl
        </a>
        .
      </p>
    </PortalPagina>
  );
}
