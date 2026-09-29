"use client";
import { toast } from "sonner";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { activosRepository } from "@/lib/repositories/ActivosRepository";
import { Plus, Search, Box, AlertTriangle, ArrowRight } from "lucide-react";

// Tipos consolidados en @/types/activos (07-ago-2026). Antes cada página del
// módulo declaraba los suyos en línea: `maquinaria` tenía su `Maquinaria`
// completa y `traslados` una `MaquinariaLite` aparte, sin que una supiera de
// la otra. Ahora hay un solo contrato.
import type {
  ArticuloInventario,
  ArticuloInventarioInput,
} from "@/types/activos";

export default function InventarioPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<ArticuloInventario[]>([]);
  const [loading, setLoading] = useState(true);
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
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");

     
    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        const orgId = sesion.organizationId;
        const docs = await activosRepository.listInventario(orgId);
        docs.sort((a, b) =>
          a.descripcion.localeCompare(b.descripcion),
        );
        setItems(docs);
      } catch (error) {
        console.error("Error fetching inventario", error);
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
          a.descripcion.localeCompare(b.descripcion),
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
      toast.error("Ocurrió un error en la operación.");
    } finally {
      setSaving(false);
    }
  };

  const adjustStock = async (id: string, delta: number) => {
    if (!sesion?.organizationId) return;
    const item = items.find((it) => it.id === id);
    if (!item) return;

    // Se envía el DELTA, no el stock absoluto: el repositorio lo aplica con
    // increment() en el servidor y así dos ajustes concurrentes se acumulan
    // en vez de pisarse (ver ActivosRepository.ajustarStock).
    // El delta se acota para no bajar de 0. Ese tope sigue siendo
    // best-effort: se calcula sobre el stock que este cliente tiene en
    // pantalla, así que bajo concurrencia alta el stock aún podría quedar
    // negativo. Corregirlo del todo exige una transacción que lea y escriba
    // en el servidor — fuera del alcance de este fix, que ataca la pérdida
    // de actualizaciones (el problema grave).
    const safeDelta = Math.max(delta, -item.stockActual);
    const newStock = item.stockActual + safeDelta;

    try {
      await activosRepository.ajustarStock(id, safeDelta);
      setItems(
        items.map((it) =>
          it.id === id ? { ...it, stockActual: newStock } : it,
        ),
      );
    } catch (error) {
      console.error("Error actualizando stock", error);
      toast.error("Ocurrió un error en la operación.");
    }
  };

  const filteredItems = items.filter(
    (it) =>
      it.descripcion.toLowerCase().includes(search.toLowerCase()) ||
      it.codigo.toLowerCase().includes(search.toLowerCase()),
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
          Cargando inventario de bodegas...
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
            Inventario y Bodegas
          </h1>
          <p
            style={{
              color: "var(--text-secondary)",
              fontSize: "13px",
              marginTop: "4px",
              marginBottom: "16px",
            }}
          >
            Control de stock de materiales, herramientas e insumos por recintos.
          </p>

          <div style={{ position: "relative", width: "300px" }}>
            <Search
              size={14}
              color="var(--text-muted)"
              style={{ position: "absolute", left: "10px", top: "10px" }}
            />
            <input
              type="text"
              placeholder="Buscar por código o descripción..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ ...inputStyle, paddingLeft: "32px" }}
            />
          </div>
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
          Nuevo Artículo
        </button>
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
            Registrar Insumo/Herramienta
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
              <label style={labelStyle}>Código (SKU interno)</label>
              <input
                type="text"
                name="codigo"
                value={formData.codigo}
                onChange={handleChange}
                style={inputStyle}
                required
                placeholder="Ej. MAT-001"
              />
            </div>
            <div style={{ gridColumn: "span 2" }}>
              <label style={labelStyle}>Descripción del Artículo</label>
              <input
                type="text"
                name="descripcion"
                value={formData.descripcion}
                onChange={handleChange}
                style={inputStyle}
                required
              />
            </div>
            <div>
              <label style={labelStyle}>Bodega de Destino</label>
              <select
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
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "20px",
              marginBottom: "20px",
            }}
          >
            <div>
              <label style={labelStyle}>Unidad de Medida</label>
              <select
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
              <label style={labelStyle}>Stock Físico Actual</label>
              <input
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
              <label style={labelStyle}>Stock Mínimo (Punto de Quiebre)</label>
              <input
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
            size={32}
            color="var(--text-muted)"
            style={{ margin: "0 auto 12px" }}
          />
          <p
            style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}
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
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "#0F172A" }}>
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
                  {filteredItems.map((item, i) => {
                    const quiebre = item.stockActual <= item.stockMinimo;
                    return (
                      <tr
                        key={item.id}
                        style={{
                          borderTop: "1px solid var(--border-subtle)",
                          background: quiebre
                            ? "rgba(231, 76, 60, 0.03)"
                            : i % 2 === 0
                              ? "#FAFBFC"
                              : "#ffffff",
                        }}
                      >
                        <td
                          style={{
                            padding: "10px 14px",
                            fontSize: "12px",
                            color: "var(--text-secondary)",
                            fontFamily: "monospace",
                          }}
                        >
                          {item.codigo}
                        </td>
                        <td
                          style={{
                            padding: "10px 14px",
                            fontSize: "13px",
                            color: "var(--text-primary)",
                            fontWeight: 600,
                          }}
                        >
                          {item.descripcion}
                        </td>
                        <td
                          style={{
                            padding: "10px 14px",
                            fontSize: "12px",
                            color: "var(--text-primary)",
                          }}
                        >
                          {item.bodega}
                        </td>
                        <td
                          style={{
                            padding: "10px 14px",
                            fontSize: "14px",
                            color: quiebre ? "#e74c3c" : "var(--text-primary)",
                            fontWeight: 800,
                          }}
                        >
                          {item.stockActual}
                        </td>
                        <td
                          style={{
                            padding: "10px 14px",
                            fontSize: "12px",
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
                                background: "rgba(231, 76, 60, 0.1)",
                                color: "#e74c3c",
                                borderRadius: "4px",
                                fontSize: "10px",
                                fontWeight: 700,
                                textTransform: "uppercase",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                              }}
                            >
                              <AlertTriangle size={10} /> Quiebre Inminente
                            </span>
                          ) : (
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
                              Stock Saludable
                            </span>
                          )}
                        </td>
                        <td style={{ padding: "10px 14px" }}>
                          <div style={{ display: "flex", gap: "4px" }}>
                            <button
                              onClick={() => adjustStock(item.id, -1)}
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
