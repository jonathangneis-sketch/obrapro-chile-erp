"use client";

/** Crear, revisar y aprobar un protocolo. Aprobado queda solo para lectura. */
import { useState } from "react";
import { ClipboardList, Plus, Trash2 } from "lucide-react";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BField } from "@/components/b2b/B2BField";
import { B2BInput, B2BSelect } from "@/components/b2b/B2BInput";
import { B2BModal } from "@/components/b2b/B2BModal";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { CAMPO_TEXTO_NC as CAMPO_TEXTO } from "@/components/calidad/DetalleNoConformidad";
import { Dato, irAlPrimerError, PendienteDeEnviar, SelectorPartida } from "@/components/calidad/comunes";
import { etiquetaPartida } from "@/lib/domain/calidad/comun";
import type { Errores } from "@/lib/domain/calidad/hormigones";
import {
  copiarPuntos,
  EJEMPLOS_PUNTOS,
  estadoProtocolo,
  formProtocolo,
  motivoNoAprobable,
  nombreTipoProtocolo,
  RESULTADOS_PUNTO,
  TIPOS_PROTOCOLO,
  validarProtocolo,
  type EstadoProtocolo,
  type FormProtocolo,
  type Protocolo,
  type PuntoProtocolo,
} from "@/lib/domain/calidad/protocolos";
import { formatFechaHoraChile } from "@/lib/formato/fecha";
import type { Partida } from "@/lib/services/presupuestoMaestroService";
import { fechaISOLocal, formatFechaCL } from "@/lib/utils/fechaChile";

export const BADGE_PROTOCOLO: Record<EstadoProtocolo, "pendiente" | "observado" | "aprobado"> = {
  Borrador: "pendiente",
  Observado: "observado",
  Aprobado: "aprobado",
};

const nuevoId = () => crypto.randomUUID();

export function DetalleProtocolo({
  actual,
  anteriores,
  partidas,
  cargandoPartidas,
  soloLectura,
  onGuardar,
  onAprobar,
  onCrearNC,
  onCerrar,
}: {
  actual?: Protocolo;
  /** Protocolos ya registrados, para copiar sus puntos. */
  anteriores: Protocolo[];
  partidas: Partida[];
  cargandoPartidas: boolean;
  soloLectura: boolean;
  onGuardar: (form: FormProtocolo) => boolean;
  onAprobar: (form: FormProtocolo) => boolean;
  onCrearNC: (form: FormProtocolo, punto: PuntoProtocolo) => void;
  onCerrar: () => void;
}) {
  const [inicial] = useState<FormProtocolo>(() => formProtocolo(actual ?? { fecha: fechaISOLocal() }));
  const [form, setForm] = useState<FormProtocolo>(inicial);
  const [errores, setErrores] = useState<Errores<FormProtocolo>>({});
  const [confirmando, setConfirmando] = useState(false);

  // Si otra persona lo aprobó mientras estaba abierto, pasa a lectura con lo aprobado.
  const bloqueado = soloLectura || (!!actual && estadoProtocolo(actual) === "Aprobado");
  const datos = bloqueado && actual ? formProtocolo(actual) : form;
  const hayCambios = !bloqueado && JSON.stringify(form) !== JSON.stringify(inicial);
  const motivo = motivoNoAprobable(datos.puntos);

  const poner = (cambios: Partial<FormProtocolo>) => {
    setConfirmando(false);
    setForm((f) => ({ ...f, ...cambios }));
  };
  const cambiarPunto = (id: string, cambios: Partial<PuntoProtocolo>) =>
    poner({ puntos: form.puntos.map((p) => (p.id === id ? { ...p, ...cambios } : p)) });

  const validar = (): boolean => {
    const e = validarProtocolo(form, { hoy: fechaISOLocal(), exigePartida: partidas.length > 0 });
    setErrores(e);
    if (Object.keys(e).length === 0) return true;
    setConfirmando(false);
    irAlPrimerError();
    return false;
  };

  const agregarDesde = (origen: string) => {
    const textos =
      origen === "ejemplo"
        ? EJEMPLOS_PUNTOS[form.tipo || "otro"]
        : (anteriores.find((p) => p.id === origen)?.puntos.map((p) => p.texto) ?? []);
    if (textos.length) poner({ puntos: [...form.puntos, ...copiarPuntos(textos, nuevoId)] });
  };
  const hayEjemplo = form.tipo !== "" && EJEMPLOS_PUNTOS[form.tipo].length > 0;
  const copiables = anteriores.filter((p) => p.id !== actual?.id).slice(0, 30);

  return (
    <B2BModal
      abierto
      onCerrar={onCerrar}
      titulo={actual ? `Protocolo ${nombreTipoProtocolo(actual)}` : "Nuevo protocolo"}
      descripcion={actual ? `${actual.ubicacion} · ${formatFechaCL(actual.fecha)}` : undefined}
      icono={ClipboardList}
      variante="lateral"
      cerrarAlClicFuera={!hayCambios}
      pie={
        bloqueado ? (
          <B2BButton variant="ghost" onClick={onCerrar}>
            Cerrar
          </B2BButton>
        ) : confirmando ? (
          <>
            <p className="w-full text-caption text-[var(--text-primary)]">
              Al aprobar queda tu nombre y la fecha, y ya no se podrá editar.
            </p>
            <B2BButton variant="ghost" onClick={() => setConfirmando(false)}>
              Volver
            </B2BButton>
            <B2BButton onClick={() => validar() && onAprobar(form) && onCerrar()}>Sí, aprobar</B2BButton>
          </>
        ) : (
          <>
            {motivo && form.puntos.length > 0 && <p className="w-full text-caption text-[var(--text-secondary)]">{motivo}</p>}
            <B2BButton variant="outline" onClick={() => validar() && onGuardar(form) && onCerrar()}>
              Guardar
            </B2BButton>
            <B2BButton disabled={motivo !== null} onClick={() => validar() && setConfirmando(true)}>
              Aprobar
            </B2BButton>
          </>
        )
      }
    >
      {actual && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <StatusBadge status={BADGE_PROTOCOLO[estadoProtocolo(actual)]} label={estadoProtocolo(actual)} />
          <PendienteDeEnviar visible={actual.pendienteDeEnviar} />
          {estadoProtocolo(actual) === "Aprobado" && (
            <span className="text-caption text-[var(--text-secondary)]">
              Por {actual.aprobadoPorNombre ?? "usuario sin nombre registrado"}, {formatFechaHoraChile(actual.aprobadoEn)}
            </span>
          )}
        </div>
      )}

      {bloqueado ? (
        <dl className="mb-6 grid grid-cols-2 gap-4 text-caption">
          <Dato t="Partida" v={etiquetaPartida(datos)} />
          <Dato t="Elemento o lugar" v={datos.ubicacion} />
        </dl>
      ) : (
        <div className="mb-6 grid gap-4 @md:grid-cols-2">
          <B2BField id="p-tipo" label="Tipo" required error={errores.tipo}>
            <B2BSelect value={form.tipo} onChange={(e) => poner({ tipo: e.target.value as FormProtocolo["tipo"] })}>
              <option value="">Elegir…</option>
              {TIPOS_PROTOCOLO.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </B2BSelect>
          </B2BField>
          <B2BField
            id="p-nombre"
            label="Nombre"
            required={form.tipo === "otro"}
            error={errores.nombre}
            help={form.tipo === "otro" ? "Qué se inspecciona." : "Opcional."}
          >
            <B2BInput value={form.nombre} onChange={(e) => poner({ nombre: e.target.value })} />
          </B2BField>
          <SelectorPartida
            id="p-partida"
            valor={form}
            partidas={partidas}
            cargando={cargandoPartidas}
            error={errores.partidaId}
            onCambiar={poner}
          />
          <B2BField id="p-ubic" label="Elemento o lugar" required error={errores.ubicacion} help="Ej.: muro eje 2, piso 1.">
            <B2BInput value={form.ubicacion} onChange={(e) => poner({ ubicacion: e.target.value })} />
          </B2BField>
          <B2BField id="p-fecha" label="Fecha" required error={errores.fecha}>
            <B2BInput type="date" value={form.fecha} onChange={(e) => poner({ fecha: e.target.value })} />
          </B2BField>
        </div>
      )}

      <h3 className="mb-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">Puntos a revisar</h3>
      {errores.puntos && !bloqueado && (
        <p role="alert" className="mb-2 text-caption text-[var(--status-error)]">
          {errores.puntos}
        </p>
      )}
      <ol className="space-y-2" aria-label="Puntos a revisar">
        {datos.puntos.map((p, i) => {
          const nc = actual?.noConformidades?.[p.id];
          return (
            <li key={p.id}>
              <B2BPanel relleno="compacto" className="space-y-2">
                {bloqueado ? (
                  <>
                    <p className="break-words text-cuerpo text-[var(--text-primary)]">
                      {i + 1}. {p.texto}
                    </p>
                    <p className="text-caption text-[var(--text-secondary)]">
                      {RESULTADOS_PUNTO.find((r) => r.id === p.resultado)?.nombre ?? "Sin revisar"}
                      {p.nota ? ` · ${p.nota}` : ""}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="flex items-start gap-2">
                      <textarea
                        aria-label={`Punto ${i + 1}`}
                        rows={2}
                        className={`${CAMPO_TEXTO} min-h-11`}
                        value={p.texto}
                        placeholder="Qué se revisa"
                        onChange={(e) => cambiarPunto(p.id, { texto: e.target.value })}
                      />
                      <B2BButton
                        variant="ghost"
                        tamano="icono"
                        icon={Trash2}
                        aria-label={`Quitar punto ${i + 1}`}
                        onClick={() => poner({ puntos: form.puntos.filter((x) => x.id !== p.id) })}
                      />
                    </div>
                    <div role="group" aria-label={`Resultado del punto ${i + 1}`} className="grid grid-cols-1 gap-2 min-[300px]:grid-cols-3">
                      {RESULTADOS_PUNTO.map((r) => (
                        <B2BButton
                          key={r.id}
                          type="button"
                          aria-pressed={p.resultado === r.id}
                          variant={p.resultado === r.id ? (r.id === "no_conforme" ? "peligro" : "primary") : "outline"}
                          className="min-h-11 min-w-0 whitespace-normal px-1 tracking-normal"
                          onClick={() => cambiarPunto(p.id, { resultado: p.resultado === r.id ? undefined : r.id })}
                        >
                          {r.nombre}
                        </B2BButton>
                      ))}
                    </div>
                    <B2BInput
                      aria-label={`Nota del punto ${i + 1}`}
                      placeholder="Nota (opcional)"
                      value={p.nota ?? ""}
                      onChange={(e) => cambiarPunto(p.id, { nota: e.target.value })}
                    />
                  </>
                )}
                {nc && <p className="text-caption font-semibold text-[var(--text-primary)]">No conformidad {nc}</p>}
                {!bloqueado && !nc && p.resultado === "no_conforme" &&
                  (actual ? (
                    <B2BButton variant="outline" className="w-full whitespace-normal" onClick={() => validar() && onCrearNC(form, p)}>
                      Guardar y crear no conformidad
                    </B2BButton>
                  ) : (
                    <p className="text-caption text-[var(--text-secondary)]">Guarda el protocolo y ábrelo para crear la no conformidad.</p>
                  ))}
              </B2BPanel>
            </li>
          );
        })}
      </ol>

      {!bloqueado && (
        <div className="mt-4 grid gap-4">
          <B2BButton variant="outline" icon={Plus} onClick={() => poner({ puntos: [...form.puntos, { id: nuevoId(), texto: "" }] })}>
            Agregar punto
          </B2BButton>
          {(hayEjemplo || copiables.length > 0) && (
            <B2BField
              id="p-copiar"
              label="Agregar puntos desde"
              help={hayEjemplo ? "Los puntos de ejemplo son editables: ajústalos a tus especificaciones." : undefined}
            >
              <B2BSelect value="" onChange={(e) => agregarDesde(e.target.value)}>
                <option value="">Elegir…</option>
                {hayEjemplo && <option value="ejemplo">Ejemplo editable, ajusta a tus especificaciones</option>}
                {copiables.map((p) => (
                  <option key={p.id} value={p.id}>
                    {`Copiar de ${nombreTipoProtocolo(p)}, ${p.ubicacion} (${formatFechaCL(p.fecha)})`}
                  </option>
                ))}
              </B2BSelect>
            </B2BField>
          )}
        </div>
      )}
    </B2BModal>
  );
}
