"use client";

/**
 * Ingeniería Sanitaria guiada: Tipo → Datos → Agua → Alcantarillado → Cálculo → Revisión RIDAA → Documentos.
 *
 * Envuelve las herramientas sanitarias existentes (MemoriaSanitaria, VerificacionRIDAA)
 * en un flujo guiado normativo según RIDAA DS MOP N°50 / NCh 2485.
 */

import { Droplets } from "lucide-react";
import { useCallback, useMemo } from "react";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import { FlujoPasos } from "@/components/engineering/flujo/FlujoPasos";
import { useDatosProyectoIng } from "@/hooks/useDatosProyectoIng";
import { useFlujoSanitario } from "@/hooks/useFlujoSanitario";
import {
  PASOS_SANITARIO,
  pendientesSanitario,
  plantillaSanitarioPorId,
} from "@/lib/sanitario/flujo";
import {
  estadoDePasos,
  estadoEspecialidad,
  ETIQUETA_ESTADO_ESPECIALIDAD,
} from "@/lib/ingenieria/flujo/flujo";
import PasoTipoSanitario from "./PasoTipoSanitario";
import PasoDatosSanitario from "./PasoDatosSanitario";
import PasoAguaSanitario from "./PasoAguaSanitario";
import PasoAlcantarilladoSanitario from "./PasoAlcantarilladoSanitario";
import PasoCalculoSanitario from "./PasoCalculoSanitario";
import PasoRevisionSanitario from "./PasoRevisionSanitario";
import PasoDocumentosSanitario from "./PasoDocumentosSanitario";

const INTRO =
  "Selecciona la clase RIDAA y el tipo de abastecimiento, completa los datos de consumo y define las redes de agua potable y alcantarillado antes de emitir la memoria técnica.";

export default function FlujoSanitario({ projectId }: { projectId: string }) {
  const { flujo, actualizar, irA, elegirPlantilla, cerrarIntro, guardando } =
    useFlujoSanitario(projectId);
  const { datos, actualizar: actualizarDatos } = useDatosProyectoIng(projectId);
  const pasoActual = flujo.flujo.pasoActual;
  const plantilla = plantillaSanitarioPorId(flujo.flujo.plantilla);

  // Callback ESTABLE y sin escrituras redundantes: la herramienta expandida lo
  // llama desde un useEffect cada vez que cambia su identidad. Con una función
  // nueva en cada render, cada llamada guardaba el estado, re-renderizaba y
  // volvía a llamar (bucle «Maximum update depth exceeded» + escrituras sin fin).
  const alCambiarConteo = useCallback(
    (agua: number, sewer: number, propuestos = 0) => {
      if (
        flujo.artefactosAguaCount === agua &&
        flujo.tramosAlcantarilladoCount === sewer &&
        (flujo.propuestosCount ?? 0) === propuestos
      ) {
        return;
      }
      actualizar(
        {
          artefactosAguaCount: agua,
          tramosAlcantarilladoCount: sewer,
          propuestosCount: propuestos,
        },
        "Conteo sanitario actualizado",
      );
    },
    [
      actualizar,
      flujo.artefactosAguaCount,
      flujo.tramosAlcantarilladoCount,
      flujo.propuestosCount,
    ],
  );

  const pendientes = useMemo(
    () => pendientesSanitario({ estado: flujo, datos }),
    [flujo, datos],
  );

  const estados = estadoDePasos(
    PASOS_SANITARIO,
    pendientes,
    flujo.flujo.visitados,
  );
  const estadoGeneral = estadoEspecialidad({
    visitados: flujo.flujo.visitados,
    pendientes,
  });

  const bloqueoDocumentos = pendientes.some((p) => p.pasoId === "datos")
    ? "Completa los datos del proyecto en el paso «Datos» antes de generar la memoria técnica."
    : null;

  const titulo = plantilla
    ? `Sanitario · ${plantilla.nombre}`
    : flujo.claseRIDAA
      ? `Ingeniería Sanitaria · Clase ${flujo.claseRIDAA}`
      : "Ingeniería Sanitaria";

  return (
    <FlujoPasos
      icono={Droplets}
      titulo={titulo}
      descripcion="Agua potable (QI/QMP), alcantarillado (UEH y pendientes) y verificación RIDAA DS MOP N°50."
      estado={
        <B2BBadge
          tono={estadoGeneral === "listo-para-revision" ? "ok" : "neutro"}
        >
          {ETIQUETA_ESTADO_ESPECIALIDAD[estadoGeneral]}
        </B2BBadge>
      }
      pasos={PASOS_SANITARIO}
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
          etiqueta: "Clase RIDAA",
          valor: flujo.claseRIDAA ? `Clase ${flujo.claseRIDAA}` : "—",
        },
        {
          etiqueta: "Abastecimiento",
          valor: flujo.abastecimiento || "—",
        },
        {
          etiqueta: "Artefactos AP",
          valor:
            flujo.artefactosAguaCount > 0
              ? String(flujo.artefactosAguaCount)
              : "—",
        },
        {
          etiqueta: "Tramos AS",
          valor:
            flujo.tramosAlcantarilladoCount > 0
              ? String(flujo.tramosAlcantarilladoCount)
              : "—",
        },
      ]}
    >
      {pasoActual === "tipo" && (
        <PasoTipoSanitario
          plantillaId={flujo.flujo.plantilla}
          claseRIDAA={flujo.claseRIDAA}
          abastecimiento={flujo.abastecimiento}
          hospitalario={flujo.hospitalario}
          onSeleccionarPlantilla={(plantillaId, config) => {
            elegirPlantilla(plantillaId);
            actualizar(
              {
                claseRIDAA: config.claseRIDAA,
                abastecimiento: config.abastecimiento,
                hospitalario: config.hospitalario,
                dotacion: config.dotacionDefecto,
                personas: config.personasDefecto,
              },
              "Plantilla sanitaria seleccionada",
            );
          }}
          onConfigManual={(config) => {
            actualizar(
              {
                claseRIDAA: config.claseRIDAA,
                abastecimiento: config.abastecimiento,
                hospitalario: config.hospitalario,
              },
              "Configuración sanitaria manual",
            );
          }}
        />
      )}

      {pasoActual === "datos" && (
        <PasoDatosSanitario
          datos={datos}
          personas={flujo.personas}
          dotacion={flujo.dotacion}
          onDatos={actualizarDatos}
          onParametrosConsumo={(personas, dotacion) => {
            actualizar(
              { personas, dotacion },
              "Parámetros de consumo actualizados",
            );
          }}
        />
      )}

      {pasoActual === "agua" && (
        <PasoAguaSanitario
          projectId={projectId}
          artefactosCount={flujo.artefactosAguaCount}
          plantillaId={flujo.flujo.plantilla}
          onConteoChange={alCambiarConteo}
        />
      )}

      {pasoActual === "alcantarillado" && (
        <PasoAlcantarilladoSanitario
          projectId={projectId}
          tramosCount={flujo.tramosAlcantarilladoCount}
          onConteoChange={alCambiarConteo}
        />
      )}

      {pasoActual === "calculo" && (
        <PasoCalculoSanitario
          projectId={projectId}
          artefactosAguaCount={flujo.artefactosAguaCount}
          tramosAlcantarilladoCount={flujo.tramosAlcantarilladoCount}
          claseRIDAA={flujo.claseRIDAA}
          dotacion={flujo.dotacion}
          personas={flujo.personas}
        />
      )}

      {pasoActual === "revision" && (
        <PasoRevisionSanitario projectId={projectId} />
      )}

      {pasoActual === "documentos" && (
        <PasoDocumentosSanitario
          projectId={projectId}
          datosProyecto={datos}
          bloqueo={bloqueoDocumentos}
          artefactosAguaCount={flujo.artefactosAguaCount}
          tramosAlcantarilladoCount={flujo.tramosAlcantarilladoCount}
        />
      )}
    </FlujoPasos>
  );
}
