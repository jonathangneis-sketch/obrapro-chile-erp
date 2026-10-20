"use client";

/**
 * MIS DATOS PERSONALES — derechos de Acceso y Portabilidad (Ley 21.719).
 *
 * La política de privacidad de ObraPro promete al trabajador cinco derechos
 * ARCOP. Ésta es la puerta de Acceso («qué guardan de mí, para qué y por cuánto
 * tiempo») y de Portabilidad (llevárselo en un archivo).
 *
 * Dos decisiones de presentación que no son estéticas:
 *
 *   · Se muestran también los campos VACÍOS («No registrado»). Que un dato no se
 *     tenga es parte de lo que el titular tiene derecho a saber; ocultarlos daría
 *     a entender que la lista de lo que se trata es más corta de lo que es.
 *   · Cada bloque lleva su base legal y su plazo de conservación a la vista. Un
 *     listado de datos sin el «por qué podemos tenerlos» no es acceso, es un
 *     volcado.
 */

import React from "react";
import { Download, Lock, ShieldCheck } from "lucide-react";
import {
  Aviso,
  Boton,
  BotonActualizar,
  CargandoPagina,
  ErrorCarga,
  Esqueleto,
  Estado,
  FilaDato,
  FilaEnlace,
  Lista,
  PortalPagina,
  Seccion,
  Tarjeta,
} from "@/components/portal/ui";
import { useCargaPortal } from "@/components/portal/perfil/useCargaPortal";
import { fechaCorta, fechaLarga } from "@/lib/portal/fechas";

interface CampoDTO {
  campo: string;
  valor: string | number | boolean | null;
}

interface CategoriaDTO {
  categoria: string;
  titulo: string;
  finalidad: string;
  baseLegal: string;
  fundamento: string;
  conservacion: string;
  sensible: boolean;
  campos: CampoDTO[];
  conDato: number;
}

interface MisDatosDTO {
  generadoEn: string;
  titular: { nombres: string; apellidos: string; rut: string };
  responsableDelTratamiento: { nombre: string | null; rut: string | null };
  encargadoDelTratamiento: string;
  marcoLegal: string;
  categorias: CategoriaDTO[];
  registrosAsociados: {
    liquidacionesEmitidas: number;
    diasFeriadoUsados: number;
  };
}

/** Valor listo para mostrar: «Sí/No», fechas `yyyy-mm-dd` en formato chileno, el resto tal cual. */
function textoValor(valor: CampoDTO["valor"]): string | null {
  if (valor === null || valor === "") return null;
  if (typeof valor === "boolean") return valor ? "Sí" : "No";
  if (typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor))
    return fechaCorta(valor);
  return String(valor);
}

export default function MisDatosPage() {
  const { cargandoSesion, datos, cargando, error, recargar } =
    useCargaPortal<MisDatosDTO>(
      "/api/portal/mis-datos",
      "No se pudo reunir tu información.",
    );

  if (cargandoSesion) return <CargandoPagina />;

  /**
   * Portabilidad: el mismo payload que se muestra, entregado como archivo.
   * La ley pide «formato estructurado, de uso común y lectura mecánica»: JSON
   * cumple las tres y no obliga al titular a tener software particular.
   */
  const descargar = () => {
    if (!datos) return;
    const blob = new Blob([JSON.stringify(datos, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mis-datos-${datos.titular.rut}-${datos.generadoEn.slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <PortalPagina
      titulo="Mis datos personales"
      descripcion="Todo lo que el sistema guarda sobre ti, para qué se usa y por cuánto tiempo se conserva."
      volver={{ href: "/portal/mas", etiqueta: "Más" }}
      acciones={
        <BotonActualizar onClick={() => void recargar()} cargando={cargando} />
      }
    >
      {!datos &&
        (error ? (
          <ErrorCarga mensaje={error} onReintentar={() => void recargar()} />
        ) : (
          <Esqueleto filas={4} alto={110} />
        ))}

      {datos && (
        <>
          <Aviso titulo="Quién responde por tus datos">
            <strong className="font-semibold text-[var(--pt-text)]">
              {datos.responsableDelTratamiento.nombre ?? "Tu empleador"}
            </strong>{" "}
            es el responsable del tratamiento: decide qué datos se registran y
            resuelve las solicitudes de corrección.{" "}
            <strong className="font-semibold text-[var(--pt-text)]">
              {datos.encargadoDelTratamiento}
            </strong>{" "}
            solo presta la plataforma.
            <span className="mt-2 block text-[13px] text-[var(--pt-text-muted)]">
              {datos.marcoLegal}
            </span>
          </Aviso>

          <Tarjeta>
            <p className="text-[15px] font-semibold text-[var(--pt-text)]">
              Llévate tus datos
            </p>
            <p className="mt-1 text-[14px] text-[var(--pt-text-soft)]">
              Descarga un archivo con todo lo de abajo, en un formato que otros
              sistemas pueden leer.
            </p>
            <div className="mt-4">
              <Boton icono={Download} onClick={descargar}>
                Descargar mis datos
              </Boton>
            </div>
          </Tarjeta>

          {datos.categorias.map((cat) => (
            <Seccion key={cat.categoria} titulo={cat.titulo}>
              <Tarjeta relleno={false}>
                <div className="p-4">
                  {cat.sensible && (
                    <div className="mb-2">
                      <Estado tono="neutro" sinIcono>
                        <Lock size={13} aria-hidden /> Dato sensible
                      </Estado>
                    </div>
                  )}
                  <p className="text-[14px] leading-relaxed text-[var(--pt-text-soft)]">
                    {cat.finalidad}
                  </p>
                  <dl className="mt-3 grid gap-1.5 text-[13px] leading-snug text-[var(--pt-text-muted)]">
                    <div>
                      <dt className="inline font-semibold text-[var(--pt-text-soft)]">
                        Base legal:{" "}
                      </dt>
                      <dd className="inline">{cat.baseLegal}</dd>
                    </div>
                    <div>
                      <dt className="inline font-semibold text-[var(--pt-text-soft)]">
                        Norma:{" "}
                      </dt>
                      <dd className="inline">{cat.fundamento}</dd>
                    </div>
                    <div>
                      <dt className="inline font-semibold text-[var(--pt-text-soft)]">
                        Cuánto se conserva:{" "}
                      </dt>
                      <dd className="inline">{cat.conservacion}</dd>
                    </div>
                  </dl>
                </div>
                {cat.campos.length > 0 && (
                  <dl className="divide-y divide-[var(--pt-border-subtle)] border-t border-[var(--pt-border)]">
                    {cat.campos.map((c) => (
                      <FilaDato
                        key={c.campo}
                        etiqueta={c.campo}
                        valor={textoValor(c.valor)}
                      />
                    ))}
                  </dl>
                )}
              </Tarjeta>
            </Seccion>
          ))}

          <Seccion titulo="Registros asociados">
            <Lista>
              <dl className="divide-y divide-[var(--pt-border-subtle)]">
                <FilaDato
                  etiqueta="Liquidaciones emitidas"
                  valor={String(datos.registrosAsociados.liquidacionesEmitidas)}
                  mono
                />
                <FilaDato
                  etiqueta="Días de feriado usados"
                  valor={String(datos.registrosAsociados.diasFeriadoUsados)}
                  mono
                />
              </dl>
            </Lista>
          </Seccion>

          <Seccion titulo="¿Algo no está bien?">
            <Lista>
              <FilaEnlace
                href="/portal/derechos-arcop"
                icono={ShieldCheck}
                titulo="Pedir corrección, cancelación u oposición"
                detalle="Tu empleador tiene 30 días corridos para responder"
              />
            </Lista>
            <p className="text-[13px] text-[var(--pt-text-muted)]">
              Información generada el {fechaLarga(datos.generadoEn)}.
            </p>
          </Seccion>
        </>
      )}
    </PortalPagina>
  );
}
