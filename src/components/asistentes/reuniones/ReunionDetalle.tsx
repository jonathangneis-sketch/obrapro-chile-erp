"use client";
import { B2BButton } from "@/components/b2b/B2BButton";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { FileDown, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { HREF_PLANES } from "@/config/navegacion";
import { usePlanCompartido } from "@/contexts/SubscriptionContext";
import { resumenCitasActa } from "@/lib/domain/asistentes/reuniones/acta";
import type { DetalleReunion } from "@/lib/domain/asistentes/reuniones/respuestas";
import { ETIQUETA_TIPO_REUNION, type Reunion } from "@/lib/domain/asistentes/reuniones/tipos";
import type { EstadoAsistente } from "@/lib/ai/asistentes/tipos";
import { planLimits } from "@/types/billing";
import { crearCliente, mensaje } from "./clienteReuniones";
import { TabActa } from "./TabActa";
import { TabAgenda } from "./TabAgenda";
import { TabCompromisos } from "./TabCompromisos";
import { TabPpc } from "./TabPpc";
import { TabTranscripcion } from "./TabTranscripcion";
import { Aviso, BTN, BTN_SEC, Etiqueta, fechaCL } from "./ui";

const TABS = [
  { id: "agenda", titulo: "Agenda" },
  { id: "transcripcion", titulo: "Transcripción" },
  { id: "acta", titulo: "Acta" },
  { id: "compromisos", titulo: "Compromisos" },
  { id: "ppc", titulo: "PPC" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const ESTADO_TEXTO: Record<EstadoAsistente, string> = { borrador: "Borrador", revisado: "Revisado", emitido: "Emitido" };

export function ReunionDetalle({ proyectoId, reunionId }: { proyectoId: string; reunionId: string }) {
  const router = useRouter();
  const api = useMemo(() => crearCliente(proyectoId), [proyectoId]);
  const { plan, loading: planCargando } = usePlanCompartido();
  const iaDisponible = !planCargando && planLimits(plan).ia;

  const [datos, setDatos] = useState<DetalleReunion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("agenda");
  const [segDestacado, setSegDestacado] = useState<number | null>(null);
  const [confirmando, setConfirmando] = useState<"revisar" | "emitir" | "eliminar" | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  const recargar = useCallback(async () => {
    try {
      setDatos(await api.detalle(reunionId));
      setError(null);
    } catch (e) {
      setError(mensaje(e));
    }
  }, [api, reunionId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde la API
    void recargar();
  }, [recargar]);

  const verSegmento = useCallback((n: number) => {
    setSegDestacado(n);
    setTab("transcripcion");
    setTimeout(() => document.getElementById(`seg-${n}`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 80);
  }, []);

  if (error && !datos) {
    return (
      <div className="space-y-4">
        <Aviso tono="alerta">{error}</Aviso>
        <B2BButton type="button" className={BTN_SEC} onClick={() => void recargar()}>Reintentar</B2BButton>
      </div>
    );
  }
  if (!datos) {
    return (
      <p className="flex items-center gap-2 py-10 text-cuerpo text-[var(--text-secondary)]" role="status">
        <Loader2 size={16} className="animate-spin" aria-hidden /> Cargando la reunión…
      </p>
    );
  }

  const { reunion, segmentos, compromisos } = datos;
  const reemplazarReunion = (r: Reunion) => setDatos((d) => (d ? { ...d, reunion: r } : d));
  /** Tras cambios que pueden mover compromisos o agenda se recarga todo desde el servidor. */
  const cambioReunion = (r: Reunion) => {
    reemplazarReunion(r);
    void recargar();
  };
  // Las pestañas Acta y PPC se rearman solo cuando cambia lo que muestran (no por editar la agenda, p. ej.), para no perder ediciones sin guardar.
  const firmaActa = `${reunion.estado}|${JSON.stringify(reunion.acta)}`;
  const firmaPpc = `${firmaActa}|${JSON.stringify(reunion.ppc)}`;
  const resumenCitas = reunion.acta ? resumenCitasActa(reunion.acta) : null;

  async function cambiarEstado(estado: EstadoAsistente, confirmarNoVerificadas?: boolean) {
    setTrabajando(true);
    try {
      const { reunion: r } = await api.cambiarEstado(reunionId, estado, confirmarNoVerificadas);
      reemplazarReunion(r);
      await recargar();
      setConfirmando(null);
      toast.success(
        estado === "revisado" ? "Acta marcada como revisada; sus compromisos pasan a seguimiento" : estado === "emitido" ? "Acta emitida" : "Reunión devuelta a borrador",
      );
    } catch (e) {
      toast.error(mensaje(e));
    } finally {
      setTrabajando(false);
    }
  }

  async function eliminar() {
    setTrabajando(true);
    try {
      await api.eliminar(reunionId);
      toast.success("Reunión eliminada");
      router.push(`/dashboard/proyectos/${proyectoId}/asistentes/reuniones`);
    } catch (e) {
      toast.error(mensaje(e));
      setTrabajando(false);
    }
  }

  async function pdf() {
    try {
      await api.abrirPdf(reunionId);
    } catch (e) {
      toast.error(mensaje(e));
    }
  }

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="space-y-6">
      <header className="flex flex-col gap-4 border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 @2xl:flex-row @2xl:items-start @2xl:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Etiqueta tono={reunion.estado === "emitido" ? "tinta" : "neutro"}>{ESTADO_TEXTO[reunion.estado]}</Etiqueta>
            <Etiqueta>{ETIQUETA_TIPO_REUNION[reunion.tipo]}</Etiqueta>
          </div>
          <h2 className="mt-2 break-words font-display text-titulo font-bold text-[var(--text-primary)]">{reunion.titulo}</h2>
          <p className="font-mono text-caption uppercase tracking-wide text-[var(--text-secondary)]">
            {fechaCL(reunion.fecha)}
            {reunion.hora ? ` · ${reunion.hora}` : ""}
            {reunion.lugar ? ` · ${reunion.lugar}` : ""}
          </p>
          {resumenCitas && resumenCitas.noVerificadas > 0 ? (
            <p className="mt-2">
              <Etiqueta tono="alerta">{resumenCitas.noVerificadas} cita(s) sin verificar en el acta</Etiqueta>
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {reunion.acta ? (
            <B2BButton type="button" className={BTN_SEC} onClick={() => void pdf()}>
              <FileDown size={14} aria-hidden /> PDF del acta
            </B2BButton>
          ) : null}
          {reunion.estado === "borrador" ? (
            <B2BButton type="button" className={BTN} disabled={!reunion.acta || trabajando} onClick={() => ((resumenCitas?.noVerificadas ?? 0) > 0 ? setConfirmando("revisar") : void cambiarEstado("revisado"))}>
              Marcar como revisada
            </B2BButton>
          ) : null}
          {reunion.estado === "revisado" ? (
            <>
              <B2BButton type="button" className={BTN} disabled={trabajando} onClick={() => setConfirmando("emitir")}>Emitir acta</B2BButton>
              <B2BButton type="button" className={BTN_SEC} disabled={trabajando} onClick={() => void cambiarEstado("borrador")}>Volver a borrador</B2BButton>
            </>
          ) : null}
          {reunion.estado !== "emitido" ? (
            <B2BButton type="button" className={BTN_SEC} disabled={trabajando} onClick={() => setConfirmando("eliminar")} aria-label="Eliminar reunión">
              <Trash2 size={14} aria-hidden />
            </B2BButton>
          ) : null}
        </div>
      </header>

      {reunion.estado === "borrador" && !reunion.acta ? (
        <p className="text-caption text-[var(--text-secondary)]">Para marcar la reunión como revisada primero necesitas un acta (pestaña Acta).</p>
      ) : null}

      {confirmando === "revisar" ? (
        <div className="space-y-2">
          <Aviso tono="alerta">
            El acta tiene {resumenCitas?.noVerificadas} cita(s) que el sistema no pudo verificar contra la transcripción. Revísalas en la pestaña Acta antes de continuar; si aun así quieres marcarla como revisada, confirma.
          </Aviso>
          <div className="flex flex-wrap gap-2">
            <B2BButton type="button" className={BTN} disabled={trabajando} onClick={() => void cambiarEstado("revisado", true)}>Confirmar: marcar como revisada</B2BButton>
            <B2BButton type="button" className={BTN_SEC} onClick={() => setConfirmando(null)}>Cancelar</B2BButton>
          </div>
        </div>
      ) : null}
      {confirmando === "emitir" ? (
        <div className="space-y-2">
          <Aviso tono="alerta">Una acta emitida ya no se puede editar. ¿Emitirla?</Aviso>
          <div className="flex flex-wrap gap-2">
            <B2BButton type="button" className={BTN} disabled={trabajando} onClick={() => void cambiarEstado("emitido")}>Sí, emitir</B2BButton>
            <B2BButton type="button" className={BTN_SEC} onClick={() => setConfirmando(null)}>Cancelar</B2BButton>
          </div>
        </div>
      ) : null}
      {confirmando === "eliminar" ? (
        <div className="space-y-2">
          <Aviso tono="alerta">Se elimina la reunión, su transcripción y el acta. Los compromisos manuales se conservan. Esto no se puede deshacer.</Aviso>
          <div className="flex flex-wrap gap-2">
            <B2BButton type="button" className={BTN} disabled={trabajando} onClick={() => void eliminar()}>Sí, eliminar</B2BButton>
            <B2BButton type="button" className={BTN_SEC} onClick={() => setConfirmando(null)}>Cancelar</B2BButton>
          </div>
        </div>
      ) : null}

      {!iaDisponible && !planCargando ? (
        <Aviso>
          Generar el acta con el asistente requiere un plan que incluya IA. Puedes cargar la transcripción, escribir el acta a mano y usar la agenda, los compromisos y el PPC. <Link href={HREF_PLANES} className="font-semibold underline underline-offset-4">Ver planes</Link>
        </Aviso>
      ) : null}

      <div role="tablist" aria-label="Secciones de la reunión" className="-mx-4 flex overflow-x-auto border-b border-[var(--border-default)] px-4 @md:mx-0 @md:px-0">
        {TABS.map((t) => (
          <B2BButton
            key={t.id}
            id={`tab-${t.id}`}
            role="tab"
            type="button"
            variant="ghost"
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            onClick={() => setTab(t.id)}
            className={`min-h-11 shrink-0 border-b-2 px-4 font-mono text-caption font-bold uppercase tracking-widest transition-colors ${
              tab === t.id ? "border-[var(--primary)] text-[var(--text-primary)]" : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {t.titulo}
          </B2BButton>
        ))}
      </div>

      {tab === "agenda" ? (
        <div role="tabpanel" id="panel-agenda" aria-labelledby="tab-agenda">
          <TabAgenda reunion={reunion} api={api} onCambio={reemplazarReunion} />
        </div>
      ) : null}
      {tab === "transcripcion" ? (
        <div role="tabpanel" id="panel-transcripcion" aria-labelledby="tab-transcripcion">
          <TabTranscripcion reunion={reunion} segmentos={segmentos} api={api} segmentoDestacado={segDestacado} onCambio={recargar} />
        </div>
      ) : null}
      {/* El acta queda montada (oculta) para no perder lo que se está editando al cambiar de pestaña. */}
      <div role="tabpanel" id="panel-acta" aria-labelledby="tab-acta" hidden={tab !== "acta"}>
        <TabActa key={firmaActa} reunion={reunion} api={api} iaDisponible={iaDisponible} onCambio={cambioReunion} onVerSegmento={verSegmento} />
      </div>
      {tab === "compromisos" ? (
        <div role="tabpanel" id="panel-compromisos" aria-labelledby="tab-compromisos">
          <TabCompromisos reunion={reunion} compromisos={compromisos} api={api} onVerSegmento={verSegmento} onCambio={recargar} />
        </div>
      ) : null}
      {tab === "ppc" ? (
        <div role="tabpanel" id="panel-ppc" aria-labelledby="tab-ppc">
          <TabPpc key={firmaPpc} reunion={reunion} api={api} onCambio={cambioReunion} onVerSegmento={verSegmento} />
        </div>
      ) : null}
    </motion.div>
  );
}
