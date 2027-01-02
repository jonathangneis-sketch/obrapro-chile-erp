"use client";

import React, { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sun,
  Cloud,
  CloudRain,
  Wind,
  CloudSnow,
  CloudLightning,
  Camera,
  X,
  Upload,
  AlertCircle,
  Plus,
  CheckCircle2,
} from "lucide-react";
import {
  useParteDiarioStore,
  CondicionClima,
  NovedadItem,
} from "../store";
import { useWeather } from "@/hooks/useWeather";
import { toast } from "sonner";
import { MENSAJE_OBRA_SIN_UBICACION } from "@/lib/domain/proyectos/coordenadasObra";

// ── Config clima ──────────────────────────────────────────────────────────────
interface ClimaDef {
  id: CondicionClima;
  label: string;
  icon: React.ReactNode;
  color: string;
  bg: string;
}

const CLIMAS: ClimaDef[] = [
  {
    id: "despejado",
    label: "Despejado",
    icon: <Sun size={22} />,
    color: "var(--status-warning)",
    bg: "color-mix(in srgb, var(--status-warning) 12%, transparent)",
  },
  {
    id: "parcialmente_nublado",
    label: "Parc. Nublado",
    icon: <Cloud size={22} />,
    color: "var(--text-secondary)",
    bg: "color-mix(in srgb, var(--text-secondary) 12%, transparent)",
  },
  {
    id: "nublado",
    label: "Nublado",
    icon: <Cloud size={22} />,
    color: "var(--accent)",
    bg: "color-mix(in srgb, var(--accent) 12%, transparent)",
  },
  {
    id: "lluvia_leve",
    label: "Lluvia Leve",
    icon: <CloudRain size={22} />,
    color: "var(--status-info)",
    bg: "color-mix(in srgb, var(--status-info) 12%, transparent)",
  },
  {
    id: "lluvia_fuerte",
    label: "Lluvia Fuerte",
    icon: <CloudRain size={22} />,
    color: "var(--status-warning)",
    bg: "color-mix(in srgb, var(--status-warning) 12%, transparent)",
  },
  {
    id: "viento_fuerte",
    label: "Viento Fuerte",
    icon: <Wind size={22} />,
    color: "var(--primary)",
    bg: "color-mix(in srgb, var(--primary) 12%, transparent)",
  },
  {
    id: "tormenta",
    label: "Tormenta",
    icon: <CloudLightning size={22} />,
    color: "var(--status-error)",
    bg: "color-mix(in srgb, var(--status-error) 12%, transparent)",
  },
  {
    id: "neblina",
    label: "Neblina",
    icon: <CloudSnow size={22} />,
    color: "var(--text-muted)",
    bg: "color-mix(in srgb, var(--text-muted) 12%, transparent)",
  },
];

const CLIMAS_ALERTA: CondicionClima[] = [
  "lluvia_fuerte",
  "tormenta",
  "viento_fuerte",
];

const TIPO_NOVEDAD = {
  info: {
    label: "Info",
    color: "var(--status-info)",
    bg: "color-mix(in srgb, var(--status-info) 10%, transparent)",
  },
  alerta: {
    label: "Alerta",
    color: "var(--status-warning)",
    bg: "color-mix(in srgb, var(--status-warning) 10%, transparent)",
  },
  incidente: {
    label: "Incidente",
    color: "var(--status-error)",
    bg: "color-mix(in srgb, var(--status-error) 10%, transparent)",
  },
};

// ── Componente ────────────────────────────────────────────────────────────────
export function ClimaTab({
  coords,
}: {
  /** Coordenadas de la obra. `undefined` = cargando · `null` = sin ubicación. */
  coords?: { lat: number; lng: number } | null;
}) {
  const {
    climaSeleccionado,
    setClima,
    fotos,
    agregarFoto,
    eliminarFoto,
    novedades,
    agregarNovedad,
    eliminarNovedad,
  } = useParteDiarioStore();

  const [novTexto, setNovTexto] = useState("");
  const [novTipo, setNovTipo] = useState<NovedadItem["tipo"]>("info");
  const [dragover, setDragover] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const { fetchWeather, loading: loadingClima } = useWeather();

  const climaActual = CLIMAS.find((c) => c.id === climaSeleccionado);
  const esClimaRiesgoso =
    climaSeleccionado && CLIMAS_ALERTA.includes(climaSeleccionado);

  const procesarArchivos = (archivos: FileList | null) => {
    if (!archivos) return;
    const disponibles = Math.max(0, 30 - fotos.length);
    const seleccionados = Array.from(archivos).slice(0, disponibles);
    if (seleccionados.length < archivos.length) {
      toast.error("El parte admite un máximo de 30 fotografías.");
    }
    seleccionados.forEach((archivo) => {
      if (!archivo.type.startsWith("image/")) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        agregarFoto({
          id: `foto_${Date.now()}_${Math.random()}`,
          nombre: archivo.name,
          preview: e.target?.result as string,
          tamanio: archivo.size,
          file: archivo,
        });
      };
      reader.readAsDataURL(archivo);
    });
  };

  const handleAgregarNovedad = () => {
    if (!novTexto.trim()) return;
    agregarNovedad({
      id: `nov_${Date.now()}`,
      texto: novTexto.trim(),
      tipo: novTipo,
      hora: new Date().toLocaleTimeString("es-CL", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    });
    setNovTexto("");
  };

  const handleAutocompletar = async () => {
    // Sin coordenadas de la obra NO se consulta: antes se usaba Santiago como
    // respaldo y el libro de obra quedaba con el clima de otra ciudad.
    if (coords === undefined) {
      toast.info("Leyendo la ubicación de la obra. Inténtalo en un momento.", { id: "clima" });
      return;
    }
    if (coords === null) {
      toast.error(MENSAJE_OBRA_SIN_UBICACION, { id: "clima" });
      return;
    }
    const { lat, lng } = coords;

    toast.loading("Obteniendo clima actual (OpenWeather)...", { id: "clima" });
    try {
      const weatherData = await fetchWeather(lat, lng);

      if (weatherData) {
        const cond = weatherData.condicion.toLowerCase();
        let mapped: CondicionClima = "despejado";
        if (cond.includes("tormenta")) mapped = "tormenta";
        else if (
          cond.includes("nieve") ||
          cond.includes("neblina") ||
          cond.includes("niebla")
        )
          mapped = "neblina";
        else if (
          cond.includes("fuerte") ||
          cond.includes("intensa") ||
          cond.includes("extrema") ||
          cond.includes("moderada")
        )
          mapped = "lluvia_fuerte";
        else if (
          cond.includes("lluvia") ||
          cond.includes("llovizna") ||
          cond.includes("chubascos")
        )
          mapped = "lluvia_leve";
        else if (cond.includes("parcial") || cond.includes("dispersas"))
          mapped = "parcialmente_nublado";
        else if (cond.includes("nublado") || cond.includes("nubes"))
          mapped = "nublado";

        setClima(mapped);
        toast.success(
          `Clima actualizado: ${weatherData.temperatura}°C, ${weatherData.condicion}`,
          { id: "clima" },
        );
      } else {
        toast.dismiss("clima");
      }
    } catch {
      toast.error("Error al obtener clima desde OpenWeather", { id: "clima" });
    }
  };

  return (
    <div className="space-y-4">
      <div
        className="rounded-2xl p-4 relative overflow-hidden"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
        }}
      >
        <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
          <p
            style={{
              fontSize: "11px",
              color: "var(--text-muted)",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          >
            Condición Climática
          </p>
          <button
            onClick={handleAutocompletar}
            disabled={loadingClima}
            style={{
              fontSize: "10px",
              fontWeight: 700,
              color: "var(--primary)",
              background: "var(--primary-muted)",
              padding: "4.0px 8px",
              borderRadius: "8px",
              border: "none",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              opacity: loadingClima ? 0.6 : 1,
            }}
          >
            <Cloud size={12} />
            {loadingClima ? "Cargando..." : "Autocompletar (OpenWeather)"}
          </button>
        </div>
        <div className="grid grid-cols-2 @md:grid-cols-4 gap-2">
          {CLIMAS.map((c) => {
            const activo = climaSeleccionado === c.id;
            return (
              <motion.button
                key={c.id}
                whileTap={{ scale: 0.92 }}
                onClick={() => setClima(c.id)}
                style={{
                  minHeight: "68px",
                  borderRadius: "14px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  border: activo
                    ? `2px solid ${c.color}`
                    : "2px solid transparent",
                  background: activo ? c.bg : "var(--bg-elevated)",
                  color: activo ? c.color : "var(--text-muted)",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                  WebkitTapHighlightColor: "transparent",
                }}
              >
                {c.icon}
                <span
                  style={{
                    fontSize: "9.5px",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    lineHeight: 1.2,
                    textAlign: "center",
                  }}
                >
                  {c.label}
                </span>
                {activo && (
                  <CheckCircle2 size={12} style={{ position: "absolute" }} />
                )}
              </motion.button>
            );
          })}
        </div>

        <AnimatePresence>
          {esClimaRiesgoso && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div
                className="mt-4 rounded-xl px-4 py-4 flex items-start gap-2"
                style={{
                  background: "color-mix(in srgb, var(--status-error) 10%, transparent)",
                  border: "1px solid color-mix(in srgb, var(--status-error) 25%, transparent)",
                }}
              >
                <AlertCircle
                  size={16}
                  style={{ color: "var(--status-error)", flexShrink: 0, marginTop: "1.0px" }}
                />
                <p
                  style={{
                    fontSize: "12px",
                    color: "var(--status-error)",
                    fontWeight: 600,
                  }}
                >
                  <strong>Alerta climática</strong> — Documenta el impacto en
                  Novedades.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {climaActual && (
          <div
            className="mt-4 flex items-center gap-2"
            style={{ color: climaActual.color }}
          >
            {climaActual.icon}
            <span style={{ fontSize: "14px", fontWeight: 800 }}>
              {climaActual.label} registrado
            </span>
          </div>
        )}
      </div>

      <div
        className="rounded-2xl p-4"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
        }}
      >
        <div className="flex items-center justify-between mb-4">
          <p
            style={{
              fontSize: "11px",
              color: "var(--text-muted)",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          >
            Reporte Fotográfico
          </p>
          <span
            style={{
              fontSize: "11px",
              color: "var(--primary)",
              fontWeight: 700,
            }}
          >
            {fotos.length} foto{fotos.length !== 1 ? "s" : ""}
          </span>
        </div>

        <input
          ref={fileRef}
          type="file"
          multiple
          accept="image/*"
          capture="environment"
          style={{ display: "none" }}
          onChange={(e) => procesarArchivos(e.target.files)}
        />
        <motion.div
          whileTap={{ scale: 0.98 }}
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragover(true);
          }}
          onDragLeave={() => setDragover(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragover(false);
            procesarArchivos(e.dataTransfer.files);
          }}
          style={{
            minHeight: "100px",
            borderRadius: "16px",
            border: dragover
              ? `2px dashed var(--primary)`
              : "2px dashed var(--border-strong)",
            background: dragover
              ? "var(--primary-muted)"
              : "var(--bg-elevated)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            cursor: "pointer",
            transition: "all 0.15s ease",
          }}
        >
          {fotos.length === 0 ? (
            <>
              <div
                style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "12px",
                  background: "var(--primary-muted)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Camera size={22} style={{ color: "var(--primary)" }} />
              </div>
              <p
                style={{
                  fontSize: "13px",
                  fontWeight: 700,
                  color: "var(--text-secondary)",
                }}
              >
                Toca para abrir cámara
              </p>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Upload size={18} style={{ color: "var(--primary)" }} />
              <span
                style={{
                  fontSize: "13px",
                  fontWeight: 700,
                  color: "var(--primary)",
                }}
              >
                Agregar más fotos
              </span>
            </div>
          )}
        </motion.div>

        <AnimatePresence>
          {fotos.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 grid grid-cols-2 @sm:grid-cols-3 gap-2"
            >
              {fotos.map((foto) => (
                <motion.div
                  key={foto.id}
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.8, opacity: 0 }}
                  className="relative"
                  style={{
                    aspectRatio: "1",
                    borderRadius: "12px",
                    overflow: "hidden",
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={foto.preview}
                    alt={foto.nombre}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    }}
                  />
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      eliminarFoto(foto.id);
                    }}
                    style={{
                      position: "absolute",
                      top: "4px",
                      right: "4px",
                      width: "24px",
                      height: "24px",
                      borderRadius: "50%",
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border-default)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                      color: "var(--text-primary)",
                    }}
                  >
                    <X size={12} />
                  </button>
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div
        className="rounded-2xl p-4"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
        }}
      >
        <p
          style={{
            fontSize: "11px",
            color: "var(--text-muted)",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            marginBottom: "16px",
          }}
        >
          Novedades / Observaciones
        </p>

        <div className="flex flex-wrap gap-2 mb-4">
          {(Object.keys(TIPO_NOVEDAD) as NovedadItem["tipo"][]).map((tipo) => {
            const conf = TIPO_NOVEDAD[tipo];
            const activo = novTipo === tipo;
            return (
              <button
                key={tipo}
                onClick={() => setNovTipo(tipo)}
                style={{
                  flex: 1,
                  height: "36px",
                  borderRadius: "10px",
                  background: activo ? conf.bg : "var(--bg-elevated)",
                  border: activo
                    ? `1px solid ${conf.color}`
                    : "1px solid var(--border-default)",
                  color: activo ? conf.color : "var(--text-muted)",
                  fontSize: "11px",
                  fontWeight: 700,
                  cursor: "pointer",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  transition: "all 0.15s",
                }}
              >
                {conf.label}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2">
          <textarea aria-label="Describe la novedad..."
            placeholder="Describe la novedad..."
            value={novTexto}
            onChange={(e) => setNovTexto(e.target.value)}
            rows={3}
            style={{
              flex: 1,
              minWidth: 0,
              borderRadius: "12px",
              border: "1px solid var(--border-default)",
              background: "var(--bg-elevated)",
              padding: "8px 16px",
              fontSize: "13px",
              color: "var(--text-primary)",
              outline: "none",
              resize: "none",
              fontFamily: "inherit",
            }}
          />
          <motion.button
            whileTap={{ scale: 0.93 }}
            onClick={handleAgregarNovedad}
            disabled={!novTexto.trim()}
            aria-label="Agregar novedad"
            style={{
              width: "48px",
              borderRadius: "12px",
              background: novTexto.trim()
                ? "var(--primary)"
                : "var(--bg-elevated)",
              border: "none",
              color: novTexto.trim() ? "var(--text-inverse)" : "var(--text-muted)",
              cursor: novTexto.trim() ? "pointer" : "default",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              transition: "all 0.15s",
            }}
          >
            <Plus size={20} aria-hidden />
          </motion.button>
        </div>

        <AnimatePresence>
          {novedades.length > 0 && (
            <div className="mt-4 space-y-2">
              {novedades.map((n) => {
                const conf = TIPO_NOVEDAD[n.tipo];
                return (
                  <motion.div
                    key={n.id}
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0 }}
                    className="rounded-xl px-4 py-4 flex items-start gap-2"
                    style={{
                      background: conf.bg,
                      border: `1px solid color-mix(in srgb, ${conf.color} 30%, transparent)`,
                    }}
                  >
                    <span
                      style={{
                        fontSize: "9.5px",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                        color: conf.color,
                        whiteSpace: "nowrap",
                        background: `color-mix(in srgb, ${conf.color} 15%, transparent)`,
                        padding: "2.0px 8px",
                        borderRadius: "6px",
                        marginTop: "1.0px",
                      }}
                    >
                      {conf.label}
                    </span>
                    <div className="flex-1 min-w-0 break-words">
                      <p
                        style={{
                          fontSize: "12px",
                          color: "var(--text-primary)",
                          lineHeight: 1.5,
                        }}
                      >
                        {n.texto}
                      </p>
                      <p
                        style={{
                          fontSize: "10px",
                          color: "var(--text-muted)",
                          marginTop: "2.0px",
                        }}
                      >
                        {n.hora}
                      </p>
                    </div>
                    <button
                      onClick={() => eliminarNovedad(n.id)}
                      style={{
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        color: "var(--text-muted)",
                        flexShrink: 0,
                        padding: "2.0px",
                      }}
                    >
                      <X size={12} />
                    </button>
                  </motion.div>
                );
              })}
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
