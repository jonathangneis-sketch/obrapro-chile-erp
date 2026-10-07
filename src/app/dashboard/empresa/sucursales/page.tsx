"use client";
import { toast } from "sonner";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import { Plus, MapPin, Store, Trash2, Building, Phone, User } from "lucide-react";
interface Sucursal {
  id: string;
  nombre: string;
  direccion: string;
  comuna: string;
  region: string;
  telefono: string;
  encargado: string;
}

export default function SucursalesPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<Sucursal[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<Omit<Sucursal, "id">>({
    nombre: "",
    direccion: "",
    comuna: "",
    region: "",
    telefono: "",
    encargado: "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");

     
    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        const data = await organizacionRepository.listSucursales(
          sesion.organizationId,
        );
        setItems(data as Sucursal[]);
      } catch (error) {
        console.error("Error fetching sucursales:", error);
        toast.error("Ocurrió un error en la operación.");
        setItems([]);
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;

    if (!formData.nombre.trim()) {
      toast.error("Ingresa el nombre de la sucursal.");
      return;
    }

    setSaving(true);
    try {
      const newDoc = await organizacionRepository.saveSucursal(
        sesion.organizationId,
        formData,
      );
      setItems([newDoc as Sucursal, ...items]);
      setShowForm(false);
      toast.success("Sucursal agregada.");
      setFormData({
        nombre: "",
        direccion: "",
        comuna: "",
        region: "",
        telefono: "",
        encargado: "",
      });
    } catch (error) {
      console.error("Error añadiendo sucursal:", error);
      toast.error("Ocurrió un error en la operación.");
    } finally {
      setSaving(false);
    }
  };

  const inputStyle = {
    width: "100%",
    padding: "8px 12px",
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    borderRadius: "6px",
    color: "var(--text-primary)",
    fontSize: "13px",
    outline: "none",
  };

  const labelStyle = {
    display: "block",
    marginBottom: "6px",
    fontSize: "11px",
    fontWeight: 600,
    color: "var(--text-secondary)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
  };

  if (loading) {
    return (
      <div
        style={{
          padding: "24px",
          background: "transparent",
          minHeight: "50dvh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
          Cargando sucursales...
        </p>
      </div>
    );
  }

  return (
    <div className="p-4 @xl:p-6" style={{ background: "transparent" }}>
      <div
        style={{
          marginBottom: "24px",
          display: "flex",
          flexWrap: "wrap",
          gap: "12px",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div style={{ minWidth: 0 }}>
          <h1
            style={{
              fontFamily: "Sora, sans-serif",
              fontSize: "24px",
              fontWeight: 600,
              color: "var(--text-primary)",
              margin: 0,
            }}
          >
            Sucursales
          </h1>
          <p
            style={{
              color: "var(--text-secondary)",
              fontSize: "13px",
              marginTop: "4px",
            }}
          >
            Administra las sedes, oficinas y ubicaciones corporativas.
          </p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            background: "var(--primary)",
            color: "var(--bg-surface)",
            border: "none",
            borderRadius: "6px",
            padding: "8px 16px",
            fontSize: "13px",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          <Plus size={16} />
          Nueva Sucursal
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSave}
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "12px",
            padding: "clamp(16px, 4vw, 24px)",
            marginBottom: "24px",
          }}
        >
          <h2
            style={{
              fontSize: "16px",
              fontWeight: 600,
              color: "var(--text-primary)",
              margin: "0 0 20px 0",
            }}
          >
            Añadir Sucursal
          </h2>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))",
              gap: "20px",
              marginBottom: "20px",
            }}
          >
            <div>
              <label style={labelStyle}>Nombre de la Sucursal</label>
              <input
                type="text"
                name="nombre"
                value={formData.nombre}
                onChange={handleChange}
                style={inputStyle}
                required
              />
            </div>
            <div>
              <label style={labelStyle}>Encargado / Responsable</label>
              <input
                type="text"
                name="encargado"
                value={formData.encargado}
                onChange={handleChange}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Teléfono</label>
              <input
                type="text"
                name="telefono"
                value={formData.telefono}
                onChange={handleChange}
                style={inputStyle}
              />
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))",
              gap: "20px",
              marginBottom: "20px",
            }}
          >
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={labelStyle}>Dirección</label>
              <input
                type="text"
                name="direccion"
                value={formData.direccion}
                onChange={handleChange}
                style={inputStyle}
                required
              />
            </div>
            <div>
              <label style={labelStyle}>Comuna</label>
              <input
                type="text"
                name="comuna"
                value={formData.comuna}
                onChange={handleChange}
                style={inputStyle}
                required
              />
            </div>
            <div>
              <label style={labelStyle}>Región</label>
              <input
                type="text"
                name="region"
                value={formData.region}
                onChange={handleChange}
                style={inputStyle}
                required
              />
            </div>
          </div>

          <div
            style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: "12px" }}
          >
            <button
              type="button"
              onClick={() => setShowForm(false)}
              style={{
                background: "transparent",
                color: "var(--text-secondary)",
                border: "1px solid var(--border-default)",
                borderRadius: "6px",
                padding: "8px 16px",
                fontSize: "13px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              style={{
                background: "var(--primary)",
                color: "var(--bg-surface)",
                border: "none",
                borderRadius: "6px",
                padding: "8px 16px",
                fontSize: "13px",
                fontWeight: 600,
                cursor: saving ? "not-allowed" : "pointer",
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </form>
      )}

      {items.length === 0 && !showForm ? (
        <div
          style={{
            padding: "clamp(24px, 8vw, 64px)",
            textAlign: "center",
            background: "var(--bg-surface)",
            border: `1px dashed var(--border-default)`,
            borderRadius: "12px",
          }}
        >
          <Store
            size={32}
            color="var(--text-muted)"
            style={{ margin: "0 auto 12px" }}
          />
          <p
            style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}
          >
            Sin registros todavía
          </p>
          <p
            style={{
              color: "var(--text-muted)",
              fontSize: "11px",
              marginTop: "4px",
            }}
          >
            Haz clic en “Nueva Sucursal” para registrar tu primera sede.
          </p>
        </div>
      ) : (
        items.length > 0 && (
          <div
            style={{
              background: "var(--bg-surface)",
              borderRadius: "12px",
              border: "1px solid var(--border-subtle)",
              overflow: "hidden",
            }}
          >
            <div className="overflow-x-auto">
              <table style={{ width: "100%", minWidth: 720, borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "var(--bg-elevated)" }}>
                    {[
                      "Nombre",
                      "Dirección",
                      "Ubicación",
                      "Contacto",
                      "Encargado",
                    ].map((h) => (
                      <th
                        key={h}
                        style={{
                          padding: "10px 14px",
                          textAlign: "left",
                          fontSize: "9.5px",
                          fontWeight: 900,
                          color: "var(--text-secondary)",
                          textTransform: "uppercase",
                          letterSpacing: "0.08em",
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, i) => (
                    <tr
                      key={item.id}
                      style={{
                        borderTop: "1px solid var(--border-subtle)",
                        background: i % 2 === 0 ? "var(--bg-base)" : "var(--bg-surface)",
                      }}
                    >
                      <td
                        style={{
                          padding: "10px 14px",
                          fontSize: "12px",
                          color: "var(--text-primary)",
                          fontWeight: 500,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                          }}
                        >
                          <Building size={14} color="var(--text-muted)" />
                          {item.nombre}
                        </div>
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          fontSize: "12px",
                          color: "var(--text-secondary)",
                        }}
                      >
                        {item.direccion}
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          fontSize: "12px",
                          color: "var(--text-secondary)",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                          }}
                        >
                          <MapPin size={12} color="var(--text-muted)" />
                          {item.comuna}, {item.region}
                        </div>
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          fontSize: "12px",
                          color: "var(--text-secondary)",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                          }}
                        >
                          <Phone size={12} color="var(--text-muted)" />
                          {item.telefono || "-"}
                        </div>
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          fontSize: "12px",
                          color: "var(--text-primary)",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                          }}
                        >
                          <User size={12} color="var(--text-muted)" />
                          {item.encargado || "Sin asignar"}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}
    </div>
  );
}
