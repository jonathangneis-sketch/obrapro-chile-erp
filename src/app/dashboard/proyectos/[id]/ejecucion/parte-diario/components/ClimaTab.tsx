"use client";

import React, { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sun, Cloud, CloudRain, Wind, CloudSnow, CloudLightning,
  Camera, X, FileImage, Upload, AlertCircle, Plus, CheckCircle2,
} from "lucide-react";

// ── Tipos ────────────────────────────────────────────────────────────────────
export type CondicionClima =
  | "despejado" | "parcialmente_nublado" | "nublado"
  | "lluvia_leve" | "lluvia_fuerte" | "viento_fuerte"
  | "tormenta" | "neblina";

export interface FotoReporte {
  id:       string;
  nombre:   string;
  preview:  string;   // data-URL para preview local
  tamanio:  number;   // bytes
}

export interface NovedadItem {
  id:      string;
  texto:   string;
  tipo:    "info" | "alerta" | "incidente";
  hora:    string;
}

// ── Config clima ──────────────────────────────────────────────────────────────
interface ClimaDef {
  id:    CondicionClima;
  label: string;
  icon:  React.ReactNode;
  color: string;
  bg:    string;
}

const CLIMAS: ClimaDef[] = [
  { id: "despejado",           label: "Despejado",       icon: <Sun           size={22} />, color: "#F59E0B", bg: "rgba(245,158,11,0.12)"  },
  { id: "parcialmente_nublado",label: "Parc. Nublado",   icon: <Cloud         size={22} />, color: "#64748B", bg: "rgba(100,116,139,0.10)" },
  { id: "nublado",             label: "Nublado",         icon: <Cloud         size={22} />, color: "#475569", bg: "rgba(71,85,105,0.12)"   },
  { id: "lluvia_leve",         label: "Lluvia Leve",     icon: <CloudRain     size={22} />, color: "#0891B2", bg: "rgba(8,145,178,0.10)"   },
  { id: "lluvia_fuerte",       label: "Lluvia Fuerte",   icon: <CloudRain     size={22} />, color: "#1D4ED8", bg: "rgba(29,78,216,0.10)"   },
  { id: "viento_fuerte",       label: "Viento Fuerte",   icon: <Wind          size={22} />, color: "#7C3AED", bg: "rgba(124,58,237,0.10)"  },
  { id: "tormenta",            label: "Tormenta",        icon: <CloudLightning size={22}/>, color: "#DC2626", bg: "rgba(220,38,38,0.10)"   },
  { id: "neblina",             label: "Neblina",         icon: <CloudSnow     size={22} />, color: "#94A3B8", bg: "rgba(148,163,184,0.12)" },
];

// Climas que justifican automáticamente una alerta de retraso
const CLIMAS_ALERTA: CondicionClima[] = ["lluvia_fuerte", "tormenta", "viento_fuerte"];

const TIPO_NOVEDAD = {
  info:      { label: "Info",      color: "#2D6BE4", bg: "rgba(45,107,228,0.10)"  },
  alerta:    { label: "Alerta",    color: "#D97706", bg: "rgba(217,119,6,0.10)"   },
  incidente: { label: "Incidente", color: "#DC2626", bg: "rgba(220,38,38,0.10)"   },
};

// ── Componente ────────────────────────────────────────────────────────────────
export function ClimaTab() {
  const [climaSeleccionado, setClimaSeleccionado] = useState<CondicionClima | null>(null);
  const [fotos, setFotos]                         = useState<FotoReporte[]>([]);
  const [novedades, setNovedades]                 = useState<NovedadItem[]>([]);
  const [novTexto, setNovTexto]                   = useState("");
  const [novTipo, setNovTipo]                     = useState<NovedadItem["tipo"]>("info");
  const [dragover, setDragover]                   = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const climaActual = CLIMAS.find(c => c.id === climaSeleccionado);
  const esClimaRiesgoso = climaSeleccionado && CLIMAS_ALERTA.includes(climaSeleccionado);

  // ── Manejo de archivos ───────────────────────────────────────────────────
  const procesarArchivos = (archivos: FileList | null) => {
    if (!archivos) return;
    Array.from(archivos).forEach(archivo => {
      if (!archivo.type.startsWith("image/")) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        const preview = e.target?.result as string;
        setFotos(prev => [...prev, {
          id: `foto_${Date.now()}_${Math.random()}`,
          nombre: archivo.name,
          preview,
          tamanio: archivo.size,
        }]);
      };
      reader.readAsDataURL(archivo);
    });
  };

  const eliminarFoto = (id: string) => setFotos(prev => prev.filter(f => f.id !== id));

  // ── Agregar novedad ──────────────────────────────────────────────────────
  const agregarNovedad = () => {
    if (!novTexto.trim()) return;
    setNovedades(prev => [{
      id:    `nov_${Date.now()}`,
      texto: novTexto.trim(),
      tipo:  novTipo,
      hora:  new Date().toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" }),
    }, ...prev]);
    setNovTexto("");
  };

  return (
    <div className="space-y-4">

      {/* ── Selector de clima ── */}
      <div
        className="rounded-2xl p-4"
        style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)" }}
      >
        <p style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: "12px" }}>
          Condición Climática
        </p>
        <div className="grid grid-cols-4 gap-2">
          {CLIMAS.map(c => {
            const activo = climaSeleccionado === c.id;
            return (
              <motion.button
                key={c.id}
                whileTap={{ scale: 0.92 }}
                onClick={() => setClimaSeleccionado(c.id)}
                style={{
                  minHeight: "68px",
                  borderRadius: "14px",
                  display: "flex", flexDirection: "column",
                  alignItems: "center", justifyContent: "center", gap: "4px",
                  border: activo ? `2px solid ${c.color}` : "2px solid transparent",
                  background: activo ? c.bg : "var(--bg-elevated)",
                  color: activo ? c.color : "var(--text-muted)",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                  WebkitTapHighlightColor: "transparent",
                }}
              >
                {c.icon}
                <span style={{ fontSize: "9px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", lineHeight: 1.2, textAlign: "center" }}>
                  {c.label}
                </span>
                {activo && <CheckCircle2 size={12} style={{ position: "absolute" }} />}
              </motion.button>
            );
          })}
        </div>

        {/* Alerta de clima riesgoso */}
        <AnimatePresence>
          {esClimaRiesgoso && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div
                className="mt-3 rounded-xl px-3 py-3 flex items-start gap-2"
                style={{ background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.25)" }}
              >
                <AlertCircle size={16} style={{ color: "#DC2626", flexShrink: 0, marginTop: "1px" }} />
                <p style={{ fontSize: "12px", color: "#DC2626", fontWeight: 600 }}>
                  <strong>Alerta climática</strong> — Esta condición puede justificar retrasos en el Libro de Obras. Documenta el impacto en Novedades.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Resumen clima seleccionado */}
        {climaActual && (
          <div className="mt-3 flex items-center gap-2" style={{ color: climaActual.color }}>
            {climaActual.icon}
            <span style={{ fontSize: "14px", fontWeight: 800 }}>{climaActual.label} registrado</span>
          </div>
        )}
      </div>

      {/* ── Dropzone fotografías ── */}
      <div
        className="rounded-2xl p-4"
        style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)" }}
      >
        <div className="flex items-center justify-between mb-3">
          <p style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em" }}>
            Reporte Fotográfico
          </p>
          <span style={{ fontSize: "11px", color: "var(--primary)", fontWeight: 700 }}>
            {fotos.length} foto{fotos.length !== 1 ? "s" : ""}
          </span>
        </div>

        {/* Zona de drop */}
        <input
          ref={fileRef}
          type="file"
          multiple accept="image/*"
          capture="environment"
          style={{ display: "none" }}
          onChange={e => procesarArchivos(e.target.files)}
        />
        <motion.div
          whileTap={{ scale: 0.98 }}
          onClick={() => fileRef.current?.click()}
          onDragOver={e => { e.preventDefault(); setDragover(true); }}
          onDragLeave={() => setDragover(false)}
          onDrop={e => { e.preventDefault(); setDragover(false); procesarArchivos(e.dataTransfer.files); }}
          style={{
            minHeight: "100px",
            borderRadius: "16px",
            border: dragover ? `2px dashed var(--primary)` : "2px dashed var(--border-strong)",
            background: dragover ? "var(--primary-muted)" : "var(--bg-elevated)",
            display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center", gap: "8px",
            cursor: "pointer",
            transition: "all 0.15s ease",
          }}
        >
          {fotos.length === 0 ? (
            <>
              <div
                style={{
                  width: "48px", height: "48px", borderRadius: "12px",
                  background: "var(--primary-muted)", display: "flex",
                  alignItems: "center", justifyContent: "center",
                }}
              >
                <Camera size={22} style={{ color: "var(--primary)" }} />
              </div>
              <p style={{ fontSize: "13px", fontWeight: 700, color: "var(--text-secondary)" }}>
                Toca para abrir cámara
              </p>
              <p style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                o arrastra imágenes aquí
              </p>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Upload size={18} style={{ color: "var(--primary)" }} />
              <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--primary)" }}>
                Agregar más fotos
              </span>
            </div>
          )}
        </motion.div>

        {/* Galería de previews */}
        <AnimatePresence>
          {fotos.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-3 grid grid-cols-3 gap-2"
            >
              {fotos.map(foto => (
                <motion.div
                  key={foto.id}
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.8, opacity: 0 }}
                  className="relative"
                  style={{ aspectRatio: "1", borderRadius: "12px", overflow: "hidden" }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={foto.preview}
                    alt={foto.nombre}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                  <button
                    onClick={() => eliminarFoto(foto.id)}
                    style={{
                      position: "absolute", top: "4px", right: "4px",
                      width: "24px", height: "24px", borderRadius: "50%",
                      background: "rgba(0,0,0,0.6)", border: "none",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      cursor: "pointer", color: "#fff",
                    }}
                  >
                    <X size={12} />
                  </button>
                  <div
                    style={{
                      position: "absolute", bottom: "0", left: "0", right: "0",
                      background: "rgba(0,0,0,0.5)", padding: "4px 6px",
                    }}
                  >
                    <p style={{ fontSize: "8px", color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {(foto.tamanio / 1024).toFixed(0)} KB
                    </p>
                  </div>
                </motion.div>
              ))}

              {/* Botón "+" agregar */}
              <button
                onClick={() => fileRef.current?.click()}
                style={{
                  aspectRatio: "1", borderRadius: "12px",
                  border: "2px dashed var(--border-strong)",
                  background: "var(--bg-elevated)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  cursor: "pointer", color: "var(--text-muted)",
                }}
              >
                <Plus size={20} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* TODO: Firebase Storage */}
        <p style={{ fontSize: "10px", color: "var(--text-muted)", marginTop: "8px", textAlign: "center" }}>
          <FileImage size={10} style={{ display: "inline", marginRight: "4px" }} />
          Las fotos se subirán a Firebase Storage al guardar el parte
        </p>
      </div>

      {/* ── Novedades y observaciones ── */}
      <div
        className="rounded-2xl p-4"
        style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)" }}
      >
        <p style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: "12px" }}>
          Novedades / Observaciones
        </p>

        {/* Selector de tipo */}
        <div className="flex gap-2 mb-3">
          {(Object.keys(TIPO_NOVEDAD) as NovedadItem["tipo"][]).map(tipo => {
            const conf  = TIPO_NOVEDAD[tipo];
            const activo = novTipo === tipo;
            return (
              <button
                key={tipo}
                onClick={() => setNovTipo(tipo)}
                style={{
                  flex: 1, height: "36px", borderRadius: "10px",
                  background: activo ? conf.bg : "var(--bg-elevated)",
                  border: activo ? `1px solid ${conf.color}` : "1px solid var(--border-default)",
                  color: activo ? conf.color : "var(--text-muted)",
                  fontSize: "11px", fontWeight: 700, cursor: "pointer",
                  textTransform: "uppercase", letterSpacing: "0.06em",
                  transition: "all 0.15s",
                }}
              >
                {conf.label}
              </button>
            );
          })}
        </div>

        {/* Input de novedad */}
        <div className="flex gap-2">
          <textarea
            placeholder="Describe la novedad, incidente o condición relevante..."
            value={novTexto}
            onChange={e => setNovTexto(e.target.value)}
            rows={3}
            style={{
              flex: 1, borderRadius: "12px",
              border: "1px solid var(--border-default)",
              background: "var(--bg-elevated)",
              padding: "10px 12px", fontSize: "13px",
              color: "var(--text-primary)", outline: "none",
              resize: "none", fontFamily: "inherit",
            }}
          />
          <motion.button
            whileTap={{ scale: 0.93 }}
            onClick={agregarNovedad}
            disabled={!novTexto.trim()}
            style={{
              width: "48px", borderRadius: "12px",
              background: novTexto.trim() ? "var(--primary)" : "var(--bg-elevated)",
              border: "none",
              color: novTexto.trim() ? "#fff" : "var(--text-muted)",
              cursor: novTexto.trim() ? "pointer" : "default",
              display: "flex", alignItems: "center", justifyContent: "center",
              flexShrink: 0, transition: "all 0.15s",
            }}
          >
            <Plus size={20} />
          </motion.button>
        </div>

        {/* Lista de novedades ingresadas */}
        <AnimatePresence>
          {novedades.length > 0 && (
            <div className="mt-3 space-y-2">
              {novedades.map(n => {
                const conf = TIPO_NOVEDAD[n.tipo];
                return (
                  <motion.div
                    key={n.id}
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0 }}
                    className="rounded-xl px-3 py-3 flex items-start gap-2"
                    style={{ background: conf.bg, border: `1px solid ${conf.color}30` }}
                  >
                    <span
                      style={{
                        fontSize: "9px", fontWeight: 700, textTransform: "uppercase",
                        letterSpacing: "0.08em", color: conf.color, whiteSpace: "nowrap",
                        background: `${conf.color}20`, padding: "2px 6px", borderRadius: "6px",
                        marginTop: "1px",
                      }}
                    >
                      {conf.label}
                    </span>
                    <div className="flex-1">
                      <p style={{ fontSize: "12px", color: "var(--text-primary)", lineHeight: 1.5 }}>{n.texto}</p>
                      <p style={{ fontSize: "10px", color: "var(--text-muted)", marginTop: "2px" }}>{n.hora}</p>
                    </div>
                    <button
                      onClick={() => setNovedades(prev => prev.filter(x => x.id !== n.id))}
                      style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", flexShrink: 0, padding: "2px" }}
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
