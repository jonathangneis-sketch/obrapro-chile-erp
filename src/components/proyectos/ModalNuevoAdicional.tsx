"use client";

import { fechaISOChile } from "@/lib/utils/fechaChile";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useState } from "react";
import { B2BModal, B2BButton } from "@/components/b2b";
import { FilePlus2, Loader2, AlertCircle } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { crearAdicionalAction } from "@/app/actions/trazabilidadPreciosActions";
import type { AdicionalObra } from "@/lib/domain/precios/trazabilidadPrecios";
import { toast } from "sonner";

export interface ModalNuevoAdicionalProps {
  abierto: boolean;
  onCerrar: () => void;
  proyectoId: string;
  siguienteNumero: number;
  onAdicionalCreado: (adicional: AdicionalObra) => void;
}

export function ModalNuevoAdicional({
  abierto,
  onCerrar,
  proyectoId,
  siguienteNumero,
  onAdicionalCreado,
}: ModalNuevoAdicionalProps) {
  const { user } = useAuth();
  const [descripcion, setDescripcion] = useState("");
  const [montoNeto, setMontoNeto] = useState("");
  const [fechaPactada, setFechaPactada] = useState(fechaISOChile());
  const [actaPdfUrl, setActaPdfUrl] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [errorForm, setErrorForm] = useState<string | null>(null);

  const handleCrearAdicional = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorForm(null);

    const montoNum = Number(montoNeto.replaceAll(".", "").trim());
    if (isNaN(montoNum) || montoNum <= 0) {
      setErrorForm("El monto neto debe ser mayor a cero.");
      return;
    }
    if (!descripcion.trim() || descripcion.trim().length < 5) {
      setErrorForm("La descripción debe tener al menos 5 caracteres.");
      return;
    }

    if (!user) {
      setErrorForm("Sesión no disponible.");
      return;
    }

    setGuardando(true);
    try {
      const idToken = await user.getIdToken();
      const res = await crearAdicionalAction(idToken, proyectoId, {
        numero: siguienteNumero,
        descripcion: descripcion.trim(),
        montoNeto: montoNum,
        fechaPactada,
        estado: "solicitado",
        actaPdfUrl: actaPdfUrl.trim() || undefined,
      });

      if (res.success && res.id) {
        toast.success(`Adicional N° ${siguienteNumero} registrado exitosamente.`);
        onAdicionalCreado({
          id: res.id,
          numero: siguienteNumero,
          descripcion: descripcion.trim(),
          montoNeto: montoNum,
          fechaPactada,
          estado: "solicitado",
          actaPdfUrl: actaPdfUrl.trim() || undefined,
        });
        onCerrar();
        setDescripcion("");
        setMontoNeto("");
        setActaPdfUrl("");
      } else {
        setErrorForm(res.error || "Error al crear adicional.");
      }
    } catch (err) {
      setErrorForm(mensajeErrorUsuario(err, "Error inesperado."));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <B2BModal
      abierto={abierto}
      onCerrar={onCerrar}
      icono={FilePlus2}
      tamano="md"
      titulo="Registrar Nuevo Adicional de Obra"
      descripcion="Ingresa el acuerdo de partida extraordinaria o aumento de obras pactado con el mandante."
      pie={
        <div className="flex justify-end gap-2 w-full">
          <B2BButton
            variant="outline"
            tamano="sm"
            onClick={onCerrar}
            disabled={guardando}
          >
            Cancelar
          </B2BButton>
          <B2BButton
            variant="primary"
            tamano="sm"
            disabled={guardando}
            onClick={(e) => void handleCrearAdicional(e)}
          >
            {guardando ? (
              <>
                <Loader2 size={14} className="animate-spin mr-1" /> Guardando...
              </>
            ) : (
              "Guardar Solicitud de Adicional"
            )}
          </B2BButton>
        </div>
      }
    >
      <form onSubmit={handleCrearAdicional} className="space-y-4">
        {errorForm && (
          <div className="flex items-center gap-2 p-4 bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] border border-[var(--status-error)] text-[var(--status-error)] text-caption">
            <AlertCircle size={14} className="shrink-0" />
            <span>{errorForm}</span>
          </div>
        )}

        <div>
          <label htmlFor="modal-nuevo-adicional-descripcion-de-la-partida-trabajo-adicio" className="block text-caption font-mono text-[var(--text-secondary)] mb-2">
            Descripción de la Partida / Trabajo Adicional *
          </label>
          <textarea id="modal-nuevo-adicional-descripcion-de-la-partida-trabajo-adicio"
            required
            rows={3}
            placeholder="Detalla las obras extraordinarias pactadas..."
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] px-4 py-2 text-cuerpo text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="modal-nuevo-adicional-monto-neto-pactado-clp" className="block text-caption font-mono text-[var(--text-secondary)] mb-2">
              Monto Neto Pactado ($ CLP) *
            </label>
            <input id="modal-nuevo-adicional-monto-neto-pactado-clp"
              type="number"
              min="1"
              step="1"
              required
              placeholder="ej: 3500000"
              value={montoNeto}
              onChange={(e) => setMontoNeto(e.target.value)}
              className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] px-4 py-2 text-cuerpo font-mono text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
            />
          </div>

          <div>
            <label htmlFor="modal-nuevo-adicional-fecha-pactada" className="block text-caption font-mono text-[var(--text-secondary)] mb-2">
              Fecha Pactada *
            </label>
            <input id="modal-nuevo-adicional-fecha-pactada"
              type="date"
              required
              value={fechaPactada}
              onChange={(e) => setFechaPactada(e.target.value)}
              className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] px-4 py-2 text-cuerpo font-mono text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="modal-nuevo-adicional-url-del-acta-firmada-o-decreto-de-aument" className="block text-caption font-mono text-[var(--text-secondary)] mb-2">
            URL del Acta Firmada o Decreto de Aumento (Opcional)
          </label>
          <input id="modal-nuevo-adicional-url-del-acta-firmada-o-decreto-de-aument"
            type="url"
            placeholder="https://storage.obrapro.cl/actas/adicional_1.pdf"
            value={actaPdfUrl}
            onChange={(e) => setActaPdfUrl(e.target.value)}
            className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] px-4 py-2 text-cuerpo font-mono text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
          />
        </div>
      </form>
    </B2BModal>
  );
}

