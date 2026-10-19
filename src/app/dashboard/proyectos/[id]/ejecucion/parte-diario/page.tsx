"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  CloudSun,
  Users,
  TrendingUp,
  Save,
  CheckCircle2,
  Calendar,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { es } from "date-fns/locale";

import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { useAuth } from "@/contexts/AuthContext";
import { FinanzasRepository } from "@/lib/repositories/FinanzasRepository";
import { presupuestoMaestroService } from "@/lib/services/presupuestoMaestroService";
import {
  guardarParteDiario,
  ParteDiarioData,
} from "@/lib/services/parteDiarioService";

import { useParteDiarioStore } from "./store";
import { ClimaTab } from "./components/ClimaTab";
import { AsistenciaTab } from "./components/AsistenciaTab";
import { AvanceTab } from "./components/AvanceTab";
import { RRHHRepository } from "@/lib/repositories/RRHHRepo";

export default function ParteDiarioPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;
  const { user, sesion } = useAuth();

  const [activeTab, setActiveTab] = useState<"clima" | "asistencia" | "avance">(
    "clima",
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const {
    hidratarTrabajadores,
    hidratarPartidas,
    trabajadores,
    partidas,
    climaSeleccionado,
    fotos,
    novedades,
    reset,
  } = useParteDiarioStore();

  const fechaHoy = new Date();
  const fechaStr = format(fechaHoy, "yyyy-MM-dd");

  useEffect(() => {
    async function loadData() {
      if (!sesion?.organizationId || !id) return;
      try {
        setLoading(true);
        // 1. Cargar Trabajadores (Dotación)
        const rrhhRepo = new RRHHRepository();
        const trabajadoresData = await rrhhRepo.listTrabajadores(
          sesion.organizationId,
          id,
        );

        hidratarTrabajadores(
          trabajadoresData.map((t) => ({
            id: t.rut, // asumiendo RUT como ID
            nombre: `${t.nombres} ${t.apellidos}`,
            cargo: t.cargoId || "Sin Cargo",
            rut: t.rut,
            estado: "presente", // default presente para hacer más rápido el ingreso
          })),
        );

        // 2. Cargar Partidas
        const partidasData = await presupuestoMaestroService.listPartidas(id);
        hidratarPartidas(
          partidasData.map((p) => ({
            id: p.id,
            nombre: p.descripcion,
            unidad: p.unidad,
            cantidadTotal: p.cantidad,
            /**
             * Bug corregido (oct-2026): esto era `p.costoIncurridoTotal`, un
             * campo de DINERO en pesos, usado como cantidad física acumulada en
             * m²/kg. El parte mostraba "85 m² de 90 m²" con números que en
             * realidad eran costos, y el % de avance se calculaba sobre esa
             * base equivocada.
             *
             * `Partida` no guarda el metrado ejecutado de forma separada: lo
             * que sí tiene es `avancePct`, así que el acumulado físico se
             * DERIVA de ahí: acumulado = % de avance × cantidad del contrato.
             * Es la única lectura coherente mientras no exista un campo
             * `metradoEjecutado` propio en el presupuesto maestro.
             */
            cantidadAcumulada:
              p.metradoEjecutado ?? ((p.avancePct || 0) / 100) * p.cantidad,
            cantidadHoy: 0,
            especialidad: p.especialidad || "General",
          })),
        );
      } catch (error) {
        console.error("Error loading data for Parte Diario", error);
        toast.error("Error al cargar la dotación y presupuesto.");
      } finally {
        setLoading(false);
      }
    }
    loadData();
    return () => reset();
  }, [sesion?.organizationId, id]);

  const handleSave = async () => {
    if (!sesion?.organizationId) return;

    // Validaciones básicas
    if (!climaSeleccionado) {
      toast.error("Debes seleccionar una condición climática.");
      setActiveTab("clima");
      return;
    }

    setSaving(true);
    try {
      const payload: ParteDiarioData = {
        asistencia: trabajadores.map((t) => ({
          trabajadorId: t.id,
          nombre: t.nombre,
          rut: t.rut,
          cargo: t.cargo,
          estado: t.estado,
        })),
        avance: partidas
          .filter((p) => p.cantidadHoy > 0)
          .map((p) => ({
            partidaId: p.id,
            nombre: p.nombre,
            unidad: p.unidad,
            cantidadHoy: p.cantidadHoy,
          })),
        clima: {
          condicion: climaSeleccionado,
          fotosUrls: fotos.map((f) => f.preview), // En versión prod subir a Storage real
          novedades: novedades,
        },
      };

      await guardarParteDiario(sesion.organizationId, id, fechaStr, payload);

      toast.success("Parte Diario guardado exitosamente.", {
        description: "El avance físico y la asistencia han sido registrados.",
      });
      router.push(`/dashboard/proyectos/${id}/ejecucion`);
    } catch (error) {
      console.error(error);
      toast.error("Error al guardar el parte diario.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center">
        <div className="w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
        <span className="mt-4 text-[12px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">
          Cargando entorno de obra...
        </span>
      </div>
    );
  }

  const tabs = [
    { id: "clima", label: "Clima & Notas", icon: CloudSun },
    { id: "asistencia", label: "Asistencia", icon: Users },
    { id: "avance", label: "Avance Físico", icon: TrendingUp },
  ] as const;

  return (
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8 pb-24">
      {/* ── HEADER ── */}
      <EncabezadoPagina
        seccion="Obra"
        titulo="Parte diario de obra"
        acciones={
          <button
            onClick={handleSave}
            disabled={saving}
            className="h-10 px-6 justify-center whitespace-nowrap rounded-xl bg-[var(--text-primary)] text-[var(--bg-base)] text-[12px] font-bold uppercase tracking-widest hover:brightness-110 active:scale-95 transition-all flex items-center gap-2 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? (
              <div className="w-4 h-4 border-2 border-[var(--bg-base)]/30 border-t-[var(--bg-base)] rounded-full animate-spin" />
            ) : (
              <Save size={14} aria-hidden />
            )}
            {saving ? "Guardando..." : "Guardar Parte"}
          </button>
        }
      >
        <div className="mt-2 flex items-center gap-2 text-[var(--text-secondary)]">
          <Calendar size={14} aria-hidden />
          <span className="text-[13px] font-medium capitalize">
            {format(fechaHoy, "EEEE dd 'de' MMMM, yyyy", { locale: es })}
          </span>
        </div>
      </EncabezadoPagina>

      {/* ── TABS NAV ── */}
      <div className="flex items-center gap-1 overflow-x-auto bg-[var(--bg-surface)] border border-[var(--border-default)] p-1 rounded-2xl mb-6">
        {tabs.map((t) => {
          const Icon = t.icon;
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={cn(
                "flex-1 shrink-0 whitespace-nowrap px-3 flex items-center justify-center gap-2 h-10 rounded-xl text-[12px] font-bold uppercase tracking-wider transition-all relative z-10",
                isActive
                  ? "text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-base)]/50",
              )}
            >
              {isActive && (
                <motion.div
                  layoutId="parteDiarioTab"
                  className="absolute inset-0 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl shadow-[0_2px_10px_rgba(0,0,0,0.02)] -z-10"
                  transition={{ type: "spring", bounce: 0.15, duration: 0.4 }}
                />
              )}
              <Icon size={14} strokeWidth={isActive ? 2.5 : 2} />
              {t.label}

              {/* Badges de validación/estado */}
              {t.id === "clima" && climaSeleccionado && (
                <CheckCircle2
                  size={12}
                  className="text-[var(--status-success)] ml-1"
                />
              )}
              {t.id === "avance" && partidas.some((p) => p.cantidadHoy > 0) && (
                <div className="ml-1 w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-pulse" />
              )}
            </button>
          );
        })}
      </div>

      {/* ── CONTENIDO ── */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-3xl p-4 @md:p-6 @3xl:p-8 min-h-[500px]">
        <AnimatePresence mode="wait">
          {activeTab === "clima" && (
            <motion.div
              key="clima"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <ClimaTab />
            </motion.div>
          )}

          {activeTab === "asistencia" && (
            <motion.div
              key="asistencia"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <AsistenciaTab />
            </motion.div>
          )}

          {activeTab === "avance" && (
            <motion.div
              key="avance"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <AvanceTab />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
