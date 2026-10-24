"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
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
import { presupuestoMaestroService } from "@/lib/services/presupuestoMaestroService";
import {
  guardarParteDiario,
  obtenerParteDiario,
  ParteDiarioData,
  ParteDiarioFoto,
} from "@/lib/services/parteDiarioService";
import { fechaHoyChile } from "@/lib/domain/hr/asistenciaHoy";
import { horasPerdidasRegistradas } from "@/lib/domain/obra/parteDiario";
import { estadoAsistenciaRegistrada } from "@/lib/domain/obra/estadoAsistenciaParteDiario";

import { useParteDiarioStore } from "./store";
import { ClimaTab } from "./components/ClimaTab";
import { AsistenciaTab } from "./components/AsistenciaTab";
import { AvanceTab } from "./components/AvanceTab";
import { OperacionTab } from "./components/OperacionTab";
import { RRHHRepository } from "@/lib/repositories/RRHHRepo";
import {
  resolverFotoParteDiario,
  uploadParteDiarioFoto,
} from "@/lib/services/storageService";

export default function ParteDiarioPage() {
  const params = useParams();
  const id = params?.id as string;
  const { user, sesion } = useAuth();

  const [activeTab, setActiveTab] = useState<
    "clima" | "asistencia" | "avance" | "operacion"
  >("clima");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [cerrado, setCerrado] = useState(false);
  const [fechaStr, setFechaStr] = useState(() => {
    const hoy = fechaHoyChile();
    const indicada =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("fecha")
        : null;
    return indicada && indicada <= hoy && /^\d{4}-\d{2}-\d{2}$/.test(indicada)
      ? indicada
      : hoy;
  });

  const {
    hidratarTrabajadores,
    hidratarPartidas,
    trabajadores,
    partidas,
    climaSeleccionado,
    fotos,
    novedades,
    operativo,
    hidratarParte,
    reset,
  } = useParteDiarioStore();

  const fechaHoy = new Date(`${fechaStr}T12:00:00`);

  useEffect(() => {
    async function loadData() {
      if (!sesion?.organizationId || !id) return;
      try {
        setLoading(true);
        setCerrado(false);
        // 1. Cargar Trabajadores (Dotación)
        const rrhhRepo = new RRHHRepository();
        const trabajadoresData = await rrhhRepo.listTrabajadores(
          sesion.organizationId,
          id,
        );

        hidratarTrabajadores(
          trabajadoresData.map((t) => ({
            id: t.id,
            nombre: `${t.nombres} ${t.apellidos}`,
            cargo: t.cargoId || "Sin Cargo",
            rut: t.rut,
            estado: "sin_registro",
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

        const idToken = await user?.getIdToken();
        if (idToken) {
          const existente = await obtenerParteDiario(id, fechaStr, idToken);
          setCerrado(
            (existente as (ParteDiarioData & { estado?: string }) | null)
              ?.estado === "cerrado",
          );
          if (existente) {
            const fotosGuardadas: ParteDiarioFoto[] =
              existente.clima?.fotos ??
              (existente.clima?.fotosUrls ?? []).map((url, index) => ({
                id: `legada-${index}`,
                leyenda: `Foto ${index + 1}`,
                nombre: `Foto ${index + 1}`,
                url,
                ruta: "",
                ancho: 0,
                alto: 0,
                bytes: 0,
                tomadaEn: "",
              }));
            const fotosConPreview = await Promise.all(
              fotosGuardadas.map(async (foto, index) => ({
                id: foto.id ?? `guardada-${index}`,
                nombre: foto.leyenda ?? foto.nombre ?? `Foto ${index + 1}`,
                preview: foto.ruta
                  ? await resolverFotoParteDiario(foto.ruta)
                  : (foto.url ?? ""),
                tamanio: foto.bytes ?? 0,
                ruta: foto.ruta,
                ancho: foto.ancho,
                alto: foto.alto,
                tomadaEn: foto.tomadaEn,
                leyenda: foto.leyenda,
              })),
            );
            const asistenciaGuardada = new Map(
              (existente.asistencia ?? []).map((a) => [a.trabajadorId, a]),
            );
            hidratarParte({
              trabajadores: trabajadoresData.map((t) => {
                const guardado = asistenciaGuardada.get(t.id);
                return {
                  id: t.id,
                  nombre: `${t.nombres} ${t.apellidos}`,
                  cargo: t.cargoId || "Sin Cargo",
                  rut: t.rut,
                  estado: estadoAsistenciaRegistrada(guardado?.estado),
                };
              }),
              partidas: partidasData.map((p) => {
                const guardado = (existente.avance ?? []).find(
                  (a) => a.partidaId === p.id,
                );
                return {
                  id: p.id,
                  nombre: p.descripcion,
                  unidad: p.unidad,
                  cantidadTotal: p.cantidad,
                  cantidadAcumulada:
                    p.metradoEjecutado ??
                    ((p.avancePct || 0) / 100) * p.cantidad,
                  cantidadHoy: guardado?.cantidadHoy ?? 0,
                  especialidad: p.especialidad || "General",
                };
              }),
              clima: existente.clima?.condicion as typeof climaSeleccionado,
              fotos: fotosConPreview,
              novedades: existente.clima?.novedades ?? [],
              operativo: existente.operativo,
            });
          }
        }
      } catch (error) {
        console.error("Error loading data for Parte Diario", error);
        toast.error("Error al cargar la dotación y presupuesto.");
      } finally {
        setLoading(false);
      }
    }
    loadData();
    return () => reset();
  }, [
    sesion?.organizationId,
    id,
    fechaStr,
    user,
    hidratarTrabajadores,
    hidratarPartidas,
    hidratarParte,
    reset,
  ]);

  const handleSave = async () => {
    if (cerrado) return;
    if (!sesion?.organizationId) return;

    setSaving(true);
    try {
      if (!sesion.organizationId)
        throw new Error("La sesión no tiene organización activa.");
      const fotosPendientes: { id: string; nombre: string; file: File }[] = [];
      const sinConexion = !navigator.onLine;
      const fotosPersistidas = await Promise.all(
        fotos.map(async (foto) => {
          if (!foto.file && foto.ruta) {
            return {
              ruta: foto.ruta,
              leyenda: foto.leyenda ?? foto.nombre,
              bytes: foto.tamanio,
              ancho: foto.ancho ?? null,
              alto: foto.alto ?? null,
              tomadaEn: foto.tomadaEn ?? "",
            };
          }
          let archivo = foto.file;
          if (!archivo && foto.preview.startsWith("data:image/")) {
            const blob = await (await fetch(foto.preview)).blob();
            archivo = new File([blob], foto.nombre || `${foto.id}.jpg`, {
              type: blob.type,
              lastModified: Date.now(),
            });
          }
          if (!archivo)
            throw new Error(
              `La fotografía ${foto.nombre} no tiene respaldo en Storage.`,
            );
          if (sinConexion) {
            fotosPendientes.push({
              id: foto.id,
              nombre: foto.nombre,
              file: archivo,
            });
            return null;
          }
          const subida = await uploadParteDiarioFoto(
            sesion.organizationId!,
            id,
            fechaStr,
            foto.id,
            archivo,
          );
          return subida;
        }),
      );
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
        operativo,
        paralizacion: {
          horasPerdidas: horasPerdidasRegistradas(operativo.horasPerdidas),
          causa: operativo.causaParalizacion || null,
        },
        clima: {
          condicion: climaSeleccionado,
          fotos: fotosPersistidas.filter(
            (foto): foto is NonNullable<typeof foto> => foto !== null,
          ),
          novedades: novedades,
        },
      };

      const idToken = await user?.getIdToken();
      if (!idToken) throw new Error("No se pudo verificar la sesión.");
      const resultado = await guardarParteDiario(
        id,
        fechaStr,
        payload,
        idToken,
        fotosPendientes,
      );
      if (resultado === "queued") {
        toast.info(
          "Parte guardado en este dispositivo; se sincronizará al volver la conexión.",
        );
      } else {
        toast.success("Reporte diario guardado como borrador editable.");
      }
    } catch (error) {
      console.error(error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Error al guardar el parte diario.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCerrar = async () => {
    if (!user || cerrado) return;
    if (!navigator.onLine) {
      toast.error("El cierre del reporte requiere conexión a internet.");
      return;
    }
    setSaving(true);
    try {
      const idToken = await user.getIdToken();
      const response = await fetch(
        `/api/proyectos/${encodeURIComponent(id)}/partes-diarios/${encodeURIComponent(fechaStr)}/cerrar`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${idToken}` },
        },
      );
      const result = (await response.json().catch(() => ({}))) as {
        error?: string;
        pdfArchivado?: boolean;
      };
      if (!response.ok)
        throw new Error(result.error ?? "No se pudo cerrar el reporte diario.");
      setCerrado(true);
      const pdf = await fetch(
        `/api/proyectos/${encodeURIComponent(id)}/partes-diarios/${encodeURIComponent(fechaStr)}/pdf`,
        {
          headers: { Authorization: `Bearer ${idToken}` },
        },
      );
      if (!pdf.ok)
        throw new Error(
          "El reporte se cerró, pero no se pudo descargar el PDF.",
        );
      const blob = await pdf.blob();
      const url = URL.createObjectURL(blob);
      const enlace = document.createElement("a");
      enlace.href = url;
      enlace.download = `RDO-${fechaStr}.pdf`;
      enlace.click();
      URL.revokeObjectURL(url);
      if (result.pdfArchivado === false)
        toast.warning(
          "El parte quedó cerrado, pero Storage no archivó el PDF; se regenera desde el snapshot al solicitarlo.",
        );
      else toast.success("Reporte cerrado y PDF emitido.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "No se pudo cerrar el reporte.",
      );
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
    { id: "operacion", label: "Jornada y registro operativo", icon: Calendar },
  ] as const;

  return (
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8 pb-24">
      {/* ── HEADER ── */}
      <EncabezadoPagina
        seccion="Obra"
        titulo="Parte diario de obra"
        acciones={
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleSave}
              disabled={saving || cerrado}
              className="h-10 px-6 justify-center whitespace-nowrap rounded-xl bg-[var(--text-primary)] text-[var(--bg-base)] text-[12px] font-bold uppercase tracking-widest hover:brightness-110 active:scale-95 transition-all flex items-center gap-2 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? (
                <div className="w-4 h-4 border-2 border-[var(--bg-base)]/30 border-t-[var(--bg-base)] rounded-full animate-spin" />
              ) : (
                <Save size={14} aria-hidden />
              )}
              {saving
                ? "Procesando..."
                : cerrado
                  ? "Parte cerrado"
                  : "Guardar borrador"}
            </button>
            {!cerrado && (
              <button
                onClick={handleCerrar}
                disabled={saving}
                className="h-10 px-5 rounded-xl border border-[var(--primary)] text-[var(--primary)] text-[12px] font-bold uppercase tracking-widest disabled:opacity-50"
              >
                Cerrar y emitir PDF
              </button>
            )}
          </div>
        }
      >
        <div className="mt-2 flex flex-col gap-1 text-[var(--text-secondary)]">
          <span className="flex items-center gap-2">
            <Calendar size={14} aria-hidden />
            <span className="text-[13px] font-medium capitalize">
              {format(fechaHoy, "EEEE dd 'de' MMMM, yyyy", { locale: es })}
            </span>
            <input
              aria-label="Fecha del reporte diario"
              type="date"
              value={fechaStr}
              max={fechaHoyChile()}
              onChange={(event) => setFechaStr(event.target.value)}
              className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 py-1 text-xs"
            />
          </span>
          <span className="text-[11px]">
            Reporte operativo; no reemplaza al Libro de Obras oficial.
          </span>
          {cerrado && (
            <span className="text-[11px] font-bold text-[var(--status-success)]">
              Cerrado e inmutable. Las correcciones se registran como
              anotaciones.
            </span>
          )}
        </div>
      </EncabezadoPagina>

      <div className="mb-4 flex justify-end">
        <Link
          href={`/dashboard/proyectos/${id}/ejecucion/parte-diario/historial`}
          className="rounded-lg border border-[var(--border-default)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
        >
          Historial de reportes diarios
        </Link>
      </div>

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
          {activeTab === "operacion" && (
            <motion.div
              key="operacion"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <OperacionTab />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
