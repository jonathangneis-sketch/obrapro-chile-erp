"use client";

/**
 * Ingeniería Térmica guiada: Tipo → Datos → Envolvente → Cálculo → Revisión → Documentos.
 *
 * Envuelve las herramientas existentes (MemoriaTermica, VerificacionCondensacion,
 * ThermalMemoGenerator) en una secuencia guiada y con pendientes, respetando el alcance
 * de la NCh 853 y OGUC Art. 4.1.10.
 */

import { Thermometer } from "lucide-react";
import { useMemo } from "react";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import { FlujoPasos } from "@/components/engineering/flujo/FlujoPasos";
import { useDatosProyectoIng } from "@/hooks/useDatosProyectoIng";
import { useFlujoTermico } from "@/hooks/useFlujoTermico";
import {
  PASOS_TERMICO,
  pendientesTermico,
  plantillaTermicoPorId,
} from "@/lib/termico/flujo";
import {
  estadoDePasos,
  estadoEspecialidad,
  ETIQUETA_ESTADO_ESPECIALIDAD,
} from "@/lib/ingenieria/flujo/flujo";
import PasoTipoTermico from "./PasoTipoTermico";
import PasoDatosTermico from "./PasoDatosTermico";
import PasoEnvolventeTermico from "./PasoEnvolventeTermico";
import PasoCalculoTermico from "./PasoCalculoTermico";
import PasoRevisionTermico from "./PasoRevisionTermico";
import PasoDocumentosTermico from "./PasoDocumentosTermico";

const INTRO =
  "Selecciona la zona térmica y régimen PDA, completa los datos del proyecto y define las capas de la envolvente antes de generar la memoria técnica.";

export default function FlujoTermico({ projectId }: { projectId: string }) {
  const { flujo, actualizar, irA, elegirPlantilla, cerrarIntro, guardando } =
    useFlujoTermico(projectId);
  const { datos, actualizar: actualizarDatos } = useDatosProyectoIng(projectId);
  const pasoActual = flujo.flujo.pasoActual;
  const plantilla = plantillaTermicoPorId(flujo.flujo.plantilla);

  const pendientes = useMemo(
    () => pendientesTermico({ estado: flujo, datos }),
    [flujo, datos],
  );

  const estados = estadoDePasos(
    PASOS_TERMICO,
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
    ? `Térmico · ${plantilla.nombre}`
    : flujo.zonaTermica
      ? `Ingeniería Térmica · Zona ${flujo.zonaTermica}`
      : "Ingeniería Térmica";

  return (
    <FlujoPasos
      icono={Thermometer}
      titulo={titulo}
      descripcion="Acondicionamiento térmico de la envolvente, cálculo U (NCh 853), CEV y condensación."
      estado={
        <B2BBadge
          tono={estadoGeneral === "listo-para-revision" ? "ok" : "neutro"}
        >
          {ETIQUETA_ESTADO_ESPECIALIDAD[estadoGeneral]}
        </B2BBadge>
      }
      pasos={PASOS_TERMICO}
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
          etiqueta: "Zona Térmica",
          valor: flujo.zonaTermica ? `Zona ${flujo.zonaTermica}` : "—",
        },
        {
          etiqueta: "Régimen PDA",
          valor: flujo.isPDA ? "Con PDA" : "OGUC Estándar",
        },
        {
          etiqueta: "Elementos",
          valor: flujo.elementosCount > 0 ? String(flujo.elementosCount) : "—",
        },
        {
          etiqueta: "Superficie",
          valor: datos.superficieM2 ? `${datos.superficieM2} m²` : "—",
        },
      ]}
    >
      {pasoActual === "tipo" && (
        <PasoTipoTermico
          plantillaId={flujo.flujo.plantilla}
          zonaTermica={flujo.zonaTermica}
          isPDA={flujo.isPDA}
          uso={flujo.uso}
          onSeleccionarPlantilla={(plantillaId, config) => {
            elegirPlantilla(plantillaId);
            actualizar(
              {
                zonaTermica: config.zonaTermica,
                isPDA: config.isPDA,
                uso: config.uso,
              },
              "Plantilla térmica seleccionada",
            );
          }}
          onConfigManual={(config) => {
            actualizar(
              {
                zonaTermica: config.zonaTermica,
                isPDA: config.isPDA,
                uso: config.uso,
              },
              "Configuración térmica manual",
            );
          }}
        />
      )}

      {pasoActual === "datos" && (
        <PasoDatosTermico datos={datos} onDatos={actualizarDatos} />
      )}

      {pasoActual === "envolvente" && (
        <PasoEnvolventeTermico
          projectId={projectId}
          elementosCount={flujo.elementosCount}
          onConteoChange={(elementos) => {
            actualizar(
              { elementosCount: elementos },
              "Conteo de elementos actualizado",
            );
          }}
        />
      )}

      {pasoActual === "calculo" && (
        <PasoCalculoTermico
          elementosCount={flujo.elementosCount}
          zonaTermica={flujo.zonaTermica}
          isPDA={flujo.isPDA}
        />
      )}

      {pasoActual === "revision" && <PasoRevisionTermico />}

      {pasoActual === "documentos" && (
        <PasoDocumentosTermico
          projectId={projectId}
          datosProyecto={datos}
          bloqueo={bloqueoDocumentos}
          elementosCount={flujo.elementosCount}
        />
      )}
    </FlujoPasos>
  );
}
