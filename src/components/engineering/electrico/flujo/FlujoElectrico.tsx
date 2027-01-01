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
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { FlujoPasos } from "@/components/engineering/flujo/FlujoPasos";
import { MemoriaElectricaVista } from "@/components/engineering/electrico/MemoriaElectrica";
import PasoCircuitosElectrico from "./PasoCircuitosElectrico";
import {
  ComplianceStatus,
  createEmptyRow,
  CircuitType,
  proteccionDeFila,
  useElectricalState,
} from "@/hooks/useElectricalState";
import { useDatosProyectoIng } from "@/hooks/useDatosProyectoIng";
import { useProject } from "@/contexts/ProjectContext";
import { formatFechaConOpciones } from "@/lib/formato";
import type { CajetinUnilineal } from "@/lib/electrico/cajetin";
import { iccDeclaradaKA } from "@/lib/electrico/iccTablero";
import {
  alimentadorAnexo184,
  iccDelProyecto,
  tipoEdificioDeProyecto,
} from "@/lib/electrico/memoriaExtras";
import { construirDatosRealesRIC } from "@/lib/electrico/semillaVerificacion";
import { useFlujoElectrico, useHallazgosRIC } from "@/hooks/useFlujoElectrico";
import { contarPropuestos } from "@/lib/electrico/propuestaCircuitos";
import { AVISO_BORRADOR_LARGO } from "@/lib/electrico/avisoBorrador";
import {
  normalizarProteccion,
  pendientesProtecciones,
} from "@/lib/electrico/protecciones";
import {
  condicionesAlimentador,
  empalmeEnMediaTension,
  evaluarLicenciaDelProyecto,
  largoAlimentadorM,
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
import PasoCalculoElectrico from "./PasoCalculoElectrico";
import PasoDatosElectrico from "./PasoDatosElectrico";
import PasoRevisionElectrico from "./PasoRevisionElectrico";
import PasoTipoElectrico from "./PasoTipoElectrico";
import ExigenciasDocumentales from "./ExigenciasDocumentales";

const TIPO_CIRCUITO: Record<TipoCircuitoPlantilla, CircuitType> = {
  iluminacion: CircuitType.Iluminacion,
  enchufes: CircuitType.EnchufesNormales,
  especial: CircuitType.CircuitoEspecial,
  climatizacion: CircuitType.Climatizacion,
};

/** DS 92 art. 6°: alumbrado (con enchufes) y calefacción/fuerza motriz son tipos distintos. */
const TIPOS_ALUMBRADO: readonly CircuitType[] = [
  CircuitType.Iluminacion,
  CircuitType.EnchufesNormales,
];
const TIPOS_FUERZA: readonly CircuitType[] = [
  CircuitType.Climatizacion,
  CircuitType.Fuerza,
];

function potenciaDeTipos(
  circuitos: readonly { type: CircuitType; totalPowerW: number }[],
  tipos: readonly CircuitType[],
): number {
  return (
    circuitos
      .filter((c) => tipos.includes(c.type))
      .reduce((suma, c) => suma + c.totalPowerW, 0) / 1000
  );
}

const ESTADO_GLOBAL: Record<ComplianceStatus, EstadoGlobalCircuitos> = {
  [ComplianceStatus.OK]: "ok",
  [ComplianceStatus.WARNING]: "revisar",
  [ComplianceStatus.CRITICAL]: "no-cumple",
  [ComplianceStatus.INCOMPLETE]: "incompleto",
};

const INTRO =
  "Elige el tipo de proyecto, completa los pasos en orden y al final descargas los documentos. Lo que falte aparece como pendiente abajo.";

export default function FlujoElectrico({ projectId }: { projectId: string }) {
  const { flujo, actualizar, irA, elegirPlantilla, cerrarIntro, guardando } =
    useFlujoElectrico(projectId);
  const { datos, actualizar: actualizarDatos } = useDatosProyectoIng(projectId);
  const electrico = useElectricalState(projectId);
  const pasoActual = flujo.flujo.pasoActual;
  const hallazgos = useHallazgosRIC(projectId, pasoActual);
  const plantilla = plantillaPorId(flujo.flujo.plantilla);

  const largoAlimentador = largoAlimentadorM(flujo);
  const empalmeMT = empalmeEnMediaTension(flujo);
  const { activeProject } = useProject();
  const fasesTablero = electrico.summary.systemType === "Trifásico" ? 3 : 1;
  const condiciones = condicionesAlimentador(flujo, fasesTablero);
  const { temperaturaAmbC, numCondDucto, declaradas } = condiciones;
  const iccEmpalme = iccDeclaradaKA(flujo.iccEmpalmeKA);
  const icc = useMemo(
    () =>
      iccDelProyecto({
        audit: electrico.rawAudit,
        largoAlimentadorM: largoAlimentador,
        tipoEdificio: tipoEdificioDeProyecto(
          flujo.flujo.plantilla,
          datos.destino,
        ),
        condiciones: { temperaturaAmbC, numCondDucto, declaradas },
        iccEmpalmeKA: iccEmpalme,
      }),
    [
      electrico.rawAudit,
      largoAlimentador,
      datos.destino,
      flujo.flujo.plantilla,
      temperaturaAmbC,
      numCondDucto,
      declaradas,
      iccEmpalme,
    ],
  );
  const tableros = useMemo(
    () => ({
      tda: flujo.tableroTDA,
      tdf: flujo.tableroTDF,
      tdc: flujo.tableroTDC,
    }),
    [flujo.tableroTDA, flujo.tableroTDF, flujo.tableroTDC],
  );
  const alimentadorCuadro = useMemo(
    () =>
      electrico.rawAudit
        ? alimentadorAnexo184({
            audit: electrico.rawAudit,
            largoAlimentadorM: largoAlimentador,
            tipoEdificio: tipoEdificioDeProyecto(
          flujo.flujo.plantilla,
          datos.destino,
        ),
            condiciones: { temperaturaAmbC, numCondDucto, declaradas },
            tableroDestino: flujo.tableroTDA,
          })
        : undefined,
    [
      electrico.rawAudit,
      largoAlimentador,
      datos.destino,
      flujo.flujo.plantilla,
      temperaturaAmbC,
      numCondDucto,
      declaradas,
      flujo.tableroTDA,
    ],
  );
  const profesional =
    datos.profesionales.find((p) => p.nombre.trim() !== "") ??
    datos.profesionales[0];
  const cajetin: CajetinUnilineal = useMemo(
    () => ({
      proyecto: activeProject?.nombre,
      propietario: datos.propietario,
      profesional: profesional?.nombre,
      registro:
        profesional?.registro ||
        (profesional?.licenciaClase ? `Clase ${profesional.licenciaClase}` : ""),
      fecha: formatFechaConOpciones(new Date(), { dateStyle: "medium" }),
    }),
    [activeProject?.nombre, datos.propietario, profesional],
  );
  const proteccionesPorDeclarar = useMemo(() => {
    // Solo circuitos que el motor pudo calcular: uno incompleto no tiene protección.
    const completos = new Set(
      electrico.calculatedCircuits
        .filter((c) => c.validation.status !== ComplianceStatus.INCOMPLETE)
        .map((c) => c.id),
    );
    if (completos.size === 0) return 0;
    return pendientesProtecciones([
      {
        nombre: "General",
        esGeneral: true,
        proteccion: normalizarProteccion(electrico.proteccionGeneral, false),
      },
      ...electrico.rows
        .filter((r) => completos.has(r.id))
        .map((r) => ({
          nombre: r.ubicacion?.trim() || r.type,
          proteccion: proteccionDeFila(r),
        })),
    ]).length;
  }, [electrico.calculatedCircuits, electrico.rows, electrico.proteccionGeneral]);

  const resumen: ResumenElectrico = useMemo(
    () => ({
      circuitos: electrico.rows.length,
      potenciaInstaladaKw: electrico.summary.totalInstalledW / 1000,
      potenciaAlumbradoKw: potenciaDeTipos(
        electrico.calculatedCircuits,
        TIPOS_ALUMBRADO,
      ),
      potenciaFuerzaKw: potenciaDeTipos(
        electrico.calculatedCircuits,
        TIPOS_FUERZA,
      ),
      demandaMaximaKw: electrico.summary.maxDemandW / 1000,
      estadoGlobal: ESTADO_GLOBAL[electrico.summary.overallStatus],
      alertasActivas: electrico.summary.activeAlerts,
      incompletos: electrico.calculatedCircuits.filter(
        (c) => c.validation.status === ComplianceStatus.INCOMPLETE,
      ).length,
      criticos: electrico.calculatedCircuits.filter(
        (c) => c.validation.status === ComplianceStatus.CRITICAL,
      ).length,
      propuestos: contarPropuestos(electrico.rows),
      proteccionesPorDeclarar,
    }),
    [
      proteccionesPorDeclarar,
      electrico.rows,
      electrico.summary,
      electrico.calculatedCircuits,
    ],
  );

  const semillaRIC = useMemo(
    () =>
      construirDatosRealesRIC({
        plantillaId: flujo.flujo.plantilla,
        superficieM2: datos.superficieM2,
        potenciaKw: resumen.potenciaInstaladaKw,
        empalmeMT,
        circuitos: electrico.calculatedCircuits.map((c, i) => ({
          id: c.id,
          nombre: electrico.rows[i]?.ubicacion ?? "",
          tipo: c.type,
          completo: c.validation.status !== ComplianceStatus.INCOMPLETE,
          breakerAmperes: c.spec.breakerAmperes,
          sectionMm2: c.spec.sectionMm2,
          diferencialLabel: c.spec.diferencialLabel,
          caidaPct: c.voltageDrop?.dropPct ?? null,
        })),
      }),
    [
      flujo.flujo.plantilla,
      datos.superficieM2,
      resumen.potenciaInstaladaKw,
      empalmeMT,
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
  const evaluacion = evaluarLicenciaDelProyecto(flujo, resumen);

  // Un circuito incompleto no produce un resultado de motor confiable. Mientras
  // no haya al menos uno completo, las cifras del pie se muestran como "—" en
  // vez de un 0 kW que parece una medición real.
  const circuitosCompletos = resumen.circuitos - resumen.incompletos;
  const hayResultadoElectrico = circuitosCompletos > 0;

  const bloqueoDocumentos =
    largoAlimentador === null
      ? "Falta el largo del alimentador: declararlo en el paso «Datos». Sin él no se verifica su caída de tensión y no se genera la memoria."
      : pendientes.some((p) => p.pasoId === "datos")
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
    ? `Eléctrico · ${plantilla.nombre}${flujo.licencia ? ` · Clase ${flujo.licencia}` : ""}`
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
          valor: hayResultadoElectrico
            ? `${resumen.potenciaInstaladaKw.toLocaleString("es-CL", { maximumFractionDigits: 1 })} kW`
            : "—",
        },
        {
          etiqueta: "Demanda máxima",
          valor: hayResultadoElectrico
            ? `${resumen.demandaMaximaKw.toLocaleString("es-CL", { maximumFractionDigits: 1 })} kW`
            : "—",
        },
        { etiqueta: "Circuitos", valor: String(resumen.circuitos) },
        { etiqueta: "Licencia", valor: flujo.licencia },
      ]}
    >
      {pasoActual === "tipo" && (
        <PasoTipoElectrico
          plantilla={flujo.flujo.plantilla}
          potenciaKw={resumen.potenciaInstaladaKw}
          empalmeMT={empalmeMT}
          licencia={flujo.licencia}
          alimentadores={flujo.alimentadores}
          evaluacion={evaluacion}
          onPlantilla={elegirPlantilla}
          onLicencia={(licencia) =>
            actualizar({ licencia }, "Clase de licencia")
          }
          onAlimentadores={(alimentadores) =>
            actualizar({ alimentadores }, "Alimentadores de la instalación")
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
        <PasoCircuitosElectrico
          projectId={projectId}
          electrico={electrico}
          nombrePlantilla={plantilla?.nombre ?? null}
          cantidadPlantilla={plantilla?.circuitos.length ?? 0}
          onCargarPlantilla={agregarPlantilla}
          superficieM2={datos.superficieM2}
          pisos={datos.pisos}
          exigeCocina={plantilla?.exigeCocina ?? false}
        />
      )}
      {pasoActual === "calculo" && (
        <PasoCalculoElectrico
          projectId={projectId}
          evaluacionLicencia={evaluacion}
          electrico={electrico}
          largoAlimentadorM={largoAlimentador}
          iccEmpalmeKA={flujo.iccEmpalmeKA}
          onIccEmpalme={(valor) =>
            actualizar({ iccEmpalmeKA: valor }, "Icc del empalme")
          }
          icc={icc}
          tableros={tableros}
          alimentador={alimentadorCuadro}
        />
      )}
      {pasoActual === "revision" && (
        <PasoRevisionElectrico
          projectId={projectId}
          cortocircuitoVisible={plantilla?.cortocircuitoVisible ?? true}
          semilla={semillaRIC}
          audit={hayResultadoElectrico ? electrico.rawAudit : null}
          rows={electrico.rows}
          proteccionGeneral={electrico.proteccionGeneral}
          alimentadorLargoM={largoAlimentador}
          cajetin={cajetin}
          icc={icc}
        />
      )}
      {pasoActual === "documentos" && (
        <div className="grid gap-4">
          <MemoriaElectricaVista
            projectId={projectId}
            evaluacionLicencia={evaluacion}
            electrico={electrico}
            vista="documentos"
            datosProyecto={datos}
            bloqueoDocumentos={bloqueoDocumentos}
            alimentadorLargoM={largoAlimentador}
            iccEmpalmeKA={iccEmpalme}
            condicionesAlimentador={condiciones}
            tablerosAnexo184={tableros}
            tipoProyectoId={flujo.flujo.plantilla}
          />
          <ExigenciasDocumentales
            tipoId={flujo.flujo.plantilla}
            potenciaKw={resumen.potenciaInstaladaKw}
            empalmeMT={empalmeMT}
          />
          <B2BPanel
            relleno="normal"
            role="note"
            className="border-l-4 border-l-[var(--primary)] text-cuerpo font-semibold text-[var(--text-primary)]"
          >
            {AVISO_BORRADOR_LARGO}
          </B2BPanel>
          <B2BPanel relleno="normal" className="text-cuerpo text-[var(--text-secondary)]">
            <p className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
              Qué presentar en la SEC
            </p>
            <p className="mt-2">
              {hallazgos?.memoria
                ? hallazgos.memoria.exige
                  ? `Memoria explicativa obligatoria (RIC N°18 ${hallazgos.memoria.motivos.join("; ")}).`
                  : "Memoria explicativa no obligatoria por ninguno de los cuatro criterios de RIC N°18 6.2.1 (potencia > 10 kW, edificio o conjunto habitacional, local de reunión o ambiente explosivo, empalme MT); se recomienda igualmente."
                : "Memoria explicativa: verificar en el paso «Revisión» si es obligatoria (RIC N°18 6.2.1)."}
            </p>
            <p className="mt-2">
              Verificar formulario vigente en la SEC antes de presentar. La
              memoria y el cuadro de cargas se generan con los datos del
              proyecto. Este módulo no genera el archivo del e-Declarador: la
              memoria, los planos y el informe de imágenes se adjuntan por
              separado en la plataforma de la SEC.
            </p>
          </B2BPanel>
        </div>
      )}
    </FlujoPasos>
  );
}
