"use client";

/** Alta, corrección y pasos de un accidente. Nada de aquí borra. */
import { useState } from "react";
import { HardHat } from "lucide-react";
import { B2BButton, B2BField, B2BInput, B2BModal, B2BSelect } from "@/components/b2b";
import { CAMPO_AREA, CAMPO_LINEA } from "@/components/engineering/sso/SelectorPersonas";
import {
  CRITERIOS_GRAVE, TELEFONO_ACCIDENTE_GRAVE, siglaDenuncia, type AccidenteObra,
} from "@/lib/domain/prevencion/accidentes";
import { labelGravedad, type GravedadAccidente } from "@/lib/engines/sso";
import { fechaISOChile } from "@/lib/formato";
import { accidentesObraClient } from "@/lib/services/accidentesObraClient";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";

const GRAVEDADES: GravedadAccidente[] = ["leve", "grave", "fatal", "enfermedad_profesional"];

/** Valor de un campo de fecha y hora en la hora del equipo. */
const ahoraLocal = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
const aInstante = (local: string) => (local && !Number.isNaN(Date.parse(local)) ? new Date(local).toISOString() : "");

function useEnvio(onListo: (a: AccidenteObra) => void) {
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const enviar = async (hacer: () => Promise<AccidenteObra>) => {
    setError(null);
    setEnviando(true);
    try {
      onListo(await hacer());
    } catch (e) {
      setError(mensajeErrorUsuario(e, "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo."));
      setEnviando(false);
    }
  };
  return { error, enviando, enviar };
}

function Pie({ error, enviando, texto, peligro, onCerrar, onEnviar }: {
  error: string | null; enviando: boolean; texto: string; peligro?: boolean; onCerrar: () => void; onEnviar: () => void;
}) {
  return (
    <>
      {error && <p role="alert" className="w-full text-caption text-[var(--status-error)]">{error}</p>}
      <B2BButton variant="ghost" onClick={onCerrar}>Volver</B2BButton>
      <B2BButton variant={peligro ? "peligro" : "primary"} cargando={enviando} onClick={onEnviar}>{texto}</B2BButton>
    </>
  );
}

/** Sin `accidente` registra uno nuevo; con él, lo corrige y pide el motivo. */
export function DatosAccidenteModal({ proyectoId, accidente, onCerrar, onListo }: {
  proyectoId: string;
  accidente: AccidenteObra | null;
  onCerrar: () => void;
  onListo: (a: AccidenteObra) => void;
}) {
  const [clave] = useState(() => crypto.randomUUID());
  const [d, setD] = useState({
    fecha: accidente?.fecha ?? fechaISOChile(), tipo: accidente?.tipo ?? ("leve" as GravedadAccidente), trayecto: accidente?.trayecto ?? false,
    dias: String(accidente?.diasPerdidos ?? 0), area: accidente?.area ?? "", descripcion: accidente?.descripcion ?? "", conocido: ahoraLocal(), motivo: "",
  });
  const cambiar = (c: Partial<typeof d>) => setD((p) => ({ ...p, ...c }));
  const { error, enviando, enviar } = useEnvio(onListo);

  const guardar = () => {
    const datos = {
      fecha: d.fecha, tipo: d.tipo, trayecto: d.trayecto, diasPerdidos: d.dias.trim() === "" ? null : Number(d.dias), area: d.area, descripcion: d.descripcion,
    };
    void enviar(() =>
      accidente
        ? accidentesObraClient.cambiar(accidente.id, "corregir", { ...datos, motivo: d.motivo })
        : accidentesObraClient.registrar(proyectoId, clave, { ...datos, conocidoEn: aInstante(d.conocido) }));
  };

  return (
    <B2BModal
      abierto onCerrar={onCerrar} icono={HardHat} cerrarAlClicFuera={false}
      titulo={accidente ? "Corregir accidente" : "Registrar accidente"}
      descripcion={accidente ? "Lo que decía antes queda en el historial." : "No se podrá borrar: si hay un error, se corrige o se anula con un motivo."}
      pie={<Pie error={error} enviando={enviando} texto={accidente ? "Guardar corrección" : "Registrar"} onCerrar={onCerrar} onEnviar={guardar} />}
    >
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <B2BField id="acc-tipo" label="Gravedad" required help={d.tipo === "enfermedad_profesional" ? undefined : CRITERIOS_GRAVE} className="sm:col-span-2">
          <B2BSelect className={CAMPO_LINEA} value={d.tipo} onChange={(e) => cambiar({ tipo: e.target.value as GravedadAccidente })}>
            {GRAVEDADES.map((g) => <option key={g} value={g}>{labelGravedad(g)}</option>)}
          </B2BSelect>
        </B2BField>
        <B2BField id="acc-fecha" label="Día del accidente" required>
          <B2BInput type="date" className={CAMPO_LINEA} max={fechaISOChile()} value={d.fecha} onChange={(e) => cambiar({ fecha: e.target.value })} />
        </B2BField>
        {!accidente && (
          <B2BField id="acc-conocido" label="Cuándo se enteró la empresa" required help={`Desde ahí corren las 24 horas para la ${siglaDenuncia(d.tipo)}.`}>
            <B2BInput type="datetime-local" className={CAMPO_LINEA} value={d.conocido} onChange={(e) => cambiar({ conocido: e.target.value })} />
          </B2BField>
        )}
        <B2BField id="acc-dias" label="Días perdidos" required help="Se puede corregir cuando cambie la licencia.">
          <B2BInput inputMode="numeric" className={CAMPO_LINEA} value={d.dias} onChange={(e) => cambiar({ dias: e.target.value })} />
        </B2BField>
        <B2BField id="acc-area" label="Lugar de la obra">
          <B2BInput className={CAMPO_LINEA} maxLength={160} value={d.area} onChange={(e) => cambiar({ area: e.target.value })} />
        </B2BField>
        <B2BField id="acc-descripcion" label="Qué pasó" required className="sm:col-span-2" help="Sin diagnósticos médicos: solo los hechos.">
          <textarea className={CAMPO_AREA} maxLength={1000} value={d.descripcion} onChange={(e) => cambiar({ descripcion: e.target.value })} />
        </B2BField>
        {d.tipo !== "enfermedad_profesional" && (
          <label className="flex min-h-11 cursor-pointer items-center gap-4 text-cuerpo text-[var(--text-primary)] sm:col-span-2">
            <input type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--ink)]" checked={d.trayecto} onChange={(e) => cambiar({ trayecto: e.target.checked })} />
            Ocurrió en el trayecto entre la casa y el trabajo
          </label>
        )}
        {accidente && (
          <B2BField id="acc-motivo" label="Por qué se corrige" required className="sm:col-span-2">
            <textarea className={CAMPO_AREA} maxLength={1000} value={d.motivo} onChange={(e) => cambiar({ motivo: e.target.value })} />
          </B2BField>
        )}
      </div>
    </B2BModal>
  );
}

export type PasoAccidente = "denunciar" | "avisar" | "resolver" | "anular";

export function PasoAccidenteModal({ accidente, paso, onCerrar, onListo }: {
  accidente: AccidenteObra;
  paso: PasoAccidente;
  onCerrar: () => void;
  onListo: (a: AccidenteObra) => void;
}) {
  const [cuando, setCuando] = useState(ahoraLocal);
  const [nota, setNota] = useState("");
  const { error, enviando, enviar } = useEnvio(onListo);
  const sigla = siglaDenuncia(accidente.tipo);
  const TEXTOS: Record<PasoAccidente, { titulo: string; descripcion: string; nota: string; boton: string }> = {
    denunciar: {
      titulo: `Registrar ${sigla} enviada`, nota: "Folio o número de recepción", boton: "Guardar",
      descripcion: `ObraPro no envía la ${sigla}: se presenta en tu mutual o en el ISL. Aquí queda anotado que se hizo.`,
    },
    avisar: {
      titulo: "Aviso a la Inspección y la SEREMI", nota: "A quién se avisó y cómo", boton: "Guardar",
      descripcion: `Se avisa de inmediato al ${TELEFONO_ACCIDENTE_GRAVE} y se suspende la faena afectada. No reemplaza la DIAT.`,
    },
    resolver: { titulo: "Marcar como resuelto", nota: "Qué se hizo para que no se repita", boton: "Marcar resuelto", descripcion: "Queda en el historial con tu nombre." },
    anular: {
      titulo: "Anular registro", nota: "Por qué se anula", boton: "Anular registro",
      descripcion: "Deja de contar en los indicadores, pero sigue visible con el motivo. No se puede deshacer.",
    },
  };
  const t = TEXTOS[paso];
  const conFecha = paso === "denunciar" || paso === "avisar";

  const guardar = () => {
    const en = aInstante(cuando);
    const datos = { denunciar: { enviadaEn: en, folio: nota }, avisar: { en, detalle: nota }, resolver: { medidas: nota }, anular: { motivo: nota } }[paso];
    void enviar(() => accidentesObraClient.cambiar(accidente.id, paso, datos));
  };

  return (
    <B2BModal
      abierto onCerrar={onCerrar} tamano="sm" cerrarAlClicFuera={false} titulo={t.titulo} descripcion={t.descripcion}
      pie={<Pie error={error} enviando={enviando} texto={t.boton} peligro={paso === "anular"} onCerrar={onCerrar} onEnviar={guardar} />}
    >
      <div className="grid gap-4">
        {conFecha && (
          <B2BField id="paso-cuando" label={paso === "denunciar" ? "Cuándo se envió" : "Cuándo se avisó"} required>
            <B2BInput type="datetime-local" className={CAMPO_LINEA} value={cuando} onChange={(e) => setCuando(e.target.value)} />
          </B2BField>
        )}
        <B2BField id="paso-nota" label={t.nota} required={paso !== "denunciar"}>
          {paso === "denunciar"
            ? <B2BInput className={CAMPO_LINEA} maxLength={60} value={nota} onChange={(e) => setNota(e.target.value)} />
            : <textarea className={CAMPO_AREA} maxLength={1000} value={nota} onChange={(e) => setNota(e.target.value)} />}
        </B2BField>
      </div>
    </B2BModal>
  );
}
