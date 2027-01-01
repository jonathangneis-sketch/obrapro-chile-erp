"use client";

/** Partes del alta de un registro con firma: personas y elementos de Bodega. */
import { Plus, X } from "lucide-react";
import { B2BButton, B2BInput, B2BSelect } from "@/components/b2b";
import { CAMPO_LINEA } from "@/components/engineering/sso/SelectorPersonas";

export interface Opcion { id: string; nombre: string }
export interface ExternoConRut { rut: string; nombre: string; empresa: string }
export interface EppElegido { bodegaItemId: string; cantidad: string }

const reemplazar = <T,>(lista: T[], i: number, cambio: Partial<T>) => lista.map((x, j) => (j === i ? { ...x, ...cambio } : x));
const LEYENDA = "text-caption font-semibold text-[var(--text-primary)]";

export function PersonasQueFirman({ dotacion, aviso, elegidos, onElegidos, externos, onExternos }: {
  dotacion: Opcion[];
  aviso: string | null;
  elegidos: string[];
  onElegidos: (v: string[]) => void;
  externos: ExternoConRut[];
  onExternos: (v: ExternoConRut[]) => void;
}) {
  const marcados = new Set(elegidos);
  return (
    <fieldset className="min-w-0 space-y-4 sm:col-span-2">
      <legend className={LEYENDA}>Quiénes tienen que firmar: {elegidos.length + externos.length}</legend>
      {aviso && <p className="text-caption text-[var(--text-secondary)]">{aviso}</p>}
      {dotacion.length > 0 && (
        <>
          <B2BButton type="button" variant="outline" tamano="sm" onClick={() => onElegidos(marcados.size === dotacion.length ? [] : dotacion.map((p) => p.id))}>
            {marcados.size === dotacion.length ? "Quitar a todos" : "Marcar a todos"}
          </B2BButton>
          <ul className="grid max-h-64 grid-cols-1 gap-x-4 overflow-y-auto sm:grid-cols-2">
            {dotacion.map((p) => (
              <li key={p.id}>
                <label className="flex min-h-11 cursor-pointer items-center gap-4 text-cuerpo text-[var(--text-primary)]">
                  <input
                    type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--ink)]" checked={marcados.has(p.id)}
                    onChange={() => onElegidos(marcados.has(p.id) ? elegidos.filter((x) => x !== p.id) : [...elegidos, p.id])}
                  />
                  <span className="min-w-0 break-words">{p.nombre}</span>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
      {externos.map((e, i) => (
        <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
          <B2BInput aria-label={`Nombre de la persona externa ${i + 1}`} placeholder="Nombre" className={CAMPO_LINEA} value={e.nombre} onChange={(x) => onExternos(reemplazar(externos, i, { nombre: x.target.value }))} />
          <B2BInput aria-label={`RUT de la persona externa ${i + 1}`} placeholder="RUT" className={CAMPO_LINEA} value={e.rut} onChange={(x) => onExternos(reemplazar(externos, i, { rut: x.target.value }))} />
          <B2BInput aria-label={`Empresa de la persona externa ${i + 1}`} placeholder="Empresa" className={CAMPO_LINEA} value={e.empresa} onChange={(x) => onExternos(reemplazar(externos, i, { empresa: x.target.value }))} />
          <B2BButton type="button" variant="ghost" tamano="icono" icon={X} aria-label={`Quitar a ${e.nombre || "la persona externa"}`} onClick={() => onExternos(externos.filter((_, j) => j !== i))} />
        </div>
      ))}
      <B2BButton type="button" variant="outline" icon={Plus} onClick={() => onExternos([...externos, { rut: "", nombre: "", empresa: "" }])}>Agregar persona de subcontrato</B2BButton>
      <p className="text-caption text-[var(--text-secondary)]">Quien no esté en la lista también puede firmar con el QR; queda marcado aparte.</p>
    </fieldset>
  );
}

export function EppEntrega({ bodega, epp, onEpp }: { bodega: Opcion[]; epp: EppElegido[]; onEpp: (v: EppElegido[]) => void }) {
  return (
    <fieldset className="min-w-0 space-y-4 sm:col-span-2">
      <legend className={LEYENDA}>Elementos que recibe cada persona</legend>
      {epp.map((e, i) => (
        <div key={i} className="grid grid-cols-[1fr_6rem_auto] gap-2">
          <B2BSelect aria-label={`Elemento ${i + 1}`} className={CAMPO_LINEA} value={e.bodegaItemId} onChange={(x) => onEpp(reemplazar(epp, i, { bodegaItemId: x.target.value }))}>
            <option value="">Elegir de Bodega</option>
            {bodega.map((b) => <option key={b.id} value={b.id}>{b.nombre}</option>)}
          </B2BSelect>
          <B2BInput aria-label={`Cantidad del elemento ${i + 1}`} inputMode="decimal" className={CAMPO_LINEA} value={e.cantidad} onChange={(x) => onEpp(reemplazar(epp, i, { cantidad: x.target.value }))} />
          <B2BButton type="button" variant="ghost" tamano="icono" icon={X} aria-label={`Quitar el elemento ${i + 1}`} onClick={() => onEpp(epp.filter((_, j) => j !== i))} />
        </div>
      ))}
      <B2BButton type="button" variant="outline" icon={Plus} disabled={bodega.length === 0} onClick={() => onEpp([...epp, { bodegaItemId: "", cantidad: "1" }])}>Agregar elemento</B2BButton>
      <p className="text-caption text-[var(--text-secondary)]">
        {bodega.length === 0
          ? "Esta obra no tiene materiales en Bodega. Puedes describir lo entregado en el contenido; no se descontará stock."
          : "Al cerrar, se descuenta de Bodega lo entregado a quienes firmaron."}
      </p>
    </fieldset>
  );
}
