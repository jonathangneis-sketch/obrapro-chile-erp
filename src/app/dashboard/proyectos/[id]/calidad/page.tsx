"use client";

/**
 * Control de calidad de la obra: No Conformidades (NC).
 *
 * Registro del hallazgo → causa raíz → acción correctiva → verificación de
 * eficacia → cierre (ISO 9001, 10.2). Antes esta ruta mostraba protocolos
 * inventados y se había retirado; ahora todo lo que
 * aparece lo registra el equipo de la obra. Protocolos y ensayos de
 * laboratorio quedan fuera hasta tener sus formatos reales.
 */
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, ClipboardCheck, Clock, FileCheck, Plus } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BKpi } from "@/components/b2b/B2BKpi";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { B2BField } from "@/components/b2b/B2BField";
import { B2BInput, B2BSelect } from "@/components/b2b/B2BInput";
import { B2BModal } from "@/components/b2b/B2BModal";
import { B2BEmptyState, B2BLoadingState } from "@/components/b2b/B2BStates";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import {
  CAMPO_TEXTO_NC as CAMPO_TEXTO,
  DetalleNoConformidad,
  fechaCortaNC as fechaCorta,
} from "@/components/calidad/DetalleNoConformidad";
import { fechaISOLocal } from "@/lib/utils/fechaChile";
import { noConformidadesService } from "@/lib/services/noConformidadesService";
import {
  ESTADOS_NC,
  GRAVEDADES_NC,
  ORIGENES_NC,
  estaVencida,
  nombreGravedadNC,
  nombreOrigenNC,
  ordenarNC,
  resumirNC,
  validarNuevaNC,
  type EstadoNC,
  type NoConformidad,
  type NuevaNC,
} from "@/lib/domain/calidad/noConformidades";

const BADGE: Record<EstadoNC, "observado" | "revision" | "aprobado"> = {
  Abierta: "observado",
  "En revisión": "revision",
  Cerrada: "aprobado",
};

const vacia = (): Partial<NuevaNC> => ({
  fechaDeteccion: fechaISOLocal(),
  descripcion: "",
  responsable: "",
  ubicacion: "",
  causaRaiz: "",
});

export default function CalidadPage() {
  const params = useParams();
  const proyectoId = (params?.id as string | undefined) ?? "";
  const { user, sesion } = useAuth();
  const uid = user?.uid ?? "";

  const [lista, setLista] = useState<NoConformidad[]>([]);
  const [cargando, setCargando] = useState(true);
  const [filtro, setFiltro] = useState<EstadoNC | "todas" | "pendientes">("pendientes");
  const [creando, setCreando] = useState(false);
  const [form, setForm] = useState<Partial<NuevaNC>>(vacia);
  const [errores, setErrores] = useState<Partial<Record<keyof NuevaNC, string>>>({});
  const [guardando, setGuardando] = useState(false);
  const [abiertaId, setAbiertaId] = useState<string | null>(null);

  const hoy = fechaISOLocal();

  useEffect(() => {
    if (!proyectoId) {
      const t = setTimeout(() => setCargando(false), 0);
      return () => clearTimeout(t);
    }
    return noConformidadesService.suscribir(
      proyectoId,
      (l) => {
        setLista(l);
        setCargando(false);
      },
      () => {
        setCargando(false);
        toast.error("No se pudieron cargar las no conformidades. Revisa tu conexión.");
      },
    );
  }, [proyectoId]);

  // El detalle abierto se lee de la lista en vivo: refleja cada cambio guardado.
  const detalle = abiertaId ? (lista.find((n) => n.id === abiertaId) ?? null) : null;

  const visibles = useMemo(() => {
    const base =
      filtro === "todas"
        ? lista
        : filtro === "pendientes"
          ? lista.filter((n) => n.estado !== "Cerrada")
          : lista.filter((n) => n.estado === filtro);
    return ordenarNC(base, hoy);
  }, [lista, filtro, hoy]);

  const resumen = resumirNC(lista, hoy);

  const registrar = async () => {
    const e = validarNuevaNC(form);
    setErrores(e);
    if (Object.keys(e).length > 0) return;
    setGuardando(true);
    try {
      const nc = await noConformidadesService.crear(proyectoId, form as NuevaNC, uid, sesion?.organizationId);
      toast.success(`${nc.numero} registrada.`);
      setCreando(false);
      setForm(vacia());
    } catch (err) {
      toast.error(mensajeErrorUsuario(err, "No se pudo registrar la no conformidad."));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-24 pt-4 @md:px-6 @3xl:px-8">
      <EncabezadoPagina
        icono={FileCheck}
        seccion="Control de calidad"
        titulo="No conformidades"
        descripcion="Hallazgos de calidad de la obra con su causa, acción correctiva, verificación y cierre."
        acciones={
          <B2BButton icon={Plus} disabled={!proyectoId || !uid} onClick={() => setCreando(true)}>
            Registrar no conformidad
          </B2BButton>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 @3xl:grid-cols-4">
        <B2BKpi etiqueta="Abiertas" valor={resumen.abiertas} icono={AlertTriangle} alerta={resumen.abiertas > 0} />
        <B2BKpi etiqueta="En revisión" valor={resumen.enRevision} icono={ClipboardCheck} />
        <B2BKpi etiqueta="Vencidas" valor={resumen.vencidas} icono={Clock} alerta={resumen.vencidas > 0} />
        <B2BKpi etiqueta="Cerradas" valor={resumen.cerradas} icono={CheckCircle2} />
      </div>

      <div role="tablist" aria-label="Filtrar por estado" className="mb-4 flex flex-wrap gap-2">
        {(["pendientes", ...ESTADOS_NC, "todas"] as const).map((f) => (
          <B2BButton
            key={f}
            role="tab"
            aria-selected={filtro === f}
            variant={filtro === f ? "primary" : "outline"}
            tamano="sm"
            onClick={() => setFiltro(f)}
          >
            {f === "pendientes" ? "Sin cerrar" : f === "todas" ? "Todas" : f}
          </B2BButton>
        ))}
      </div>

      {cargando && <B2BLoadingState mensaje="Cargando no conformidades" />}

      {!cargando && visibles.length === 0 && (
        <B2BEmptyState
          titulo={lista.length === 0 ? "Sin no conformidades registradas" : "Nada en este filtro"}
          detalle={
            lista.length === 0
              ? "Cuando una inspección, la ITO o un ensayo detecte algo fuera de especificación, regístralo aquí para darle seguimiento hasta cerrarlo."
              : "Cambia el filtro para ver las demás."
          }
        />
      )}

      {!cargando && visibles.length > 0 && (
        <ul className="space-y-2" aria-label="No conformidades">
          {visibles.map((n) => {
            const vencida = estaVencida(n, hoy);
            return (
              <li key={n.id}>
                <B2BPanel relleno="normal" className="flex flex-col gap-3 @2xl:flex-row @2xl:items-center @2xl:justify-between">
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
                      {n.numero} · {nombreGravedadNC(n.gravedad)} · {nombreOrigenNC(n.origen)}
                      {n.ubicacion ? ` · ${n.ubicacion}` : ""}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">{n.descripcion}</p>
                    <p className={`mt-1 text-xs ${vencida ? "text-[var(--status-error)]" : "text-[var(--text-secondary)]"}`}>
                      Responsable: {n.responsable} · Compromiso {fechaCorta(n.fechaCompromiso)}
                      {vencida ? " · VENCIDA" : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <StatusBadge status={BADGE[n.estado]} label={n.estado} />
                    <B2BButton tamano="sm" variant="outline" onClick={() => setAbiertaId(n.id)}>
                      {n.estado === "Cerrada" ? "Ver" : "Tratar"}
                    </B2BButton>
                  </div>
                </B2BPanel>
              </li>
            );
          })}
        </ul>
      )}

      <B2BModal
        abierto={creando}
        onCerrar={() => setCreando(false)}
        titulo="Registrar no conformidad"
        icono={AlertTriangle}
        tamano="md"
        cerrarAlClicFuera={false}
        pie={
          <>
            <B2BButton variant="ghost" onClick={() => setCreando(false)}>
              Cancelar
            </B2BButton>
            <B2BButton cargando={guardando} onClick={() => void registrar()}>
              Registrar
            </B2BButton>
          </>
        }
      >
        <div className="grid gap-4 @md:grid-cols-2">
          <B2BField id="nc-desc" label="Descripción del hallazgo" required error={errores.descripcion} className="@md:col-span-2">
            <textarea aria-label="Qué se encontró, dónde y contra qué requisito (plano, especificación, norma)."
              className={CAMPO_TEXTO}
              value={form.descripcion ?? ""}
              onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
              placeholder="Qué se encontró, dónde y contra qué requisito (plano, especificación, norma)."
            />
          </B2BField>
          <B2BField id="nc-origen" label="Origen" required error={errores.origen}>
            <B2BSelect value={form.origen ?? ""} onChange={(e) => setForm({ ...form, origen: e.target.value as NuevaNC["origen"] })}>
              <option value="">Elegir…</option>
              {ORIGENES_NC.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nombre}
                </option>
              ))}
            </B2BSelect>
          </B2BField>
          <B2BField
            id="nc-grav"
            label="Gravedad"
            required
            error={errores.gravedad}
            help="Mayor: afecta la función, la seguridad o un requisito del contrato."
          >
            <B2BSelect value={form.gravedad ?? ""} onChange={(e) => setForm({ ...form, gravedad: e.target.value as NuevaNC["gravedad"] })}>
              <option value="">Elegir…</option>
              {GRAVEDADES_NC.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nombre}
                </option>
              ))}
            </B2BSelect>
          </B2BField>
          <B2BField id="nc-ubic" label="Partida o sector" help="Opcional. Ej.: 1.3 Hormigones · losa piso 2, eje 3.">
            <B2BInput value={form.ubicacion ?? ""} onChange={(e) => setForm({ ...form, ubicacion: e.target.value })} />
          </B2BField>
          <B2BField id="nc-resp" label="Responsable de la acción" required error={errores.responsable}>
            <B2BInput value={form.responsable ?? ""} onChange={(e) => setForm({ ...form, responsable: e.target.value })} />
          </B2BField>
          <B2BField id="nc-fdet" label="Fecha de detección" required error={errores.fechaDeteccion}>
            <B2BInput type="date" value={form.fechaDeteccion ?? ""} onChange={(e) => setForm({ ...form, fechaDeteccion: e.target.value })} />
          </B2BField>
          <B2BField id="nc-fcomp" label="Fecha de compromiso" required error={errores.fechaCompromiso}>
            <B2BInput type="date" value={form.fechaCompromiso ?? ""} onChange={(e) => setForm({ ...form, fechaCompromiso: e.target.value })} />
          </B2BField>
          <B2BField id="nc-causa" label="Causa raíz" help="Opcional al registrar; obligatoria para enviar a revisión una NC mayor." className="@md:col-span-2">
            <textarea className={CAMPO_TEXTO} value={form.causaRaiz ?? ""} onChange={(e) => setForm({ ...form, causaRaiz: e.target.value })} />
          </B2BField>
        </div>
      </B2BModal>

      {detalle && (
        <DetalleNoConformidad key={detalle.id} proyectoId={proyectoId} uid={uid} nc={detalle} onCerrar={() => setAbiertaId(null)} />
      )}
    </div>
  );
}
