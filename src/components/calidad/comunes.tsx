"use client";

/** Piezas compartidas por las pestañas Hormigones y Protocolos. */
import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BField } from "@/components/b2b/B2BField";
import { B2BSelect } from "@/components/b2b/B2BInput";
import type { PartidaAsociada } from "@/lib/domain/calidad/comun";
import { etiquetaPartida } from "@/lib/domain/calidad/comun";
import type { NoConformidad, NuevaNC } from "@/lib/domain/calidad/noConformidades";
import type { ContextoCalidad } from "@/lib/services/calidadTerrenoService";
import type { Partida } from "@/lib/services/presupuestoMaestroService";

/** Abre el registro de una no conformidad ya precargado; `alCrear` recibe la que se creó. */
export type AbrirNC = (datos: Partial<NuevaNC>, alCrear: (nc: NoConformidad) => void) => void;

export interface PropsPestanaCalidad {
  ctx: ContextoCalidad;
  partidas: Partida[];
  cargandoPartidas: boolean;
  soloLectura: boolean;
  onCrearNC: AbrirNC;
}

export const horaAhora = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

/** Lleva al primer campo con error: en el celular suele quedar fuera de la vista. */
export function irAlPrimerError() {
  requestAnimationFrame(() => {
    const campo = document.querySelector<HTMLElement>('[role="dialog"] [aria-invalid="true"], [role="dialog"] [role="alert"]');
    campo?.scrollIntoView?.({ block: "center" });
    campo?.focus?.({ preventScroll: true });
  });
}

export function PendienteDeEnviar({ visible }: { visible?: boolean }) {
  return visible ? <B2BBadge tono="pro">Pendiente de enviar</B2BBadge> : null;
}

export function AvisoSinSenal({ visible }: { visible: boolean }) {
  return visible ? (
    <p role="status" className="mb-4 border-l-2 border-[var(--primary)] pl-3 text-caption text-[var(--text-secondary)]">
      Sin conexión: ves lo guardado en este equipo. Puedes seguir registrando; se enviará al volver la señal.
    </p>
  ) : null;
}

export function SelectorPartida({
  id,
  valor,
  partidas,
  cargando,
  error,
  disabled,
  onCambiar,
}: {
  id: string;
  valor: PartidaAsociada;
  partidas: Partida[];
  cargando: boolean;
  error?: string;
  disabled?: boolean;
  onCambiar: (p: PartidaAsociada) => void;
}) {
  const falta = valor.partidaId && !partidas.some((p) => p.id === valor.partidaId);
  return (
    <B2BField
      id={id}
      label="Partida del presupuesto"
      required={partidas.length > 0}
      error={error}
      help={!cargando && partidas.length === 0 ? "No hay partidas disponibles. Puedes guardar y asignarla después." : undefined}
      className="@md:col-span-2"
    >
      <B2BSelect
        disabled={disabled}
        value={valor.partidaId ?? ""}
        onChange={(e) => {
          const p = partidas.find((x) => x.id === e.target.value);
          if (p) onCambiar({ partidaId: p.id, partidaCodigo: p.codigo, partidaNombre: p.descripcion });
          else if (!e.target.value) onCambiar({ partidaId: undefined, partidaCodigo: undefined, partidaNombre: undefined });
        }}
      >
        <option value="">{cargando ? "Cargando partidas…" : partidas.length ? "Elegir…" : "Sin partida"}</option>
        {falta && <option value={valor.partidaId}>{etiquetaPartida(valor)}</option>}
        {partidas.map((p) => (
          <option key={p.id} value={p.id}>
            {[p.codigo, p.descripcion].filter(Boolean).join(" · ")}
          </option>
        ))}
      </B2BSelect>
    </B2BField>
  );
}

export function Dato({ t, v }: { t: string; v?: string }) {
  return (
    <div className="min-w-0">
      <dt className="font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]">{t}</dt>
      <dd className="mt-2 break-words text-[var(--text-primary)]">{v || "—"}</dd>
    </div>
  );
}
