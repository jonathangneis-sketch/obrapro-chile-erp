"use client";

/** Un camión de hormigón y sus probetas: datos, estado derivado y resultado. */
import { useState } from "react";
import { FlaskConical, Pencil, Plus } from "lucide-react";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BField } from "@/components/b2b/B2BField";
import { B2BInput } from "@/components/b2b/B2BInput";
import { B2BModal } from "@/components/b2b/B2BModal";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Dato, irAlPrimerError, PendienteDeEnviar } from "@/components/calidad/comunes";
import { etiquetaPartida, leerMedida } from "@/lib/domain/calidad/comun";
import {
  bajoLoEspecificado,
  estadoProbeta,
  fechaEnsayo,
  formProbeta,
  probetasDe,
  validarProbeta,
  type Errores,
  type EstadoProbeta,
  type FormProbeta,
  type Hormigonado,
  type Probeta,
} from "@/lib/domain/calidad/hormigones";
import { formatUnidad } from "@/lib/formato";
import { fechaISOLocal, formatFechaCL } from "@/lib/utils/fechaChile";

const BADGE: Record<EstadoProbeta, "pendiente" | "observado" | "aprobado"> = {
  "Por ensayar": "pendiente",
  "Vencida sin resultado": "observado",
  "Con resultado": "aprobado",
};

export function DetalleHormigonado({
  h,
  soloLectura,
  onCerrar,
  onEditar,
  onGuardarProbeta,
  onQuitarProbeta,
  onCrearNC,
}: {
  h: Hormigonado;
  soloLectura: boolean;
  onCerrar: () => void;
  onEditar: () => void;
  onGuardarProbeta: (form: FormProbeta, probetaId?: string) => boolean;
  onQuitarProbeta: (p: Probeta) => void;
  onCrearNC: (p: Probeta) => void;
}) {
  /** Probeta que pide un segundo toque para quitarse. */
  const [porQuitar, setPorQuitar] = useState<string | null>(null);
  /** null = nada abierto; "nueva" o el id de la probeta en edición. */
  const [editando, setEditando] = useState<string | null>(null);
  const hoy = fechaISOLocal();
  const probetas = probetasDe(h);

  return (
    <B2BModal
      abierto
      onCerrar={onCerrar}
      titulo={`Guía ${h.guia} · ${formatUnidad(h.volumenM3, "m³")}`}
      descripcion={`${h.proveedor} · ${formatFechaCL(h.fecha)} ${h.hora}`}
      icono={FlaskConical}
      variante="lateral"
      cerrarAlClicFuera={editando === null}
      pie={
        <>
          {!soloLectura && (
            <B2BButton variant="outline" icon={Pencil} onClick={onEditar}>
              Corregir datos
            </B2BButton>
          )}
          <B2BButton variant="ghost" onClick={onCerrar}>
            Cerrar
          </B2BButton>
        </>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <StatusBadge
          status={h.recepcion === "aceptado" ? "aprobado" : "observado"}
          label={h.recepcion === "aceptado" ? "Aceptado" : "Rechazado"}
        />
        <PendienteDeEnviar visible={h.pendienteDeEnviar} />
      </div>
      <dl className="mb-6 grid grid-cols-2 gap-4 text-caption">
        <Dato t="Partida" v={etiquetaPartida(h)} />
        <Dato t="Elemento o lugar" v={h.ubicacion} />
        <Dato t="Tipo de hormigón" v={h.tipoHormigon} />
        <Dato t="Patente o mixer" v={h.mixer} />
        <Dato t="Cono especificado" v={formatUnidad(h.conoEspecificado, "cm", "—")} />
        <Dato t="Cono medido" v={formatUnidad(h.conoMedido, "cm", "—")} />
        <Dato t="Responsable" v={h.responsable} />
        {h.motivoRechazo && <Dato t="Motivo del rechazo" v={h.motivoRechazo} />}
        {h.observaciones && <Dato t="Observaciones" v={h.observaciones} />}
      </dl>

      <h3 className="mb-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">Probetas</h3>
      {probetas.length === 0 && editando === null && (
        <p className="mb-4 text-caption text-[var(--text-secondary)]">Sin probetas registradas en este camión.</p>
      )}
      <ul className="space-y-2" aria-label="Probetas">
        {probetas.map((p) => {
          const estado = estadoProbeta(p, h.fecha, hoy);
          const bajo = bajoLoEspecificado(p);
          const nc = h.noConformidades?.[p.id];
          if (editando === p.id)
            return (
              <li key={p.id}>
                <EditorProbeta
                  h={h}
                  probeta={p}
                  onGuardar={(f) => onGuardarProbeta(f, p.id)}
                  onCerrar={() => setEditando(null)}
                />
              </li>
            );
          return (
            <li key={p.id}>
              <B2BPanel relleno="compacto" className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 break-words text-cuerpo font-semibold text-[var(--text-primary)]">{p.codigo}</span>
                  <StatusBadge status={BADGE[estado]} label={estado} />
                  {bajo && <B2BBadge tono="alerta">Bajo lo especificado</B2BBadge>}
                </div>
                <p className="text-caption text-[var(--text-secondary)]">
                  Ensayo a {p.edadDias} días: {formatFechaCL(fechaEnsayo(h.fecha, p.edadDias))}
                  {p.laboratorio ? ` · ${p.laboratorio}` : ""}
                  {p.certificado ? ` · Certificado ${p.certificado}` : ""}
                </p>
                <p className="text-caption text-[var(--text-secondary)]">
                  Especificada {formatUnidad(p.resistenciaEspecificada, "MPa", "sin dato")} · Obtenida{" "}
                  {formatUnidad(p.resistenciaObtenida, "MPa", "sin resultado")}
                  {p.fechaResultado ? ` (${formatFechaCL(p.fechaResultado)})` : ""}
                </p>
                {bajo && (
                  <p className="text-caption text-[var(--text-secondary)]">
                    Es una comparación simple de los dos números. No reemplaza la evaluación estadística de la norma ni el
                    criterio del profesional a cargo.
                  </p>
                )}
                {nc && <p className="text-caption font-semibold text-[var(--text-primary)]">No conformidad {nc}</p>}
                {!soloLectura && (
                  <div className="flex flex-wrap gap-2">
                    <B2BButton variant="outline" className="whitespace-normal" onClick={() => setEditando(p.id)}>
                      {estado === "Con resultado" ? "Corregir" : "Ingresar resultado"}
                    </B2BButton>
                    {p.resistenciaObtenida == null && !nc && (
                      <B2BButton
                        variant="ghost"
                        className="whitespace-normal"
                        onClick={() => (porQuitar === p.id ? onQuitarProbeta(p) : setPorQuitar(p.id))}
                      >
                        {porQuitar === p.id ? "Sí, quitar" : "Quitar"}
                      </B2BButton>
                    )}
                    {bajo && !nc && (
                      <B2BButton className="whitespace-normal" onClick={() => onCrearNC(p)}>
                        Crear no conformidad
                      </B2BButton>
                    )}
                  </div>
                )}
              </B2BPanel>
            </li>
          );
        })}
      </ul>
      {editando === "nueva" ? (
        <div className="mt-2">
          <EditorProbeta
            h={h}
            // Laboratorio y resistencia especificada se repiten de la última probeta del mismo camión.
            sugerida={probetas.at(-1)}
            onGuardar={(f) => onGuardarProbeta(f)}
            onCerrar={() => setEditando(null)}
          />
        </div>
      ) : (
        !soloLectura &&
        editando === null && (
          <B2BButton variant="outline" icon={Plus} className="mt-4 w-full" onClick={() => setEditando("nueva")}>
            Agregar probeta
          </B2BButton>
        )
      )}
    </B2BModal>
  );
}

function EditorProbeta({
  h,
  probeta,
  sugerida,
  onGuardar,
  onCerrar,
}: {
  h: Hormigonado;
  probeta?: Probeta;
  sugerida?: Probeta;
  onGuardar: (f: FormProbeta) => boolean;
  onCerrar: () => void;
}) {
  const [form, setForm] = useState<FormProbeta>(() =>
    formProbeta(
      probeta ?? { laboratorio: sugerida?.laboratorio, resistenciaEspecificada: sugerida?.resistenciaEspecificada },
    ),
  );
  const [errores, setErrores] = useState<Errores<FormProbeta>>({});
  const campo = (k: keyof FormProbeta) => ({
    value: form[k],
    onChange: (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value })),
  });
  const edad = leerMedida(form.edadDias);
  const ensayo = edad !== null && Number.isInteger(edad) && edad > 0 && edad < 1000 ? fechaEnsayo(h.fecha, edad) : null;

  const guardar = () => {
    const e = validarProbeta(form, {
      hoy: fechaISOLocal(),
      fechaToma: h.fecha,
      codigosUsados: probetasDe(h).filter((p) => p.id !== probeta?.id).map((p) => p.codigo),
    });
    setErrores(e);
    if (Object.keys(e).length > 0) return irAlPrimerError();
    if (onGuardar(form)) onCerrar();
  };

  return (
    <B2BPanel relleno="compacto" className="">
      <div className="grid gap-4 @md:grid-cols-2">
        <B2BField id="pr-cod" label="Código" required error={errores.codigo}>
          <B2BInput {...campo("codigo")} />
        </B2BField>
        <B2BField
          id="pr-edad"
          label="Edad de ensayo (días)"
          required
          error={errores.edadDias}
          help={ensayo ? `Se ensaya el ${formatFechaCL(ensayo)}.` : "La fecha de ensayo se calcula desde la toma."}
        >
          <B2BInput inputMode="numeric" {...campo("edadDias")} />
        </B2BField>
        <B2BField id="pr-lab" label="Laboratorio">
          <B2BInput {...campo("laboratorio")} />
        </B2BField>
        <B2BField
          id="pr-esp"
          label="Resistencia especificada (MPa)"
          error={errores.resistenciaEspecificada}
          help="La que piden las especificaciones de tu obra."
        >
          <B2BInput inputMode="decimal" {...campo("resistenciaEspecificada")} />
        </B2BField>
        <B2BField id="pr-obt" label="Resistencia obtenida (MPa)" error={errores.resistenciaObtenida} help="Déjala vacía hasta tener el resultado.">
          <B2BInput inputMode="decimal" {...campo("resistenciaObtenida")} />
        </B2BField>
        <B2BField id="pr-fres" label="Fecha del resultado" error={errores.fechaResultado}>
          <B2BInput type="date" {...campo("fechaResultado")} />
        </B2BField>
        <B2BField id="pr-cert" label="N° de certificado">
          <B2BInput {...campo("certificado")} />
        </B2BField>
      </div>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <B2BButton variant="ghost" onClick={onCerrar}>
          Cancelar
        </B2BButton>
        <B2BButton onClick={guardar}>Guardar probeta</B2BButton>
      </div>
    </B2BPanel>
  );
}
