"use client";

/**
 * OBRAPRO CHILE — Herramientas > Diagrama Unifilar + Memoria Técnica SEC
 *
 * Tabs:
 *   1. Emplazamiento  — búsqueda de dirección con geocoding /api/geocode + mapa Leaflet
 *   2. Tablero        — configuración de circuitos (IG, diferencial, TMs)
 *   3. Diagrama       — SVG IEC 60617 / RIC generado dinámicamente
 *   4. Memoria SEC    — documento imprimible D.S. 327
 */

import { useState, useCallback, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MapPin, Zap, FileText, Printer, Plus, Trash2,
  Search, ChevronRight, Save, AlertCircle, CheckCircle2,
} from "lucide-react";
import { sanitizeString, sanitizeRUT, sanitizePhone, sanitizeEmail, sanitizeNumber } from "@/lib/security/sanitize";

// ── Tipos ─────────────────────────────────────────────────────────────────────

interface Emplazamiento {
  calle: string;
  numero: string;
  depto: string;
  comuna: string;
  provincia: string;
  region: string;
  lat: number;
  lng: number;
  rolSII: string;
}

interface Propietario {
  nombre: string;
  rut: string;
  telefono: string;
  email: string;
  tipo: "habitacional" | "comercial" | "industrial";
}

interface Profesional {
  nombre: string;
  rut: string;
  titulo: string;
  reg: string;
}

interface Circuito {
  id: string;
  nombre: string;
  tipo: "alumbrado" | "enchufes" | "cocina" | "calefaccion" | "bomba" | "climatizacion" | "motor" | "otro";
  polos: 1 | 2 | 3;
  amperios: number;
  kA: number;
  cable: number;
  conduit: number;
  potenciaW: number;
}

// ── Estado inicial ────────────────────────────────────────────────────────────

const EMPTY_EMP: Emplazamiento = {
  calle: "", numero: "", depto: "", comuna: "",
  provincia: "", region: "", lat: -33.45, lng: -70.66, rolSII: "",
};

const EMPTY_PROP: Propietario = {
  nombre: "", rut: "", telefono: "", email: "", tipo: "habitacional",
};

const EMPTY_PROF: Profesional = {
  nombre: "", rut: "", titulo: "Instalador Autorizado Clase A", reg: "",
};

const DEFAULT_CIRCUITS: Circuito[] = [
  { id: "c1", nombre: "Alumbrado General", tipo: "alumbrado",  polos: 1, amperios: 10, kA: 6, cable: 1.5, conduit: 20, potenciaW: 800 },
  { id: "c2", nombre: "Enchufes Dormitorios", tipo: "enchufes", polos: 1, amperios: 16, kA: 6, cable: 2.5, conduit: 20, potenciaW: 1500 },
  { id: "c3", nombre: "Cocina / Lavadora",   tipo: "cocina",    polos: 1, amperios: 20, kA: 6, cable: 4.0, conduit: 20, potenciaW: 3000 },
  { id: "c4", nombre: "Bomba / Exterior",    tipo: "bomba",     polos: 1, amperios: 16, kA: 6, cable: 2.5, conduit: 20, potenciaW: 1500 },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

function formatRUT(rut: string): string {
  const clean = rut.replace(/[^0-9kK]/g, "").toUpperCase();
  if (clean.length < 2) return clean;
  const dv = clean.slice(-1);
  const nums = clean.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${nums}-${dv}`;
}

function totalKW(circuits: Circuito[]): number {
  return circuits.reduce((s, c) => s + c.potenciaW, 0) / 1000;
}

// ── SVG Diagram ───────────────────────────────────────────────────────────────

function DiagramaSVG({ circuits }: { circuits: Circuito[] }) {
  const N = circuits.length;
  const W = Math.max(700, 120 + N * 90);
  const H = 520;
  const BAR_Y = 160;
  const COL_START = 120;
  const COL_STEP = (W - COL_START - 60) / Math.max(N, 1);

  // Símbolo: Empalme (flecha red SEC)
  const Empalme = ({ x, y }: { x: number; y: number }) => (
    <g>
      <text x={x} y={y - 12} textAnchor="middle" fontSize={9} fill="var(--text-muted)" fontFamily="JetBrains Mono,monospace">RED SEC</text>
      <polygon points={`${x},${y} ${x - 10},${y - 20} ${x + 10},${y - 20}`} fill="var(--primary)" />
      <line x1={x} y1={y} x2={x} y2={y + 30} stroke="var(--primary)" strokeWidth={2.5} />
    </g>
  );

  // Símbolo: Medidor kWh
  const Medidor = ({ x, y }: { x: number; y: number }) => (
    <g>
      <line x1={x} y1={y - 14} x2={x} y2={y + 14} stroke="var(--text-primary)" strokeWidth={2} />
      <circle cx={x} cy={y} r={13} fill="none" stroke="var(--accent)" strokeWidth={2} />
      <text x={x} y={y + 3.5} textAnchor="middle" fontSize={7.5} fill="var(--accent)" fontWeight="bold" fontFamily="JetBrains Mono,monospace">kWh</text>
      <line x1={x} y1={y + 14} x2={x} y2={y + 28} stroke="var(--text-primary)" strokeWidth={2} />
    </g>
  );

  // Símbolo: Interruptor General IEC
  const IGSwitch = ({ x, y }: { x: number; y: number }) => (
    <g>
      <line x1={x} y1={y - 18} x2={x} y2={y + 18} stroke="var(--text-primary)" strokeWidth={2.5} />
      <circle cx={x} cy={y - 11} r={3} fill="var(--text-primary)" />
      <circle cx={x} cy={y + 11} r={3} fill="var(--text-primary)" />
      <line x1={x} y1={y - 11} x2={x + 14} y2={y - 5} stroke="var(--text-primary)" strokeWidth={2.5} />
      <text x={x + 20} y={y + 4} fontSize={8.5} fill="var(--text-secondary)" fontFamily="JetBrains Mono,monospace">IG 25A/6kA</text>
    </g>
  );

  // Símbolo: Diferencial
  const Diferencial = ({ x, y }: { x: number; y: number }) => (
    <g>
      <rect x={x - 14} y={y - 14} width={28} height={28} rx={3} fill="none" stroke="#22c55e" strokeWidth={2} />
      <text x={x} y={y + 1.5} textAnchor="middle" fontSize={8} fill="#22c55e" fontFamily="JetBrains Mono,monospace">ΔI</text>
      <text x={x + 32} y={y - 4} fontSize={7.5} fill="var(--text-muted)" fontFamily="JetBrains Mono,monospace">2P·25A</text>
      <text x={x + 32} y={y + 6} fontSize={7.5} fill="var(--text-muted)" fontFamily="JetBrains Mono,monospace">30mA</text>
    </g>
  );

  // Símbolo: Termomagnético (TM)
  const TM = ({ x, y, amps, poles }: { x: number; y: number; amps: number; poles: number }) => (
    <g>
      <rect x={x - 11} y={y - 11} width={22} height={22} rx={2} fill="none" stroke="var(--primary)" strokeWidth={1.8} />
      <text x={x} y={y + 4} textAnchor="middle" fontSize={7.5} fill="var(--primary)" fontFamily="JetBrains Mono,monospace">TM</text>
      <text x={x} y={y + 20} textAnchor="middle" fontSize={7} fill="var(--text-muted)" fontFamily="JetBrains Mono,monospace">{poles}P·{amps}A</text>
    </g>
  );

  // Símbolo: Tierra
  const Tierra = ({ x, y }: { x: number; y: number }) => (
    <g>
      <line x1={x} y1={y} x2={x} y2={y + 10} stroke="#eab308" strokeWidth={2} />
      <line x1={x - 12} y1={y + 10} x2={x + 12} y2={y + 10} stroke="#eab308" strokeWidth={2.5} />
      <line x1={x - 8}  y1={y + 15} x2={x + 8}  y2={y + 15} stroke="#eab308" strokeWidth={2} />
      <line x1={x - 4}  y1={y + 20} x2={x + 4}  y2={y + 20} stroke="#eab308" strokeWidth={1.5} />
    </g>
  );

  // Símbolo: Carga (círculo con tipo)
  const Carga = ({ x, y, tipo }: { x: number; y: number; tipo: string }) => {
    const label: Record<string, string> = {
      alumbrado: "☀", enchufes: "⊕", cocina: "◎", bomba: "⊗",
      calefaccion: "~", climatizacion: "≋", motor: "M", otro: "◯",
    };
    return (
      <g>
        <circle cx={x} cy={y} r={13} fill="none" stroke="var(--text-secondary)" strokeWidth={1.8} />
        <text x={x} y={y + 4.5} textAnchor="middle" fontSize={11} fill="var(--text-primary)">{label[tipo] ?? "◯"}</text>
      </g>
    );
  };

  const circY = BAR_Y + 50;
  const igX = 64;

  return (
    <svg
      width="100%"
      viewBox={`0 0 ${W} ${H}`}
      style={{ background: "var(--bg-surface)", borderRadius: 8, border: "1px solid var(--border-subtle)" }}
    >
      {/* Grilla de fondo */}
      <defs>
        <pattern id="grid" width={40} height={40} patternUnits="userSpaceOnUse">
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="var(--border-subtle)" strokeWidth={0.5} opacity={0.4} />
        </pattern>
      </defs>
      <rect width={W} height={H} fill="url(#grid)" />

      {/* Título */}
      <text x={12} y={20} fontSize={11} fill="var(--text-secondary)" fontFamily="Sora,sans-serif" fontWeight={600}>ESQUEMA UNILINEAL — RIC D.S. 327</text>

      {/* Empalme SEC → Medidor */}
      <Empalme x={igX} y={44} />
      <Medidor x={igX} y={102} />

      {/* IG */}
      <IGSwitch x={igX} y={140} />

      {/* Diferencial */}
      <line x1={igX} y1={158} x2={igX} y2={BAR_Y - 14} stroke="var(--text-primary)" strokeWidth={2} />
      <Diferencial x={igX} y={BAR_Y - 14} />

      {/* Tierra IG */}
      <line x1={igX} y1={BAR_Y} x2={igX} y2={BAR_Y + 6} stroke="var(--text-primary)" strokeWidth={2} />
      <Tierra x={igX + 30} y={BAR_Y - 10} />
      <line x1={igX} y1={BAR_Y - 8} x2={igX + 30} y2={BAR_Y - 8} stroke="#eab308" strokeWidth={1.5} strokeDasharray="4,3" />

      {/* Barra de distribución */}
      <line x1={igX} y1={BAR_Y} x2={W - 40} y2={BAR_Y} stroke="var(--text-primary)" strokeWidth={4} strokeLinecap="round" />
      <text x={igX + 6} y={BAR_Y - 8} fontSize={8} fill="var(--text-muted)" fontFamily="JetBrains Mono,monospace">BARRA DISTRIBUCIÓN</text>

      {/* Circuitos */}
      {circuits.map((c, i) => {
        const cx = COL_START + i * COL_STEP + COL_STEP / 2;
        return (
          <g key={c.id}>
            {/* bajante desde barra */}
            <line x1={cx} y1={BAR_Y} x2={cx} y2={circY} stroke="var(--text-primary)" strokeWidth={1.8} />
            {/* TM */}
            <TM x={cx} y={circY} amps={c.amperios} poles={c.polos} />
            {/* cable hasta carga */}
            <line x1={cx} y1={circY + 11} x2={cx} y2={circY + 60} stroke="var(--text-secondary)" strokeWidth={1.5} />
            {/* Carga */}
            <Carga x={cx} y={circY + 73} tipo={c.tipo} />
            {/* Etiqueta cable */}
            <text x={cx + 5} y={circY + 38} fontSize={7} fill="var(--text-muted)" fontFamily="JetBrains Mono,monospace">{c.cable}mm²</text>
            {/* Nombre circuito */}
            <text
              x={cx} y={circY + 95}
              textAnchor="middle"
              fontSize={7.5}
              fill="var(--text-secondary)"
              fontFamily="Inter,sans-serif"
            >{c.nombre.length > 12 ? c.nombre.slice(0, 11) + "…" : c.nombre}</text>
            {/* Potencia */}
            <text x={cx} y={circY + 106} textAnchor="middle" fontSize={7} fill="var(--text-muted)" fontFamily="JetBrains Mono,monospace">{c.potenciaW}W</text>
          </g>
        );
      })}

      {/* Leyenda */}
      <text x={12} y={H - 18} fontSize={8} fill="var(--text-muted)" fontFamily="JetBrains Mono,monospace">
        {`Circuitos: ${N}  |  Potencia total: ${(totalKW(circuits)).toFixed(2)} kW  |  IEC 60617 / RIC Chile`}
      </text>
    </svg>
  );
}

// ── Componente principal ──────────────────────────────────────────────────────

export default function DiagramaUnifilarPage() {
  const [tab, setTab] = useState<"emplazamiento" | "tablero" | "diagrama" | "memoria">("emplazamiento");
  const [emp, setEmp] = useState<Emplazamiento>(EMPTY_EMP);
  const [prop, setProp] = useState<Propietario>(EMPTY_PROP);
  const [prof, setProf] = useState<Profesional>(EMPTY_PROF);
  const [circuits, setCircuits] = useState<Circuito[]>(DEFAULT_CIRCUITS);
  const [geoQuery, setGeoQuery] = useState("");
  const [geoResults, setGeoResults] = useState<GeoResult[]>([]);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState("");
  const [mapLoaded, setMapLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const mapRef = useRef<HTMLDivElement>(null);
  const leafletRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<LeafletMarker | null>(null);

  // ── Geocoding ──────────────────────────────────────────────────────────────

  interface GeoResult {
    place_id: string;
    display_name: string;
    lat: string;
    lon: string;
    address: {
      road?: string;
      house_number?: string;
      suburb?: string;
      municipality?: string;
      county?: string;
      state?: string;
      city?: string;
      town?: string;
      village?: string;
    };
  }

  const geocode = useCallback(async () => {
    if (!geoQuery.trim() || geoQuery.length < 3) return;
    setGeoLoading(true);
    setGeoError("");
    setGeoResults([]);
    try {
      const safe = encodeURIComponent(sanitizeString(geoQuery, 200));
      const res = await fetch(`/api/geocode?q=${safe}`);
      if (res.status === 429) { setGeoError("Demasiadas búsquedas. Espera un momento."); return; }
      if (!res.ok) { setGeoError("Error al buscar la dirección."); return; }
      const data: GeoResult[] = await res.json();
      if (!data.length) { setGeoError("Dirección no encontrada en Chile."); return; }
      setGeoResults(data);
    } catch {
      setGeoError("Sin conexión o error de red.");
    } finally {
      setGeoLoading(false);
    }
  }, [geoQuery]);

  const selectResult = useCallback((r: GeoResult) => {
    const lat = parseFloat(r.lat);
    const lng = parseFloat(r.lon);
    const a = r.address;
    setEmp({
      calle:     sanitizeString(a.road ?? "", 150),
      numero:    sanitizeString(a.house_number ?? "", 20),
      depto:     "",
      comuna:    sanitizeString(a.municipality ?? a.city ?? a.town ?? a.village ?? a.suburb ?? "", 100),
      provincia: sanitizeString(a.county ?? "", 100),
      region:    sanitizeString(a.state ?? "", 100),
      lat, lng,
      rolSII: "",
    });
    setGeoResults([]);
    updateMap(lat, lng);
  }, []);

  // ── Leaflet ────────────────────────────────────────────────────────────────

  interface LeafletMap {
    setView: (latlng: [number, number], zoom: number) => void;
  }
  interface LeafletMarker {
    setLatLng: (latlng: [number, number]) => void;
  }

  function updateMap(lat: number, lng: number) {
    if (leafletRef.current) (leafletRef.current as LeafletMap).setView([lat, lng], 16);
    if (markerRef.current) (markerRef.current as LeafletMarker).setLatLng([lat, lng]);
  }

  useEffect(() => {
    if (tab !== "emplazamiento") return;
    if (mapLoaded) return;
    const id = setTimeout(() => {
      if (!mapRef.current) return;
      const L = (window as typeof window & { L: typeof import("leaflet") }).L;
      if (!L) return;

      const map = L.map(mapRef.current, { zoomControl: true }).setView([-33.45, -70.66], 12);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap",
      }).addTo(map);

      const icon = L.divIcon({
        html: `<div style="width:16px;height:16px;background:var(--primary);border-radius:50%;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.4)"></div>`,
        iconSize: [16, 16], iconAnchor: [8, 8], className: "",
      });
      const marker = L.marker([-33.45, -70.66], { icon, draggable: true }).addTo(map);
      marker.on("dragend", () => {
        const latlng = marker.getLatLng();
        setEmp((e) => ({ ...e, lat: latlng.lat, lng: latlng.lng }));
      });

      leafletRef.current = map as unknown as LeafletMap;
      markerRef.current = marker as unknown as LeafletMarker;
      setMapLoaded(true);
    }, 200);
    return () => clearTimeout(id);
  }, [tab, mapLoaded]);

  // ── Circuitos ──────────────────────────────────────────────────────────────

  function addCircuit() {
    if (circuits.length >= 48) return;
    setCircuits((c) => [
      ...c,
      { id: uid(), nombre: `Circuito ${c.length + 1}`, tipo: "enchufes", polos: 1, amperios: 16, kA: 6, cable: 2.5, conduit: 20, potenciaW: 1500 },
    ]);
  }

  function removeCircuit(id: string) {
    setCircuits((c) => c.filter((x) => x.id !== id));
  }

  function updateCircuit<K extends keyof Circuito>(id: string, key: K, value: Circuito[K]) {
    setCircuits((c) => c.map((x) => (x.id === id ? { ...x, [key]: value } : x)));
  }

  // ── Guardar en Firestore vía /api/memoria ──────────────────────────────────

  async function guardarMemoria() {
    setSaving(true);
    try {
      const res = await fetch("/api/memoria", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: "demo-org-001", // en producción: leer del contexto de auth
          propietario_nombre: prop.nombre,
          propietario_rut: prop.rut,
          propietario_telefono: prop.telefono,
          propietario_email: prop.email,
          calle: emp.calle,
          numero: emp.numero,
          depto: emp.depto,
          comuna: emp.comuna,
          region: emp.region,
          rolSII: emp.rolSII,
          lat: emp.lat,
          lng: emp.lng,
          tipo: prop.tipo,
          voltaje: "220V monofásico",
          potenciaKW: totalKW(circuits),
          nCircuitos: circuits.length,
          tablero: circuits.map((c) => ({ nombre: c.nombre, tipo: c.tipo, polos: c.polos, amperios: c.amperios, cable: c.cable })),
          prof_nombre: prof.nombre,
          prof_rut: prof.rut,
          prof_titulo: prof.titulo,
          prof_reg: prof.reg,
        }),
      });
      if (res.ok) { setSaved(true); setTimeout(() => setSaved(false), 3000); }
    } catch { /* silencioso */ }
    setSaving(false);
  }

  // ── Render ────────────────────────────────────────────────────────────────

  const TABS = [
    { id: "emplazamiento", label: "Emplazamiento", icon: <MapPin size={14} /> },
    { id: "tablero",       label: "Tablero",       icon: <Zap size={14} /> },
    { id: "diagrama",      label: "Diagrama",      icon: <Zap size={14} /> },
    { id: "memoria",       label: "Memoria SEC",   icon: <FileText size={14} /> },
  ] as const;

  return (
    <div style={{ background: "var(--bg-base)", minHeight: "100vh", padding: "24px" }}>
      {/* Header */}
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ color: "var(--text-primary)", fontSize: 20, fontFamily: "Sora,sans-serif", fontWeight: 700, margin: 0 }}>
          ⚡ Diagrama Unifilar + Memoria Técnica SEC
        </h1>
        <p style={{ color: "var(--text-muted)", fontSize: 12, margin: "4px 0 0", fontFamily: "Inter,sans-serif" }}>
          RIC D.S. 327 · IEC 60617 · Geocodificación automática para emplazamiento
        </p>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 4, marginBottom: 20, borderBottom: "1px solid var(--border-subtle)", paddingBottom: 0 }}>
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              display: "flex", alignItems: "center", gap: 6, padding: "8px 16px",
              background: tab === t.id ? "var(--primary)" : "transparent",
              color: tab === t.id ? "#fff" : "var(--text-secondary)",
              border: "none", borderRadius: "6px 6px 0 0", cursor: "pointer",
              fontSize: 12, fontFamily: "Inter,sans-serif", fontWeight: tab === t.id ? 600 : 400,
              transition: "all 0.15s",
            }}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {/* ── EMPLAZAMIENTO ───────────────────────────────────────────────────── */}
        {tab === "emplazamiento" && (
          <motion.div key="emp" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
            {/* Búsqueda */}
            <div style={{ background: "var(--bg-surface)", borderRadius: 10, padding: 20, border: "1px solid var(--border-default)" }}>
              <h3 style={{ color: "var(--text-primary)", fontSize: 13, fontWeight: 600, margin: "0 0 16px", fontFamily: "Sora,sans-serif" }}>📍 Buscar dirección</h3>
              <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                <input
                  value={geoQuery}
                  onChange={(e) => setGeoQuery(sanitizeString(e.target.value, 200))}
                  onKeyDown={(e) => e.key === "Enter" && geocode()}
                  placeholder="Ej: Av. Providencia 1234, Santiago"
                  style={{ flex: 1, background: "var(--bg-elevated)", color: "var(--text-primary)", border: "1px solid var(--border-default)", borderRadius: 6, padding: "8px 12px", fontSize: 12, fontFamily: "Inter,sans-serif", outline: "none" }}
                />
                <button
                  onClick={geocode}
                  disabled={geoLoading}
                  style={{ background: "var(--primary)", color: "#fff", border: "none", borderRadius: 6, padding: "8px 14px", cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}
                >
                  {geoLoading ? "…" : <Search size={14} />}
                </button>
              </div>

              {geoError && (
                <div style={{ display: "flex", gap: 6, alignItems: "center", color: "#ef4444", fontSize: 11, marginBottom: 12 }}>
                  <AlertCircle size={12} /> {geoError}
                </div>
              )}

              {geoResults.map((r) => (
                <button
                  key={r.place_id}
                  onClick={() => selectResult(r)}
                  style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", borderRadius: 6, padding: "8px 12px", marginBottom: 6, cursor: "pointer", textAlign: "left" }}
                >
                  <ChevronRight size={12} style={{ color: "var(--primary)", flexShrink: 0 }} />
                  <span style={{ color: "var(--text-secondary)", fontSize: 11, fontFamily: "Inter,sans-serif", lineHeight: 1.4 }}>{r.display_name}</span>
                </button>
              ))}

              {/* Campos manuales */}
              <div style={{ marginTop: 16, display: "grid", gridTemplateColumns: "2fr 1fr", gap: 8 }}>
                {[
                  ["Calle", "calle", 2],
                  ["Número", "numero", 1],
                  ["Depto/Oficina", "depto", 1],
                  ["Rol SII", "rolSII", 1],
                  ["Comuna", "comuna", 2],
                  ["Provincia", "provincia", 2],
                  ["Región", "region", 2],
                ].map(([label, key]) => (
                  <label key={key as string} style={{ gridColumn: key === "calle" || key === "comuna" || key === "provincia" || key === "region" ? "1 / -1" : "auto", display: "flex", flexDirection: "column", gap: 4 }}>
                    <span style={{ color: "var(--text-muted)", fontSize: 10, fontFamily: "Inter,sans-serif" }}>{label as string}</span>
                    <input
                      value={emp[key as keyof Emplazamiento] as string}
                      onChange={(e) => setEmp((x) => ({ ...x, [key as string]: sanitizeString(e.target.value, 200) }))}
                      style={{ background: "var(--bg-elevated)", color: "var(--text-primary)", border: "1px solid var(--border-subtle)", borderRadius: 6, padding: "6px 10px", fontSize: 12, fontFamily: "Inter,sans-serif" }}
                    />
                  </label>
                ))}
              </div>

              {emp.lat !== -33.45 && (
                <div style={{ marginTop: 12, padding: "8px 12px", background: "var(--bg-elevated)", borderRadius: 6, fontSize: 10, color: "var(--text-muted)", fontFamily: "JetBrains Mono,monospace" }}>
                  GPS: {emp.lat.toFixed(6)}, {emp.lng.toFixed(6)}
                </div>
              )}
            </div>

            {/* Mapa */}
            <div style={{ background: "var(--bg-surface)", borderRadius: 10, border: "1px solid var(--border-default)", overflow: "hidden", position: "relative", minHeight: 480 }}>
              <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
              <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" async />
              <div
                ref={mapRef}
                style={{
                  width: "100%", height: "100%", minHeight: 480,
                  filter: "invert(0.88) hue-rotate(185deg) brightness(0.82) saturate(0.6)",
                }}
              />
              {!mapLoaded && (
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg-elevated)", color: "var(--text-muted)", fontSize: 12 }}>
                  Cargando mapa…
                </div>
              )}
            </div>

            {/* Propietario */}
            <div style={{ gridColumn: "1 / -1", background: "var(--bg-surface)", borderRadius: 10, padding: 20, border: "1px solid var(--border-default)" }}>
              <h3 style={{ color: "var(--text-primary)", fontSize: 13, fontWeight: 600, margin: "0 0 16px", fontFamily: "Sora,sans-serif" }}>👤 Datos del propietario</h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
                {[
                  ["Nombre completo", "nombre", "text"],
                  ["RUT", "rut", "text"],
                  ["Teléfono", "telefono", "tel"],
                  ["Email", "email", "email"],
                ].map(([label, key, type]) => (
                  <label key={key as string} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <span style={{ color: "var(--text-muted)", fontSize: 10, fontFamily: "Inter,sans-serif" }}>{label as string}</span>
                    <input
                      type={type as string}
                      value={prop[key as keyof Propietario] as string}
                      onChange={(e) => {
                        const v = key === "rut" ? formatRUT(sanitizeRUT(e.target.value))
                                : key === "email" ? sanitizeEmail(e.target.value)
                                : sanitizeString(e.target.value, 200);
                        setProp((x) => ({ ...x, [key as string]: v }));
                      }}
                      style={{ background: "var(--bg-elevated)", color: "var(--text-primary)", border: "1px solid var(--border-subtle)", borderRadius: 6, padding: "6px 10px", fontSize: 12 }}
                    />
                  </label>
                ))}
                <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <span style={{ color: "var(--text-muted)", fontSize: 10, fontFamily: "Inter,sans-serif" }}>Tipo de instalación</span>
                  <select
                    value={prop.tipo}
                    onChange={(e) => setProp((x) => ({ ...x, tipo: e.target.value as Propietario["tipo"] }))}
                    style={{ background: "var(--bg-elevated)", color: "var(--text-primary)", border: "1px solid var(--border-subtle)", borderRadius: 6, padding: "6px 10px", fontSize: 12 }}
                  >
                    <option value="habitacional">Habitacional</option>
                    <option value="comercial">Comercial</option>
                    <option value="industrial">Industrial</option>
                  </select>
                </label>
              </div>
            </div>
          </motion.div>
        )}

        {/* ── TABLERO ─────────────────────────────────────────────────────────── */}
        {tab === "tablero" && (
          <motion.div key="tab" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div style={{ background: "var(--bg-surface)", borderRadius: 10, padding: 20, border: "1px solid var(--border-default)", marginBottom: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                <h3 style={{ color: "var(--text-primary)", fontSize: 13, fontWeight: 600, margin: 0, fontFamily: "Sora,sans-serif" }}>
                  ⚡ Configuración del tablero — {circuits.length} circuitos · {totalKW(circuits).toFixed(2)} kW
                </h3>
                <button
                  onClick={addCircuit}
                  disabled={circuits.length >= 48}
                  style={{ background: "var(--primary)", color: "#fff", border: "none", borderRadius: 6, padding: "6px 14px", cursor: "pointer", display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}
                >
                  <Plus size={13} /> Agregar circuito
                </button>
              </div>

              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                      {["Nombre","Tipo","Polos","A","kA","Cable mm²","Conduit mm","Potencia W",""].map((h) => (
                        <th key={h} style={{ padding: "6px 8px", color: "var(--text-muted)", fontFamily: "JetBrains Mono,monospace", fontWeight: 500, textAlign: "left" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {circuits.map((c) => (
                      <tr key={c.id} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                        <td style={{ padding: "4px 8px" }}>
                          <input value={c.nombre} onChange={(e) => updateCircuit(c.id, "nombre", sanitizeString(e.target.value, 60))}
                            style={{ background: "var(--bg-elevated)", color: "var(--text-primary)", border: "1px solid var(--border-subtle)", borderRadius: 4, padding: "3px 6px", fontSize: 11, width: 140 }} />
                        </td>
                        <td style={{ padding: "4px 8px" }}>
                          <select value={c.tipo} onChange={(e) => updateCircuit(c.id, "tipo", e.target.value as Circuito["tipo"])}
                            style={{ background: "var(--bg-elevated)", color: "var(--text-primary)", border: "1px solid var(--border-subtle)", borderRadius: 4, padding: "3px 6px", fontSize: 11 }}>
                            <option value="alumbrado">Alumbrado</option>
                            <option value="enchufes">Enchufes</option>
                            <option value="cocina">Cocina</option>
                            <option value="bomba">Bomba</option>
                            <option value="calefaccion">Calefacción</option>
                            <option value="climatizacion">Climatización</option>
                            <option value="motor">Motor</option>
                            <option value="otro">Otro</option>
                          </select>
                        </td>
                        {[
                          { key: "polos", min: 1, max: 3 },
                          { key: "amperios", min: 6, max: 400 },
                          { key: "kA", min: 4, max: 25 },
                          { key: "cable", min: 1.5, max: 240 },
                          { key: "conduit", min: 16, max: 110 },
                          { key: "potenciaW", min: 0, max: 50000 },
                        ].map(({ key, min, max }) => (
                          <td key={key} style={{ padding: "4px 8px" }}>
                            <input
                              type="number" min={min} max={max}
                              value={c[key as keyof Circuito] as number}
                              onChange={(e) => updateCircuit(c.id, key as keyof Circuito, sanitizeNumber(e.target.value, min, max) as Circuito[keyof Circuito])}
                              style={{ background: "var(--bg-elevated)", color: "var(--text-primary)", border: "1px solid var(--border-subtle)", borderRadius: 4, padding: "3px 6px", fontSize: 11, width: 64 }}
                            />
                          </td>
                        ))}
                        <td style={{ padding: "4px 8px" }}>
                          <button onClick={() => removeCircuit(c.id)}
                            style={{ background: "transparent", border: "none", cursor: "pointer", color: "#ef4444", padding: 2 }}>
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Profesional instalador */}
            <div style={{ background: "var(--bg-surface)", borderRadius: 10, padding: 20, border: "1px solid var(--border-default)" }}>
              <h3 style={{ color: "var(--text-primary)", fontSize: 13, fontWeight: 600, margin: "0 0 16px", fontFamily: "Sora,sans-serif" }}>🔧 Profesional / Instalador SEC</h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
                {[
                  ["Nombre", "nombre"],
                  ["RUT", "rut"],
                  ["Título", "titulo"],
                  ["Reg. SEC / REP", "reg"],
                ].map(([label, key]) => (
                  <label key={key as string} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <span style={{ color: "var(--text-muted)", fontSize: 10, fontFamily: "Inter,sans-serif" }}>{label as string}</span>
                    <input
                      value={prof[key as keyof Profesional]}
                      onChange={(e) => setProf((x) => ({ ...x, [key as string]: sanitizeString(e.target.value, 200) }))}
                      style={{ background: "var(--bg-elevated)", color: "var(--text-primary)", border: "1px solid var(--border-subtle)", borderRadius: 6, padding: "6px 10px", fontSize: 12 }}
                    />
                  </label>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* ── DIAGRAMA ─────────────────────────────────────────────────────────── */}
        {tab === "diagrama" && (
          <motion.div key="diag" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <DiagramaSVG circuits={circuits} />
          </motion.div>
        )}

        {/* ── MEMORIA SEC ──────────────────────────────────────────────────────── */}
        {tab === "memoria" && (
          <motion.div key="mem" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {/* Acciones */}
            <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
              <button
                onClick={() => window.print()}
                style={{ background: "var(--bg-elevated)", color: "var(--text-primary)", border: "1px solid var(--border-default)", borderRadius: 6, padding: "8px 16px", cursor: "pointer", display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}
              >
                <Printer size={14} /> Imprimir / PDF
              </button>
              <button
                onClick={guardarMemoria}
                disabled={saving}
                style={{ background: "var(--primary)", color: "#fff", border: "none", borderRadius: 6, padding: "8px 16px", cursor: "pointer", display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}
              >
                {saved ? <CheckCircle2 size={14} /> : <Save size={14} />}
                {saved ? "¡Guardado!" : saving ? "Guardando…" : "Guardar en Firestore"}
              </button>
            </div>

            {/* Documento imprimible */}
            <div className="memoria-print" style={{ background: "#fff", color: "#111", borderRadius: 10, padding: "40px 48px", maxWidth: 820, border: "1px solid #ccc", fontFamily: "Arial,sans-serif", fontSize: 11 }}>
              {/* Encabezado */}
              <div style={{ textAlign: "center", borderBottom: "2px solid #111", paddingBottom: 12, marginBottom: 20 }}>
                <div style={{ fontWeight: 700, fontSize: 15 }}>REPÚBLICA DE CHILE</div>
                <div style={{ fontWeight: 700, fontSize: 13 }}>MINISTERIO DE ENERGÍA — SUPERINTENDENCIA DE ELECTRICIDAD Y COMBUSTIBLES (SEC)</div>
                <div style={{ marginTop: 8, fontWeight: 700, fontSize: 14 }}>MEMORIA TÉCNICA DE INSTALACIÓN ELÉCTRICA</div>
                <div style={{ fontSize: 11 }}>D.S. N° 327 — Reglamento de Instalaciones de Corriente (RIC)</div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginBottom: 16, fontSize: 10 }}>
                <div>Expediente N°: ____________________</div>
                <div style={{ textAlign: "right" }}>Fecha: {new Date().toLocaleDateString("es-CL")}</div>
              </div>

              {/* Propietario */}
              <h3 style={{ fontSize: 12, fontWeight: 700, margin: "16px 0 8px", borderBottom: "1px solid #999", paddingBottom: 4 }}>I. DATOS DEL PROPIETARIO</h3>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10 }}>
                <tbody>
                  <tr><td style={{ padding: "3px 0", width: "35%" }}>Nombre completo:</td><td style={{ borderBottom: "1px dotted #aaa", paddingBottom: 2 }}>{prop.nombre || "_______________________________________________"}</td></tr>
                  <tr><td style={{ padding: "3px 0" }}>RUT:</td><td style={{ borderBottom: "1px dotted #aaa", paddingBottom: 2 }}>{prop.rut || "_______________________"}</td></tr>
                  <tr><td style={{ padding: "3px 0" }}>Teléfono:</td><td style={{ borderBottom: "1px dotted #aaa", paddingBottom: 2 }}>{prop.telefono || "____________________"}</td></tr>
                  <tr><td style={{ padding: "3px 0" }}>Correo electrónico:</td><td style={{ borderBottom: "1px dotted #aaa", paddingBottom: 2 }}>{prop.email || "__________________________________"}</td></tr>
                </tbody>
              </table>

              {/* Emplazamiento */}
              <h3 style={{ fontSize: 12, fontWeight: 700, margin: "16px 0 8px", borderBottom: "1px solid #999", paddingBottom: 4 }}>II. EMPLAZAMIENTO DE LA INSTALACIÓN</h3>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10 }}>
                <tbody>
                  <tr><td style={{ padding: "3px 0", width: "35%" }}>Dirección:</td><td style={{ borderBottom: "1px dotted #aaa" }}>{[emp.calle, emp.numero, emp.depto].filter(Boolean).join(", ") || "_______________________________________________"}</td></tr>
                  <tr><td style={{ padding: "3px 0" }}>Comuna:</td><td style={{ borderBottom: "1px dotted #aaa" }}>{emp.comuna || "______________________"}</td></tr>
                  <tr><td style={{ padding: "3px 0" }}>Provincia / Región:</td><td style={{ borderBottom: "1px dotted #aaa" }}>{[emp.provincia, emp.region].filter(Boolean).join(" / ") || "_______________________"}</td></tr>
                  <tr><td style={{ padding: "3px 0" }}>Coordenadas GPS:</td><td style={{ borderBottom: "1px dotted #aaa" }}>{emp.lat !== -33.45 ? `${emp.lat.toFixed(6)}, ${emp.lng.toFixed(6)}` : "Lat: ____________ / Lon: ____________"}</td></tr>
                  <tr><td style={{ padding: "3px 0" }}>Rol SII:</td><td style={{ borderBottom: "1px dotted #aaa" }}>{emp.rolSII || "____________________"}</td></tr>
                </tbody>
              </table>

              {/* Instalación */}
              <h3 style={{ fontSize: 12, fontWeight: 700, margin: "16px 0 8px", borderBottom: "1px solid #999", paddingBottom: 4 }}>III. DESCRIPCIÓN DE LA INSTALACIÓN</h3>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10 }}>
                <tbody>
                  <tr><td style={{ padding: "3px 0", width: "35%" }}>Tipo de instalación:</td><td>{prop.tipo.charAt(0).toUpperCase() + prop.tipo.slice(1)}</td></tr>
                  <tr><td style={{ padding: "3px 0" }}>Tensión nominal:</td><td>220 V monofásico / 380 V trifásico</td></tr>
                  <tr><td style={{ padding: "3px 0" }}>Potencia instalada:</td><td>{totalKW(circuits).toFixed(2)} kW</td></tr>
                  <tr><td style={{ padding: "3px 0" }}>N° circuitos:</td><td>{circuits.length}</td></tr>
                  <tr><td style={{ padding: "3px 0" }}>Protección diferencial:</td><td>2P · 25A · 30mA — IEC 61008</td></tr>
                  <tr><td style={{ padding: "3px 0" }}>Sistema de tierra:</td><td>Varilla ≥ 1.5m, R ≤ 25Ω (RIC Art. 4.5)</td></tr>
                </tbody>
              </table>

              {/* Cuadro de cargas */}
              <h3 style={{ fontSize: 12, fontWeight: 700, margin: "16px 0 8px", borderBottom: "1px solid #999", paddingBottom: 4 }}>IV. CUADRO DE CARGAS</h3>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10, border: "1px solid #aaa" }}>
                <thead>
                  <tr style={{ background: "#f0f0f0" }}>
                    {["N°","Circuito","Tipo","Polos","A","kA","Cable mm²","Conduit mm","Potencia W"].map((h) => (
                      <th key={h} style={{ padding: "4px 6px", border: "1px solid #aaa", textAlign: "left" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {circuits.map((c, i) => (
                    <tr key={c.id}>
                      <td style={{ padding: "3px 6px", border: "1px solid #ddd" }}>{i + 1}</td>
                      <td style={{ padding: "3px 6px", border: "1px solid #ddd" }}>{c.nombre}</td>
                      <td style={{ padding: "3px 6px", border: "1px solid #ddd" }}>{c.tipo}</td>
                      <td style={{ padding: "3px 6px", border: "1px solid #ddd", textAlign: "center" }}>{c.polos}</td>
                      <td style={{ padding: "3px 6px", border: "1px solid #ddd", textAlign: "center" }}>{c.amperios}</td>
                      <td style={{ padding: "3px 6px", border: "1px solid #ddd", textAlign: "center" }}>{c.kA}</td>
                      <td style={{ padding: "3px 6px", border: "1px solid #ddd", textAlign: "center" }}>{c.cable}</td>
                      <td style={{ padding: "3px 6px", border: "1px solid #ddd", textAlign: "center" }}>{c.conduit}</td>
                      <td style={{ padding: "3px 6px", border: "1px solid #ddd", textAlign: "right" }}>{c.potenciaW}</td>
                    </tr>
                  ))}
                  <tr style={{ background: "#f8f8f8", fontWeight: 700 }}>
                    <td colSpan={8} style={{ padding: "3px 6px", border: "1px solid #aaa", textAlign: "right" }}>TOTAL</td>
                    <td style={{ padding: "3px 6px", border: "1px solid #aaa", textAlign: "right" }}>{circuits.reduce((s, c) => s + c.potenciaW, 0)} W</td>
                  </tr>
                </tbody>
              </table>

              {/* Especificaciones */}
              <h3 style={{ fontSize: 12, fontWeight: 700, margin: "16px 0 8px", borderBottom: "1px solid #999", paddingBottom: 4 }}>V. ESPECIFICACIONES TÉCNICAS</h3>
              <ul style={{ fontSize: 10, paddingLeft: 18, lineHeight: 1.8 }}>
                <li>Conductores: Cu aislado 90°C, según NCh-IEC 60227 y NCh-IEC 60245</li>
                <li>Protecciones termomagnéticas: según IEC 60898-1</li>
                <li>Interruptor diferencial: IEC 61008, sensibilidad 30mA</li>
                <li>Canalizaciones: conduit rígido PVC-P o metálico, según RIC Art. 4.3</li>
                <li>Sistema de puesta a tierra: según RIC Art. 4.5 y NCh-Elec 4/2003</li>
                <li>Tablero de distribución: gabinete metálico IP43 mínimo</li>
              </ul>

              {/* Esquema */}
              <h3 style={{ fontSize: 12, fontWeight: 700, margin: "16px 0 8px", borderBottom: "1px solid #999", paddingBottom: 4 }}>VI. ESQUEMA UNILINEAL</h3>
              <div style={{ border: "1px solid #aaa", borderRadius: 4, padding: 8, textAlign: "center", fontSize: 10, color: "#666", minHeight: 40 }}>
                Ver diagrama unilineal en pestaña "Diagrama" (adjuntar impresión)
              </div>

              {/* Firmas */}
              <h3 style={{ fontSize: 12, fontWeight: 700, margin: "24px 0 16px", borderBottom: "1px solid #999", paddingBottom: 4 }}>VII. FIRMAS</h3>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 40 }}>
                <div>
                  <div style={{ borderBottom: "1px solid #111", marginBottom: 4, height: 40 }} />
                  <div style={{ fontSize: 10 }}><strong>{prop.nombre || "Nombre Propietario"}</strong></div>
                  <div style={{ fontSize: 10 }}>RUT: {prop.rut || "__________________"}</div>
                  <div style={{ fontSize: 10 }}>Propietario</div>
                </div>
                <div>
                  <div style={{ borderBottom: "1px solid #111", marginBottom: 4, height: 40 }} />
                  <div style={{ fontSize: 10 }}><strong>{prof.nombre || "Nombre Profesional"}</strong></div>
                  <div style={{ fontSize: 10 }}>RUT: {prof.rut || "__________________"}</div>
                  <div style={{ fontSize: 10 }}>{prof.titulo}</div>
                  <div style={{ fontSize: 10 }}>Registro SEC/REP: {prof.reg || "__________"}</div>
                </div>
              </div>

              <div style={{ marginTop: 32, fontSize: 9, color: "#888", textAlign: "center" }}>
                Declaro bajo juramento que los antecedentes contenidos en esta memoria técnica son fidedignos y verídicos, conforme al D.S. N° 327 del Ministerio de Energía.
              </div>
            </div>

            <style>{`
              @media print {
                body > *:not(.memoria-print) { display: none !important; }
                .memoria-print { padding: 20px !important; border: none !important; max-width: 100% !important; }
              }
            `}</style>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
