"use client";

/** Registro o corrección de un camión de hormigón. */
import { useState } from "react";
import { Copy, Truck } from "lucide-react";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BField } from "@/components/b2b/B2BField";
import { B2BInput } from "@/components/b2b/B2BInput";
import { B2BModal } from "@/components/b2b/B2BModal";
import { CAMPO_TEXTO_NC as CAMPO_TEXTO } from "@/components/calidad/DetalleNoConformidad";
import { horaAhora, irAlPrimerError, SelectorPartida } from "@/components/calidad/comunes";
import {
  formHormigonado,
  repetirDatosCamion,
  validarHormigonado,
  type Errores,
  type FormHormigonado as Form,
  type Hormigonado,
} from "@/lib/domain/calidad/hormigones";
import type { Partida } from "@/lib/services/presupuestoMaestroService";
import { fechaISOLocal } from "@/lib/utils/fechaChile";

export function FormHormigonado({
  actual,
  anterior,
  registrados = [],
  partidas,
  cargandoPartidas,
  onGuardar,
  onCerrar,
}: {
  actual?: Hormigonado;
  /** Último camión registrado: ofrece repetir sus datos comunes. */
  anterior?: Hormigonado;
  /** Camiones ya registrados: avisa si la guía se repite. */
  registrados?: readonly Hormigonado[];
  partidas: Partida[];
  cargandoPartidas: boolean;
  /** Devuelve true si quedó guardado en el equipo. */
  onGuardar: (form: Form) => boolean;
  onCerrar: () => void;
}) {
  const [form, setForm] = useState<Form>(() =>
    formHormigonado(actual ?? { fecha: fechaISOLocal(), hora: horaAhora() }),
  );
  const [errores, setErrores] = useState<Errores<Form>>({});
  const poner = (cambios: Partial<Form>) => setForm((f) => ({ ...f, ...cambios }));
  const campo = (k: Exclude<keyof Form, "partidaId" | "partidaCodigo" | "partidaNombre" | "recepcion">) => ({
    value: form[k],
    onChange: (e: { target: { value: string } }) => poner({ [k]: e.target.value }),
  });

  const igual = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const guiaRepetida =
    form.guia.trim() !== "" &&
    registrados.some((r) => r.id !== actual?.id && igual(r.guia, form.guia) && igual(r.proveedor, form.proveedor));

  const guardar = () => {
    const e = validarHormigonado(form, { hoy: fechaISOLocal(), exigePartida: partidas.length > 0 });
    setErrores(e);
    if (Object.keys(e).length > 0) return irAlPrimerError();
    if (onGuardar(form)) onCerrar();
  };

  return (
    <B2BModal
      abierto
      onCerrar={onCerrar}
      titulo={actual ? `Corregir guía ${actual.guia}` : "Registrar camión"}
      icono={Truck}
      cerrarAlClicFuera={false}
      pie={
        <>
          <B2BButton variant="ghost" onClick={onCerrar}>
            Cancelar
          </B2BButton>
          <B2BButton onClick={guardar}>Guardar</B2BButton>
        </>
      }
    >
      {!actual && anterior && (
        <B2BButton
          variant="outline"
          icon={Copy}
          className="mb-4 w-full whitespace-normal py-2"
          onClick={() => setForm((f) => repetirDatosCamion(f, anterior))}
        >
          Repetir datos del último camión
        </B2BButton>
      )}
      <div className="grid gap-4 @md:grid-cols-2">
        <B2BField id="h-fecha" label="Fecha" required error={errores.fecha}>
          <B2BInput type="date" {...campo("fecha")} />
        </B2BField>
        <B2BField id="h-hora" label="Hora" required error={errores.hora}>
          <B2BInput type="time" {...campo("hora")} />
        </B2BField>
        <SelectorPartida
          id="h-partida"
          valor={form}
          partidas={partidas}
          cargando={cargandoPartidas}
          error={errores.partidaId}
          onCambiar={poner}
        />
        <B2BField id="h-ubic" label="Elemento o lugar" required error={errores.ubicacion} help="Ej.: losa piso 2, eje 3.">
          <B2BInput {...campo("ubicacion")} />
        </B2BField>
        <B2BField id="h-prov" label="Proveedor" required error={errores.proveedor}>
          <B2BInput {...campo("proveedor")} />
        </B2BField>
        <B2BField id="h-guia" label="N° de guía" required error={errores.guia} help={guiaRepetida ? "Ojo: esta guía de este proveedor ya está registrada. Si la guardas, sus m³ se suman dos veces." : undefined}>
          <B2BInput {...campo("guia")} />
        </B2BField>
        <B2BField id="h-mixer" label="Patente o N° de mixer">
          <B2BInput {...campo("mixer")} />
        </B2BField>
        <B2BField id="h-tipo" label="Tipo de hormigón" required error={errores.tipoHormigon} help="Tal como aparece en la guía.">
          <B2BInput {...campo("tipoHormigon")} />
        </B2BField>
        <B2BField id="h-vol" label="Volumen (m³)" required error={errores.volumenM3}>
          <B2BInput inputMode="decimal" {...campo("volumenM3")} />
        </B2BField>
        <B2BField id="h-cono-e" label="Cono especificado (cm)" error={errores.conoEspecificado}>
          <B2BInput inputMode="decimal" {...campo("conoEspecificado")} />
        </B2BField>
        <B2BField id="h-cono-m" label="Cono medido (cm)" error={errores.conoMedido}>
          <B2BInput inputMode="decimal" {...campo("conoMedido")} />
        </B2BField>
        <fieldset className="@md:col-span-2">
          <legend className="mb-2 text-caption font-semibold text-[var(--text-primary)]">¿Se recibió el hormigón? *</legend>
          <div className="grid grid-cols-2 gap-2">
            {(["aceptado", "rechazado"] as const).map((r) => (
              <B2BButton
                key={r}
                type="button"
                tamano="lg"
                aria-pressed={form.recepcion === r}
                variant={form.recepcion === r ? "primary" : "outline"}
                className="min-w-0 px-2"
                onClick={() => poner({ recepcion: r })}
              >
                {r === "aceptado" ? "Aceptado" : "Rechazado"}
              </B2BButton>
            ))}
          </div>
          {errores.recepcion && (
            <p role="alert" className="mt-2 text-caption text-[var(--status-error)]">
              {errores.recepcion}
            </p>
          )}
        </fieldset>
        {form.recepcion === "rechazado" && (
          <B2BField id="h-motivo" label="Motivo del rechazo" required error={errores.motivoRechazo} className="@md:col-span-2">
            <textarea className={CAMPO_TEXTO} {...campo("motivoRechazo")} />
          </B2BField>
        )}
        <B2BField id="h-resp" label="Responsable de la recepción" required error={errores.responsable} className="@md:col-span-2">
          <B2BInput {...campo("responsable")} />
        </B2BField>
        <B2BField id="h-obs" label="Observaciones" className="@md:col-span-2">
          <textarea className={CAMPO_TEXTO} {...campo("observaciones")} />
        </B2BField>
      </div>
    </B2BModal>
  );
}
