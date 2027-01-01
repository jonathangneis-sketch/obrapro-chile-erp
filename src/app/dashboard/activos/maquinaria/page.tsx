"use client";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { contieneTexto } from "@/lib/utils/contieneTexto";
import { PantallaError } from "@/components/ui/PantallaError";
import { diasHastaFecha, fechaISOLocal, fechaISOLocalMasDias, formatFechaCL } from "@/lib/utils/fechaChile";
import { toast } from "sonner";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { activosRepository } from "@/lib/repositories/ActivosRepository";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import {
  Plus,
  Search,
  Truck,
  Settings,
  AlertOctagon,
  CheckCircle2,
} from "lucide-react";

// Tipos consolidados en @/types/activos (07-ago-2026) — ver la nota en ese
// archivo sobre por qué existía una definición distinta en `traslados`.
import { datosPropiedad, type Maquinaria, type MaquinariaInput } from "@/types/activos";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";

export default function MaquinariaPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<Maquinaria[]>([]);
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [reintento, setReintento] = useState(0);
  const orgId = sesion?.organizationId;
  const isGuest = esSesionInvitada(user);
  const claveCarga = !isGuest && orgId ? `${orgId}:${reintento}` : null;
  const loading = claveCarga !== null && cargadoPara !== claveCarga;
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [precioHoraTxt, setPrecioHoraTxt] = useState("");

  const [formData, setFormData] = useState<MaquinariaInput>({
    patente: "",
    marcaModelo: "",
    tipo: "Vehículo Liviano",
    ultimaMantencion: fechaISOLocal(),
    proximaMantencion: fechaISOLocalMasDias(180), // 6 meses
    estado: "Operativo",
    propiedad: "propia",
  });

  useEffect(() => {
    if (!claveCarga || !orgId) return;
    let cancelado = false;

    const fetchData = async () => {
      try {
        const docs = await activosRepository.listMaquinaria(orgId);
        docs.sort(
          (a, b) =>
            new Date(a.proximaMantencion).getTime() -
            new Date(b.proximaMantencion).getTime(),
        );
        if (!cancelado) {
          setErrorCarga(null);
          setItems(docs);
        }
      } catch (error) {
        console.error("Error fetching maquinaria", error);
        if (!cancelado) {
          setErrorCarga(
            mensajeErrorUsuario(error, "No se pudo cargar la flota."),
          );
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
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;
    const patente = formData.patente.trim().toUpperCase();
    if (!patente) {
      toast.error("Indica la patente del equipo.");
      return;
    }
    // Patente única por organización: dos fichas del mismo equipo duplican su
    // historial de mantenciones y su disponibilidad.
    if (items.some((m) => (m.patente ?? "").trim().toUpperCase() === patente)) {
      toast.error(`Ya existe un equipo con la patente ${patente}.`);
      return;
    }

    const precioHora =
      precioHoraTxt.trim() === "" ? undefined : Number(precioHoraTxt.replace(",", "."));
    if (precioHora !== undefined && (!Number.isFinite(precioHora) || precioHora < 0)) {
      toast.error("La tarifa por hora no es válida.");
      return;
    }

    setSaving(true);
    try {
      const newDoc = await activosRepository.saveMaquinaria(
        sesion.organizationId,
        { ...formData, ...datosPropiedad(formData), patente, precioHora: precioHora !== undefined ? Math.round(precioHora) : undefined },
      );
      setPrecioHoraTxt("");
      setItems([{ ...newDoc } as Maquinaria, ...items]);
      setShowForm(false);
      setFormData({
        patente: "",
        marcaModelo: "",
        tipo: "Vehículo Liviano",
        ultimaMantencion: fechaISOLocal(),
        proximaMantencion: fechaISOLocalMasDias(180),
        estado: "Operativo",
        propiedad: "propia",
      });
    } catch (error) {
      console.error("Error guardando maquinaria", error);
      toast.error(mensajeErrorUsuario(error, "No se pudo guardar la máquina."));
    } finally {
      setSaving(false);
    }
  };

  const updateEstado = async (
    id: string,
    nuevoEstado: "Operativo" | "En Taller" | "Dado de Baja",
  ) => {
    if (!sesion?.organizationId) return;
    try {
      await activosRepository.updateMaquinariaEstado(id, nuevoEstado);
      setItems(
        items.map((it) => (it.id === id ? { ...it, estado: nuevoEstado } : it)),
      );
    } catch (error) {
      console.error("Error actualizando", error);
      toast.error(mensajeErrorUsuario(error, "No se pudo cambiar el estado de la máquina. El estado no cambió."));
    }
  };

  const filteredItems = items.filter(
    (it) =>
      contieneTexto(it.patente, search.toLowerCase()) ||
      contieneTexto(it.marcaModelo, search.toLowerCase()),
  );

  const inputStyle = {
    width: "100%",
    padding: "8px 16px",
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    borderRadius: "6px",
    color: "var(--text-primary)",
    fontSize: "var(--tipo-caption)",
    outline: "none",
  };

  const labelStyle = {
    display: "block",
    marginBottom: "8px",
    fontSize: "var(--tipo-caption)",
    fontWeight: 600,
    color: "var(--text-secondary)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
  };

  if (errorCarga) {
    return (
      <PantallaError
        titulo="No pudimos cargar la flota"
        mensaje={errorCarga}
        onReintentar={() => setReintento((n) => n + 1)}
      />
    );
  }

  if (loading) {
    return (
      <div
        style={{
          padding: "96px 24px",
          background: "transparent",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <p style={{ color: "var(--text-muted)", fontSize: "var(--tipo-cuerpo)" }}>
          Cargando parque automotriz...
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8" style={{ background: "transparent" }}>
      <EncabezadoPagina
        seccion="Activos y maquinaria"
        icono={Truck}
        titulo="Maquinarias y vehículos"
        descripcion="Control de flota, estados operativos y vencimientos de mantenciones preventivas."
        acciones={
          <button
            onClick={() => setShowForm(!showForm)}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              background: "var(--primary)",
              color: "var(--text-inverse)",
              border: "none",
              padding: "8px 16px",
              fontSize: "var(--tipo-caption)",
              fontWeight: 600,
              cursor: "pointer",
              height: "36px",
            }}
          >
            <Plus size={16} aria-hidden />
            Ingresar Activo
          </button>
        }
      />

      <div className="mb-6 w-full @md:w-72" style={{ position: "relative" }}>
        <Search
          aria-hidden
          size={14}
          color="var(--text-muted)"
          style={{ position: "absolute", left: "10px", top: "10px" }}
        />
        <input aria-label="Buscar patente o modelo..."
          type="text"
          placeholder="Buscar patente o modelo..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ ...inputStyle, paddingLeft: "32px" }}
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
              fontSize: "var(--tipo-cuerpo)",
              fontWeight: 600,
              color: "var(--text-primary)",
              margin: "0 0 24px 0",
            }}
          >
            Registro de Vehículo o Maquinaria
          </h2>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))",
              gap: "24px",
              marginBottom: "24px",
            }}
          >
            <div>
              <label htmlFor="maquinaria-patente-ppu" style={labelStyle}>Patente / PPU</label>
              <input id="maquinaria-patente-ppu"
                type="text"
                name="patente"
                value={formData.patente}
                onChange={handleChange}
                style={inputStyle}
                required
                placeholder="Ej. ABCD-12"
              />
            </div>
            <div className="@xl:col-span-2">
              <label htmlFor="maquinaria-marca-y-modelo" style={labelStyle}>Marca y Modelo</label>
              <input id="maquinaria-marca-y-modelo"
                type="text"
                name="marcaModelo"
                value={formData.marcaModelo}
                onChange={handleChange}
                style={inputStyle}
                required
              />
            </div>
            <div>
              <label htmlFor="maquinaria-tipo-de-activo" style={labelStyle}>Tipo de Activo</label>
              <select id="maquinaria-tipo-de-activo"
                name="tipo"
                value={formData.tipo}
                onChange={handleChange}
                style={inputStyle}
                required
              >
                <option value="Vehículo Liviano">
                  Vehículo Liviano (Camioneta)
                </option>
                <option value="Maquinaria Pesada">Maquinaria Pesada</option>
                <option value="Herramienta Mayor">
                  Herramienta Mayor (Generador, etc)
                </option>
              </select>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))",
              gap: "24px",
              marginBottom: "24px",
            }}
          >
            <div>
              <label htmlFor="maquinaria-ultima-mantencion" style={labelStyle}>Última Mantención</label>
              <input id="maquinaria-ultima-mantencion"
                type="date"
                name="ultimaMantencion"
                value={formData.ultimaMantencion}
                onChange={handleChange}
                style={inputStyle}
                required
              />
            </div>
            <div>
              <label htmlFor="maquinaria-proxima-mantencion" style={labelStyle}>Próxima Mantención</label>
              <input id="maquinaria-proxima-mantencion"
                type="date"
                name="proximaMantencion"
                value={formData.proximaMantencion}
                onChange={handleChange}
                style={inputStyle}
                required
              />
            </div>
            <div>
              <label htmlFor="maquinaria-tarifa-por-hora-neto-clp-opcional" style={labelStyle}>Tarifa por hora, neto CLP (opcional)</label>
              <input id="maquinaria-tarifa-por-hora-neto-clp-opcional"
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                value={precioHoraTxt}
                onChange={(e) => setPrecioHoraTxt(e.target.value)}
                style={inputStyle}
              />
            </div>
            <div>
              <label htmlFor="maquinaria-estado-operativo" style={labelStyle}>Estado Operativo</label>
              <select id="maquinaria-estado-operativo"
                name="estado"
                value={formData.estado}
                onChange={handleChange}
                style={inputStyle}
                required
              >
                <option value="Operativo">Operativo (En Obra)</option>
                <option value="En Taller">
                  En Taller (Mantención/Reparación)
                </option>
                <option value="Dado de Baja">Dado de Baja</option>
              </select>
            </div>
            <div>
              <label htmlFor="maquinaria-propiedad" style={labelStyle}>Propiedad</label>
              <select id="maquinaria-propiedad"
                name="propiedad"
                value={formData.propiedad}
                onChange={handleChange}
                style={inputStyle}
              >
                <option value="propia">Propia</option>
                <option value="arrendada">Arrendada</option>
              </select>
            </div>
            {formData.propiedad === "arrendada" && (
              <>
                <div>
                  <label htmlFor="maquinaria-arrendador" style={labelStyle}>Arrendador (opcional)</label>
                  <input id="maquinaria-arrendador"
                    type="text"
                    name="arrendador"
                    value={formData.arrendador ?? ""}
                    onChange={handleChange}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="maquinaria-devolucion" style={labelStyle}>Fecha de devolución (opcional)</label>
                  <input id="maquinaria-devolucion"
                    type="date"
                    name="fechaDevolucion"
                    value={formData.fechaDevolucion ?? ""}
                    onChange={handleChange}
                    style={inputStyle}
                  />
                </div>
              </>
            )}
          </div>

          <div
            style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: "16px" }}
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
                color: "var(--text-inverse)",
                border: "none",
                borderRadius: "6px",
                padding: "8px 16px",
                fontSize: "var(--tipo-caption)",
                fontWeight: 600,
                cursor: saving ? "not-allowed" : "pointer",
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving ? "Registrando..." : "Guardar Activo"}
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
          <Truck
            aria-hidden
            size={32}
            color="var(--text-muted)"
            style={{ margin: "0 auto 16px" }}
          />
          <p
            style={{ color: "var(--text-muted)", fontSize: "var(--tipo-caption)", margin: 0 }}
          >
            No hay flota registrada en la empresa.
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
              <table style={{ width: "100%", minWidth: 860, borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "var(--bg-elevated)" }}>
                    {[
                      "Patente",
                      "Vehículo / Marca",
                      "Tipo",
                      "Propiedad",
                      "Próxima Mantención",
                      "Estado Actual",
                      "Cambiar Estado",
                    ].map((h) => (
                      <th
                        key={h}
                        style={{
                          padding: "8px 16px",
                          textAlign: "left",
                          fontSize: "var(--tipo-caption)",
                          fontWeight: 900,
                          fontFamily: "var(--font-mono)",
                          color: "var(--text-muted)",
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
                  {filteredItems.map((item, i) => {
                    const diasFaltantes = diasHastaFecha(item.proximaMantencion) ?? 0;
                    const alertaMantencion = diasFaltantes <= 15;
  
                    return (
                      <tr
                        key={item.id}
                        style={{
                          borderTop: "1px solid var(--border-subtle)",
                          background:
                            alertaMantencion && item.estado === "Operativo"
                              ? "color-mix(in srgb, var(--status-warning) 5%, transparent)"
                              : i % 2 === 0
                                ? "var(--bg-elevated)"
                                : "var(--bg-surface)",
                          opacity: item.estado === "Dado de Baja" ? 0.5 : 1,
                        }}
                      >
                        <td
                          style={{
                            padding: "8px 16px",
                            fontSize: "var(--tipo-caption)",
                            color: "var(--text-primary)",
                            fontWeight: 700,
                            fontFamily: "monospace",
                            letterSpacing: "1px",
                            whiteSpace: "nowrap",
                          }}
                        >
                          <span
                            style={{
                              border: "1px solid var(--border-default)",
                              background: "var(--bg-base)",
                              padding: "2.0px 8px",
                              borderRadius: "4px",
                            }}
                          >
                            {(item.patente ?? "Sin patente").toUpperCase()}
                          </span>
                        </td>
                        <td
                          style={{
                            padding: "8px 16px",
                            fontSize: "var(--tipo-caption)",
                            color: "var(--text-primary)",
                            fontWeight: 600,
                          }}
                        >
                          {item.marcaModelo}
                        </td>
                        <td
                          style={{
                            padding: "8px 16px",
                            fontSize: "var(--tipo-caption)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {item.tipo}
                        </td>
                        <td
                          style={{
                            padding: "8px 16px",
                            fontSize: "var(--tipo-caption)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {item.propiedad === "arrendada"
                            ? "Arrendada"
                            : item.propiedad === "propia"
                              ? "Propia"
                              : "Sin registro"}
                          {item.arrendador && <div>{item.arrendador}</div>}
                          {item.fechaDevolucion && (
                            <div>Devolver: {formatFechaCL(item.fechaDevolucion)}</div>
                          )}
                        </td>
                        <td style={{ padding: "8px 16px" }}>
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: "8px",
                            }}
                          >
                            <span
                              style={{
                                fontSize: "var(--tipo-caption)",
                                color: "var(--text-primary)",
                                fontWeight: alertaMantencion ? 700 : 400,
                              }}
                            >
                              {formatFechaCL(item.proximaMantencion)}
                            </span>
                            {alertaMantencion && item.estado === "Operativo" && (
                              <span
                                style={{
                                  fontSize: "var(--tipo-caption)",
                                  color: "var(--status-error)",
                                  fontWeight: 700,
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "8px",
                                }}
                              >
                                <AlertOctagon size={10} aria-hidden /> Mantención Urgente
                              </span>
                            )}
                          </div>
                        </td>
                        <td style={{ padding: "8px 16px" }}>
                          {item.estado === "Operativo" && (
                            <span
                              style={{
                                padding: "4.0px 8px",
                                background: "color-mix(in srgb, var(--status-success) 10%, transparent)",
                                color: "var(--status-success)",
                                borderRadius: "4px",
                                fontSize: "var(--tipo-caption)",
                                fontWeight: 700,
                                textTransform: "uppercase",
                              }}
                            >
                              <CheckCircle2
                                aria-hidden
                                size={10}
                                style={{
                                  display: "inline",
                                  marginBottom: "-2.0px",
                                }}
                              />{" "}
                              Operativo
                            </span>
                          )}
                          {item.estado === "En Taller" && (
                            <span
                              style={{
                                padding: "4.0px 8px",
                                background: "color-mix(in srgb, var(--status-warning) 10%, transparent)",
                                color: "var(--status-warning)",
                                borderRadius: "4px",
                                fontSize: "var(--tipo-caption)",
                                fontWeight: 700,
                                textTransform: "uppercase",
                              }}
                            >
                              <Settings
                                aria-hidden
                                size={10}
                                style={{
                                  display: "inline",
                                  marginBottom: "-2.0px",
                                }}
                              />{" "}
                              En Taller
                            </span>
                          )}
                          {item.estado === "Dado de Baja" && (
                            <span
                              style={{
                                padding: "4.0px 8px",
                                background: "var(--bg-elevated)",
                                color: "var(--text-muted)",
                                borderRadius: "4px",
                                fontSize: "var(--tipo-caption)",
                                fontWeight: 700,
                                textTransform: "uppercase",
                                border: "1px solid var(--border-subtle)",
                              }}
                            >
                              Dado de Baja
                            </span>
                          )}
                        </td>
                        <td style={{ padding: "8px 16px" }}>
                          {item.estado === "Operativo" && (
                            <button
                              onClick={() => updateEstado(item.id, "En Taller")}
                              style={{
                                background: "transparent",
                                border: "1px solid var(--status-warning)",
                                color: "var(--status-warning)",
                                borderRadius: "4px",
                                padding: "4.0px 8px",
                                fontSize: "var(--tipo-caption)",
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                            >
                              Enviar a Taller
                            </button>
                          )}
                          {item.estado === "En Taller" && (
                            <button
                              onClick={() => updateEstado(item.id, "Operativo")}
                              style={{
                                background: "transparent",
                                border: "1px solid var(--status-success)",
                                color: "var(--status-success)",
                                borderRadius: "4px",
                                padding: "4.0px 8px",
                                fontSize: "var(--tipo-caption)",
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                            >
                              Dar Alta (Operativo)
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}
    </div>
  );
}
