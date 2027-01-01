"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { formatNumeroDecimal } from "@/lib/formato";
import { B2BBadge, B2BButton, B2BEmptyState, B2BInput, B2BKpi, B2BSelect, B2BTable } from "@/components/b2b";
import { useAuth } from "@/contexts/AuthContext";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import {
  evaluarPreparacion,
  planDeTrabajo,
  type AreaRequisito,
  type EstadoRequisito,
  type Requisito,
  type SituacionRequisito,
} from "@/lib/domain/licitaciones/estudio";
import type { HabilitanteIA } from "@/lib/stores/useLicitacionesStore";

interface Props {
  requisitos: Requisito[] | undefined;
  /** Requisitos que detectó el análisis de bases (se pueden importar, siempre como pendientes). */
  habilitantes?: HabilitanteIA[];
  /** Fecha de cierre de la licitación (ISO). */
  fechaCierre: string;
  onCambiar: (r: Requisito[]) => void;
}

interface DocEmpresa {
  id: string;
  nombre: string;
  tipo?: string;
  fechaVencimiento?: string;
}

const TH = "px-4 py-2 text-left font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]";
const TITULO = "mb-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]";
const AREAS: { v: AreaRequisito; t: string }[] = [
  { v: "ADMINISTRATIVA", t: "Administrativa" },
  { v: "TECNICA", t: "Técnica" },
  { v: "ECONOMICA", t: "Económica" },
  { v: "LEGAL", t: "Legal" },
];
const ESTADOS: { v: EstadoRequisito; t: string }[] = [
  { v: "PENDIENTE", t: "Pendiente" },
  { v: "EN_CURSO", t: "En curso" },
  { v: "LISTO", t: "Listo" },
  { v: "NO_APLICA", t: "No aplica" },
];
const BADGE: Record<SituacionRequisito, { tono: "ok" | "alerta" | "pro" | "neutro"; t: string }> = {
  LISTO: { tono: "ok", t: "Listo" },
  NO_APLICA: { tono: "neutro", t: "No aplica" },
  PENDIENTE: { tono: "pro", t: "Pendiente" },
  ATRASADO: { tono: "alerta", t: "Atrasado" },
  VENCE_ANTES_DEL_CIERRE: { tono: "alerta", t: "Vence antes del cierre" },
};

const num = (v: string): number | undefined => {
  if (v.trim() === "") return undefined;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};

export default function PreparacionPanel({ requisitos, habilitantes, fechaCierre, onCambiar }: Props) {
  const { user, sesion } = useAuth();
  const lista = useMemo(() => requisitos ?? [], [requisitos]);
  const [docs, setDocs] = useState<DocEmpresa[]>([]);
  const [nuevo, setNuevo] = useState("");
  const hoy = fechaISOChile();
  const cierre = fechaCierre.slice(0, 10);
  const cierreValido = /^\d{4}-\d{2}-\d{2}$/.test(cierre);

  useEffect(() => {
    if (esSesionInvitada(user) || !sesion?.organizationId) return;
    let vivo = true;
    organizacionRepository
      .listDocumentos(sesion.organizationId)
      .then((d) => vivo && setDocs(d as DocEmpresa[]))
      .catch(() => vivo && setDocs([]));
    return () => {
      vivo = false;
    };
  }, [user, sesion?.organizationId]);

  const prep = useMemo(() => (cierreValido ? evaluarPreparacion(lista, hoy, cierre) : null), [lista, hoy, cierre, cierreValido]);
  const plan = useMemo(() => (cierreValido ? planDeTrabajo(lista, hoy, cierre) : null), [lista, hoy, cierre, cierreValido]);

  const set = (id: string, p: Partial<Requisito>) => onCambiar(lista.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const agregar = (descripcion: string, extra: Partial<Requisito> = {}) =>
    onCambiar([
      ...lista,
      { id: `q${Date.now().toString(36)}${lista.length}`, descripcion, area: "ADMINISTRATIVA", excluyente: true, estado: "PENDIENTE", ...extra },
    ]);

  const importar = () => {
    const ya = new Set(lista.map((r) => r.descripcion));
    const nuevos = (habilitantes ?? [])
      .filter((h) => !ya.has(h.item))
      .map((h, i) => ({
        id: `h${Date.now().toString(36)}${i}`,
        descripcion: h.item,
        area: "ADMINISTRATIVA" as AreaRequisito,
        excluyente: true,
        estado: "PENDIENTE" as EstadoRequisito,
      }));
    onCambiar([...lista, ...nuevos]);
  };

  const vincular = (id: string, docId: string) => {
    const d = docs.find((x) => x.id === docId);
    if (!d) return set(id, { documentoEmpresaId: undefined });
    set(id, {
      documentoEmpresaId: d.id,
      venceEl: d.fechaVencimiento ? d.fechaVencimiento.slice(0, 10) : undefined,
      estado: "LISTO",
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-black text-[var(--text-primary)]">Preparación de la postulación</h3>
        <p className="text-caption text-[var(--text-muted)]">
          Requisitos de las bases con estado, responsable y fecha. Un documento vigente hoy pero vencido al cierre cuenta como
          pendiente. Nada viene precargado: lo agregas tú o lo importas del análisis de bases.
        </p>
      </div>

      {!cierreValido && <B2BBadge tono="alerta">La licitación no tiene una fecha de cierre válida: no se puede calcular el plan.</B2BBadge>}

      {prep && (
        <div className="grid grid-cols-2 gap-4 @3xl:grid-cols-4">
          <B2BKpi etiqueta="Avance" valor={`${formatNumeroDecimal(prep.avancePct, 0)} %`} nota={`${prep.listos} de ${prep.total} requisitos`} />
          <B2BKpi etiqueta="Días para el cierre" valor={String(prep.diasParaCierre)} alerta={prep.diasParaCierre <= 3} />
          <B2BKpi etiqueta="Bloqueantes" valor={String(prep.bloqueantes.length)} nota="Excluyentes sin resolver" alerta={prep.bloqueantes.length > 0} />
          <B2BKpi etiqueta="¿Se puede enviar?" valor={lista.length === 0 ? "Sin registro" : prep.puedeEnviar ? "Sí" : "No"} alerta={lista.length > 0 && !prep.puedeEnviar} />
        </div>
      )}

      {lista.length === 0 ? (
        <B2BEmptyState titulo="Sin requisitos registrados" detalle="Importa los habilitantes que detectó el análisis de bases o agrégalos a mano." />
      ) : (
        <B2BTable className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-cuerpo">
            <thead>
              <tr className="border-b border-[var(--text-primary)] bg-[var(--bg-elevated)]">
                <th className={TH}>Requisito</th>
                <th className={TH}>Área</th>
                <th className={TH}>Excluyente</th>
                <th className={TH}>Estado</th>
                <th className={TH}>Responsable</th>
                <th className={TH}>Documento de la empresa</th>
                <th className={TH}>Vence</th>
                <th className={TH}>Listo para</th>
                <th className={TH}>Días</th>
                <th className={TH}>Situación</th>
                <th className={TH}><span className="sr-only">Quitar</span></th>
              </tr>
            </thead>
            <tbody>
              {lista.map((r) => {
                const ev = prep?.items.find((i) => i.requisito.id === r.id);
                const b = ev ? BADGE[ev.situacion] : null;
                return (
                  <tr key={r.id} className="border-b border-[var(--border-subtle)] align-top">
                    <td className="px-4 py-2"><B2BInput aria-label="Requisito" value={r.descripcion} onChange={(e) => set(r.id, { descripcion: e.target.value })} /></td>
                    <td className="px-4 py-2">
                      <B2BSelect aria-label="Área" value={r.area} onChange={(e) => set(r.id, { area: e.target.value as AreaRequisito })}>
                        {AREAS.map((a) => (<option key={a.v} value={a.v}>{a.t}</option>))}
                      </B2BSelect>
                    </td>
                    <td className="px-4 py-2"><input type="checkbox" aria-label="Es excluyente" checked={r.excluyente} onChange={(e) => set(r.id, { excluyente: e.target.checked })} /></td>
                    <td className="px-4 py-2">
                      <B2BSelect aria-label="Estado" value={r.estado} onChange={(e) => set(r.id, { estado: e.target.value as EstadoRequisito })}>
                        {ESTADOS.map((a) => (<option key={a.v} value={a.v}>{a.t}</option>))}
                      </B2BSelect>
                    </td>
                    <td className="px-4 py-2"><B2BInput aria-label="Responsable" value={r.responsable ?? ""} onChange={(e) => set(r.id, { responsable: e.target.value || undefined })} /></td>
                    <td className="px-4 py-2">
                      <B2BSelect aria-label="Documento de la empresa" value={r.documentoEmpresaId ?? ""} onChange={(e) => vincular(r.id, e.target.value)}>
                        <option value="">{docs.length === 0 ? "Sin documentos" : "—"}</option>
                        {docs.map((d) => (<option key={d.id} value={d.id}>{d.nombre}</option>))}
                      </B2BSelect>
                    </td>
                    <td className="px-4 py-2"><B2BInput aria-label="Fecha de vencimiento" type="date" value={r.venceEl ?? ""} onChange={(e) => set(r.id, { venceEl: e.target.value || undefined })} /></td>
                    <td className="px-4 py-2"><B2BInput aria-label="Comprometido para" type="date" value={r.comprometidoPara ?? ""} onChange={(e) => set(r.id, { comprometidoPara: e.target.value || undefined })} /></td>
                    <td className="w-16 px-4 py-2"><B2BInput aria-label="Días de esfuerzo" inputMode="decimal" value={r.esfuerzoDias ?? ""} onChange={(e) => set(r.id, { esfuerzoDias: num(e.target.value) })} /></td>
                    <td className="px-4 py-2">{b && <B2BBadge tono={b.tono}>{b.t}</B2BBadge>}</td>
                    <td className="px-4 py-2"><B2BButton variant="ghost" tamano="icono" aria-label="Quitar requisito" icon={Trash2} onClick={() => onCambiar(lista.filter((x) => x.id !== r.id))} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </B2BTable>
      )}

      <div className="flex flex-wrap gap-2">
        <B2BInput aria-label="Nuevo requisito" placeholder="Requisito (ej. Certificado de antecedentes laborales)" value={nuevo} onChange={(e) => setNuevo(e.target.value)} />
        <B2BButton variant="outline" tamano="md" icon={Plus} disabled={nuevo.trim() === ""} onClick={() => { agregar(nuevo.trim()); setNuevo(""); }}>Agregar</B2BButton>
        {habilitantes && habilitantes.length > 0 && (
          <B2BButton variant="outline" tamano="md" onClick={importar}>Importar {habilitantes.length} del análisis de bases</B2BButton>
        )}
      </div>
      {habilitantes && habilitantes.length > 0 && (
        <p className="text-caption text-[var(--text-muted)]">Lo importado entra como pendiente y excluyente: confirma cada uno contra las bases.</p>
      )}

      {prep && prep.bloqueantes.length > 0 && (
        <section aria-label="Bloqueantes">
          <h4 className={TITULO}>Lo que impide enviar</h4>
          <ul className="space-y-2">
            {prep.bloqueantes.map((b) => (
              <li key={b.requisito.id} className="text-cuerpo text-[var(--text-primary)]">
                <span className="font-semibold">{b.requisito.descripcion}</span>
                <span className="text-[var(--text-muted)]"> — {b.detalle}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {plan && plan.tareas.length > 0 && (
        <section aria-label="Plan de trabajo">
          <h4 className={TITULO}>Plan de trabajo hacia atrás desde el cierre</h4>
          <B2BTable className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-cuerpo">
              <thead>
                <tr className="border-b border-[var(--text-primary)] bg-[var(--bg-elevated)]">
                  <th className={TH}>Requisito</th><th className={TH}>Responsable</th><th className={TH}>Empezar antes de</th><th className={TH}>Terminar el</th><th className={TH}>Días</th>
                </tr>
              </thead>
              <tbody>
                {plan.tareas.map((t) => {
                  const tarde = plan.inalcanzables.some((x) => x.requisitoId === t.requisitoId);
                  return (
                    <tr key={t.requisitoId} className="border-b border-[var(--border-subtle)]">
                      <td className="px-4 py-2">{t.descripcion}{t.excluyente ? " (excluyente)" : ""}</td>
                      <td className="px-4 py-2">{t.responsable ?? "Sin asignar"}</td>
                      <td className="px-4 py-2 font-mono">{t.empezarAntesDe}{tarde && <> <B2BBadge tono="alerta">No alcanza</B2BBadge></>}</td>
                      <td className="px-4 py-2 font-mono">{t.terminarEl}</td>
                      <td className="px-4 py-2 font-mono">{t.esfuerzoDias}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </B2BTable>
          <p className="mt-2 text-caption text-[var(--text-muted)]">
            Días corridos, sin considerar feriados; el margen de un día antes del cierre es para subir los archivos al portal.
            {Object.keys(plan.cargaPorResponsable).length > 0 &&
              ` Carga: ${Object.entries(plan.cargaPorResponsable).map(([k, v]) => `${k} ${v} d`).join(" · ")}.`}
          </p>
        </section>
      )}
    </div>
  );
}
