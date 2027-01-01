"use client";

/**
 * Paso «Tipo» del flujo guiado de Gas.
 * Elige combustible (GN / GLP / GC), etapa de presión y tipo de instalación GLP.
 * No inventa datos; muestra solo lo que el usuario elige.
 */

import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import {
  ETIQUETA_GAS,
  ETIQUETA_ETAPA,
  PLANTILLAS_GAS,
  type TipoGas,
  type EtapaPresion,
  type TipoInstalacionGLP,
} from "@/lib/gas/flujo";

const TIPO_GLP: { value: TipoInstalacionGLP; label: string }[] = [
  { value: "cilindros_5kg", label: "Cilindros 5 kg (portátiles)" },
  { value: "cilindros_11kg", label: "Cilindros 11 kg (doméstico)" },
  { value: "cilindros_45kg", label: "Cilindros 45 kg (comercial)" },
  { value: "estanque_fijo", label: "Estanque fijo (≥ 500 L)" },
];

interface Props {
  plantilla: string | null;
  tipoGas: TipoGas | "";
  etapaPresion: EtapaPresion | "";
  tipoGLP: TipoInstalacionGLP | "";
  onPlantilla: (id: string) => void;
  onTipoGas: (v: TipoGas | "") => void;
  onEtapaPresion: (v: EtapaPresion | "") => void;
  onTipoGLP: (v: TipoInstalacionGLP | "") => void;
}

export default function PasoTipoGas({
  plantilla,
  tipoGas,
  etapaPresion,
  tipoGLP,
  onPlantilla,
  onTipoGas,
  onEtapaPresion,
  onTipoGLP,
}: Props) {
  return (
    <div className="grid gap-6">
      {/* Plantillas de acceso rápido */}
      <B2BPanel relleno="normal">
        <p className="mb-4 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
          Inicio rápido
        </p>
        <div className="grid gap-2 @xl:grid-cols-2">
          {PLANTILLAS_GAS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                onPlantilla(p.id);
                onTipoGas(p.tipoGas);
                onEtapaPresion(p.etapa);
                onTipoGLP(p.tipoGLP ?? "");
              }}
              className={`flex flex-col items-start gap-2 border px-4 py-2 text-left transition-colors ${
                plantilla === p.id
                  ? "border-[var(--text-primary)] bg-[var(--bg-elevated)]"
                  : "border-[var(--border-default)] hover:bg-[var(--bg-elevated)]"
              }`}
            >
              <span className="font-mono text-caption font-bold text-[var(--text-primary)]">
                {p.nombre}
              </span>
              <span className="text-caption text-[var(--text-muted)]">{p.descripcion}</span>
            </button>
          ))}
        </div>
      </B2BPanel>

      {/* Configuración manual */}
      <B2BPanel relleno="normal" className="grid gap-4 @xl:grid-cols-3">
        {/* Tipo de gas */}
        <div className="flex flex-col gap-2">
          <p className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
            Tipo de gas
          </p>
          {(["GN", "GLP", "GC"] as TipoGas[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onTipoGas(t)}
              className={`border px-4 py-2 text-left font-mono text-caption transition-colors ${
                tipoGas === t
                  ? "border-[var(--text-primary)] bg-[var(--bg-elevated)]"
                  : "border-[var(--border-default)] hover:bg-[var(--bg-elevated)]"
              }`}
            >
              <span className="font-bold">{t}</span>
              <span className="ml-2 text-[var(--text-muted)]">{ETIQUETA_GAS[t]}</span>
            </button>
          ))}
        </div>

        {/* Etapa de presión */}
        <div className="flex flex-col gap-2">
          <p className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
            Etapa de presión
          </p>
          {(["BajaPresion", "MediaPresion", "AltaPresion"] as EtapaPresion[]).map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => onEtapaPresion(e)}
              className={`border px-4 py-2 text-left font-mono text-caption transition-colors ${
                etapaPresion === e
                  ? "border-[var(--text-primary)] bg-[var(--bg-elevated)]"
                  : "border-[var(--border-default)] hover:bg-[var(--bg-elevated)]"
              }`}
            >
              {ETIQUETA_ETAPA[e]}
            </button>
          ))}
        </div>

        {/* Tipo de instalación GLP */}
        {tipoGas === "GLP" && (
          <div className="flex flex-col gap-2">
            <p className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
              Instalación GLP
            </p>
            {TIPO_GLP.map((g) => (
              <button
                key={g.value}
                type="button"
                onClick={() => onTipoGLP(g.value)}
                className={`border px-4 py-2 text-left font-mono text-caption transition-colors ${
                  tipoGLP === g.value
                    ? "border-[var(--text-primary)] bg-[var(--bg-elevated)]"
                    : "border-[var(--border-default)] hover:bg-[var(--bg-elevated)]"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        )}
      </B2BPanel>

      {/* Aviso DS N°66: Tabla VIII no cotejada */}
      <B2BPanel relleno="normal" className="flex items-start gap-4">
        <B2BBadge tono="alerta">Verificar</B2BBadge>
        <p className="text-caption leading-relaxed text-[var(--text-secondary)]">
          La <strong>Tabla VIII del DS N°66/2007</strong> (pérdida de presión admisible por etapa)
          no está transcrita en el motor actual. Todos los resultados de caída de presión se
          mostrarán como «Verificar»; la comparación contra los límites normativos la hace el
          instalador SEC certificado antes de la inscripción.
        </p>
      </B2BPanel>
    </div>
  );
}
