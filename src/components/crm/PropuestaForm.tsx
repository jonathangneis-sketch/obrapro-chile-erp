"use client";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import { ivaDesdeNeto, roundMoney } from "@/lib/domain/financial/money";

import React, { useState, useMemo } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  User,
  Calculator,
  FileText,
  Plus,
  Trash2,
  FileCheck2,
  Send,
} from "lucide-react";
import { CRMRepository } from "@/lib/repositories/CRMRepo";
import { ItemCotizado } from "@/lib/domain/crm/models";

export function PropuestaForm() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  // 1. Datos del Cliente y Descripción
  const [formData, setFormData] = useState({
    nombreCliente: "",
    rutCliente: "",
    contacto: "",
    email: "",
    telefono: "",
    descripcion: "",
  });

  // 2. Partidas (APU)
  const [items, setItems] = useState<ItemCotizado[]>([]);

  // 3. Parámetros Financieros
  const [gastosGenerales, setGastosGenerales] = useState(15); // %
  const [utilidad, setUtilidad] = useState(10); // %

  // --- CÁLCULOS EN VIVO ---
  const costoDirecto = useMemo(
    () => items.reduce((acc, item) => acc + item.subtotal, 0),
    [items],
  );
  // Cada monto se redondea a peso entero (CLP no tiene decimales): sin esto el total y el
  // IVA de la propuesta quedaban con fracciones y no cuadraban con lo que se factura.
  const montoGG = useMemo(
    () => roundMoney(costoDirecto * (gastosGenerales / 100)),
    [costoDirecto, gastosGenerales],
  );
  const montoUtilidad = useMemo(
    () => roundMoney(costoDirecto * (utilidad / 100)),
    [costoDirecto, utilidad],
  );
  const neto = costoDirecto + montoGG + montoUtilidad;
  const impuestos = ivaDesdeNeto(neto); // IVA 19% (DL 825), redondeado
  const precioVenta = neto + impuestos;

  // --- HANDLERS ---
  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const agregarItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `it-${Date.now()}-${prev.length}`,
        codigo: `${prev.length + 1}.1`,
        descripcion: "",
        unidad: "gl",
        cantidad: 1,
        precioUnitario: 0,
        subtotal: 0,
        fuente: "MANUAL",
      },
    ]);
  };

  const actualizarItem = (id: string, cambios: Partial<ItemCotizado>) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const nuevo = { ...it, ...cambios };
        return {
          ...nuevo,
          subtotal: Math.round(nuevo.cantidad * nuevo.precioUnitario),
        };
      }),
    );
  };

  const quitarItem = (id: string) =>
    setItems((prev) => prev.filter((it) => it.id !== id));

  const handleSave = async (estado: "EN_PREPARACION" | "ENVIADA") => {
    if (!formData.nombreCliente || !formData.email) {
      toast.error("Nombre del cliente y correo son obligatorios.");
      return;
    }
    if (
      items.length === 0 ||
      items.some((it) => !it.descripcion.trim() || it.cantidad <= 0)
    ) {
      toast.error(
        "Agrega al menos una partida con descripción y cantidad mayor a cero.",
      );
      return;
    }

    setSaving(true);
    try {
      await CRMRepository.createPropuesta({
        cliente: {
          nombre: formData.nombreCliente,
          rut: formData.rutCliente,
          contacto: formData.contacto,
          email: formData.email,
          telefono: formData.telefono,
        },
        descripcion: formData.descripcion,
        archivos: [],
        items,
        costoDirecto,
        gastosGenerales,
        utilidad,
        impuestos: 19,
        precioVenta,
        estado,
        ...(estado === "ENVIADA"
          ? { fechaEnvio: fechaISOChile() }
          : {}),
      });
      toast.success(
        estado === "ENVIADA"
          ? "Propuesta registrada como enviada"
          : "Propuesta guardada en borrador",
      );
      router.push("/dashboard/crm");
    } catch (error) {
      toast.error(mensajeErrorUsuario(error, "Error al guardar"));
    } finally {
      setSaving(false);
    }
  };

  const formatearMonto = (monto: number) => {
    return formatCLPCanonical(monto);
  };

  return (
    <div className="grid grid-cols-1 @6xl:grid-cols-12 gap-6 @6xl:gap-8">
      {/* COLUMNA IZQUIERDA: Captura y APU */}
      <div className="min-w-0 @6xl:col-span-8 space-y-6">
        {/* BLOQUE 1: Cliente y Requerimiento */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 @md:p-6 shadow-sm">
          <h3 className="text-cuerpo font-bold flex items-center gap-2 mb-6 pb-4 border-b border-[var(--border-subtle)]">
            <User size={16} className="text-[var(--primary)]" />
            Datos del Cliente y Solicitud
          </h3>

          <div className="grid grid-cols-1 @xl:grid-cols-2 gap-6 mb-6">
            <div>
              <label htmlFor="propuesta-form-razon-social-nombre" className="block text-caption font-bold text-[var(--text-muted)] mb-2 uppercase">
                Razón Social / Nombre
              </label>
              <input id="propuesta-form-razon-social-nombre"
                type="text"
                name="nombreCliente"
                value={formData.nombreCliente}
                onChange={handleInputChange}
                className="w-full min-w-0 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-cuerpo"
                placeholder="Ej: Inmobiliaria Aconcagua"
                required
              />
            </div>
            <div>
              <label htmlFor="propuesta-form-rut" className="block text-caption font-bold text-[var(--text-muted)] mb-2 uppercase">
                RUT
              </label>
              <input id="propuesta-form-rut"
                type="text"
                name="rutCliente"
                value={formData.rutCliente}
                onChange={handleInputChange}
                className="w-full min-w-0 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-cuerpo"
                placeholder="Ej: 76.123.456-7"
              />
            </div>
            <div>
              <label htmlFor="propuesta-form-nombre-contacto" className="block text-caption font-bold text-[var(--text-muted)] mb-2 uppercase">
                Nombre Contacto
              </label>
              <input id="propuesta-form-nombre-contacto"
                type="text"
                name="contacto"
                value={formData.contacto}
                onChange={handleInputChange}
                className="w-full min-w-0 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-cuerpo"
                placeholder="Ej: Juan Pérez"
              />
            </div>
            <div>
              <label htmlFor="propuesta-form-email" className="block text-caption font-bold text-[var(--text-muted)] mb-2 uppercase">
                Email
              </label>
              <input id="propuesta-form-email"
                type="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                className="w-full min-w-0 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-cuerpo"
                placeholder="juan@empresa.com"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="propuesta-form-descripcion-del-requerimiento" className="block text-caption font-bold text-[var(--text-muted)] mb-2 uppercase">
              Descripción del Requerimiento
            </label>
            <textarea id="propuesta-form-descripcion-del-requerimiento"
              name="descripcion"
              value={formData.descripcion}
              onChange={handleInputChange}
              rows={3}
              className="w-full min-w-0 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-4 text-cuerpo resize-none"
              placeholder="Describe lo que el cliente necesita. Ej: Construcción de un galpón metálico de 300m2 con piso de hormigón."
              required
            />
          </div>
        </div>

        {/* BLOQUE 2: Partidas del presupuesto */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 @md:p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-[var(--border-subtle)]">
            <h3 className="text-cuerpo font-bold flex items-center gap-2">
              <Calculator size={16} className="text-[var(--status-info)]" />
              Presupuesto Detallado (APU)
            </h3>
            <button
              type="button"
              onClick={agregarItem}
              className="flex items-center gap-2 bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] hover:bg-[color-mix(in_srgb,var(--primary)_20%,transparent)] text-[var(--primary)] text-caption font-bold px-4 py-2 rounded-lg transition-colors"
            >
              <Plus size={14} />
              Agregar partida
            </button>
          </div>

          {items.length === 0 ? (
            <div className="text-center py-12 bg-[var(--bg-elevated)] rounded-xl border border-dashed border-[var(--border-subtle)]">
              <Calculator
                size={32}
                className="mx-auto text-[var(--text-muted)] mb-4"
              />
              <p className="text-cuerpo text-[var(--text-muted)]">
                Aún no hay partidas. Agrega la primera para armar el costo
                directo.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-cuerpo">
                <thead>
                  <tr className="text-left text-caption text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                    <th className="pb-4 font-medium">Ítem</th>
                    <th className="pb-4 font-medium">Descripción</th>
                    <th className="pb-4 font-medium text-center">Unidad</th>
                    <th className="pb-4 font-medium text-right">Cant.</th>
                    <th className="pb-4 font-medium text-right">P. Unitario</th>
                    <th className="pb-4 font-medium text-right">Subtotal</th>
                    <th className="pb-4" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2 pr-2">
                        <input
                          value={item.codigo}
                          onChange={(e) =>
                            actualizarItem(item.id, { codigo: e.target.value })
                          }
                          aria-label="Código"
                          className="w-16 font-mono text-caption rounded-md border border-[var(--border-default)] bg-[var(--bg-base)] px-2 py-1 text-cuerpo text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          value={item.descripcion}
                          onChange={(e) =>
                            actualizarItem(item.id, {
                              descripcion: e.target.value,
                            })
                          }
                          aria-label="Descripción"
                          placeholder="Descripción de la partida"
                          className="w-full min-w-[200px] rounded-md border border-[var(--border-default)] bg-[var(--bg-base)] px-2 py-1 text-cuerpo text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                        />
                      </td>
                      <td className="py-2 pr-2 text-center">
                        <input
                          value={item.unidad}
                          onChange={(e) =>
                            actualizarItem(item.id, { unidad: e.target.value })
                          }
                          aria-label="Unidad"
                          className="w-14 text-center rounded-md border border-[var(--border-default)] bg-[var(--bg-base)] px-2 py-1 text-cuerpo text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                        />
                      </td>
                      <td className="py-2 pr-2 text-right">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={item.cantidad}
                          onChange={(e) =>
                            actualizarItem(item.id, {
                              cantidad: Math.max(
                                0,
                                Number(e.target.value) || 0,
                              ),
                            })
                          }
                          aria-label="Cantidad"
                          className="w-20 text-right rounded-md border border-[var(--border-default)] bg-[var(--bg-base)] px-2 py-1 text-cuerpo text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                        />
                      </td>
                      <td className="py-2 pr-2 text-right">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={item.precioUnitario}
                          onChange={(e) =>
                            actualizarItem(item.id, {
                              precioUnitario: Math.max(
                                0,
                                Number(e.target.value) || 0,
                              ),
                            })
                          }
                          aria-label="Precio unitario"
                          className="w-28 text-right rounded-md border border-[var(--border-default)] bg-[var(--bg-base)] px-2 py-1 text-cuerpo text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                        />
                      </td>
                      <td className="py-2 text-right font-bold whitespace-nowrap tabular-nums">
                        {formatearMonto(item.subtotal)}
                      </td>
                      <td className="py-2 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => quitarItem(item.id)}
                          aria-label="Quitar partida"
                          className="inline-flex h-9 w-9 items-center justify-center text-[var(--text-muted)] hover:text-[var(--status-error)] transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* COLUMNA DERECHA: Cotizador y Acciones */}
      <div className="min-w-0 @6xl:col-span-4 space-y-6">
        {/* BLOQUE 3: Cotizador Financiero */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 @md:p-6 shadow-sm @6xl:sticky @6xl:top-24">
          <h3 className="text-cuerpo font-bold flex items-center gap-2 mb-6 pb-4 border-b border-[var(--border-subtle)]">
            <FileText size={16} className="text-[var(--status-success)]" />
            Resumen Comercial
          </h3>

          <div className="space-y-6 mb-8">
            <div className="flex justify-between gap-4 text-cuerpo">
              <span className="text-[var(--text-muted)]">
                Costo Directo Total
              </span>
              <span className="font-medium">
                {formatearMonto(costoDirecto)}
              </span>
            </div>

            {/* Sliders GG y Utilidad */}
            <div className="space-y-4">
              <div className="flex justify-between gap-4 text-cuerpo">
                <span className="text-[var(--text-muted)] flex items-center gap-2">
                  Gastos Generales ({gastosGenerales}%)
                </span>
                <span>{formatearMonto(montoGG)}</span>
              </div>
              <input
                type="range"
                min="5"
                max="30"
                aria-label="Gastos generales (%)"
                value={gastosGenerales}
                onChange={(e) => setGastosGenerales(Number(e.target.value))}
                className="w-full accent-[var(--status-success)]"
              />
            </div>

            <div className="space-y-4">
              <div className="flex justify-between gap-4 text-cuerpo">
                <span className="text-[var(--text-muted)] flex items-center gap-2">
                  Utilidad ({utilidad}%)
                </span>
                <span>{formatearMonto(montoUtilidad)}</span>
              </div>
              <input
                type="range"
                min="5"
                max="30"
                aria-label="Utilidad (%)"
                value={utilidad}
                onChange={(e) => setUtilidad(Number(e.target.value))}
                className="w-full accent-[var(--status-success)]"
              />
            </div>

            <div className="flex justify-between gap-4 text-cuerpo pt-4 border-t border-[var(--border-subtle)]">
              <span className="text-[var(--text-muted)]">Subtotal Neto</span>
              <span className="font-medium">{formatearMonto(neto)}</span>
            </div>
            <div className="flex justify-between gap-4 text-cuerpo text-[var(--text-muted)]">
              <span>IVA (19%)</span>
              <span>{formatearMonto(impuestos)}</span>
            </div>
          </div>

          <div className="bg-[var(--bg-elevated)] rounded-xl p-4 mb-8 border border-[var(--border-subtle)] flex flex-wrap justify-between items-center gap-x-4 gap-y-2">
            <span className="text-caption font-bold text-[var(--text-muted)] uppercase tracking-wider">
              Precio Venta
            </span>
            <span className="min-w-0 break-words text-titulo font-black tabular-nums text-[var(--status-success)]">
              {formatearMonto(precioVenta)}
            </span>
          </div>

          <div className="space-y-4">
            <button
              onClick={() => handleSave("EN_PREPARACION")}
              disabled={saving}
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] font-bold text-caption px-4 py-4 rounded-xl transition-colors flex justify-center items-center gap-2"
            >
              <FileCheck2 size={16} /> Guardar borrador
            </button>
            <button
              onClick={() => handleSave("ENVIADA")}
              disabled={saving || items.length === 0}
              className="w-full bg-[var(--text-primary)] text-[var(--bg-surface)] hover:brightness-110 font-bold text-caption px-4 py-4 rounded-xl transition-opacity flex justify-center items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? (
                <div className="w-4 h-4 border-2 border-[color-mix(in_srgb,var(--bg-surface)_30%,transparent)] border-t-white rounded-full animate-spin" />
              ) : (
                <Send size={16} />
              )}
              Generar PDF y enviar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
