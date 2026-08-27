"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { auth } from "@/lib/firebase";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import {
  Save,
  Building2,
  User,
  MapPin,
  Phone,
  Globe,
  AlertTriangle,
  Trash2,
} from "lucide-react";
import { toast, Toaster } from "sonner";
import EmpresaTabs from "@/components/empresa/EmpresaTabs";

interface EmpresaPerfil {
  razonSocial: string;
  rut: string;
  giro: string;
  /** Código de actividad económica del SII — usado por el archivo Previred (ver PreviredService). */
  codigoActividadSII: string;
  direccion: string;
  comuna: string;
  region: string;
  telefono: string;
  email: string;
  website: string;
  logo: string;
  representanteLegal: string;
  cargoRL: string;
}

const defaultPerfil: EmpresaPerfil = {
  razonSocial: "",
  rut: "",
  giro: "",
  codigoActividadSII: "",
  direccion: "",
  comuna: "",
  region: "",
  telefono: "",
  email: "",
  website: "",
  logo: "",
  representanteLegal: "",
  cargoRL: "",
};

export default function EmpresaPerfilPage() {
  const { user, sesion } = useAuth();
  const [data, setData] = useState<EmpresaPerfil>(defaultPerfil);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");

    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        const perfil = await organizacionRepository.getPerfil(
          sesion.organizationId,
        );
        if (perfil) {
          setData({ ...defaultPerfil, ...perfil } as EmpresaPerfil);
        }
      } catch (error) {
        console.error("Error cargando perfil", error);
      } finally {
        setLoading(false);
      }
    };

    void fetchData();
  }, [user, sesion]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setData({ ...data, [e.target.name]: e.target.value });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;

    setSaving(true);
    setMessage(null);
    try {
      await organizacionRepository.updatePerfil(sesion.organizationId, data);
      setMessage({
        type: "success",
        text: "Perfil de empresa actualizado exitosamente.",
      });
    } catch (error) {
      console.error("Error guardando perfil", error);
      setMessage({ type: "error", text: "Error al actualizar el perfil." });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== "ELIMINAR") return;
    setDeleting(true);
    try {
      if (!auth.currentUser) throw new Error("No hay usuario activo.");

      // Borrado real server-side (Admin SDK) — antes esto solo llamaba a
      // auth.currentUser.delete() (borraba únicamente la credencial de
      // login) y mostraba "Se ha ejercido el Derecho al Olvido" sin tocar
      // ningún dato en Firestore. Ver api/auth/delete-account/route.ts.
      const idToken = await auth.currentUser.getIdToken();
      const res = await fetch("/api/auth/delete-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo eliminar la cuenta.");
      }

      toast.success(
        data.datosOrganizacionEliminados
          ? "Cuenta y todos los datos de tu organización fueron eliminados. Se ha ejercido el Derecho al Olvido."
          : "Tu cuenta fue eliminada. Como tu organización tiene otros miembros, sus datos compartidos se mantienen intactos.",
      );
      setTimeout(() => {
        window.location.href = "/";
      }, 1500);
    } catch (error) {
      console.error("Error al eliminar cuenta:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Hubo un problema al eliminar la cuenta. Contáctanos para asistencia manual.",
      );
    } finally {
      setDeleting(false);
      setShowDeleteModal(false);
    }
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
          Cargando perfil...
        </p>
      </div>
    );
  }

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

  return (
    <div
      style={{ padding: "24px", background: "transparent", minHeight: "100vh" }}
    >
      <Toaster theme="light" richColors position="top-center" />
      <EmpresaTabs />

      <div
        style={{
          marginBottom: "24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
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
            Perfil de Empresa
          </h1>
          <p
            style={{
              color: "var(--text-secondary)",
              fontSize: "13px",
              marginTop: "4px",
            }}
          >
            Administra la información corporativa principal de tu organización.
          </p>
        </div>
      </div>

      {message && (
        <div
          style={{
            padding: "12px 16px",
            marginBottom: "24px",
            borderRadius: "6px",
            background:
              message.type === "success"
                ? "rgba(46, 204, 113, 0.1)"
                : "rgba(231, 76, 60, 0.1)",
            border: `1px solid ${message.type === "success" ? "rgba(46, 204, 113, 0.3)" : "rgba(231, 76, 60, 0.3)"}`,
            color: message.type === "success" ? "#2ecc71" : "#e74c3c",
            fontSize: "13px",
          }}
        >
          {message.text}
        </div>
      )}

      <form
        onSubmit={handleSave}
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
          borderRadius: "12px",
          overflow: "hidden",
        }}
      >
        {/* Identificación Corporativa */}
        <div
          style={{
            padding: "24px",
            borderBottom: "1px solid var(--border-subtle)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              marginBottom: "20px",
              gap: "8px",
            }}
          >
            <Building2 size={18} color="var(--primary)" />
            <h2
              style={{
                fontSize: "16px",
                fontWeight: 600,
                color: "var(--text-primary)",
                margin: 0,
              }}
            >
              Identificación Corporativa
            </h2>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
              gap: "20px",
            }}
          >
            <div>
              <label style={labelStyle}>Razón Social</label>
              <input
                type="text"
                name="razonSocial"
                value={data.razonSocial}
                onChange={handleChange}
                style={inputStyle}
                required
              />
            </div>
            <div>
              <label style={labelStyle}>RUT Empresa</label>
              <input
                type="text"
                name="rut"
                value={data.rut}
                onChange={handleChange}
                style={inputStyle}
                placeholder="ej. 76.123.456-7"
                required
              />
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={labelStyle}>Giro o Actividad Económica</label>
              <input
                type="text"
                name="giro"
                value={data.giro}
                onChange={handleChange}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Código Actividad Económica (SII)</label>
              <input
                type="text"
                name="codigoActividadSII"
                value={data.codigoActividadSII}
                onChange={handleChange}
                style={inputStyle}
                placeholder="ej. 410000"
              />
              <p style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4 }}>
                Default para todas las obras. Cada obra puede tener el suyo propio en su ficha de proyecto.
              </p>
            </div>
          </div>
        </div>

        {/* Localización y Contacto */}
        <div
          style={{
            padding: "24px",
            borderBottom: "1px solid var(--border-subtle)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              marginBottom: "20px",
              gap: "8px",
            }}
          >
            <MapPin size={18} color="var(--primary)" />
            <h2
              style={{
                fontSize: "16px",
                fontWeight: 600,
                color: "var(--text-primary)",
                margin: 0,
              }}
            >
              Localización y Contacto
            </h2>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
              gap: "20px",
            }}
          >
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={labelStyle}>Dirección Casa Matriz</label>
              <input
                type="text"
                name="direccion"
                value={data.direccion}
                onChange={handleChange}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Comuna</label>
              <input
                type="text"
                name="comuna"
                value={data.comuna}
                onChange={handleChange}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Región</label>
              <input
                type="text"
                name="region"
                value={data.region}
                onChange={handleChange}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Teléfono Principal</label>
              <div style={{ position: "relative" }}>
                <Phone
                  size={14}
                  color="var(--text-muted)"
                  style={{ position: "absolute", left: "10px", top: "10px" }}
                />
                <input
                  type="tel"
                  name="telefono"
                  value={data.telefono}
                  onChange={handleChange}
                  style={{ ...inputStyle, paddingLeft: "32px" }}
                />
              </div>
            </div>
            <div>
              <label style={labelStyle}>Correo Electrónico Comercial</label>
              <input
                type="email"
                name="email"
                value={data.email}
                onChange={handleChange}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Sitio Web</label>
              <div style={{ position: "relative" }}>
                <Globe
                  size={14}
                  color="var(--text-muted)"
                  style={{ position: "absolute", left: "10px", top: "10px" }}
                />
                <input
                  type="url"
                  name="website"
                  value={data.website}
                  onChange={handleChange}
                  style={{ ...inputStyle, paddingLeft: "32px" }}
                  placeholder="https://"
                />
              </div>
            </div>
            <div>
              <label style={labelStyle}>URL del Logo</label>
              <input
                type="url"
                name="logo"
                value={data.logo}
                onChange={handleChange}
                style={inputStyle}
                placeholder="https://..."
              />
            </div>
          </div>
        </div>

        {/* Representante Legal */}
        <div style={{ padding: "24px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              marginBottom: "20px",
              gap: "8px",
            }}
          >
            <User size={18} color="var(--primary)" />
            <h2
              style={{
                fontSize: "16px",
                fontWeight: 600,
                color: "var(--text-primary)",
                margin: 0,
              }}
            >
              Representante Legal
            </h2>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
              gap: "20px",
            }}
          >
            <div>
              <label style={labelStyle}>Nombre Completo</label>
              <input
                type="text"
                name="representanteLegal"
                value={data.representanteLegal}
                onChange={handleChange}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Cargo</label>
              <input
                type="text"
                name="cargoRL"
                value={data.cargoRL}
                onChange={handleChange}
                style={inputStyle}
                placeholder="ej. Gerente General"
              />
            </div>
          </div>
        </div>

        <div
          style={{
            padding: "16px 24px",
            background: "var(--bg-elevated)",
            borderTop: "1px solid var(--border-subtle)",
            display: "flex",
            justifyContent: "flex-end",
          }}
        >
          <button
            type="submit"
            disabled={saving}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              background: "var(--primary)",
              color: "#ffffff",
              border: "none",
              borderRadius: "6px",
              padding: "10px 20px",
              fontSize: "13px",
              fontWeight: 600,
              cursor: saving ? "not-allowed" : "pointer",
              opacity: saving ? 0.7 : 1,
            }}
          >
            <Save size={16} />
            {saving ? "Guardando..." : "Guardar Cambios"}
          </button>
        </div>
      </form>

      {/* Zona de Peligro (Derecho al Olvido) */}
      <div
        style={{
          marginTop: "32px",
          background: "rgba(231, 76, 60, 0.04)",
          border: "1px solid rgba(231, 76, 60, 0.3)",
          borderRadius: "12px",
          overflow: "hidden",
        }}
      >
        <div style={{ padding: "24px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              marginBottom: "8px",
              gap: "8px",
            }}
          >
            <AlertTriangle size={18} color="#e74c3c" />
            <h2
              style={{
                fontSize: "16px",
                fontWeight: 600,
                color: "#e74c3c",
                margin: 0,
              }}
            >
              Zona de Peligro
            </h2>
          </div>
          <p
            style={{
              color: "var(--text-secondary)",
              fontSize: "13px",
              marginBottom: "16px",
            }}
          >
            Al eliminar tu cuenta, se borrará tu acceso de forma permanente.
            Esta acción es irreversible y forma parte de tu derecho a la
            cancelación de datos según la Ley N° 21.719 de Protección de Datos
            Personales.
          </p>
          <button
            type="button"
            onClick={() => setShowDeleteModal(true)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              background: "transparent",
              color: "#e74c3c",
              border: "1px solid #e74c3c",
              borderRadius: "6px",
              padding: "8px 16px",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
              transition: "all 0.2s",
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.background = "rgba(231, 76, 60, 0.1)";
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.background = "transparent";
            }}
          >
            <Trash2 size={16} />
            Eliminar Cuenta y Datos
          </button>
        </div>
      </div>

      {/* Modal de Confirmación */}
      {showDeleteModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            background: "rgba(0, 0, 0, 0.5)",
            backdropFilter: "blur(4px)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 9999,
          }}
        >
          <div
            style={{
              background: "var(--bg-base)",
              width: "100%",
              maxWidth: "400px",
              borderRadius: "12px",
              padding: "24px",
              boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1)",
            }}
          >
            <h3
              style={{
                fontSize: "18px",
                fontWeight: 700,
                color: "var(--text-primary)",
                marginBottom: "8px",
              }}
            >
              ¿Estás completamente seguro?
            </h3>
            <p
              style={{
                fontSize: "13px",
                color: "var(--text-secondary)",
                marginBottom: "20px",
                lineHeight: 1.5,
              }}
            >
              Esta acción borrará tu acceso al sistema. Para confirmar que
              entiendes, escribe la palabra{" "}
              <strong style={{ color: "#e74c3c" }}>ELIMINAR</strong> a
              continuación:
            </p>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="ELIMINAR"
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: "6px",
                border: "1px solid var(--border-default)",
                background: "var(--bg-surface)",
                color: "var(--text-primary)",
                fontSize: "14px",
                marginBottom: "24px",
                outline: "none",
              }}
            />
            <div
              style={{
                display: "flex",
                gap: "12px",
                justifyContent: "flex-end",
              }}
            >
              <button
                onClick={() => setShowDeleteModal(false)}
                style={{
                  padding: "8px 16px",
                  borderRadius: "6px",
                  border: "1px solid var(--border-default)",
                  background: "transparent",
                  color: "var(--text-primary)",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                onClick={handleDeleteAccount}
                disabled={deleteConfirmText !== "ELIMINAR" || deleting}
                style={{
                  padding: "8px 16px",
                  borderRadius: "6px",
                  border: "none",
                  background: "#e74c3c",
                  color: "white",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor:
                    deleteConfirmText === "ELIMINAR" && !deleting
                      ? "pointer"
                      : "not-allowed",
                  opacity:
                    deleteConfirmText === "ELIMINAR" && !deleting ? 1 : 0.5,
                }}
              >
                {deleting ? "Eliminando..." : "Sí, borrar cuenta"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
