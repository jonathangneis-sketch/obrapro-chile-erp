"use client";

/**
 * Portal del Trabajador — Ley Karin (Ley N° 21.643).
 *
 * Esta pantalla informa al trabajador sobre sus derechos, los canales oficiales
 * para denunciar, los plazos legales perentorios que obligan al empleador (3 días
 * hábiles para medidas de resguardo y derivación / 30 días hábiles de investigación)
 * y entrega una herramienta para consultar el estado de cualquier denuncia
 * realizada con su código de seguimiento (KARIN-AAAA-XXXXX).
 *
 * Enlaces verificados contra la ficha oficial de la DT:
 * https://www.dt.gob.cl/portal/1626/w3-article-126452.html
 */

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CalendarClock,
  Clock,
  Download,
  ExternalLink,
  Lock,
  MapPin,
  Search,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  Aviso,
  Boton,
  BotonEnlace,
  CargandoPagina,
  Estado,
  FilaDato,
  PortalPagina,
  Seccion,
  Tarjeta,
  type TonoEstado,
} from "@/components/portal/ui";
import { CampoTexto } from "@/components/portal/perfil/CampoTexto";
import { usePortalSession } from "@/hooks/usePortalSession";

/** Portal MiDT: denuncia en línea con ClaveÚnica (perfil Trabajador). */
const URL_DENUNCIA_DT = "https://midt.dirtrab.cl/welcome";

/** Manual paso a paso de la DT para completar el trámite (PDF). */
const URL_MANUAL_DT =
  "https://www.dt.gob.cl/portal/1626/articles-126452_recurso_1.pdf";

/** Ficha oficial del trámite, con requisitos y casos que exigen ir presencial. */
const URL_FICHA_DT = "https://www.dt.gob.cl/portal/1626/w3-article-126452.html";

/** Buscador de oficinas de la Inspección del Trabajo. */
const URL_OFICINAS_DT =
  "https://www.dt.gob.cl/portal/1626/w3-propertyvalue-22792.html";

const QUE_CUBRE: { titulo: string; texto: string }[] = [
  {
    titulo: "Acoso laboral",
    texto:
      "Agresión u hostigamiento reiterado que te humilla, te menoscaba o afecta tu situación laboral.",
  },
  {
    titulo: "Acoso sexual",
    texto:
      "Requerimientos de carácter sexual que no consentiste y que amenazan tu empleo o tus condiciones de trabajo.",
  },
  {
    titulo: "Violencia en el trabajo",
    texto:
      "Conductas de terceros ajenos a la empresa (clientes, proveedores, usuarios) contra ti.",
  },
];

interface DenunciaResumen {
  tokenSeguimiento: string;
  tipo: string;
  tipoLabel: string;
  estadoPublico: string;
  fecha: string | null;
}

const INFO_ESTADO: Record<
  string,
  {
    etiqueta: string;
    tono: TonoEstado;
    descripcion: string;
    plazo: string;
  }
> = {
  recibida: {
    etiqueta: "Recibida",
    tono: "pendiente",
    descripcion:
      "La denuncia fue ingresada. El empleador se encuentra dentro del plazo legal obligatorio para disponer medidas de resguardo y remitir a la DT o iniciar la investigación interna.",
    plazo:
      "Dentro de 3 días desde la recepción debe ordenar la investigación o remitir los antecedentes a la Inspección del Trabajo (Dirección del Trabajo, guía de la Ley Karin).",
  },
  en_investigacion: {
    etiqueta: "En investigación",
    tono: "neutro",
    descripcion:
      "El procedimiento está en curso bajo estricta reserva. Las medidas de protección están vigentes y se recopilan antecedentes respetando el derecho a ser escuchado de ambas partes.",
    plazo:
      "La investigación debe concluir en 30 días (Dirección del Trabajo, guía de la Ley Karin).",
  },
  resuelta: {
    etiqueta: "Concluida",
    tono: "ok",
    descripcion:
      "La investigación finalizó y se emitieron las conclusiones y medidas pertinentes, las que fueron notificadas a las partes y remitidas a la Dirección del Trabajo.",
    plazo:
      "Con las conclusiones, el empleador dispone y aplica las medidas o sanciones dentro de los 15 días siguientes.",
  },
};

export default function LeyKarinPortal() {
  const router = useRouter();
  const { user, cargando: cargandoSesion, authFetch } = usePortalSession();
  const [canalInterno, setCanalInterno] = useState<string | null>(null);
  const [misDenuncias, setMisDenuncias] = useState<DenunciaResumen[]>([]);

  // Búsqueda por token
  const [tokenInput, setTokenInput] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [consultaResultado, setConsultaResultado] =
    useState<DenunciaResumen | null>(null);
  const [consultaError, setConsultaError] = useState<string | null>(null);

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
        if (vigente) {
          if (typeof cuerpo?.canalInternoUrl === "string") {
            setCanalInterno(cuerpo.canalInternoUrl);
          }
          if (Array.isArray(cuerpo?.misDenuncias)) {
            setMisDenuncias(cuerpo.misDenuncias);
          }
        }
      } catch {
        // Sin canal interno la pantalla sigue sirviendo con los canales oficiales de la DT.
      }
    })();
    return () => {
      vigente = false;
    };
  }, [user, authFetch]);

  async function consultarToken(tokenAConsultar: string) {
    const limpio = tokenAConsultar.trim().toUpperCase();
    if (!limpio) return;
    setBuscando(true);
    setConsultaError(null);
    setConsultaResultado(null);
    try {
      const res = await authFetch(
        `/api/portal/ley-karin?token=${encodeURIComponent(limpio)}`,
      );
      const cuerpo = await res.json().catch(() => ({}));
      if (cuerpo.error || !res.ok) {
        // Un fallo del servidor no es «no existe tu denuncia».
        setConsultaError(cuerpo.error ?? "No se pudo consultar el estado. Inténtalo de nuevo.");
      } else if (cuerpo.noEncontrado || !cuerpo.consulta) {
        setConsultaError(
          "No se encontró ninguna denuncia con este código en tu empresa. Verifica que esté bien escrito o si la denuncia fue ingresada directamente ante la Dirección del Trabajo.",
        );
      } else {
        setConsultaResultado(cuerpo.consulta);
      }
    } catch {
      setConsultaError(
        "No se pudo consultar el estado. Revisa tu conexión e inténtalo de nuevo.",
      );
    } finally {
      setBuscando(false);
    }
  }

  if (cargandoSesion) return <CargandoPagina />;

  return (
    <PortalPagina
      titulo="Ley Karin"
      descripcion="Si sufres acoso laboral, acoso sexual o violencia en el trabajo, la Ley N° 21.643 te protege con plazos perentorios y garantías obligatorias."
      volver={{ href: "/portal/mas", etiqueta: "Más" }}
    >
      {/* ── 1. Plazos Legales Obligatorios (Ley 21.643) ── */}
      <Seccion titulo="Plazos legales que obligan a tu empleador">
        <Tarjeta className="flex flex-col gap-4">
          <p className="text-[14px] leading-relaxed text-[var(--pt-text-soft)]">
            La Ley N° 21.643 establece plazos estrictos para tu empresa. Estos son los
            que publica la Dirección del Trabajo (la propia guía no precisa si los
            días son hábiles o corridos; ante la duda, consulta en la DT):
          </p>

          <div className="flex flex-col gap-3">
            <div className="flex items-start gap-3 border-l-2 border-[var(--pt-warn)] bg-[var(--pt-surface)] p-3">
              <CalendarClock
                size={20}
                className="mt-0.5 shrink-0 text-[var(--pt-warn)]"
                aria-hidden
              />
              <div>
                <p className="text-[14px] font-bold text-[var(--pt-text)]">
                  Inmediato — Medidas de resguardo
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-[var(--pt-text-soft)]">
                  El empleador debe disponer de inmediato medidas cautelares de
                  protección a la víctima (separación de puestos de trabajo,
                  redistribución de turnos o derivación a mutualidad para
                  contención psicológica temprana). Art. 211-B Código del
                  Trabajo.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 border-l-2 border-[var(--pt-accent)] bg-[var(--pt-surface)] p-3">
              <Clock
                size={20}
                className="mt-0.5 shrink-0 text-[var(--pt-accent)]"
                aria-hidden
              />
              <div>
                <p className="text-[14px] font-bold text-[var(--pt-text)]">
                  3 días — Derivación o inicio de investigación
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-[var(--pt-text-soft)]">
                  La empresa debe decidir dentro de este plazo si remite la
                  denuncia a la Inspección del Trabajo o si instruye una
                  investigación interna bajo reserva. Art. 211-C Código del
                  Trabajo.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 border-l-2 border-[var(--pt-ink)] bg-[var(--pt-surface)] p-3">
              <ShieldCheck
                size={20}
                className="mt-0.5 shrink-0 text-[var(--pt-text)]"
                aria-hidden
              />
              <div>
                <p className="text-[14px] font-bold text-[var(--pt-text)]">
                  30 días — Conclusión de la investigación interna
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-[var(--pt-text-soft)]">
                  Plazo máximo legal para concluir la investigación interna y
                  emitir el informe con conclusiones. Luego la empresa tiene 15 días
                  para aplicar las medidas o sanciones.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-1 flex items-start gap-2.5 border-t border-[var(--pt-border)] pt-3 text-[13px] text-[var(--pt-text-muted)]">
            <Lock
              size={16}
              className="mt-0.5 shrink-0 text-[var(--pt-text)]"
              aria-hidden
            />
            <span>
              <strong>Garantías irrenunciables:</strong> Toda la investigación
              es estrictamente confidencial. La ley prohíbe cualquier tipo de
              represalia o despido contra denunciantes o testigos, sancionándolo
              como vulneración grave de derechos fundamentales.
            </span>
          </div>
        </Tarjeta>
      </Seccion>

      {/* ── 2. Consulta de Estado de Denuncia ── */}
      <Seccion titulo="Consultar estado de una denuncia">
        <Tarjeta className="flex flex-col gap-4">
          <p className="text-[14px] leading-relaxed text-[var(--pt-text-soft)]">
            Si presentaste una denuncia en tu empresa y recibiste un código de
            seguimiento, consúltalo aquí para conocer en qué etapa se encuentra
            y qué plazos legales están corriendo:
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void consultarToken(tokenInput);
            }}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <CampoTexto
                etiqueta="Código de seguimiento"
                placeholder="Ej: KARIN-2026-A1B2C3D4E5"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value.toUpperCase())}
                autoCapitalize="characters"
                ayuda="Código de 10 a 16 caracteres asignado al registrar tu caso."
              />
            </div>
            <Boton
              type="submit"
              icono={Search}
              cargando={buscando}
              disabled={!tokenInput.trim() || buscando}
              className="min-h-12 sm:w-auto"
            >
              Consultar estado
            </Boton>
          </form>

          {consultaError && (
            <Aviso tono="alerta" titulo="Información de consulta">
              {consultaError}
            </Aviso>
          )}

          {consultaResultado && (
            <div className="border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border)] pb-3">
                <span className="font-mono text-[14px] font-bold text-[var(--pt-text)]">
                  {consultaResultado.tokenSeguimiento}
                </span>
                <Estado
                  tono={
                    INFO_ESTADO[consultaResultado.estadoPublico]?.tono ??
                    "neutro"
                  }
                >
                  {INFO_ESTADO[consultaResultado.estadoPublico]?.etiqueta ??
                    consultaResultado.estadoPublico}
                </Estado>
              </div>

              <div className="divide-y divide-[var(--pt-border-subtle)] text-[14px]">
                {consultaResultado.tipoLabel && (
                  <FilaDato
                    etiqueta="Materia"
                    valor={consultaResultado.tipoLabel}
                  />
                )}
                {consultaResultado.fecha && (
                  <FilaDato
                    etiqueta="Fecha de ingreso"
                    valor={consultaResultado.fecha}
                    mono
                  />
                )}
              </div>

              {INFO_ESTADO[consultaResultado.estadoPublico] && (
                <div className="mt-3 border-t border-[var(--pt-border)] pt-3 text-[13px] leading-relaxed text-[var(--pt-text-soft)]">
                  <p className="font-semibold text-[var(--pt-text)]">
                    {INFO_ESTADO[consultaResultado.estadoPublico].descripcion}
                  </p>
                  <p className="mt-1 text-[var(--pt-text-muted)]">
                    <strong>Plazo legal aplicable:</strong>{" "}
                    {INFO_ESTADO[consultaResultado.estadoPublico].plazo}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Denuncias registradas por el trabajador desde su sesión */}
          {misDenuncias.length > 0 && (
            <div className="mt-2 border-t border-[var(--pt-border)] pt-3">
              <span className="text-[12px] font-bold uppercase tracking-wider text-[var(--pt-text-muted)]">
                Denuncias ingresadas desde tu cuenta
              </span>
              <div className="mt-2 flex flex-col gap-2">
                {misDenuncias.map((d) => (
                  <button
                    key={d.tokenSeguimiento}
                    type="button"
                    onClick={() => {
                      setTokenInput(d.tokenSeguimiento);
                      void consultarToken(d.tokenSeguimiento);
                    }}
                    className="flex min-h-12 items-center justify-between border border-[var(--pt-border)] bg-[var(--pt-surface)] px-3 py-2 text-left transition-colors hover:bg-[var(--pt-elevated)]"
                  >
                    <div>
                      <p className="font-mono text-[13px] font-bold text-[var(--pt-text)]">
                        {d.tokenSeguimiento}
                      </p>
                      <p className="text-[12px] text-[var(--pt-text-muted)]">
                        {d.tipoLabel} {d.fecha ? `· ${d.fecha}` : ""}
                      </p>
                    </div>
                    <Estado
                      tono={INFO_ESTADO[d.estadoPublico]?.tono ?? "neutro"}
                    >
                      {INFO_ESTADO[d.estadoPublico]?.etiqueta ??
                        d.estadoPublico}
                    </Estado>
                  </button>
                ))}
              </div>
            </div>
          )}
        </Tarjeta>
      </Seccion>

      {/* ── 3. Canales Oficiales para Denunciar ── */}
      <Seccion titulo="Cómo denunciar">
        <Tarjeta className="flex flex-col gap-3">
          <p className="text-[14px] leading-relaxed text-[var(--pt-text-soft)]">
            El canal oficial del Estado es el de la Dirección del Trabajo.
            Puedes ingresar directamente con tu ClaveÚnica para hacer la
            denuncia en línea:
          </p>
          <BotonEnlace
            href={URL_DENUNCIA_DT}
            externo
            icono={ExternalLink}
            completo
          >
            Denunciar en la Dirección del Trabajo
          </BotonEnlace>
          <BotonEnlace
            href={URL_MANUAL_DT}
            externo
            variante="secundario"
            icono={Download}
            completo
          >
            Manual paso a paso de la DT (PDF)
          </BotonEnlace>
          {canalInterno && (
            <BotonEnlace
              href={canalInterno}
              variante="secundario"
              icono={Building2}
              completo
            >
              Denunciar en el canal interno de tu empresa
            </BotonEnlace>
          )}
        </Tarjeta>
      </Seccion>

      {/* ── 4. Qué Conductas Puedes Denunciar ── */}
      <Seccion titulo="Qué conductas puedes denunciar">
        <div className="divide-y divide-[var(--pt-border-subtle)] border border-[var(--pt-border)] bg-[var(--pt-surface)]">
          {QUE_CUBRE.map((c) => (
            <div key={c.titulo} className="flex gap-3 px-4 py-4">
              <ShieldAlert
                size={20}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0 text-[var(--pt-text)]"
                aria-hidden
              />
              <div>
                <p className="text-[15px] font-semibold text-[var(--pt-text)]">
                  {c.titulo}
                </p>
                <p className="mt-0.5 text-[14px] leading-relaxed text-[var(--pt-text-soft)]">
                  {c.texto}
                </p>
              </div>
            </div>
          ))}
        </div>
      </Seccion>

      {/* ── 5. Casos Presenciales ── */}
      <Aviso titulo="Algunos casos deben denunciarse presencialmente">
        Las denuncias de dirigentes sindicales y las de acoso sexual
        interpuestas por personas que ya no tienen relación laboral vigente
        deben realizarse de forma presencial en una oficina de la Inspección del
        Trabajo.
        <div className="mt-3">
          <BotonEnlace
            href={URL_OFICINAS_DT}
            externo
            variante="secundario"
            icono={MapPin}
          >
            Ver oficinas de la Inspección del Trabajo
          </BotonEnlace>
        </div>
      </Aviso>

      <p className="text-[13px] leading-relaxed text-[var(--pt-text-muted)]">
        ObraPro no recibe ni almacena denuncias formuladas ante la Dirección del
        Trabajo: los enlaces te dirigen a su plataforma oficial.{" "}
        <a
          href={URL_FICHA_DT}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[var(--pt-text)] underline underline-offset-4"
        >
          Ver la ficha oficial del trámite en dt.gob.cl
        </a>
        .
      </p>
    </PortalPagina>
  );
}
