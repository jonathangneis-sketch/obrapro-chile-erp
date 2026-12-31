"use client";

/**
 * Verificación pública de un registro sellado. Comprueba dos cosas distintas:
 * que lo guardado no cambió (servidor) y que el PDF que alguien tiene es el
 * original (en este navegador: el archivo no se sube a ninguna parte).
 */
import React, { useCallback, useEffect, useState } from "react";
import { Aviso, Boton, Esqueleto, FilaDato, Lista, PortalPagina, Seccion } from "@/components/portal/ui";
import { CampoTexto } from "@/components/portal/perfil/CampoTexto";
import { ETIQUETA_TIPO_SESION, type TipoSesionFirma } from "@/lib/domain/prevencion/firma/tipos";
import { formatFechaCL, formatFechaHoraChile } from "@/lib/formato";

interface Datos {
  tipo: TipoSesionFirma; titulo: string; empresa: string; obra: string; fecha: string; cerradoEn: string; codigo: string;
  pdfSha256: string; firmas: { rut: string; en: string }[]; negativas: number; desconocidas: number; faltantes: number;
}
type Respuesta = { encontrado: boolean; valido?: boolean; integro?: boolean; registro?: Datos };

async function sha256Hex(archivo: File): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", await archivo.arrayBuffer());
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function VerificarRegistro({ id, codigoInicial }: { id: string; codigoInicial: string }) {
  const [codigo, setCodigo] = useState(codigoInicial);
  const [respuesta, setRespuesta] = useState<Respuesta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pdf, setPdf] = useState<"igual" | "distinto" | "ilegible" | null>(null);

  const consultar = useCallback(async (c: string): Promise<void> => {
    try {
      const res = await fetch(`/api/verificar-registro/${encodeURIComponent(id)}?c=${encodeURIComponent(c)}`, { cache: "no-store" });
      const datos = (await res.json()) as Respuesta & { error?: string };
      if (typeof datos.encontrado !== "boolean") return setError(datos.error ?? "No pudimos verificar ahora. Inténtalo de nuevo.");
      setError(null);
      setRespuesta(datos);
    } catch {
      setError("No hay conexión. Inténtalo de nuevo.");
    }
  }, [id]);
  useEffect(() => { void consultar(codigoInicial); }, [consultar, codigoInicial]);

  const r = respuesta?.registro;
  const comprobar = async (archivo: File | undefined) => {
    if (!archivo || !r) return setPdf(null);
    try {
      setPdf((await sha256Hex(archivo)) === r.pdfSha256 ? "igual" : "distinto");
    } catch {
      setPdf("ilegible");
    }
  };

  return (
    <PortalPagina titulo="Verificar un registro firmado" descripcion="Comprueba que un registro de prevención emitido por ObraPro es auténtico.">
      {!respuesta && !error && <Esqueleto filas={2} alto={72} />}
      {error && <Aviso tono="peligro" titulo={error} accion={<Boton variante="secundario" onClick={() => void consultar(codigo)}>Reintentar</Boton>} />}
      {respuesta && !respuesta.encontrado && <Aviso tono="peligro" titulo="No existe un registro cerrado con este enlace" />}
      {respuesta?.encontrado && !respuesta.valido && (
        <Aviso tono="alerta" titulo="Escribe el código impreso en el documento">Está en el recuadro de verificación, al final del PDF.</Aviso>
      )}
      {r && (respuesta?.integro
        ? <Aviso tono="ok" titulo="Registro auténtico">Lo guardado no ha cambiado desde que se cerró.</Aviso>
        : <Aviso tono="peligro" titulo="El registro cambió después de cerrarse">No lo uses como respaldo. Pide una explicación a la empresa.</Aviso>)}

      {respuesta?.encontrado && !respuesta.valido && (
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void consultar(codigo); }}>
          <CampoTexto etiqueta="Código de verificación" autoComplete="off" value={codigo} onChange={(e) => setCodigo(e.target.value)} />
          <Boton type="submit" completo>Verificar</Boton>
        </form>
      )}

      {r && (
        <>
          <Seccion titulo="Comprueba tu PDF">
            <CampoTexto etiqueta="Elige el archivo que recibiste" ayuda="Se revisa en este equipo; no se sube a ninguna parte." type="file" accept="application/pdf" onChange={(e) => void comprobar(e.target.files?.[0])} />
            <div aria-live="polite">
              {pdf === "igual" && <Aviso tono="ok" titulo="Es el PDF original, sin cambios" />}
              {pdf === "distinto" && <Aviso tono="peligro" titulo="Este archivo no es el PDF que se selló">Fue modificado o es otro documento. La constancia individual que llega por correo también aparece como distinta: el PDF sellado es el registro completo.</Aviso>}
              {pdf === "ilegible" && <Aviso tono="alerta" titulo="No pudimos leer el archivo" />}
            </div>
          </Seccion>
          <Seccion titulo="Datos del registro">
            <Lista>
              <dl className="divide-y divide-[var(--pt-border-subtle)]">
                <FilaDato etiqueta="Registro" valor={ETIQUETA_TIPO_SESION[r.tipo]} />
                <FilaDato etiqueta="Tema" valor={r.titulo} />
                <FilaDato etiqueta="Empresa" valor={r.empresa} />
                <FilaDato etiqueta="Obra" valor={r.obra} />
                <FilaDato etiqueta="Fecha" valor={formatFechaCL(r.fecha)} />
                <FilaDato etiqueta="Cerrado el" valor={formatFechaHoraChile(r.cerradoEn)} />
                <FilaDato etiqueta="Código" valor={r.codigo} mono />
                <FilaDato etiqueta="No quisieron firmar" valor={String(r.negativas)} />
                <FilaDato etiqueta="Dicen que la firma no es suya" valor={String(r.desconocidas)} />
                <FilaDato etiqueta="Esperadas que no firmaron" valor={String(r.faltantes)} />
              </dl>
            </Lista>
          </Seccion>
          <Seccion titulo={`Firmas: ${r.firmas.length}`}>
            <Lista>
              <dl className="divide-y divide-[var(--pt-border-subtle)]">
                {r.firmas.map((f) => <FilaDato key={f.rut + f.en} etiqueta={f.rut} valor={formatFechaHoraChile(f.en)} />)}
              </dl>
            </Lista>
          </Seccion>
          <p className="text-[13px] text-[var(--pt-text-muted)]">Esto confirma lo que ObraPro guardó. No es una validación de la Dirección del Trabajo ni de otra autoridad.</p>
        </>
      )}
    </PortalPagina>
  );
}
