import { ShieldAlert, ShieldCheck, ShieldX } from "lucide-react";
import type { ThreeWayMatchResult } from "@/lib/domain/finanzas/threeWayMatch";

/** Badge del 3-way match (Factura ↔ OC ↔ Recepción). */
export function MatchBadge({ r }: { r: ThreeWayMatchResult | undefined }) {
  if (!r)
    return <span className="text-[11px] text-[var(--text-muted)]">—</span>;
  const cfg = {
    ok: { tok: "--status-success", Icon: ShieldCheck, label: "Coincide" },
    warning: { tok: "--status-warning", Icon: ShieldAlert, label: "Revisar" },
    error: { tok: "--status-error", Icon: ShieldX, label: "Discrepancia" },
  }[r.severidadMaxima];
  const detalle = r.issues
    .filter((i) => i.severity !== "ok" || r.issues.length === 1)
    .map((i) => i.mensaje)
    .join("\n");
  return (
    <span
      title={detalle}
      className="inline-flex items-center gap-1.5 px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider rounded-md border whitespace-nowrap"
      style={{
        color: `var(${cfg.tok})`,
        background: `color-mix(in srgb, var(${cfg.tok}) 10%, transparent)`,
        borderColor: `color-mix(in srgb, var(${cfg.tok}) 25%, transparent)`,
      }}
    >
      <cfg.Icon size={12} aria-hidden />
      {cfg.label}
    </span>
  );
}
