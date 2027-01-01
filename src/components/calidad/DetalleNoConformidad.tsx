"use client";

/** Detalle y tratamiento de una No Conformidad (causa, acción, verificación, cierre). */
import { useState } from "react";
import { toast } from "sonner";
import { ClipboardCheck } from "lucide-react";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BField } from "@/components/b2b/B2BField";
import { B2BInput } from "@/components/b2b/B2BInput";
import { B2BModal } from "@/components/b2b/B2BModal";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { noConformidadesService } from "@/lib/services/noConformidadesService";
import {
  nombreGravedadNC,
  nombreOrigenNC,
  type EstadoNC,
  type NoConformidad,
} from "@/lib/domain/calidad/noConformidades";

export const CAMPO_TEXTO_NC =
"min-h-24 w-full border border-[var(--text-primary)] bg-transparent px-4 py-2 text-cuerpo text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--text-primary)]";

export const fechaCortaNC = (iso?: string) => {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return d && m && y ? `${d}-${m}-${y}` : iso;
};

const CAMPO_TEXTO = CAMPO_TEXTO_NC;
const fechaCorta = fechaCortaNC;

export function DetalleNoConformidad({
  proyectoId,
  uid,
  nc,
  onCerrar,
}: {
  proyectoId: string;
  uid: string;
  nc: NoConformidad;
  onCerrar: () => void;
}) {
  const [causa, setCausa] = useState(nc.causaRaiz ?? "");
  const [accion, setAccion] = useState(nc.accionCorrectiva ?? "");
  const [verif, setVerif] = useState(nc.verificacionEficacia ?? "");
  const [nota, setNota] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const cerrada = nc.estado === "Cerrada";

  const cambios = { causaRaiz: causa, accionCorrectiva: accion, verificacionEficacia: verif };
  const hayCambios =
    causa !== (nc.causaRaiz ?? "") || accion !== (nc.accionCorrectiva ?? "") || verif !== (nc.verificacionEficacia ?? "");

  const ejecutar = async (fn: () => Promise<void>, ok: string) => {
    setOcupado(true);
    try {
      await fn();
      toast.success(ok);
    } catch (err) {
      toast.error(mensajeErrorUsuario(err, "No se pudo guardar."));
    } finally {
      setOcupado(false);
    }
  };

  const guardar = () => ejecutar(() => noConformidadesService.actualizarTratamiento(proyectoId, nc, cambios), "Tratamiento guardado.");

  // Primero se guarda lo escrito y luego se cambia el estado con esos datos.
  const mover = (a: EstadoNC, okMsg: string) =>
    ejecutar(async () => {
      if (hayCambios) await noConformidadesService.actualizarTratamiento(proyectoId, nc, cambios);
      await noConformidadesService.cambiarEstado(proyectoId, { ...nc, ...cambios }, a, uid, nota);
      setNota("");
    }, okMsg);

  return (
    <B2BModal
      abierto
      onCerrar={onCerrar}
      titulo={`${nc.numero} · ${nc.estado}`}
      descripcion={nc.descripcion}
      icono={ClipboardCheck}
      tamano="lg"
      variante="lateral"
      cerrarAlClicFuera={!hayCambios}
      pie={
        cerrada ? (
          <B2BButton variant="ghost" onClick={onCerrar}>
            Cerrar ventana
          </B2BButton>
        ) : (
          <>
            <B2BButton variant="ghost" disabled={!hayCambios} cargando={ocupado} onClick={() => void guardar()}>
              Guardar
            </B2BButton>
            {nc.estado === "Abierta" && (
              <B2BButton cargando={ocupado} onClick={() => void mover("En revisión", "Enviada a revisión.")}>
                Enviar a revisión
              </B2BButton>
            )}
            {nc.estado === "En revisión" && (
              <>
                <B2BButton variant="outline" cargando={ocupado} onClick={() => void mover("Abierta", "Devuelta a abierta.")}>
                  No resolvió: reabrir
                </B2BButton>
                <B2BButton cargando={ocupado} onClick={() => void mover("Cerrada", "No conformidad cerrada.")}>
                  Cerrar
                </B2BButton>
              </>
            )}
          </>
        )
      }
    >
      <dl className="mb-4 grid grid-cols-2 gap-4 text-caption">
        <Dato t="Origen" v={nombreOrigenNC(nc.origen)} />
        <Dato t="Gravedad" v={nombreGravedadNC(nc.gravedad)} />
        <Dato t="Detectada" v={fechaCorta(nc.fechaDeteccion)} />
        <Dato t="Compromiso" v={fechaCorta(nc.fechaCompromiso)} />
        <Dato t="Responsable" v={nc.responsable} />
        <Dato t="Partida o sector" v={nc.ubicacion || "—"} />
        {nc.fechaCierre && <Dato t="Cerrada el" v={fechaCorta(nc.fechaCierre)} />}
      </dl>
      <div className="grid gap-4">
        <B2BField id="d-causa" label="Causa raíz" help={nc.gravedad === "mayor" ? "Obligatoria en una NC mayor." : undefined}>
          <textarea className={CAMPO_TEXTO} value={causa} disabled={cerrada} onChange={(e) => setCausa(e.target.value)} />
        </B2BField>
        <B2BField id="d-accion" label="Acción correctiva" help="Qué se hará para eliminar la causa (no solo reparar el efecto).">
          <textarea className={CAMPO_TEXTO} value={accion} disabled={cerrada} onChange={(e) => setAccion(e.target.value)} />
        </B2BField>
        {nc.estado !== "Abierta" && (
          <B2BField id="d-verif" label="Verificación de eficacia" help="Cómo se comprobó que la acción resolvió el problema (inspección, ensayo, fotos).">
            <textarea className={CAMPO_TEXTO} value={verif} disabled={cerrada} onChange={(e) => setVerif(e.target.value)} />
          </B2BField>
        )}
        {nc.estado === "En revisión" && (
          <B2BField id="d-nota" label="Motivo para reabrir" help="Solo si la acción no resolvió la no conformidad.">
            <B2BInput value={nota} onChange={(e) => setNota(e.target.value)} />
          </B2BField>
        )}
        {(nc.historial?.length ?? 0) > 0 && (
          <div>
            <p className="mb-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">Historial</p>
            <ul className="space-y-2 text-caption text-[var(--text-secondary)]">
              {nc.historial!.map((h, i) => (
                <li key={i}>
                  {fechaCorta(h.fecha)}: {h.de} → {h.a}
                  {h.nota ? ` · ${h.nota}` : ""}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </B2BModal>
  );
}

function Dato({ t, v }: { t: string; v: string }) {
  return (
    <div>
      <dt className="font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]">{t}</dt>
      <dd className="mt-2 text-[var(--text-primary)]">{v}</dd>
    </div>
  );
}
