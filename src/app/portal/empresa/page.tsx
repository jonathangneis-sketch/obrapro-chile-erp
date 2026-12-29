"use client";

/**
 * MI EMPRESA — datos de la empresa, cómo contactar a Recursos Humanos, qué
 * organismos la atienden y el directorio de compañeros.
 *
 * Sin cumpleaños: la fecha de nacimiento es un dato personal que el directorio
 * no entrega (ver `/api/portal/empresa/directorio`).
 */

import React, { useMemo, useState } from "react";
import { Mail, ShieldAlert } from "lucide-react";
import {
  Aviso, BotonActualizar, CargandoPagina, ErrorCarga, Esqueleto, FilaDato, FilaEnlace, Lista, PortalPagina, Seccion, Vacio,
} from "@/components/portal/ui";
import { CampoTexto } from "@/components/portal/perfil/CampoTexto";
import { FilaPersona, type Persona } from "@/components/portal/perfil/FilaPersona";
import { useCargaPortal } from "@/components/portal/perfil/useCargaPortal";
import { marcarTelefono } from "@/lib/portal/perfil/formato";

interface EmpresaDTO {
  empresa: {
    nombre: string;
    rut: string | null;
    giro: string | null;
    domicilio: string | null;
    telefono: string | null;
    email: string | null;
    sitioWeb: string | null;
    emailRrhh: string | null;
    organismo: { clave: string; sigla: string; nombre: string } | null;
    cajaCompensacion: string | null;
  };
}

/** Minúsculas y sin tildes, para que «peña» encuentre «Pena» y «PEÑA». */
const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function EmpresaPage() {
  const empresa = useCargaPortal<EmpresaDTO>("/api/portal/empresa", "No se pudieron cargar los datos de tu empresa.");
  const directorio = useCargaPortal<{ directorio: Persona[]; aviso?: string }>("/api/portal/empresa/directorio", "No se pudo cargar el directorio.");
  const [busqueda, setBusqueda] = useState("");

  const colegas = useMemo(() => directorio.datos?.directorio ?? [], [directorio.datos]);
  const filtrados = useMemo(() => {
    const q = normalizar(busqueda.trim());
    if (!q) return colegas;
    return colegas.filter((c) => normalizar(`${c.nombres} ${c.apellidos} ${c.cargo}`).includes(q));
  }, [colegas, busqueda]);

  if (empresa.cargandoSesion) return <CargandoPagina />;

  const e = empresa.datos?.empresa;
  const recargar = () => {
    void empresa.recargar();
    void directorio.recargar();
  };

  return (
    <PortalPagina
      titulo="Mi empresa"
      descripcion={e ? <>Datos de {e.nombre} y a quién llamar.</> : "Datos de tu empresa y a quién llamar."}
      volver={{ href: "/portal/mas", etiqueta: "Más" }}
      acciones={<BotonActualizar onClick={recargar} cargando={empresa.cargando || directorio.cargando} />}
    >
      <Seccion titulo="Tu empresa">
        {!e && (empresa.error ? <ErrorCarga mensaje={empresa.error} onReintentar={() => void empresa.recargar()} /> : <Esqueleto filas={1} alto={220} />)}
        {e && (
          <Lista>
            <dl className="divide-y divide-[var(--pt-border-subtle)]">
              <FilaDato etiqueta="Nombre" valor={e.nombre} />
              <FilaDato etiqueta="RUT" valor={e.rut} mono />
              <FilaDato etiqueta="Giro" valor={e.giro} />
              <FilaDato etiqueta="Dirección" valor={e.domicilio} />
              <FilaDato etiqueta="Teléfono" valor={e.telefono} mono />
              <FilaDato etiqueta="Correo" valor={e.email} />
              <FilaDato etiqueta="Mutual" valor={e.organismo ? `${e.organismo.sigla}` : null} vacio="No informada" />
              {e.cajaCompensacion && <FilaDato etiqueta="Caja de compensación" valor={e.cajaCompensacion} />}
            </dl>
          </Lista>
        )}
        {e?.sitioWeb && (
          <Lista>
            <FilaEnlace href={e.sitioWeb} externo titulo="Sitio web de la empresa" detalle={e.sitioWeb.replace(/^https?:\/\//, "").replace(/\/$/, "")} />
          </Lista>
        )}
      </Seccion>

      {e && (
        <Seccion titulo="¿A quién le pregunto?">
          <Lista>
            {e.emailRrhh ? (
              <FilaEnlace href={`mailto:${e.emailRrhh}`} icono={Mail} titulo="Recursos Humanos" detalle={e.emailRrhh} />
            ) : (
              <div className="px-4 py-4">
                <p className="text-[15px] font-semibold text-[var(--pt-text)]">Recursos Humanos</p>
                <p className="mt-0.5 text-[14px] text-[var(--pt-text-muted)]">
                  Tu empresa no ha informado un correo de contacto. Pregunta a tu jefatura directa.
                </p>
              </div>
            )}
            {e.telefono && (
              <FilaEnlace href={`tel:${marcarTelefono(e.telefono)}`} titulo="Llamar a la empresa" detalle={e.telefono} />
            )}
            <FilaEnlace href="/portal/accidente" icono={ShieldAlert} titulo="En caso de accidente" detalle="Qué hacer y a qué mutual llamar" />
          </Lista>
        </Seccion>
      )}

      <Seccion titulo={`Compañeros${directorio.datos && !directorio.datos.aviso ? ` (${colegas.length})` : ""}`}>
        {!directorio.datos && (directorio.error ? <ErrorCarga mensaje={directorio.error} onReintentar={() => void directorio.recargar()} /> : <Esqueleto filas={3} alto={84} />)}

        {directorio.datos?.aviso && <Aviso tono="alerta" titulo="Directorio no disponible">{directorio.datos.aviso}</Aviso>}

        {directorio.datos && !directorio.datos.aviso && colegas.length === 0 && (
          <Vacio titulo="Aún no hay compañeros en el directorio" texto="Aparecen aquí los trabajadores activos de tu empresa que tienen contacto registrado." />
        )}

        {colegas.length > 0 && (
          <>
            <CampoTexto
              etiqueta="Buscar compañero"
              type="search"
              placeholder="Nombre o cargo"
              value={busqueda}
              onChange={(ev) => setBusqueda(ev.target.value)}
            />
            {filtrados.length === 0 ? (
              <Vacio titulo="No encontramos a nadie con ese nombre" texto="Prueba con otra parte del nombre o con el cargo." />
            ) : (
              <ul className="divide-y divide-[var(--pt-border-subtle)] border border-[var(--pt-border)] bg-[var(--pt-surface)]">
                {filtrados.map((c) => (
                  <FilaPersona key={c.id} persona={c} />
                ))}
              </ul>
            )}
          </>
        )}
      </Seccion>
    </PortalPagina>
  );
}
