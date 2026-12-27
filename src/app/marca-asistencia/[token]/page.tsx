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

import React, { useEffect, useState, useCallback, useRef } from "react";
import { esRutValido } from "@/lib/rut";
import { useParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  MapPin,
  Check,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  LogIn,
  LogOut,
  Coffee,
  IdCard,
  QrCode,
  Shield,
  Wifi,
  WifiOff,
} from "lucide-react";
import { signInAnonymously } from "firebase/auth";
import { auth } from "@/lib/firebase";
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
  { tipo: "entrada", label: "Marcar Entrada", icon: LogIn, color: "var(--status-success)" },
  { tipo: "salida", label: "Marcar Salida", icon: LogOut, color: "var(--status-error)" },
  {
    tipo: "inicio_colacion",
    label: "Salida a Colación",
    icon: Coffee,
    color: "var(--status-warning)",
  },
  {
    tipo: "fin_colacion",
    label: "Regreso de Colación",
    icon: LogIn,
    color: "var(--primary)",
  },
];

function horaActual(): string {
  return new Date().toLocaleTimeString("es-CL", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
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
  const color =
    dentro === null
      ? "var(--text-muted)"
      : dentro
        ? "var(--status-success)"
        : "var(--status-warning)";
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
        background: `color-mix(in srgb, ${color} 12%, transparent)`,
        border: `1px solid color-mix(in srgb, ${color} 30%, transparent)`,
        borderRadius: "8px",
        padding: "8px 12px",
        fontSize: "12px",
      }}
    >
      <MapPin size={14} color={color} />
      <span style={{ color, fontWeight: 600 }}>{label}</span>
      <span
        style={{
          color: "var(--text-muted)",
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
  const [buscandoRut, setBuscandoRut] = useState(false);
  const [errorRut, setErrorRut] = useState<string | null>(null);
  const timerRut = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // Vacío en el servidor: la hora del servidor nunca coincide con la del
  // navegador y React lo reportaba como error de hidratación.
  const [hora, setHora] = useState("");
  const [online, setOnline] = useState(true);

  // Reloj en tiempo real
  useEffect(() => {
    setHora(horaActual());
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
    // Mensaje que el propio servidor eligió para el usuario (PIN incorrecto,
    // PIN bloqueado, demasiados intentos…). Si la falla fue de red, queda null.
    let mensajeDelServidor: string | null = null;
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
        mensajeDelServidor =
          typeof marcaje?.error === "string" ? marcaje.error : null;
        throw new Error(marcaje?.error ?? "Error al registrar el marcaje.");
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
        mensajeDelServidor ??
          "Error al registrar. Toca 'Marcar' nuevamente o avisa al capataz.",
      );
    } finally {
      setGuardando(false);
    }
  };

  /** Confirma en el servidor quién es el dueño de ese RUT (el QR no trae nómina). */
  async function identificarRut(rut: string) {
    setBuscandoRut(true);
    setErrorRut(null);
    try {
      const res = await fetch(`/api/asistencia/qr/${encodeURIComponent(token)}/identificar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rut }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        id?: string;
        nombres?: string;
        apellidos?: string;
        error?: string;
      };
      if (!res.ok || !data.id) {
        setErrorRut(data.error ?? "No pudimos validar tu RUT. Inténtalo de nuevo.");
        return;
      }
      setTrabajadorSel({
        id: data.id,
        nombres: data.nombres ?? "",
        apellidos: data.apellidos ?? "",
      } as Trabajador);
    } catch {
      setErrorRut("Sin conexión. Revisa tu señal e inténtalo de nuevo.");
    } finally {
      setBuscandoRut(false);
    }
  }

  // ─── Render ───────────────────────────────────────────────────────────────

  const bgStyle: React.CSSProperties = {
    minHeight: "100dvh",
    background: "var(--bg-base)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    padding: "0 0 40px",
    fontFamily: "'Inter', -apple-system, sans-serif",
    color: "var(--text-primary)",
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
          background: "var(--bg-surface)",
          borderBottom: "1px solid var(--border-default)",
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
              background: "var(--primary-muted)",
              border: "1px solid color-mix(in srgb, var(--primary) 30%, transparent)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <QrCode size={18} color="var(--primary)" />
          </div>
          <div>
            <div
              style={{
                fontSize: 13,
                fontWeight: 800,
                color: "var(--text-primary)",
                letterSpacing: "-0.01em",
              }}
            >
              ObraPro Chile
            </div>
            {qrData && (
              <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 1 }}>
                {qrData.proyectoNombre}
              </div>
            )}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          {online ? (
            <Wifi size={14} color="var(--status-success)" />
          ) : (
            <WifiOff size={14} color="var(--status-error)" />
          )}
          <span
            style={{ fontSize: 12, fontFamily: "monospace", color: "var(--text-muted)" }}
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
                color="var(--primary)"
                style={{
                  margin: "0 auto 16px",
                  display: "block",
                  animation: "spin 1s linear infinite",
                }}
              />
              <p style={{ color: "var(--text-muted)", fontSize: 14 }}>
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
                  background: "color-mix(in srgb, var(--status-error) 12%, transparent)",
                  border: "1px solid color-mix(in srgb, var(--status-error) 25%, transparent)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 20px",
                }}
              >
                <AlertTriangle size={32} color="var(--status-error)" />
              </div>
              <h2
                style={{
                  fontSize: 20,
                  fontWeight: 900,
                  color: "var(--text-primary)",
                  marginBottom: 8,
                }}
              >
                QR Inválido
              </h2>
              <p style={{ fontSize: 13, color: "var(--text-muted)", lineHeight: 1.6 }}>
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
                    color: "var(--text-muted)",
                    marginBottom: 16,
                    background: "var(--bg-surface)",
                    borderRadius: 8,
                    padding: "8px 12px",
                    border: "1px solid var(--border-default)",
                  }}
                >
                  <Loader2
                    size={13}
                    color="var(--primary)"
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
                    color: "var(--status-warning)",
                    marginBottom: 16,
                    background: "color-mix(in srgb, var(--status-warning) 10%, transparent)",
                    borderRadius: 8,
                    padding: "8px 12px",
                    border: "1px solid color-mix(in srgb, var(--status-warning) 25%, transparent)",
                  }}
                >
                  <AlertTriangle size={13} />
                  {gpsError} — marcaje igual será registrado.
                </div>
              )}

              {/* Tipo de marcaje */}
              <div style={{ marginBottom: 20 }}>
                <span
                  id="tipo-marcaje-etiqueta"
                  style={{
                    fontSize: 10,
                    fontWeight: 800,
                    letterSpacing: "0.12em",
                    textTransform: "uppercase",
                    color: "var(--text-secondary)",
                    display: "block",
                    marginBottom: 10,
                  }}
                >
                  Tipo de marcaje
                </span>
                <div
                  role="group"
                  aria-labelledby="tipo-marcaje-etiqueta"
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
                      aria-pressed={tipoSel === op.tipo}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        padding: tipoSel === op.tipo ? "11px 13px" : "12px 14px",
                        borderRadius: 12,
                        cursor: "pointer",
                        background:
                          tipoSel === op.tipo
                            ? `color-mix(in srgb, ${op.color} 12%, transparent)`
                            : "var(--bg-surface)",
                        border: `${tipoSel === op.tipo ? 2 : 1}px solid ${tipoSel === op.tipo ? "var(--text-primary)" : "var(--border-default)"}`,
                        color: tipoSel === op.tipo ? "var(--text-primary)" : "var(--text-secondary)",
                        fontWeight: 700,
                        fontSize: 12,
                        transition: "background-color 0.15s, border-color 0.15s, color 0.15s",
                      }}
                    >
                      <op.icon size={15} aria-hidden="true" color={op.color} style={{ flexShrink: 0 }} />
                      {op.label}
                      <Check
                        size={15}
                        aria-hidden="true"
                        style={{
                          marginLeft: "auto",
                          flexShrink: 0,
                          visibility: tipoSel === op.tipo ? "visible" : "hidden",
                        }}
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* Búsqueda de trabajador */}
              <div style={{ marginBottom: 12 }}>
                <label
                  htmlFor="marca-rut"
                  style={{
                    fontSize: 10,
                    fontWeight: 800,
                    letterSpacing: "0.12em",
                    textTransform: "uppercase",
                    color: "var(--text-secondary)",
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
                      color: "var(--text-muted)",
                      pointerEvents: "none",
                    }}
                  />
                  <input
                    id="marca-rut"
                    aria-invalid={!!errorRut}
                    aria-describedby="marca-rut-estado marca-rut-error"
                    type="text"
                    inputMode="text"
                    autoComplete="off"
                    placeholder="Escribe tu RUT"
                    value={rutIngresado}
                    onChange={(e) => {
                      const v = e.target.value;
                      setRutIngresado(v);
                      setTrabajadorSel(null);
                      setErrorRut(null);
                      // Identificación en el servidor: el QR ya no trae la
                      // nómina, así que el RUT se confirma allá (solo si el
                      // dígito verificador es válido, para no consultar al azar).
                      if (timerRut.current) clearTimeout(timerRut.current);
                      if (esRutValido(v)) {
                        timerRut.current = setTimeout(() => void identificarRut(v), 350);
                      }
                    }}
                    style={{
                      width: "100%",
                      height: 48,
                      padding: "0 12px 0 36px",
                      background: "var(--bg-surface)",
                      border: `1px solid ${
                        trabajadorSel && rutIngresado.trim()
                          ? "var(--status-success)"
                          : "var(--border-default)"
                      }`,
                      borderRadius: 10,
                      color: "var(--text-primary)",
                      fontSize: 16,
                    }}
                    autoFocus
                  />
                </div>

                <div id="marca-rut-estado" role="status">
                {trabajadorSel ? (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      marginTop: 10,
                      padding: "10px 12px",
                      background: "color-mix(in srgb, var(--status-success) 10%, transparent)",
                      border: "1px solid color-mix(in srgb, var(--status-success) 30%, transparent)",
                      borderRadius: 10,
                      fontSize: 13,
                      color: "var(--status-success)",
                    }}
                  >
                    <CheckCircle2 size={15} />
                    {trabajadorSel.nombres} {trabajadorSel.apellidos}
                  </div>
                ) : (
                  <p style={{ marginTop: 10, fontSize: 13, color: "var(--text-muted)" }}>
                    {buscandoRut
                      ? "Buscando…"
                      : errorRut
                        ? ""
                        : "Escribe tu RUT con dígito verificador. Si no lo recuerdas, pídele ayuda a tu jefe de obra."}
                  </p>
                )}
                </div>
                <div id="marca-rut-error" role="alert">
                  {errorRut && !trabajadorSel && (
                    <p style={{ marginTop: 10, fontSize: 13, color: "var(--status-error)" }}>{errorRut}</p>
                  )}
                </div>
              </div>


              {/* Error */}
              <div id="marca-error" role="alert">
              {errorMsg && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    background: "color-mix(in srgb, var(--status-error) 10%, transparent)",
                    border: "1px solid color-mix(in srgb, var(--status-error) 30%, transparent)",
                    borderRadius: 10,
                    padding: "10px 14px",
                    fontSize: 13,
                    color: "var(--status-error)",
                    marginBottom: 16,
                  }}
                >
                  <AlertTriangle size={14} aria-hidden="true" /> {errorMsg}
                </div>
              )}
              </div>

              {/* PIN de firma — prueba de identidad del marcaje.
                  La sesión de esta página es anónima: sin este PIN el servidor
                  no acepta el marcaje (SEC-01). Altura 48px y teclado numérico
                  porque se teclea con guantes y en pantalla sucia. */}
              <div style={{ marginBottom: 14 }}>
              <label
                htmlFor="marca-pin"
                style={{
                  display: "block",
                  color: "var(--text-secondary)",
                  fontSize: 12,
                  fontWeight: 600,
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                }}
              >
                Tu PIN de firma
              </label>
                <input
                  id="marca-pin"
                  aria-describedby={errorMsg ? "marca-pin-ayuda marca-error" : "marca-pin-ayuda"}
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  pattern="[0-9]*"
                  maxLength={8}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                  placeholder="••••"
                  style={{
                    display: "block",
                    width: "100%",
                    marginTop: 8,
                    padding: "0 16px",
                    height: 48,
                    background: "var(--bg-surface)",
                    border: "1px solid var(--border-default)",
                    borderRadius: 10,
                    color: "var(--text-primary)",
                    fontSize: 22,
                    letterSpacing: "0.4em",
                    textAlign: "center",
                  }}
                />
                <p
                  id="marca-pin-ayuda"
                  style={{
                    display: "block",
                    marginTop: 6,
                    fontSize: 11,
                    fontWeight: 400,
                    textTransform: "none",
                    letterSpacing: 0,
                    color: "var(--text-muted)",
                  }}
                >
                  Es el mismo con el que firmas tus liquidaciones. Se pide una
                  sola vez por teléfono.
                </p>
              </div>

              {/* Botón marcar */}
              <button
                onClick={handleMarcar}
                disabled={!trabajadorSel || guardando}
                style={{
                  width: "100%",
                  padding: "16px",
                  borderRadius: 14,
                  background: !trabajadorSel
                    ? "var(--bg-elevated)"
                    : tipoSel === "entrada"
                      ? "var(--status-success)"
                      : tipoSel === "salida"
                        ? "var(--status-error)"
                        : tipoSel === "inicio_colacion"
                          ? "var(--status-warning)"
                          : "var(--primary)",
                  border: !trabajadorSel ? "1px solid var(--border-default)" : "none",
                  color: !trabajadorSel ? "var(--text-muted)" : "var(--text-inverse)",
                  fontWeight: 900,
                  fontSize: 16,
                  cursor: !trabajadorSel ? "not-allowed" : "pointer",
                  opacity: !trabajadorSel ? 0.7 : 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 10,
                  transition: "background-color 0.15s, opacity 0.15s",
                  boxShadow: "none",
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
                  color: "var(--text-muted)",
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
                color="var(--primary)"
                style={{ margin: "0 auto 16px", display: "block" }}
              />
              <p style={{ color: "var(--text-secondary)", fontSize: 14 }}>
                Capturando ubicación GPS...
              </p>
              <p style={{ color: "var(--text-muted)", fontSize: 12, marginTop: 8 }}>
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
                      ? "color-mix(in srgb, var(--status-success) 15%, transparent)"
                      : "color-mix(in srgb, var(--status-error) 15%, transparent)",
                  border: `2px solid ${confirmado.tipo === "entrada" ? "var(--status-success)" : "var(--status-error)"}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 24px",
                }}
              >
                <CheckCircle2
                  size={40}
                  color={
                    confirmado.tipo === "entrada"
                      ? "var(--status-success)"
                      : "var(--status-error)"
                  }
                />
              </motion.div>

              <h2
                style={{
                  fontSize: 22,
                  fontWeight: 900,
                  color: "var(--text-primary)",
                  letterSpacing: "-0.02em",
                  marginBottom: 6,
                }}
              >
                {confirmado.tipo === "entrada"
                  ? "¡Buen día!"
                  : "¡Hasta pronto!"}
              </h2>
              <p style={{ fontSize: 15, color: "var(--text-secondary)", marginBottom: 28 }}>
                {confirmado.trabajadorNombre}
              </p>

              {/* Detalle del marcaje */}
              <div
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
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
                      borderBottom: "1px solid var(--border-subtle)",
                      fontSize: 13,
                    }}
                  >
                    <span style={{ color: "var(--text-secondary)", fontWeight: 600 }}>
                      {row.label}
                    </span>
                    <span
                      style={{
                        color: "var(--text-primary)",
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
                  color: "var(--text-muted)",
                  marginBottom: 24,
                }}
              >
                <Shield size={11} /> Registro inmutable conforme Resolución
                Exenta N°38
              </div>

              <button
                onClick={() => {
                  setTrabajadorSel(null);
                  setConfirmado(null);
                  setErrorMsg(null);
                  setPaso("seleccion");
                }}
                style={{
                  width: "100%",
                  padding: "14px",
                  borderRadius: 12,
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border-default)",
                  color: "var(--text-primary)",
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
          background: var(--border-default);
          border-radius: 2px;
        }
      `}</style>
    </div>
  );
}
