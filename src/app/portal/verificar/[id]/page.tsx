"use client";

/**
 * Verificación pública de una liquidación impresa.
 *
 * Es el destino del QR y del enlace impresos al pie del PDF. NO requiere
 * sesión: quien verifica puede ser un banco, un arrendador o un fiscalizador
 * que tiene el papel en la mano.
 *
 * Muestra deliberadamente poco: periodo, empresa, RUT enmascarado y si el
 * documento fue firmado. Nunca montos ni el nombre completo — el objetivo es
 * confirmar que el papel es auténtico, no publicar la remuneración de nadie.
 */
import React, { useCallback, useEffect, useState, Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import {
  ShieldCheck, ShieldX, ShieldAlert, Loader2, FileSearch, Info,
} from "lucide-react";

interface RespuestaVerificacion {
  encontrado: boolean;
  requiereCodigo?: boolean;
  valido?: boolean;
  integro?: boolean;
  mensaje?: string;
  aviso?: string;
  documento?: {
    periodo: string;
    empresa: string;
    rutTrabajador: string;
    emitidaEn: string | null;
    firmada: boolean;
    firmadaEn: string | null;
    codigoVerificacion: string;
  };
}

function VerificarInner() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const codigoUrl = searchParams.get("c") ?? "";

  const [codigo, setCodigo] = useState(codigoUrl);
  const [resultado, setResultado] = useState<RespuestaVerificacion | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const verificar = useCallback(
    async (codigoAUsar: string) => {
      if (!params?.id) return;
      setCargando(true);
      setError(null);
      try {
        const url = `/api/portal/verificar/${encodeURIComponent(params.id)}${
          codigoAUsar ? `?c=${encodeURIComponent(codigoAUsar)}` : ""
        }`;
        const res = await fetch(url);
        const cuerpo = (await res.json()) as RespuestaVerificacion & { error?: string };
        if (res.status === 429) {
          setError(cuerpo.error ?? "Demasiadas verificaciones seguidas. Inténtalo en un minuto.");
          setResultado(null);
          return;
        }
        setResultado(cuerpo);
      } catch {
        setError("No se pudo conectar con el servicio de verificación.");
      } finally {
        setCargando(false);
      }
    },
    [params?.id],
  );

  // Con el código en la URL (caso del QR) la verificación es automática.
  useEffect(() => {
    void verificar(codigoUrl);
  }, [verificar, codigoUrl]);

  const estado = (() => {
    if (!resultado) return null;
    if (!resultado.encontrado) return "inexistente" as const;
    if (resultado.requiereCodigo) return "requiere-codigo" as const;
    if (!resultado.valido) return "codigo-incorrecto" as const;
    if (!resultado.integro) return "alterado" as const;
    return "valido" as const;
  })();

  return (
    <div className="flex-1 p-5 md:p-8 max-w-lg mx-auto w-full space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-black font-sora text-[var(--text-primary)] tracking-tight">
          Verificación de documento
        </h2>
        <p className="text-[14px] text-[var(--text-secondary)] mt-1">
          Comprueba que una liquidación emitida por ObraPro no fue alterada.
        </p>
      </div>

      {cargando && (
        <div className="flex justify-center py-10">
          <Loader2 size={28} className="animate-spin text-[var(--primary)]" />
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-[13px] font-medium text-rose-700">
          {error}
        </div>
      )}

      {!cargando && estado === "valido" && resultado?.documento && (
        <TarjetaResultado
          tono="ok"
          icono={<ShieldCheck size={28} />}
          titulo="Documento auténtico"
          descripcion="El código coincide y los datos no han cambiado desde su emisión."
          documento={resultado.documento}
          aviso={resultado.aviso}
        />
      )}

      {!cargando && estado === "alterado" && resultado?.documento && (
        <TarjetaResultado
          tono="alerta"
          icono={<ShieldAlert size={28} />}
          titulo="Los datos no coinciden"
          descripcion="El documento existe, pero la información registrada cambió después de emitirlo. Pide a la empresa que emita el documento nuevamente."
          documento={resultado.documento}
          aviso={resultado.aviso}
        />
      )}

      {!cargando && estado === "codigo-incorrecto" && (
        <TarjetaSimple
          tono="alerta"
          icono={<ShieldX size={28} />}
          titulo="El código no corresponde"
          descripcion={resultado?.mensaje ?? "Revisa que el código esté copiado completo, tal como aparece al pie del PDF."}
        />
      )}

      {!cargando && estado === "inexistente" && (
        <TarjetaSimple
          tono="alerta"
          icono={<ShieldX size={28} />}
          titulo="Documento no encontrado"
          descripcion={resultado?.mensaje ?? "No existe un documento emitido con ese identificador."}
        />
      )}

      {!cargando && estado === "requiere-codigo" && (
        <TarjetaSimple
          tono="neutro"
          icono={<FileSearch size={28} />}
          titulo="Falta el código de verificación"
          descripcion={resultado?.mensaje ?? "Ingresa el código impreso al pie del documento."}
        />
      )}

      {/* Ingreso manual: sirve cuando el QR no se puede escanear o el enlace se
          copió sin el código. */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void verificar(codigo.trim().toUpperCase());
        }}
        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-4"
      >
        <label htmlFor="codigo" className="block text-[12px] font-bold uppercase tracking-wide text-[var(--text-primary)]">
          Código de verificación
        </label>
        <input
          id="codigo"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          placeholder="XXXX-XXXX-XXXX-XXXX"
          className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[14px] font-mono tracking-wider uppercase focus:outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 text-[var(--text-primary)]"
        />
        <button
          type="submit"
          disabled={cargando || !codigo.trim()}
          className="w-full bg-[var(--primary)] hover:bg-blue-600 text-[var(--pt-text)] rounded-xl py-3 text-[14px] font-bold transition-colors disabled:opacity-50"
        >
          Verificar
        </button>
      </form>
    </div>
  );
}

const TONOS = {
  ok: "border-emerald-200 bg-emerald-50 text-emerald-700",
  alerta: "border-amber-300 bg-[var(--pt-warn-soft)] text-amber-800",
  neutro: "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]",
} as const;

function TarjetaSimple({
  tono,
  icono,
  titulo,
  descripcion,
}: {
  tono: keyof typeof TONOS;
  icono: React.ReactNode;
  titulo: string;
  descripcion: string;
}) {
  return (
    <div className={`rounded-2xl border p-6 text-center ${TONOS[tono]}`}>
      <div className="flex justify-center mb-3">{icono}</div>
      <h3 className="text-[17px] font-black">{titulo}</h3>
      <p className="text-[13px] mt-2 leading-relaxed opacity-90">{descripcion}</p>
    </div>
  );
}

function TarjetaResultado({
  tono,
  icono,
  titulo,
  descripcion,
  documento,
  aviso,
}: {
  tono: keyof typeof TONOS;
  icono: React.ReactNode;
  titulo: string;
  descripcion: string;
  documento: NonNullable<RespuestaVerificacion["documento"]>;
  aviso?: string;
}) {
  const filas: [string, string][] = [
    ["Periodo", documento.periodo],
    ["Empresa emisora", documento.empresa],
    ["Trabajador", documento.rutTrabajador],
    [
      "Emitido el",
      documento.emitidaEn ? new Date(documento.emitidaEn).toLocaleDateString("es-CL") : "—",
    ],
    [
      "Recibido conforme",
      documento.firmada && documento.firmadaEn
        ? `Sí, el ${new Date(documento.firmadaEn).toLocaleDateString("es-CL")}`
        : "Aún no",
    ],
    ["Código", documento.codigoVerificacion],
  ];

  return (
    <div className="space-y-4">
      <div className={`rounded-2xl border p-6 text-center ${TONOS[tono]}`}>
        <div className="flex justify-center mb-3">{icono}</div>
        <h3 className="text-[17px] font-black">{titulo}</h3>
        <p className="text-[13px] mt-2 leading-relaxed opacity-90">{descripcion}</p>
      </div>

      <dl className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl divide-y divide-[var(--border-subtle)] overflow-hidden">
        {filas.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 px-5 py-3">
            <dt className="text-[13px] text-[var(--text-secondary)]">{k}</dt>
            <dd className="text-[13px] font-semibold text-[var(--text-primary)] text-right font-mono">{v}</dd>
          </div>
        ))}
      </dl>

      {aviso && (
        <div className="flex gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
          <Info size={16} className="text-[var(--text-muted)] shrink-0 mt-0.5" />
          <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">{aviso}</p>
        </div>
      )}
    </div>
  );
}

export default function VerificarPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center">
          <Loader2 size={28} className="animate-spin text-[var(--primary)]" />
        </div>
      }
    >
      <VerificarInner />
    </Suspense>
  );
}
