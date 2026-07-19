"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { configuracionRepository } from "@/lib/repositories/ConfiguracionRepository";
import {
  Plus,
  Search,
  Shield,
  UserCog,
  Mail,
  Link2,
  Copy,
  Check,
} from "lucide-react";

interface Usuario {
  id: string;
  nombre: string;
  email: string;
  rol:
    | "Administrador"
    | "Jefe de Obra"
    | "Administrativo"
    | "Bodeguero"
    | "Solo Lectura";
  estado: "Activo" | "Bloqueado";
  organizationId: string;
}

export default function UsuariosPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState<Partial<Usuario>>({
    nombre: "",
    email: "",
    rol: "Solo Lectura",
    estado: "Activo",
  });

  // ── Generador de invitación REAL (link con token → claim de tenancy) ──────
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRol, setInviteRol] = useState<"owner" | "editor" | "lector">(
    "editor",
  );
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [inviteEmailEnviado, setInviteEmailEnviado] = useState(false);
  const [copied, setCopied] = useState(false);

  const generarInvitacion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !inviteEmail.trim()) return;
    setInviteLoading(true);
    setInviteLink(null);
    setInviteEmailEnviado(false);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/org/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idToken,
          email: inviteEmail.trim(),
          rol: inviteRol,
        }),
      });
      const json = await res.json();
      if (!res.ok)
        throw new Error(json?.error ?? "No se pudo generar la invitación");
      
      setInviteLink(json.link as string);
      setInviteEmailEnviado(!!json.emailEnviado);
    } catch (error) {
      console.error("Error generando invitación", error);
      alert(
        error instanceof Error
          ? error.message
          : "Error al generar la invitación",
      );
    } finally {
      setInviteLoading(false);
    }
  };

  const copiarLink = async () => {
    if (!inviteLink) return;
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard no disponible */
    }
  };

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
        const docs = await configuracionRepository.listUsuarios(orgId);
        docs.sort((a: any, b: any) => a.nombre.localeCompare(b.nombre));
        setItems(docs as Usuario[]);
      } catch (error) {
        console.error("Error fetching usuarios", error);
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
      const newDoc = await configuracionRepository.saveUsuario(
        sesion.organizationId,
        formData,
      );
      setItems(
        [newDoc as Usuario, ...items].sort((a, b) =>
          a.nombre.localeCompare(b.nombre),
        ),
      );
      setShowForm(false);
      setFormData({
        nombre: "",
        email: "",
        rol: "Solo Lectura",
        estado: "Activo",
      });
    } catch (error) {
      console.error("Error guardando usuario", error);
    } finally {
      setSaving(false);
    }
  };

  const toggleEstado = async (id: string, actual: "Activo" | "Bloqueado") => {
    if (!sesion?.organizationId) return;
    const nuevo = actual === "Activo" ? "Bloqueado" : "Activo";
    try {
      await configuracionRepository.updateUsuarioEstado(id, nuevo);
      setItems(
        items.map((it) => (it.id === id ? { ...it, estado: nuevo } : it)),
      );
    } catch (error) {
      console.error("Error actualizando", error);
    }
  };

  const filteredItems = items.filter(
    (it) =>
      it.nombre.toLowerCase().includes(search.toLowerCase()) ||
      it.email.toLowerCase().includes(search.toLowerCase()),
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
          Cargando directorio de usuarios...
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
            Roles y Usuarios
          </h1>
          <p
            style={{
              color: "var(--text-secondary)",
              fontSize: "13px",
              marginTop: "4px",
              marginBottom: "16px",
            }}
          >
            Administración de accesos a la plataforma SaaS.
          </p>

          <div style={{ position: "relative", width: "300px" }}>
            <Search
              size={14}
              color="var(--text-muted)"
              style={{ position: "absolute", left: "10px", top: "10px" }}
            />
            <input
              type="text"
              placeholder="Buscar por nombre o email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ ...inputStyle, paddingLeft: "32px" }}
            />
          </div>
        </div>

        <div style={{ display: "flex", gap: "10px" }}>
          <button
            onClick={() => {
              setShowInvite(!showInvite);
              setInviteLink(null);
            }}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              background: "var(--bg-elevated)",
              color: "var(--text-primary)",
              border: "1px solid var(--border-default)",
              borderRadius: "6px",
              padding: "8px 16px",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
              height: "36px",
            }}
          >
            <Link2 size={16} />
            Generar link de acceso
          </button>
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
            Invitar Usuario
          </button>
        </div>
      </div>

      {showInvite && (
        <form
          onSubmit={generarInvitacion}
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
              margin: "0 0 6px 0",
            }}
          >
            Invitar miembro a tu organización
          </h2>
          <p
            style={{
              color: "var(--text-secondary)",
              fontSize: "12px",
              margin: "0 0 20px 0",
            }}
          >
            Genera un link de acceso real. Quien lo abra e inicie sesión se
            unirá a tu organización con el rol elegido.
          </p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "2fr 1fr auto",
              gap: "16px",
              alignItems: "end",
            }}
          >
            <div>
              <label style={labelStyle}>Correo del invitado</label>
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="persona@empresa.cl"
                style={inputStyle}
                required
              />
            </div>
            <div>
              <label style={labelStyle}>Rol</label>
              <select
                value={inviteRol}
                onChange={(e) =>
                  setInviteRol(e.target.value as "owner" | "editor" | "lector")
                }
                style={inputStyle}
              >
                <option value="editor">Editor (puede modificar)</option>
                <option value="lector">Lector (solo lectura)</option>
                <option value="owner">Owner (administra la org)</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={inviteLoading}
              style={{
                background: "var(--primary)",
                color: "#ffffff",
                border: "none",
                borderRadius: "6px",
                padding: "8px 16px",
                fontSize: "13px",
                fontWeight: 600,
                height: "36px",
                cursor: inviteLoading ? "not-allowed" : "pointer",
                opacity: inviteLoading ? 0.7 : 1,
                whiteSpace: "nowrap",
              }}
            >
              {inviteLoading ? "Enviando…" : "Enviar Invitación"}
            </button>
          </div>

          {inviteLink && (
            <div style={{ marginTop: "24px" }}>
              {inviteEmailEnviado && (
                <div
                  style={{
                    padding: "16px",
                    background: "rgba(46, 204, 113, 0.1)",
                    border: "1px solid rgba(46, 204, 113, 0.2)",
                    borderRadius: "8px",
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    marginBottom: "16px",
                    color: "#2ecc71"
                  }}
                >
                  <Check size={20} strokeWidth={2.5} />
                  <div>
                    <h4 style={{ margin: 0, fontSize: "14px", fontWeight: 600 }}>¡Invitación enviada por correo!</h4>
                    <p style={{ margin: "4px 0 0", fontSize: "13px", color: "var(--text-secondary)" }}>
                      Hemos enviado las instrucciones a <strong>{inviteEmail}</strong>.
                    </p>
                  </div>
                </div>
              )}
              
              <div style={{ marginBottom: "8px" }}>
                <p style={{ margin: 0, fontSize: "13px", color: "var(--text-secondary)", fontWeight: 500 }}>
                  {inviteEmailEnviado ? "O si lo prefieres, cópiale este enlace directamente:" : "Copia y comparte este enlace manualmente:"}
                </p>
              </div>
              
              <div
                style={{
                  padding: "12px 14px",
                  background: "var(--bg-base)",
                  border: "1px solid var(--border-default)",
                  borderRadius: "8px",
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                }}
              >
                <code
                  style={{
                    flex: 1,
                    fontFamily: "JetBrains Mono, monospace",
                    fontSize: "12px",
                    color: "var(--text-secondary)",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {inviteLink}
                </code>
                <button
                  type="button"
                  onClick={() => void copiarLink()}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    background: "transparent",
                    border: "1px solid var(--border-default)",
                    color: copied ? "#2ecc71" : "var(--text-primary)",
                    borderRadius: "6px",
                    padding: "6px 12px",
                    fontSize: "12px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? "Copiado" : "Copiar"}
                </button>
              </div>
            </div>
          )}
        </form>
      )}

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
            Configurar Acceso de Usuario
          </h2>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "20px",
              marginBottom: "20px",
            }}
          >
            <div>
              <label style={labelStyle}>Nombre Completo</label>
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
              <label style={labelStyle}>Correo Electrónico (Login)</label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                style={inputStyle}
                required
              />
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
              <label style={labelStyle}>Rol de Sistema</label>
              <select
                name="rol"
                value={formData.rol}
                onChange={handleChange}
                style={inputStyle}
                required
              >
                <option value="Administrador">
                  Administrador (Acceso Total)
                </option>
                <option value="Jefe de Obra">
                  Jefe de Obra (Proyectos, Asistencia, Materiales)
                </option>
                <option value="Administrativo">
                  Administrativo (Facturas, RRHH)
                </option>
                <option value="Bodeguero">Bodeguero (Solo Inventario)</option>
                <option value="Solo Lectura">
                  Solo Lectura (Invitado/Auditor)
                </option>
              </select>
            </div>
            <div>
              <label style={labelStyle}>Estado Inicial</label>
              <select
                name="estado"
                value={formData.estado}
                onChange={handleChange}
                style={inputStyle}
                required
              >
                <option value="Activo">Activo (Permitir Login)</option>
                <option value="Bloqueado">Bloqueado</option>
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
              {saving ? "Guardando..." : "Crear y Enviar Invitación"}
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
          <UserCog
            size={32}
            color="var(--text-muted)"
            style={{ margin: "0 auto 12px" }}
          />
          <p
            style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}
          >
            No hay usuarios configurados en esta cuenta (además del root).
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
                    "Nombre y Correo",
                    "Rol Sistema",
                    "Estado",
                    "Control de Acceso",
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
                      opacity: item.estado === "Bloqueado" ? 0.5 : 1,
                    }}
                  >
                    <td style={{ padding: "10px 14px" }}>
                      <div
                        style={{
                          fontSize: "13px",
                          fontWeight: 600,
                          color: "var(--text-primary)",
                        }}
                      >
                        {item.nombre}
                      </div>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "4px",
                          fontSize: "11px",
                          color: "var(--text-secondary)",
                        }}
                      >
                        <Mail size={10} /> {item.email}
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
                        <Shield
                          size={12}
                          color={
                            item.rol === "Administrador"
                              ? "var(--primary)"
                              : "var(--text-muted)"
                          }
                        />
                        {item.rol}
                      </div>
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      {item.estado === "Activo" ? (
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
                          Activo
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
                          Bloqueado
                        </span>
                      )}
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <button
                        onClick={() => toggleEstado(item.id, item.estado)}
                        style={{
                          background: "transparent",
                          border: `1px solid ${item.estado === "Activo" ? "#e74c3c" : "#2ecc71"}`,
                          color:
                            item.estado === "Activo" ? "#e74c3c" : "#2ecc71",
                          borderRadius: "4px",
                          padding: "4px 8px",
                          fontSize: "11px",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        {item.estado === "Activo"
                          ? "Bloquear Acceso"
                          : "Desbloquear Acceso"}
                      </button>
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
