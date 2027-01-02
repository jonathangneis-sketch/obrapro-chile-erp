"use client";

/**
 * Canal interno de denuncias Ley Karín (Ley 21.643).
 *
 * ⚠ REESCRITO 28-ago-2026 — la versión anterior era una maqueta con forma de
 * trámite legal. El `onSubmit` hacía `toast.success("Denuncia enviada de forma
 * segura")` y `setSubmitted(true)`; ni un fetch, ni un repositorio. La pantalla
 * de confirmación aseguraba que la denuncia quedaba ingresada bajo el folio
 * `#LK-2026-089` —escrito literalmente en el JSX, el mismo número para toda
 * denuncia de toda empresa— y que el comité tenía 30 días hábiles.
 *
 * Un trabajador escribía el relato de un acoso y no llegaba a ninguna parte.
 * La Ley 21.643 obliga al empleador a investigar o remitir a la Dirección del
 * Trabajo en 3 días hábiles: el sistema dejaba a la empresa incumpliendo sin
 * saberlo, y al trabajador creyendo que había denunciado.
 *
 * Ahora usa `createDenunciaAction`, el mismo camino del canal público
 * (`/denuncia-karin`), que sí escribía correctamente. El código de seguimiento
 * que se muestra es el que devuelve el servidor.
 *
 * Los campos del denunciado se separaron de los del denunciante: la versión
 * anterior solo pedía los datos de quien denuncia, y sin identificar al
 * denunciado la denuncia no se puede investigar.
 */

import React, { useCallback, useEffect, useState } from "react";
import { ShieldAlert, Send, Lock, CheckCircle2, Copy, Loader2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { createDenunciaAction } from "@/app/actions/leyKarinActions";
import { projectApplicationService } from "@/lib/services/projectApplicationService";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { BandejaDenunciasKarin } from "@/components/rrhh/BandejaDenunciasKarin";
import type { DenunciaKarin } from "@/types/rrhh/compliance";
import { B2BButton } from "@/components/b2b/B2BButton";

const TIPOS: { valor: DenunciaKarin["tipo"]; etiqueta: string }[] = [
  { valor: "acoso_laboral", etiqueta: "Acoso Laboral" },
  { valor: "acoso_sexual", etiqueta: "Acoso Sexual" },
  { valor: "violencia_trabajo", etiqueta: "Violencia en el Trabajo" },
];

const ESTADO_INICIAL = {
  tipo: "acoso_laboral" as DenunciaKarin["tipo"],
  denuncianteNombre: "",
  denuncianteRut: "",
  denuncianteCargo: "",
  obra: "",
  denunciadoNombre: "",
  denunciadoCargo: "",
  descripcion: "",
  testigos: "",
};

const CAMPO =
  "w-full px-4 py-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl focus:border-[var(--status-info)] outline-none transition-colors";

export default function LeyKarinPage() {
  const { user, sesion } = useAuth();
  const organizacionId = sesion?.organizationId;

  // Misma lista que la API (`/api/rrhh/ley-karin`): la API es quien realmente protege el dato.
  const puedeInstruir = ["SUPER_ADMIN", "ADMIN", "RRHH"].includes(sesion?.rolAplicacion ?? "");
  const [vista, setVista] = useState<"denunciar" | "bandeja">("denunciar");
  const [anonima, setAnonima] = useState(false);
  const [form, setForm] = useState(ESTADO_INICIAL);
  const [enviando, setEnviando] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [obras, setObras] = useState<{ id: string; nombre: string }[]>([]);

  const set = <K extends keyof typeof ESTADO_INICIAL>(k: K, v: (typeof ESTADO_INICIAL)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  // Las obras salen del proyecto real de la organización. Antes el desplegable
  // ofrecía "Edificio Costanera" y "Parque Bicentenario" fijos, que no son
  // obras de nadie.
  const cargarObras = useCallback(async () => {
    if (!organizacionId) return;
    try {
      const proyectos = await projectApplicationService.listByOrganization(organizacionId);
      setObras(proyectos.map((p) => ({ id: p.id, nombre: p.nombre })));
    } catch {
      setObras([]);
    }
  }, [organizacionId]);

  useEffect(() => {
    void cargarObras();
  }, [cargarObras]);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizacionId) {
      toast.error("No pudimos identificar tu empresa. Vuelve a iniciar sesión.");
      return;
    }
    if (form.descripcion.trim().length < 40) {
      toast.error("Describe los hechos con más detalle: qué ocurrió, cuándo y quiénes estaban.");
      return;
    }
    if (!form.denunciadoNombre.trim()) {
      toast.error("Indica a quién denuncias. Sin ese dato la denuncia no se puede investigar.");
      return;
    }

    setEnviando(true);
    try {
      // Aunque la denuncia sea anónima se envía el token: el servidor resuelve
      // la organización desde el claim, nunca desde el formulario.
      const idToken = user ? await user.getIdToken() : null;

      // Los datos del denunciante van dentro del relato cuando se identifica:
      // el contrato de datos guarda `denuncianteId` (el uid), no su ficha.
      const encabezado = anonima
        ? ""
        : `Denunciante: ${form.denuncianteNombre} · RUT ${form.denuncianteRut}` +
          `${form.denuncianteCargo ? ` · ${form.denuncianteCargo}` : ""}` +
          `${form.obra ? ` · Obra: ${form.obra}` : ""}\n\n`;

      const folio = await createDenunciaAction(idToken, {
        organizacionId,
        tipo: form.tipo,
        anonima,
        denunciadoNombre: form.denunciadoNombre.trim(),
        denunciadoCargo: form.denunciadoCargo.trim(),
        descripcion: encabezado + form.descripcion.trim(),
        testigos: form.testigos.split(",").map((t) => t.trim()).filter(Boolean),
        evidenciaUrls: [],
      });

      setToken(folio);
      setForm(ESTADO_INICIAL);
    } catch (error) {
      console.error("Error creando denuncia Ley Karín:", error);
      toast.error("No se pudo registrar la denuncia. Inténtalo de nuevo o acude directamente a la Dirección del Trabajo.");
    } finally {
      setEnviando(false);
    }
  };

  if (token) {
    return (
      <div className="flex flex-col gap-8 p-4 @md:p-6 @3xl:p-8 min-h-[50dvh] bg-[var(--bg-base)] items-center justify-center">
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-3xl p-6 @md:p-10 @3xl:p-12 max-w-lg w-full text-center shadow-xl">
          <div className="w-20 h-20 bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)] text-[var(--status-success)] rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 size={40} />
          </div>
          <h2 className="text-titulo font-black text-[var(--text-primary)] mb-4 tracking-tight">
            Denuncia registrada
          </h2>
          <p className="text-[var(--text-muted)] mb-6 leading-relaxed">
            Guarda este código. Es la única forma de consultar el estado de tu denuncia
            sin volver a identificarte.
          </p>
          <div className="flex items-center gap-2 justify-center mb-8">
            <code className="min-w-0 px-4 py-4 bg-[var(--bg-base)] rounded-xl font-mono text-cuerpo font-bold tracking-wider break-all">
              {token}
            </code>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(token);
                toast.success("Código copiado");
              }}
              className="shrink-0 p-4 rounded-xl border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              title="Copiar código de seguimiento"
            >
              <Copy size={16} />
            </button>
          </div>
          <p className="text-caption text-[var(--text-muted)] mb-8 leading-relaxed">
            La empresa debe iniciar la investigación o remitirla a la Dirección del
            Trabajo dentro de 3 días (Ley 21.643). Si eso no ocurre, puedes
            denunciar directamente en la DT.
          </p>
          <B2BButton
            onClick={() => setToken(null)}
            tamano="lg" className="w-full"
          >
            Volver
          </B2BButton>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 p-4 @md:p-6 @3xl:p-8 bg-[var(--bg-base)]">
      <div className="max-w-[800px] mx-auto w-full flex flex-col gap-6">
        <EncabezadoPagina
          seccion="Recursos humanos"
          icono={ShieldAlert}
          className="!mb-0"
          titulo="Portal Ley Karin (Ley 21.643)"
          descripcion="Canal interno confidencial para denuncias por acoso laboral, sexual o violencia en el trabajo."
        />

        {puedeInstruir && (
          <div role="tablist" aria-label="Vista de Ley Karin" className="flex bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-1 rounded-xl w-fit max-w-full overflow-x-auto">
            {([
              ["denunciar", "Registrar denuncia"],
              ["bandeja", "Bandeja de denuncias"],
            ] as const).map(([clave, etiqueta]) => (
              <button
                key={clave}
                type="button"
                role="tab"
                aria-selected={vista === clave}
                onClick={() => setVista(clave)}
                className={"shrink-0 whitespace-nowrap min-h-10 pointer-coarse:min-h-11 px-4 py-2 text-cuerpo font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] " + (vista === clave ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-sm" : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]")}
              >
                {etiqueta}
              </button>
            ))}
          </div>
        )}

        {vista === "bandeja" && puedeInstruir ? (
          <BandejaDenunciasKarin />
        ) : (
        <>
        <div className="flex items-start gap-4 p-4 rounded-2xl bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]">
          <AlertTriangle size={18} className="text-[var(--status-warning)] shrink-0 mt-2" />
          <p className="text-caption leading-relaxed text-[var(--status-warning)]">
            También puedes denunciar directamente ante la Dirección del Trabajo, sin pasar
            por la empresa. Si denuncias acá, la empresa tiene 3 días para investigar
            o remitir el caso a la DT.
          </p>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-3xl p-4 @md:p-6 @3xl:p-10 shadow-sm">
          <div className="flex bg-[var(--bg-base)] p-2 rounded-2xl mb-8">
            <button
              type="button"
              onClick={() => setAnonima(false)}
              className={"flex-1 py-4 text-cuerpo font-bold rounded-xl transition-colors " + (!anonima ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm" : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]")}
            >
              Denuncia Identificada
            </button>
            <button
              type="button"
              onClick={() => setAnonima(true)}
              className={"flex-1 py-4 text-cuerpo font-bold rounded-xl transition-colors flex items-center justify-center gap-2 " + (anonima ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm" : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]")}
            >
              <Lock size={16} /> Denuncia Anónima
            </button>
          </div>

          <form className="space-y-6" onSubmit={enviar}>
            {!anonima && (
              <div className="grid grid-cols-1 @xl:grid-cols-2 gap-6 p-4 @md:p-6 bg-[var(--bg-elevated)] rounded-2xl border border-[var(--border-subtle)]">
                <div className="@xl:col-span-2">
                  <p className="text-caption font-black uppercase tracking-widest text-[var(--text-muted)]">Tus datos</p>
                </div>
                <div className="space-y-2">
                  <label htmlFor="ley-karin-rut" className="text-cuerpo font-semibold text-[var(--text-secondary)]">RUT</label>
                  <input id="ley-karin-rut" required={!anonima} type="text" value={form.denuncianteRut}
                    onChange={(e) => set("denuncianteRut", e.target.value)}
                    className={CAMPO} placeholder="12.345.678-9" />
                </div>
                <div className="space-y-2">
                  <label htmlFor="ley-karin-nombre-completo" className="text-cuerpo font-semibold text-[var(--text-secondary)]">Nombre Completo</label>
                  <input id="ley-karin-nombre-completo" required={!anonima} type="text" value={form.denuncianteNombre}
                    onChange={(e) => set("denuncianteNombre", e.target.value)}
                    className={CAMPO} placeholder="Ej. Juan Pérez" />
                </div>
                <div className="space-y-2">
                  <label htmlFor="ley-karin-cargo" className="text-cuerpo font-semibold text-[var(--text-secondary)]">Cargo</label>
                  <input id="ley-karin-cargo" type="text" value={form.denuncianteCargo}
                    onChange={(e) => set("denuncianteCargo", e.target.value)}
                    className={CAMPO} placeholder="Ej. Jornal" />
                </div>
                <div className="space-y-2">
                  <label htmlFor="karin-obra" className="text-cuerpo font-semibold text-[var(--text-secondary)]">Obra o Faena</label>
                  <select id="karin-obra" value={form.obra} onChange={(e) => set("obra", e.target.value)} className={CAMPO}>
                    <option value="">Sin especificar</option>
                    {obras.map((o) => (<option key={o.id} value={o.nombre}>{o.nombre}</option>))}
                  </select>
                  {obras.length === 0 && (
                    <p className="text-caption text-[var(--text-muted)]">No hay obras registradas todavía.</p>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 @xl:grid-cols-2 gap-6 p-4 @md:p-6 bg-[var(--bg-elevated)] rounded-2xl border border-[var(--border-subtle)]">
              <div className="@xl:col-span-2">
                <p className="text-caption font-black uppercase tracking-widest text-[var(--text-muted)]">A quién denuncias</p>
              </div>
              <div className="space-y-2">
                <label htmlFor="ley-karin-nombre-de-la-persona-denunciada" className="text-cuerpo font-semibold text-[var(--text-secondary)]">Nombre de la persona denunciada</label>
                <input id="ley-karin-nombre-de-la-persona-denunciada" required type="text" value={form.denunciadoNombre}
                  onChange={(e) => set("denunciadoNombre", e.target.value)}
                  className={CAMPO} placeholder="Nombre y apellido" />
              </div>
              <div className="space-y-2">
                <label htmlFor="ley-karin-su-cargo" className="text-cuerpo font-semibold text-[var(--text-secondary)]">Su cargo</label>
                <input id="ley-karin-su-cargo" type="text" value={form.denunciadoCargo}
                  onChange={(e) => set("denunciadoCargo", e.target.value)}
                  className={CAMPO} placeholder="Ej. Supervisor de obra" />
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="karin-tipo" className="text-cuerpo font-semibold text-[var(--text-secondary)]">Tipo de Infracción</label>
              <select id="karin-tipo" value={form.tipo}
                onChange={(e) => set("tipo", e.target.value as DenunciaKarin["tipo"])}
                className="w-full px-4 py-4 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl focus:border-[var(--status-info)] outline-none transition-colors">
                {TIPOS.map((t) => (<option key={t.valor} value={t.valor}>{t.etiqueta}</option>))}
              </select>
            </div>

            <div className="space-y-2">
              <label htmlFor="ley-karin-relato-de-los-hechos" className="text-cuerpo font-semibold text-[var(--text-secondary)]">Relato de los Hechos</label>
              <textarea id="ley-karin-relato-de-los-hechos" required rows={6} value={form.descripcion}
                onChange={(e) => set("descripcion", e.target.value)}
                className="w-full px-4 py-4 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl focus:border-[var(--status-info)] outline-none transition-colors resize-none"
                placeholder="Describe qué ocurrió, fechas aproximadas y personas involucradas..." />
            </div>

            <div className="space-y-2">
              <label htmlFor="ley-karin-testigos-opcional" className="text-cuerpo font-semibold text-[var(--text-secondary)]">Testigos (opcional)</label>
              <input id="ley-karin-testigos-opcional" type="text" value={form.testigos}
                onChange={(e) => set("testigos", e.target.value)}
                className={CAMPO} placeholder="Nombres separados por coma" />
            </div>

            <p className="text-caption text-[var(--text-muted)] leading-relaxed border border-dashed border-[var(--border-subtle)] rounded-xl p-4">
              Todavía no se pueden adjuntar archivos por este canal. Si tienes fotos,
              capturas o audios, menciónalo en el relato: el comité te los pedirá al
              iniciar la investigación.
            </p>

            <div className="pt-2">
              <B2BButton type="submit" disabled={enviando}
                tamano="lg" className="w-full flex">
                {enviando ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                {enviando ? "Registrando denuncia…" : "Enviar Denuncia"}
              </B2BButton>
              <p className="text-center text-caption text-[var(--text-muted)] mt-4 flex items-center justify-center gap-2">
                <Lock size={12} />
                La denuncia queda registrada de forma confidencial y con seguimiento por código.
              </p>
            </div>
          </form>
        </div>
        </>
        )}
      </div>
    </div>
  );
}
