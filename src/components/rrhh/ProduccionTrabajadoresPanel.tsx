"use client";

/**
 * Producción por trabajador (trato): se carga la cantidad ejecutada y el precio
 * pactado; el monto lo calcula el código. El jefe de obra VALIDA cada registro y
 * solo lo validado entra a la liquidación (panel «Tratos del período»).
 */

import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { BadgeCheck } from "lucide-react";
import { B2BBadge, B2BButton, B2BPanel } from "@/components/b2b";
import { useAuth } from "@/contexts/AuthContext";
import { fechaHoyChile } from "@/lib/domain/hr/asistenciaHoy";
import { crearRegistroProduccion, type RegistroProduccion } from "@/lib/domain/hr/registroProduccion";
import { RegistroProduccionRepository } from "@/lib/repositories/RegistroProduccionRepository";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { formatCLP } from "@/lib/utils/formatoMoneda";

interface Opcion { id: string; nombre: string }

const campo = "min-h-10 w-full border border-[var(--border-default)] bg-[var(--bg-elevated)] px-2 text-caption";
const etiqueta = "block text-caption font-bold uppercase text-[var(--text-muted)]";

export default function ProduccionTrabajadoresPanel() {
  const { sesion, user } = useAuth();
  const organizationId = sesion?.organizationId;
  const [trabajadores, setTrabajadores] = useState<Opcion[]>([]);
  const [trabajadorId, setTrabajadorId] = useState("");
  const [periodo, setPeriodo] = useState(() => fechaHoyChile().slice(0, 7));
  const [registros, setRegistros] = useState<RegistroProduccion[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [form, setForm] = useState({ concepto: "", fecha: fechaHoyChile(), unidad: "m2", cantidad: "", precio: "" });

  useEffect(() => {
    if (!organizationId) return;
    rrhhDocumentosApplicationService
      .listTrabajadoresActivos(organizationId)
      .then((l) => setTrabajadores(l.map((t) => ({ id: t.id, nombre: `${t.nombres} ${t.apellidos}`.trim() }))))
      .catch(() => toast.error("No se pudo cargar la nómina."));
  }, [organizationId]);

  const cargar = useCallback(async () => {
    if (!organizationId || !trabajadorId) return setRegistros([]);
    try {
      const l = await RegistroProduccionRepository.listarPorTrabajadorPeriodo(organizationId, trabajadorId, periodo);
      setRegistros(l.sort((a, b) => a.fecha.localeCompare(b.fecha)));
    } catch {
      toast.error("No se pudo leer la producción.");
    }
  }, [organizationId, trabajadorId, periodo]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const agregar = async () => {
    if (!organizationId || !user) return;
    const r = crearRegistroProduccion(
      {
        trabajadorId,
        concepto: form.concepto,
        fecha: form.fecha,
        unidad: form.unidad,
        cantidad: Number(form.cantidad.replace(",", ".")),
        precioUnitario: Number(form.precio.replace(",", ".")),
      },
      fechaHoyChile(),
    );
    if (!r.ok) return toast.error(r.errores[0]);
    setGuardando(true);
    try {
      const res = await RegistroProduccionRepository.crear(organizationId, r.registro, user.uid);
      if (res === "ya_existe") toast.warning("Ya existe un registro validado o liquidado con esos datos.");
      else toast.success(`Registrado: ${formatCLP(r.registro.montoGanado)}. Falta que el jefe de obra lo valide.`);
      setForm((p) => ({ ...p, concepto: "", cantidad: "", precio: "" }));
      await cargar();
    } catch {
      toast.error("No se pudo guardar el registro.");
    } finally {
      setGuardando(false);
    }
  };

  const validar = async (id: string) => {
    if (!organizationId || !user) return;
    try {
      await RegistroProduccionRepository.validar(organizationId, id, user.uid);
      await cargar();
    } catch {
      toast.error("No se pudo validar el registro.");
    }
  };

  return (
    <B2BPanel relleno="normal" className="space-y-4">
      <div>
        <h2 className="text-cuerpo font-bold text-[var(--text-primary)]">Producción por trabajador</h2>
        <p className="text-caption text-[var(--text-secondary)]">
          Cantidad ejecutada × precio pactado. Solo lo validado entra a la liquidación del mes.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
        <label className="space-y-2">
          <span className={etiqueta}>Trabajador</span>
          <select className={campo} value={trabajadorId} onChange={(e) => setTrabajadorId(e.target.value)}>
            <option value="">Selecciona…</option>
            {trabajadores.map((t) => (
              <option key={t.id} value={t.id}>{t.nombre}</option>
            ))}
          </select>
        </label>
        <label className="space-y-2">
          <span className={etiqueta}>Período</span>
          <input type="month" className={campo} value={periodo} onChange={(e) => setPeriodo(e.target.value)} />
        </label>
      </div>

      {trabajadorId && (
        <>
          <ul className="divide-y divide-[var(--border-subtle)] text-caption">
            {registros.length === 0 && <li className="py-2 text-[var(--text-secondary)]">Sin producción registrada en {periodo}.</li>}
            {registros.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <span className="font-mono">{r.fecha}</span> · {r.concepto} · {r.cantidad} {r.unidad} × {formatCLP(r.precioUnitario)}
                </span>
                <span className="flex items-center gap-2">
                  <span className="font-mono font-bold">{formatCLP(r.montoGanado)}</span>
                  {r.liquidacionId ? (
                    <B2BBadge tono="neutro">liquidado</B2BBadge>
                  ) : r.validado ? (
                    <B2BBadge tono="plan">validado</B2BBadge>
                  ) : (
                    <B2BButton tamano="sm" variant="outline" icon={BadgeCheck} onClick={() => validar(r.id)}>
                      Validar
                    </B2BButton>
                  )}
                </span>
              </li>
            ))}
          </ul>

          <div className="grid grid-cols-2 gap-4 @md:grid-cols-6">
            <label className="col-span-2 space-y-2 @md:col-span-2">
              <span className={etiqueta}>Concepto</span>
              <input className={campo} value={form.concepto} maxLength={120} placeholder="Trato — 03.02 Hormigón de losa"
                onChange={(e) => setForm((p) => ({ ...p, concepto: e.target.value }))} />
            </label>
            <label className="space-y-2">
              <span className={etiqueta}>Fecha</span>
              <input type="date" className={campo} value={form.fecha} max={fechaHoyChile()}
                onChange={(e) => setForm((p) => ({ ...p, fecha: e.target.value }))} />
            </label>
            <label className="space-y-2">
              <span className={etiqueta}>Unidad</span>
              <input className={campo} value={form.unidad} maxLength={8}
                onChange={(e) => setForm((p) => ({ ...p, unidad: e.target.value }))} />
            </label>
            <label className="space-y-2">
              <span className={etiqueta}>Cantidad</span>
              <input inputMode="decimal" className={campo} value={form.cantidad}
                onChange={(e) => setForm((p) => ({ ...p, cantidad: e.target.value }))} />
            </label>
            <label className="space-y-2">
              <span className={etiqueta}>Precio unitario</span>
              <input inputMode="numeric" className={campo} value={form.precio}
                onChange={(e) => setForm((p) => ({ ...p, precio: e.target.value }))} />
            </label>
          </div>
          <B2BButton cargando={guardando} onClick={agregar}>Registrar producción</B2BButton>
        </>
      )}
    </B2BPanel>
  );
}
