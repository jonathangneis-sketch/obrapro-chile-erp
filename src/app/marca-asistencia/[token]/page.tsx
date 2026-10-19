"use client";

/**
 * /marca-asistencia/[token] — Página pública de marcaje vía QR
 *
 * Ruta PÚBLICA (sin autenticación de dashboard).
 * El trabajador escanea el QR en la obra y llega aquí desde su celular.
 *
 * Flujo:
 *  1. Valida el QR token en Firestore → obtiene proyecto + geocerca
 *  2. Carga la nómina del proyecto para que el trabajador se identifique
 *  3. Captura GPS del dispositivo
 *  4. Registra marcaje (entrada/salida/colación) con serverTimestamp
 *  5. Muestra confirmación con detalle del registro
 *
 * Cumplimiento Resolución Exenta N°38:
 *  - Timestamp de servidor (no del dispositivo)
 *  - GPS registrado y validado contra geocerca del proyecto
 *  - Hash SHA-256 de cadena anterior (trazabilidad)
 *  - Confirmación al trabajador en pantalla (acceso simétrico)
 */

import React, { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  MapPin,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  User,
  LogIn,
  LogOut,
  Coffee,
  Search,
  IdCard,
  QrCode,
  Shield,
  Wifi,
  WifiOff,
} from "lucide-react";
import { signInAnonymously } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import type { QRToken, TipoMarcaje, GeoPoint } from "@/types/asistencia";
import type { Trabajador } from "@/types/rrhh";

// ─── Tipos locales ────────────────────────────────────────────────────────────

type Paso =
  | "cargando"
  | "error_token"
  | "seleccion"
  | "gps"
  | "confirmando"
  | "exito"
  | "offline_queue";

interface MarcajeConfirmado {
  trabajadorNombre: string;
  tipo: TipoMarcaje;
  hora: string;
  dentroGeocerca: boolean | null;
  hash: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const TIPO_OPCIONES: {
  tipo: TipoMarcaje;
  label: string;
  icon: React.ElementType;
  color: string;
}[] = [
  { tipo: "entrada", label: "Marcar Entrada", icon: LogIn, color: "#10b981" },
  { tipo: "salida", label: "Marcar Salida", icon: LogOut, color: "#ef4444" },
  {
    tipo: "inicio_colacion",
    label: "Salida a Colación",
    icon: Coffee,
    color: "#f59e0b",
  },
  {
    tipo: "fin_colacion",
    label: "Regreso de Colación",
    icon: LogIn,
    color: "#8b5cf6",
  },
];

function horaActual(): string {
  return new Date().toLocaleTimeString("es-CL", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatRUT(rut: string): string {
  if (!rut) return "";
  const clean = rut.replace(/[.\-]/g, "");
  const body = clean.slice(0, -1);
  const dv = clean.slice(-1);
  return `${Number(body).toLocaleString("es-CL")}-${dv}`;
}

// ─── Componente GPS Indicator ─────────────────────────────────────────────────

function GPSIndicator({
  geo,
  dentro,
}: {
  geo: GeoPoint | null;
  dentro: boolean | null;
}) {
  if (!geo) return null;
  const color = dentro === null ? "#64748b" : dentro ? "#10b981" : "#f59e0b";
  const label =
    dentro === null
      ? "GPS capturado"
      : dentro
        ? "Dentro de la obra"
        : "Fuera del área (aceptado)";
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "8px",
        background: `${color}15`,
        border: `1px solid ${color}30`,
        borderRadius: "8px",
        padding: "8px 12px",
        fontSize: "12px",
      }}
    >
      <MapPin size={14} color={color} />
      <span style={{ color, fontWeight: 600 }}>{label}</span>
      <span
        style={{
          color: "#64748b",
          fontFamily: "monospace",
          fontSize: "10px",
          marginLeft: "auto",
        }}
      >
        ±{Math.round(geo.precision)}m
      </span>
    </div>
  );
}

// ─── Página Principal ─────────────────────────────────────────────────────────

export default function MarcaAsistenciaPage() {
  const { token } = useParams<{ token: string }>();

  const [paso, setPaso] = useState<Paso>("cargando");
  const [qrData, setQrData] = useState<QRToken | null>(null);
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [search, setSearch] = useState("");
  const [trabajadorSel, setTrabajadorSel] = useState<Trabajador | null>(null);
  const [tipoSel, setTipoSel] = useState<TipoMarcaje>("entrada");
  const [geo, setGeo] = useState<GeoPoint | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [dentro, setDentro] = useState<boolean | null>(null);
  const [confirmado, setConfirmado] = useState<MarcajeConfirmado | null>(null);
  const [guardando, setGuardando] = useState(false);
  /**
   * PIN de firma del trabajador. La sesión de esta página es anónima, así que el
   * servidor exige esta prueba antes de registrar el marcaje (ver
   * lib/auth/vinculoQr.ts). Nunca se guarda en estado persistente ni en
   * localStorage: se usa una vez y se descarta.
   */
  const [pin, setPin] = useState("");
  /**
   * RUT tipeado por el trabajador. Es la vía PRIVADA de identificación: escribir
   * el RUT no requiere que la pantalla muestre la nómina de la obra.
   *
   * Antes, el QR entregaba la lista completa de trabajadores activos y el
   * campo elegía de un listado. Eso significa que cualquier persona que
   * fotografiara el QR en la faena podía leer los nombres de toda la nómina y,
   * con ellos, intentar un PIN contra cada uno. Con el RUT como camino
   * principal, esa enumeración deja de ser necesaria para el uso normal; la
   * lista queda como alternativa para quien no tenga su RUT a mano.
   */
  const [rutIngresado, setRutIngresado] = useState("");
  const [mostrarLista, setMostrarLista] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hora, setHora] = useState(horaActual());
  const [online, setOnline] = useState(true);

  // Reloj en tiempo real
  useEffect(() => {
    const iv = setInterval(() => setHora(horaActual()), 1000);
    return () => clearInterval(iv);
  }, []);

  // Estado de red
  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    setOnline(navigator.onLine);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  // ── Carga inicial: validar token + cargar nómina ──────────────────────────
  useEffect(() => {
    if (!token) {
      setPaso("error_token");
      return;
    }

    (async () => {
      try {
        // Auth anónima — necesaria para ESCRIBIR el marcaje más adelante.
        // La lectura del token y de la nómina ya NO ocurre desde el cliente.
        if (!auth.currentUser) {
          await signInAnonymously(auth);
        }

        // Validación server-side (fix de seguridad, jul-2026).
        // Antes se leía qr_tokens y la nómina directamente desde el cliente,
        // lo que exigía reglas abiertas a cualquier usuario anónimo y exponía
        // RUT, sueldo, AFP y previsión de toda la organización. Ahora el
        // endpoint valida con Admin SDK y solo devuelve nombre e id.
        const res = await fetch(
          `/api/asistencia/qr/${encodeURIComponent(token)}`,
        );
        if (!res.ok) {
          setPaso("error_token");
          return;
        }
        const data = await res.json();

        setQrData({
          token,
          organizationId: data.organizationId,
          proyectoId: data.proyectoId,
          proyectoNombre: data.proyectoNombre,
          geocerca: data.geocerca,
          activo: true,
        } as QRToken);

        setTrabajadores(data.trabajadores as Trabajador[]);
        setPaso("seleccion");
      } catch (e) {
        console.error("[MarcaAsistencia] Error cargando token:", e);
        setPaso("error_token");
      }
    })();
  }, [token]);

  // ── GPS ───────────────────────────────────────────────────────────────────
  const capturarGPS = useCallback(() => {
    if (!navigator.geolocation) {
      setGpsError("Este dispositivo no soporta geolocalización.");
      return;
    }
    setPaso("gps");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const punto: GeoPoint = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          precision: pos.coords.accuracy,
        };
        setGeo(punto);
        if (qrData?.geocerca) {
          const { lat, lng, radioMetros } = qrData.geocerca;
          const dist =
            Math.sqrt((punto.lat - lat) ** 2 + (punto.lng - lng) ** 2) *
            111_000;
          setDentro(dist <= radioMetros);
        }
        setPaso("seleccion");
      },
      (err) => {
        setGpsError(`GPS no disponible: ${err.message}`);
        setPaso("seleccion");
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 },
    );
  }, [qrData]);

  // Capturar GPS automáticamente al llegar a selección
  useEffect(() => {
    if (paso === "seleccion" && !geo && !gpsError) {
      capturarGPS();
    }
  }, [paso, geo, gpsError, capturarGPS]);

  // ── Marcar ────────────────────────────────────────────────────────────────
  const handleMarcar = async () => {
    if (!trabajadorSel || !qrData) return;
    setGuardando(true);
    setErrorMsg(null);
    try {
      // Escritura server-side (fix de seguridad + bug de producción, jul-2026):
      // ver comentario de cabecera en /api/asistencia/marcar/route.ts. El
      // timestamp de la cadena de hashes ahora lo pone el reloj del servidor,
      // no el del celular del trabajador.
      // Security fix: deviceId to prevent spoofing multiple workers from one phone
      let deviceId = localStorage.getItem("op_device_id");
      if (!deviceId) {
        deviceId = crypto.randomUUID();
        localStorage.setItem("op_device_id", deviceId);
      }

      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch("/api/asistencia/marcar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify({
          metodo: "qr_scan",
          qrToken: token,
          trabajadorId: trabajadorSel.id,
          tipo: tipoSel,
          geolocalizacion: geo,
          deviceId,
          // Solo se envía si el trabajador lo tecleó: el servidor lo exige la
          // primera vez (vincular sesión) y lo omite después.
          ...(pin ? { pin } : {}),
        }),
      });
      const marcaje = await res.json();
      if (!res.ok) {
        // El PIN no era correcto o faltaba: se limpia el campo para reintentar
        // sin que el trabajador tenga que editar el texto ya escrito.
        if (
          marcaje?.pinRequerido ||
          marcaje?.pinNoConfigurado ||
          res.status === 401 ||
          res.status === 423
        ) {
          setPin("");
        }
        throw new Error(marcaje.error ?? "Error al registrar el marcaje.");
      }
      // El marcaje quedó escrito: el PIN ya no se necesita en pantalla.
      setPin("");
      setConfirmado({
        trabajadorNombre:
          `${trabajadorSel.nombres} ${trabajadorSel.apellidos}`.trim(),
        tipo: tipoSel,
        hora: horaActual(),
        dentroGeocerca: dentro,
        hash: marcaje.hash,
      });
      setPaso("exito");
    } catch (e) {
      console.error("[MarcaAsistencia] Error guardando:", e);
      setErrorMsg(
        "Error al registrar. Toca 'Marcar' nuevamente o avisa al capataz.",
      );
    } finally {
      setGuardando(false);
    }
  };

  const filtrados = trabajadores.filter((t) => {
    const s = search.toLowerCase();
    // `rut` no viene en la respuesta pública del QR (solo `{id, nombres,
    // apellidos}`), pero `id` ES el RUT según `Trabajador`. Antes este filtro
    // hacía `t.rut.includes(...)` a secas y reventaba con `rut` indefinido
    // en cuanto alguien abría la lista alternativa.
    const rut = t.rut ?? t.id ?? "";
    return (
      t.nombres.toLowerCase().includes(s) ||
      t.apellidos.toLowerCase().includes(s) ||
      rut.toLowerCase().includes(s)
    );
  });

  // ─── Render ───────────────────────────────────────────────────────────────

  const bgStyle: React.CSSProperties = {
    minHeight: "100dvh",
    background: "#0a0e1a",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    padding: "0 0 40px",
    fontFamily: "'Inter', -apple-system, sans-serif",
    color: "#e2e8f0",
  };

  const cardStyle: React.CSSProperties = {
    width: "100%",
    maxWidth: 420,
    padding: "0 16px",
  };

  return (
    <div style={bgStyle}>
      {/* Header */}
      <div
        style={{
          width: "100%",
          background: "#111827",
          borderBottom: "1px solid #1e293b",
          padding: "16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: "24px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: "10px",
              background: "rgba(45,107,228,0.15)",
              border: "1px solid rgba(45,107,228,0.3)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <QrCode size={18} color="#2D6BE4" />
          </div>
          <div>
            <div
              style={{
                fontSize: 13,
                fontWeight: 800,
                color: "#f1f5f9",
                letterSpacing: "-0.01em",
              }}
            >
              ObraPro Chile
            </div>
            {qrData && (
              <div style={{ fontSize: 11, color: "#64748b", marginTop: 1 }}>
                {qrData.proyectoNombre}
              </div>
            )}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          {online ? (
            <Wifi size={14} color="#10b981" />
          ) : (
            <WifiOff size={14} color="#ef4444" />
          )}
          <span
            style={{ fontSize: 12, fontFamily: "monospace", color: "#64748b" }}
          >
            {hora}
          </span>
        </div>
      </div>

      <div style={cardStyle}>
        {/* ── CARGANDO ── */}
        <AnimatePresence mode="wait">
          {paso === "cargando" && (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{ textAlign: "center", padding: "80px 0" }}
            >
              <Loader2
                size={36}
                color="#2D6BE4"
                style={{
                  margin: "0 auto 16px",
                  display: "block",
                  animation: "spin 1s linear infinite",
                }}
              />
              <p style={{ color: "#64748b", fontSize: 14 }}>
                Verificando código QR...
              </p>
            </motion.div>
          )}

          {/* ── TOKEN INVÁLIDO ── */}
          {paso === "error_token" && (
            <motion.div
              key="error"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              style={{ textAlign: "center", padding: "60px 0" }}
            >
              <div
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: "20px",
                  background: "rgba(239,68,68,0.1)",
                  border: "1px solid rgba(239,68,68,0.2)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 20px",
                }}
              >
                <AlertTriangle size={32} color="#ef4444" />
              </div>
              <h2
                style={{
                  fontSize: 20,
                  fontWeight: 900,
                  color: "#f1f5f9",
                  marginBottom: 8,
                }}
              >
                QR Inválido
              </h2>
              <p style={{ fontSize: 13, color: "#64748b", lineHeight: 1.6 }}>
                Este código QR no está activo o ha expirado.
                <br />
                Solicita al capataz que genere uno nuevo.
              </p>
            </motion.div>
          )}

          {/* ── SELECCIÓN ── */}
          {paso === "seleccion" && (
            <motion.div
              key="seleccion"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
            >
              {/* GPS status */}
              {geo && (
                <div style={{ marginBottom: 16 }}>
                  <GPSIndicator geo={geo} dentro={dentro} />
                </div>
              )}
              {paso === "seleccion" && !geo && !gpsError && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 12,
                    color: "#64748b",
                    marginBottom: 16,
                    background: "#111827",
                    borderRadius: 8,
                    padding: "8px 12px",
                    border: "1px solid #1e293b",
                  }}
                >
                  <Loader2
                    size={13}
                    color="#2D6BE4"
                    style={{ animation: "spin 1s linear infinite" }}
                  />
                  Capturando ubicación GPS...
                </div>
              )}
              {gpsError && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 12,
                    color: "#f59e0b",
                    marginBottom: 16,
                    background: "rgba(245,158,11,0.08)",
                    borderRadius: 8,
                    padding: "8px 12px",
                    border: "1px solid rgba(245,158,11,0.2)",
                  }}
                >
                  <AlertTriangle size={13} />
                  {gpsError} — marcaje igual será registrado.
                </div>
              )}

              {/* Tipo de marcaje */}
              <div style={{ marginBottom: 20 }}>
                <label
                  style={{
                    fontSize: 10,
                    fontWeight: 800,
                    letterSpacing: "0.12em",
                    textTransform: "uppercase",
                    color: "#475569",
                    display: "block",
                    marginBottom: 10,
                  }}
                >
                  Tipo de marcaje
                </label>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 8,
                  }}
                >
                  {TIPO_OPCIONES.map((op) => (
                    <button
                      key={op.tipo}
                      onClick={() => setTipoSel(op.tipo)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        padding: "12px 14px",
                        borderRadius: 12,
                        cursor: "pointer",
                        background:
                          tipoSel === op.tipo ? `${op.color}18` : "#111827",
                        border: `1px solid ${tipoSel === op.tipo ? op.color + "50" : "#1e293b"}`,
                        color: tipoSel === op.tipo ? op.color : "#64748b",
                        fontWeight: 700,
                        fontSize: 12,
                        transition: "all 0.15s",
                      }}
                    >
                      <op.icon size={15} />
                      {op.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Búsqueda de trabajador */}
              <div style={{ marginBottom: 12 }}>
                <label
                  style={{
                    fontSize: 10,
                    fontWeight: 800,
                    letterSpacing: "0.12em",
                    textTransform: "uppercase",
                    color: "#475569",
                    display: "block",
                    marginBottom: 10,
                  }}
                >
                  ¿Quién eres?
                </label>

                {/* Camino privado: escribir el RUT. No revela la nómina. */}
                <div style={{ position: "relative" }}>
                  <IdCard
                    size={15}
                    style={{
                      position: "absolute",
                      left: 12,
                      top: "50%",
                      transform: "translateY(-50%)",
                      color: "#475569",
                      pointerEvents: "none",
                    }}
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="Escribe tu RUT"
                    value={rutIngresado}
                    onChange={(e) => {
                      const v = e.target.value;
                      setRutIngresado(v);
                      // La búsqueda es LOCAL contra la nómina ya cargada: no es una
                      // consulta nueva al servidor ni una enumeración.
                      // `rut` puede venir vacío (la respuesta del QR solo manda
                      // `{id, nombres, apellidos}`), y `id` es el RUT.
                      const limpio = v.replace(/[.\-\s]/g, "").toUpperCase();
                      if (limpio.length >= 3) {
                        const hit = trabajadores.find((t) => {
                          const rut = t.rut ?? t.id ?? "";
                          return (
                            rut.replace(/[.\-\s]/g, "").toUpperCase() === limpio
                          );
                        });
                        if (hit) setTrabajadorSel(hit);
                      }
                    }}
                    style={{
                      width: "100%",
                      height: 48,
                      padding: "0 12px 0 36px",
                      background: "#111827",
                      border: `1px solid ${
                        trabajadorSel && rutIngresado.trim()
                          ? "#10b981"
                          : "#1e293b"
                      }`,
                      borderRadius: 10,
                      color: "#e2e8f0",
                      fontSize: 16,
                      outline: "none",
                    }}
                    autoFocus
                  />
                </div>

                {trabajadorSel ? (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      marginTop: 10,
                      padding: "10px 12px",
                      background: "rgba(16,185,129,0.08)",
                      border: "1px solid rgba(16,185,129,0.25)",
                      borderRadius: 10,
                      fontSize: 13,
                      color: "#6ee7b7",
                    }}
                  >
                    <CheckCircle2 size={15} />
                    {trabajadorSel.nombres} {trabajadorSel.apellidos}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setMostrarLista((v) => !v)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      marginTop: 10,
                      background: "none",
                      border: "none",
                      color: "#64748b",
                      fontSize: 13,
                      textDecoration: "underline",
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    <Search size={13} />
                    {mostrarLista
                      ? "Ocultar la lista"
                      : "No tengo mi RUT a mano · ver lista"}
                  </button>
                )}
              </div>

              {/* Lista de trabajadores — alternativa, no camino principal */}
              {mostrarLista && (
                <div
                  style={{
                    background: "#111827",
                    border: "1px solid #1e293b",
                    borderRadius: 12,
                    overflow: "hidden",
                    maxHeight: 280,
                    overflowY: "auto",
                    marginBottom: 20,
                  }}
                >
                  {filtrados.length === 0 ? (
                    <div
                      style={{
                        padding: "24px",
                        textAlign: "center",
                        color: "#475569",
                        fontSize: 13,
                      }}
                    >
                      No se encontró ningún trabajador
                    </div>
                  ) : (
                    filtrados.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => setTrabajadorSel(t)}
                        style={{
                          width: "100%",
                          display: "flex",
                          alignItems: "center",
                          gap: 12,
                          padding: "13px 16px",
                          background:
                            trabajadorSel?.id === t.id
                              ? "rgba(45,107,228,0.1)"
                              : "transparent",
                          border: "none",
                          borderBottom: "1px solid #1e293b",
                          cursor: "pointer",
                          textAlign: "left",
                          transition: "background 0.1s",
                        }}
                      >
                        <div
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: "50%",
                            flexShrink: 0,
                            background:
                              trabajadorSel?.id === t.id
                                ? "rgba(45,107,228,0.2)"
                                : "#1e293b",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <User
                            size={16}
                            color={
                              trabajadorSel?.id === t.id ? "#2D6BE4" : "#475569"
                            }
                          />
                        </div>
                        <div>
                          <div
                            style={{
                              fontSize: 14,
                              fontWeight: 600,
                              color:
                                trabajadorSel?.id === t.id
                                  ? "#f1f5f9"
                                  : "#94a3b8",
                            }}
                          >
                            {t.nombres} {t.apellidos}
                          </div>
                          <div
                            style={{
                              fontSize: 11,
                              color: "#475569",
                              fontFamily: "monospace",
                            }}
                          >
                            {formatRUT(t.rut)} · {t.cargoId || "Trabajador"}
                          </div>
                        </div>
                        {trabajadorSel?.id === t.id && (
                          <CheckCircle2
                            size={16}
                            color="#2D6BE4"
                            style={{ marginLeft: "auto" }}
                          />
                        )}
                      </button>
                    ))
                  )}
                </div>
              )}

              {/* Error */}
              {errorMsg && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    background: "rgba(239,68,68,0.08)",
                    border: "1px solid rgba(239,68,68,0.25)",
                    borderRadius: 10,
                    padding: "10px 14px",
                    fontSize: 13,
                    color: "#fca5a5",
                    marginBottom: 16,
                  }}
                >
                  <AlertTriangle size={14} /> {errorMsg}
                </div>
              )}

              {/* PIN de firma — prueba de identidad del marcaje.
                  La sesión de esta página es anónima: sin este PIN el servidor
                  no acepta el marcaje (SEC-01). Altura 48px y teclado numérico
                  porque se teclea con guantes y en pantalla sucia. */}
              <label
                style={{
                  display: "block",
                  marginBottom: 14,
                  color: "#94a3b8",
                  fontSize: 12,
                  fontWeight: 600,
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                }}
              >
                Tu PIN de firma
                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  pattern="[0-9]*"
                  maxLength={8}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                  placeholder="••••"
                  aria-label="PIN de firma del trabajador"
                  style={{
                    display: "block",
                    width: "100%",
                    marginTop: 8,
                    padding: "0 16px",
                    height: 48,
                    background: "#111827",
                    border: "1px solid #1e293b",
                    borderRadius: 10,
                    color: "#e2e8f0",
                    fontSize: 22,
                    letterSpacing: "0.4em",
                    textAlign: "center",
                    outline: "none",
                  }}
                />
                <span
                  style={{
                    display: "block",
                    marginTop: 6,
                    fontSize: 11,
                    fontWeight: 400,
                    textTransform: "none",
                    letterSpacing: 0,
                    color: "#475569",
                  }}
                >
                  Es el mismo con el que firmas tus liquidaciones. Se pide una
                  sola vez por teléfono.
                </span>
              </label>

              {/* Botón marcar */}
              <button
                onClick={handleMarcar}
                disabled={!trabajadorSel || guardando}
                style={{
                  width: "100%",
                  padding: "16px",
                  borderRadius: 14,
                  background: !trabajadorSel
                    ? "#1e293b"
                    : tipoSel === "entrada"
                      ? "#10b981"
                      : tipoSel === "salida"
                        ? "#ef4444"
                        : tipoSel === "inicio_colacion"
                          ? "#f59e0b"
                          : "#8b5cf6",
                  border: "none",
                  color: "#fff",
                  fontWeight: 900,
                  fontSize: 16,
                  cursor: !trabajadorSel ? "not-allowed" : "pointer",
                  opacity: !trabajadorSel ? 0.5 : 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 10,
                  transition: "all 0.15s",
                  boxShadow: !trabajadorSel
                    ? "none"
                    : "0 4px 24px rgba(0,0,0,0.3)",
                }}
              >
                {guardando ? (
                  <>
                    <Loader2
                      size={18}
                      style={{ animation: "spin 1s linear infinite" }}
                    />{" "}
                    Registrando...
                  </>
                ) : (
                  <>
                    {TIPO_OPCIONES.find((o) => o.tipo === tipoSel)?.label ??
                      "Marcar"}
                    {trabajadorSel &&
                      ` — ${trabajadorSel.nombres.split(" ")[0]}`}
                  </>
                )}
              </button>

              <p
                style={{
                  textAlign: "center",
                  fontSize: 10,
                  color: "#334155",
                  marginTop: 12,
                }}
              >
                El registro incluye timestamp de servidor y es inmutable (Res.
                Exenta N°38)
              </p>
            </motion.div>
          )}

          {/* ── GPS CARGANDO ── */}
          {paso === "gps" && (
            <motion.div
              key="gps"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              style={{ textAlign: "center", padding: "80px 0" }}
            >
              <MapPin
                size={36}
                color="#2D6BE4"
                style={{ margin: "0 auto 16px", display: "block" }}
              />
              <p style={{ color: "#64748b", fontSize: 14 }}>
                Capturando ubicación GPS...
              </p>
              <p style={{ color: "#334155", fontSize: 12, marginTop: 8 }}>
                Mantén el teléfono al aire libre
              </p>
            </motion.div>
          )}

          {/* ── ÉXITO ── */}
          {paso === "exito" && confirmado && (
            <motion.div
              key="exito"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: "spring", stiffness: 200, damping: 20 }}
              style={{ textAlign: "center", padding: "40px 0" }}
            >
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{
                  delay: 0.1,
                  type: "spring",
                  stiffness: 260,
                  damping: 20,
                }}
                style={{
                  width: 80,
                  height: 80,
                  borderRadius: "50%",
                  background:
                    confirmado.tipo === "entrada"
                      ? "rgba(16,185,129,0.15)"
                      : "rgba(239,68,68,0.15)",
                  border: `2px solid ${confirmado.tipo === "entrada" ? "#10b981" : "#ef4444"}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 24px",
                }}
              >
                <CheckCircle2
                  size={40}
                  color={confirmado.tipo === "entrada" ? "#10b981" : "#ef4444"}
                />
              </motion.div>

              <h2
                style={{
                  fontSize: 22,
                  fontWeight: 900,
                  color: "#f1f5f9",
                  letterSpacing: "-0.02em",
                  marginBottom: 6,
                }}
              >
                {confirmado.tipo === "entrada"
                  ? "¡Buen día!"
                  : "¡Hasta pronto!"}
              </h2>
              <p style={{ fontSize: 15, color: "#94a3b8", marginBottom: 28 }}>
                {confirmado.trabajadorNombre}
              </p>

              {/* Detalle del marcaje */}
              <div
                style={{
                  background: "#111827",
                  border: "1px solid #1e293b",
                  borderRadius: 16,
                  padding: 20,
                  textAlign: "left",
                  marginBottom: 20,
                }}
              >
                {[
                  {
                    label: "Tipo",
                    value: TIPO_OPCIONES.find((o) => o.tipo === confirmado.tipo)
                      ?.label,
                  },
                  {
                    label: "Hora registrada",
                    value: confirmado.hora,
                    mono: true,
                  },
                  {
                    label: "GPS",
                    value:
                      confirmado.dentroGeocerca === null
                        ? "No disponible"
                        : confirmado.dentroGeocerca
                          ? "✓ Dentro de la obra"
                          : "⚠ Fuera del área",
                  },
                  {
                    label: "Hash",
                    value: `${confirmado.hash.slice(0, 12)}...`,
                    mono: true,
                  },
                ].map((row) => (
                  <div
                    key={row.label}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      padding: "8px 0",
                      borderBottom: "1px solid #1e293b",
                      fontSize: 13,
                    }}
                  >
                    <span style={{ color: "#475569", fontWeight: 600 }}>
                      {row.label}
                    </span>
                    <span
                      style={{
                        color: "#e2e8f0",
                        fontFamily: row.mono ? "monospace" : "inherit",
                      }}
                    >
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  fontSize: 11,
                  color: "#334155",
                  marginBottom: 24,
                }}
              >
                <Shield size={11} /> Registro inmutable conforme Resolución
                Exenta N°38
              </div>

              <button
                onClick={() => {
                  setTrabajadorSel(null);
                  setSearch("");
                  setConfirmado(null);
                  setErrorMsg(null);
                  setPaso("seleccion");
                }}
                style={{
                  width: "100%",
                  padding: "14px",
                  borderRadius: 12,
                  background: "#1e293b",
                  border: "1px solid #334155",
                  color: "#94a3b8",
                  fontWeight: 700,
                  fontSize: 14,
                  cursor: "pointer",
                }}
              >
                Otro trabajador
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <style jsx global>{`
        @keyframes spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
        * {
          box-sizing: border-box;
        }
        body {
          margin: 0;
        }
        ::-webkit-scrollbar {
          width: 4px;
        }
        ::-webkit-scrollbar-track {
          background: transparent;
        }
        ::-webkit-scrollbar-thumb {
          background: #1e293b;
          border-radius: 2px;
        }
      `}</style>
    </div>
  );
}
