"use client";

import React, { useState } from "react";
import {
  BookOpen,
  Package,
  HardHat,
  Zap,
  Wrench,
  Plus,
  Search,
  ChevronRight,
} from "lucide-react";

type Catalogo = {
  id: string;
  nombre: string;
  descripcion: string;
  items: number;
  icon: React.ElementType;
  color: string;
};

const CATALOGOS: Catalogo[] = [
  {
    id: "materiales",
    nombre: "Materiales y Materias Primas",
    descripcion:
      "Catálogo de insumos, materiales de construcción y materias primas con precios de referencia.",
    items: 0,
    icon: Package,
    color: "#2D6BE4",
  },
  {
    id: "equipos",
    nombre: "Equipos y Maquinaria",
    descripcion:
      "Registro de equipos de obra, maquinaria pesada y herramientas con vida útil y mantención.",
    items: 0,
    icon: HardHat,
    color: "#D97706",
  },
  {
    id: "especialidades",
    nombre: "Especialidades Técnicas",
    descripcion:
      "Partidas de obras por especialidad: eléctrico, sanitario, gas, estructura, terminaciones.",
    items: 0,
    icon: Zap,
    color: "#7C3AED",
  },
  {
    id: "mano_obra",
    nombre: "Mano de Obra y Cuadrillas",
    descripcion:
      "Tarifas de mano de obra por categoría ocupacional según normativa MINTRA.",
    items: 0,
    icon: Wrench,
    color: "#059669",
  },
];

export default function CatalogosPage() {
  const [busqueda, setBusqueda] = useState("");
  const [catalogoActivo, setCatalogoActivo] = useState<string | null>(null);

  return (
    <div
      style={{ padding: "24px", minHeight: "100vh", background: "transparent" }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: "24px",
        }}
      >
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              marginBottom: "4px",
            }}
          >
            <BookOpen size={20} color="var(--primary)" />
            <h1
              style={{
                fontSize: "18px",
                fontWeight: 600,
                color: "var(--text-primary)",
                margin: 0,
              }}
            >
              Catálogos del Sistema
            </h1>
          </div>
          <p
            style={{ fontSize: "12px", color: "var(--text-muted)", margin: 0 }}
          >
            Gestión de catálogos maestros: materiales, equipos, especialidades y
            tarifas
          </p>
        </div>
        <button
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            background: "var(--primary)",
            color: "#fff",
            border: "none",
            borderRadius: "8px",
            padding: "8px 16px",
            fontSize: "13px",
            fontWeight: 500,
            cursor: "pointer",
          }}
        >
          <Plus size={14} /> Nuevo Item
        </button>
      </div>

      {/* Buscador global */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          background: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
          borderRadius: "10px",
          padding: "10px 14px",
          marginBottom: "20px",
        }}
      >
        <Search size={14} color="var(--text-muted)" />
        <input
          type="text"
          placeholder="Buscar en todos los catálogos..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          style={{
            border: "none",
            background: "transparent",
            outline: "none",
            fontSize: "13px",
            color: "var(--text-primary)",
            width: "100%",
          }}
        />
      </div>

      {/* Grid de catálogos */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
          gap: "14px",
          marginBottom: "24px",
        }}
      >
        {CATALOGOS.map((cat) => (
          <div
            key={cat.id}
            onClick={() =>
              setCatalogoActivo(cat.id === catalogoActivo ? null : cat.id)
            }
            style={{
              background: "var(--bg-surface)",
              border: `1px solid ${cat.id === catalogoActivo ? cat.color : "var(--border-subtle)"}`,
              borderRadius: "12px",
              padding: "16px",
              cursor: "pointer",
              transition: "border-color 0.15s",
              position: "relative",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                marginBottom: "12px",
              }}
            >
              <div
                style={{
                  width: "40px",
                  height: "40px",
                  borderRadius: "10px",
                  background: cat.color + "18",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <cat.icon size={20} color={cat.color} />
              </div>
              <ChevronRight
                size={16}
                color="var(--text-muted)"
                style={{
                  transform:
                    cat.id === catalogoActivo ? "rotate(90deg)" : "none",
                  transition: "transform 0.15s",
                }}
              />
            </div>

            <h3
              style={{
                fontSize: "13px",
                fontWeight: 600,
                color: "var(--text-primary)",
                margin: "0 0 4px",
              }}
            >
              {cat.nombre}
            </h3>
            <p
              style={{
                fontSize: "11px",
                color: "var(--text-muted)",
                margin: "0 0 12px",
                lineHeight: 1.5,
              }}
            >
              {cat.descripcion}
            </p>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                {cat.items} registros
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                }}
                style={{
                  fontSize: "11px",
                  color: cat.color,
                  background: cat.color + "12",
                  border: "none",
                  borderRadius: "5px",
                  padding: "3px 8px",
                  cursor: "pointer",
                  fontWeight: 500,
                }}
              >
                + Agregar
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Panel de items del catálogo seleccionado */}
      {catalogoActivo && (
        <div
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "12px",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              padding: "14px 16px",
              borderBottom: "1px solid var(--border-subtle)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <h2
              style={{
                fontSize: "13px",
                fontWeight: 600,
                color: "var(--text-primary)",
                margin: 0,
              }}
            >
              {CATALOGOS.find((c) => c.id === catalogoActivo)?.nombre}
            </h2>
            <button
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                background: "var(--primary)",
                color: "#fff",
                border: "none",
                borderRadius: "6px",
                padding: "6px 12px",
                fontSize: "12px",
                cursor: "pointer",
              }}
            >
              <Plus size={12} /> Nuevo item
            </button>
          </div>
          <div style={{ padding: "48px", textAlign: "center" }}>
            <BookOpen
              size={32}
              color="var(--text-muted)"
              style={{ margin: "0 auto 12px" }}
            />
            <p
              style={{
                color: "var(--text-muted)",
                fontSize: "13px",
                margin: 0,
              }}
            >
              Catálogo vacío
            </p>
            <p
              style={{
                color: "var(--text-muted)",
                fontSize: "11px",
                marginTop: "4px",
              }}
            >
              Agrega el primer item para comenzar a construir tu catálogo
              maestro
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
