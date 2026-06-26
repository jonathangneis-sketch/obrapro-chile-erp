"use client";

import { use, useEffect, useState } from "react";
import { expedienteService } from "@/lib/services/expedienteService";
import type { ExpedienteDOM } from "@/lib/domain/permisos/tipos";
import { useRouter } from "next/navigation";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { FolderKanban, AlertTriangle } from "lucide-react";

export default function ExpedienteDOMPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: proyectoId } = use(params);
  const router = useRouter();

  const [expediente, setExpediente] = useState<ExpedienteDOM | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const [fechaIngreso, setFechaIngreso] = useState("");
  const [municipalidad, setMunicipalidad] = useState("");

  useEffect(() => {
    cargar();
  }, [proyectoId]);

  async function cargar() {
    setCargando(true);
    try {
      const data = await expedienteService.cargar(proyectoId);
      setExpediente(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setCargando(false);
    }
  }

  const inicializar = async () => {
    try {
      await expedienteService.inicializar(proyectoId, "org-temp", "PERMISO_EDIFICACION", "usuario-test");
      await cargar();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    }
  };

  const ingresar = async () => {
    if (!fechaIngreso || !municipalidad) {
      setError("Fecha de ingreso y municipalidad son requeridas");
      return;
    }
    try {
      setError("");
      await expedienteService.ingresarADOM(proyectoId, fechaIngreso, municipalidad, "EXP-123", "usuario-test");
      await cargar();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    }
  };

  const getBreadcrumbs = () => [
    { label: "Dashboard", href: "/dashboard" },
    { label: "Proyectos", href: "/dashboard/proyectos" },
    { label: proyectoId, href: `/dashboard/proyectos/${proyectoId}` },
    { label: "Expediente DOM" },
  ];

  if (cargando) {
    return (
      <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
        <Breadcrumbs items={getBreadcrumbs()} />
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-zinc-800 rounded-md w-1/3"></div>
          <div className="h-4 bg-zinc-800 rounded-md w-1/4"></div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-md p-6 h-64"></div>
        </div>
      </div>
    );
  }

  if (!expediente) {
    return (
      <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
        <Breadcrumbs items={getBreadcrumbs()} />
        <div className="text-center py-12 border-2 border-dashed border-zinc-800 rounded-md bg-zinc-950/50">
          <FolderKanban className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-zinc-100">No hay expediente aún</h3>
          <p className="text-sm text-zinc-400 mb-6 max-w-md mx-auto">
            Aún no se ha generado un expediente para este proyecto. El expediente te permite agrupar todos los documentos y hacer seguimiento a los plazos legales (Ley 21.718).
          </p>
          <button
            onClick={inicializar}
            className="bg-blue-600 text-white px-6 py-2.5 text-sm font-semibold rounded-md hover:bg-blue-500 transition-colors"
          >
            Inicializar Expediente (Permiso Edificación)
          </button>
        </div>
      </div>
    );
  }

  // Calculo de progreso
  const documentosAprobados = expediente.documentos.filter(d => d.estado === "APROBADO").length;
  const progreso = Math.round((documentosAprobados / Math.max(1, expediente.documentos.length)) * 100);

  const getStatusMap = (estado: string) => {
    if (estado === "EN_PREPARACION") return "pendiente";
    if (estado === "EN_REVISION") return "revision";
    if (estado === "APROBADO") return "aprobado";
    if (estado === "OBSERVADO") return "observado";
    return "pendiente";
  };

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-8 text-zinc-100">
      <Breadcrumbs items={getBreadcrumbs()} />

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-100 mb-2">Expediente DOM</h1>
          <div className="flex gap-3 text-sm">
            <StatusBadge status={getStatusMap(expediente.estado)} label={expediente.estado.replace("_", " ")} />
            <span className="text-zinc-400 font-mono text-xs mt-1 border border-zinc-800 px-2 py-0.5 rounded-sm bg-zinc-900">
              {expediente.tipoPermiso.replace("_", " ")}
            </span>
          </div>
        </div>
        
        <div className="w-full md:w-64 bg-zinc-900 border border-zinc-800 p-4 rounded-md">
          <div className="flex justify-between text-sm mb-2">
            <span className="text-zinc-400">Progreso</span>
            <span className="font-mono tabular-nums font-semibold text-blue-400">{progreso}%</span>
          </div>
          <div className="w-full bg-zinc-800 rounded-full h-2 overflow-hidden">
            <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${progreso}%` }}></div>
          </div>
          <p className="text-xs text-zinc-500 mt-2 text-right">{documentosAprobados}/{expediente.documentos.length} listos</p>
        </div>
      </div>

      {error && (
        <div className="bg-red-900/30 text-red-400 p-4 rounded-md border border-red-800 text-sm flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <p><strong>Error: </strong>{error}</p>
        </div>
      )}

      {expediente.estado === "EN_PREPARACION" && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-md p-6 space-y-5">
          <div>
            <h2 className="font-semibold text-lg text-zinc-100">Ingreso a Dirección de Obras</h2>
            <p className="text-sm text-zinc-400 mt-1">
              Registra la fecha en que el expediente físico/digital fue ingresado para empezar a computar los plazos legales automáticamente.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-zinc-300 mb-1">Municipalidad</label>
              <input 
                type="text" 
                value={municipalidad} 
                onChange={(e) => setMunicipalidad(e.target.value)}
                placeholder="Ej: Las Condes"
                className="w-full bg-zinc-950 border border-zinc-800 p-2.5 text-sm rounded-md text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-zinc-300 mb-1">Fecha de Ingreso DOM</label>
              <input 
                type="date" 
                value={fechaIngreso} 
                onChange={(e) => setFechaIngreso(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 p-2.5 text-sm rounded-md text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20"
              />
            </div>
          </div>
          <button
            onClick={ingresar}
            className="bg-blue-600 text-white px-4 py-3 text-sm font-semibold rounded-md hover:bg-blue-500 transition-colors w-full"
          >
            Registrar Ingreso y Calcular Plazo Ley 21.718
          </button>
        </div>
      )}

      {expediente.estado !== "EN_PREPARACION" && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-md p-6 space-y-4">
          <h2 className="font-semibold text-lg text-zinc-100">Seguimiento Ley 21.718</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div className="space-y-1">
              <span className="text-zinc-400 block">Fecha de Ingreso</span>
              <span className="font-mono tabular-nums text-zinc-100">{expediente.fechaIngreso}</span>
              <span className="text-zinc-400 block mt-4">Municipalidad</span>
              <span className="font-semibold text-zinc-100">{expediente.municipalidad}</span>
            </div>
            <div className="space-y-2 bg-red-900/10 p-5 rounded-md border border-red-900/50 flex flex-col justify-center">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-500" />
                <span className="text-red-400 font-semibold uppercase tracking-wide text-xs">Vencimiento Legal Pronunciamiento</span>
              </div>
              <span className="text-red-400 text-2xl font-mono tabular-nums font-bold">
                {expediente.fechaVencimientoLegal ? new Date(expediente.fechaVencimientoLegal).toLocaleDateString() : 'N/A'}
              </span>
              <span className="text-zinc-500 text-xs">(30 días hábiles)</span>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-4">
        <h2 className="font-semibold text-lg text-zinc-100 border-b border-zinc-800 pb-3">Checklist de Documentos (OGUC)</h2>
        <ul className="space-y-2">
          {expediente.documentos.map(doc => {
            const docStatusMap = getStatusMap(doc.estado);
            return (
              <li key={doc.id} className="flex flex-col sm:flex-row sm:justify-between sm:items-center bg-zinc-900/50 p-4 rounded-md border border-zinc-800 text-sm gap-3">
                <span className="font-medium text-zinc-300">{doc.nombre}</span>
                <StatusBadge status={docStatusMap} label={doc.estado} className="self-start sm:self-auto" />
              </li>
            );
          })}
        </ul>
      </div>

    </div>
  );
}
