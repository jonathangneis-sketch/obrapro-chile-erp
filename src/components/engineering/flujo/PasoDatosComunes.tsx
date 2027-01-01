"use client";

/** Paso «Datos»: lo que comparten todas las especialidades, ingresado una sola vez. */

import { B2BField } from "@/components/b2b/B2BField";
import { B2BInput, B2BSelect } from "@/components/b2b/B2BInput";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import {
  PROFESIONAL_VACIO,
  type CampoDato,
  type DatosProyectoIng,
  type ProfesionalProyecto,
} from "@/lib/ingenieria/datosProyecto";
import {
  CLASES_LICENCIA,
  etiquetaLicencia,
  normalizarClaseLicencia,
} from "@/lib/ingenieria/licenciaSEC";

interface Props {
  datos: DatosProyectoIng;
  onChange: (cambios: Partial<DatosProyectoIng>) => void;
  requeridos: readonly CampoDato[];
  /** Pide la clase de licencia del profesional (eléctrico, gas). */
  pedirLicencia?: boolean;
  /** Prefijo de ids para que dos pasos en la misma pantalla no choquen. */
  prefijo?: string;
}

export default function PasoDatosComunes({
  datos,
  onChange,
  requeridos,
  pedirLicencia,
  prefijo = "dc",
}: Props) {
  const req = (c: CampoDato) => requeridos.includes(c);
  const profesional: ProfesionalProyecto =
    datos.profesionales[0] ?? PROFESIONAL_VACIO;
  const cambiarProfesional = (cambios: Partial<ProfesionalProyecto>) =>
    onChange({
      profesionales: [
        { ...profesional, ...cambios },
        ...datos.profesionales.slice(1),
      ],
    });
  const num = (v: string) =>
    v.trim() === "" ? null : Number(v.replace(",", "."));

  return (
    <div className="grid gap-6">
      <B2BPanel relleno="normal" className="grid gap-4 @2xl:grid-cols-2">
        <B2BField
          id={`${prefijo}-propietario`}
          label="Propietario o mandante"
          required={req("propietario")}
        >
          <B2BInput
            value={datos.propietario}
            onChange={(e) => onChange({ propietario: e.target.value })}
          />
        </B2BField>
        <B2BField
          id={`${prefijo}-direccion`}
          label="Dirección de la obra"
          required={req("direccion")}
        >
          <B2BInput
            value={datos.direccion}
            onChange={(e) => onChange({ direccion: e.target.value })}
          />
        </B2BField>
        <B2BField
          id={`${prefijo}-comuna`}
          label="Comuna"
          required={req("comuna")}
        >
          <B2BInput
            value={datos.comuna}
            onChange={(e) => onChange({ comuna: e.target.value })}
          />
        </B2BField>
        <B2BField id={`${prefijo}-region`} label="Región">
          <B2BInput
            value={datos.region}
            onChange={(e) => onChange({ region: e.target.value })}
          />
        </B2BField>
        <B2BField id={`${prefijo}-rol`} label="Rol de avalúo (opcional)">
          <B2BInput
            value={datos.rol}
            onChange={(e) => onChange({ rol: e.target.value })}
          />
        </B2BField>
        <B2BField
          id={`${prefijo}-destino`}
          label="Destino de la edificación"
          required={req("destino")}
        >
          <B2BInput
            value={datos.destino}
            onChange={(e) => onChange({ destino: e.target.value })}
          />
        </B2BField>
        <div className="grid grid-cols-2 gap-4">
          <B2BField
            id={`${prefijo}-sup`}
            label="Superficie (m²)"
            required={req("superficieM2")}
          >
            <B2BInput
              inputMode="decimal"
              value={datos.superficieM2 ?? ""}
              onChange={(e) => onChange({ superficieM2: num(e.target.value) })}
            />
          </B2BField>
          <B2BField id={`${prefijo}-pisos`} label="Pisos">
            <B2BInput
              inputMode="numeric"
              value={datos.pisos ?? ""}
              onChange={(e) => onChange({ pisos: num(e.target.value) })}
            />
          </B2BField>
        </div>
      </B2BPanel>

      <B2BPanel relleno="normal" className="grid gap-4 @2xl:grid-cols-2">
        <h3 className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)] @2xl:col-span-2">
          Profesional responsable
        </h3>
        <B2BField
          id={`${prefijo}-prof-nombre`}
          label="Nombre"
          required={req("profesional")}
        >
          <B2BInput
            value={profesional.nombre}
            onChange={(e) => cambiarProfesional({ nombre: e.target.value })}
          />
        </B2BField>
        <B2BField
          id={`${prefijo}-prof-rut`}
          label="RUT"
          required={req("profesional")}
        >
          <B2BInput
            value={profesional.rut}
            placeholder="12.345.678-5"
            onChange={(e) => cambiarProfesional({ rut: e.target.value })}
          />
        </B2BField>
        <B2BField id={`${prefijo}-prof-titulo`} label="Título o especialidad">
          <B2BInput
            value={profesional.titulo}
            onChange={(e) => cambiarProfesional({ titulo: e.target.value })}
          />
        </B2BField>
        <B2BField
          id={`${prefijo}-prof-registro`}
          label="N° de licencia o registro"
        >
          <B2BInput
            value={profesional.registro}
            onChange={(e) => cambiarProfesional({ registro: e.target.value })}
          />
        </B2BField>
        {pedirLicencia && (
          <B2BField id={`${prefijo}-prof-clase`} label="Clase de licencia">
            <B2BSelect
              value={profesional.licenciaClase ?? ""}
              onChange={(e) =>
                cambiarProfesional({
                  licenciaClase: e.target.value
                    ? normalizarClaseLicencia(e.target.value)
                    : null,
                })
              }
            >
              <option value="">Sin indicar</option>
              {CLASES_LICENCIA.map((c) => (
                <option key={c} value={c}>
                  {etiquetaLicencia(c)}
                </option>
              ))}
            </B2BSelect>
          </B2BField>
        )}
      </B2BPanel>
    </div>
  );
}
