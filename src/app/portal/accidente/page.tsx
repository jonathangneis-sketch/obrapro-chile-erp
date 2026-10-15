"use client";

/**
 * EN CASO DE ACCIDENTE — qué hacer paso a paso según la Ley 16.744.
 *
 * Pantalla pensada para un mal momento: lo urgente (ambulancia) arriba, el
 * teléfono de la mutual de la empresa a un toque, y después los pasos en orden.
 *
 * Los teléfonos salen de `@/lib/portal/organismos`, que solo incluye los datos
 * leídos en el sitio oficial de cada organismo (con su fuente en un comentario).
 * Si la empresa no informó su mutual, NO se adivina: se explica a quién
 * preguntar y se enlaza al sitio oficial de cada organismo.
 *
 * Fuentes de los pasos (sitios oficiales, leídos el 15-oct-2026):
 *   IST   https://ist.cl/que-hacer-en-caso-de-accidente/
 *   ISL   https://www.isl.gob.cl/accidente-de-trabajo-o-trayecto/
 *   ACHS  https://www.achs.cl/trabajadores/en-caso-de-accidente/en-el-trabajo
 *   Mutual de Seguridad  https://ww2.mutual.cl/serviciospymeyemprendedores/casodeaccidente.aspx
 */

import React from "react";
import { Ambulance, ExternalLink, FileText, Phone } from "lucide-react";
import {
  Aviso, BotonActualizar, BotonEnlace, CargandoPagina, ErrorCarga, Esqueleto, FilaEnlace, Lista, PortalPagina, Seccion, Tarjeta,
} from "@/components/portal/ui";
import { Pasos, type Paso } from "@/components/portal/perfil/Pasos";
import { useCargaPortal } from "@/components/portal/perfil/useCargaPortal";
import { LISTA_ORGANISMOS, ORGANISMOS, SAMU, claveOrganismo } from "@/lib/portal/organismos";

interface AccidenteDTO {
  empresa: { nombre: string };
  organismo: { clave: string; origen: "empresa" | "ficha" } | null;
}

export default function AccidentePage() {
  const { cargandoSesion, datos, cargando, error, recargar } = useCargaPortal<AccidenteDTO>(
    "/api/portal/accidente",
    "No pudimos cargar los datos de tu mutual.",
  );

  if (cargandoSesion) return <CargandoPagina />;

  const clave = claveOrganismo(datos?.organismo?.clave);
  const org = clave ? ORGANISMOS[clave] : null;
  const esIsl = clave === "isl";

  const pasos: Paso[] = [
    {
      titulo: "Si es grave, pide una ambulancia",
      detalle: <>Llama al SAMU (131) o al número de urgencia de tu mutual. No esperes a avisar a nadie para hacerlo.</>,
    },
    {
      titulo: "Avisa de inmediato a tu jefatura",
      detalle: "Dile a tu jefe directo o supervisor qué pasó y dónde. Es lo primero que se debe hacer, aunque el golpe parezca leve.",
    },
    {
      titulo: esIsl ? "Pide atención en un centro en convenio" : "Ve al centro de atención de la mutual de tu empresa",
      detalle: (
        <>
          Tu empresa debe darte los primeros auxilios y ayudarte a llegar. La atención por accidente del trabajo va con cargo al seguro de la
          Ley 16.744: no pagas tú. Lleva tu cédula de identidad.
        </>
      ),
    },
    {
      titulo: "Tu empresa hace la DIAT",
      detalle: (
        <>
          La DIAT es la Declaración Individual de Accidente del Trabajo. La empresa tiene hasta 24 horas para hacerla y entregarla a la
          mutual. Pide una copia.
        </>
      ),
    },
    {
      titulo: "Si la empresa no la hace, puedes hacerla tú",
      detalle: (
        <>
          Si pasan las 24 horas y la DIAT no se ha hecho, la puede presentar el propio trabajador, su familia, el comité paritario, el
          médico que te atendió u otra persona que conozca los hechos. Igual puedes pedir atención: no tienes que esperar a la empresa.
        </>
      ),
    },
    {
      titulo: "Guarda todo lo que te entreguen",
      detalle: "Copia de la DIAT, órdenes médicas, licencias y recetas. Anota la fecha, la hora, el lugar y quiénes lo vieron.",
    },
  ];

  return (
    <PortalPagina
      titulo="En caso de accidente"
      descripcion="Qué hacer, paso a paso, si te accidentas en el trabajo o yendo o volviendo de él."
      volver={{ href: "/portal/mas", etiqueta: "Más" }}
      acciones={<BotonActualizar onClick={() => void recargar()} cargando={cargando} />}
    >
      <Aviso
        tono="peligro"
        titulo="¿Es grave? Llama primero a una ambulancia"
        accion={
          <BotonEnlace href={`tel:${SAMU.marcar}`} icono={Ambulance} completo>
            Llamar al SAMU (131)
          </BotonEnlace>
        }
      >
        Si hay riesgo para la vida, no esperes: pide la ambulancia y después avisa a tu jefatura.
      </Aviso>

      <Seccion titulo="La mutual de tu empresa">
        {!datos && (error ? <ErrorCarga mensaje={error} onReintentar={() => void recargar()} /> : <Esqueleto filas={1} alto={180} />)}

        {datos && org && (
          <Tarjeta className="flex flex-col gap-3">
            <div>
              <p className="font-display text-[20px] font-bold leading-tight text-[var(--pt-text)]">{org.nombre}</p>
              <p className="mt-1 text-[14px] text-[var(--pt-text-muted)]">
                Es el organismo que cubre los accidentes del trabajo de {datos.empresa.nombre}.
              </p>
            </div>
            {org.telefonos.map((t) => (
              <BotonEnlace key={t.marcar} href={`tel:${t.marcar}`} icono={Phone} completo variante={esIsl ? "secundario" : "primario"}>
                <span className="flex min-w-0 flex-col items-start text-left leading-tight">
                  <span className="pt-num">{t.numero}</span>
                  <span className="text-[13px] font-normal">{t.etiqueta}</span>
                </span>
              </BotonEnlace>
            ))}
            <p className="text-[14px] leading-relaxed text-[var(--pt-text-soft)]">{org.atencion}</p>
            <BotonEnlace href={org.urlQueHacer} externo variante="secundario" icono={ExternalLink} completo>
              Ver qué hacer en el sitio de {org.sigla}
            </BotonEnlace>
            {datos.organismo?.origen === "ficha" && (
              <Aviso tono="alerta" titulo="Confirma tu mutual con tu jefatura">
                Tu empresa aún no informó su mutual en ObraPro. Este dato viene de tu ficha y podría estar desactualizado.
              </Aviso>
            )}
          </Tarjeta>
        )}

        {datos && !org && (
          <>
            <Aviso tono="alerta" titulo="Tu empresa no ha informado su mutual">
              Pregúntale a tu jefatura o a Recursos Humanos a qué organismo pertenece tu empresa: puede ser uno de estos cuatro. Si es una
              emergencia, llama al SAMU (131).
            </Aviso>
            <Lista>
              {LISTA_ORGANISMOS.map((o) => (
                <FilaEnlace key={o.clave} href={o.urlQueHacer} externo titulo={o.nombre} detalle={`Sitio oficial de ${o.sigla}`} />
              ))}
            </Lista>
          </>
        )}
      </Seccion>

      <Seccion titulo="Paso a paso">
        <Pasos pasos={pasos} />
      </Seccion>

      <Seccion titulo="Si ocurre yendo o volviendo del trabajo">
        <Tarjeta>
          <div className="flex gap-3">
            <FileText size={20} strokeWidth={1.75} className="mt-0.5 shrink-0 text-[var(--pt-text)]" aria-hidden />
            <p className="text-[14px] leading-relaxed text-[var(--pt-text-soft)]">
              Un accidente de trayecto se atiende igual que uno del trabajo: los mismos pasos. Anota el lugar y la hora, guarda el parte de
              Carabineros o la atención de urgencia si la hubo, y pide los datos de quienes lo vieron.
            </p>
          </div>
        </Tarjeta>
      </Seccion>

      <p className="text-[13px] leading-relaxed text-[var(--pt-text-muted)]">
        Los teléfonos y pasos vienen de los sitios oficiales de cada organismo. Si algo cambia, vale lo que diga su sitio.
      </p>
    </PortalPagina>
  );
}
