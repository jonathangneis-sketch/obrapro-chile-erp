"use client";

import { useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  PLANTILLAS,
  ESPECIALIDADES_ORDEN,
  calcularLineaEspecializada,
  calcularTotalCubicacion,
  crearLineaVacia,
  type EspecialidadId,
  type LineaCubicacion,
  type TotalCubicacion,
} from "@/lib/engines/cubicacionEngine";
import { guardarCubicacion } from "@/lib/repositories/cubicacionRepo";
import { useAuth } from "@/contexts/AuthContext";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  Send,
  Save,
  Plus,
  Trash2,
  Calculator,
  Settings,
  AlertTriangle,
  Zap,
  Target,
  ShieldCheck,
  Flame,
  Sparkles,
  TrendingUp,
  Box,
} from "lucide-react";

export default function CubicacionPage() {
  const params = useParams();
  const router = useRouter();
  const proyectoId = params.id as string;
  // `guardarCubicacion` exige organizationId para escopar la escritura por
  // organización (patrón canónico de tenancy del proyecto). Sin él, el
  // documento quedaría fuera del aislamiento multi-tenant.
  const { sesion } = useAuth();

  const [lineas, setLineas] = useState<LineaCubicacion[]>([]);
  const [nombrePresupuesto, setNombrePresupuesto] = useState(
    "Nuevo Estudio de Cubicación",
  );

  const [especialidadSeleccionada, setEspecialidadSeleccionada] =
    useState<EspecialidadId>("excavacion");
  const [camposBorrador, setCamposBorrador] = useState<
    Record<string, number | string>
  >(crearLineaVacia("excavacion").campos);
  const [descripcionBorrador, setDescripcionBorrador] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const total: TotalCubicacion = useMemo(
    () => calcularTotalCubicacion(lineas),
    [lineas],
  );

  // Derived metrics for the Hero Dashboard
  const partidasCríticas = lineas.filter((l) =>
    [
      "hormigon",
      "enfierradura",
      "techumbre",
      "traslapes",
      "recubrimientos",
    ].includes(l.especialidad),
  ).length;
  const insumosCount = total.insumosTotales.length;
  const progresoCub = Math.min(100, Math.round((lineas.length / 20) * 100)); // Target 20 partidas

  const handleEspecialidadChange = (
    e: React.ChangeEvent<HTMLSelectElement>,
  ) => {
    const esp = e.target.value as EspecialidadId;
    setEspecialidadSeleccionada(esp);
    setCamposBorrador(crearLineaVacia(esp).campos);
    setDescripcionBorrador("");
  };

  const handleCampoChange = (key: string, value: string | number) => {
    setCamposBorrador((prev) => ({ ...prev, [key]: value }));
  };

  const agregarLinea = () => {
    const nuevaLinea = calcularLineaEspecializada(
      especialidadSeleccionada,
      camposBorrador,
      descripcionBorrador || PLANTILLAS[especialidadSeleccionada].nombre,
    );
    setLineas((prev) => [...prev, nuevaLinea]);
    setCamposBorrador(crearLineaVacia(especialidadSeleccionada).campos);
    setDescripcionBorrador("");
  };

  const eliminarLinea = (id: string) => {
    setLineas((prev) => prev.filter((l) => l.id !== id));
  };

  const handleSave = async () => {
    if (lineas.length === 0) return;
    // Sin organización activa no se puede escopar el documento — se avisa en
    // vez de guardar algo que quedaría huérfano de tenancy.
    if (!sesion?.organizationId) {
      alert(
        "Tu cuenta no tiene una organización activa. Vuelve a iniciar sesión antes de guardar.",
      );
      return;
    }
    setIsSaving(true);
    try {
      await guardarCubicacion({
        organizationId: sesion.organizationId,
        proyectoId,
        nombre: nombrePresupuesto,
        total,
      });
      toast.success("Cubicación guardada exitosamente.");
    } catch (error) {
      console.error(error);
      toast.error("Error al guardar la cubicación. Revisa la consola o contacta al soporte.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleN8nWebhook = async () => {
    if (lineas.length === 0) return;
    setIsSending(true);
    try {
      const payload = {
        proyectoId,
        nombre: nombrePresupuesto,
        totalNeto: total.subtotalNeto,
        unidadGlobal: total.unidad,
        insumosRequeridos: total.insumosTotales,
        detalleLineas: lineas,
        timestamp: new Date().toISOString(),
      };

      const response = await fetch("/api/webhooks/n8n", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        toast.success(
          "Enviado a n8n exitosamente. Se desencadenó el flujo automatizado.",
        );
      } else {
        toast.error("Error al enviar al webhook.");
      }
    } catch (error) {
      console.error(error);
      toast.error("Error de red al enviar el webhook.");
    } finally {
      setIsSending(false);
    }
  };

  const plantillaActual = PLANTILLAS[especialidadSeleccionada];

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-gray-200 font-sans selection:bg-blue-500/30">
      <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-8 animate-fade-in">
        {/* HERO DASHBOARD */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-gray-900 to-black border border-white/10 p-8 shadow-2xl">
          {/* Background Glow */}
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-600/20 rounded-full blur-[120px] -z-10 mix-blend-screen pointer-events-none" />
          <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-600/10 rounded-full blur-[100px] -z-10 mix-blend-screen pointer-events-none" />

          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-8 relative z-10">
            {/* Title Section */}
            <div className="space-y-4 max-w-xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-semibold uppercase tracking-widest shadow-[0_0_15px_rgba(59,130,246,0.1)]">
                <Sparkles size={14} className="animate-pulse" />
                ObraPro Enterprise{" "}
                <span className="text-white/50 font-normal">|</span> Engine v2.0
              </div>
              <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-white flex items-center gap-3">
                Cubicaciones
                <span className="text-sm align-top font-mono font-medium px-2 py-0.5 rounded-md bg-gradient-to-r from-orange-500 to-red-500 text-white shadow-lg shadow-orange-500/30">
                  IA BETA
                </span>
              </h1>
              <p className="text-gray-400 text-sm md:text-base leading-relaxed">
                42 motores normativos ejecutándose en tiempo real. Certificados
                bajo NCh y MOP. Tus estimaciones ahora son a prueba de balas.
              </p>

              {/* Badges Técnicas */}
              <div className="flex flex-wrap gap-2 pt-2">
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium">
                  <ShieldCheck size={14} /> Reglas MOP & NCh
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500/10 border border-orange-500/20 text-orange-400 text-xs font-medium">
                  <Flame size={14} /> Cálculo Inyectado
                </div>
              </div>
            </div>

            {/* Metrics & XP Ring */}
            <div className="flex items-center gap-8 bg-white/5 p-6 rounded-2xl border border-white/5 backdrop-blur-md">
              <div className="relative w-24 h-24 flex items-center justify-center shrink-0">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r="45"
                    fill="transparent"
                    stroke="rgba(255,255,255,0.1)"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                  <motion.circle
                    cx="50"
                    cy="50"
                    r="45"
                    fill="transparent"
                    stroke="url(#gradient)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray="283"
                    initial={{ strokeDashoffset: 283 }}
                    animate={{
                      strokeDashoffset: 283 - (283 * progresoCub) / 100,
                    }}
                    transition={{ duration: 1.5, ease: "easeOut" }}
                  />
                  <defs>
                    <linearGradient
                      id="gradient"
                      x1="0%"
                      y1="0%"
                      x2="100%"
                      y2="100%"
                    >
                      <stop offset="0%" stopColor="#3B82F6" />
                      <stop offset="100%" stopColor="#8B5CF6" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-xl font-bold text-white">
                    {progresoCub}%
                  </span>
                </div>
              </div>
              <div className="space-y-4 min-w-[140px]">
                <div>
                  <div className="text-xs text-gray-500 font-medium uppercase tracking-wider mb-1">
                    Partidas Evaluadas
                  </div>
                  <div className="text-2xl font-bold text-white flex items-baseline gap-1">
                    {lineas.length}{" "}
                    <span className="text-sm font-medium text-gray-500">
                      / 20
                    </span>
                  </div>
                </div>
                <div className="w-full h-1.5 bg-gray-800 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full bg-blue-500"
                    initial={{ width: 0 }}
                    animate={{
                      width: `${(partidasCríticas / Math.max(1, lineas.length)) * 100}%`,
                    }}
                  />
                </div>
                <div className="text-xs text-gray-400">
                  <strong className="text-blue-400">{partidasCríticas}</strong>{" "}
                  Críticas (Normadas)
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* WORKSPACE */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Panel Izquierdo: Input Form */}
          <div className="lg:col-span-1">
            <div className="bg-[#111113] rounded-2xl border border-white/10 shadow-xl overflow-hidden sticky top-6">
              <div className="p-5 border-b border-white/5 bg-white/[0.02]">
                <h2 className="text-sm font-semibold flex items-center gap-2 text-white">
                  <Zap size={16} className="text-yellow-400" />
                  Generador de Partidas
                </h2>
              </div>

              <div className="p-5 space-y-5">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-500 mb-2 uppercase tracking-widest">
                    Motor / Especialidad
                  </label>
                  <select
                    className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-gray-200 focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all outline-none"
                    value={especialidadSeleccionada}
                    onChange={handleEspecialidadChange}
                  >
                    {ESPECIALIDADES_ORDEN.map((key) => (
                      <option key={key} value={key} className="bg-gray-900">
                        {PLANTILLAS[key].icono} {PLANTILLAS[key].nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-gray-500 mb-2 uppercase tracking-widest">
                    Descripción
                  </label>
                  <input
                    type="text"
                    placeholder={`Ej: ${plantillaActual.nombre} piso 1`}
                    className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-gray-200 placeholder:text-gray-700 focus:ring-2 focus:ring-blue-500/50 outline-none transition-all"
                    value={descripcionBorrador}
                    onChange={(e) => setDescripcionBorrador(e.target.value)}
                  />
                </div>

                <div className="pt-4 border-t border-white/5 grid grid-cols-2 gap-4">
                  {plantillaActual.campos.map((campo) => (
                    <div
                      key={campo.key}
                      className={
                        campo.ancho === "lg" ? "col-span-2" : "col-span-1"
                      }
                    >
                      <label className="block text-[10px] font-semibold text-gray-500 mb-1.5 uppercase tracking-widest truncate">
                        {campo.label}{" "}
                        {campo.unidad && (
                          <span className="text-gray-600">
                            ({campo.unidad})
                          </span>
                        )}
                      </label>

                      {campo.tipo === "enum" ? (
                        <select
                          className="w-full bg-black border border-white/10 rounded-xl px-3 py-2.5 text-sm text-gray-300 focus:ring-2 focus:ring-blue-500/50 outline-none"
                          value={camposBorrador[campo.key] as string}
                          onChange={(e) =>
                            handleCampoChange(campo.key, e.target.value)
                          }
                        >
                          {campo.opciones?.map((opt) => (
                            <option
                              key={opt.value}
                              value={opt.value}
                              className="bg-gray-900"
                            >
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="number"
                          step={campo.paso || "any"}
                          className="w-full bg-black border border-white/10 rounded-xl px-3 py-2.5 text-sm text-gray-300 focus:ring-2 focus:ring-blue-500/50 outline-none"
                          value={camposBorrador[campo.key] as number}
                          onChange={(e) =>
                            handleCampoChange(campo.key, Number(e.target.value))
                          }
                        />
                      )}
                    </div>
                  ))}
                </div>

                <button
                  onClick={agregarLinea}
                  className="w-full mt-2 bg-white text-black hover:bg-gray-200 rounded-xl py-3.5 text-sm font-semibold transition-all flex justify-center items-center gap-2 shadow-[0_0_20px_rgba(255,255,255,0.1)]"
                >
                  <Plus size={16} /> Añadir al Presupuesto
                </button>
              </div>
            </div>
          </div>

          {/* Panel Derecho: Tabla y Resumen */}
          <div className="lg:col-span-2 space-y-6 flex flex-col">
            <div className="bg-[#111113] rounded-2xl border border-white/10 shadow-xl flex flex-col flex-1 min-h-[500px]">
              {/* Header Editor */}
              <div className="p-6 border-b border-white/5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white/[0.01]">
                <div className="flex-1 w-full relative group">
                  <input
                    type="text"
                    className="text-xl md:text-2xl font-bold bg-transparent text-white w-full border-b border-transparent focus:border-blue-500 outline-none transition-colors pb-1 placeholder:text-gray-700"
                    value={nombrePresupuesto}
                    onChange={(e) => setNombrePresupuesto(e.target.value)}
                    placeholder="Nombre del Estudio"
                  />
                  <div className="absolute right-0 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 text-xs text-gray-600 transition-opacity pointer-events-none">
                    Editar nombre
                  </div>
                </div>

                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={handleSave}
                    disabled={isSaving || lineas.length === 0}
                    className="flex items-center gap-2 px-4 py-2 bg-white/10 text-white rounded-lg hover:bg-white/20 transition disabled:opacity-50 text-sm font-medium border border-white/10"
                  >
                    {isSaving ? (
                      <span className="animate-spin">⌛</span>
                    ) : (
                      <Save size={16} />
                    )}
                    Guardar
                  </button>
                  <button
                    onClick={handleN8nWebhook}
                    disabled={isSending || lineas.length === 0}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-500 transition disabled:opacity-50 text-sm font-medium shadow-lg shadow-blue-900/20"
                  >
                    {isSending ? (
                      <span className="animate-spin">⌛</span>
                    ) : (
                      <Send size={16} />
                    )}
                    <span className="hidden sm:inline">Exportar a n8n</span>
                  </button>
                </div>
              </div>

              {/* Lista de Partidas */}
              <div className="flex-1 overflow-auto p-6 bg-black/20">
                {lineas.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-gray-600 py-12">
                    <Target size={48} className="mb-4 opacity-20" />
                    <p className="font-medium text-gray-400">
                      Presupuesto vacío
                    </p>
                    <p className="text-sm mt-1 text-gray-500">
                      Configura y añade partidas desde el panel de motores.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <AnimatePresence>
                      {lineas.map((linea, index) => (
                        <motion.div
                          initial={{ opacity: 0, y: 15, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, x: -20, scale: 0.98 }}
                          key={linea.id}
                          className="p-4 rounded-xl border border-white/5 bg-[#1A1A1D] hover:bg-[#1E1E22] group flex flex-col sm:flex-row items-start justify-between gap-4 transition-colors"
                        >
                          <div className="flex gap-4 items-start w-full">
                            <div className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center shrink-0 text-xl shadow-inner shadow-white/5">
                              {PLANTILLAS[linea.especialidad].icono}
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-bold text-gray-500 bg-black/50 px-2 py-0.5 rounded-md">
                                  #{index + 1}
                                </span>
                                <h4 className="font-semibold text-sm text-gray-200">
                                  {linea.descripcion}
                                </h4>
                                {["hormigon", "enfierradura"].includes(
                                  linea.especialidad,
                                ) && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-red-500/20 text-red-400 border border-red-500/20">
                                    Normado
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-gray-500 mt-1.5 font-mono">
                                {linea.resultado.nota}
                              </p>

                              {/* Insumos */}
                              {linea.resultado.insumos.length > 0 && (
                                <div className="mt-3 flex flex-wrap gap-2">
                                  {linea.resultado.insumos.map((ins, idx) => (
                                    <span
                                      key={idx}
                                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/5 border border-white/5 text-xs text-gray-300 shadow-sm"
                                    >
                                      <span className="font-bold text-white">
                                        {ins.cantidad}
                                      </span>{" "}
                                      <span className="text-gray-500">
                                        {ins.unidad}
                                      </span>{" "}
                                      de {ins.material}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-3 w-full sm:w-auto mt-2 sm:mt-0 border-t border-white/5 sm:border-0 pt-3 sm:pt-0">
                            <div className="text-left sm:text-right">
                              <div className="font-mono text-base font-bold text-white tracking-tight">
                                {linea.resultado.cantidadConMerma}{" "}
                                <span className="text-xs text-gray-500">
                                  {linea.resultado.unidad}
                                </span>
                              </div>
                              <div className="text-[10px] text-gray-500 font-mono">
                                Neto: {linea.resultado.cantidadNeta}
                              </div>
                            </div>
                            <button
                              onClick={() => eliminarLinea(linea.id)}
                              className="text-gray-500 hover:text-red-400 hover:bg-red-400/10 p-1.5 rounded-md transition opacity-100 sm:opacity-0 group-hover:opacity-100"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </div>

              {/* Consolidado */}
              {lineas.length > 0 && (
                <div className="p-6 border-t border-white/5 bg-[#151518] rounded-b-2xl">
                  <h3 className="text-xs font-semibold text-gray-400 mb-4 flex items-center gap-2 uppercase tracking-widest">
                    <Box size={14} className="text-gray-500" />
                    Consolidado de Insumos a Comprar
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {total.insumosTotales.map((ins, idx) => (
                      <div
                        key={idx}
                        className="bg-white/5 border border-white/10 rounded-xl p-4 shadow-sm hover:bg-white/10 transition-colors"
                      >
                        <div className="text-2xl font-bold text-white tracking-tight mb-1">
                          {ins.cantidad}{" "}
                          <span className="text-xs font-medium text-gray-500 uppercase">
                            {ins.unidad}
                          </span>
                        </div>
                        <div
                          className="text-xs text-gray-400 font-medium truncate"
                          title={ins.material}
                        >
                          {ins.material}
                        </div>
                      </div>
                    ))}
                    {total.insumosTotales.length === 0 && (
                      <div className="col-span-full text-sm text-gray-500 flex items-center gap-2 py-4">
                        <AlertTriangle size={14} /> Los motores actuales no
                        derivan insumos unitarios.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
