"use client";

/**
 * RAT — Registro de Actividades de Tratamiento (Ley 21.719).
 *
 * Vista de cumplimiento para RRHH: muestra qué datos trata la empresa, para
 * qué, con qué base legal, quién los recibe y por cuánto tiempo. Permite
 * exportarlo y —cuando falta algo que la ley exige— declararlo desde acá.
 *
 * La pantalla no calcula nada por su cuenta: el documento lo arma el servidor
 * con `construirRegistroActividades`, el mismo módulo que alimenta el CSV. Así
 * lo que se ve y lo que se descarga no pueden divergir.
 *
 * El RAT **no** reemplaza la revisión de un abogado. Ese aviso no es letra
 * chica defensiva: las bases de licitud son una lectura razonable del equipo y
 * una declaración formal ante la Agencia tiene consecuencias legales.
 */

import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import type { RegistroActividadesTratamiento } from "@/lib/domain/legal/rat";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Loader2,
  Lock,
  Printer,
  ShieldCheck,
} from "lucide-react";

type Formato = "csv" | "txt";

/** Los cuatro campos que la empresa declara y que el RAT exige. */
interface Declaracion {
  domicilio: string;
  emailContacto: string;
  dpoNombre: string;
  dpoEmail: string;
}

const DECLARACION_VACIA: Declaracion = {
  domicilio: "",
  emailContacto: "",
  dpoNombre: "",
  dpoEmail: "",
};

const ETIQUETAS: Record<
  keyof Declaracion,
  { label: string; ayuda: string; tipo: string }
> = {
  domicilio: {
    label: "Domicilio de la empresa",
    ayuda:
      "Casa matriz o domicilio legal donde el titular puede ejercer sus derechos.",
    tipo: "text",
  },
  emailContacto: {
    label: "Correo de contacto de datos",
    ayuda:
      "Buzón público para solicitudes de acceso, rectificación, cancelación u oposición.",
    tipo: "email",
  },
  dpoNombre: {
    label: "Delegado de Protección de Datos (DPO)",
    ayuda: "Nombre de la persona designada. La ley exige esta figura.",
    tipo: "text",
  },
  dpoEmail: {
    label: "Correo del DPO",
    ayuda:
      "Canal directo del delegado. No tiene que ser el mismo buzón de contacto.",
    tipo: "email",
  },
};

export default function RatPage() {
  const { user } = useAuth();

  const [rat, setRat] = useState<RegistroActividadesTratamiento | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const [declaracion, setDeclaracion] =
    useState<Declaracion>(DECLARACION_VACIA);
  const [guardando, setGuardando] = useState(false);

  const [exportando, setExportando] = useState<Formato | null>(null);

  const cargar = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setErrorCarga(null);
    try {
      const res = await authFetch("/api/rrhh/rat", { cache: "no-store" });
      if (!res.ok)
        throw new Error(await mensajeDeError(res, "No se pudo cargar el RAT."));
      const data = (await res.json()) as {
        rat: RegistroActividadesTratamiento;
      };
      setRat(data.rat);
      setDeclaracion({
        domicilio: data.rat.responsable.domicilio ?? "",
        emailContacto: data.rat.responsable.emailContacto ?? "",
        dpoNombre: data.rat.responsable.dpoNombre ?? "",
        dpoEmail: data.rat.responsable.dpoEmail ?? "",
      });
    } catch (err) {
      setErrorCarga(
        err instanceof Error ? err.message : "No se pudo cargar el RAT.",
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const guardarDeclaracion = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setGuardando(true);
      const res = await authFetch("/api/rrhh/rat", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(declaracion),
      });
      if (!res.ok)
        throw new Error(await mensajeDeError(res, "No se pudo guardar."));
      toast.success("Datos de declaración guardados.");
      await cargar();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo guardar.");
    } finally {
      setGuardando(false);
    }
  };

  /**
   * Descarga autenticada.
   *
   * No se usa un `<a href>` directo porque la ruta exige `Authorization:
   * Bearer`; mandar el token por query string lo dejaría en logs e historial.
   * Se descarga como blob y se libera la URL al terminar.
   */
  const descargar = async (formato: Formato) => {
    try {
      setExportando(formato);
      const res = await authFetch(`/api/rrhh/rat?formato=${formato}`, {
        cache: "no-store",
      });
      if (!res.ok)
        throw new Error(await mensajeDeError(res, "No se pudo exportar."));

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const disposicion = res.headers.get("Content-Disposition") ?? "";
      const nombre =
        /filename="([^"]+)"/.exec(disposicion)?.[1] ?? `rat.${formato}`;
      a.download = nombre;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`RAT exportado en ${formato.toUpperCase()}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo exportar.");
    } finally {
      setExportando(null);
    }
  };

  const copiarTexto = async () => {
    try {
      const res = await authFetch("/api/rrhh/rat?formato=txt", {
        cache: "no-store",
      });
      if (!res.ok)
        throw new Error(
          await mensajeDeError(res, "No se pudo generar el texto."),
        );
      await navigator.clipboard.writeText(await res.text());
      toast.success("RAT copiado al portapapeles.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo copiar.");
    }
  };

  const faltantes = rat?.faltantes ?? [];
  const listo = rat !== null && faltantes.length === 0;
  const sensibles =
    rat?.actividades.filter((a) => a.datosSensibles).length ?? 0;

  return (
    <div className="bg-[var(--bg-base)] text-[var(--text-primary)] pb-24 font-sans">
      <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
        <EncabezadoPagina
          seccion="Recursos humanos"
          icono={ShieldCheck}
          titulo="Registro de Actividades de Tratamiento"
          descripcion="Ley 21.719 — el RAT que la empresa debe poder acreditar ante la Agencia de Protección de Datos Personales. Se arma con el catálogo real de datos del sistema; lo que falta se declara explícitamente, no se inventa."
        />

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2
              size={24}
              className="animate-spin text-[var(--text-muted)]"
            />
          </div>
        ) : errorCarga ? (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-3 rounded-xl p-4 border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)] text-sm"
          >
            {errorCarga}
            <button
              onClick={() => void cargar()}
              className="ml-auto px-3 py-1.5 rounded-lg border border-[var(--border-default)] text-[var(--text-primary)] text-xs font-bold"
            >
              Reintentar
            </button>
          </div>
        ) : !rat ? (
          <p className="text-sm text-[var(--text-muted)]">Sin datos del RAT.</p>
        ) : (
          <>
            {/* Veredicto de presentabilidad */}
            <div
              className={`rounded-xl border p-4 mb-6 ${
                listo
                  ? "border-[color-mix(in_srgb,var(--status-success)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)]"
                  : "border-[color-mix(in_srgb,var(--status-warning)_35%,transparent)] bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)]"
              }`}
            >
              <div className="flex items-start gap-3">
                {listo ? (
                  <CheckCircle2
                    size={20}
                    className="text-[var(--status-success)] shrink-0 mt-0.5"
                  />
                ) : (
                  <AlertTriangle
                    size={20}
                    className="text-[var(--status-warning)] shrink-0 mt-0.5"
                  />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-bold">
                    {listo
                      ? "El RAT tiene todos los campos declarados."
                      : `Faltan ${faltantes.length} ${faltantes.length === 1 ? "campo" : "campos"} para poder presentarlo.`}
                  </p>
                  {!listo && (
                    <ul className="mt-2 space-y-1 text-xs text-[var(--text-secondary)] list-disc pl-4">
                      {faltantes.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                  )}
                  {!listo && (
                    <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                      El nombre y el RUT se editan en{" "}
                      <Link
                        href="/dashboard/empresa/perfil"
                        className="underline underline-offset-2 text-[var(--text-secondary)]"
                      >
                        Empresa › Perfil
                      </Link>
                      . Los demás campos, acá abajo.
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* KPIs */}
            <div className="grid grid-cols-2 @md:grid-cols-4 gap-3 mb-6">
              <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] block mb-1">
                  Actividades
                </span>
                <p className="text-2xl font-black">{rat.actividades.length}</p>
              </div>
              <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] block mb-1">
                  Con datos sensibles
                </span>
                <p className="text-2xl font-black">{sensibles}</p>
              </div>
              <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] block mb-1">
                  Versión
                </span>
                <p className="text-2xl font-black">{rat.version}</p>
              </div>
              <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] block mb-1">
                  Generado
                </span>
                <p className="text-sm font-bold mt-1">
                  {formatFechaCL(rat.generadoEn)}
                </p>
              </div>
            </div>

            {/* Exportación */}
            <div className="flex flex-wrap gap-2 mb-6">
              <button
                onClick={() => void descargar("csv")}
                disabled={exportando !== null}
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground,#fff)] px-4 py-2.5 text-sm font-bold disabled:opacity-60"
              >
                {exportando === "csv" ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Download size={15} />
                )}
                Descargar CSV
              </button>
              <button
                onClick={() => void descargar("txt")}
                disabled={exportando !== null}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-default)] px-4 py-2.5 text-sm font-bold disabled:opacity-60"
              >
                {exportando === "txt" ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <FileText size={15} />
                )}
                Descargar texto
              </button>
              <button
                onClick={() => void copiarTexto()}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-default)] px-4 py-2.5 text-sm font-bold"
              >
                <Copy size={15} />
                Copiar
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-default)] px-4 py-2.5 text-sm font-bold"
              >
                <Printer size={15} />
                Imprimir
              </button>
            </div>

            {/* Declaración de campos faltantes */}
            <form
              onSubmit={guardarDeclaracion}
              className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-4 @md:p-5 mb-6"
            >
              <div className="flex items-center gap-2 mb-1">
                <Lock size={15} className="text-[var(--text-muted)]" />
                <h2 className="text-sm font-bold">
                  Datos de la empresa responsable
                </h2>
              </div>
              <p className="text-xs text-[var(--text-muted)] mb-4">
                Se guardan en la ficha de la organización y quedan registrados
                en la bitácora de auditoría.
              </p>
              <div className="grid gap-4 @md:grid-cols-2">
                {(Object.keys(ETIQUETAS) as (keyof Declaracion)[]).map(
                  (campo) => (
                    <label key={campo} className="block">
                      <span className="block text-xs font-semibold mb-1">
                        {ETIQUETAS[campo].label}
                      </span>
                      <input
                        type={ETIQUETAS[campo].tipo}
                        value={declaracion[campo]}
                        onChange={(e) =>
                          setDeclaracion((prev) => ({
                            ...prev,
                            [campo]: e.target.value,
                          }))
                        }
                        className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg py-2 px-3 text-sm focus:outline-none focus:border-[var(--primary)]"
                        placeholder={
                          campo.startsWith("dpo") ? "Requerido por ley" : ""
                        }
                      />
                      <span className="block text-[11px] text-[var(--text-muted)] mt-1">
                        {ETIQUETAS[campo].ayuda}
                      </span>
                    </label>
                  ),
                )}
              </div>
              <div className="flex justify-end mt-4">
                <button
                  type="submit"
                  disabled={guardando}
                  className="inline-flex items-center gap-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground,#fff)] px-4 py-2.5 text-sm font-bold disabled:opacity-60"
                >
                  {guardando && <Loader2 size={15} className="animate-spin" />}
                  Guardar declaración
                </button>
              </div>
            </form>

            {/* Actividades */}
            <div className="space-y-3">
              {rat.actividades.map((a) => (
                <article
                  key={a.categoria}
                  className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-4 @md:p-5"
                >
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className="text-[11px] font-black text-[var(--text-muted)]">
                      {String(a.numero).padStart(2, "0")}
                    </span>
                    <h3 className="text-sm font-bold">{a.actividad}</h3>
                    {a.datosSensibles && (
                      <span className="text-[10px] font-bold uppercase tracking-wider rounded-full px-2 py-0.5 border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)]">
                        Dato sensible
                      </span>
                    )}
                  </div>

                  <dl className="grid gap-x-6 gap-y-3 @md:grid-cols-2 text-xs">
                    <div>
                      <dt className="font-bold uppercase tracking-wider text-[10px] text-[var(--text-muted)] mb-0.5">
                        Finalidad
                      </dt>
                      <dd className="text-[var(--text-secondary)] leading-relaxed">
                        {a.finalidad}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-bold uppercase tracking-wider text-[10px] text-[var(--text-muted)] mb-0.5">
                        Base de licitud
                      </dt>
                      <dd className="text-[var(--text-secondary)] leading-relaxed">
                        {a.baseLicitud}
                        <span className="block text-[11px] text-[var(--text-muted)] mt-0.5">
                          {a.fundamentoLegal}
                        </span>
                      </dd>
                    </div>
                    <div>
                      <dt className="font-bold uppercase tracking-wider text-[10px] text-[var(--text-muted)] mb-0.5">
                        Datos tratados
                      </dt>
                      <dd className="text-[var(--text-secondary)] leading-relaxed">
                        {a.datos}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-bold uppercase tracking-wider text-[10px] text-[var(--text-muted)] mb-0.5">
                        Destinatarios
                      </dt>
                      <dd className="text-[var(--text-secondary)] leading-relaxed">
                        {a.destinatarios.length > 0
                          ? a.destinatarios.join(" · ")
                          : "Sin destinatarios externos."}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-bold uppercase tracking-wider text-[10px] text-[var(--text-muted)] mb-0.5">
                        Conservación
                      </dt>
                      <dd className="text-[var(--text-secondary)] leading-relaxed">
                        {a.conservacion}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-bold uppercase tracking-wider text-[10px] text-[var(--text-muted)] mb-0.5">
                        Transferencia internacional
                      </dt>
                      <dd className="text-[var(--text-secondary)] leading-relaxed">
                        {a.transferenciaInternacional}
                      </dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>

            {/* Encargado y subencargados */}
            <div className="mt-6 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-4 @md:p-5">
              <h2 className="text-sm font-bold mb-1">
                Encargado del tratamiento
              </h2>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {rat.encargado.nombre} — {rat.encargado.rol}
              </p>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mt-4 mb-1">
                Subencargados
              </p>
              <ul className="text-xs text-[var(--text-secondary)] space-y-1 list-disc pl-4">
                {rat.encargado.subencargados.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>

            {/* Advertencia legal */}
            <div className="mt-6 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle
                  size={18}
                  className="text-[var(--status-warning)] shrink-0 mt-0.5"
                />
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {rat.advertencia}
                </p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
