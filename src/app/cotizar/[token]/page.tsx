"use client";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import {
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  AlertCircle,
  Send,
} from "lucide-react";
import { B2BButton, B2BPanel, B2BBadge } from "@/components/b2b";
import { formatCLP, formatFechaCL } from "@/lib/formato";
import type {
  VistaPublicaCotizacion,
  ItemCotizacionPublica,
} from "@/lib/domain/abastecimiento/tokenCotizacion";
import {
  TablaItemsCotizacion,
  CondicionesOfertaForm,
  type ItemCotizacionForm,
} from "./CotizacionPublicaPartes";

export default function CotizacionPublicaPage() {
  const params = useParams();
  const token = typeof params?.token === "string" ? params.token : "";

  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [errorFetch, setErrorMsg] = useState<string | null>(null);
  const loading = Boolean(token) && cargadoPara !== token;
  const errorMsg = !token ? "Enlace de cotización no válido." : errorFetch;
  const [cotizacionData, setCotizacionData] = useState<VistaPublicaCotizacion | null>(null);
  const [itemsForm, setItemsForm] = useState<ItemCotizacionForm[]>([]);
  const [plazoEntregaDias, setPlazoEntregaDias] = useState<number>(7);
  const [validezOfertaDias, setValidezOfertaDias] = useState<number>(15);
  const [formaPago, setFormaPago] = useState<string>("30 días");
  const [notas, setNotas] = useState<string>("");

  const [enviando, setEnviando] = useState(false);
  const [enviadoExito, setEnviadoExito] = useState(false);

  useEffect(() => {
    if (!token) return;
    let cancelado = false;

    async function cargarCotizacion() {
      try {
        const res = await fetch(`/api/cotizaciones/responder?token=${encodeURIComponent(token)}`);
        const json = await res.json();
        if (cancelado) return;

        if (!res.ok) {
          setErrorMsg(json.error || "No fue posible cargar la cotización.");
          return;
        }

        const data: VistaPublicaCotizacion = json.datos;
        setErrorMsg(null);
        setCotizacionData(data);
        setItemsForm(
          data.items.map((it: ItemCotizacionPublica) => ({
            itemSolicitudId: it.itemSolicitudId,
            descripcion: it.descripcion,
            unidad: it.unidad,
            cantidad: it.cantidad,
            precioUnitario: 0,
            cantidadDisponible: it.cantidad,
            observaciones: "",
          })),
        );
      } catch {
        if (!cancelado) {
          setErrorMsg("Error de red al conectar con el servidor.");
        }
      } finally {
        if (!cancelado) {
          setCargadoPara(token);
        }
      }
    }

    void cargarCotizacion();
    return () => {
      cancelado = true;
    };
  }, [token]);

  const handlePrecioChange = (index: number, valorStr: string) => {
    const num = Math.max(0, parseInt(valorStr.replace(/\D/g, "") || "0", 10));
    setItemsForm((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], precioUnitario: num };
      return copy;
    });
  };

  const handleObsChange = (index: number, valor: string) => {
    setItemsForm((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], observaciones: valor };
      return copy;
    });
  };

  const totalNetoCotizado = itemsForm.reduce(
    (acc, it) => acc + it.precioUnitario * it.cantidadDisponible,
    0,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    const itemsValidos = itemsForm.filter((it) => it.precioUnitario > 0);
    if (itemsValidos.length === 0) {
      setErrorMsg("Ingrese el precio unitario de al menos un insumo para enviar su cotización.");
      return;
    }

    try {
      setEnviando(true);
      setErrorMsg(null);
      const res = await fetch("/api/cotizaciones/responder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          // Solo las líneas con precio: el servidor marca el resto como "no disponible".
          items: itemsValidos.map((it) => ({
            itemSolicitudId: it.itemSolicitudId,
            precioUnitario: it.precioUnitario,
            cantidadDisponible: it.cantidadDisponible,
            observaciones: it.observaciones,
          })),
          plazoEntregaDias,
          validezOfertaDias,
          formaPago,
          notas,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "No se pudo registrar la oferta.");
        return;
      }

      setEnviadoExito(true);
    } catch {
      setErrorMsg("Error de conexión al enviar la cotización.");
    } finally {
      setEnviando(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-dvh bg-[var(--bg-base)] flex items-center justify-center p-4">
        <B2BPanel relleno="amplio" marcas className="max-w-md w-full text-center">
          <Clock className="w-8 h-8 mx-auto mb-3 animate-spin text-[var(--primary)]" />
          <h1 className="text-sm font-semibold font-display text-[var(--text-primary)]">
            Cargando solicitud de cotización
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Verificando credencial de acceso seguro...
          </p>
        </B2BPanel>
      </main>
    );
  }

  if (errorMsg && !cotizacionData) {
    return (
      <main className="min-h-dvh bg-[var(--bg-base)] flex items-center justify-center p-4">
        <B2BPanel relleno="amplio" marcas className="max-w-md w-full text-center">
          <AlertCircle className="w-10 h-10 mx-auto mb-3 text-[var(--status-error)]" />
          <h1 className="text-base font-bold font-display text-[var(--text-primary)]">
            Enlace no disponible
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-2">{errorMsg}</p>
        </B2BPanel>
      </main>
    );
  }

  if (enviadoExito) {
    return (
      <main className="min-h-dvh bg-[var(--bg-base)] flex items-center justify-center p-4">
        <B2BPanel relleno="amplio" marcas className="max-w-lg w-full">
          <div className="text-center">
            <CheckCircle2 className="w-12 h-12 mx-auto mb-3 text-[var(--status-success)]" />
            <h1 className="text-lg font-bold font-display text-[var(--text-primary)]">
              Cotización enviada exitosamente
            </h1>
            <p className="text-xs text-[var(--text-secondary)] mt-2">
              Muchas gracias. Su oferta ha sido ingresada directamente al cuadro comparativo del proyecto.
            </p>
            <div className="mt-6 text-left">
              <B2BPanel relleno="normal" className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">Total Neto Cotizado:</span>
                  <span className="font-mono font-bold text-[var(--text-primary)]">
                    {formatCLP(totalNetoCotizado)}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">Plazo de Entrega:</span>
                  <span className="font-mono text-[var(--text-primary)]">{plazoEntregaDias} días corridos</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">Condición de Pago:</span>
                  <span className="text-[var(--text-primary)]">{formaPago}</span>
                </div>
              </B2BPanel>
            </div>
          </div>
        </B2BPanel>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-[var(--bg-base)] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <header className="border-b border-[var(--border-default)] pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 flex items-center justify-center bg-[var(--text-primary)] text-[var(--bg-surface)] font-black text-sm">
              OP
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-mono">
                Portal de Proveedores Oficial
              </span>
              <h1 className="text-lg font-bold font-display text-[var(--text-primary)]">
                Solicitud de Cotización
              </h1>
            </div>
          </div>
          <B2BBadge tono="ok">Acceso Seguro sin Registro</B2BBadge>
        </header>

        {errorMsg && (
          <div
            className="p-3 border border-[var(--status-error)] text-[var(--status-error)] text-xs flex items-center gap-2"
            style={{ background: "var(--bg-surface)" }}
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {cotizacionData && (
          <form onSubmit={handleSubmit} className="space-y-6">
            <B2BPanel relleno="normal" marcas>
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                    Estimado Proveedor
                  </span>
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    {cotizacionData.proveedorNombre}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    {cotizacionData.titulo}
                  </p>
                  {cotizacionData.descripcion && (
                    <p className="text-xs text-[var(--text-muted)] mt-1 italic">
                      «{cotizacionData.descripcion}»
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-2 shrink-0 text-xs">
                  {cotizacionData.fechaLimite && (
                    <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                      <Calendar className="w-3.5 h-3.5 text-[var(--primary)]" />
                      <span>Cierre: {formatFechaCL(cotizacionData.fechaLimite)}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                    <FileText className="w-3.5 h-3.5 text-[var(--primary)]" />
                    <span>Moneda: {cotizacionData.moneda}</span>
                  </div>
                </div>
              </div>
            </B2BPanel>

            <TablaItemsCotizacion
              items={itemsForm}
              totalNeto={totalNetoCotizado}
              onPrecioChange={handlePrecioChange}
              onObsChange={handleObsChange}
            />

            <CondicionesOfertaForm
              plazoEntregaDias={plazoEntregaDias}
              validezOfertaDias={validezOfertaDias}
              formaPago={formaPago}
              notas={notas}
              onPlazoChange={setPlazoEntregaDias}
              onValidezChange={setValidezOfertaDias}
              onFormaPagoChange={setFormaPago}
              onNotasChange={setNotas}
            />

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
              <span className="text-[10px] text-[var(--text-muted)]">
                Al enviar esta cotización, declara la vigencia y validez de los precios ingresados.
              </span>
              <B2BButton
                type="submit"
                variant="primary"
                tamano="lg"
                icon={Send}
                cargando={enviando}
                disabled={enviando || totalNetoCotizado === 0}
              >
                Enviar Cotización
              </B2BButton>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
