"use client";

/**
 * Ingeniería de Gas guiada: Tipo → Datos → Red → Cálculo → Revisión DS66 → Documentos.
 *
 * Envuelve las herramientas existentes (MemoriaGas, VerificacionDS66, DimensionamientoGLP)
 * en una secuencia guiada y con pendientes, respetando el alcance del motor Renouard
 * y el DS N°66/2007 SEC.
 */

import { Flame } from "lucide-react";
import { useCallback, useMemo } from "react";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import { FlujoPasos } from "@/components/engineering/flujo/FlujoPasos";
import { useDatosProyectoIng } from "@/hooks/useDatosProyectoIng";
import { useFlujoGas } from "@/hooks/useFlujoGas";
import {
  PASOS_GAS,
  pendientesGas,
  plantillaGasPorId,
  type TipoGas,
  type EtapaPresion,
  type TipoInstalacionGLP,
} from "@/lib/gas/flujo";
import {
  estadoDePasos,
  estadoEspecialidad,
  ETIQUETA_ESTADO_ESPECIALIDAD,
} from "@/lib/ingenieria/flujo/flujo";
import PasoTipoGas from "./PasoTipoGas";
import PasoDatosGas from "./PasoDatosGas";
import PasoRedGas from "./PasoRedGas";
import PasoCalculoGas from "./PasoCalculoGas";
import PasoRevisionGas from "./PasoRevisionGas";
import PasoDocumentosGas from "./PasoDocumentosGas";

const INTRO =
  "Elige el tipo de gas, completa los datos del proyecto, define la red y revisa la verificación DS N°66 antes de generar la memoria técnica.";

export default function FlujoGas({ projectId }: { projectId: string }) {
  const { flujo, actualizar, irA, elegirPlantilla, cerrarIntro, guardando } =
    useFlujoGas(projectId);
  const { datos, actualizar: actualizarDatos } = useDatosProyectoIng(projectId);
  const pasoActual = flujo.flujo.pasoActual;
  const plantilla = plantillaGasPorId(flujo.flujo.plantilla);

  // Callback estable y sin escrituras redundantes (ver FlujoSanitario): una
  // función nueva por render hacía que la herramienta la llamara en bucle.
  const alCambiarConteo = useCallback(
    (artefactos: number, tramos: number, propuestos = 0) => {
      if (
        flujo.artefactosCount === artefactos &&
        flujo.tramosCount === tramos &&
        (flujo.propuestosCount ?? 0) === propuestos
      ) {
        return;
      }
      actualizar(
        {
          artefactosCount: artefactos,
          tramosCount: tramos,
          propuestosCount: propuestos,
        },
        "Conteo de red actualizado",
      );
    },
    [actualizar, flujo.artefactosCount, flujo.tramosCount, flujo.propuestosCount],
  );

  const pendientes = useMemo(
    () => pendientesGas({ estado: flujo, datos }),
    [flujo, datos],
  );

  const estados = estadoDePasos(PASOS_GAS, pendientes, flujo.flujo.visitados);
  const estadoGeneral = estadoEspecialidad({
    visitados: flujo.flujo.visitados,
    pendientes,
  });

  const hayRedCalculada = flujo.artefactosCount > 0 && flujo.tramosCount > 0;

  const bloqueoDocumentos = pendientes.some((p) => p.pasoId === "datos")
    ? "Completa los datos del proyecto en el paso «Datos» antes de generar la memoria."
    : null;

  const titulo = plantilla
    ? `Gas · ${plantilla.nombre}`
    : flujo.tipoGas
      ? `Ingeniería de Gas · ${flujo.tipoGas}`
      : "Ingeniería de Gas";

  return (
    <FlujoPasos
      icono={Flame}
      titulo={titulo}
      descripcion="Redes interiores de gas, Renouard, pérdida de presión y verificación DS N°66/2007 SEC."
      estado={
        <B2BBadge
          tono={estadoGeneral === "listo-para-revision" ? "ok" : "neutro"}
        >
          {ETIQUETA_ESTADO_ESPECIALIDAD[estadoGeneral]}
        </B2BBadge>
      }
      pasos={PASOS_GAS}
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
        {
          etiqueta: "Combustible",
          valor: flujo.tipoGas || "—",
        },
        {
          etiqueta: "Etapa presión",
          valor: flujo.etapaPresion || "—",
        },
        {
          etiqueta: "Artefactos",
          valor: flujo.artefactosCount > 0 ? String(flujo.artefactosCount) : "—",
        },
        {
          etiqueta: "Tramos",
          valor: flujo.tramosCount > 0 ? String(flujo.tramosCount) : "—",
        },
      ]}
    >
      {pasoActual === "tipo" && (
        <PasoTipoGas
          plantilla={flujo.flujo.plantilla}
          tipoGas={flujo.tipoGas}
          etapaPresion={flujo.etapaPresion}
          tipoGLP={flujo.tipoGLP}
          onPlantilla={(plantillaId) => {
            elegirPlantilla(plantillaId);
            const p = plantillaGasPorId(plantillaId);
            if (p) {
              actualizar(
                {
                  tipoGas: p.tipoGas,
                  etapaPresion: p.etapa,
                  tipoGLP: p.tipoGLP || "",
                },
                "Plantilla de gas seleccionada",
              );
            }
          }}
          onTipoGas={(v) => actualizar({ tipoGas: v }, "Tipo de gas")}
          onEtapaPresion={(v) =>
            actualizar({ etapaPresion: v }, "Etapa de presión")
          }
          onTipoGLP={(v) => actualizar({ tipoGLP: v }, "Instalación GLP")}
        />
      )}

      {pasoActual === "datos" && (
        <PasoDatosGas datos={datos} onDatos={actualizarDatos} />
      )}

      {pasoActual === "red" && (
        <PasoRedGas
          projectId={projectId}
          artefactosCount={flujo.artefactosCount}
          tramosCount={flujo.tramosCount}
          plantillaId={flujo.flujo.plantilla}
          onConteoChange={alCambiarConteo}
        />
      )}

      {pasoActual === "calculo" && (
        <PasoCalculoGas
          projectId={projectId}
          tipoGas={flujo.tipoGas}
          comuna={datos.comuna}
          artefactosCount={flujo.artefactosCount}
          tramosCount={flujo.tramosCount}
        />
      )}

      {pasoActual === "revision" && (
        <PasoRevisionGas
          projectId={projectId}
          tipoGas={flujo.tipoGas}
        />
      )}

      {pasoActual === "documentos" && (
        <PasoDocumentosGas
          projectId={projectId}
          datosProyecto={datos}
          bloqueo={bloqueoDocumentos}
          artefactosCount={flujo.artefactosCount}
          tramosCount={flujo.tramosCount}
        />
      )}
    </FlujoPasos>
  );
}
