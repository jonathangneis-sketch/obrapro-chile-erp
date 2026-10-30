"use client";

/**
 * Mecánica de Suelos guiada: Tipo → Datos → Informe geotécnico → Ensayo →
 * Revisión. Mismo marco que las demás especialidades. Aquí no hay arranque
 * automático de cifras: la tensión admisible se transcribe del informe firmado
 * y el factor de esponjamiento viene de un ensayo; ninguno se propone.
 */

import { Mountain } from "lucide-react";
import { useCallback, useMemo } from "react";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import PasoDatosComunes from "@/components/engineering/flujo/PasoDatosComunes";
import { FlujoPasos } from "@/components/engineering/flujo/FlujoPasos";
import SuelosAssayPanel from "@/components/engineering/SuelosAssayPanel";
import SuelosEstudioPanel from "@/components/engineering/SuelosEstudioPanel";
import { useDatosProyectoIng } from "@/hooks/useDatosProyectoIng";
import { useFlujoSuelos } from "@/hooks/useFlujoSuelos";
import {
  estadoDePasos,
  estadoEspecialidad,
  ETIQUETA_ESTADO_ESPECIALIDAD,
} from "@/lib/ingenieria/flujo/flujo";
import {
  DATOS_REQUERIDOS_SUELOS,
  PASOS_SUELOS,
  PLANTILLAS_SUELOS,
  VERIFICACIONES_SUELOS,
  pendientesSuelos,
  plantillaSuelosPorId,
} from "@/lib/suelos/flujo";

const INTRO =
  "Elige para qué necesitas el estudio de suelos, completa los datos y transcribe la tensión admisible del informe geotécnico firmado. Si vas a mover tierra, confirma el factor de esponjamiento del ensayo.";

export default function FlujoSuelos({ projectId }: { projectId: string }) {
  const { flujo, actualizar, irA, elegirPlantilla, cerrarIntro, guardando } =
    useFlujoSuelos(projectId);
  const { datos, actualizar: actualizarDatos } = useDatosProyectoIng(projectId);
  const pasoActual = flujo.flujo.pasoActual;
  const plantilla = plantillaSuelosPorId(flujo.flujo.plantilla);

  const pendientes = useMemo(
    () => pendientesSuelos({ estado: flujo, datos }),
    [flujo, datos],
  );
  const estados = estadoDePasos(PASOS_SUELOS, pendientes, flujo.flujo.visitados);
  const estadoGeneral = estadoEspecialidad({
    visitados: flujo.flujo.visitados,
    pendientes,
  });

  // El panel avisa cada vez que cambia la completitud del informe.
  const alCambiarInforme = useCallback(
    (completo: boolean) => {
      if (completo !== flujo.informeCompleto)
        actualizar(
          { informeCompleto: completo, revisado: false },
          "Informe geotécnico actualizado",
        );
    },
    [flujo.informeCompleto, actualizar],
  );

  return (
    <FlujoPasos
      icono={Mountain}
      titulo={plantilla ? `Suelos · ${plantilla.nombre}` : "Mecánica de suelos"}
      descripcion="Tensión admisible del informe geotécnico, SPT, asentamiento y esponjamiento."
      estado={
        <B2BBadge
          tono={estadoGeneral === "listo-para-revision" ? "ok" : "neutro"}
        >
          {ETIQUETA_ESTADO_ESPECIALIDAD[estadoGeneral]}
        </B2BBadge>
      }
      pasos={PASOS_SUELOS}
      pasoActual={pasoActual}
      estados={estados}
      pendientes={pendientes}
      guardando={guardando}
      onIrA={irA}
      intro={{
        visible: !flujo.flujo.introCerrada,
        texto: INTRO,
        onCerrar: cerrarIntro,
      }}
      cifras={[
        { etiqueta: "Estudio", valor: plantilla ? plantilla.nombre : "—" },
        {
          etiqueta: "Informe",
          valor: flujo.informeCompleto ? "Trazable" : "Falta",
        },
        {
          etiqueta: "Esponjamiento",
          valor: flujo.ensayoConfirmado ? "Confirmado" : "—",
        },
        { etiqueta: "Revisión", valor: flujo.revisado ? "Hecha" : "Pendiente" },
      ]}
    >
      {pasoActual === "tipo" && (
        <div className="grid gap-3 @md:grid-cols-3">
          {PLANTILLAS_SUELOS.map((p) => {
            const activa = flujo.flujo.plantilla === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => elegirPlantilla(p.id)}
                className={`flex flex-col border p-4 text-left transition-colors ${
                  activa
                    ? "border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_6%,transparent)] ring-1 ring-[var(--primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-default)]"
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[var(--text-primary)]">
                    {p.nombre}
                  </span>
                  {activa && <B2BBadge tono="ok">Seleccionada</B2BBadge>}
                </div>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {p.descripcion}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {pasoActual === "datos" && (
        <PasoDatosComunes
          datos={datos}
          onChange={actualizarDatos}
          requeridos={DATOS_REQUERIDOS_SUELOS}
          prefijo="sue"
        />
      )}

      {pasoActual === "informe" && (
        <SuelosEstudioPanel
          projectId={projectId}
          onInformeChange={alCambiarInforme}
        />
      )}

      {pasoActual === "ensayo" && (
        <div className="grid gap-4">
          <B2BPanel relleno="normal">
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              <strong className="font-mono text-[10px] uppercase tracking-widest text-[var(--text-primary)]">
                Valores de partida
              </strong>{" "}
              · Los valores iniciales de esta calculadora (20 %, 12 %,
              1.800 kg/m³) no vienen de un ensayo de tu obra. Reemplázalos con
              los resultados del laboratorio antes de copiar el factor.
            </p>
          </B2BPanel>
          <SuelosAssayPanel
            onFactorCopiado={() => {
              if (!flujo.ensayoConfirmado)
                actualizar(
                  { ensayoConfirmado: true, revisado: false },
                  "Factor de esponjamiento confirmado",
                );
            }}
          />
        </div>
      )}

      {pasoActual === "revision" && (
        <B2BPanel relleno="normal" className="grid gap-4">
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
            A cargo del profesional (verificar)
          </p>
          <ul className="grid gap-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            {VERIFICACIONES_SUELOS.map((v) => (
              <li key={v} className="flex gap-2">
                <span aria-hidden className="text-[var(--text-muted)]">
                  ·
                </span>
                <span>{v}</span>
              </li>
            ))}
          </ul>
          <div>
            {flujo.revisado ? (
              <B2BBadge tono="ok">Límites revisados</B2BBadge>
            ) : (
              <B2BButton
                onClick={() =>
                  actualizar({ revisado: true }, "Límites de suelos revisados")
                }
              >
                Marcar como revisado
              </B2BButton>
            )}
          </div>
        </B2BPanel>
      )}
    </FlujoPasos>
  );
}
