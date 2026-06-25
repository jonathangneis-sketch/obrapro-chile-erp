"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { collection, query, where, getDocs, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Plus, Search, MapPin, Calendar, DollarSign, Building, Settings, ChevronRight, Activity, Clock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface Proyecto {
  id: string;
  nombre: string;
  tipo: string;
  cliente: string;
  direccion: string;
  comuna: string;
  region: string;
  presupuestoTotal: number;
  fechaInicio: string;
  fechaTermino: string;
  estado: string;
  avance: number;
  organizationId: string;
}

export default function MisProyectosPage() {
  const { user, sesion } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<Proyecto[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<string>("todos");

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith('demo-');
    if (isGuest || !sesion?.organizationId) { setLoading(false); return; }
    
    const fetchData = async () => {
      try {
        const q = query(
          collection(db, "proyectos"),
          where("organizationId", "==", sesion.organizationId)
        );
        const snap = await getDocs(q);
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() } as Proyecto));
        docs.sort((a, b) => new Date(b.fechaInicio).getTime() - new Date(a.fechaInicio).getTime());
        setItems(docs);
      } catch (error) {
        console.error("Error fetching proyectos", error);
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion]);

  const filteredItems = items.filter(it => {
    const matchSearch = it.nombre.toLowerCase().includes(search.toLowerCase()) || it.cliente.toLowerCase().includes(search.toLowerCase());
    const matchEstado = filtroEstado === "todos" || it.estado === filtroEstado;
    return matchSearch && matchEstado;
  });

  // KPIs
  const totalActivos = items.filter(i => i.estado === "activo").length;
  const presupuestoTotal = items.reduce((acc, curr) => acc + (curr.presupuestoTotal || 0), 0);
  const avancePromedio = items.length > 0 ? (items.reduce((acc, curr) => acc + (curr.avance || 0), 0) / items.length) : 0;

  const formatCLP = (val: number) => val.toLocaleString("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });

  if (loading) {
    return (
      <div style={{ padding: "24px", background: "var(--bg-base)", minHeight: "100vh", display: "flex", justifyContent: "center", alignItems: "center" }}>
        <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>Cargando proyectos...</p>
      </div>
    );
  }

  const getStatusBadge = (estado: string) => {
    switch (estado) {
      case "borrador": return <span style={{ padding: "4px 8px", background: "var(--bg-elevated)", color: "var(--text-secondary)", borderRadius: "4px", fontSize: "11px", fontWeight: 700, textTransform: "uppercase" }}>Borrador</span>;
      case "activo": return <span style={{ padding: "4px 8px", background: "rgba(46, 204, 113, 0.1)", color: "#2ecc71", borderRadius: "4px", fontSize: "11px", fontWeight: 700, textTransform: "uppercase" }}>Activo</span>;
      case "pausado": return <span style={{ padding: "4px 8px", background: "rgba(243, 156, 18, 0.1)", color: "#f39c12", borderRadius: "4px", fontSize: "11px", fontWeight: 700, textTransform: "uppercase" }}>Pausado</span>;
      case "completado": return <span style={{ padding: "4px 8px", background: "rgba(52, 152, 219, 0.1)", color: "#3498db", borderRadius: "4px", fontSize: "11px", fontWeight: 700, textTransform: "uppercase" }}>Completado</span>;
      default: return null;
    }
  };

  return (
    <div style={{ padding: "24px", background: "var(--bg-base)", minHeight: "100vh" }}>
      
      {/* HEADER & ACTIONS */}
      <div style={{ marginBottom: "24px", display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div>
          <h1 style={{ fontFamily: "Sora, sans-serif", fontSize: "28px", fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>
            Portafolio de Proyectos
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "14px", marginTop: "4px" }}>
            Visión global de todas las obras en curso.
          </p>
        </div>
        <Link 
          href="/dashboard/proyectos/nuevo"
          style={{ 
            display: "flex", alignItems: "center", gap: "8px", background: "var(--primary)", 
            color: "#ffffff", textDecoration: "none", borderRadius: "6px", padding: "10px 20px",
            fontSize: "13px", fontWeight: 600, cursor: "pointer", height: "40px"
          }}
        >
          <Plus size={16} />
          Nuevo Proyecto
        </Link>
      </div>

      {/* KPIs SUPERIORES */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: "20px", marginBottom: "32px" }}>
        <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", alignItems: "center", gap: "16px" }}>
          <div style={{ width: "48px", height: "48px", borderRadius: "10px", background: "rgba(45, 107, 228, 0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Building size={24} color="var(--primary)" />
          </div>
          <div>
            <p style={{ margin: 0, fontSize: "12px", color: "var(--text-secondary)", fontWeight: 600, textTransform: "uppercase" }}>Proyectos Activos</p>
            <p style={{ margin: 0, fontSize: "24px", fontWeight: 700, color: "var(--text-primary)" }}>{totalActivos}</p>
          </div>
        </div>
        <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", alignItems: "center", gap: "16px" }}>
          <div style={{ width: "48px", height: "48px", borderRadius: "10px", background: "rgba(46, 204, 113, 0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <DollarSign size={24} color="#2ecc71" />
          </div>
          <div>
            <p style={{ margin: 0, fontSize: "12px", color: "var(--text-secondary)", fontWeight: 600, textTransform: "uppercase" }}>Presupuesto Total</p>
            <p style={{ margin: 0, fontSize: "24px", fontWeight: 700, color: "var(--text-primary)" }}>{formatCLP(presupuestoTotal)}</p>
          </div>
        </div>
        <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", alignItems: "center", gap: "16px" }}>
          <div style={{ width: "48px", height: "48px", borderRadius: "10px", background: "rgba(255, 107, 43, 0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Activity size={24} color="var(--accent)" />
          </div>
          <div>
            <p style={{ margin: 0, fontSize: "12px", color: "var(--text-secondary)", fontWeight: 600, textTransform: "uppercase" }}>Avance Promedio</p>
            <p style={{ margin: 0, fontSize: "24px", fontWeight: 700, color: "var(--text-primary)" }}>{avancePromedio.toFixed(1)}%</p>
          </div>
        </div>
      </div>

      {/* FILTROS */}
      <div style={{ display: "flex", gap: "16px", marginBottom: "24px" }}>
        <div style={{ position: "relative", width: "300px" }}>
          <Search size={14} color="var(--text-muted)" style={{ position: "absolute", left: "12px", top: "11px" }} />
          <input 
            type="text" 
            placeholder="Buscar obra o cliente..." 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: "100%", padding: "10px 12px 10px 36px", background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "8px", color: "var(--text-primary)", fontSize: "13px", outline: "none" }}
          />
        </div>
        <select 
          value={filtroEstado} 
          onChange={(e) => setFiltroEstado(e.target.value)}
          style={{ padding: "10px 16px", background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "8px", color: "var(--text-primary)", fontSize: "13px", outline: "none", width: "200px" }}
        >
          <option value="todos">Todos los Estados</option>
          <option value="activo">Activo</option>
          <option value="borrador">Borrador</option>
          <option value="pausado">Pausado</option>
          <option value="completado">Completado</option>
        </select>
      </div>

      {/* GRID CARDS */}
      {filteredItems.length === 0 ? (
        <div style={{ padding: "80px 24px", textAlign: "center", background: "var(--bg-surface)", border: `1px dashed var(--border-default)`, borderRadius: "12px" }}>
          <Building size={48} color="var(--text-muted)" style={{ margin: "0 auto 16px" }} />
          <p style={{ color: "var(--text-primary)", fontSize: "16px", fontWeight: 600, margin: "0 0 8px 0" }}>No hay proyectos</p>
          <p style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}>
            {items.length === 0 ? "Comienza creando tu primera obra desde el botón superior." : "Intenta cambiar tus filtros de búsqueda."}
          </p>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(350px, 1fr))", gap: "24px" }}>
          {filteredItems.map(item => (
            <div key={item.id} style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: "12px", overflow: "hidden", display: "flex", flexDirection: "column", transition: "transform 0.2s, box-shadow 0.2s", cursor: "pointer" }}
                 onClick={() => router.push(`/dashboard/proyectos/${item.id}`)}
                 onMouseEnter={(e) => e.currentTarget.style.boxShadow = "0 8px 24px rgba(0,0,0,0.06)"}
                 onMouseLeave={(e) => e.currentTarget.style.boxShadow = "none"}>
              
              <div style={{ padding: "20px", borderBottom: "1px solid var(--border-subtle)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "12px" }}>
                  {getStatusBadge(item.estado)}
                  <span style={{ fontSize: "11px", fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase" }}>{item.tipo}</span>
                </div>
                <h3 style={{ fontSize: "18px", fontWeight: 700, color: "var(--text-primary)", margin: "0 0 8px 0", lineHeight: 1.2 }}>{item.nombre}</h3>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--text-secondary)", fontSize: "13px" }}>
                  <Building size={14} color="var(--primary)" /> {item.cliente}
                </div>
              </div>

              <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px", flexGrow: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--text-secondary)", fontSize: "12px" }}>
                  <MapPin size={14} color="var(--text-muted)" /> {item.comuna}, {item.region}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--text-secondary)", fontSize: "12px" }}>
                  <Clock size={14} color="var(--text-muted)" /> 
                  Inicio: {item.fechaInicio ? new Date(item.fechaInicio).toLocaleDateString('es-CL') : "-"}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--text-primary)", fontSize: "14px", fontWeight: 600, marginTop: "4px" }}>
                  <DollarSign size={16} color="#2ecc71" /> {formatCLP(item.presupuestoTotal)}
                </div>
                
                {/* Progress Bar */}
                <div style={{ marginTop: "auto", paddingTop: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", marginBottom: "6px", fontWeight: 600 }}>
                    <span style={{ color: "var(--text-secondary)" }}>Avance Físico</span>
                    <span style={{ color: "var(--text-primary)" }}>{item.avance || 0}%</span>
                  </div>
                  <div style={{ height: "6px", background: "var(--bg-elevated)", borderRadius: "3px", overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${item.avance || 0}%`, background: "var(--primary)", borderRadius: "3px" }}></div>
                  </div>
                </div>
              </div>

              <div style={{ padding: "16px 20px", background: "var(--bg-elevated)", borderTop: "1px solid var(--border-subtle)", display: "flex", justifyContent: "flex-end" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "var(--primary)", fontSize: "13px", fontWeight: 600 }}>
                  Ir al Centro de Control <ChevronRight size={14} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
