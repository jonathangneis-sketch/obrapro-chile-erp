"use client";

/**
 * MIS DATOS PERSONALES — derechos de Acceso y Portabilidad (Ley 21.719).
 *
 * La política de privacidad de ObraPro promete al trabajador cinco derechos
 * ARCOP. Hasta ahora solo Cancelación tenía una puerta real. Ésta es la de
 * Acceso ("qué guardan de mí, para qué y por cuánto tiempo") y la de
 * Portabilidad (llevárselo en un archivo).
 *
 * Dos decisiones de presentación que no son estéticas:
 *
 *   · Se muestran también los campos VACÍOS. Que un dato no se tenga es parte
 *     de lo que el titular tiene derecho a saber; ocultarlos daría a entender
 *     que la lista de lo que se trata es más corta de lo que es.
 *   · Cada bloque lleva su base legal y su plazo de conservación a la vista. Un
 *     listado de datos sin el "por qué podemos tenerlos" no es acceso, es un
 *     volcado.
 */

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ShieldCheck, Download, ArrowLeft, AlertCircle, RefreshCw, Lock, FileText,
} from "lucide-react";
import { usePortalSession } from "@/hooks/usePortalSession";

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
  registrosAsociados: { liquidacionesEmitidas: number; diasFeriadoUsados: number };
}

function textoValor(valor: CampoDTO["valor"]): string {
  if (valor === null) return "—";
  if (typeof valor === "boolean") return valor ? "Sí" : "No";
  return String(valor);
}

export default function MisDatosPage() {
  const router = useRouter();
  const { user, authFetch, salir } = usePortalSession();
  const [datos, setDatos] = useState<MisDatosDTO | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const res = await authFetch("/api/portal/mis-datos");
      if (res.status === 401) {
        await salir();
        router.replace("/portal/login");
        return;
      }
      if (!res.ok) throw new Error("No se pudo reunir tu información.");
      setDatos(await res.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo reunir tu información.");
    } finally {
      setCargando(false);
    }
  }, [authFetch, salir, router]);

  useEffect(() => {
    if (user) void cargar();
  }, [user, cargar]);

  /**
   * Portabilidad: el mismo payload que se muestra, entregado como archivo.
   * La ley pide "formato estructurado, de uso común y lectura mecánica" — JSON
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
    <div className="min-h-screen pb-28" style={{ background: "var(--pt-bg)" }}>
      <header
        className="px-5 pt-6 pb-5 border-b"
        style={{ borderColor: "var(--pt-border)" }}
      >
        <Link
          href="/portal/mas"
          className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest mb-4 opacity-70"
          style={{ color: "var(--pt-text)" }}
        >
          <ArrowLeft size={14} /> Volver
        </Link>
        <div className="flex items-start gap-3">
          <ShieldCheck size={26} style={{ color: "var(--pt-accent)" }} />
          <div>
            <h1
              className="text-xl font-black uppercase tracking-tight"
              style={{ color: "var(--pt-text)" }}
            >
              Mis datos personales
            </h1>
            <p className="text-[13px] mt-1 opacity-75" style={{ color: "var(--pt-text)" }}>
              Todo lo que el sistema guarda sobre ti, para qué se usa y por cuánto
              tiempo se conserva.
            </p>
          </div>
        </div>
      </header>

      {cargando && (
        <div className="flex items-center gap-3 px-5 py-10 opacity-70" style={{ color: "var(--pt-text)" }}>
          <RefreshCw size={16} className="animate-spin" />
          <span className="text-sm">Reuniendo tu información…</span>
        </div>
      )}

      {error && !cargando && (
        <div className="mx-5 mt-6 p-4 rounded-2xl flex items-start gap-3"
             style={{ background: "var(--pt-danger-soft)", color: "var(--pt-danger)" }}>
          <AlertCircle size={18} />
          <div className="text-sm">
            <p className="font-bold">{error}</p>
            <button onClick={() => void cargar()} className="underline mt-1">
              Reintentar
            </button>
          </div>
        </div>
      )}

      {datos && !cargando && (
        <div className="px-5 py-6 space-y-5">
          {/* Quién responde por estos datos */}
          <section
            className="rounded-2xl p-4 border"
            style={{ borderColor: "var(--pt-border)", background: "var(--pt-accent-soft)" }}
          >
            <h2
              className="text-[11px] font-black uppercase tracking-widest mb-2"
              style={{ color: "var(--pt-accent)" }}
            >
              Quién responde por tus datos
            </h2>
            <p className="text-[13px] leading-relaxed" style={{ color: "var(--pt-text)" }}>
              <strong>{datos.responsableDelTratamiento.nombre ?? "Tu empleador"}</strong>{" "}
              es el Responsable del Tratamiento: decide qué datos se registran y
              resuelve las solicitudes de corrección. <strong>{datos.encargadoDelTratamiento}</strong>{" "}
              actúa como Encargado, proveyendo la plataforma.
            </p>
            <p className="text-[11px] mt-2 opacity-70" style={{ color: "var(--pt-text)" }}>
              {datos.marcoLegal}
            </p>
          </section>

          {/* Portabilidad */}
          <button
            onClick={descargar}
            className="w-full flex items-center justify-center gap-2 rounded-2xl py-3.5 font-bold text-sm uppercase tracking-wide"
            style={{ background: "var(--pt-accent)", color: "var(--pt-bg)" }}
          >
            <Download size={17} /> Descargar todos mis datos
          </button>
          <p className="text-[11px] -mt-2 opacity-65 text-center" style={{ color: "var(--pt-text)" }}>
            Archivo estructurado de lectura mecánica, para llevártelo donde quieras.
          </p>

          {/* Categorías */}
          {datos.categorias.map((cat) => (
            <section
              key={cat.categoria}
              className="rounded-2xl border overflow-hidden"
              style={{ borderColor: "var(--pt-border)" }}
            >
              <div className="px-4 pt-4 pb-3">
                <div className="flex items-center justify-between gap-3">
                  <h3
                    className="text-sm font-black uppercase tracking-wide"
                    style={{ color: "var(--pt-text)" }}
                  >
                    {cat.titulo}
                  </h3>
                  {cat.sensible && (
                    <span
                      className="inline-flex items-center gap-1 text-[9.5px] font-black uppercase tracking-widest px-2 py-1 rounded-md"
                      style={{ background: "var(--pt-danger-soft)", color: "var(--pt-danger)" }}
                    >
                      <Lock size={10} /> Dato sensible
                    </span>
                  )}
                </div>
                <p className="text-[12px] mt-1.5 leading-relaxed opacity-80" style={{ color: "var(--pt-text)" }}>
                  {cat.finalidad}
                </p>
                <dl className="mt-3 grid gap-1 text-[11px] opacity-70" style={{ color: "var(--pt-text)" }}>
                  <div><dt className="inline font-bold">Base legal: </dt><dd className="inline">{cat.baseLegal}</dd></div>
                  <div><dt className="inline font-bold">Norma: </dt><dd className="inline">{cat.fundamento}</dd></div>
                  <div><dt className="inline font-bold">Conservación: </dt><dd className="inline">{cat.conservacion}</dd></div>
                </dl>
              </div>

              {cat.campos.length > 0 && (
                <ul className="border-t" style={{ borderColor: "var(--pt-border)" }}>
                  {cat.campos.map((c) => (
                    <li
                      key={c.campo}
                      className="flex items-start justify-between gap-4 px-4 py-2.5 border-b last:border-b-0 text-[13px]"
                      style={{ borderColor: "var(--pt-border)", color: "var(--pt-text)" }}
                    >
                      <span className="opacity-70">{c.campo}</span>
                      <span
                        className="font-semibold text-right"
                        style={{ opacity: c.valor === null ? 0.4 : 1 }}
                      >
                        {textoValor(c.valor)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          {/* Registros asociados */}
          <section
            className="rounded-2xl border p-4"
            style={{ borderColor: "var(--pt-border)" }}
          >
            <h3
              className="text-sm font-black uppercase tracking-wide mb-3 flex items-center gap-2"
              style={{ color: "var(--pt-text)" }}
            >
              <FileText size={15} /> Registros asociados
            </h3>
            <ul className="space-y-2 text-[13px]" style={{ color: "var(--pt-text)" }}>
              <li className="flex justify-between">
                <span className="opacity-70">Liquidaciones emitidas</span>
                <span className="font-semibold">{datos.registrosAsociados.liquidacionesEmitidas}</span>
              </li>
              <li className="flex justify-between">
                <span className="opacity-70">Días de feriado usados</span>
                <span className="font-semibold">{datos.registrosAsociados.diasFeriadoUsados}</span>
              </li>
            </ul>
          </section>

          <p className="text-[11px] leading-relaxed opacity-60 px-1" style={{ color: "var(--pt-text)" }}>
            ¿Hay algo incorrecto o no quieres que se siga tratando un dato? La decisión
            es de tu empleador, que es el Responsable del Tratamiento — puedes pedirla
            desde{" "}
            <Link href="/portal/derechos-arcop" className="underline font-semibold">
              Corrección u oposición
            </Link>
            . Información generada el{" "}
            {new Date(datos.generadoEn).toLocaleDateString("es-CL")}.
          </p>
        </div>
      )}
    </div>
  );
}
