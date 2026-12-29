"use client";

import { fechaISOChile } from "@/lib/utils/fechaChile";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  Clock,
  FileText,
  Loader2,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BKpi } from "@/components/b2b/B2BKpi";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { CertificadosEspecialidades } from "@/components/permisos/CertificadosEspecialidades";
import TarjetaTramite from "@/components/permisos/TarjetaTramite";
import {
  BASE_NORMATIVA,
  ENTIDADES,
  TIPOS_TRAMITE,
} from "@/components/permisos/tramites";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { useAuth } from "@/contexts/AuthContext";
import {
  tramitesService,
  type Tramite,
} from "@/lib/services/tramitesService";

let _uid = 0;
function uid() {
  return `tramite_${Date.now()}_${++_uid}`;
}

function nuevaTramite(proyectoId: string): Tramite {
  return {
    id: uid(),
    proyectoId,
    nombre: TIPOS_TRAMITE[0],
    entidad: ENTIDADES[0],
    estado: "pendiente",
    fechaIngreso: fechaISOChile(),
    fechaVencimiento: "",
    numero: "",
    notas: "",
  };
}

export default function PermisosPage() {
  const { user } = useAuth();
  const { proyectoActivo, proyectoId } = useProyectoActivo();
  const [tramites, setTramites] = useState<Tramite[]>([]);
  const [cargando, setCargando] = useState(true);
  const [expandido, setExpandido] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  // Cargar desde Firestore
  useEffect(() => {
    if (!proyectoId || !user) {
      const timer = setTimeout(() => setCargando(false), 0);
      return () => clearTimeout(timer);
    }
    const load = async () => {
      setCargando(true);
      try {
        const data = await tramitesService.listByProyecto(proyectoId);
        setTramites(data);
      } catch (err) {
        console.error("Error al cargar trámites:", err);
        toast.error("Ocurrió un error al cargar el expediente.");
      } finally {
        setCargando(false);
      }
    };
    void load();
  }, [proyectoId, user]);

  // Último estado conocido, para guardar sin ejecutar efectos dentro de setState.
  const tramitesRef = useRef<Tramite[]>([]);
  useEffect(() => {
    tramitesRef.current = tramites;
  }, [tramites]);

  // Un temporizador por trámite: editar A y luego B no descarta el guardado de A.
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);

  const guardarTramite = useCallback(async (t: Tramite) => {
    setGuardando(true);
    try {
      await tramitesService.save(t);
    } catch (err) {
      console.error("Error al guardar trámite:", err);
      toast.error(
        "No se pudo guardar el trámite. Revisa tu conexión e inténtalo de nuevo.",
      );
    } finally {
      setGuardando(false);
    }
  }, []);

  const agregar = useCallback(async () => {
    if (!proyectoId) return;
    const t = nuevaTramite(proyectoId);
    setTramites((prev) => [...prev, t]);
    setExpandido(t.id);
    try {
      setGuardando(true);
      await tramitesService.save(t);
    } catch (err) {
      console.error("Error al crear trámite:", err);
      // No dejar en pantalla un trámite que no existe en la base de datos.
      setTramites((prev) => prev.filter((x) => x.id !== t.id));
      setExpandido(null);
      toast.error("No se pudo crear el trámite. Inténtalo de nuevo.");
    } finally {
      setGuardando(false);
    }
  }, [proyectoId]);

  const actualizar = useCallback(
    (id: string, campo: keyof Tramite, valor: unknown) => {
      setTramites((prev) =>
        prev.map((t) => (t.id === id ? { ...t, [campo]: valor } : t)),
      );
      const previo = timersRef.current.get(id);
      if (previo) clearTimeout(previo);
      timersRef.current.set(
        id,
        setTimeout(() => {
          timersRef.current.delete(id);
          const t = tramitesRef.current.find((x) => x.id === id);
          if (t) void guardarTramite(t);
        }, 1500),
      );
    },
    [guardarTramite],
  );

  const eliminar = useCallback(async (id: string) => {
    const previo = tramitesRef.current.find((t) => t.id === id);
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setTramites((prev) => prev.filter((t) => t.id !== id));
    setExpandido(null);
    try {
      setGuardando(true);
      await tramitesService.delete(id);
    } catch (err) {
      console.error("Error al eliminar trámite:", err);
      if (previo) setTramites((prev) => [...prev, previo]);
      toast.error("No se pudo eliminar el trámite.");
    } finally {
      setGuardando(false);
    }
  }, []);

  const pendientes = tramites.filter((t) => t.estado === "pendiente").length;
  const rechazados = tramites.filter((t) => t.estado === "rechazado").length;

  const kpis = [
    {
      etiqueta: "Total trámites",
      valor: tramites.length,
      icono: FileText,
      alerta: false,
    },
    {
      etiqueta: "Aprobados",
      valor: tramites.filter((t) => t.estado === "aprobado").length,
      icono: CheckCircle2,
      alerta: false,
    },
    {
      etiqueta: "En tramitación",
      valor: tramites.filter((t) => t.estado === "en_tramitacion").length,
      icono: Clock,
      alerta: false,
    },
    {
      etiqueta: "Pendientes",
      valor: pendientes,
      icono: AlertTriangle,
      alerta: pendientes > 0,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-24 pt-4 @md:px-6 @3xl:px-8">
      <div className="mb-6 flex min-h-10 flex-wrap items-center gap-3">
        <Link
          href={`/dashboard/proyectos/${proyectoId}`}
          className="inline-flex min-h-10 items-center gap-2 border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)]"
        >
          <ChevronLeft size={14} aria-hidden /> Dashboard
        </Link>

        {guardando && (
          <span
            role="status"
            className="ml-auto flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]"
          >
            <span
              aria-hidden
              className="h-2 w-2 animate-pulse bg-[var(--status-warning)]"
            />
            Sincronizando…
          </span>
        )}
      </div>

      <EncabezadoPagina
        seccion={
          proyectoActivo?.nombre
            ? `Permisos y normativa · ${proyectoActivo.nombre}`
            : "Permisos y normativa"
        }
        icono={ShieldCheck}
        titulo="Expediente DOM"
        descripcion="Control normativo centralizado Ley 20.016"
        acciones={
          <B2BButton
            icon={Plus}
            onClick={agregar}
            disabled={!proyectoId || cargando}
          >
            Nuevo trámite
          </B2BButton>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 @3xl:grid-cols-4">
        {kpis.map((k) => (
          <B2BKpi
            key={k.etiqueta}
            etiqueta={k.etiqueta}
            valor={k.valor}
            icono={k.icono}
            alerta={k.alerta}
            nota={rechazados > 0 && k.etiqueta === "Total trámites" ? `${rechazados} rechazado(s)` : undefined}
          />
        ))}
      </div>

      {cargando && (
        <B2BPanel relleno="amplio" className="flex items-center gap-3">
          <Loader2
            size={18}
            className="animate-spin text-[var(--primary)]"
            aria-hidden
          />
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--text-muted)]">
            Cargando expediente…
          </p>
        </B2BPanel>
      )}

      {!cargando && !proyectoId && (
        <B2BPanel vacio className="text-center">
          <div className="px-4 py-12">
            <AlertTriangle
              size={36}
              className="mx-auto mb-4 text-[var(--status-warning)] opacity-60"
              aria-hidden
            />
            <p className="mb-2 font-mono text-xs font-bold uppercase tracking-widest text-[var(--status-warning)]">
              Sin proyecto activo
            </p>
            <p className="mb-4 text-sm text-[var(--text-secondary)]">
              Selecciona una obra para abrir su expediente municipal.
            </p>
            <Link
              href="/dashboard/proyectos"
              className="inline-flex min-h-10 items-center justify-center border border-[var(--text-primary)] bg-[var(--text-primary)] px-4 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--bg-surface)] transition-colors hover:opacity-90"
            >
              Ir a proyectos
            </Link>
          </div>
        </B2BPanel>
      )}

      {!cargando && proyectoId && tramites.length === 0 && (
        <B2BPanel vacio className="text-center">
          <div className="px-4 py-12">
            <ShieldCheck
              size={36}
              className="mx-auto mb-4 text-[var(--text-muted)] opacity-50"
              aria-hidden
            />
            <p className="mb-2 font-mono text-xs font-bold uppercase tracking-widest text-[var(--text-muted)]">
              Expediente vacío
            </p>
            <p className="mx-auto mb-4 max-w-md text-sm text-[var(--text-secondary)]">
              Abre el primer trámite municipal o certificado de especialidad
              para llevar el control de fechas, observaciones y estado.
            </p>
            <div className="flex justify-center">
              <B2BButton icon={Plus} onClick={agregar}>
                Agregar trámite
              </B2BButton>
            </div>
          </div>
        </B2BPanel>
      )}

      {!cargando && tramites.length > 0 && (
        <div className="space-y-2">
          {tramites.map((tramite) => (
            <TarjetaTramite
              key={tramite.id}
              tramite={tramite}
              abierto={expandido === tramite.id}
              onToggle={() =>
                setExpandido((prev) =>
                  prev === tramite.id ? null : tramite.id,
                )
              }
              onActualizar={actualizar}
              onEliminar={eliminar}
            />
          ))}
        </div>
      )}

      {proyectoId && <CertificadosEspecialidades key={proyectoId} proyectoId={proyectoId} />}

      {tramites.length > 0 && (
        <B2BPanel relleno="normal" className="mt-8">
          <p className="mb-3 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
            Base normativa
          </p>
          <div className="flex flex-wrap gap-4">
            {BASE_NORMATIVA.map(({ icon: Icono, label }) => (
              <span
                key={label}
                className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--primary)]"
              >
                <Icono size={11} aria-hidden /> {label}
              </span>
            ))}
          </div>
        </B2BPanel>
      )}
    </div>
  );
}
