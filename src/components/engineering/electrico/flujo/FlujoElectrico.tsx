"use client";

/**
 * Ingeniería eléctrica guiada: Tipo → Datos → Circuitos → Cálculo → Revisión →
 * Documentos. Las herramientas históricas (cuadro de cargas, alimentador,
 * puesta a tierra, verificación RIC, cortocircuito) son los pasos; ya no son
 * pestañas por norma.
 */

import { Zap } from "lucide-react";
import { useMemo } from "react";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { FlujoPasos } from "@/components/engineering/flujo/FlujoPasos";
import { MemoriaElectricaVista } from "@/components/engineering/electrico/MemoriaElectrica";
import {
  ComplianceStatus,
  createEmptyRow,
  CircuitType,
  useElectricalState,
} from "@/hooks/useElectricalState";
import { useDatosProyectoIng } from "@/hooks/useDatosProyectoIng";
import { construirDatosRealesRIC } from "@/lib/electrico/semillaVerificacion";
import { useFlujoElectrico, useHallazgosRIC } from "@/hooks/useFlujoElectrico";
import {
  pendientesElectrico,
  PASOS_ELECTRICO,
  plantillaPorId,
  type EstadoGlobalCircuitos,
  type ResumenElectrico,
  type TipoCircuitoPlantilla,
} from "@/lib/electrico/flujo";
import {
  estadoDePasos,
  estadoEspecialidad,
  ETIQUETA_ESTADO_ESPECIALIDAD,
} from "@/lib/ingenieria/flujo/flujo";
import {
  etiquetaLicencia,
  evaluarLicencia,
} from "@/lib/ingenieria/licenciaSEC";
import PasoCalculoElectrico from "./PasoCalculoElectrico";
import PasoDatosElectrico from "./PasoDatosElectrico";
import PasoRevisionElectrico from "./PasoRevisionElectrico";
import PasoTipoElectrico from "./PasoTipoElectrico";

const TIPO_CIRCUITO: Record<TipoCircuitoPlantilla, CircuitType> = {
  iluminacion: CircuitType.Iluminacion,
  enchufes: CircuitType.EnchufesNormales,
  especial: CircuitType.CircuitoEspecial,
  climatizacion: CircuitType.Climatizacion,
};

const ESTADO_GLOBAL: Record<ComplianceStatus, EstadoGlobalCircuitos> = {
  [ComplianceStatus.OK]: "ok",
  [ComplianceStatus.WARNING]: "revisar",
  [ComplianceStatus.CRITICAL]: "no-cumple",
  [ComplianceStatus.INCOMPLETE]: "incompleto",
};

const INTRO =
  "Elige el tipo de instalación, completa los pasos en orden y al final descargas los documentos. Lo que falte aparece como pendiente abajo.";

export default function FlujoElectrico({ projectId }: { projectId: string }) {
  const { flujo, actualizar, irA, elegirPlantilla, cerrarIntro, guardando } =
    useFlujoElectrico(projectId);
  const { datos, actualizar: actualizarDatos } = useDatosProyectoIng(projectId);
  const electrico = useElectricalState(projectId);
  const pasoActual = flujo.flujo.pasoActual;
  const hallazgos = useHallazgosRIC(projectId, pasoActual);
  const plantilla = plantillaPorId(flujo.flujo.plantilla);

  const resumen: ResumenElectrico = useMemo(
    () => ({
      circuitos: electrico.rows.length,
      potenciaInstaladaKw: electrico.summary.totalInstalledW / 1000,
      demandaMaximaKw: electrico.summary.maxDemandW / 1000,
      estadoGlobal: ESTADO_GLOBAL[electrico.summary.overallStatus],
      alertasActivas: electrico.summary.activeAlerts,
      incompletos: electrico.calculatedCircuits.filter(
        (c) => c.validation.status === ComplianceStatus.INCOMPLETE,
      ).length,
      criticos: electrico.calculatedCircuits.filter(
        (c) => c.validation.status === ComplianceStatus.CRITICAL,
      ).length,
    }),
    [electrico.rows.length, electrico.summary, electrico.calculatedCircuits],
  );

  const semillaRIC = useMemo(
    () =>
      construirDatosRealesRIC({
        plantillaId: flujo.flujo.plantilla,
        superficieM2: datos.superficieM2,
        potenciaKw: resumen.potenciaInstaladaKw,
        circuitos: electrico.calculatedCircuits.map((c, i) => ({
          id: c.id,
          nombre: electrico.rows[i]?.ubicacion ?? "",
          tipo: c.type,
          completo: c.validation.status !== ComplianceStatus.INCOMPLETE,
          breakerAmperes: c.spec.breakerAmperes,
          sectionMm2: c.spec.sectionMm2,
          diferencialLabel: c.spec.diferencialLabel,
        })),
      }),
    [
      flujo.flujo.plantilla,
      datos.superficieM2,
      resumen.potenciaInstaladaKw,
      electrico.calculatedCircuits,
      electrico.rows,
    ],
  );

  const pendientes = useMemo(
    () => pendientesElectrico({ estado: flujo, datos, resumen, hallazgos }),
    [flujo, datos, resumen, hallazgos],
  );
  const estados = estadoDePasos(
    PASOS_ELECTRICO,
    pendientes,
    flujo.flujo.visitados,
  );
  const estadoGeneral = estadoEspecialidad({
    visitados: flujo.flujo.visitados,
    pendientes,
  });
  const evaluacion = evaluarLicencia(
    flujo.licencia,
    resumen.potenciaInstaladaKw,
  );

  const bloqueoDocumentos = pendientes.some((p) => p.pasoId === "datos")
    ? "Completa los datos del proyecto en el paso «Datos»: la memoria no se genera con datos faltantes."
    : null;

  const agregarPlantilla = () => {
    if (!plantilla) return;
    electrico.persistRows([
      ...electrico.rows,
      ...plantilla.circuitos.map((c) => ({
        ...createEmptyRow(TIPO_CIRCUITO[c.tipo]),
        ubicacion: c.ubicacion,
      })),
    ]);
  };

  const titulo = plantilla
    ? `Eléctrico · ${plantilla.nombre} · ${etiquetaLicencia(flujo.licencia).split(" (")[0]}`
    : "Ingeniería eléctrica";

  return (
    <FlujoPasos
      icono={Zap}
      titulo={titulo}
      descripcion="Cuadro de cargas, alimentador, puesta a tierra y verificación de los pliegos RIC."
      estado={
        <B2BBadge
          tono={estadoGeneral === "listo-para-revision" ? "ok" : "neutro"}
        >
          {ETIQUETA_ESTADO_ESPECIALIDAD[estadoGeneral]}
        </B2BBadge>
      }
      pasos={PASOS_ELECTRICO}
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
          etiqueta: "Potencia instalada",
          valor: `${resumen.potenciaInstaladaKw.toLocaleString("es-CL", { maximumFractionDigits: 1 })} kW`,
        },
        {
          etiqueta: "Demanda máxima",
          valor: `${resumen.demandaMaximaKw.toLocaleString("es-CL", { maximumFractionDigits: 1 })} kW`,
        },
        { etiqueta: "Circuitos", valor: String(resumen.circuitos) },
        { etiqueta: "Licencia", valor: flujo.licencia },
      ]}
    >
      {pasoActual === "tipo" && (
        <PasoTipoElectrico
          plantilla={flujo.flujo.plantilla}
          licencia={flujo.licencia}
          evaluacion={evaluacion}
          onPlantilla={elegirPlantilla}
          onLicencia={(licencia) =>
            actualizar({ licencia }, "Clase de licencia")
          }
        />
      )}
      {pasoActual === "datos" && (
        <PasoDatosElectrico
          datos={datos}
          estado={flujo}
          onDatos={actualizarDatos}
          onEstado={(cambios) => actualizar(cambios, "Datos del empalme")}
        />
      )}
      {pasoActual === "circuitos" && (
        <div className="grid gap-4">
          {plantilla && electrico.rows.length === 0 && (
            <B2BPanel className="flex flex-wrap items-center justify-between gap-3 p-4">
              <p className="text-sm text-[var(--text-secondary)]">
                Parte con los circuitos típicos de «{plantilla.nombre}» y
                completa potencia y largo de cada uno.
              </p>
              <B2BButton onClick={agregarPlantilla}>
                Cargar circuitos de la plantilla
              </B2BButton>
            </B2BPanel>
          )}
          <MemoriaElectricaVista
            projectId={projectId}
            licencia={flujo.licencia}
            electrico={electrico}
            vista="circuitos"
          />
        </div>
      )}
      {pasoActual === "calculo" && (
        <PasoCalculoElectrico
          projectId={projectId}
          licencia={flujo.licencia}
          electrico={electrico}
        />
      )}
      {pasoActual === "revision" && (
        <PasoRevisionElectrico
          projectId={projectId}
          cortocircuitoVisible={plantilla?.cortocircuitoVisible ?? true}
          semilla={semillaRIC}
        />
      )}
      {pasoActual === "documentos" && (
        <div className="grid gap-4">
          <MemoriaElectricaVista
            projectId={projectId}
            licencia={flujo.licencia}
            electrico={electrico}
            vista="documentos"
            datosProyecto={datos}
            bloqueoDocumentos={bloqueoDocumentos}
          />
          <B2BPanel className="p-4 text-sm text-[var(--text-secondary)]">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)]">
              Qué presentar en la SEC
            </p>
            <p className="mt-2">
              Verificar formulario vigente en la SEC antes de presentar. La
              memoria y el cuadro de cargas se generan con los datos del
              proyecto.
            </p>
          </B2BPanel>
        </div>
      )}
    </FlujoPasos>
  );
}
