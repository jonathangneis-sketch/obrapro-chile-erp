"use client";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { PantallaError } from "@/components/ui/PantallaError";
import { toast } from "sonner";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import { esFechaVencida, formatFechaCL } from "@/lib/utils/fechaChile";
import {
  Plus,
  FileText,
  Calendar,
  ExternalLink,
  FileArchive,
} from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";

interface DocumentoEmpresa {
  id: string;
  nombre: string;
  tipo: string;
  fechaEmision: string;
  fechaVencimiento: string;
  archivoURL: string;
}

export default function DocumentosEmpresaPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<DocumentoEmpresa[]>([]);
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [reintento, setReintento] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<Omit<DocumentoEmpresa, "id">>({
    nombre: "",
    tipo: "Escritura Constitucion",
    fechaEmision: "",
    fechaVencimiento: "",
    archivoURL: "",
  });
  const [saving, setSaving] = useState(false);

  const orgId = sesion?.organizationId;
  const isGuest = esSesionInvitada(user);
  const claveCarga = !isGuest && orgId ? `${orgId}:${reintento}` : null;
  const loading = claveCarga !== null && cargadoPara !== claveCarga;

  useEffect(() => {
    if (!claveCarga || !orgId) return;
    let cancelado = false;

    const fetchData = async () => {
      try {
        const data = await organizacionRepository.listDocumentos(orgId);
        if (!cancelado) {
          setErrorCarga(null);
          setItems(data as DocumentoEmpresa[]);
        }
      } catch (error) {
        console.error("Error fetching documentos:", error);
        if (!cancelado) {
          setErrorCarga(
            mensajeErrorUsuario(error, "No se pudo cargar los documentos de la empresa."),
          );
          setItems([]);
        }
      } finally {
        if (!cancelado) {
          setCargadoPara(claveCarga);
        }
      }
    };
    void fetchData();
    return () => {
      cancelado = true;
    };
  }, [claveCarga, orgId]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;

    if (!formData.nombre.trim()) {
      toast.error("Ingresa el nombre del documento.");
      return;
    }
    if (!esUrlSegura(formData.archivoURL.trim())) {
      toast.error("El enlace al archivo debe comenzar con http:// o https://.");
      return;
    }
    if (
      formData.fechaEmision &&
      formData.fechaVencimiento &&
      formData.fechaVencimiento < formData.fechaEmision
    ) {
      toast.error("La fecha de vencimiento no puede ser anterior a la de emisión.");
      return;
    }

    setSaving(true);
    try {
      const newDoc = await organizacionRepository.saveDocumento(
        sesion.organizationId,
        formData,
      );
      setItems([newDoc as DocumentoEmpresa, ...items]);
      setShowForm(false);
      toast.success("Documento agregado.");
      setFormData({
        nombre: "",
        tipo: "Escritura Constitucion",
        fechaEmision: "",
        fechaVencimiento: "",
        archivoURL: "",
      });
    } catch (error) {
      console.error("Error añadiendo documento:", error);
      toast.error(mensajeErrorUsuario(error, "No se pudo agregar el documento."));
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
    fontSize: "var(--tipo-caption)",
    outline: "none",
  };

  const labelStyle = {
    display: "block",
    marginBottom: "6px",
    fontSize: "var(--tipo-caption)",
    fontWeight: 600,
    color: "var(--text-secondary)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
  };

  if (errorCarga) {
    return (
      <PantallaError
        titulo="No pudimos cargar los documentos de la empresa"
        mensaje={errorCarga}
        onReintentar={() => setReintento((n) => n + 1)}
      />
    );
  }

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
        <p style={{ color: "var(--text-muted)", fontSize: "var(--tipo-cuerpo)" }}>
          Cargando documentos...
        </p>
      </div>
    );
  }

  // Un documento que vence HOY todavía no está vencido; y una fecha YYYY-MM-DD no
  // se interpreta como UTC (corría un día).
  const isVencido = (fechaString: string) => esFechaVencida(fechaString);

  // Solo enlaces http(s): el formulario aceptaba `javascript:` y se pintaba como
  // <a href> clicable.
  const esUrlSegura = (valor: string) => {
    try {
      const u = new URL(valor);
      return u.protocol === "http:" || u.protocol === "https:";
    } catch {
      return false;
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
      <EncabezadoPagina
        seccion="Empresa"
        icono={FileArchive}
        titulo="Documentos corporativos"
        descripcion="Repositorio de escrituras, patentes y permisos de la empresa."
        acciones={
          <button
            onClick={() => setShowForm(!showForm)}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              background: "var(--primary)",
              color: "var(--bg-surface)",
              border: "none",
              borderRadius: "6px",
              padding: "8px 16px",
              fontSize: "var(--tipo-caption)",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <Plus size={16} aria-hidden />
            Subir Documento
          </button>
        }
      />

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
              fontSize: "var(--tipo-cuerpo)",
              fontWeight: 600,
              color: "var(--text-primary)",
              margin: "0 0 20px 0",
            }}
          >
            Añadir Nuevo Documento
          </h2>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))",
              gap: "20px",
              marginBottom: "20px",
            }}
          >
            <div style={{ gridColumn: "1 / -1" }}>
              <label htmlFor="documentos-nombre-del-documento" style={labelStyle}>Nombre del Documento</label>
              <input id="documentos-nombre-del-documento"
                type="text"
                name="nombre"
                value={formData.nombre}
                onChange={handleChange}
                style={inputStyle}
                required
                placeholder="ej. Patente Comercial 2024"
              />
            </div>
            <div>
              <label htmlFor="documentos-tipo-de-documento" style={labelStyle}>Tipo de Documento</label>
              <select id="documentos-tipo-de-documento"
                name="tipo"
                value={formData.tipo}
                onChange={handleChange}
                style={inputStyle}
                required
              >
                <option value="Escritura Constitucion">
                  Escritura de Constitución
                </option>
                <option value="Patente Comercial">Patente Comercial</option>
                <option value="Rut Empresa">Rol Único Tributario (SII)</option>
                <option value="Certificado Vigencia">
                  Certificado de Vigencia
                </option>
                <option value="Poder Representacion">
                  Poder de Representación
                </option>
                <option value="Balance">Balance General / Renta</option>
                <option value="Otro">Otro</option>
              </select>
            </div>
            <div>
              <label htmlFor="documentos-url-del-archivo-pdf-jpg-etc" style={labelStyle}>URL del Archivo (PDF, JPG, etc)</label>
              <input id="documentos-url-del-archivo-pdf-jpg-etc"
                type="url"
                name="archivoURL"
                value={formData.archivoURL}
                onChange={handleChange}
                style={inputStyle}
                placeholder="https://..."
                required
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
            <div>
              <label htmlFor="documentos-fecha-de-emision-opcional" style={labelStyle}>Fecha de Emisión (Opcional)</label>
              <input id="documentos-fecha-de-emision-opcional"
                type="date"
                name="fechaEmision"
                value={formData.fechaEmision}
                onChange={handleChange}
                style={inputStyle}
              />
            </div>
            <div>
              <label htmlFor="documentos-fecha-de-vencimiento-opcional" style={labelStyle}>Fecha de Vencimiento (Opcional)</label>
              <input id="documentos-fecha-de-vencimiento-opcional"
                type="date"
                name="fechaVencimiento"
                value={formData.fechaVencimiento}
                onChange={handleChange}
                style={inputStyle}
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
                fontSize: "var(--tipo-caption)",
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
                fontSize: "var(--tipo-caption)",
                fontWeight: 600,
                cursor: saving ? "not-allowed" : "pointer",
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving ? "Guardando..." : "Guardar Documento"}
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
          <FileArchive
            size={32}
            color="var(--text-muted)"
            style={{ margin: "0 auto 12px" }}
            aria-hidden
          />
          <p
            style={{ color: "var(--text-muted)", fontSize: "var(--tipo-caption)", margin: 0 }}
          >
            Sin registros todavía
          </p>
          <p
            style={{
              color: "var(--text-muted)",
              fontSize: "var(--tipo-caption)",
              marginTop: "4px",
            }}
          >
            Haz clic en “Subir Documento” para cargar escrituras o patentes.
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
                      "Documento",
                      "Tipo",
                      "Emisión",
                      "Vencimiento",
                      "Estado",
                      "Acción",
                    ].map((h) => (
                      <th
                        key={h}
                        style={{
                          padding: "10px 14px",
                          textAlign: "left",
                          fontFamily: "var(--font-mono)",
                          fontSize: "var(--tipo-caption)",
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
                          fontSize: "var(--tipo-caption)",
                          color: "var(--text-primary)",
                          fontWeight: 500,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                          }}
                        >
                          <FileText size={14} color="var(--primary)" aria-hidden />
                          {item.nombre}
                        </div>
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          fontSize: "var(--tipo-caption)",
                          color: "var(--text-secondary)",
                        }}
                      >
                        <span
                          style={{
                            background: "var(--bg-base)",
                            padding: "4px 8px",
                            borderRadius: "4px",
                            border: "1px solid var(--border-subtle)",
                            fontSize: "var(--tipo-caption)",
                          }}
                        >
                          {item.tipo}
                        </span>
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          fontSize: "var(--tipo-caption)",
                          color: "var(--text-secondary)",
                        }}
                      >
                        {formatFechaCL(item.fechaEmision, "-")}
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          fontSize: "var(--tipo-caption)",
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
                          <Calendar size={12} color="var(--text-muted)" aria-hidden />
                          {formatFechaCL(item.fechaVencimiento, "Indefinido")}
                        </div>
                      </td>
                      <td style={{ padding: "10px 14px", fontSize: "var(--tipo-caption)" }}>
                        {item.fechaVencimiento ? (
                          isVencido(item.fechaVencimiento) ? (
                            <span
                              style={{
                                color: "var(--status-error)",
                                fontWeight: 600,
                                fontSize: "var(--tipo-caption)",
                              }}
                            >
                              Vencido
                            </span>
                          ) : (
                            <span
                              style={{
                                color: "var(--status-success)",
                                fontWeight: 600,
                                fontSize: "var(--tipo-caption)",
                              }}
                            >
                              Vigente
                            </span>
                          )
                        ) : (
                          <span
                            style={{
                              color: "var(--text-muted)",
                              fontSize: "var(--tipo-caption)",
                            }}
                          >
                            N/A
                          </span>
                        )}
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          fontSize: "var(--tipo-caption)",
                          color: "var(--text-primary)",
                        }}
                      >
                        {esUrlSegura(item.archivoURL || "") ? (
                        <a
                          href={item.archivoURL}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            color: "var(--primary)",
                            textDecoration: "none",
                            fontWeight: 500,
                          }}
                        >
                          <ExternalLink size={12} aria-hidden />
                          Ver
                        </a>
                        ) : (
                          <span style={{ color: "var(--text-muted)", fontSize: "var(--tipo-caption)" }}>Sin enlace válido</span>
                        )}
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
