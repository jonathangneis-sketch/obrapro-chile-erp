"use client";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { contieneTexto } from "@/lib/utils/contieneTexto";
import { PantallaError } from "@/components/ui/PantallaError";
import { toast } from "sonner";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { activosRepository } from "@/lib/repositories/ActivosRepository";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { Plus, Search, Box, AlertTriangle } from "lucide-react";

// Tipos consolidados en @/types/activos (07-ago-2026). Antes cada página del
// módulo declaraba los suyos en línea: `maquinaria` tenía su `Maquinaria`
// completa y `traslados` una `MaquinariaLite` aparte, sin que una supiera de
// la otra. Ahora hay un solo contrato.
import type {
  ArticuloInventario,
  ArticuloInventarioInput,
} from "@/types/activos";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";

export default function InventarioPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<ArticuloInventario[]>([]);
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

  const [formData, setFormData] = useState<ArticuloInventarioInput>({
    codigo: "",
    descripcion: "",
    bodega: "Bodega Central",
    stockActual: 0,
    stockMinimo: 5,
    unidad: "Unidad",
  });

  useEffect(() => {
    if (!claveCarga || !orgId) return;
    let cancelado = false;

    const fetchData = async () => {
      try {
        const docs = await activosRepository.listInventario(orgId);
        docs.sort((a, b) =>
          (a.descripcion ?? "").localeCompare(b.descripcion ?? ""),
        );
        if (!cancelado) {
          setErrorCarga(null);
          setItems(docs);
        }
      } catch (error) {
        console.error("Error fetching inventario", error);
        if (!cancelado) {
          setErrorCarga(
            mensajeErrorUsuario(error, "No se pudo cargar el inventario."),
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
    setFormData((prev) => ({
      ...prev,
      [name]: name.includes("stock") ? Number(value) : value,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;

    setSaving(true);
    try {
      const newDoc = await activosRepository.saveInventario(
        sesion.organizationId,
        formData,
      );
      setItems(
        [{ ...newDoc } as ArticuloInventario, ...items].sort((a, b) =>
          (a.descripcion ?? "").localeCompare(b.descripcion ?? ""),
        ),
      );
      setShowForm(false);
      setFormData({
        codigo: "",
        descripcion: "",
        bodega: "Bodega Central",
        stockActual: 0,
        stockMinimo: 5,
        unidad: "Unidad",
      });
    } catch (error) {
      console.error("Error guardando articulo", error);
      toast.error(mensajeErrorUsuario(error, "No se pudo guardar el artículo."));
    } finally {
      setSaving(false);
    }
  };

  const adjustStock = async (id: string, delta: number) => {
    if (!sesion?.organizationId) return;
    const item = items.find((it) => it.id === id);
    if (!item) return;

    if (delta < 0 && item.stockActual <= 0) {
      toast.error("El artículo no tiene stock para descontar.");
      return;
    }

    // Se envía el DELTA y el repositorio lo aplica en una transacción que lee
    // el stock vigente, lo acota en 0 y devuelve el valor real resultante.
    try {
      const newStock = await activosRepository.ajustarStock(id, delta);
      setItems((prev) =>
        prev.map((it) =>
          it.id === id ? { ...it, stockActual: newStock } : it,
        ),
      );
    } catch (error) {
      console.error("Error actualizando stock", error);
      toast.error(mensajeErrorUsuario(error, "No se pudo ajustar el stock. El stock no cambió."));
    }
  };

  const filteredItems = items.filter(
    (it) =>
      contieneTexto(it.descripcion, search.toLowerCase()) ||
      contieneTexto(it.codigo, search.toLowerCase()),
  );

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
        titulo="No pudimos cargar el inventario"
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
          Cargando inventario de bodegas...
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8" style={{ background: "transparent" }}>
      <EncabezadoPagina
        seccion="Activos y maquinaria"
        icono={Box}
        titulo="Inventario y bodegas"
        descripcion="Control de stock de materiales, herramientas e insumos por recintos."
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
            Nuevo Artículo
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
        <input aria-label="Buscar por código o descripción..."
          type="text"
          placeholder="Buscar por código o descripción..."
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
              margin: "0 0 20px 0",
            }}
          >
            Registrar Insumo/Herramienta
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
              <label htmlFor="inventario-codigo-sku-interno" style={labelStyle}>Código (SKU interno)</label>
              <input id="inventario-codigo-sku-interno"
                type="text"
                name="codigo"
                value={formData.codigo}
                onChange={handleChange}
                style={inputStyle}
                required
                placeholder="Ej. MAT-001"
              />
            </div>
            <div className="@xl:col-span-2">
              <label htmlFor="inventario-descripcion-del-articulo" style={labelStyle}>Descripción del Artículo</label>
              <input id="inventario-descripcion-del-articulo"
                type="text"
                name="descripcion"
                value={formData.descripcion}
                onChange={handleChange}
                style={inputStyle}
                required
              />
            </div>
            <div>
              <label htmlFor="inventario-bodega-de-destino" style={labelStyle}>Bodega de Destino</label>
              <select id="inventario-bodega-de-destino"
                name="bodega"
                value={formData.bodega}
                onChange={handleChange}
                style={inputStyle}
                required
              >
                <option value="Bodega Central">Bodega Central (Oficina)</option>
                <option value="Bodega Proyecto A">Bodega Proyecto A</option>
                <option value="Bodega Proyecto B">Bodega Proyecto B</option>
              </select>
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
              <label htmlFor="inventario-unidad-de-medida" style={labelStyle}>Unidad de Medida</label>
              <select id="inventario-unidad-de-medida"
                name="unidad"
                value={formData.unidad}
                onChange={handleChange}
                style={inputStyle}
                required
              >
                <option value="Unidad">Unidad (Un)</option>
                <option value="Kilos">Kilos (Kg)</option>
                <option value="Litros">Litros (Lt)</option>
                <option value="Metros">Metros (m)</option>
                <option value="Sacos">Sacos</option>
              </select>
            </div>
            <div>
              <label htmlFor="inventario-stock-fisico-actual" style={labelStyle}>Stock Físico Actual</label>
              <input id="inventario-stock-fisico-actual"
                type="number"
                name="stockActual"
                value={formData.stockActual}
                onChange={handleChange}
                style={inputStyle}
                required
                min="0"
              />
            </div>
            <div>
              <label htmlFor="inventario-stock-minimo-punto-de-quiebre" style={labelStyle}>Stock Mínimo (Punto de Quiebre)</label>
              <input id="inventario-stock-minimo-punto-de-quiebre"
                type="number"
                name="stockMinimo"
                value={formData.stockMinimo}
                onChange={handleChange}
                style={inputStyle}
                required
                min="1"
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
              {saving ? "Registrando..." : "Guardar en Bodega"}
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
          <Box
            aria-hidden
            size={32}
            color="var(--text-muted)"
            style={{ margin: "0 auto 12px" }}
          />
          <p
            style={{ color: "var(--text-muted)", fontSize: "var(--tipo-caption)", margin: 0 }}
          >
            El inventario está vacío. Ingresa el primer material o herramienta.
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
              <table style={{ width: "100%", minWidth: 820, borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "var(--bg-elevated)" }}>
                    {[
                      "Código",
                      "Descripción",
                      "Bodega / Ubicación",
                      "Stock Actual",
                      "Medida",
                      "Estado",
                      "Ajuste Rápido",
                    ].map((h) => (
                      <th
                        key={h}
                        style={{
                          padding: "10px 14px",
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
                    const quiebre = item.stockActual <= item.stockMinimo;
                    return (
                      <tr
                        key={item.id}
                        style={{
                          borderTop: "1px solid var(--border-subtle)",
                          background: quiebre
                            ? "color-mix(in srgb, var(--status-error) 3%, transparent)"
                            : i % 2 === 0
                              ? "var(--bg-elevated)"
                              : "var(--bg-surface)",
                        }}
                      >
                        <td
                          style={{
                            padding: "10px 14px",
                            fontSize: "var(--tipo-caption)",
                            color: "var(--text-secondary)",
                            fontFamily: "monospace",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {item.codigo}
                        </td>
                        <td
                          style={{
                            padding: "10px 14px",
                            fontSize: "var(--tipo-caption)",
                            color: "var(--text-primary)",
                            fontWeight: 600,
                            overflowWrap: "anywhere",
                          }}
                        >
                          {item.descripcion}
                        </td>
                        <td
                          style={{
                            padding: "10px 14px",
                            fontSize: "var(--tipo-caption)",
                            color: "var(--text-primary)",
                          }}
                        >
                          {item.bodega}
                        </td>
                        <td
                          style={{
                            padding: "10px 14px",
                            fontSize: "var(--tipo-cuerpo)",
                            color: quiebre ? "var(--status-error)" : "var(--text-primary)",
                            fontWeight: 800,
                            whiteSpace: "nowrap",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {item.stockActual}
                        </td>
                        <td
                          style={{
                            padding: "10px 14px",
                            fontSize: "var(--tipo-caption)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {item.unidad}
                        </td>
                        <td style={{ padding: "10px 14px" }}>
                          {quiebre ? (
                            <span
                              style={{
                                padding: "4px 8px",
                                background: "color-mix(in srgb, var(--status-error) 10%, transparent)",
                                color: "var(--status-error)",
                                borderRadius: "4px",
                                fontSize: "var(--tipo-caption)",
                                fontWeight: 700,
                                textTransform: "uppercase",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                              }}
                            >
                              <AlertTriangle size={10} aria-hidden /> Quiebre Inminente
                            </span>
                          ) : (
                            <span
                              style={{
                                padding: "4px 8px",
                                background: "color-mix(in srgb, var(--status-success) 10%, transparent)",
                                color: "var(--status-success)",
                                borderRadius: "4px",
                                fontSize: "var(--tipo-caption)",
                                fontWeight: 700,
                                textTransform: "uppercase",
                              }}
                            >
                              Stock Saludable
                            </span>
                          )}
                        </td>
                        <td style={{ padding: "10px 14px" }}>
                          <div style={{ display: "flex", gap: "4px" }}>
                            <button
                              onClick={() => adjustStock(item.id, -1)}
                              aria-label={`Restar 1 a ${item.descripcion}`}
                              style={{
                                width: "24px",
                                height: "24px",
                                borderRadius: "4px",
                                border: "1px solid var(--border-default)",
                                background: "var(--bg-base)",
                                color: "var(--text-primary)",
                                cursor: "pointer",
                                fontWeight: 800,
                              }}
                            >
                              -
                            </button>
                            <button
                              onClick={() => adjustStock(item.id, 1)}
                              aria-label={`Sumar 1 a ${item.descripcion}`}
                              style={{
                                width: "24px",
                                height: "24px",
                                borderRadius: "4px",
                                border: "1px solid var(--border-default)",
                                background: "var(--bg-base)",
                                color: "var(--text-primary)",
                                cursor: "pointer",
                                fontWeight: 800,
                              }}
                            >
                              +
                            </button>
                          </div>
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
