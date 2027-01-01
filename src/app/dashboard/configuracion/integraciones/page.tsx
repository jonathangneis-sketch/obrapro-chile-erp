"use client";

/**
 * OBRAPRO CHILE — Configuración > Integraciones
 * Gestión de todas las integraciones del sistema:
 * SII DTE, Previred, DT, SENCE, OpenWeather, Google Maps, WhatsApp
 */

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useState, useCallback, useEffect } from "react";
import { toast } from "sonner";
import { auth } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  XCircle,
  Settings,
  Zap,
  FileText,
  Cloud,
  Map,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  Loader2,
  Shield,
  Building2,
  BookOpen,
  Phone,
  Plug,
} from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import {
  sanitizeString,
  sanitizeRUT,
  sanitizeEmail,
} from "@/lib/security/sanitize";

// ── Tipos ─────────────────────────────────────────────────────────────────────

type IntegStatus = "connected" | "not_configured" | "error" | "coming_soon" | "manual_export";

interface IntegConfig {
  id: string;
  nombre: string;
  descripcion: string;
  icon: React.ElementType;
  color: string;
  status: IntegStatus;
  categoria: string;
  docs?: string;
  configFields?: ConfigField[];
  /**
   * Se muestra en el catálogo pero no se puede configurar: la función aún no
   * existe en ObraPro. Evita que se guarden claves que nada usa.
   */
  proximamente?: boolean;
}

interface ConfigField {
  key: string;
  label: string;
  type: "text" | "password" | "select" | "rut" | "email";
  placeholder?: string;
  options?: { value: string; label: string }[];
  required?: boolean;
  help?: string;
}

// ── Config de integraciones ───────────────────────────────────────────────────

const INTEGRACIONES: IntegConfig[] = [
  // Cumplimiento Chile
  {
    id: "sii-dte",
    nombre: "SII — DTE (Factura Electrónica)",
    // TEXTO CORREGIDO 07-ago-2026: decía "Emisión y recepción de Documentos
    // Tributarios Electrónicos", y hoy el sistema no hace ninguna de las dos.
    // Falta CAF/folios, TED, firma digital, envío al SII y acuse — es decir,
    // los 6 requisitos, no un ajuste. Prometerlo en la pantalla de
    // integraciones lleva a un usuario a creer que puede facturar desde aquí.
    descripcion:
      "ObraPro no firma ni envía DTE por sí mismo: la emisión la hace un proveedor externo certificado ante el SII. Conéctalo en la tarjeta «Proveedor de facturación electrónica». Estos datos son solo referenciales.",
    icon: FileText,
    color: "var(--status-info)",
    status: "not_configured",
    categoria: "Cumplimiento Chile",
    docs: "https://www.sii.cl/servicios_online/1047.html",
    configFields: [
      {
        key: "rutEmpresa",
        label: "RUT Empresa",
        type: "rut",
        placeholder: "76.543.210-K",
        required: true,
      },
      {
        key: "razonSocial",
        label: "Razón Social",
        type: "text",
        placeholder: "Constructora Pérez SpA",
        required: true,
      },
      {
        key: "giro",
        label: "Giro Comercial",
        type: "text",
        placeholder: "Construcción de edificios",
        required: true,
      },
      {
        key: "ambiente",
        label: "Ambiente",
        type: "select",
        options: [
          { value: "certificacion", label: "Certificación (pruebas)" },
          { value: "produccion", label: "Producción (real)" },
        ],
        required: true,
      },
      {
        key: "folioDesde",
        label: "Folio inicial vigente",
        type: "text",
        placeholder: "1001",
        help: "Número de folio desde el CAF vigente",
      },
      {
        key: "folioHasta",
        label: "Folio final CAF",
        type: "text",
        placeholder: "2000",
      },
    ],
  },
  {
    id: "openfactura",
    nombre: "Proveedor de facturación electrónica (OpenFactura)",
    descripcion:
      "Emite facturas, notas de crédito y de débito electrónicas ante el SII a través de OpenFactura (Haulmer), un proveedor certificado. Cada empresa usa su propia cuenta y API key; la clave se guarda cifrada y solo la lee el servidor. Empieza en ambiente Sandbox (sin validez tributaria).",
    icon: FileText,
    color: "var(--status-info)",
    status: "not_configured",
    categoria: "Cumplimiento Chile",
    docs: "https://docsapi-openfactura.haulmer.com/",
    configFields: [
      {
        key: "apiKey",
        label: "API Key de OpenFactura",
        type: "password",
        placeholder: "••••••••••••••••",
        help: "Se guarda cifrada y nunca se vuelve a mostrar. Si ya hay una guardada, déjalo vacío para conservarla.",
      },
      {
        key: "ambiente",
        label: "Ambiente",
        type: "select",
        options: [
          { value: "sandbox", label: "Sandbox (pruebas, sin validez tributaria)" },
          { value: "produccion", label: "Producción (documentos reales ante el SII)" },
        ],
        required: true,
      },
      {
        key: "codigoSucursalSII",
        label: "Código de sucursal SII (opcional)",
        type: "text",
        placeholder: "81303347",
        help: "Solo si tu empresa emite por una sucursal registrada en el SII.",
      },
    ],
  },
  {
    id: "previred",
    nombre: "Previred — Cotizaciones Previsionales",
    descripcion:
      "Generación y envío del archivo de pago mensual de AFP, Isapre y Mutual. Plazo: 10° día hábil del mes siguiente.",
    icon: Shield,
    color: "var(--status-success)",
    status: "not_configured",
    categoria: "Cumplimiento Chile",
    docs: "https://www.previred.com",
    configFields: [
      {
        key: "rutEmpresa",
        label: "RUT Empresa",
        type: "rut",
        placeholder: "76.543.210-K",
        required: true,
      },
      {
        key: "mutual",
        label: "Mutual de Seguridad",
        type: "select",
        options: [
          { value: "achs", label: "ACHS" },
          { value: "ist", label: "IST" },
          { value: "museg", label: "MUSEG" },
          { value: "cchc", label: "CCHC" },
        ],
        required: true,
      },
      {
        key: "emailPrevired",
        label: "Email Previred",
        type: "email",
        placeholder: "rrhh@empresa.cl",
        help: "Para recibir comprobante de pago",
      },
    ],
  },
  {
    id: "dt",
    nombre: "Dirección del Trabajo — Portal DT",
    // TEXTO CORREGIDO (fase de cierre de gaps, ago-2026): no existe una API
    // pública de carga automática al Portal DT — el trámite oficial sigue
    // siendo manual en portal.dt.gob.cl. Lo que ObraPro sí tiene es la
    // exportación manual: genera el XML formato Portal DT (contrato o
    // finiquito) para descargar y subir a mano. Ver
    // `/dashboard/rrhh/fiscalizacion-dt`.
    descripcion:
      "Sin conexión en vivo con la DT — no existe API pública para carga automática. ObraPro genera el XML formato Portal DT (contratos y finiquitos, art. 9 bis del Código del Trabajo) para descargar y subir tú mismo en portal.dt.gob.cl.",
    icon: Building2,
    color: "var(--accent)",
    status: "manual_export",
    categoria: "Cumplimiento Chile",
    docs: "https://portal.dt.gob.cl",
    configFields: [
      { key: "rutEmpresa", label: "RUT Empresa", type: "rut", required: true },
      {
        key: "usuarioDT",
        label: "Usuario Portal DT",
        type: "text",
        placeholder: "admin@empresa.cl",
      },
      {
        key: "codigoActividad",
        label: "Código Actividad CIIU",
        type: "text",
        placeholder: "4520",
        help: "CIIU-CL: 4520 = Construcción edificios",
      },
    ],
  },
  {
    id: "sence",
    nombre: "SENCE — Franquicia Tributaria",
    descripcion:
      "Registro de cursos e inscripción de trabajadores para uso de franquicia tributaria del 1% de remuneraciones imponibles.",
    icon: BookOpen,
    color: "var(--status-warning)",
    status: "not_configured",
    categoria: "Cumplimiento Chile",
    docs: "https://www.sence.cl",
    configFields: [
      { key: "rutEmpresa", label: "RUT Empresa", type: "rut", required: true },
      {
        key: "codigoOTEC",
        label: "Código OTEC preferida",
        type: "text",
        placeholder: "Opcional",
        help: "Organismo de Capacitación habitual",
      },
      {
        key: "montoFranquicia",
        label: "Monto franquicia anual ($)",
        type: "text",
        placeholder: "Calculado automáticamente",
      },
    ],
  },
  // APIs Técnicas
  {
    id: "openweather",
    nombre: "OpenWeather — Condición Climática",
    descripcion:
      "Autocompletado de condición climática en el Parte Diario según coordenadas GPS de la obra.",
    icon: Cloud,
    color: "var(--status-info)",
    status: "not_configured",
    categoria: "APIs Técnicas",
    docs: "https://openweathermap.org/api",
    configFields: [
      {
        key: "apiKey",
        label: "API Key OpenWeather",
        type: "password",
        placeholder: "a1b2c3d4e5f6...",
        required: true,
        help: "Plan gratuito (1,000 calls/día). Obtén tu key en openweathermap.org",
      },
      {
        key: "unidades",
        label: "Unidades",
        type: "select",
        options: [
          { value: "metric", label: "Métrico (°C, km/h)" },
          { value: "imperial", label: "Imperial (°F, mph)" },
        ],
      },
    ],
  },
  {
    id: "google-maps",
    nombre: "Google Maps — Geolocalización de Obras",
    descripcion:
      "Mapa de ubicación en ficha de proyecto, geofencing para asistencia y cálculo de distancias a proveedores.",
    icon: Map,
    color: "var(--status-error)",
    status: "not_configured",
    categoria: "APIs Técnicas",
    docs: "https://console.cloud.google.com/apis/library/maps-backend.googleapis.com",
    configFields: [
      {
        key: "apiKey",
        label: "Google Maps API Key",
        type: "password",
        placeholder: "AIza...",
        required: true,
        help: "Habilitar: Maps JavaScript API + Geocoding API + Places API",
      },
      {
        key: "restriccionDominio",
        label: "Restricción HTTP (dominio)",
        type: "text",
        placeholder: "obrapro.cl, *.obrapro.cl",
        help: "Limita la key a tu dominio — recomendado",
      },
    ],
  },
  // Infraestructura
  {
    id: "firebase-storage",
    nombre: "Firebase Storage — Almacenamiento",
    descripcion:
      "Subida de planos, fotografías de obra, contratos y documentos. Integrado por defecto con ObraPro.",
    icon: Zap,
    color: "var(--primary)",
    status: "connected",
    categoria: "Infraestructura",
  },
  {
    id: "firebase-auth",
    nombre: "Firebase Auth — Autenticación",
    descripcion:
      "Google OAuth 2.0 y acceso anónimo. Gestión multi-tenant por organizationId.",
    icon: Shield,
    color: "var(--primary)",
    status: "connected",
    categoria: "Infraestructura",
  },
  // Comunicaciones
  {
    id: "whatsapp",
    nombre: "WhatsApp Business — Notificaciones",
    descripcion:
      "Alertas de stock mínimo, vencimiento de contratos y aprobaciones de OC al celular del jefe de obra. En preparación: hoy ObraPro todavía no envía mensajes por WhatsApp, por eso la configuración está desactivada.",
    icon: Phone,
    color: "var(--status-success)",
    status: "not_configured",
    categoria: "Comunicaciones",
    proximamente: true,
    docs: "https://developers.facebook.com/docs/whatsapp/cloud-api",
    configFields: [
      {
        key: "phoneNumberId",
        label: "Phone Number ID",
        type: "text",
        required: true,
        help: "Meta Business Manager → WhatsApp → Phone numbers",
      },
      {
        key: "accessToken",
        label: "Access Token",
        type: "password",
        required: true,
        help: "Token permanente de sistema (no el temporal de 24h)",
      },
      {
        key: "webhookSecret",
        label: "Webhook Secret",
        type: "password",
        help: "Para verificar callbacks de entrega",
      },
      {
        key: "telefonoJefeObra",
        label: "Teléfono Jefe de Obra",
        type: "text",
        placeholder: "+56912345678",
        help: "Número principal para alertas críticas",
      },
    ],
  },
  // BIM
  {
    id: "autodesk-bim360",
    nombre: "Autodesk BIM 360 / ACC",
    descripcion:
      "Sincronización de modelos BIM, planos y clash detection desde Autodesk Construction Cloud.",
    icon: Zap,
    color: "var(--status-info)",
    status: "coming_soon",
    categoria: "BIM / Diseño",
  },
  // Licitaciones
  {
    id: "mercado-publico",
    nombre: "Mercado Público (ChileCompra) — API Licitaciones",
    descripcion:
      "Sincronización automática de licitaciones públicas desde la API oficial de ChileCompra. Cada empresa activa su propio ticket gratuito en mercadopublico.cl.",
    icon: FileText,
    color: "var(--status-info)",
    status: "not_configured",
    categoria: "Licitaciones",
    docs: "https://www.mercadopublico.cl/Portal/Modules/Sites/MPIntranet/BuscarOportunidadPublica.aspx",
    configFields: [
      {
        key: "ticket",
        label: "API Ticket de Mercado Público",
        type: "password",
        placeholder: "FCA384CE2A1B4F...",
        required: true,
        help: "Obtén tu ticket gratis: mercadopublico.cl → Mi Cuenta → Perfil → Integraciones → Solicitar Token de API. Es gratuito y se activa inmediatamente.",
      },
      {
        key: "rubros",
        label: "Rubros de interés (palabras clave)",
        type: "text",
        placeholder: "construcción, pavimentación, obras civiles",
        help: "Separa con comas. Se usará para filtrar y priorizar oportunidades relevantes para tu empresa.",
      },
      {
        key: "regiones",
        label: "Regiones de operación",
        type: "select",
        options: [
          { value: "todas", label: "Todas las regiones" },
          { value: "Metropolitana", label: "Región Metropolitana" },
          { value: "Valparaíso", label: "Valparaíso" },
          { value: "Biobío", label: "Biobío" },
          { value: "Araucanía", label: "Araucanía" },
          { value: "O'Higgins", label: "O'Higgins" },
          { value: "Maule", label: "Maule" },
          { value: "Los Lagos", label: "Los Lagos" },
          { value: "Antofagasta", label: "Antofagasta" },
        ],
      },
      {
        key: "sincronizacionAutomatica",
        label: "Sincronización automática",
        type: "select",
        options: [
          { value: "manual", label: "Solo manual (desde el módulo)" },
          { value: "diaria", label: "Diaria (6:00 AM)" },
          { value: "cada4h", label: "Cada 4 horas" },
        ],
        help: "Con qué frecuencia ObraPro consultará la API de ChileCompra automáticamente.",
      },
    ],
  },
];

/**
 * Solo se muestran integraciones que existen. Las que están «en desarrollo»
 * quedan en el catálogo (para no perder su configuración) pero no se ofrecen a
 * la empresa: anunciar algo que no funciona resta seriedad al producto.
 */
const INTEGRACIONES_VISIBLES = INTEGRACIONES.filter(
  (i) => i.status !== "coming_soon",
);

const CATEGORIAS = [...new Set(INTEGRACIONES_VISIBLES.map((i) => i.categoria))];

/** Integración que se guarda por el servidor (la API key se cifra y no pasa por Firestore desde el navegador). */
const PROVEEDOR_DTE_ID = "openfactura";

// ── Status badge ──────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: IntegStatus }) {
  const map: Record<
    IntegStatus,
    { label: string; color: string; icon: React.ElementType }
  > = {
    connected: { label: "Conectado", color: "var(--status-success)", icon: CheckCircle2 },
    not_configured: {
      label: "No configurado",
      color: "var(--status-warning)",
      icon: XCircle,
    },
    error: { label: "Error", color: "var(--status-error)", icon: AlertCircle },
    coming_soon: { label: "En desarrollo", color: "var(--text-muted)", icon: Zap },
    manual_export: { label: "Exportación manual disponible", color: "var(--status-info)", icon: FileText },
  };
  const { label, color, icon: Icon } = map[status];
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        fontSize: "var(--tipo-caption)",
        color,
        fontFamily: "JetBrains Mono,monospace",
        fontWeight: 600,
      }}
    >
      <Icon size={10} aria-hidden /> {label}
    </span>
  );
}

// ── Modal de configuración ────────────────────────────────────────────────────

function ConfigModal({
  integ,
  onClose,
  onSave,
}: {
  integ: IntegConfig;
  onClose: () => void;
  onSave: (id: string, values: Record<string, string>) => Promise<void>;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  // Resultado de la prueba: el estado va aparte del texto (antes se marcaba con emojis).
  const [testResult, setTestResult] = useState<{ tipo: "ok" | "probando" | "error"; texto: string } | null>(null);
  const esProveedorDte = integ.id === PROVEEDOR_DTE_ID;
  const [claveGuardada, setClaveGuardada] = useState<string | null>(null);

  // Proveedor DTE: se carga el estado público (ambiente y clave ENMASCARADA) desde el
  // servidor. La API key completa jamás llega al navegador.
  useEffect(() => {
    if (!esProveedorDte) return;
    let cancelado = false;
    void (async () => {
      try {
        const idToken = await auth.currentUser?.getIdToken();
        if (!idToken) return;
        const res = await fetch("/api/integraciones/proveedor-dte", {
          headers: { Authorization: `Bearer ${idToken}` },
          cache: "no-store",
        });
        if (!res.ok || cancelado) return;
        const d = (await res.json()) as {
          configurado?: boolean;
          ambiente?: string;
          apiKeyEnmascarada?: string;
          codigoSucursalSII?: string;
        };
        if (cancelado || !d.configurado) return;
        setClaveGuardada(d.apiKeyEnmascarada ?? "••••");
        setValues((v) => ({
          ...v,
          ambiente: v.ambiente ?? d.ambiente ?? "sandbox",
          codigoSucursalSII: v.codigoSucursalSII ?? d.codigoSucursalSII ?? "",
        }));
      } catch {
        /* sin estado previo: el formulario queda vacío */
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [esProveedorDte]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(integ.id, values);
      // Solo se marca "Guardado" y se cierra si la escritura realmente ocurrió.
      setSaved(true);
      toast.success(`Configuración de ${integ.nombre ?? "la integración"} guardada.`);
      setTimeout(() => {
        setSaved(false);
        onClose();
      }, 1200);
    } catch (error) {
      console.error("Error guardando integracion:", error);
      toast.error(
        mensajeErrorUsuario(
          error,
          "No se pudo guardar la configuración. No se guardó nada — revisa los datos e inténtalo de nuevo.",
        ),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTestResult({ tipo: "probando", texto: "Probando…" });
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        setTestResult({ tipo: "error", texto: "Sesión no válida. Vuelve a iniciar sesión." });
        return;
      }
      if (esProveedorDte) {
        // Prueba server-side: usa la key tecleada o, si está vacía, la guardada.
        const res = await fetch("/api/integraciones/proveedor-dte/probar", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
          body: JSON.stringify({
            proveedor: "openfactura",
            ambiente: values.ambiente === "produccion" ? "produccion" : "sandbox",
            apiKey: values.apiKey || undefined,
          }),
        });
        const d = (await res.json().catch(() => ({}))) as { ok?: boolean; mensaje?: string; error?: string };
        setTestResult(
          res.ok && d.ok
            ? { tipo: "ok", texto: d.mensaje ?? "Conexión verificada." }
            : { tipo: "error", texto: d.mensaje ?? d.error ?? "No se pudo verificar la conexión." },
        );
        return;
      }
      const res = await fetch(`/api/integraciones/test-connection`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ id: integ.id, values }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.success) {
        setTestResult({ tipo: "ok", texto: d.message ?? "OK" });
      } else {
        setTestResult({ tipo: "error", texto: d.message ?? d.error ?? "Error al conectar. Verifica las credenciales." });
      }
    } catch {
      setTestResult({ tipo: "error", texto: "Sin conexión al motor de integración." });
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "color-mix(in srgb, var(--ink) 60%, transparent)",
        zIndex: 100,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        style={{
          background: "var(--bg-surface)",
          borderRadius: 14,
          padding: "clamp(18px, 5vw, 28px)",
          width: "100%",
          maxWidth: 520,
          border: "1px solid var(--border-default)",
          maxHeight: "90dvh",
          overflowY: "auto",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            marginBottom: 24,
          }}
        >
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              background: `color-mix(in srgb, ${integ.color} 14%, transparent)`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <integ.icon size={20} style={{ color: integ.color }} aria-hidden />
          </div>
          <div style={{ minWidth: 0 }}>
            <h3
              style={{
                color: "var(--text-primary)",
                fontSize: "var(--tipo-cuerpo)",
                fontWeight: 700,
                margin: 0,
                fontFamily: "Sora,sans-serif",
              }}
            >
              {integ.nombre}
            </h3>
            <p
              style={{
                color: "var(--text-muted)",
                fontSize: "var(--tipo-caption)",
                margin: "2.0px 0 0",
                fontFamily: "Inter,sans-serif",
              }}
            >
              {integ.descripcion}
            </p>
          </div>
        </div>

        {/* Docs link */}
        {integ.docs && (
          <a
            href={integ.docs}
            target="_blank"
            rel="noreferrer"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              color: "var(--primary)",
              fontSize: "var(--tipo-caption)",
              marginBottom: 24,
              textDecoration: "none",
            }}
          >
            <ExternalLink size={11} aria-hidden /> Documentación oficial{" "}
            <ChevronRight size={10} aria-hidden />
          </a>
        )}

        {esProveedorDte && claveGuardada && (
          <div
            style={{
              marginBottom: 16,
              padding: "8px 16px",
              background: "var(--bg-elevated)",
              borderRadius: 7,
              fontSize: "var(--tipo-caption)",
              color: "var(--text-secondary)",
              fontFamily: "JetBrains Mono,monospace",
            }}
          >
            API key guardada: {claveGuardada} — déjala vacía para conservarla.
          </div>
        )}

        {/* Fields */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {integ.configFields?.map((field) => (
            <label
              key={field.key}
              style={{ display: "flex", flexDirection: "column", gap: 8 }}
            >
              <span
                style={{
                  color: "var(--text-secondary)",
                  fontSize: "var(--tipo-caption)",
                  fontFamily: "Inter,sans-serif",
                  fontWeight: 500,
                }}
              >
                {field.label}{" "}
                {field.required && <span style={{ color: "var(--status-error)" }}>*</span>}
              </span>
              {field.type === "select" ? (
                <select
                  value={values[field.key] ?? ""}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, [field.key]: e.target.value }))
                  }
                  style={{
                    background: "var(--bg-elevated)",
                    color: "var(--text-primary)",
                    border: "1px solid var(--border-default)",
                    borderRadius: 7,
                    padding: "8px 16px",
                    fontSize: "var(--tipo-caption)",
                  }}
                >
                  <option value="">Seleccionar...</option>
                  {field.options?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={field.type === "password" ? "password" : "text"}
                  autoComplete={field.type === "password" ? "new-password" : undefined}
                  placeholder={field.placeholder}
                  value={values[field.key] ?? ""}
                  onChange={(e) => {
                    const v =
                      field.type === "rut"
                        ? sanitizeRUT(e.target.value)
                        : field.type === "email"
                          ? sanitizeEmail(e.target.value)
                          : sanitizeString(e.target.value, 200);
                    setValues((prev) => ({ ...prev, [field.key]: v }));
                  }}
                  style={{
                    background: "var(--bg-elevated)",
                    color: "var(--text-primary)",
                    border: "1px solid var(--border-default)",
                    borderRadius: 7,
                    padding: "8px 16px",
                    fontSize: "var(--tipo-caption)",
                    fontFamily:
                      field.type === "password"
                        ? "JetBrains Mono,monospace"
                        : "Inter,sans-serif",
                  }}
                />
              )}
              {field.help && (
                <span
                  style={{
                    color: "var(--text-muted)",
                    fontSize: "var(--tipo-caption)",
                    fontFamily: "Inter,sans-serif",
                  }}
                >
                  {field.help}
                </span>
              )}
            </label>
          ))}
        </div>

        {/* Test result */}
        {testResult && (
          <div
            style={{
              marginTop: 16,
              padding: "8px 16px",
              background: "var(--bg-elevated)",
              borderRadius: 7,
              fontSize: "var(--tipo-caption)",
              color: testResult.tipo === "ok"
                ? "var(--status-success)"
                : testResult.tipo === "probando"
                  ? "var(--text-muted)"
                  : "var(--status-error)",
              fontFamily: "JetBrains Mono,monospace",
            }}
          >
            {testResult.texto}
          </div>
        )}

        {/* Actions */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            marginTop: 24,
            justifyContent: "flex-end",
          }}
        >
          <button
            onClick={onClose}
            style={{
              background: "transparent",
              color: "var(--text-secondary)",
              border: "1px solid var(--border-default)",
              borderRadius: 7,
              padding: "8px 16px",
              cursor: "pointer",
              fontSize: "var(--tipo-caption)",
            }}
          >
            Cancelar
          </button>
          <button
            onClick={handleTest}
            style={{
              background: "var(--bg-elevated)",
              color: "var(--text-primary)",
              border: "1px solid var(--border-default)",
              borderRadius: 7,
              padding: "8px 16px",
              cursor: "pointer",
              fontSize: "var(--tipo-caption)",
            }}
          >
            Probar
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            style={{
              background: saved ? "var(--status-success)" : "var(--primary)",
              color: "var(--bg-surface)",
              border: "none",
              borderRadius: 7,
              padding: "8px 24px",
              cursor: "pointer",
              fontSize: "var(--tipo-caption)",
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            {saving ? (
              <Loader2 size={13} className="animate-spin" />
            ) : saved ? (
              <CheckCircle2 size={13} />
            ) : (
              <Settings size={13} />
            )}
            {saved ? "Guardado" : saving ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

// ── Tarjeta de integración ────────────────────────────────────────────────────

function IntegCard({
  integ,
  onConfigure,
}: {
  integ: IntegConfig;
  onConfigure: (i: IntegConfig) => void;
}) {
  return (
    <div
      style={{
        background: "var(--bg-surface)",
        borderRadius: 12,
        padding: 16,
        border: `1px solid ${integ.status === "connected" ? "color-mix(in srgb, var(--status-success) 25%, transparent)" : "var(--border-default)"}`,
        display: "flex",
        alignItems: "flex-start",
        gap: 16,
        opacity: integ.status === "coming_soon" ? 0.7 : 1,
      }}
    >
      <div
        style={{
          width: 42,
          height: 42,
          borderRadius: 10,
          background: `color-mix(in srgb, ${integ.color} 12%, transparent)`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <integ.icon size={20} style={{ color: integ.color }} aria-hidden />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 8,
            marginBottom: 4.0,
          }}
        >
          <span
            style={{
              minWidth: 0,
              color: "var(--text-primary)",
              fontSize: "var(--tipo-caption)",
              fontWeight: 600,
              fontFamily: "Sora,sans-serif",
            }}
          >
            {integ.nombre}
          </span>
          {integ.proximamente ? (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                fontSize: "var(--tipo-caption)",
                color: "var(--text-muted)",
                fontFamily: "JetBrains Mono,monospace",
                fontWeight: 600,
              }}
            >
              <Zap size={11} aria-hidden /> En preparación
            </span>
          ) : (
            <StatusBadge status={integ.status} />
          )}
        </div>
        <p
          style={{
            color: "var(--text-muted)",
            fontSize: "var(--tipo-caption)",
            margin: "0 0 8px",
            fontFamily: "Inter,sans-serif",
            lineHeight: 1.5,
          }}
        >
          {integ.descripcion}
        </p>
        {integ.status !== "connected" && integ.status !== "coming_soon" && integ.status !== "manual_export" && (
          <button
            onClick={() => onConfigure(integ)}
            disabled={integ.proximamente}
            title={integ.proximamente ? "Esta integración está en preparación y todavía no se puede usar" : undefined}
            style={{
              background: "var(--primary)",
              color: "var(--bg-surface)",
              border: "none",
              borderRadius: 6,
              padding: "8px 16px",
              cursor: integ.proximamente ? "not-allowed" : "pointer",
              opacity: integ.proximamente ? 0.4 : 1,
              fontSize: "var(--tipo-caption)",
              fontWeight: 600,
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <Settings size={11} aria-hidden /> {integ.proximamente ? "En preparación" : "Configurar"}
          </button>
        )}
        {integ.status === "manual_export" && (
          <div style={{ marginTop: 8 }}>
            <a
              href="/dashboard/rrhh/fiscalizacion-dt"
              style={{
                background: "var(--primary)",
                color: "var(--bg-surface)",
                border: "none",
                borderRadius: 6,
                padding: "8px 16px",
                cursor: "pointer",
                fontSize: "var(--tipo-caption)",
                fontWeight: 600,
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                textDecoration: "none",
              }}
            >
              <FileText size={11} aria-hidden /> Ir a Portal de Fiscalización
            </a>
          </div>
        )}
        {integ.status === "connected" && (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              fontSize: "var(--tipo-caption)",
              color: "var(--status-success)",
              fontFamily: "JetBrains Mono,monospace",
            }}
          >
            <CheckCircle2 size={11} aria-hidden /> Activo y funcionando
          </span>
        )}
      </div>
    </div>
  );
}

// ── Página principal ──────────────────────────────────────────────────────────

export default function IntegracionesPage() {
  const { sesion, isAnonymous } = useAuth();
  const [modalOpen, setModalOpen] = useState<IntegConfig | null>(null);
  const [savedConfigs, setSavedConfigs] = useState<Record<string, boolean>>({});
  const [catActiva, setCatActiva] = useState<string | null>(null);

  const handleSave = useCallback(
    async (id: string, values: Record<string, string>) => {
      // No se traga el error: si el guardado falla, se propaga para que el
      // modal NO muestre "Guardado" en falso (barrido #3). Config sensible
      // (llaves de integraciones) — un exito falso aqui es grave.
      if (!sesion?.organizationId || isAnonymous) {
        throw new Error("No se pudo identificar tu organización.");
      }
      if (id === PROVEEDOR_DTE_ID) {
        // La API key se envía UNA vez al servidor, que la cifra y la guarda con Admin SDK.
        const idToken = await auth.currentUser?.getIdToken();
        if (!idToken) throw new Error("Sesión no válida. Vuelve a iniciar sesión.");
        if (!values.ambiente) throw new Error("Selecciona el ambiente.");
        const res = await fetch("/api/integraciones/proveedor-dte", {
          method: "PUT",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
          body: JSON.stringify({
            proveedor: "openfactura",
            ambiente: values.ambiente,
            apiKey: values.apiKey || undefined,
            codigoSucursalSII: values.codigoSucursalSII || undefined,
          }),
        });
        if (!res.ok) {
          const d = (await res.json().catch(() => null)) as { error?: string } | null;
          throw new Error(d?.error ?? "No se pudo guardar la configuración del proveedor.");
        }
        setSavedConfigs((c) => ({ ...c, [id]: true }));
        return;
      }
      // Las claves se envían al servidor, que las cifra; el navegador no escribe en la base.
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) throw new Error("Sesión no válida. Vuelve a iniciar sesión.");
      const res = await fetch("/api/integraciones/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ id, values }),
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(d?.error ?? "No se pudo guardar la configuración.");
      }
      setSavedConfigs((c) => ({ ...c, [id]: true }));
    },
    [sesion?.organizationId, isAnonymous],
  );

  // Cargar estado inicial de integraciones
  useEffect(() => {
    const loadIntegraciones = async () => {
      if (!sesion?.organizationId || isAnonymous) return;
      try {
        const idToken = await auth.currentUser?.getIdToken();
        if (!idToken) return;
        const res = await fetch("/api/integraciones/config", {
          headers: { Authorization: `Bearer ${idToken}` },
          cache: "no-store",
        });
        if (!res.ok) return;
        const { integraciones } = (await res.json()) as { integraciones: { id: string }[] };
        const configs: Record<string, boolean> = {};
        integraciones.forEach((doc) => {
          configs[doc.id] = true;
        });
        setSavedConfigs(configs);
      } catch (error) {
        console.error("Error loading integraciones", error);
      }
    };
    loadIntegraciones();
  }, [sesion?.organizationId, isAnonymous]);

  const integFiltradas = catActiva
    ? INTEGRACIONES_VISIBLES.filter((i) => i.categoria === catActiva)
    : INTEGRACIONES_VISIBLES;

  const connected = INTEGRACIONES.filter(
    (i) => i.status === "connected",
  ).length;
  const configured = INTEGRACIONES.filter(
    (i) => i.status === "not_configured" && !i.proximamente,
  ).length;

  return (
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
      <EncabezadoPagina
        seccion="Configuración"
        icono={Plug}
        titulo="Integraciones"
        descripcion="Conecta ObraPro con el ecosistema chileno de servicios — SII, Previred, DT, SENCE y más."
      />

      {/* KPIs */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(150px, 100%), 1fr))",
          gap: 16,
          marginBottom: 24,
        }}
      >
        {[
          {
            label: "Conectadas",
            value:
              connected + (savedConfigs ? Object.keys(savedConfigs).length : 0),
            color: "var(--status-success)",
          },
          { label: "Sin configurar", value: configured, color: "var(--status-warning)" },
          {
            label: "Total disponibles",
            value: INTEGRACIONES.filter(
              (i) => i.status !== "coming_soon" && !i.proximamente,
            ).length,
            color: "var(--primary)",
          },
        ].map((k) => (
          <div
            key={k.label}
            style={{
              background: "var(--bg-surface)",
              borderRadius: 10,
              padding: "14px clamp(10px, 3vw, 18px)",
              minWidth: 0,
              border: "1px solid var(--border-subtle)",
            }}
          >
            <div
              style={{
                fontSize: "var(--tipo-titulo)",
                fontWeight: 700,
                color: k.color,
                fontFamily: "JetBrains Mono,monospace",
              }}
            >
              {k.value}
            </div>
            <div
              style={{
                fontSize: "var(--tipo-caption)",
                color: "var(--text-muted)",
                fontFamily: "Inter,sans-serif",
              }}
            >
              {k.label}
            </div>
          </div>
        ))}
      </div>

      {/* Filtro categorías */}
      <div
        style={{ display: "flex", gap: 8, marginBottom: 24, flexWrap: "wrap" }}
      >
        <button
          onClick={() => setCatActiva(null)}
          style={{
            padding: "8px 16px",
            borderRadius: 6,
            border: "1px solid var(--border-default)",
            background: !catActiva ? "var(--primary)" : "transparent",
            color: !catActiva ? "var(--bg-surface)" : "var(--text-secondary)",
            fontSize: "var(--tipo-caption)",
            cursor: "pointer",
          }}
        >
          Todas
        </button>
        {CATEGORIAS.map((cat) => (
          <button
            key={cat}
            onClick={() => setCatActiva(cat === catActiva ? null : cat)}
            style={{
              padding: "8px 16px",
              borderRadius: 6,
              border: "1px solid var(--border-default)",
              background: catActiva === cat ? "var(--primary)" : "transparent",
              color: catActiva === cat ? "var(--bg-surface)" : "var(--text-secondary)",
              fontSize: "var(--tipo-caption)",
              cursor: "pointer",
            }}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Integraciones por categoría */}
      {(catActiva ? [catActiva] : CATEGORIAS).map((cat) => {
        const items = integFiltradas.filter((i) => i.categoria === cat);
        if (!items.length) return null;
        return (
          <div key={cat} style={{ marginBottom: 32 }}>
            <h2
              style={{
                color: "var(--text-secondary)",
                fontSize: "var(--tipo-caption)",
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                marginBottom: 16,
                fontFamily: "JetBrains Mono,monospace",
              }}
            >
              {cat}
            </h2>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(min(380px, 100%), 1fr))",
                gap: 16,
              }}
            >
              {items.map((integ) => (
                <IntegCard
                  key={integ.id}
                  integ={{
                    ...integ,
                    status: savedConfigs[integ.id] && !integ.proximamente ? "connected" : integ.status,
                  }}
                  onConfigure={setModalOpen}
                />
              ))}
            </div>
          </div>
        );
      })}

      {/* Modal */}
      <AnimatePresence>
        {modalOpen && (
          <ConfigModal
            integ={modalOpen}
            onClose={() => setModalOpen(null)}
            onSave={handleSave}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
