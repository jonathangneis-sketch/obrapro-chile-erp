"use client";

import { rutDeFicha } from "@/lib/rut";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { Calendar, Save } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";

import { B2BButton, B2BInput, B2BPanel } from "@/components/b2b";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { useAuth } from "@/contexts/AuthContext";
import { presupuestoMaestroService } from "@/lib/services/presupuestoMaestroService";
import {
  obtenerParteDiario,
  ParteDiarioData,
  ParteDiarioFoto,
} from "@/lib/services/parteDiarioService";
import { fechaHoyChile } from "@/lib/domain/hr/asistenciaHoy";
import { estadoAsistenciaRegistrada } from "@/lib/domain/obra/estadoAsistenciaParteDiario";

import { useParteDiarioStore } from "./store";
import {
  ParteDiarioContenido,
  ParteDiarioTabs,
  type ParteDiarioTab,
} from "./components/ParteDiarioNavegacion";
import { listarDotacion } from "@/lib/services/dotacionClient";
import { resolverFotoParteDiario } from "@/lib/services/storageService";
import { useGuardarParteDiario } from "./useGuardarParteDiario";

export default function ParteDiarioPage() {
  const params = useParams();
  const id = params?.id as string;
  const { user, sesion } = useAuth();

  const [activeTab, setActiveTab] = useState<ParteDiarioTab>("clima");
  const [loading, setLoading] = useState(true);
  // Si la carga falla no se abre el formulario (podría pisar lo guardado).
  const [errorCarga, setErrorCarga] = useState(false);
  const [reintento, setReintento] = useState(0);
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
    partidas,
    climaSeleccionado,
    hidratarParte,
    reset,
  } = useParteDiarioStore();

  const { guardar: handleSave } = useGuardarParteDiario({
    proyectoId: id,
    fechaStr,
    cerrado,
    setSaving,
  });

  const fechaHoy = new Date(`${fechaStr}T12:00:00`);

  useEffect(() => {
    // Descarta cargas de un día anterior si el usuario cambió de fecha.
    let vigente = true;
    async function loadData() {
      if (!sesion?.organizationId || !id) return;
      try {
        setLoading(true);
        setErrorCarga(false);
        setCerrado(false);
        // 1. Cargar Trabajadores (Dotación)
        // Por el servidor: el jefe de terreno no lee la ficha completa
        // (sueldo, banco) desde Firestore; recibe solo nombre, cargo y RUT.
        const trabajadoresData = await listarDotacion(id);
        if (!vigente) return;

        hidratarTrabajadores(
          trabajadoresData.map((t) => ({
            id: t.id,
            nombre: `${t.nombres} ${t.apellidos}`,
            cargo: t.cargoId || "Sin Cargo",
            rut: rutDeFicha(t.rut, t.id),
            estado: "sin_registro",
          })),
        );

        // 2. Cargar Partidas
        const partidasData = await presupuestoMaestroService.listPartidas(id);
        if (!vigente) return;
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
             * El datum físico canónico es `cantidadEjecutada`, que escribe la
             * transacción del propio parte diario. `metradoEjecutado` quedó
             * como respaldo de lectura para registros históricos y, si ninguno
             * existe, se deriva desde `avancePct` (cantidad × %/100).
             */
            cantidadAcumulada:
              p.cantidadEjecutada ??
              p.metradoEjecutado ??
              ((p.avancePct || 0) / 100) * p.cantidad,
            cantidadHoy: 0,
            especialidad: p.especialidad || "General",
          })),
        );

        const idToken = await user?.getIdToken();
        if (idToken) {
          const existente = await obtenerParteDiario(id, fechaStr, idToken);
          if (!vigente) return;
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
            if (!vigente) return;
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
                  rut: rutDeFicha(t.rut, t.id),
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
                    p.cantidadEjecutada ??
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
        if (!vigente) return;
        console.error("Error loading data for Parte Diario", error);
        toast.error("Error al cargar la dotación y presupuesto.");
        setErrorCarga(true);
      } finally {
        if (vigente) setLoading(false);
      }
    }
    loadData();
    return () => {
      vigente = false;
      reset();
    };
  }, [
    sesion?.organizationId,
    id,
    fechaStr,
    user,
    hidratarTrabajadores,
    hidratarPartidas,
    hidratarParte,
    reset,
    reintento,
  ]);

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

  if (errorCarga) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-sm text-[var(--text-secondary)]">
          No se pudo cargar el parte de este día; el formulario no se abre para no pisar lo guardado.
        </p>
        <B2BButton type="button" variant="primary" onClick={() => setReintento((n) => n + 1)}>Reintentar</B2BButton>
      </div>
    );
  }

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

  return (
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8 pb-24">
      <EncabezadoPagina
        seccion="Obra"
        titulo="Parte diario de obra"
        acciones={
          <div className="flex flex-wrap gap-2">
            <B2BButton
              type="button"
              icon={Save}
              cargando={saving}
              onClick={handleSave}
              disabled={saving || cerrado}
              className="whitespace-nowrap"
            >
              {saving
                ? "Procesando..."
                : cerrado
                  ? "Parte cerrado"
                  : "Guardar borrador"}
            </B2BButton>
            {!cerrado && (
              <B2BButton
                type="button"
                variant="outline"
                onClick={handleCerrar}
                disabled={saving}
                className="whitespace-nowrap"
              >
                Cerrar y emitir PDF
              </B2BButton>
            )}
          </div>
        }
      >
        <div className="mt-2 flex flex-col gap-1 text-[var(--text-secondary)]">
          <span className="flex flex-wrap items-center gap-2">
            <Calendar size={14} aria-hidden />
            <span className="text-[13px] font-medium capitalize">
              {format(fechaHoy, "EEEE dd 'de' MMMM, yyyy", { locale: es })}
            </span>
            <span className="w-40 max-w-full">
              <B2BInput
                aria-label="Fecha del reporte diario"
                type="date"
                value={fechaStr}
                max={fechaHoyChile()}
                onChange={(event) => setFechaStr(event.target.value)}
                className="py-1"
              />
            </span>
          </span>
          <span className="text-[11px]">
            Reporte operativo; no reemplaza al Libro de Obras oficial.
          </span>
          {cerrado && (
            <span
              role="status"
              className="text-[11px] font-bold text-[var(--status-success)]"
            >
              Cerrado e inmutable. Las correcciones se registran como
              anotaciones.
            </span>
          )}
        </div>
      </EncabezadoPagina>

      <div className="mb-4 flex justify-end">
        <Link
          href={`/dashboard/proyectos/${id}/ejecucion/parte-diario/historial`}
          prefetch={false}
          className="inline-flex min-h-10 items-center border border-[var(--border-default)] px-3 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]"
        >
          Historial de reportes diarios
        </Link>
      </div>

      <ParteDiarioTabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tieneClima={Boolean(climaSeleccionado)}
        tieneAvance={partidas.some((p) => p.cantidadHoy > 0)}
      />

      <B2BPanel relleno="normal" className="min-h-[500px]">
        <ParteDiarioContenido activeTab={activeTab} proyectoId={id} fecha={fechaStr} cerrado={cerrado} />
      </B2BPanel>
    </div>
  );
}
