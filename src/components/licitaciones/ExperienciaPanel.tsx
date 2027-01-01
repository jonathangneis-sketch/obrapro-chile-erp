"use client";

import { useEffect, useMemo, useState } from "react";
import { formatCLP } from "@/lib/formato";
import { B2BBadge, B2BEmptyState, B2BInput, B2BKpi, B2BTable } from "@/components/b2b";
import { useAuth } from "@/contexts/AuthContext";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import { evaluarExperiencia, TEXTO_EXCLUSION, type ObraEjecutada, type RequisitoExperiencia } from "@/lib/domain/licitaciones/estudio";

interface Props {
  requisito: RequisitoExperiencia | undefined;
  /** Cierre de la licitación (ISO): la ventana de años se cuenta hacia atrás desde ahí. */
  fechaCierre: string;
  onCambiar: (r: RequisitoExperiencia) => void;
}

const TH = "px-4 py-2 text-left font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]";
const TITULO = "mb-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]";
const num = (v: string): number | undefined => {
  if (v.trim() === "") return undefined;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
};
const txt = (v: unknown): string | undefined => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);

export default function ExperienciaPanel({ requisito, fechaCierre, onCambiar }: Props) {
  const { user, sesion } = useAuth();
  const [obras, setObras] = useState<ObraEjecutada[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const r: RequisitoExperiencia = requisito ?? { minObras: 0 };
  const set = (p: Partial<RequisitoExperiencia>) => onCambiar({ ...r, ...p });

  useEffect(() => {
    if (esSesionInvitada(user) || !sesion?.organizationId) return;
    let vivo = true;
    new ProjectRepository()
      .listByOrganization(sesion.organizationId)
      .then((ps) => {
        if (!vivo) return;
        setObras(
          ps.map((p) => ({
            id: p.id,
            nombre: txt(p.nombre) ?? p.id,
            estado: txt(p.estado) ?? "",
            mandante: txt(p.mandante),
            monto: typeof p.presupuestoVenta === "number" ? p.presupuestoVenta : undefined,
            moneda: p.moneda === "UF" ? "UF" : "CLP",
            fechaTermino: txt(p.fechaRecepcion) ?? txt(p.fechaTermino) ?? txt(p.fechaEntregaEstimada),
            tipoProyecto: txt(p.tipoProyecto),
          })),
        );
      })
      .catch(() => vivo && setFallo(true));
    return () => {
      vivo = false;
    };
  }, [user, sesion?.organizationId]);

  const res = useMemo(
    () => (obras && requisito ? evaluarExperiencia(obras, requisito, fechaCierre.slice(0, 10)) : null),
    [obras, requisito, fechaCierre],
  );

  return (
    <section aria-label="Experiencia acreditable" className="space-y-4">
      <h4 className={TITULO}>Experiencia acreditable</h4>
      <p className="text-caption text-[var(--text-muted)]">
        Ingresa lo que exigen las bases y se cruza con las obras finalizadas de tu empresa. Es una guía: la acreditación real exige los certificados
        del mandante o las actas de recepción.
      </p>
      <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-3">
        <label className="grid gap-2 text-caption font-semibold text-[var(--text-primary)]">
          Obras que se exigen
          <B2BInput inputMode="numeric" value={requisito ? r.minObras : ""} onChange={(e) => { const n = num(e.target.value); if (n !== undefined) set({ minObras: Math.round(n) }); }} />
        </label>
        <label className="grid gap-2 text-caption font-semibold text-[var(--text-primary)]">
          Monto mínimo por obra (CLP)
          <B2BInput inputMode="decimal" value={r.montoMinimoPorObra ?? ""} onChange={(e) => set({ montoMinimoPorObra: num(e.target.value) })} />
        </label>
        <label className="grid gap-2 text-caption font-semibold text-[var(--text-primary)]">
          Monto acumulado mínimo (CLP)
          <B2BInput inputMode="decimal" value={r.montoMinimoAcumulado ?? ""} onChange={(e) => set({ montoMinimoAcumulado: num(e.target.value) })} />
        </label>
        <label className="grid gap-2 text-caption font-semibold text-[var(--text-primary)]">
          Ventana, últimos (años)
          <B2BInput inputMode="decimal" value={r.ventanaAnios ?? ""} onChange={(e) => set({ ventanaAnios: num(e.target.value) })} />
        </label>
        <label className="grid gap-2 text-caption font-semibold text-[var(--text-primary)] @2xl:col-span-2">
          Tipos de obra que valen (separados por coma, vacío = cualquiera)
          <B2BInput
            placeholder="EDIFICACION, VIAL, HIDRAULICA, INDUSTRIAL, MINERIA, OTRO"
            value={(r.tiposProyecto ?? []).join(", ")}
            onChange={(e) => set({ tiposProyecto: e.target.value.split(",").map((x) => x.trim().toUpperCase()).filter(Boolean) })}
          />
        </label>
      </div>

      {fallo ? (
        <B2BBadge tono="alerta">No se pudieron leer las obras de la empresa.</B2BBadge>
      ) : !requisito ? (
        <B2BEmptyState titulo="Sin requisito de experiencia" detalle="Indica cuántas obras exigen las bases para evaluar si puedes acreditarlas." />
      ) : !res ? (
        <B2BBadge tono="neutro">Leyendo las obras de la empresa…</B2BBadge>
      ) : res.errores.length > 0 ? (
        <ul className="space-y-2">{res.errores.map((x, i) => (<li key={i}><B2BBadge tono="alerta">{x}</B2BBadge></li>))}</ul>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 @3xl:grid-cols-4">
            <B2BKpi etiqueta="¿Cumples?" valor={res.cumple ? "Sí" : "No"} alerta={!res.cumple} />
            <B2BKpi etiqueta="Obras que acreditan" valor={`${res.elegibles.length} de ${requisito.minObras}`} nota={res.faltanObras > 0 ? `Faltan ${res.faltanObras}` : undefined} alerta={res.faltanObras > 0} />
            <B2BKpi etiqueta="Monto acumulado" valor={formatCLP(res.acumulado)} nota={res.faltaMonto > 0 ? `Faltan ${formatCLP(res.faltaMonto)}` : undefined} alerta={res.faltaMonto > 0} />
            <B2BKpi etiqueta="Excluidas" valor={String(res.excluidas.length)} />
          </div>
          {res.elegibles.length > 0 && (
            <B2BTable className="overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-cuerpo">
                <thead>
                  <tr className="border-b border-[var(--text-primary)] bg-[var(--bg-elevated)]">
                    <th className={TH}>Obra</th><th className={TH}>Mandante</th><th className={TH}>Monto</th><th className={TH}>Término</th>
                  </tr>
                </thead>
                <tbody>
                  {res.elegibles.map((o) => (
                    <tr key={o.id} className="border-b border-[var(--border-subtle)]">
                      <td className="px-4 py-2">{o.nombre}</td>
                      <td className="px-4 py-2">{o.mandante ?? "Sin registro"}</td>
                      <td className="px-4 py-2 font-mono">{formatCLP(o.monto ?? 0)}</td>
                      <td className="px-4 py-2 font-mono">{o.fechaTermino?.slice(0, 10) ?? "Sin registro"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </B2BTable>
          )}
          {res.excluidas.length > 0 && (
            <details className="text-caption text-[var(--text-muted)]">
              <summary className="cursor-pointer py-1 font-semibold text-[var(--text-primary)]">Obras que no cuentan y por qué</summary>
              <ul className="mt-2 space-y-2">
                {res.excluidas.map((x) => (<li key={x.obra.id}><span className="font-semibold">{x.obra.nombre}</span>: {TEXTO_EXCLUSION[x.motivo]}</li>))}
              </ul>
            </details>
          )}
          <p className="text-caption text-[var(--text-muted)]">
            El monto es el precio de venta del proyecto y la fecha de término es la de recepción, si existe, o la entrega estimada: verifícalas contra el
            certificado del mandante.
          </p>
        </>
      )}
    </section>
  );
}
