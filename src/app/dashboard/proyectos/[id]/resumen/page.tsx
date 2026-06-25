"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { doc, getDoc, collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  Calendar, DollarSign, TrendingUp, Users, FileText, AlertTriangle,
  MapPin, Phone, Mail, Building2, Clock, CheckCircle, Edit, ExternalLink,
} from "lucide-react";

interface Proyecto {
  id: string;
  nombre: string;
  descripcion?: string;
  estado: string;
  tipo?: string;
  comuna?: string;
  region?: string;
  presupuesto: number;
  avance: number;
  fechaInicio?: string;
  fechaTermino?: string;
  encargado?: string;
  contacto?: { email?: string; telefono?: string };
  rol?: string;
  ito?: string;
  mandante?: string;
  organizationId: string;
}

interface ResumenStats {
  rdiAbiertas: number;
  ncrAbiertas: number;
  trabajadores: number;
}

const ESTADO_BADGE: Record<string, { bg: string; color: string }> = {
  "Activo":      { bg: "rgba(16,185,129,0.1)", color: "#059669" },
  "En pausa":    { bg: "rgba(245,158,11,0.1)", color: "#D97706" },
  "Completado":  { bg: "rgba(45,107,228,0.1)", color: "#2563EB" },
  "Cancelado":   { bg: "rgba(239,68,68,0.1)", color: "#DC2626" },
};

function formatCLP(v: number) {
  return v >= 1_000_000
    ? `$${(v / 1_000_000).toFixed(2)}M`
    : `$${v.toLocaleString("es-CL")}`;
}

export default function ProyectoResumenPage() {
  const { id } = useParams<{ id: string }>();
  const { user, sesion } = useAuth();
  const [proyecto, setProyecto] = useState<Proyecto | null>(null);
  const [stats, setStats] = useState<ResumenStats>({ rdiAbiertas: 0, ncrAbiertas: 0, trabajadores: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id || !sesion?.organizationId) { setLoading(false); return; }
    const load = async () => {
      try {
        // Proyecto
        const snap = await getDoc(doc(db, "proyectos", id));
        if (snap.exists()) setProyecto({ id: snap.id, ...snap.data() } as Proyecto);

        // RDI abiertas
        const qRdi = query(collection(db, "rdis"),
          where("proyectoId", "==", id),
          where("organizationId", "==", sesion.organizationId),
          where("estado", "==", "Abierta")
        );
        const snapRdi = await getDocs(qRdi);

        // NCR abiertas
        const qNcr = query(collection(db, "no_conformidades"),
          where("proyectoId", "==", id),
          where("organizationId", "==", sesion.organizationId),
          where("estado", "==", "Abierta")
        );
        const snapNcr = await getDocs(qNcr);

        // Trabajadores activos en proyecto
        const qTrab = query(collection(db, "trabajadores"),
          where("organizationId", "==", sesion.organizationId),
          where("estado", "==", "Activo")
        );
        const snapTrab = await getDocs(qTrab);

        setStats({
          rdiAbiertas: snapRdi.size,
          ncrAbiertas: snapNcr.size,
          trabajadores: snapTrab.size,
        });
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [id, sesion, user]);

  if (loading) {
    return (
      <div style={{ padding: "32px", background: "var(--bg-base)", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <span style={{ color: "var(--text-muted)", fontSize: "13px" }}>Cargando proyecto...</span>
      </div>
    );
  }

  if (!proyecto) {
    return (
      <div style={{ padding: "32px", background: "var(--bg-base)", minHeight: "100vh" }}>
        <div style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", borderRadius: "12px", padding: "24px", maxWidth: "420px" }}>
          <h3 style={{ color: "#DC2626", fontWeight: 700, margin: "0 0 8px" }}>Proyecto no encontrado</h3>
          <p style={{ color: "var(--text-secondary)", fontSize: "13px", margin: "0 0 16px" }}>El proyecto con ID <code>{id}</code> no existe o no tienes acceso.</p>
          <Link href="/dashboard/proyectos" style={{ color: "var(--primary)", fontSize: "13px", fontWeight: 600, textDecoration: "none" }}>← Volver a proyectos</Link>
        </div>
      </div>
    );
  }

  const badge = ESTADO_BADGE[proyecto.estado] ?? { bg: "rgba(100,116,139,0.1)", color: "#64748B" };
  const diasRestantes = proyecto.fechaTermino
    ? Math.ceil((new Date(proyecto.fechaTermino).getTime() - Date.now()) / 86_400_000)
    : null;

  return (
    <div style={{ padding: "24px 32px", background: "var(--bg-base)", minHeight: "100vh" }}>
      {/* Header proyecto */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "28px" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
            <span style={{ fontSize: "10px", fontWeight: 800, padding: "3px 9px", borderRadius: "4px", ...badge }}>{proyecto.estado}</span>
            {proyecto.tipo && <span style={{ fontSize: "10px", fontWeight: 600, color: "var(--text-muted)", background: "rgba(100,116,139,0.1)", padding: "3px 8px", borderRadius: "4px" }}>{proyecto.tipo}</span>}
          </div>
          <h1 style={{ fontFamily: "Sora, sans-serif", fontSize: "24px", fontWeight: 900, color: "var(--text-primary)", margin: "0 0 4px", letterSpacing: "-0.03em" }}>
            {proyecto.nombre}
          </h1>
          {(proyecto.comuna || proyecto.region) && (
            <div style={{ display: "flex", alignItems: "center", gap: "5px", color: "var(--text-secondary)", fontSize: "12.5px" }}>
              <MapPin size={12} />
              {[proyecto.comuna, proyecto.region].filter(Boolean).join(", ")}
            </div>
          )}
        </div>
        <Link href={`/dashboard/proyectos/${id}`}
          style={{ display: "flex", alignItems: "center", gap: "6px", background: "transparent", color: "var(--text-secondary)", border: "1px solid var(--border-default)", borderRadius: "8px", padding: "8px 14px", fontSize: "12.5px", fontWeight: 600, textDecoration: "none" }}>
          <Edit size={13} /> Editar Proyecto
        </Link>
      </div>

      {/* KPIs principales */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "14px", marginBottom: "28px" }}>
        {[
          { label: "Presupuesto", value: formatCLP(proyecto.presupuesto || 0), icon: DollarSign, color: "#2D6BE4" },
          { label: "Avance", value: `${proyecto.avance || 0}%`, icon: TrendingUp, color: "#10B981" },
          { label: "Trabajadores", value: stats.trabajadores, icon: Users, color: "#8B5CF6" },
          { label: diasRestantes !== null ? (diasRestantes >= 0 ? "Días restantes" : "Días vencido") : "Plazo", value: diasRestantes !== null ? Math.abs(diasRestantes) : "—", icon: Calendar, color: diasRestantes !== null && diasRestantes < 0 ? "#DC2626" : "#F59E0B" },
        ].map(k => (
          <div key={k.label} style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: "12px", padding: "18px 20px", display: "flex", alignItems: "center", gap: "14px" }}>
            <div style={{ width: "40px", height: "40px", borderRadius: "10px", background: `${k.color}15`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <k.icon size={18} color={k.color} />
            </div>
            <div>
              <div style={{ fontSize: "22px", fontWeight: 900, color: "var(--text-primary)", lineHeight: 1, fontFamily: "JetBrains Mono, monospace" }}>{k.value}</div>
              <div style={{ fontSize: "10px", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.07em", marginTop: "3px" }}>{k.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Barra de avance */}
      <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: "12px", padding: "20px 24px", marginBottom: "24px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
          <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--text-primary)" }}>Avance de Obra</span>
          <span style={{ fontSize: "20px", fontWeight: 900, color: "#10B981", fontFamily: "monospace" }}>{proyecto.avance || 0}%</span>
        </div>
        <div style={{ height: "10px", background: "var(--bg-base)", borderRadius: "10px", overflow: "hidden" }}>
          <div style={{
            height: "100%", borderRadius: "10px",
            background: "linear-gradient(90deg, #10B981, #059669)",
            width: `${Math.min(100, proyecto.avance || 0)}%`,
            transition: "width 0.6s ease",
          }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: "6px", fontSize: "10.5px", color: "var(--text-muted)" }}>
          <span>0%</span>
          <span>Inicio: {proyecto.fechaInicio ? new Date(proyecto.fechaInicio).toLocaleDateString("es-CL") : "—"}</span>
          <span>Término: {proyecto.fechaTermino ? new Date(proyecto.fechaTermino).toLocaleDateString("es-CL") : "—"}</span>
          <span>100%</span>
        </div>
      </div>

      {/* Alertas + Accesos rápidos */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px", marginBottom: "24px" }}>
        {/* Alertas */}
        <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: "12px", padding: "20px 24px" }}>
          <h3 style={{ fontFamily: "Sora, sans-serif", fontSize: "14px", fontWeight: 700, color: "var(--text-primary)", margin: "0 0 16px", display: "flex", alignItems: "center", gap: "8px" }}>
            <AlertTriangle size={15} color="#D97706" /> Alertas Activas
          </h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", background: stats.rdiAbiertas > 0 ? "rgba(245,158,11,0.06)" : "var(--bg-base)", borderRadius: "8px", border: `1px solid ${stats.rdiAbiertas > 0 ? "rgba(245,158,11,0.2)" : "var(--border-subtle)"}` }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <FileText size={14} color={stats.rdiAbiertas > 0 ? "#D97706" : "var(--text-muted)"} />
                <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)" }}>RDI Abiertas</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ fontSize: "18px", fontWeight: 900, color: stats.rdiAbiertas > 0 ? "#D97706" : "#10B981", fontFamily: "monospace" }}>{stats.rdiAbiertas}</span>
                <Link href="/dashboard/control-obra/rdi" style={{ color: "var(--primary)", fontSize: "11px", textDecoration: "none", fontWeight: 600 }}>Ver <ExternalLink size={10} style={{ display: "inline" }} /></Link>
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", background: stats.ncrAbiertas > 0 ? "rgba(239,68,68,0.06)" : "var(--bg-base)", borderRadius: "8px", border: `1px solid ${stats.ncrAbiertas > 0 ? "rgba(239,68,68,0.2)" : "var(--border-subtle)"}` }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <AlertTriangle size={14} color={stats.ncrAbiertas > 0 ? "#DC2626" : "var(--text-muted)"} />
                <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)" }}>NCR Abiertas</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ fontSize: "18px", fontWeight: 900, color: stats.ncrAbiertas > 0 ? "#DC2626" : "#10B981", fontFamily: "monospace" }}>{stats.ncrAbiertas}</span>
                <Link href="/dashboard/control-obra/ncr" style={{ color: "var(--primary)", fontSize: "11px", textDecoration: "none", fontWeight: 600 }}>Ver <ExternalLink size={10} style={{ display: "inline" }} /></Link>
              </div>
            </div>
            {diasRestantes !== null && diasRestantes < 30 && (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", background: "rgba(239,68,68,0.06)", borderRadius: "8px", border: "1px solid rgba(239,68,68,0.2)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <Clock size={14} color="#DC2626" />
                  <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)" }}>Plazo crítico</span>
                </div>
                <span style={{ fontSize: "13px", fontWeight: 800, color: "#DC2626" }}>
                  {diasRestantes < 0 ? `Vencido ${Math.abs(diasRestantes)}d` : `${diasRestantes}d restantes`}
                </span>
              </div>
            )}
            {stats.rdiAbiertas === 0 && stats.ncrAbiertas === 0 && (diasRestantes === null || diasRestantes >= 30) && (
              <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "14px", color: "#059669", fontSize: "13px", fontWeight: 600 }}>
                <CheckCircle size={16} color="#059669" /> Sin alertas activas — Proyecto en control
              </div>
            )}
          </div>
        </div>

        {/* Info del proyecto */}
        <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: "12px", padding: "20px 24px" }}>
          <h3 style={{ fontFamily: "Sora, sans-serif", fontSize: "14px", fontWeight: 700, color: "var(--text-primary)", margin: "0 0 16px", display: "flex", alignItems: "center", gap: "8px" }}>
            <Building2 size={15} color="var(--primary)" /> Información del Proyecto
          </h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {[
              { label: "Encargado", value: proyecto.encargado || "—", icon: Users },
              { label: "Mandante", value: proyecto.mandante || "—", icon: Building2 },
              { label: "ITO", value: proyecto.ito || "—", icon: CheckCircle },
              ...(proyecto.contacto?.email ? [{ label: "Contacto Email", value: proyecto.contacto.email, icon: Mail }] : []),
              ...(proyecto.contacto?.telefono ? [{ label: "Teléfono", value: proyecto.contacto.telefono, icon: Phone }] : []),
            ].map(item => (
              <div key={item.label} style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <item.icon size={13} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", width: "100px", flexShrink: 0 }}>{item.label}</span>
                <span style={{ fontSize: "13px", color: "var(--text-primary)", fontWeight: 500 }}>{item.value}</span>
              </div>
            ))}
            {proyecto.descripcion && (
              <div style={{ marginTop: "8px", paddingTop: "12px", borderTop: "1px solid var(--border-subtle)" }}>
                <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", marginBottom: "5px" }}>DESCRIPCIÓN</div>
                <p style={{ fontSize: "12.5px", color: "var(--text-secondary)", margin: 0, lineHeight: 1.5 }}>{proyecto.descripcion}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Accesos rápidos del proyecto */}
      <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: "12px", padding: "20px 24px" }}>
        <h3 style={{ fontFamily: "Sora, sans-serif", fontSize: "14px", fontWeight: 700, color: "var(--text-primary)", margin: "0 0 16px" }}>
          Accesos Rápidos
        </h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: "10px" }}>
          {[
            { label: "Parte Diario",   href: `/dashboard/proyectos/${id}/herramientas/parte-diario`,     color: "#2D6BE4" },
            { label: "Presupuesto",    href: `/dashboard/proyectos/${id}/herramientas/presupuesto`,       color: "#10B981" },
            { label: "Programación",   href: `/dashboard/proyectos/${id}/herramientas/programacion`,      color: "#F59E0B" },
            { label: "APU",            href: `/dashboard/proyectos/${id}/herramientas/apu`,               color: "#8B5CF6" },
            { label: "Expediente DOM", href: `/dashboard/proyectos/${id}/herramientas/expediente-dom`,    color: "#475569" },
            { label: "Subcontratos",   href: `/dashboard/proyectos/${id}/herramientas/subcontratos`,      color: "#EC4899" },
          ].map(item => (
            <Link key={item.href} href={item.href} style={{ textDecoration: "none" }}>
              <div style={{
                padding: "12px 14px", borderRadius: "9px",
                background: `${item.color}08`, border: `1px solid ${item.color}25`,
                fontSize: "12.5px", fontWeight: 700, color: item.color,
                textAlign: "center", transition: "background 0.12s",
              }}
                onMouseEnter={e => (e.currentTarget.style.background = `${item.color}14`)}
                onMouseLeave={e => (e.currentTarget.style.background = `${item.color}08`)}
              >
                {item.label}
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
