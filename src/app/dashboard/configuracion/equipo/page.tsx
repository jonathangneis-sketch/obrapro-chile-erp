"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import { Users, Shield, Clock, Mail, X, Crown, Link as LinkIcon, Copy, Check } from "lucide-react";
import { toast } from "sonner";

interface Miembro {
  uid: string;
  rol: string;
}

interface InvitacionPendiente {
  id: string;
  email: string;
  rol: string;
  expiresAt?: string;
}

const ROL_LABEL: Record<string, string> = {
  owner: "Owner",
  editor: "Editor",
  lector: "Lector",
};

export default function EquipoPage() {
  const { user, sesion } = useAuth();
  const [orgNombre, setOrgNombre] = useState("");
  const [miembros, setMiembros] = useState<Miembro[]>([]);
  const [pendientes, setPendientes] = useState<InvitacionPendiente[]>([]);
  const [loading, setLoading] = useState(true);
  const [revocando, setRevocando] = useState<string | null>(null);

  // Estados de invitación
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteRole, setInviteRole] = useState("editor");
  const [inviteEmail, setInviteEmail] = useState("");
  const [generatingInvite, setGeneratingInvite] = useState(false);
  const [generatedLink, setGeneratedLink] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");
    const orgId = sesion?.organizationId;
    if (isGuest || !orgId) {
      setLoading(false);
      return;
    }

    const cargar = async () => {
      try {
        const orgSnap = await getDoc(doc(db, "organizaciones", orgId));
        if (orgSnap.exists()) {
          const data = orgSnap.data();
          setOrgNombre((data.nombre as string) ?? "Organización");
          const membersMap = (data.members ?? {}) as Record<string, string>;
          setMiembros(
            Object.entries(membersMap)
              .map(([uid, rol]) => ({ uid, rol }))
              .sort((a, b) => (a.rol === "owner" ? -1 : b.rol === "owner" ? 1 : 0))
          );
        }

        // Invitaciones pendientes
        if (user) {
          const idToken = await user.getIdToken();
          const res = await fetch("/api/org/invitations", {
            headers: { Authorization: `Bearer ${idToken}` },
          });
          if (res.ok) {
            const json = (await res.json()) as { invitaciones?: InvitacionPendiente[] };
            setPendientes(json.invitaciones ?? []);
          }
        }
      } catch (error) {
        console.error("Error cargando equipo", error);
      } finally {
        setLoading(false);
      }
    };
    void cargar();
  }, [user, sesion]);

  const revocar = async (invId: string) => {
    if (!user) return;
    setRevocando(invId);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/org/invitations/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken, invId }),
      });
      if (!res.ok) throw new Error("No se pudo revocar");
      setPendientes((prev) => prev.filter((p) => p.id !== invId));
      toast.success("Invitación revocada");
    } catch (error) {
      console.error("Error revocando invitación", error);
      toast.error("No se pudo revocar la invitación.");
    } finally {
      setRevocando(null);
    }
  };

  const handleGenerateInvite = async () => {
    if (!user) return;
    setGeneratingInvite(true);
    setGeneratedLink("");
    setCopied(false);
    
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/org/invitations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ rol: inviteRole, email: inviteEmail }),
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo generar");
      
      setGeneratedLink(data.inviteUrl);
      
      // Añadir optimistic a la lista
      setPendientes((prev) => [
        {
          id: data.id,
          email: data.email || "(Enlace genérico)",
          rol: data.rol,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        },
        ...prev
      ]);
      
    } catch (error) {
      console.error(error);
      toast.error("Error al generar enlace.");
    } finally {
      setGeneratingInvite(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(generatedLink);
    setCopied(true);
    toast.success("Enlace copiado al portapapeles");
    setTimeout(() => setCopied(false), 2000);
  };

  const cardStyle: React.CSSProperties = {
    background: "var(--bg-surface)",
    border: "1px solid var(--border-subtle)",
    borderRadius: "12px",
    overflow: "hidden",
    marginBottom: "24px",
  };
  
  const thStyle: React.CSSProperties = {
    padding: "10px 14px",
    textAlign: "left",
    fontSize: "9.5px",
    fontWeight: 900,
    color: "var(--text-muted)",
    textTransform: "uppercase",
    letterSpacing: "0.08em",
  };
  
  const tdStyle: React.CSSProperties = {
    padding: "12px 14px",
    fontSize: "13px",
    color: "var(--text-primary)",
    borderTop: "1px solid var(--border-subtle)",
  };

  if (loading) {
    return (
      <div style={{ padding: "24px", background: "var(--bg-base)", minHeight: "100vh", display: "flex", justifyContent: "center", alignItems: "center" }}>
        <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>Cargando equipo…</p>
      </div>
    );
  }

  return (
    <div style={{ padding: "24px", background: "var(--bg-base)", minHeight: "100vh", position: "relative" }}>
      <div style={{ marginBottom: "24px" }}>
        <h1 style={{ fontFamily: "Sora, sans-serif", fontSize: "24px", fontWeight: 600, color: "var(--text-primary)", margin: 0 }}>
          Equipo
        </h1>
        <p style={{ color: "var(--text-secondary)", fontSize: "13px", marginTop: "4px" }}>
          Miembros de <strong style={{ color: "var(--text-primary)" }}>{orgNombre}</strong> e invitaciones pendientes.
        </p>
      </div>

      {/* ── Miembros activos ─────────────────────────────────────────── */}
      <div style={cardStyle}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "14px 16px", borderBottom: "1px solid var(--border-subtle)" }}>
          <Users size={15} color="var(--primary)" />
          <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)" }}>
            Miembros ({miembros.length})
          </span>
        </div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={thStyle}>Usuario</th>
              <th style={thStyle}>Rol</th>
            </tr>
          </thead>
          <tbody>
            {miembros.map((m) => (
              <tr key={m.uid}>
                <td style={tdStyle}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{ fontFamily: "JetBrains Mono, monospace", fontSize: "12px", color: "var(--text-secondary)" }}>
                      {m.uid === user?.uid ? "Tú" : `${m.uid.slice(0, 10)}…`}
                    </span>
                    {m.uid === user?.uid && (
                      <span style={{ padding: "2px 6px", background: "var(--bg-elevated)", borderRadius: "4px", fontSize: "10px", color: "var(--text-muted)" }}>
                        esta cuenta
                      </span>
                    )}
                  </div>
                </td>
                <td style={tdStyle}>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    {m.rol === "owner" ? <Crown size={13} color="var(--accent)" /> : <Shield size={13} color="var(--text-muted)" />}
                    {ROL_LABEL[m.rol] ?? m.rol}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Invitaciones pendientes ──────────────────────────────────── */}
      <div style={cardStyle}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", borderBottom: "1px solid var(--border-subtle)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Clock size={15} color="var(--text-muted)" />
            <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)" }}>
              Invitaciones pendientes ({pendientes.length})
            </span>
          </div>
          <button 
            onClick={() => setShowInviteModal(true)}
            style={{ 
              display: "flex", alignItems: "center", gap: "6px", 
              background: "var(--accent)", color: "white", 
              border: "none", borderRadius: "8px", 
              padding: "6px 12px", fontSize: "12px", 
              fontWeight: 600, cursor: "pointer",
            }}
          >
            <LinkIcon size={14} /> Generar Link
          </button>
        </div>
        
        {pendientes.length === 0 ? (
          <div style={{ padding: "32px", textAlign: "center", color: "var(--text-muted)", fontSize: "13px" }}>
            No hay invitaciones pendientes. Genera un link haciendo clic en el botón superior.
          </div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={thStyle}>Correo / Token</th>
                <th style={thStyle}>Rol</th>
                <th style={thStyle}>Expira</th>
                <th style={thStyle}></th>
              </tr>
            </thead>
            <tbody>
              {pendientes.map((p) => (
                <tr key={p.id}>
                  <td style={tdStyle}>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <Mail size={12} color="var(--text-muted)" /> {p.email || "(Enlace genérico)"}
                    </div>
                  </td>
                  <td style={tdStyle}>{ROL_LABEL[p.rol] ?? p.rol}</td>
                  <td style={{ ...tdStyle, color: "var(--text-secondary)", fontSize: "12px" }}>
                    {p.expiresAt ? new Date(p.expiresAt).toLocaleDateString("es-CL") : "—"}
                  </td>
                  <td style={{ ...tdStyle, textAlign: "right" }}>
                    <button
                      onClick={() => void revocar(p.id)}
                      disabled={revocando === p.id}
                      style={{
                        display: "inline-flex", alignItems: "center", gap: "4px",
                        background: "transparent", border: "1px solid var(--border-default)",
                        color: "#e74c3c", borderRadius: "6px", padding: "4px 10px",
                        fontSize: "11px", fontWeight: 600, cursor: revocando === p.id ? "not-allowed" : "pointer",
                        opacity: revocando === p.id ? 0.6 : 1,
                      }}
                    >
                      <X size={12} />
                      {revocando === p.id ? "Revocando…" : "Revocar"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Modal Invitar ────────────────────────────────────────────── */}
      {showInviteModal && (
        <div style={{
          position: "fixed", top: 0, left: 0, right: 0, bottom: 0, 
          background: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)",
          display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100
        }}>
          <div style={{
            background: "var(--bg-surface)", width: "100%", maxWidth: "420px",
            borderRadius: "16px", padding: "24px", border: "1px solid var(--border-subtle)",
            boxShadow: "0 20px 40px rgba(0,0,0,0.2)"
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h2 style={{ margin: 0, fontSize: "18px", color: "var(--text-primary)" }}>Generar Invitación</h2>
              <button 
                onClick={() => setShowInviteModal(false)}
                style={{ background: "transparent", border: "none", color: "var(--text-muted)", cursor: "pointer" }}
              >
                <X size={20} />
              </button>
            </div>
            
            <div style={{ marginBottom: "16px" }}>
              <label style={{ display: "block", fontSize: "12px", color: "var(--text-secondary)", marginBottom: "6px" }}>Rol</label>
              <select 
                value={inviteRole}
                onChange={e => setInviteRole(e.target.value)}
                style={{
                  width: "100%", padding: "10px", borderRadius: "8px",
                  background: "var(--bg-base)", border: "1px solid var(--border-subtle)",
                  color: "var(--text-primary)", outline: "none"
                }}
              >
                <option value="editor">Editor (Puede crear y modificar proyectos)</option>
                <option value="lector">Lector (Solo visualización)</option>
              </select>
            </div>

            <div style={{ marginBottom: "20px" }}>
              <label style={{ display: "block", fontSize: "12px", color: "var(--text-secondary)", marginBottom: "6px" }}>Correo Electrónico (Opcional)</label>
              <input 
                type="email"
                placeholder="ejemplo@correo.com"
                value={inviteEmail}
                onChange={e => setInviteEmail(e.target.value)}
                style={{
                  width: "100%", padding: "10px", borderRadius: "8px",
                  background: "var(--bg-base)", border: "1px solid var(--border-subtle)",
                  color: "var(--text-primary)", outline: "none"
                }}
              />
            </div>

            {!generatedLink ? (
              <button 
                onClick={handleGenerateInvite}
                disabled={generatingInvite}
                style={{
                  width: "100%", padding: "12px", borderRadius: "8px",
                  background: "var(--accent)", color: "white", border: "none",
                  fontWeight: 600, cursor: generatingInvite ? "not-allowed" : "pointer",
                  opacity: generatingInvite ? 0.7 : 1
                }}
              >
                {generatingInvite ? "Generando..." : "Crear Link de Invitación"}
              </button>
            ) : (
              <div style={{
                background: "var(--bg-elevated)", padding: "12px", borderRadius: "8px",
                border: "1px dashed var(--border-default)"
              }}>
                <div style={{ fontSize: "11px", color: "var(--text-secondary)", marginBottom: "8px" }}>Enlace generado (Expira en 7 días):</div>
                <div style={{ display: "flex", gap: "8px" }}>
                  <input 
                    readOnly
                    value={generatedLink}
                    style={{
                      flex: 1, padding: "8px", borderRadius: "4px", fontSize: "12px",
                      background: "var(--bg-base)", border: "1px solid var(--border-subtle)",
                      color: "var(--text-primary)"
                    }}
                  />
                  <button 
                    onClick={copyToClipboard}
                    style={{
                      padding: "0 12px", background: "var(--accent)", color: "white",
                      border: "none", borderRadius: "4px", cursor: "pointer",
                      display: "flex", alignItems: "center", justifyContent: "center"
                    }}
                  >
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
