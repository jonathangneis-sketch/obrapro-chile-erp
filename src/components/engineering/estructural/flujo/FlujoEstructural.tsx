"use client";

/**
 * Ingeniería Estructural guiada: Tipo → Datos → Análisis sísmico → Elementos →
 * Revisión. Envuelve el motor NCh 433 y el predimensionamiento existentes con
 * el mismo marco y el mismo arranque (completar faltantes, caso de ejemplo,
 * confirmar propuesta) que Eléctrico, Gas y Sanitario.
 */

import { Box } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { toast } from "sonner";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import PasoDatosComunes from "@/components/engineering/flujo/PasoDatosComunes";
import { FlujoPasos } from "@/components/engineering/flujo/FlujoPasos";
import PredimensionamientoPanel from "@/components/engineering/estructural/PredimensionamientoPanel";
import { useAuth } from "@/contexts/AuthContext";
import { useDatosProyectoIng } from "@/hooks/useDatosProyectoIng";
import { useFlujoEstructural } from "@/hooks/useFlujoEstructural";
import {
  MotorNCh433_2026,
  type InputNCh433,
  type ResultadoNCh433,
} from "@/lib/engines/motor-nch433-2026";
import {
  DATOS_REQUERIDOS_ESTRUCTURAL,
  PASOS_ESTRUCTURAL,
  SISTEMAS_ESTRUCTURALES,
  entradaSismicaCompleta,
  importanciaDeCategoria,
  numeroPositivo,
  pendientesEstructural,
  plantillaEstructuralPorId,
  type EstadoFlujoEstructural,
} from "@/lib/estructural/flujo";
import {
  cargarCasoEjemploEstructural,
  completarFaltantesEstructural,
  confirmarPropuestaEstructural,
  editarCampoSismico,
} from "@/lib/estructural/propuesta";
import {
  estadoDePasos,
  estadoEspecialidad,
  ETIQUETA_ESTADO_ESPECIALIDAD,
} from "@/lib/ingenieria/flujo/flujo";
import { IngenieriaRepository } from "@/lib/repositories/IngenieriaRepository";
import PasoTipoEstructural from "./PasoTipoEstructural";
import PasoSismicoEstructural from "./PasoSismicoEstructural";
import PasoRevisionEstructural from "./PasoRevisionEstructural";

const INTRO =
  "Elige el tipo de estructura, completa los datos y confirma la zona sísmica del emplazamiento. El sistema calcula el coeficiente sísmico y el cortante basal según NCh 433 como prediseño de referencia; el proyecto ejecutivo lo firma un ingeniero civil estructural.";

/** Forma que guardaba la pantalla anterior en `ingenieria/estructural`. */
interface CalculoGuardado {
  input?: {
    zona?: string;
    zonaConfirmada?: boolean;
    vs30?: string;
    sistema?: string;
    pisos?: string;
    pesoW?: string;
    categoria?: string;
  };
  resultado?: ResultadoNCh433;
}

function entradaMotor(e: EstadoFlujoEstructural): InputNCh433 | null {
  const vs30 = numeroPositivo(e.vs30);
  const pisos = numeroPositivo(e.pisos);
  const peso = numeroPositivo(e.pesoW);
  if (!entradaSismicaCompleta(e) || !e.zona || !e.sistema) return null;
  if (vs30 === null || pisos === null || peso === null) return null;
  return {
    vs30_ms: vs30,
    zona: e.zona,
    sistema: e.sistema,
    pisos,
    peso_W_kN: peso,
    importancia_I: importanciaDeCategoria(e.categoria),
  };
}

export default function FlujoEstructural({ projectId }: { projectId: string }) {
  const {
    flujo,
    actualizar,
    irA,
    elegirPlantilla,
    cerrarIntro,
    cargando,
    guardando,
  } = useFlujoEstructural(projectId);
  const { datos, actualizar: actualizarDatos } = useDatosProyectoIng(projectId);
  const { sesion } = useAuth();
  const pasoActual = flujo.flujo.pasoActual;
  const plantilla = plantillaEstructuralPorId(flujo.flujo.plantilla);

  // El resultado es determinista: se recalcula del estado y no se guarda dos veces.
  const resultado = useMemo<ResultadoNCh433 | null>(() => {
    if (!flujo.calculado) return null;
    const entrada = entradaMotor(flujo);
    return entrada ? MotorNCh433_2026.calcular(entrada) : null;
  }, [flujo]);

  // Continuidad: si el proyecto tenía un análisis guardado con la pantalla
  // anterior y el flujo aún está en blanco, se trae una sola vez.
  const migrado = useRef(false);
  useEffect(() => {
    if (cargando || migrado.current) return;
    migrado.current = true;
    const enBlanco =
      flujo.flujo.visitados.length === 0 &&
      !flujo.flujo.plantilla &&
      !flujo.zona &&
      !flujo.vs30 &&
      !flujo.pisos &&
      !flujo.pesoW &&
      !flujo.sistema;
    if (!enBlanco || !sesion?.organizationId) return;
    IngenieriaRepository.cargarCalculo<CalculoGuardado>(
      sesion.organizationId,
      projectId,
      "estructural",
    )
      .then((calc) => {
        const input = calc?.data?.input;
        if (!input) return;
        const confirmada = input.zonaConfirmada === true;
        actualizar(
          {
            zona:
              input.zona === "Z1" || input.zona === "Z2" || input.zona === "Z3"
                ? input.zona
                : "",
            zonaConfirmada: confirmada,
            vs30: input.vs30 ?? "",
            pisos: input.pisos ?? "",
            pesoW: input.pesoW ?? "",
            sistema: (input.sistema ?? "") as EstadoFlujoEstructural["sistema"],
            categoria: (input.categoria ?? "") as EstadoFlujoEstructural["categoria"],
            calculado: confirmada && !!calc?.data?.resultado,
            advertencias: calc?.data?.resultado?.advertencias?.length ?? 0,
          },
          "Análisis estructural anterior incorporado al flujo",
        );
      })
      .catch(console.error);
  }, [cargando, flujo, sesion?.organizationId, projectId, actualizar]);

  const pendientes = useMemo(
    () => pendientesEstructural({ estado: flujo, datos }),
    [flujo, datos],
  );
  const estados = estadoDePasos(
    PASOS_ESTRUCTURAL,
    pendientes,
    flujo.flujo.visitados,
  );
  const estadoGeneral = estadoEspecialidad({
    visitados: flujo.flujo.visitados,
    pendientes,
  });

  const editar = (
    cambios: Parameters<typeof editarCampoSismico>[1],
    razon = "Parámetros sísmicos actualizados",
  ) => {
    const parche = editarCampoSismico(flujo, cambios);
    if (Object.keys(parche).length > 0) actualizar(parche, razon);
  };

  const avisarRelleno = (rellenados: string[], vacio: string) =>
    rellenados.length > 0
      ? toast.success(`Se completó: ${rellenados.join(", ")}.`)
      : toast.info(vacio);

  const calcular = async () => {
    const entrada = entradaMotor(flujo);
    if (!entrada) {
      toast.error("Completa los datos y confirma la zona sísmica.");
      return;
    }
    if (!sesion?.organizationId) {
      toast.error("No se encontró la organización o el proyecto.");
      return;
    }
    const calc = MotorNCh433_2026.calcular(entrada);
    const resumen = `Suelo ${calc.claseSuelo} (Vs30=${entrada.vs30_ms} m/s) | Cs=${calc.Cs_usado.toFixed(3)} (${calc.gobernadoPor}) | V=${calc.cortante_base_V_kN.toFixed(1)} kN | Zona ${entrada.zona} | R=${calc.factor_R}`;
    try {
      await IngenieriaRepository.guardarCalculo(
        sesion.organizationId,
        projectId,
        "estructural",
        {
          input: {
            zona: flujo.zona,
            zonaConfirmada: flujo.zonaConfirmada,
            vs30: flujo.vs30,
            sistema: flujo.sistema,
            pisos: flujo.pisos,
            pesoW: flujo.pesoW,
            categoria: flujo.categoria,
          },
          resultado: calc,
        },
        {
          estado: "calculado",
          resumen,
          normativa: "NCh433 Of.96 Mod.2009 (DS61/2011)",
          totalElementos: entrada.pisos,
          userId: sesion.uid,
        },
      );
      actualizar(
        {
          calculado: true,
          advertencias: calc.advertencias.length,
          revisado: false,
        },
        "Análisis sísmico calculado",
      );
      toast.success("Análisis sísmico calculado y guardado.");
    } catch (e) {
      console.error("Error al guardar el análisis estructural:", e);
      toast.error("El cálculo se hizo pero no se pudo guardar. Reintenta.");
    }
  };

  const titulo = plantilla
    ? `Estructural · ${plantilla.nombre}`
    : "Ingeniería estructural";

  return (
    <FlujoPasos
      icono={Box}
      titulo={titulo}
      descripcion="Coeficiente sísmico y cortante basal (NCh 433) y predimensionamiento de elementos — prediseño de referencia."
      estado={
        <B2BBadge
          tono={estadoGeneral === "listo-para-revision" ? "ok" : "neutro"}
        >
          {ETIQUETA_ESTADO_ESPECIALIDAD[estadoGeneral]}
        </B2BBadge>
      }
      pasos={PASOS_ESTRUCTURAL}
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
          etiqueta: "Sistema",
          valor: flujo.sistema
            ? (SISTEMAS_ESTRUCTURALES.find((x) => x.value === flujo.sistema)
                ?.label ?? flujo.sistema)
            : "—",
        },
        { etiqueta: "Zona", valor: flujo.zona && flujo.zonaConfirmada ? flujo.zona : "—" },
        {
          etiqueta: "Suelo",
          valor: resultado ? `Clase ${resultado.claseSuelo}` : "—",
        },
        {
          etiqueta: "Cortante V",
          valor: resultado ? `${resultado.cortante_base_V_kN.toFixed(0)} kN` : "—",
        },
      ]}
    >
      {pasoActual === "tipo" && (
        <PasoTipoEstructural
          plantillaId={flujo.flujo.plantilla}
          sistema={flujo.sistema}
          categoria={flujo.categoria}
          onSeleccionarPlantilla={(p) => {
            elegirPlantilla(p.id);
            actualizar(
              { sistema: p.sistema, categoria: p.categoria, calculado: false, revisado: false },
              "Plantilla estructural seleccionada",
            );
          }}
          onCambiar={(cambios) => editar(cambios, "Tipo estructural actualizado")}
        />
      )}

      {pasoActual === "datos" && (
        <PasoDatosComunes
          datos={datos}
          onChange={actualizarDatos}
          requeridos={DATOS_REQUERIDOS_ESTRUCTURAL}
          prefijo="est"
        />
      )}

      {pasoActual === "sismico" && (
        <PasoSismicoEstructural
          estado={flujo}
          resultado={resultado}
          guardando={guardando}
          onEditar={(cambios) => editar(cambios)}
          onCompletarFaltantes={() => {
            const r = completarFaltantesEstructural(flujo, datos);
            if (Object.keys(r.cambios).length > 0)
              actualizar(r.cambios, "Faltantes estructurales completados");
            avisarRelleno(
              r.rellenados,
              "No hay nada que completar con los datos que ya tienes.",
            );
          }}
          onCasoEjemplo={() => {
            const r = cargarCasoEjemploEstructural(flujo);
            if (Object.keys(r.cambios).length > 0)
              actualizar(r.cambios, "Caso de ejemplo estructural cargado");
            avisarRelleno(
              r.rellenados,
              "Los campos ya tienen valores: el ejemplo no los pisa.",
            );
          }}
          onConfirmarPropuesta={() =>
            actualizar(
              confirmarPropuestaEstructural(),
              "Propuesta estructural confirmada",
            )
          }
          onCalcular={calcular}
        />
      )}

      {pasoActual === "elementos" && (
        <PredimensionamientoPanel
          projectId={projectId}
          onCalculo={(tipo) => {
            if (!flujo.elementos.includes(tipo))
              actualizar(
                { elementos: [...flujo.elementos, tipo] },
                "Elemento predimensionado",
              );
          }}
        />
      )}

      {pasoActual === "revision" && (
        <PasoRevisionEstructural
          resultado={resultado}
          revisado={flujo.revisado}
          onRevisado={() =>
            actualizar({ revisado: true }, "Advertencias estructurales revisadas")
          }
        />
      )}
    </FlujoPasos>
  );
}
