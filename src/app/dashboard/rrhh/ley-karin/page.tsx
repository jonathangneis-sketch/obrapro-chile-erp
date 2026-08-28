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
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import type { DenunciaKarin } from "@/types/rrhh/compliance";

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
  "w-full px-4 py-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:border-blue-500 outline-none transition-colors";

export default function LeyKarinPage() {
  const { user, sesion } = useAuth();
  const organizacionId = sesion?.organizationId;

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
      const proyectos = await new ProjectRepository().listByOrganization(organizacionId);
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
      <div className="flex flex-col gap-8 p-6 md:p-12 min-h-screen bg-zinc-50 dark:bg-[#050505] items-center justify-center">
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-10 md:p-12 max-w-lg w-full text-center shadow-xl">
          <div className="w-20 h-20 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 size={40} />
          </div>
          <h2 className="text-2xl font-black text-zinc-900 dark:text-white mb-4 tracking-tight">
            Denuncia registrada
          </h2>
          <p className="text-zinc-500 dark:text-zinc-400 mb-6 leading-relaxed">
            Guarda este código. Es la única forma de consultar el estado de tu denuncia
            sin volver a identificarte.
          </p>
          <div className="flex items-center gap-2 justify-center mb-8">
            <code className="px-4 py-3 bg-zinc-100 dark:bg-zinc-800 rounded-xl font-mono text-sm font-bold tracking-wider break-all">
              {token}
            </code>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(token);
                toast.success("Código copiado");
              }}
              className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition-colors"
              title="Copiar código de seguimiento"
            >
              <Copy size={16} />
            </button>
          </div>
          <p className="text-xs text-zinc-500 mb-8 leading-relaxed">
            La empresa debe iniciar la investigación o remitirla a la Dirección del
            Trabajo dentro de 3 días hábiles (Ley 21.643). Si eso no ocurre, puedes
            denunciar directamente en la DT.
          </p>
          <button
            onClick={() => setToken(null)}
            className="w-full py-3.5 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 font-bold rounded-xl hover:bg-zinc-800 dark:hover:bg-zinc-100 transition-colors"
          >
            Volver
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 p-6 md:p-12 min-h-screen bg-zinc-50 dark:bg-[#050505]">
      <div className="max-w-[800px] mx-auto w-full flex flex-col gap-6">
        <div className="mt-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 rounded-full text-xs font-black uppercase tracking-wider mb-4 border border-rose-100 dark:border-rose-500/20">
            <ShieldAlert size={14} /> Canal Confidencial
          </div>
          <h1 className="text-3xl md:text-4xl font-black text-zinc-900 dark:text-white tracking-tight">
            Portal Ley Karin (Ley 21.643)
          </h1>
          <p className="text-zinc-500 dark:text-zinc-400 mt-2 text-lg">
            Canal interno para denuncias por acoso laboral, sexual o violencia en el trabajo.
          </p>
        </div>

        <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20">
          <AlertTriangle size={18} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="text-[13px] leading-relaxed text-amber-900 dark:text-amber-200">
            También puedes denunciar directamente ante la Dirección del Trabajo, sin pasar
            por la empresa. Si denuncias acá, la empresa tiene 3 días hábiles para investigar
            o remitir el caso a la DT.
          </p>
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-6 md:p-10 shadow-sm">
          <div className="flex bg-zinc-100 dark:bg-zinc-800 p-1.5 rounded-2xl mb-8">
            <button
              type="button"
              onClick={() => setAnonima(false)}
              className={"flex-1 py-3 text-sm font-bold rounded-xl transition-all " + (!anonima ? "bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-sm" : "text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300")}
            >
              Denuncia Identificada
            </button>
            <button
              type="button"
              onClick={() => setAnonima(true)}
              className={"flex-1 py-3 text-sm font-bold rounded-xl transition-all flex items-center justify-center gap-2 " + (anonima ? "bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-sm" : "text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300")}
            >
              <Lock size={16} /> Denuncia Anónima
            </button>
          </div>

          <form className="space-y-6" onSubmit={enviar}>
            {!anonima && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl border border-zinc-100 dark:border-zinc-800">
                <div className="md:col-span-2">
                  <p className="text-[11px] font-black uppercase tracking-widest text-zinc-400">Tus datos</p>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">RUT</label>
                  <input required={!anonima} type="text" value={form.denuncianteRut}
                    onChange={(e) => set("denuncianteRut", e.target.value)}
                    className={CAMPO} placeholder="12.345.678-9" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Nombre Completo</label>
                  <input required={!anonima} type="text" value={form.denuncianteNombre}
                    onChange={(e) => set("denuncianteNombre", e.target.value)}
                    className={CAMPO} placeholder="Ej. Juan Pérez" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Cargo</label>
                  <input type="text" value={form.denuncianteCargo}
                    onChange={(e) => set("denuncianteCargo", e.target.value)}
                    className={CAMPO} placeholder="Ej. Jornal" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Obra o Faena</label>
                  <select value={form.obra} onChange={(e) => set("obra", e.target.value)} className={CAMPO}>
                    <option value="">Sin especificar</option>
                    {obras.map((o) => (<option key={o.id} value={o.nombre}>{o.nombre}</option>))}
                  </select>
                  {obras.length === 0 && (
                    <p className="text-[11px] text-zinc-500">No hay obras registradas todavía.</p>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl border border-zinc-100 dark:border-zinc-800">
              <div className="md:col-span-2">
                <p className="text-[11px] font-black uppercase tracking-widest text-zinc-400">A quién denuncias</p>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Nombre de la persona denunciada</label>
                <input required type="text" value={form.denunciadoNombre}
                  onChange={(e) => set("denunciadoNombre", e.target.value)}
                  className={CAMPO} placeholder="Nombre y apellido" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Su cargo</label>
                <input type="text" value={form.denunciadoCargo}
                  onChange={(e) => set("denunciadoCargo", e.target.value)}
                  className={CAMPO} placeholder="Ej. Supervisor de obra" />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Tipo de Infracción</label>
              <select value={form.tipo}
                onChange={(e) => set("tipo", e.target.value as DenunciaKarin["tipo"])}
                className="w-full px-4 py-3 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:border-blue-500 outline-none transition-colors">
                {TIPOS.map((t) => (<option key={t.valor} value={t.valor}>{t.etiqueta}</option>))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Relato de los Hechos</label>
              <textarea required rows={6} value={form.descripcion}
                onChange={(e) => set("descripcion", e.target.value)}
                className="w-full px-4 py-3 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:border-blue-500 outline-none transition-colors resize-none"
                placeholder="Describe qué ocurrió, fechas aproximadas y personas involucradas..." />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Testigos (opcional)</label>
              <input type="text" value={form.testigos}
                onChange={(e) => set("testigos", e.target.value)}
                className={CAMPO} placeholder="Nombres separados por coma" />
            </div>

            <p className="text-xs text-zinc-500 leading-relaxed border border-dashed border-zinc-200 dark:border-zinc-700 rounded-xl p-4">
              Todavía no se pueden adjuntar archivos por este canal. Si tienes fotos,
              capturas o audios, menciónalo en el relato: el comité te los pedirá al
              iniciar la investigación.
            </p>

            <div className="pt-2">
              <button type="submit" disabled={enviando}
                className="w-full flex items-center justify-center gap-2 py-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg transition-colors disabled:opacity-50">
                {enviando ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                {enviando ? "Registrando denuncia…" : "Enviar Denuncia"}
              </button>
              <p className="text-center text-xs text-zinc-500 mt-4 flex items-center justify-center gap-1.5">
                <Lock size={12} />
                La denuncia queda registrada de forma confidencial y con seguimiento por código.
              </p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
