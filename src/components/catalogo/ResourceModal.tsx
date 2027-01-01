"use client";

import { useState, useEffect } from "react";
import { Resource, ResourceCategory } from "@/types/apu";
import { Save, AlertCircle } from "lucide-react";
import { useAuthToken } from "@/hooks/useAuthToken";
import { B2BButton, B2BModal } from "@/components/b2b";

interface ResourceModalProps {
  isOpen: boolean;
  onClose: () => void;
  resource: Resource | null; // null si es creación
  onSaved: () => void;
}

export default function ResourceModal({
  isOpen,
  onClose,
  resource,
  onSaved,
}: ResourceModalProps) {
  const getAuthToken = useAuthToken();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [descripcion, setDescripcion] = useState("");
  const [categoria, setCategoria] = useState<ResourceCategory>("MATERIAL");
  const [unidad, setUnidad] = useState("un");
  const [precioBase, setPrecioBase] = useState("");
  const [proveedor, setProveedor] = useState("");
  const [observaciones, setObservaciones] = useState("");

  const isEditing = !!resource;

  useEffect(() => {
    if (resource) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDescripcion(resource.descripcion);
      setCategoria(resource.categoria);
      setUnidad(resource.unidad);
      setPrecioBase(resource.precioBase.toString());
      setProveedor(resource.proveedor || "");
      setObservaciones(resource.observaciones || "");
    }
  }, [resource]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const payload = {
      descripcion,
      categoria,
      unidad,
      precioBase: Number(precioBase),
      moneda: "CLP",
      proveedor,
      observaciones,
    };

    try {
      const endpoint = isEditing
        ? `/api/resources/${resource.id}`
        : `/api/resources`;
      const method = isEditing ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${await getAuthToken()}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        onSaved();
      } else {
        const errData = await res.json();
        setError(errData.error || "Ocurrió un error al guardar.");
      }
    } catch {
      setError("Error de red. Verifica tu conexión.");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const inputCls = "w-full px-4 py-2 text-cuerpo focus:outline-none transition-colors";
  const inputStyle = {
    background: "var(--bg-surface)",
    border: "1px solid var(--border-default)",
    color: "var(--text-primary)",
  };
  const labelStyle = {
    color: "var(--text-secondary)",
    fontSize: "0.8125rem",
    fontWeight: 500,
  };

  const cerrar = () => {
    if (!loading) onClose();
  };

  return (
    <B2BModal
      abierto={true}
      onCerrar={cerrar}
      titulo={
        isEditing
          ? `Editar Recurso (${resource.codigo})`
          : "Nuevo Recurso Maestro"
      }
      tamano="md"
      cerrarAlClicFuera={false}
      pie={
        <>
          <B2BButton
            type="button"
            variant="outline"
            onClick={cerrar}
            disabled={loading}
          >
            Cancelar
          </B2BButton>
          <B2BButton
            type="submit"
            form="form-recurso-maestro"
            variant="primary"
            icon={Save}
            cargando={loading}
          >
            {loading ? "Guardando..." : "Guardar Recurso"}
          </B2BButton>
        </>
      }
    >
      {error && (
        <div
          className="p-4 mb-4 text-cuerpo flex gap-2"
          style={{
            background:
              "color-mix(in srgb, var(--status-error) 8%, transparent)",
            color: "var(--status-error)",
            border:
              "1px solid color-mix(in srgb, var(--status-error) 20%, transparent)",
          }}
        >
          <AlertCircle className="w-5 h-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      <form
        id="form-recurso-maestro"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        <div>
          <label htmlFor="resource-modal-descripcion" className="block mb-2" style={labelStyle}>
            Descripción
          </label>
          <input id="resource-modal-descripcion"
            required
            type="text"
            placeholder="Ej: Hormigón G25"
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            className={inputCls}
            style={inputStyle}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="resource-modal-categoria" className="block mb-2" style={labelStyle}>
              Categoría
            </label>
            <select id="resource-modal-categoria"
              value={categoria}
              onChange={(e) => setCategoria(e.target.value as ResourceCategory)}
              className={inputCls}
              style={inputStyle}
            >
              <option value="MATERIAL">Material</option>
              <option value="MANO_OBRA">Mano de Obra</option>
              <option value="EQUIPO">Equipo</option>
              <option value="SUBCONTRATO">Subcontrato</option>
            </select>
          </div>
          <div>
            <label htmlFor="resource-modal-unidad" className="block mb-2" style={labelStyle}>
              Unidad
            </label>
            <input id="resource-modal-unidad"
              required
              type="text"
              placeholder="Ej: m3, hh, día"
              value={unidad}
              onChange={(e) => setUnidad(e.target.value)}
              className={inputCls}
              style={inputStyle}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="resource-modal-precio-base-clp" className="block mb-2" style={labelStyle}>
              Precio Base (CLP)
            </label>
            <input id="resource-modal-precio-base-clp"
              required
              type="number"
              min="0"
              step="1"
              placeholder="0"
              value={precioBase}
              onChange={(e) => setPrecioBase(e.target.value)}
              className={inputCls}
              style={inputStyle}
            />
          </div>
          <div>
            <label htmlFor="resource-modal-proveedor-opcional" className="block mb-2" style={labelStyle}>
              Proveedor (Opcional)
            </label>
            <input id="resource-modal-proveedor-opcional"
              type="text"
              placeholder="Ej: Melon, Sodimac"
              value={proveedor}
              onChange={(e) => setProveedor(e.target.value)}
              className={inputCls}
              style={inputStyle}
            />
          </div>
        </div>

        <div>
          <label htmlFor="resource-modal-observaciones" className="block mb-2" style={labelStyle}>
            Observaciones
          </label>
          <textarea id="resource-modal-observaciones"
            rows={2}
            placeholder="Notas internas..."
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            className={`${inputCls} resize-none`}
            style={inputStyle}
          />
        </div>
      </form>
    </B2BModal>
  );
}
