"use client";

/**
 * Verificación pública de un documento impreso (liquidación o contrato).
 *
 * Es el destino del QR y del enlace impresos al pie del PDF. NO requiere
 * sesión: quien verifica puede ser un banco, un arrendador o un fiscalizador
 * que tiene el papel en la mano.
 *
 * Muestra deliberadamente poco: periodo, empresa, RUT enmascarado y si el
 * documento fue firmado. Nunca montos ni el nombre completo — el objetivo es
 * confirmar que el papel es auténtico, no publicar la remuneración de nadie.
 */

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { Aviso, Boton, CargandoPagina, Esqueleto, FilaDato, Lista, PortalPagina, Seccion } from "@/components/portal/ui";
import { CampoTexto } from "@/components/portal/perfil/CampoTexto";
import { fechaLarga, periodoLargo } from "@/lib/portal/fechas";
import { interpretarRespuesta, type RespuestaVerificacion } from "@/lib/portal/documentos/verificacion";

const NOMBRE_TIPO = {
  liquidacion: "Liquidación de sueldo",
  contrato: "Contrato de trabajo",
  carta162: "Carta de aviso de término (art. 162)",
  anexo: "Anexo de contrato",
} as const;

/** Tipos que el QR trae en `t` y que la API sabe verificar. */
const TIPOS_CON_PARAMETRO: readonly string[] = ["contrato", "carta162", "anexo"];

/** Pide la verificación a la API. Devuelve la respuesta o el mensaje de error que verá la persona. */
async function consultar(id: string, codigo: string, tipo: string): Promise<{ resultado: RespuestaVerificacion } | { error: string }> {
  try {
    const consulta = new URLSearchParams();
    if (codigo) consulta.set("c", codigo);
    if (TIPOS_CON_PARAMETRO.includes(tipo)) consulta.set("t", tipo);
    const texto = consulta.toString();
    const res = await fetch(`/api/portal/verificar/${encodeURIComponent(id)}${texto ? `?${texto}` : ""}`);
    const cuerpo = (await res.json()) as RespuestaVerificacion & { error?: string };
    // Un fallo del servidor no es «documento no encontrado».
    if (!res.ok && typeof cuerpo.encontrado !== "boolean") return { error: cuerpo.error ?? "No pudimos verificar ahora. Inténtalo de nuevo." };
    if (res.status === 429) return { error: cuerpo.error ?? "Demasiadas verificaciones seguidas. Inténtalo en un minuto." };
    return { resultado: cuerpo };
  } catch {
    return { error: "No pudimos conectar con el servicio de verificación. Revisa tu conexión." };
  }
}

function VerificarInner() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const codigoUrl = searchParams.get("c") ?? "";
  const tipoUrl = searchParams.get("t") ?? "";
  const id = params?.id ?? "";

  const [codigo, setCodigo] = useState(codigoUrl);
  const [resultado, setResultado] = useState<RespuestaVerificacion | null>(null);
  // Con el código en la URL (caso del QR) la verificación arranca sola.
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const aplicar = useCallback((r: { resultado: RespuestaVerificacion } | { error: string }) => {
    if ("error" in r) {
      setError(r.error);
      setResultado(null);
    } else {
      setError(null);
      setResultado(r.resultado);
    }
    setCargando(false);
  }, []);

  useEffect(() => {
    let vigente = true;
    void consultar(id, codigoUrl, tipoUrl).then((r) => {
      if (vigente) aplicar(r);
    });
    return () => {
      vigente = false;
    };
  }, [id, codigoUrl, tipoUrl, aplicar]);

  const verificarManual = async (codigoEscrito: string) => {
    setCargando(true);
    aplicar(await consultar(id, codigoEscrito, tipoUrl));
  };

  const estado = interpretarRespuesta(resultado);
  const doc = resultado?.documento;

  return (
    <PortalPagina titulo="Verificar un documento" descripcion="Comprueba que una liquidación o un contrato emitido por ObraPro es auténtico.">
      {cargando && <Esqueleto filas={1} alto={96} />}

      {error && !cargando && <Aviso tono="peligro" titulo="No se pudo verificar">{error}</Aviso>}

      {!cargando && estado === "valido" && (
        <Aviso tono="ok" titulo="Documento auténtico">
          El código coincide y los datos no han cambiado desde que se emitió.
        </Aviso>
      )}
      {!cargando && estado === "valido-sin-integridad" && (
        <Aviso tono="info" titulo="El código corresponde a un documento emitido">
          Es un código que ObraPro generó para este documento. No se comprobó que su contenido siga igual: compara los datos de abajo con el papel.
        </Aviso>
      )}
      {!cargando && estado === "alterado" && (
        <Aviso tono="alerta" titulo="Los datos no coinciden">
          El documento existe, pero la información registrada cambió después de emitirlo. Pide a la empresa que lo emita de nuevo.
        </Aviso>
      )}
      {!cargando && estado === "codigo-incorrecto" && (
        <Aviso tono="alerta" titulo="El código no corresponde">
          {resultado?.mensaje ?? "Revisa que el código esté copiado completo, tal como aparece al pie del PDF."}
        </Aviso>
      )}
      {!cargando && estado === "inexistente" && (
        <Aviso tono="peligro" titulo="Documento no encontrado">
          {resultado?.mensaje ?? "No existe un documento emitido con ese identificador."}
        </Aviso>
      )}
      {!cargando && estado === "requiere-codigo" && (
        <Aviso tono="info" titulo="Falta el código de verificación">
          {resultado?.mensaje ?? "Escribe el código impreso al pie del documento."}
        </Aviso>
      )}

      {!cargando && doc && (estado === "valido" || estado === "valido-sin-integridad" || estado === "alterado") && (
        <Seccion titulo="Datos del documento">
          <Lista>
            <dl className="divide-y divide-[var(--pt-border-subtle)]">
              <FilaDato etiqueta="Documento" valor={NOMBRE_TIPO[doc.tipo ?? "liquidacion"]} />
              {doc.periodo && <FilaDato etiqueta="Periodo" valor={periodoLargo(doc.periodo, doc.periodo)} />}
              <FilaDato etiqueta="Empresa que lo emitió" valor={doc.empresa} />
              <FilaDato etiqueta="Trabajador (RUT)" valor={doc.rutTrabajador} mono />
              <FilaDato etiqueta="Emitido el" valor={fechaLarga(doc.emitidaEn, "")} vacio="Sin fecha registrada" />
              <FilaDato
                etiqueta={doc.tipo && doc.tipo !== "liquidacion" ? "Firmado por el trabajador" : "Recibido conforme"}
                valor={doc.firmada ? `Sí${doc.firmadaEn ? `, el ${fechaLarga(doc.firmadaEn)}` : ""}` : "Aún no"}
              />
              <FilaDato etiqueta="Código" valor={doc.codigoVerificacion} mono />
            </dl>
          </Lista>
        </Seccion>
      )}

      {resultado?.aviso && !cargando && doc && <p className="text-[13px] leading-relaxed text-[var(--pt-text-muted)]">{resultado.aviso}</p>}

      {/* Ingreso manual: sirve cuando el QR no se puede escanear o el enlace se copió sin el código. */}
      <Seccion titulo="Escribir el código">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void verificarManual(codigo.trim().toUpperCase());
          }}
          className="flex flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4"
        >
          <CampoTexto
            etiqueta="Código de verificación"
            ayuda="Está impreso al pie del documento, junto al código QR."
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            placeholder="XXXX-XXXX-XXXX-XXXX"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            className="font-mono uppercase"
          />
          <Boton type="submit" completo cargando={cargando} disabled={!codigo.trim()}>
            Verificar
          </Boton>
        </form>
      </Seccion>
    </PortalPagina>
  );
}

export default function VerificarPage() {
  return (
    <Suspense fallback={<CargandoPagina />}>
      <VerificarInner />
    </Suspense>
  );
}
