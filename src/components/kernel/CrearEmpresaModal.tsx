"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  X,
  Building2,
  FileText,
  Briefcase,
  Loader2,
  CheckCircle,
} from "lucide-react";
import type { EmpresaDatos } from "@/types/organizacion";

interface CrearEmpresaModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (datos: EmpresaDatos) => Promise<void>;
}

/** Formatea RUT chileno: 12345678 → 12.345.678 */
function formatearRut(valor: string): string {
  const limpio = valor.replace(/[^0-9kK]/g, "").toUpperCase();
  if (limpio.length <= 1) return limpio;
  const cuerpo = limpio.slice(0, -1);
  const dv = limpio.slice(-1);
  const formateado = cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${formateado}-${dv}`;
}

export default function CrearEmpresaModal({
  open,
  onClose,
  onCreate,
}: CrearEmpresaModalProps) {
  const [nombre, setNombre] = useState("");
  const [rut, setRut] = useState("");
  const [razonSocial, setRazonSocial] = useState("");
  const [giro, setGiro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [exito, setExito] = useState(false);
  const [error, setError] = useState("");
  const primerInputRef = useRef<HTMLInputElement>(null);

  // Reset al abrir
  useEffect(() => {
    if (open) {
      setNombre("");
      setRut("");
      setRazonSocial("");
      setGiro("");
      setError("");
      setExito(false);
      setTimeout(() => primerInputRef.current?.focus(), 80);
    }
  }, [open]);

  // Cerrar con Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  const handleRutChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setRut(formatearRut(e.target.value));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) {
      setError("El nombre del workspace es obligatorio.");
      return;
    }

    setEnviando(true);
    setError("");
    try {
      await onCreate({
        nombre: nombre.trim(),
        ...(rut ? { rut } : {}),
        ...(razonSocial.trim() ? { razonSocial: razonSocial.trim() } : {}),
        ...(giro.trim() ? { giro: giro.trim() } : {}),
      });
      setExito(true);
      setTimeout(() => onClose(), 1200);
    } catch {
      setError("No se pudo crear el workspace. Intenta nuevamente.");
    } finally {
      setEnviando(false);
    }
  };

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 200,
          background: "rgba(15,23,42,0.55)",
          backdropFilter: "blur(4px)",
          animation: "fadeIn 0.15s ease",
        }}
      />

      {/* Modal */}
      <div
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 201,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "16px",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: "440px",
            background: "#fff",
            borderRadius: "18px",
            boxShadow:
              "0 24px 64px rgba(15,23,42,0.18), 0 4px 16px rgba(15,23,42,0.08)",
            overflow: "hidden",
            animation: "slideUp 0.2s cubic-bezier(0.34,1.56,0.64,1)",
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: "20px 24px 16px",
              background: "linear-gradient(135deg, #1E3A8A 0%, #2D6BE4 100%)",
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "space-between",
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
                <Building2 size={20} color="#fff" />
                <span
                  style={{
                    fontSize: "16px",
                    fontWeight: 800,
                    color: "#fff",
                    letterSpacing: "-0.02em",
                  }}
                >
                  Nuevo Workspace de Empresa
                </span>
              </div>
              <p
                style={{
                  fontSize: "11.5px",
                  color: "rgba(255,255,255,0.7)",
                  margin: 0,
                  lineHeight: 1.4,
                }}
              >
                El RUT es opcional. Puedes agregar tu empresa sin tener una
                sociedad constituida.
              </p>
            </div>
            <button
              onClick={onClose}
              style={{
                background: "rgba(255,255,255,0.15)",
                border: "none",
                borderRadius: "8px",
                cursor: "pointer",
                padding: "6px",
                color: "#fff",
                flexShrink: 0,
                marginLeft: "12px",
              }}
            >
              <X size={14} />
            </button>
          </div>

          {/* Body */}
          <form onSubmit={handleSubmit} style={{ padding: "24px" }}>
            {exito ? (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "12px",
                  padding: "20px 0",
                  color: "#16A34A",
                }}
              >
                <CheckCircle size={40} />
                <span style={{ fontSize: "14px", fontWeight: 700 }}>
                  ¡Workspace creado!
                </span>
                <span style={{ fontSize: "12px", color: "#6B7280" }}>
                  Cambiando al nuevo espacio...
                </span>
              </div>
            ) : (
              <>
                {/* Nombre — obligatorio */}
                <InputField
                  ref={primerInputRef}
                  id="ws-nombre"
                  label="Nombre del workspace *"
                  placeholder="Ej: Constructora Alfa, Ingeniería Beta..."
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  icon={<Briefcase size={14} color="#94A3B8" />}
                />

                {/* RUT — opcional */}
                <InputField
                  id="ws-rut"
                  label="RUT empresa (opcional)"
                  placeholder="Ej: 76.543.210-K"
                  value={rut}
                  onChange={handleRutChange}
                  icon={<FileText size={14} color="#94A3B8" />}
                  hint="Sin RUT igual puedes usar todas las funciones."
                />

                {/* Razón Social — opcional */}
                <InputField
                  id="ws-razon"
                  label="Razón social (opcional)"
                  placeholder="Ej: Constructora Alfa SpA"
                  value={razonSocial}
                  onChange={(e) => setRazonSocial(e.target.value)}
                  icon={<Building2 size={14} color="#94A3B8" />}
                />

                {/* Giro — opcional */}
                <InputField
                  id="ws-giro"
                  label="Giro / Rubro (opcional)"
                  placeholder="Ej: Construcción de edificios"
                  value={giro}
                  onChange={(e) => setGiro(e.target.value)}
                  icon={<FileText size={14} color="#94A3B8" />}
                  marginBottom="0"
                />

                {error && (
                  <div
                    style={{
                      marginTop: "12px",
                      padding: "8px 12px",
                      borderRadius: "8px",
                      background: "#FEF2F2",
                      color: "#DC2626",
                      fontSize: "12px",
                      fontWeight: 500,
                    }}
                  >
                    {error}
                  </div>
                )}

                {/* Acciones */}
                <div
                  style={{ display: "flex", gap: "10px", marginTop: "20px" }}
                >
                  <button
                    type="button"
                    onClick={onClose}
                    style={{
                      flex: 1,
                      padding: "10px",
                      borderRadius: "10px",
                      border: "1px solid #E2E8F0",
                      background: "transparent",
                      color: "#64748B",
                      fontSize: "13px",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={enviando}
                    style={{
                      flex: 2,
                      padding: "10px",
                      borderRadius: "10px",
                      border: "none",
                      background: enviando
                        ? "#94A3B8"
                        : "linear-gradient(135deg, #2D6BE4 0%, #1A4FC4 100%)",
                      color: "#fff",
                      fontSize: "13px",
                      fontWeight: 700,
                      cursor: enviando ? "not-allowed" : "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "8px",
                    }}
                  >
                    {enviando ? (
                      <>
                        <Loader2
                          size={14}
                          style={{ animation: "spin 1s linear infinite" }}
                        />{" "}
                        Creando...
                      </>
                    ) : (
                      "Crear workspace"
                    )}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      </div>

      <style>{`
        @keyframes fadeIn  { from { opacity: 0 } to { opacity: 1 } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(20px) scale(0.97) } to { opacity: 1; transform: translateY(0) scale(1) } }
        @keyframes spin    { to { transform: rotate(360deg) } }
      `}</style>
    </>
  );
}

// ── Campo de formulario reutilizable ──────────────────────────────────────────
interface InputFieldProps {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  icon?: React.ReactNode;
  hint?: string;
  marginBottom?: string;
}

const InputField = React.forwardRef<HTMLInputElement, InputFieldProps>(
  (
    {
      id,
      label,
      placeholder,
      value,
      onChange,
      icon,
      hint,
      marginBottom = "14px",
    },
    ref,
  ) => (
    <div style={{ marginBottom }}>
      <label
        htmlFor={id}
        style={{
          display: "block",
          fontSize: "11.5px",
          fontWeight: 700,
          color: "#374151",
          marginBottom: "5px",
          letterSpacing: "0.01em",
        }}
      >
        {label}
      </label>
      <div style={{ position: "relative" }}>
        {icon && (
          <div
            style={{
              position: "absolute",
              left: "10px",
              top: "50%",
              transform: "translateY(-50%)",
              pointerEvents: "none",
            }}
          >
            {icon}
          </div>
        )}
        <input
          ref={ref}
          id={id}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          style={{
            width: "100%",
            padding: icon ? "9px 12px 9px 30px" : "9px 12px",
            borderRadius: "9px",
            border: "1.5px solid #E2E8F0",
            fontSize: "13px",
            color: "#1E293B",
            background: "#F8FAFC",
            outline: "none",
            boxSizing: "border-box",
            transition: "border-color 0.15s",
          }}
          onFocus={(e) => (e.target.style.borderColor = "#2D6BE4")}
          onBlur={(e) => (e.target.style.borderColor = "#E2E8F0")}
        />
      </div>
      {hint && (
        <p style={{ margin: "4px 0 0", fontSize: "11px", color: "#94A3B8" }}>
          {hint}
        </p>
      )}
    </div>
  ),
);
InputField.displayName = "InputField";
