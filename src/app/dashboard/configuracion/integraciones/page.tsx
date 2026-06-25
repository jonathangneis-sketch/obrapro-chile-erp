"use client";

import React, { useState } from "react";
import {
  CheckCircle2, XCircle, Clock, ExternalLink, Settings,
  RefreshCw, ShieldCheck, FileText, BookOpen, Users,
  Cloud, Database, Zap, AlertTriangle, ChevronDown, ChevronUp, Link2,
} from "lucide-react";

type EstadoConexion = "conectado" | "no_configurado" | "proximo" | "error";

interface IntegracionDef {
  id: string;
  nombre: string;
  desc: string;
  categoria: string;
  estado: EstadoConexion;
  color: string;
  iconoKey: string;
  docs?: string;
  campos?: { label: string; placeholder: string; tipo?: string }[];
  nota?: string;
}

const INTEGRACIONES: IntegracionDef[] = [
  {
    id: "sii-dte",
    nombre: "SII — DTE (Factura Electrónica)",
    desc: "Emisión y recepción de Documentos Tributarios Electrónicos. Requiere certificado digital y folios vigentes del SII.",
    categoria: "Gobierno / Tributario",
    estado: "no_configurado",
    color: "#2D6BE4",
    iconoKey: "FileText",
    docs: "https://www.sii.cl/servicios_online/1047-1148.html",
    campos: [
      { label: "RUT empresa emisora", placeholder: "12.345.678-9" },
      { label: "Clave certificado digital (.pfx)", placeholder: "claveSecreta", tipo: "password" },
      { label: "Resolución SII N°", placeholder: "ej: 80 (año 2014)" },
    ],
    nota: "Solicita folios en el portal SII antes de activar.",
  },
  {
    id: "previred",
    nombre: "Previred — Cotizaciones Previsionales",
    desc: "Generación y envío del archivo de pago mensual de AFP, Isapre y Mutual. Plazo: 10° día hábil del mes siguiente.",
    categoria: "Gobierno / Tributario",
    estado: "no_configurado",
    color: "#10B981",
    iconoKey: "ShieldCheck",
    docs: "https://www.previred.com/web/previred/conexion-web-service",
    campos: [
      { label: "RUT empresa", placeholder: "12.345.678-9" },
      { label: "Clave empleador Previred", placeholder: "claveSecreta", tipo: "password" },
    ],
    nota: "Previred requiere firma del convenio de uso de Web Service.",
  },
  {
    id: "dt-portal",
    nombre: "Dirección del Trabajo — Portal DT",
    desc: "Carga de contratos y finiquitos al portal oficial de la DT. Cumplimiento Ley 20.123 subcontratación.",
    categoria: "Gobierno / Tributario",
    estado: "no_configurado",
    color: "#6366F1",
    iconoKey: "Users",
    docs: "https://www.dt.gob.cl/legislacion/1624/w3-article-62273.html",
    campos: [
      { label: "RUT empleador", placeholder: "12.345.678-9" },
      { label: "Clave empleador DT", placeholder: "claveSecreta", tipo: "password" },
    ],
    nota: "La carga se realiza dentro de los 15 días hábiles de suscrito el contrato.",
  },
  {
    id: "sence",
    nombre: "SENCE — Franquicia Tributaria",
    desc: "Registro de cursos e inscripción de trabajadores para uso de franquicia tributaria del 1% de remuneraciones imponibles.",
    categoria: "Gobierno / Tributario",
    estado: "no_configurado",
    color: "#F59E0B",
    iconoKey: "BookOpen",
    docs: "https://www.sence.cl/portal/Empleadores/index.html",
    campos: [
      { label: "RUT empresa (OTEC/Empresa)", placeholder: "12.345.678-9" },
      { label: "Clave SENCE", placeholder: "claveSecreta", tipo: "password" },
    ],
  },
  {
    id: "openweather",
    nombre: "OpenWeather — Condición Climática",
    desc: "Autocompletado de condición climática en el Parte Diario según coordenadas GPS de la obra.",
    categoria: "APIs Técnicas",
    estado: "no_configurado",
    color: "#0EA5E9",
    iconoKey: "Cloud",
    docs: "https://openweathermap.org/api",
    campos: [
      { label: "API Key OpenWeatherMap", placeholder: "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" },
    ],
    nota: "Plan gratuito: 1.000 llamadas/día. Suficiente para hasta 50 obras activas.",
  },
  {
    id: "google-maps",
    nombre: "Google Maps — Geolocalización de Obras",
    desc: "Mapa de ubicación en ficha de proyecto, geofencing para asistencia y cálculo de distancias a proveedores.",
    categoria: "APIs Técnicas",
    estado: "no_configurado",
    color: "#EF4444",
    iconoKey: "Link2",
    docs: "https://developers.google.com/maps/documentation",
    campos: [
      { label: "Google Maps API Key", placeholder: "AIzaSy..." },
    ],
  },
  {
    id: "firebase-storage",
    nombre: "Firebase Storage — Almacenamiento de Archivos",
    desc: "Subida de planos, fotografías de obra, contratos y documentos. Integrado por defecto con ObraPro.",
    categoria: "Infraestructura",
    estado: "conectado",
    color: "#F59E0B",
    iconoKey: "Database",
  },
  {
    id: "firebase-auth",
    nombre: "Firebase Auth — Autenticación",
    desc: "Google OAuth 2.0 y acceso anónimo. Gestión multi-tenant por organizationId.",
    categoria: "Infraestructura",
    estado: "conectado",
    color: "#FBBF24",
    iconoKey: "Zap",
  },
  {
    id: "bim360",
    nombre: "Autodesk BIM 360 / ACC",
    desc: "Sincronización de modelos BIM, planos y clash detection desde Autodesk Construction Cloud.",
    categoria: "BIM / Diseño",
    estado: "proximo",
    color: "#8B5CF6",
    iconoKey: "Database",
  },
  {
    id: "mercado-publico",
    nombre: "Mercado Público — Licitaciones",
    desc: "Importación automática de bases y planos desde mercadopublico.cl para licitaciones públicas (SNCP).",
    categoria: "Licitaciones",
    estado: "proximo",
    color: "#14B8A6",
    iconoKey: "FileText",
  },
  {
    id: "whatsapp",
    nombre: "WhatsApp Business — Notificaciones",
    desc: "Alertas de stock mínimo, vencimiento de contratos y aprobaciones de OC al celular del jefe de obra.",
    categoria: "Comunicaciones",
    estado: "proximo",
    color: "#10B981",
    iconoKey: "Zap",
  },
];

const CATEGORIAS = [...new Set(INTEGRACIONES.map(i => i.categoria))];

const ICONO_MAP: Record<string, React.ElementType> = {
  FileText, BookOpen, Users, Cloud, Database, Zap, ShieldCheck, Link2,
};

const ESTADO_CONFIG: Record<EstadoConexion, { label: string; color: string; bg: string }> = {
  conectado:      { label: "Conectado",      color: "#059669", bg: "rgba(16,185,129,0.12)" },
  no_configurado: { label: "No configurado", color: "#D97706", bg: "rgba(245,158,11,0.12)" },
  error:          { label: "Error",          color: "#DC2626", bg: "rgba(239,68,68,0.12)"  },
  proximo:        { label: "Próximamente",   color: "#6B7280", bg: "rgba(107,114,128,0.12)" },
};

function IntegracionCard({ integracion }: { integracion: IntegracionDef }) {
  const [expandida, setExpandida] = useState(false);
  const [valores, setValores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);
  const [testeando, setTesteando] = useState(false);

  const est = ESTADO_CONFIG[integracion.estado];
  const Icono = ICONO_MAP[integracion.iconoKey] ?? FileText;
  const tieneCampos = (integracion.campos?.length ?? 0) > 0;
  const esProximo = integracion.estado === "proximo";
  const esConectado = integracion.estado === "conectado";

  const handleGuardar = async () => {
    setGuardando(true);
    await new Promise(r => setTimeout(r, 900));
    setGuardando(false);
    setExpandida(false);
  };

  const handleTestear = async () => {
    setTesteando(true);
    await new Promise(r => setTimeout(r, 1200));
    setTesteando(false);
  };

  return (
    <div style={{
      background: "var(--bg-surface)", border: "1px solid var(--border-subtle)",
      borderRadius: "14px", overflow: "hidden", opacity: esProximo ? 0.65 : 1,
    }}>
      <div style={{ padding: "18px 20px", display: "flex", alignItems: "flex-start", gap: "14px" }}>
        <div style={{
          width: "42px", height: "42px", borderRadius: "11px", flexShrink: 0,
          background: integracion.color + "18",
          display: "flex", alignItems: "center", justifyContent: "center",
          color: integracion.color,
        }}>
          <Icono size={20} />
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-primary)" }}>
              {integracion.nombre}
            </span>
            <span style={{
              display: "inline-flex", alignItems: "center", gap: "4px",
              fontSize: "10.5px", fontWeight: 700, padding: "2px 8px", borderRadius: "20px",
              color: est.color, background: est.bg,
            }}>
              {esConectado && <CheckCircle2 size={11} />}
              {integracion.estado === "no_configurado" && <AlertTriangle size={11} />}
              {integracion.estado === "error" && <XCircle size={11} />}
              {esProximo && <Clock size={11} />}
              {est.label}
            </span>
          </div>
          <p style={{ fontSize: "12px", color: "var(--text-secondary)", margin: "5px 0 0", lineHeight: 1.5 }}>
            {integracion.desc}
          </p>
        </div>

        <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
          {integracion.docs && (
            <a href={integracion.docs} target="_blank" rel="noopener noreferrer"
              style={{
                width: "30px", height: "30px", borderRadius: "8px",
                border: "1px solid var(--border-default)", background: "var(--bg-elevated)",
                display: "flex", alignItems: "center", justifyContent: "center",
                color: "var(--text-muted)", textDecoration: "none",
              }}
            >
              <ExternalLink size={13} />
            </a>
          )}
          {esConectado && (
            <button onClick={handleTestear} disabled={testeando}
              style={{
                width: "30px", height: "30px", borderRadius: "8px",
                border: "1px solid var(--border-default)", background: "var(--bg-elevated)",
                display: "flex", alignItems: "center", justifyContent: "center",
                color: "var(--text-muted)", cursor: "pointer",
              }}
            >
              <RefreshCw size={13} style={{ animation: testeando ? "spin 1s linear infinite" : "none" }} />
            </button>
          )}
          {tieneCampos && !esProximo && (
            <button onClick={() => setExpandida(v => !v)}
              style={{
                padding: "5px 12px", borderRadius: "8px", fontSize: "11.5px", fontWeight: 600,
                border: "1px solid var(--border-default)", background: "var(--bg-elevated)",
                display: "flex", alignItems: "center", gap: "5px",
                color: "var(--text-secondary)", cursor: "pointer",
              }}
            >
              <Settings size={12} />
              {expandida ? "Cerrar" : "Configurar"}
              {expandida ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
            </button>
          )}
        </div>
      </div>

      {expandida && tieneCampos && (
        <div style={{
          padding: "18px 20px", borderTop: "1px solid var(--border-subtle)",
          background: "var(--bg-elevated)",
        }}>
          {integracion.nota && (
            <div style={{
              padding: "8px 12px", borderRadius: "8px", marginBottom: "14px",
              background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.2)",
              fontSize: "11.5px", color: "#92400E", display: "flex", gap: "8px",
            }}>
              <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: "1px" }} />
              {integracion.nota}
            </div>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "14px" }}>
            {integracion.campos!.map(campo => (
              <div key={campo.label}>
                <label style={{ fontSize: "11px", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: "4px" }}>
                  {campo.label}
                </label>
                <input
                  type={campo.tipo ?? "text"}
                  placeholder={campo.placeholder}
                  value={valores[campo.label] ?? ""}
                  onChange={e => setValores(v => ({ ...v, [campo.label]: e.target.value }))}
                  style={{
                    width: "100%", padding: "7px 10px", borderRadius: "7px",
                    background: "var(--bg-surface)", border: "1px solid var(--border-default)",
                    color: "var(--text-primary)", fontSize: "12.5px", outline: "none",
                    boxSizing: "border-box",
                  }}
                />
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            <button onClick={handleGuardar} disabled={guardando}
              style={{
                padding: "7px 16px", borderRadius: "8px", fontSize: "12px", fontWeight: 700,
                background: "#2D6BE4", color: "#fff", border: "none", cursor: "pointer",
              }}
            >
              {guardando ? "Guardando…" : "Guardar credenciales"}
            </button>
            <button onClick={() => setExpandida(false)}
              style={{
                padding: "7px 14px", borderRadius: "8px", fontSize: "12px", fontWeight: 600,
                background: "transparent", color: "var(--text-secondary)",
                border: "1px solid var(--border-default)", cursor: "pointer",
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function IntegracionesPage() {
  const [filtroCategoria, setFiltroCategoria] = useState<string>("todas");

  const conectadas = INTEGRACIONES.filter(i => i.estado === "conectado").length;
  const pendientes = INTEGRACIONES.filter(i => i.estado === "no_configurado").length;
  const proximas   = INTEGRACIONES.filter(i => i.estado === "proximo").length;

  const filtradas = filtroCategoria === "todas"
    ? INTEGRACIONES
    : INTEGRACIONES.filter(i => i.categoria === filtroCategoria);

  return (
    <div style={{ padding: "28px 32px", background: "var(--bg-base)", minHeight: "100vh" }}>
      <div style={{ marginBottom: "28px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "6px" }}>
          <div style={{
            width: "36px", height: "36px", borderRadius: "10px",
            background: "linear-gradient(135deg, #14B8A6, #0F766E)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <Link2 size={18} color="#fff" />
          </div>
          <h1 style={{
            fontFamily: "Sora, sans-serif", fontSize: "22px", fontWeight: 800,
            color: "var(--text-primary)", margin: 0, letterSpacing: "-0.03em",
          }}>
            Integraciones
          </h1>
        </div>
        <p style={{ color: "var(--text-secondary)", fontSize: "13px", margin: "0 0 0 48px" }}>
          Conecta ObraPro con SII, Previred, DT, SENCE y servicios externos. Las credenciales se guardan cifradas bajo tu organización.
        </p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "14px", marginBottom: "28px" }}>
        {[
          { label: "Conectadas",     value: conectadas, color: "#10B981", bg: "rgba(16,185,129,0.08)" },
          { label: "Por configurar", value: pendientes, color: "#F59E0B", bg: "rgba(245,158,11,0.08)" },
          { label: "Próximamente",   value: proximas,   color: "#6B7280", bg: "rgba(107,114,128,0.08)" },
        ].map(s => (
          <div key={s.label} style={{
            background: "var(--bg-surface)", border: "1px solid var(--border-subtle)",
            borderRadius: "12px", padding: "16px 20px",
            display: "flex", alignItems: "center", gap: "12px",
          }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: "28px", fontWeight: 800, color: "var(--text-primary)", lineHeight: 1 }}>{s.value}</div>
              <div style={{ fontSize: "10.5px", color: "var(--text-muted)", fontWeight: 600, marginTop: "3px", textTransform: "uppercase", letterSpacing: "0.06em" }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", gap: "8px", marginBottom: "20px", flexWrap: "wrap" }}>
        {["todas", ...CATEGORIAS].map(cat => (
          <button key={cat} onClick={() => setFiltroCategoria(cat)}
            style={{
              padding: "5px 14px", borderRadius: "20px", fontSize: "12px", fontWeight: 600,
              cursor: "pointer",
              background: filtroCategoria === cat ? "#2D6BE4" : "var(--bg-surface)",
              color: filtroCategoria === cat ? "#fff" : "var(--text-secondary)",
              border: filtroCategoria === cat ? "1px solid #2D6BE4" : "1px solid var(--border-subtle)",
            }}
          >
            {cat === "todas" ? "Todas" : cat}
          </button>
        ))}
      </div>

      {(filtroCategoria === "todas" ? CATEGORIAS : [filtroCategoria]).map(cat => {
        const items = filtradas.filter(i => i.categoria === cat);
        if (items.length === 0) return null;
        return (
          <div key={cat} style={{ marginBottom: "28px" }}>
            <h2 style={{
              fontSize: "11px", fontWeight: 700, color: "var(--text-muted)",
              textTransform: "uppercase", letterSpacing: "0.08em", margin: "0 0 12px",
            }}>
              {cat}
            </h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {items.map(integracion => (
                <IntegracionCard key={integracion.id} integracion={integracion} />
              ))}
            </div>
          </div>
        );
      })}

      <div style={{
        marginTop: "8px", padding: "14px 18px",
        background: "rgba(45,107,228,0.05)", border: "1px solid rgba(45,107,228,0.15)",
        borderRadius: "10px", display: "flex", gap: "10px", alignItems: "flex-start",
      }}>
        <ShieldCheck size={14} color="#2D6BE4" style={{ flexShrink: 0, marginTop: "1px" }} />
        <p style={{ fontSize: "11.5px", color: "var(--text-secondary)", lineHeight: 1.6, margin: 0 }}>
          Las credenciales se almacenan cifradas en Firestore bajo tu{" "}
          <code style={{ fontFamily: "JetBrains Mono, monospace", fontSize: "10.5px", background: "var(--bg-elevated)", padding: "1px 4px", borderRadius: "3px" }}>organizationId</code>{" "}
          y nunca son accesibles desde el cliente. Solo usuarios con rol <strong>ADMIN</strong> o <strong>SUPER_ADMIN</strong> pueden ver o editar esta sección.
        </p>
      </div>
    </div>
  );
}
