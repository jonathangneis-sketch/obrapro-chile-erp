"use client";
import { toast } from "sonner";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { legalRepository } from "@/lib/repositories/LegalRepository";
import {
  Plus,
  Search,
  Scale,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";

interface Normativa {
  id: string;
  titulo: string;
  categoria:
    | "Laboral"
    | "Tributaria"
    | "Ambiental"
    | "Seguridad"
    | "Subcontratación";
  fechaPublicacion: string;
  enlaceURL: string;
  estado: "Vigente" | "Derogada";
  organizationId: string;
}

export default function NormativasPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<Normativa[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState<Partial<Normativa>>({
    titulo: "",
    categoria: "Subcontratación",
    fechaPublicacion: new Date().toISOString().slice(0, 10),
    enlaceURL: "",
    estado: "Vigente",
  });

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");

    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        const orgId = sesion.organizationId;
        const docs = await legalRepository.listNormativas(orgId);
        docs.sort(
          (a, b) =>
            new Date(b.fechaPublicacion).getTime() -
            new Date(a.fechaPublicacion).getTime(),
        );
        setItems(docs as Normativa[]);
      } catch (error) {
        console.error("Error fetching normativas", error);
        toast.error("Ocurrió un error en la operación.");
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;

    setSaving(true);
    try {
      const newDoc = await legalRepository.saveNormativa(
        sesion.organizationId,
        formData,
      );
      setItems([newDoc as Normativa, ...items]);
      setShowForm(false);
      setFormData({
        titulo: "",
        categoria: "Subcontratación",
        fechaPublicacion: new Date().toISOString().slice(0, 10),
        enlaceURL: "",
        estado: "Vigente",
      });
    } catch (error) {
      console.error("Error guardando normativa", error);
      toast.error("Ocurrió un error en la operación.");
    } finally {
      setSaving(false);
    }
  };

  const filteredItems = items.filter(
    (it) =>
      it.titulo.toLowerCase().includes(search.toLowerCase()) ||
      it.categoria.toLowerCase().includes(search.toLowerCase()),
  );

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
          minHeight: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
          Cargando normativas...
        </p>
      </div>
    );
  }

  return (
    <div
      style={{ padding: "24px", background: "transparent", minHeight: "100vh" }}
    >
      <div
        style={{
          marginBottom: "24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
        }}
      >
        <div>
          <h1
            style={{
              fontFamily: "Sora, sans-serif",
              fontSize: "24px",
              fontWeight: 600,
              color: "var(--text-primary)",
              margin: 0,
            }}
          >
            Normativas y Leyes Aplicables
          </h1>
          <p
            style={{
              color: "var(--text-secondary)",
              fontSize: "13px",
              marginTop: "4px",
            }}
          >
            Biblioteca de cumplimiento legal, subcontratación y directrices de
            la Dirección del Trabajo (DT).
          </p>
        </div>

        <button
          onClick={() => setShowForm(!showForm)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            background: "var(--primary)",
            color: "#ffffff",
            border: "none",
            borderRadius: "6px",
            padding: "8px 16px",
            fontSize: "13px",
            fontWeight: 600,
            cursor: "pointer",
            height: "36px",
          }}
        >
          <Plus size={16} />
          Registrar Normativa
        </button>
      </div>

      <div style={{ position: "relative", maxWidth: "360px", marginBottom: "20px" }}>
        <Search
          size={16}
          style={{
            position: "absolute",
            left: "12px",
            top: "50%",
            transform: "translateY(-50%)",
            color: "var(--text-muted)",
          }}
        />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por título o categoría..."
          style={{
            width: "100%",
            padding: "8px 12px 8px 36px",
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "8px",
            color: "var(--text-primary)",
            fontSize: "13px",
          }}
        />
      </div>

      {showForm && (
        <form
          onSubmit={handleSave}
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "12px",
            padding: "24px",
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
            Añadir Registro Legal
          </h2>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "20px",
              marginBottom: "20px",
            }}
          >
            <div style={{ gridColumn: "span 2" }}>
              <label style={labelStyle}>Título / Ley / Dictamen</label>
              <input
                type="text"
                name="titulo"
                value={formData.titulo}
                onChange={handleChange}
                style={inputStyle}
                required
                placeholder="Ej: Ley 20.123 Regula trabajo en régimen de subcontratación"
              />
            </div>
            <div>
              <label style={labelStyle}>Categoría</label>
              <select
                name="categoria"
                value={formData.categoria}
                onChange={handleChange}
                style={inputStyle}
                required
              >
                <option value="Laboral">Laboral</option>
                <option value="Tributaria">Tributaria</option>
                <option value="Ambiental">Ambiental</option>
                <option value="Seguridad">Seguridad (SST)</option>
                <option value="Subcontratación">Subcontratación</option>
              </select>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "20px",
              marginBottom: "20px",
            }}
          >
            <div>
              <label style={labelStyle}>Fecha de Publicación</label>
              <input
                type="date"
                name="fechaPublicacion"
                value={formData.fechaPublicacion}
                onChange={handleChange}
                style={inputStyle}
                required
              />
            </div>
            <div style={{ gridColumn: "span 2" }}>
              <label style={labelStyle}>
                Enlace a Biblioteca del Congreso (BCN) o DT
              </label>
              <input
                type="url"
                name="enlaceURL"
                value={formData.enlaceURL}
                onChange={handleChange}
                style={inputStyle}
                required
                placeholder="https://www.bcn.cl/leychile..."
              />
            </div>
            <div>
              <label style={labelStyle}>Estado</label>
              <select
                name="estado"
                value={formData.estado}
                onChange={handleChange}
                style={inputStyle}
                required
              >
                <option value="Vigente">Vigente</option>
                <option value="Derogada">Derogada</option>
              </select>
            </div>
          </div>

          <div
            style={{ display: "flex", justifyContent: "flex-end", gap: "12px" }}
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
                color: "#ffffff",
                border: "none",
                borderRadius: "6px",
                padding: "8px 16px",
                fontSize: "13px",
                fontWeight: 600,
                cursor: saving ? "not-allowed" : "pointer",
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving ? "Guardando..." : "Guardar Registro"}
            </button>
          </div>
        </form>
      )}

      {items.length === 0 && !showForm ? (
        <div
          style={{
            padding: "64px",
            textAlign: "center",
            background: "var(--bg-surface)",
            border: `1px dashed var(--border-default)`,
            borderRadius: "12px",
          }}
        >
          <Scale
            size={32}
            color="var(--text-muted)"
            style={{ margin: "0 auto 12px" }}
          />
          <p
            style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}
          >
            No hay normativas registradas.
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
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "#0F172A" }}>
                  {[
                    "Normativa / Ley",
                    "Categoría",
                    "Publicación",
                    "Estado",
                    "Enlace",
                  ].map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: "10px 14px",
                        textAlign: "left",
                        fontSize: "9.5px",
                        fontWeight: 900,
                        color: "#64748B",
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
                {filteredItems.map((item, i) => (
                  <tr
                    key={item.id}
                    style={{
                      borderTop: "1px solid var(--border-subtle)",
                      background: i % 2 === 0 ? "#FAFBFC" : "#ffffff",
                      opacity: item.estado === "Derogada" ? 0.5 : 1,
                    }}
                  >
                    <td style={{ padding: "10px 14px" }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: "8px",
                        }}
                      >
                        <Scale
                          size={14}
                          color="var(--primary)"
                          style={{ marginTop: "2px" }}
                        />
                        <div
                          style={{
                            fontSize: "13px",
                            fontWeight: 600,
                            color: "var(--text-primary)",
                            lineHeight: 1.4,
                          }}
                        >
                          {item.titulo}
                        </div>
                      </div>
                    </td>
                    <td
                      style={{
                        padding: "10px 14px",
                        fontSize: "12px",
                        color: "var(--text-secondary)",
                      }}
                    >
                      <span
                        style={{
                          padding: "4px 8px",
                          background: "var(--bg-elevated)",
                          border: "1px solid var(--border-subtle)",
                          borderRadius: "4px",
                        }}
                      >
                        {item.categoria}
                      </span>
                    </td>
                    <td
                      style={{
                        padding: "10px 14px",
                        fontSize: "12px",
                        color: "var(--text-primary)",
                      }}
                    >
                      {new Date(item.fechaPublicacion).toLocaleDateString(
                        "es-CL",
                      )}
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      {item.estado === "Vigente" ? (
                        <span
                          style={{
                            padding: "4px 8px",
                            background: "rgba(46, 204, 113, 0.1)",
                            color: "#2ecc71",
                            borderRadius: "4px",
                            fontSize: "10px",
                            fontWeight: 700,
                            textTransform: "uppercase",
                          }}
                        >
                          <ShieldCheck
                            size={10}
                            style={{ display: "inline", marginBottom: "-2px" }}
                          />{" "}
                          Vigente
                        </span>
                      ) : (
                        <span
                          style={{
                            padding: "4px 8px",
                            background: "rgba(231, 76, 60, 0.1)",
                            color: "#e74c3c",
                            borderRadius: "4px",
                            fontSize: "10px",
                            fontWeight: 700,
                            textTransform: "uppercase",
                          }}
                        >
                          Derogada
                        </span>
                      )}
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <a
                        href={item.enlaceURL}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          color: "var(--primary)",
                          display: "flex",
                          alignItems: "center",
                          gap: "4px",
                          fontSize: "12px",
                          textDecoration: "none",
                          fontWeight: 600,
                        }}
                      >
                        <ExternalLink size={14} /> Ver BCN
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </div>
  );
}
