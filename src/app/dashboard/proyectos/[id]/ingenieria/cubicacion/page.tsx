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

function GridEditor({ columnas, value = [], onChange }: { columnas: any[], value: any[], onChange: (v: any[]) => void }) {
  const addRow = () => {
    onChange([...value, {}]);
  };
  
  const updateRow = (index: number, key: string, val: any) => {
    const newVal = [...value];
    newVal[index] = { ...newVal[index], [key]: val };
    onChange(newVal);
  };
  
  const removeRow = (index: number) => {
    onChange(value.filter((_, i) => i !== index));
  };
  
  return (
    <div className="border rounded-xl overflow-hidden mt-1" style={{ borderColor: 'var(--border-default)', background: 'var(--bg-elevated)' }}>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[11px]">
          <thead className="bg-black/5 dark:bg-white/5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
            <tr>
              {columnas.map(col => <th key={col.key} className="px-2 py-2 font-semibold text-nowrap">{col.label} {col.unidad && `(${col.unidad})`}</th>)}
              <th className="px-2 py-2 w-8"></th>
            </tr>
          </thead>
          <tbody>
            {value.map((row, i) => (
              <tr key={i} className="border-b last:border-0" style={{ borderColor: 'var(--border-subtle)' }}>
                {columnas.map(col => (
                  <td key={col.key} className="p-1">
                    {col.tipo === 'enum' ? (
                      <select 
                        className="w-full bg-transparent border border-transparent hover:border-black/10 dark:hover:border-white/10 rounded px-1 py-1 outline-none focus:border-blue-500"
                        value={row[col.key] || ''}
                        onChange={e => updateRow(i, col.key, e.target.value)}
                      >
                        <option value=""></option>
                        {col.opciones?.map((opt: any) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                      </select>
                    ) : (
                      <input 
                        type={col.tipo === 'numero' ? 'number' : 'text'}
                        className="w-full bg-transparent border border-transparent hover:border-black/10 dark:hover:border-white/10 rounded px-1 py-1 outline-none focus:border-blue-500"
                        value={row[col.key] || ''}
                        onChange={e => updateRow(i, col.key, col.tipo === 'numero' ? Number(e.target.value) : e.target.value)}
                        placeholder={col.defaultValue?.toString()}
                      />
                    )}
                  </td>
                ))}
                <td className="p-1 text-center">
                  <button onClick={() => removeRow(i)} className="text-red-500/70 hover:text-red-500 transition-colors p-1 rounded-md hover:bg-red-500/10">×</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button onClick={addRow} className="w-full text-xs py-2 text-blue-500 hover:bg-blue-500/10 font-semibold transition-colors flex items-center justify-center gap-1">
        <Plus size={12} /> Añadir Fila
      </button>
    </div>
  );
}

export default function CubicacionPage() {
  const params = useParams();
  const router = useRouter();
  const proyectoId = params.id as string;
  // `guardarCubicacion` exige organizationId para escopar la escritura por
  // organización. Sin él el documento quedaría fuera del aislamiento
  // multi-tenant (y el typecheck fallaba, TS2345).
  // `user` se necesita para el ID token del envío a n8n (ver handleN8nWebhook).
  const { sesion, user } = useAuth();

  const [lineas, setLineas] = useState<LineaCubicacion[]>([]);
  const [nombrePresupuesto, setNombrePresupuesto] = useState(
    "Nuevo Estudio de Cubicación",
  );

  const [especialidadSeleccionada, setEspecialidadSeleccionada] =
    useState<EspecialidadId>("excavacion");
  const [camposBorrador, setCamposBorrador] = useState<
    Record<string, any>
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

  // El valor se deriva del contrato del motor: con la llegada del tipo de
  // campo "grid" un campo puede contener un arreglo de filas, no solo un
  // escalar, y esta firma quedó más estrecha que el estado que actualiza.
  const handleCampoChange = (
    key: string,
    value: LineaCubicacion["campos"][string],
  ) => {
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
      alert("Cubicación guardada exitosamente en Firestore.");
    } catch (error) {
      console.error(error);
      alert("Error al guardar.");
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

      // El endpoint pasó a exigir JWT (08-ago-2026): antes aceptaba cualquier
      // POST sin autenticar. Se envía el ID token igual que el resto de las
      // rutas protegidas del proyecto.
      const idToken = await user?.getIdToken();
      const response = await fetch("/api/webhooks/n8n", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        alert(
          "Enviado a n8n exitosamente. Se desencadenó el flujo automatizado.",
        );
      } else {
        // Antes cualquier fallo mostraba el mismo mensaje genérico. Ahora el
        // servidor distingue "no configurado" (503) de "n8n caído" (502), y
        // esa diferencia le importa al usuario: una la resuelve TI, la otra
        // es esperar y reintentar.
        const detalle = await response
          .json()
          .then((d: { message?: string; error?: string }) => d.message ?? d.error)
          .catch(() => null);
        alert(detalle ?? "Error al enviar al webhook.");
      }
    } catch (error) {
      console.error(error);
      alert("Error de red.");
    } finally {
      setIsSending(false);
    }
  };

  const plantillaActual = PLANTILLAS[especialidadSeleccionada];

  return (
    <div
      className="min-h-screen font-sans selection:bg-blue-500/30"
      style={{ background: "var(--bg-base)" }}
    >
      <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-8 animate-fade-in">
        {/* HERO DASHBOARD */}
        <div
          className="relative overflow-hidden rounded-3xl border p-8 shadow-sm"
          style={{
            background: "var(--bg-surface)",
            borderColor: "var(--border-default)",
          }}
        >
          {/* Background Elements */}
          <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/5 rounded-full blur-[100px] -z-10 pointer-events-none" />

          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-8 relative z-10">
            {/* Title Section */}
            <div className="space-y-4 max-w-xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 text-xs font-semibold uppercase tracking-widest">
                <Sparkles size={14} className="animate-pulse" />
                ObraPro Enterprise{" "}
                <span className="opacity-50 font-normal">|</span> Engine v2.0
              </div>
              <h1
                className="text-4xl md:text-5xl font-extrabold tracking-tight flex items-center gap-3 font-display"
                style={{ color: "var(--text-primary)" }}
              >
                Cubicaciones
                <span
                  className="text-sm align-top font-mono font-medium px-2 py-0.5 rounded-md text-white shadow-sm"
                  style={{ background: "var(--accent)" }}
                >
                  IA BETA
                </span>
              </h1>
              <p
                className="text-sm md:text-base leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                {/*
                  TEXTO CORREGIDO 07-ago-2026: decía "42 motores normativos
                  ejecutándose en tiempo real. Certificados bajo NCh y MOP.
                  Tus estimaciones ahora son a prueba de balas."
                  Tres afirmaciones falsas: no son 42 motores (el proyecto
                  tiene 29 en lib/engines/), nada está "certificado" bajo NCh
                  ni MOP (no existe tal certificación para este software), y
                  "a prueba de balas" promete una garantía que ningún cálculo
                  de cubicación puede dar. El motor SÍ implementa las reglas
                  citadas — eso es lo que se puede afirmar, y es suficiente.
                */}
                Cálculo de cubicaciones con las reglas de NCh 204, NCh 353,
                Manual MOP 3.7 y OGUC Art. 5.7.5 implementadas en el motor.
                Revisa siempre los resultados antes de presupuestar.
              </p>

              {/* Badges Técnicas */}
              <div className="flex flex-wrap gap-2 pt-2">
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-500 text-xs font-medium">
                  <ShieldCheck size={14} /> Reglas MOP & NCh
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500/10 border border-orange-500/20 text-orange-600 dark:text-orange-500 text-xs font-medium">
                  <Flame size={14} /> Cálculo Inyectado
                </div>
              </div>
            </div>

            {/* Metrics & XP Ring */}
            <div
              className="flex items-center gap-8 p-6 rounded-2xl border"
              style={{
                background: "var(--bg-elevated)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="relative w-24 h-24 flex items-center justify-center shrink-0">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r="45"
                    fill="transparent"
                    stroke="var(--border-subtle)"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                  <motion.circle
                    cx="50"
                    cy="50"
                    r="45"
                    fill="transparent"
                    stroke="var(--primary)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray="283"
                    initial={{ strokeDashoffset: 283 }}
                    animate={{
                      strokeDashoffset: 283 - (283 * progresoCub) / 100,
                    }}
                    transition={{ duration: 1.5, ease: "easeOut" }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span
                    className="text-xl font-bold font-display"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {progresoCub}%
                  </span>
                </div>
              </div>
              <div className="space-y-4 min-w-[140px]">
                <div>
                  <div
                    className="text-xs font-medium uppercase tracking-wider mb-1"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Partidas Evaluadas
                  </div>
                  <div
                    className="text-2xl font-bold flex items-baseline gap-1"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {lineas.length}{" "}
                    <span
                      className="text-sm font-medium"
                      style={{ color: "var(--text-muted)" }}
                    >
                      / 20
                    </span>
                  </div>
                </div>
                <div
                  className="w-full h-1.5 rounded-full overflow-hidden"
                  style={{ background: "var(--border-subtle)" }}
                >
                  <motion.div
                    className="h-full"
                    style={{ background: "var(--primary)" }}
                    initial={{ width: 0 }}
                    animate={{
                      width: `${(partidasCríticas / Math.max(1, lineas.length)) * 100}%`,
                    }}
                  />
                </div>
                <div
                  className="text-xs"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <strong style={{ color: "var(--primary)" }}>
                    {partidasCríticas}
                  </strong>{" "}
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
            <div
              className="rounded-2xl border shadow-sm overflow-hidden sticky top-6"
              style={{
                background: "var(--bg-surface)",
                borderColor: "var(--border-default)",
              }}
            >
              <div
                className="p-5 border-b"
                style={{
                  borderColor: "var(--border-subtle)",
                  background: "var(--bg-elevated)",
                }}
              >
                <h2
                  className="text-sm font-semibold flex items-center gap-2"
                  style={{ color: "var(--text-primary)" }}
                >
                  <Zap size={16} className="text-yellow-500" />
                  Generador de Partidas
                </h2>
              </div>

              <div className="p-5 space-y-5">
                <div>
                  <label
                    className="block text-[11px] font-semibold mb-2 uppercase tracking-widest"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Motor / Especialidad
                  </label>
                  <select
                    className="w-full border rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500/50 outline-none transition-all"
                    style={{
                      background: "var(--bg-base)",
                      color: "var(--text-primary)",
                      borderColor: "var(--border-default)",
                    }}
                    value={especialidadSeleccionada}
                    onChange={handleEspecialidadChange}
                  >
                    {ESPECIALIDADES_ORDEN.map((key) => (
                      <option key={key} value={key}>
                        {PLANTILLAS[key].icono} {PLANTILLAS[key].nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    className="block text-[11px] font-semibold mb-2 uppercase tracking-widest"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Descripción
                  </label>
                  <input
                    type="text"
                    placeholder={`Ej: ${plantillaActual.nombre} piso 1`}
                    className="w-full border rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500/50 outline-none transition-all"
                    style={{
                      background: "var(--bg-base)",
                      color: "var(--text-primary)",
                      borderColor: "var(--border-default)",
                    }}
                    value={descripcionBorrador}
                    onChange={(e) => setDescripcionBorrador(e.target.value)}
                  />
                </div>

                <div
                  className="pt-4 border-t grid grid-cols-2 gap-4"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  {plantillaActual.campos.map((campo) => (
                    <div
                      key={campo.key}
                      className={
                        campo.ancho === "lg" ? "col-span-2" : "col-span-1"
                      }
                    >
                      <label
                        className="block text-[10px] font-semibold mb-1.5 uppercase tracking-widest truncate"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {campo.label}{" "}
                        {campo.unidad && <span>({campo.unidad})</span>}
                      </label>

                      {campo.tipo === "grid" ? (
                        <GridEditor 
                          columnas={campo.columnas || []} 
                          value={(camposBorrador[campo.key] as any[]) || []}
                          onChange={(val) => handleCampoChange(campo.key, val)}
                        />
                      ) : campo.tipo === "enum" ? (
                        <select
                          className="w-full border rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500/50 outline-none"
                          style={{
                            background: "var(--bg-base)",
                            color: "var(--text-primary)",
                            borderColor: "var(--border-default)",
                          }}
                          value={camposBorrador[campo.key] as string}
                          onChange={(e) =>
                            handleCampoChange(campo.key, e.target.value)
                          }
                        >
                          {campo.opciones?.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="number"
                          step={campo.paso || "any"}
                          className="w-full border rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500/50 outline-none"
                          style={{
                            background: "var(--bg-base)",
                            color: "var(--text-primary)",
                            borderColor: "var(--border-default)",
                          }}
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
                  className="w-full mt-2 rounded-xl py-3.5 text-sm font-semibold transition-all flex justify-center items-center gap-2 text-white shadow-sm hover:opacity-90"
                  style={{ background: "var(--primary)" }}
                >
                  <Plus size={16} /> Añadir al Presupuesto
                </button>
              </div>
            </div>
          </div>

          {/* Panel Derecho: Tabla y Resumen */}
          <div className="lg:col-span-2 space-y-6 flex flex-col">
            <div
              className="rounded-2xl border shadow-sm flex flex-col flex-1 min-h-[500px]"
              style={{
                background: "var(--bg-surface)",
                borderColor: "var(--border-default)",
              }}
            >
              {/* Header Editor */}
              <div
                className="p-6 border-b flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
                style={{
                  borderColor: "var(--border-subtle)",
                  background: "var(--bg-elevated)",
                }}
              >
                <div className="flex-1 w-full relative group">
                  <input
                    type="text"
                    className="text-xl md:text-2xl font-bold bg-transparent w-full border-b border-transparent focus:border-blue-500 outline-none transition-colors pb-1"
                    style={{ color: "var(--text-primary)" }}
                    value={nombrePresupuesto}
                    onChange={(e) => setNombrePresupuesto(e.target.value)}
                    placeholder="Nombre del Estudio"
                  />
                  <div
                    className="absolute right-0 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 text-xs transition-opacity pointer-events-none"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Editar nombre
                  </div>
                </div>

                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={handleSave}
                    disabled={isSaving || lineas.length === 0}
                    className="flex items-center gap-2 px-4 py-2 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition disabled:opacity-50 text-sm font-medium"
                    style={{
                      background: "var(--bg-base)",
                      color: "var(--text-primary)",
                      borderColor: "var(--border-subtle)",
                    }}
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
                    className="flex items-center gap-2 px-4 py-2 text-white rounded-lg hover:opacity-90 transition disabled:opacity-50 text-sm font-medium shadow-sm"
                    style={{ background: "var(--primary)" }}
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
              <div
                className="flex-1 overflow-auto p-6"
                style={{ background: "var(--bg-base)" }}
              >
                {lineas.length === 0 ? (
                  <div
                    className="h-full flex flex-col items-center justify-center py-12"
                    style={{ color: "var(--text-muted)" }}
                  >
                    <Target size={48} className="mb-4 opacity-20" />
                    <p
                      className="font-medium"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Presupuesto vacío
                    </p>
                    <p className="text-sm mt-1">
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
                          className="p-4 rounded-xl border group flex flex-col sm:flex-row items-start justify-between gap-4 transition-colors"
                          style={{
                            background: "var(--bg-surface)",
                            borderColor: "var(--border-subtle)",
                          }}
                        >
                          <div className="flex gap-4 items-start w-full">
                            <div
                              className="w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 text-xl"
                              style={{
                                background: "var(--bg-elevated)",
                                borderColor: "var(--border-subtle)",
                              }}
                            >
                              {PLANTILLAS[linea.especialidad].icono}
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <span
                                  className="text-[10px] font-bold px-2 py-0.5 rounded-md"
                                  style={{
                                    background: "var(--bg-elevated)",
                                    color: "var(--text-muted)",
                                  }}
                                >
                                  #{index + 1}
                                </span>
                                <h4
                                  className="font-semibold text-sm"
                                  style={{ color: "var(--text-primary)" }}
                                >
                                  {linea.descripcion}
                                </h4>
                                {["hormigon", "enfierradura"].includes(
                                  linea.especialidad,
                                ) && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20">
                                    Normado
                                  </span>
                                )}
                              </div>
                              <p
                                className="text-xs mt-1.5 font-mono"
                                style={{ color: "var(--text-secondary)" }}
                              >
                                {linea.resultado.nota}
                              </p>

                              {/* Insumos */}
                              {linea.resultado.insumos.length > 0 && (
                                <div className="mt-3 flex flex-wrap gap-2">
                                  {linea.resultado.insumos.map((ins, idx) => (
                                    <span
                                      key={idx}
                                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs shadow-sm"
                                      style={{
                                        background: "var(--bg-elevated)",
                                        borderColor: "var(--border-subtle)",
                                        color: "var(--text-secondary)",
                                      }}
                                    >
                                      <span
                                        className="font-bold"
                                        style={{ color: "var(--text-primary)" }}
                                      >
                                        {ins.cantidad}
                                      </span>{" "}
                                      <span
                                        style={{ color: "var(--text-muted)" }}
                                      >
                                        {ins.unidad}
                                      </span>{" "}
                                      de {ins.material}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>

                          <div
                            className="flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-3 w-full sm:w-auto mt-2 sm:mt-0 border-t sm:border-0 pt-3 sm:pt-0"
                            style={{ borderColor: "var(--border-subtle)" }}
                          >
                            <div className="text-left sm:text-right">
                              <div
                                className="font-mono text-base font-bold tracking-tight"
                                style={{ color: "var(--text-primary)" }}
                              >
                                {linea.resultado.cantidadConMerma}{" "}
                                <span
                                  className="text-xs"
                                  style={{ color: "var(--text-muted)" }}
                                >
                                  {linea.resultado.unidad}
                                </span>
                              </div>
                              <div
                                className="text-[10px] font-mono"
                                style={{ color: "var(--text-muted)" }}
                              >
                                Neto: {linea.resultado.cantidadNeta}
                              </div>
                            </div>
                            <button
                              onClick={() => eliminarLinea(linea.id)}
                              className="p-1.5 rounded-md transition opacity-100 sm:opacity-0 group-hover:opacity-100"
                              style={{ color: "var(--text-muted)" }}
                              title="Eliminar partida"
                            >
                              <Trash2
                                size={16}
                                className="hover:text-red-500"
                              />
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
                <div
                  className="p-6 border-t rounded-b-2xl"
                  style={{
                    borderColor: "var(--border-subtle)",
                    background: "var(--bg-elevated)",
                  }}
                >
                  <h3
                    className="text-xs font-semibold mb-4 flex items-center gap-2 uppercase tracking-widest"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    <Box size={14} style={{ color: "var(--text-muted)" }} />
                    Consolidado de Insumos a Comprar
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {total.insumosTotales.map((ins, idx) => (
                      <div
                        key={idx}
                        className="border rounded-xl p-4 shadow-sm"
                        style={{
                          background: "var(--bg-surface)",
                          borderColor: "var(--border-subtle)",
                        }}
                      >
                        <div
                          className="text-2xl font-bold tracking-tight mb-1"
                          style={{ color: "var(--text-primary)" }}
                        >
                          {ins.cantidad}{" "}
                          <span
                            className="text-xs font-medium uppercase"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {ins.unidad}
                          </span>
                        </div>
                        <div
                          className="text-xs font-medium truncate"
                          style={{ color: "var(--text-secondary)" }}
                          title={ins.material}
                        >
                          {ins.material}
                        </div>
                      </div>
                    ))}
                    {total.insumosTotales.length === 0 && (
                      <div
                        className="col-span-full text-sm flex items-center gap-2 py-4"
                        style={{ color: "var(--text-muted)" }}
                      >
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
