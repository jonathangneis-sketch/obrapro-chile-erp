import { TableroAuditResult } from "@/lib/engines/electric";
import { ProyectoActivo } from "@/hooks/useProyectoActivo";

/**
 * Compilador JSON estructurado para exportación hacia el validador SEC e-Declarador.
 * Basado estrictamente en las exigencias del Pliego Técnico Normativo RIC N°18.
 */
export class SecDeclaradorCompiler {
  static compile(
    project: ProyectoActivo,
    audit: TableroAuditResult,
    extraParams?: {
      coordenadasWgs84?: { lat: number; lng: number };
      puestaTierraOhms?: number;
      metodoPuestaTierra?: string;
    }
  ) {
    const { coordenadasWgs84, puestaTierraOhms, metodoPuestaTierra } = extraParams || {};

    return {
      tramite: "Declaracion_TE1",
      pliegos_aplicados: ["RIC_01", "RIC_02", "RIC_03", "RIC_04", "RIC_05", "RIC_06", "RIC_18", "RIC_19"],
      
      // Art. 6.3.5 / Art. 6.2.2.1
      geolocalizacion_predial: {
        direccion: project.direccion || "NO DECLARADA",
        comuna: project.comuna || "NO DECLARADA",
        region: project.region || "NO DECLARADA",
        coordenadas_wgs84: coordenadasWgs84
          ? { lat: coordenadasWgs84.lat, lng: coordenadasWgs84.lng }
          : {
              lat: null,
              lng: null,
              observacion:
                "ADVERTENCIA: Coordenadas obligatorias según RIC 18 Art 6.3.5 sin declarar",
            },
      },

      // Art. 6.2.3.2.1
      metadata_proyecto: {
        id_proyecto: project.id,
        nombre: project.nombre,
        propietario: project.cliente || "NO DECLARADO",
        potencia_instalada_total_w: audit.potenciaTotalWatts,
        potencia_maxima_demandada_w: audit.potenciaDemandadaWatts,
        corriente_total_amp: audit.corrienteTotalAmp,
        fases_empalme: audit.computedTablero.phases,
        tension_volts: audit.computedTablero.phases === 3 ? 380 : 220,
        es_instalacion_critica: audit.potenciaTotalWatts > 10000 // >10kW
      },

      // Art 6.2.3.2.8.3 y RIC 06
      sistema_puesta_a_tierra: {
        resistencia_medida_ohms: puestaTierraOhms ?? null,
        // Sin método declarado no se asume ninguno.
        metodo_medicion: metodoPuestaTierra ?? null,
        // Sin medición no hay veredicto: null, nunca true.
        cumple_normativa:
          puestaTierraOhms === undefined ? null : puestaTierraOhms <= 20,
        observacion:
          puestaTierraOhms === undefined
            ? "Falta medición RIC 06 / RIC 19"
            : "Valor declarado por el proyectista; verificar contra RIC N°06 y el protocolo de medición con telurómetro",
      },

      // Art 6.3.16 / Figuras 18.4.1 y 18.4.2
      cuadro_de_cargas_ric04_05: audit.circuitResults.map(res => {
        const circ = audit.computedTablero.circuits.find(c => c.id === res.circuitId)!;
        const diff = audit.computedTablero.diferenciales.find(d => d.circuitIds.includes(circ.id));
        const tension = audit.computedTablero.phases === 3 ? 380 : 220; // Aproximación
        
        return {
          id_circuito: circ.id,
          tipo: circ.type,
          fases: circ.phases,
          potencia_w: circ.powerWatts,
          corriente_nominal_a: Number(res.currentIn.toFixed(2)),
          
          // Conductores y Aislamiento (RIC 04)
          conductor: {
            seccion_mm2: circ.sectionMm2,
            tipo_aislacion: circ.conductorTipo || "EVA", // Libre de halógenos
            largo_m: circ.lengthMeters,
            caida_tension_volts: Number(((res.voltageDropPercent / 100) * tension).toFixed(2)),
            caida_tension_porcentaje: Number(res.voltageDropPercent.toFixed(2))
          },
          
          // Canalizaciones (RIC 04)
          canalizacion: {
            tipo_ducto: circ.canalizacionId || "pvc",
            diametro_comercial: circ.canalizacionId ? circ.canalizacionId.split("_")[1] : "desconocido"
          },
          
          // Protecciones (RIC 02 / RIC 03 / RIC 05)
          protecciones: {
            disyuntor_capacidad_a: circ.disyuntorAmp,
            diferencial_sensibilidad_ma: diff ? diff.sensibilidadMa : null,
            diferencial_amperaje_a: diff ? diff.capacidadAmp : null
          },
          
          // Regla de oro
          regla_de_oro_cumple: res.reglaOroOk
        };
      }),

      // Art 6.4.2
      informe_imagenes_estado: "A_VALIDAR_POR_FRONTEND",
      
      resumen_cumplimiento: {
        errores_criticos: audit.complianceSummary.infractions.length,
        alertas: audit.warnings.length,
        circuitos_conformes: audit.complianceSummary.compliantCircuits,
        estado_general: audit.complianceSummary.infractions.length > 0 ? "RECHAZADO" : "APROBADO_PRELIMINAR"
      }
    };
  }
}
