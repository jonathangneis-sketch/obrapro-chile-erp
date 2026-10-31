import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { BasePdfGenerator } from "./BasePdfGenerator";
import {
  TableroAuditResult,
  AlimentadorResult,
  BPCResult,
  IPResult,
  BPCConductor,
} from "@/lib/engines/electric";
import { BOMItemV1 } from "@/types/engineering";
import { renderTablaHallazgos } from "./tablaHallazgos";
import type { HallazgoRIC } from "@/lib/electrico/pliegos/verificador";
import {
  LIMITE_CAIDA_TOTAL_PCT,
  LIMITE_CAIDA_TRAMO_PCT,
  verificarCaidaAcumulada,
} from "@/lib/electrico/pliegos/caidaTension";
import { cubicarTablero, FUENTE_CUBICACION } from "@/lib/electrico/cubicacion";
import {
  AVISO_BORRADOR_CORTO,
  AVISO_BORRADOR_LARGO,
} from "@/lib/electrico/avisoBorrador";
import {
  etiquetaIcu,
  etiquetaMarcaModelo,
  normalizarProteccion,
  POR_DECLARAR,
  type ProteccionDeclarada,
} from "@/lib/electrico/protecciones";
import { cuadroCargasAnexo184 } from "@/lib/electrico/cuadroAnexo184";
import { sanearParaPdf } from "@/lib/electrico/textoPdf";
import { camposCajetin } from "@/lib/electrico/cajetin";
import { criterioPE, FUENTE_PE, NOTA_CRITERIO_PE } from "@/lib/electrico/criterioPE";
import {
  contrastarIcu,
  type EstimacionIcc,
} from "@/lib/electrico/iccTablero";
import {
  FUENTE_SIMBOLOGIA,
  NOTA_SIMBOLOGIA,
  simbologiaUsada,
} from "@/lib/electrico/simbologia";
import { entradaUnilinealDesdeAuditoria } from "@/lib/electrico/unilineal";

// ── Payloads de cálculos complementarios ─────────────────────────────────────

export interface ConductorPdfData {
  nombre: string;
  tipo: string;
  potenciaW: number;
  longitudM: number;
  fases: 1 | 3;
  seccionMm2: number;
  disyuntorAmp: number;
  izCorregidaA: number;
  voltageDropPct: number;
  cumple: boolean;
  warnings: string[];
}

export interface CaidaPdfData {
  seccionMm2: number;
  corrienteA: number;
  longitudM: number;
  fases: 1 | 3;
  voltaje: 220 | 380;
  vDrop: number;
  pct: number;
  cumpleTerminal: boolean;
  cumpleTotal: boolean;
}

export interface IlumPdfData {
  tipoRecinto: string;
  area: number;
  n: number;
  luxReal: number;
  luxMin: number;
  norma: string;
  cumple: boolean;
}

export interface AlimentadorPdfData extends AlimentadorResult {
  tipoEdificio: string;
  potenciaTotalW: number;
  fases: 1 | 3;
}

export interface BPCPdfData extends BPCResult {
  anchoBandejaMm: number;
  altoBandejaMm: number;
  conductores: BPCConductor[];
}

// ─────────────────────────────────────────────────────────────────────────────

export interface ElectricalMemoPayload {
  projectId?: string;
  projectName: string;
  clientName: string;
  location: { lat: string; lng: string; address: string };
  propietario?: {
    nombre: string;
    rut: string;
    telefono: string;
    email: string;
    tipo: string;
  };
  profesional?: { nombre: string; rut: string; titulo: string; reg: string };
  emplazamiento?: { calle: string; comuna: string; region: string };
  auditResult: TableroAuditResult | null;
  bomData: BOMItemV1[];
  date: string;
  dom?: {
    rolAvaluo?: string;
    arquitecto?: string;
    comuna?: string;
    destinoEdificacion?: string;
    superficieM2?: number;
    permisoEdificacion?: string;
    profesionalResponsable?: string;
  };
  unilinealDataUri?: string;
  /** Largo del alimentador declarado (m). Sin él, el cuadro de alimentadores dice «por declarar». */
  alimentadorLargoM?: number;
  /** Interruptor general declarado (marca, modelo, Icu). */
  proteccionGeneral?: ProteccionDeclarada;
  /** Protección declarada por id de circuito del `auditResult`. */
  protecciones?: Record<string, ProteccionDeclarada | undefined>;
  /** Icc estimada en el tablero a partir de la Icc declarada del empalme. */
  icc?: EstimacionIcc;
  /** Condiciones con que se calculó el alimentador (RIC N°04). */
  alimentadorCondiciones?: {
    temperaturaAmbC: number;
    numCondDucto: number;
    /** false = no se declararon y se usaron los valores de partida. */
    declaradas: boolean;
  };
  conductorData?: ConductorPdfData;
  caidaData?: CaidaPdfData;
  ilumData?: IlumPdfData;
  alimentadorData?: AlimentadorPdfData;
  bpcData?: BPCPdfData;
  ipData?: IPResult;
  empresaData?: {
    razonSocial: string;
    logo?: string;
  };
  sptData?: {
    tipo: string;
    /** Solo si se midió o declaró; si falta, la memoria no la imprime. */
    resistividad?: number;
    resistenciaEsperada: number;
  };
  /**
   * Hallazgos de la verificacion contra los pliegos RIC (Parte D). Los calcula
   * `verificarProyectoRIC` a partir de las declaraciones del proyectista
   * guardadas en la pestaña de verificacion. Si viene vacio, el PDF lo dice:
   * una memoria no puede afirmar que cumple algo que no se verifico.
   */
  hallazgosRIC?: HallazgoRIC[];
}

export class ElectricalMemoGenerator extends BasePdfGenerator<ElectricalMemoPayload> {
  private pageCount = 0;
  /** Datos de la memoria en curso: lo usa `writeSection` para cortar página con encabezado. */
  private datosActuales: ElectricalMemoPayload | null = null;

  /**
   * Las fuentes estándar de jsPDF no traen «≤», «≥», «→», «Ω»… y los dibujan
   * como basura. Se sanea todo texto que pase por `text` y `splitTextToSize`
   * (autoTable incluido), una sola vez por documento.
   */
  private sanearTextoDelDocumento() {
    const doc = this.doc as unknown as {
      text: (...a: unknown[]) => unknown;
      splitTextToSize: (...a: unknown[]) => unknown;
      __textoSaneado?: boolean;
    };
    if (doc.__textoSaneado) return;
    doc.__textoSaneado = true;
    const text = doc.text.bind(this.doc);
    const dividir = doc.splitTextToSize.bind(this.doc);
    doc.text = (t: unknown, ...resto: unknown[]) => text(sanearParaPdf(t), ...resto);
    doc.splitTextToSize = (t: unknown, ...resto: unknown[]) =>
      dividir(sanearParaPdf(t), ...resto);
  }

  public generate(data: ElectricalMemoPayload): jsPDF {
    this.sanearTextoDelDocumento();
    this.datosActuales = data;
    this.renderPortada(data);
    this.renderIndice(data);
    this.renderCapitulo1(data);
    this.renderCapitulo2(data);
    this.renderCapitulo3(data);
    this.renderCapitulo4(data);
    this.renderVerificacionRIC(data);
    this.renderAnexos(data);
    return this.doc;
  }

  private drawHeader(data: ElectricalMemoPayload) {
    this.pageCount++;
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(10);
    this.doc.setTextColor(249, 115, 22); // #F97316
    this.doc.text("OBRAPRO /", 20, 20);
    this.doc.setTextColor(0, 0, 0);
    this.doc.text("MEMORIA EXPLICATIVA INSTALACIÓN ELÉCTRICA", 45, 20);

    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(8);
    this.doc.text(
      `PROYECTO: ${data.projectName.substring(0, 50).toUpperCase()} | TRÁMITE: TE-1`,
      20,
      25,
    );
    this.doc.setFont("courier", "bold");
    this.doc.text(`PAG. ${this.pageCount}`, 175, 20);
    this.doc.setDrawColor(0, 0, 0);
    this.doc.setLineWidth(1);
    this.doc.line(20, 28, 190, 28);
    this.doc.setLineWidth(0.2); // reset
    // Aviso de alcance en todas las páginas: es un borrador, no el e-Declarador.
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(7);
    this.doc.text(AVISO_BORRADOR_CORTO.toUpperCase(), 20, 33);
    this.doc.setFontSize(8);
  }

  private renderPortada(data: ElectricalMemoPayload) {
    this.drawHeader(data);

    let startY = 50;
    if (data.empresaData?.logo) {
      try {
        // Assume logo is a base64 string or URL, render centered
        this.doc.addImage(
          data.empresaData.logo,
          "PNG",
          85,
          30,
          40,
          40,
          undefined,
          "FAST",
        );
        startY = 85;
      } catch (e) {
        console.warn("Failed to add company logo to PDF", e);
      }
    }

    this.doc.setFontSize(16);
    this.doc.setFont("courier", "bold");
    this.doc.text(`PROYECTO: ${data.projectName.toUpperCase()}`, 105, startY, {
      align: "center",
    });
    this.doc.setFontSize(12);
    this.doc.text("TRÁMITE: DECLARACIÓN SEC TE-1", 105, startY + 10, {
      align: "center",
    });

    this.doc.setFontSize(26);
    this.doc.setTextColor(0, 0, 0);
    this.doc.text("MEMORIA EXPLICATIVA", 105, startY + 30, { align: "center" });
    this.doc.text("INSTALACIÓN ELÉCTRICA", 105, startY + 40, {
      align: "center",
    });

    if (data.empresaData?.razonSocial) {
      this.doc.setFontSize(10);
      this.doc.setFont("courier", "bold");
      this.doc.text(
        `ELABORADO POR: ${data.empresaData.razonSocial.toUpperCase()}`,
        105,
        startY + 52,
        { align: "center" },
      );
    }

    // Aviso fijo de alcance (borrador técnico, no e-Declarador).
    this.doc.setDrawColor(0, 0, 0);
    this.doc.setLineWidth(0.6);
    this.doc.rect(20, startY + 55, 170, 8);
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(8);
    this.doc.text(AVISO_BORRADOR_CORTO.toUpperCase(), 105, startY + 60, {
      align: "center",
    });
    this.doc.setLineWidth(0.2);

    // Shadow for Brutalist box
    this.doc.setFillColor(17, 24, 39);
    this.doc.rect(22, startY + 67, 170, 115, "F");

    // Main Box
    this.doc.setDrawColor(0, 0, 0);
    this.doc.setLineWidth(1);
    this.doc.setFillColor(255, 255, 255);
    this.doc.rect(20, startY + 65, 170, 115, "FD");

    this.doc.setFontSize(10);
    this.doc.setFont("courier", "bold");
    this.doc.setTextColor(255, 255, 255);
    this.doc.setFillColor(0, 0, 0);
    this.doc.rect(20, startY + 65, 170, 8, "FD");
    this.doc.text("ANTECEDENTES GENERALES", 25, startY + 71);
    this.doc.setTextColor(0, 0, 0);

    this.doc.setFont("courier", "bold");
    this.doc.text("EMPLAZAMIENTO Y UBICACIÓN", 25, startY + 85);
    this.doc.setFont("courier", "normal");
    this.doc.text(
      `Dirección: ${data.emplazamiento?.calle || data.location.address || "Sin registro"}`,
      25,
      startY + 97,
    );
    this.doc.text(
      `Comuna: ${data.emplazamiento?.comuna || "Sin registro"} | Región: ${data.emplazamiento?.region || "Sin registro"}`,
      25,
      startY + 103,
    );
    this.doc.text(
      `Coordenadas Geográficas (WGS84): Latitud: ${data.location.lat} | Longitud: ${data.location.lng}`,
      25,
      startY + 109,
    );

    this.doc.setFont("helvetica", "bold");
    this.doc.text("DATOS DEL PROPIETARIO", 25, startY + 122);
    this.doc.setFont("helvetica", "normal");
    this.doc.text(
      `Nombre / Razón Social: ${data.propietario?.nombre || "Sin registro"}`,
      25,
      startY + 129,
    );
    this.doc.text(
      `RUT: ${data.propietario?.rut || "Sin registro"}`,
      25,
      startY + 135,
    );
    this.doc.text(
      `Contacto: ${data.propietario?.email || "Sin registro"} | Teléfono: ${data.propietario?.telefono || "Sin registro"}`,
      25,
      startY + 141,
    );

    this.doc.setFont("helvetica", "bold");
    this.doc.text("INSTALADOR ELÉCTRICO AUTORIZADO", 25, startY + 154);
    this.doc.setFont("helvetica", "normal");
    this.doc.text(
      `Nombre: ${data.profesional?.nombre || "Sin registro"}`,
      25,
      startY + 161,
    );
    this.doc.text(
      `RUT: ${data.profesional?.rut || "Sin registro"}`,
      25,
      startY + 167,
    );
    this.doc.text(
      `Clase y N° Licencia SEC: ${data.profesional?.reg || "Sin registro"}`,
      25,
      startY + 173,
    );
  }

  private renderIndice(data: ElectricalMemoPayload) {
    this.doc.addPage();
    this.drawHeader(data);

    this.doc.setFontSize(16);
    this.doc.setFont("helvetica", "bold");
    this.doc.text("ÍNDICE", 20, 45);

    this.doc.setFontSize(11);
    this.doc.setFont("helvetica", "normal");
    // Numeración de la memoria = contenido obligatorio de RIC N°18 6.2
    // (6.1.1 son las cuatro partes del proyecto, no el contenido de la memoria).
    const indice = `6.2.2 DESCRIPCIÓN DE LA OBRA
    a) Objetivo · b) Alcance · c) Destino · d) Suministro y empalme · e) Potencias

6.2.3 CÁLCULOS JUSTIFICATIVOS
    6.2.3.2.3 Alimentadores y conductores
    6.2.3.2.5 Caídas de tensión de alimentadores y circuitos finales
    6.2.3.2.2 Intensidades de corriente y protecciones
    6.2.3.2.4 Canalizaciones
    6.2.3.2.7 Cortocircuito (nivel informado por la distribuidora)
    Puesta a tierra (RIC N°06; 6.2.3.2.8 si P > 20 kW o empalme MT)

6.2.4 ESPECIFICACIONES TÉCNICAS
    a) Normativa · b) Materiales · c) Montaje · d) Ensayos

6.2.3.2.1 ANÁLISIS DE CARGAS — CUADROS DEL ANEXO 18.4
    Figuras 18.4.1, 18.4.2, 18.4.4 y 18.4.5

6.2.5 CUBICACIÓN DE MATERIALES

DIAGRAMA UNILINEAL (RIC N°18 6.3.15) · FIRMA DEL INSTALADOR

VERIFICACIÓN DE DISEÑO CONTRA LOS PLIEGOS RIC

6.2.6 INFORME DE VERIFICACIÓN INICIAL (se adjunta por separado, RIC N°19)`;

    const lines = this.doc.splitTextToSize(indice, 170);
    this.doc.text(lines, 20, 60);

    // Alcance del documento, en palabras completas.
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(8);
    const aviso = this.doc.splitTextToSize(AVISO_BORRADOR_LARGO.toUpperCase(), 160);
    this.doc.rect(20, 244, 170, aviso.length * 3.6 + 6);
    this.doc.text(aviso, 24, 250);
  }

  private writeSection(
    title: string,
    content: string,
    yPos: number,
    isSub: boolean = false,
  ): number {
    const LIMITE = 280;
    const INTERLINEA = 4.5;
    const data = this.datosActuales;
    const nuevaPagina = (): number => {
      this.doc.addPage();
      if (data) this.drawHeader(data);
      return 40;
    };
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(10);
    const lines: string[] = this.doc.splitTextToSize(content.toUpperCase(), 170);

    let y = yPos;
    // El título no queda huérfano: va con al menos 3 líneas de su texto.
    const minimo = (isSub ? 10 : 12) + Math.min(lines.length, 3) * INTERLINEA;
    if (data && y + minimo > LIMITE) y = nuevaPagina();

    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(isSub ? 11 : 14);
    this.doc.text(title.toUpperCase(), 20, y);
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(10);

    let yTexto = y + (isSub ? 6 : 8);
    let restantes = lines;
    while (restantes.length > 0) {
      const cabe = Math.max(1, Math.floor((LIMITE - yTexto) / INTERLINEA));
      const tramo = restantes.slice(0, cabe);
      this.doc.text(tramo, 20, yTexto);
      restantes = restantes.slice(cabe);
      if (restantes.length > 0 && data) {
        yTexto = nuevaPagina();
        this.doc.setFont("courier", "normal");
        this.doc.setFontSize(10);
      } else {
        yTexto += tramo.length * INTERLINEA;
      }
    }
    return yTexto + 4;
  }

  /** Salta de página si quedan menos de `alto` mm útiles. */
  private asegurarEspacio(
    data: ElectricalMemoPayload,
    y: number,
    alto: number,
  ): number {
    if (y + alto <= 280) return y;
    this.doc.addPage();
    this.drawHeader(data);
    return 40;
  }

  private renderCapitulo1(data: ElectricalMemoPayload) {
    this.doc.addPage();
    this.drawHeader(data);

    let y = 40;
    y = this.writeSection("6.2.2 DESCRIPCIÓN DE LA OBRA (RIC N°18 6.2.2)", "", y);

    y = this.writeSection(
      "6.2.2 a) Objetivo del Proyecto",
      "El presente documento tiene por objeto describir y justificar matemáticamente el diseño y montaje de la instalación eléctrica para obtener la autorización SEC TE-1 correspondiente a las obras del proyecto.",
      y,
      true,
    );

    y = this.writeSection(
      "6.2.2 b) Alcance de los Trabajos",
      "El proyecto comprende la ejecución de la instalación eléctrica de consumo en baja tensión, desde el punto de empalme hasta el último de los circuitos derivados de alumbrado y fuerza, abarcando todas las áreas correspondientes a la obra proyectada.",
      y,
      true,
    );

    y = this.writeSection(
      "6.2.2 c) Destino de las Instalaciones",
      `El inmueble se clasifica según lo establecido en el Pliego Técnico Normativo RIC N°10, correspondiendo al destino definido en los antecedentes del proyecto (${data.dom?.destinoEdificacion || "Residencial/Comercial"}).`,
      y,
      true,
    );

    const fases =
      data.auditResult?.computedTablero.phases === 3
        ? "Trifásico (380 V)"
        : "Monofásico (220 V)";
    y = this.writeSection(
      "6.2.2 d) Descripción del Suministro y Empalme",
      `El suministro será provisto desde la red de distribución pública en baja tensión.
• Tensión y Fases: Sistema ${fases} a una frecuencia de 50 Hz.
• Ubicación del Medidor: Se proyecta ubicado en la línea oficial de cierro para asegurar el libre acceso de la empresa distribuidora.`,
      y,
      true,
    );

    const pti = data.auditResult
      ? (data.auditResult.potenciaTotalWatts / 1000).toFixed(2)
      : "0.00";
    const pmd = data.auditResult
      ? (data.auditResult.potenciaDemandadaWatts / 1000).toFixed(2)
      : "0.00";
    y = this.writeSection(
      "6.2.2 e) Cuadro de Potencias",
      `De acuerdo al cuadro de cargas normativo, el proyecto presenta:
• Potencia Total Instalada (PTI): ${pti} kW.
• Potencia Máxima Demandada (PMD): ${pmd} kW (Considerando factores de diversidad/simultaneidad aplicados).`,
      y,
      true,
    );
  }

  private renderCapitulo2(data: ElectricalMemoPayload) {
    this.doc.addPage();
    this.drawHeader(data);

    let y = 40;
    y = this.writeSection("6.2.3 CÁLCULOS JUSTIFICATIVOS (RIC N°18 6.2.3)", "", y);

    if (data.alimentadorData) {
      const alim = data.alimentadorData;
      const v = alim.fases === 3 ? 380 : 220;
      const formulaI =
        alim.fases === 3 ? "Ib = P / (√3 × V × cosφ)" : "Ib = P / (V × cosφ)";
      const calcI =
        alim.fases === 3
          ? `Ib = ${alim.potenciaDemandadaW} / (1.732 × 380 × 0.93) = ${alim.corrienteA.toFixed(2)} A`
          : `Ib = ${alim.potenciaDemandadaW} / (220 × 0.93) = ${alim.corrienteA.toFixed(2)} A`;

      const k = alim.fases === 3 ? "√3" : "2";
      const formulaV =
        alim.fases === 3
          ? `ΔV = (√3 × L × I × ρ × cosφ) / S`
          : `ΔV = (2 × L × I × ρ) / S`;

      y = this.writeSection(
        "6.2.3.2.3 Cálculo del Alimentador General",
        `Para el cálculo del alimentador principal, se consideran los siguientes datos de diseño:
• Potencia Demandada: ${(alim.potenciaDemandadaW / 1000).toFixed(2)} kW
• Voltaje Nominal: ${v} V
• Factor de Potencia (cosφ): 0,93

A) Determinación de la Corriente de Diseño (Ib)
Fórmula: ${formulaI}
${calcI}

B) Selección de la Sección del Conductor por Capacidad de Transporte
De acuerdo a la Tabla 4.4 del Pliego RIC N°04, se selecciona un conductor libre de halógenos de sección ${alim.seccionMm2} mm².
Aplicando los factores de corrección por temperatura${alim.factorTemperatura !== undefined ? ` (ft = ${alim.factorTemperatura.toFixed(2)}, Tabla 4.7)` : ""} y agrupamiento${alim.factorAgrupamiento !== undefined ? ` (fn = ${alim.factorAgrupamiento.toFixed(2)}, Tabla 4.6)` : ""}, se obtiene una capacidad corregida (Iz) de ${alim.izCorregidaA.toFixed(2)} A. Largo del alimentador declarado: ${data.alimentadorLargoM ?? "por declarar"} m. Condiciones del cálculo: ${data.alimentadorCondiciones ? `${data.alimentadorCondiciones.temperaturaAmbC} °C y ${data.alimentadorCondiciones.numCondDucto} conductores con carga en el ducto${data.alimentadorCondiciones.declaradas ? " (declarados por el proyectista)" : " (valores de partida: no se declararon; verificar)"}` : "por declarar"}.
Evaluación: Iz (${alim.izCorregidaA.toFixed(2)} A) ${alim.izCorregidaA >= alim.corrienteA ? "≥" : "<"} Ib (${alim.corrienteA.toFixed(2)} A) → ${alim.izCorregidaA >= alim.corrienteA ? "CUMPLE" : "NO CUMPLE"}.`,
        y,
        true,
      );

      // RIC N°03 5.1.3: alimentador ≤ 3 % y total (alimentador + circuito más
      // desfavorable) ≤ 5 %. La conclusión depende del resultado, no se afirma.
      const acumulada = verificarCaidaAcumulada({
        caidaAlimentadorPct: alim.voltageDropPct,
        circuitos: (data.auditResult?.circuitResults ?? []).map((r) => ({
          id:
            data.auditResult?.computedTablero.circuits.find(
              (c) => c.id === r.circuitId,
            )?.name || r.circuitId,
          caidaPct: r.voltageDropPercent,
        })),
      });
      const peor = acumulada.peor;
      const textoTotal =
        peor && peor.totalPct !== null
          ? `• Punto más desfavorable: ${peor.id} — alimentador ${alim.voltageDropPct.toFixed(2)} % + circuito ${(peor.caidaCircuitoPct ?? 0).toFixed(2)} % = ${peor.totalPct.toFixed(2)} % (máx. ${LIMITE_CAIDA_TOTAL_PCT} %): ${acumulada.estadoTotal === "cumple" ? "CUMPLE" : "NO CUMPLE"}.`
          : "• Caída total en el punto más desfavorable: VERIFICAR (sin circuitos finales calculados).";
      y = this.asegurarEspacio(data, y, 70);
      y = this.writeSection(
        "6.2.3.2.5 Cálculo de Caída de Tensión",
        `RIC N°03 5.1.3: cada tramo hasta ${LIMITE_CAIDA_TRAMO_PCT} % de la tensión nominal y caída total en el punto más desfavorable hasta ${LIMITE_CAIDA_TOTAL_PCT} %.
• Resistividad del cobre (rho): 0,021 ohm·mm²/m (valor de servicio del motor; fuente por verificar)
• Fórmula: ${formulaV.replace("ΔV", "Caída").replace("ρ", "rho").replace("√3", "raíz(3)").replace("φ", "fi")}
• Caída del alimentador: ${alim.voltageDropPct.toFixed(2)} % (máx. ${LIMITE_CAIDA_TRAMO_PCT} %): ${alim.cumpleVDrop ? "CUMPLE" : "NO CUMPLE"}
${textoTotal}`,
        y,
        true,
      );

      y = this.writeSection(
        "6.2.3.2.2 Intensidades de Corriente y Protecciones",
        `Para garantizar la protección del alimentador frente a sobrecargas y cortocircuitos, se dimensiona el Disyuntor General respetando la inecuación de coordinación normativa: Ib ≤ In ≤ Iz
• ${alim.corrienteA.toFixed(2)} A ≤ In ≤ ${alim.izCorregidaA.toFixed(2)} A
• Selección Comercial: Disyuntor Termomagnético de ${alim.disyuntorAmp} A.
• Verificación: ${alim.corrienteA.toFixed(2)} A ≤ ${alim.disyuntorAmp} A ≤ ${alim.izCorregidaA.toFixed(2)} A → ${alim.corrienteA <= alim.disyuntorAmp && alim.disyuntorAmp <= alim.izCorregidaA ? "CUMPLE" : "NO CUMPLE"}.`,
        y,
        true,
      );

      y = this.asegurarEspacio(data, y, 40);
      y = this.writeSection(
        "6.2.3.2.4 Canalizaciones",
        `Se proyecta canalizar el alimentador mediante tubería de PVC Conduit. Según RIC N°04 Tabla N°4.21 (7.16.1.14), los conductores no pueden ocupar más del 50 % de la sección interior con 1 conductor ni del 33 % con 2 o más; el diámetro de cada circuito se toma de la Tabla N°4.17 (ver 6.2.5). La ocupación del ducto del alimentador queda por verificar con su diámetro definitivo.`,
        y,
        true,
      );
    } else {
      y = this.writeSection(
        "6.2.3.2.2 a 6.2.3.2.5 Cálculo de Alimentador",
        "Datos de cálculo de alimentador no proporcionados en la memoria. Se utilizarán las fórmulas de la normativa RIC N°03 y RIC N°04 para justificar capacidad y caída de tensión en los planos adjuntos.",
        y,
        true,
      );
    }

    y = this.asegurarEspacio(data, y, 60);
    y = this.writeSection(
      "6.2.3.2.7 Poder de Corte de las Protecciones",
      this.textoPoderDeCorte(data),
      y,
      true,
    );
    y = this.renderTablasProtecciones(data, y);

    if (data.sptData) {
      y = this.writeSection(
        "Puesta a Tierra (RIC N°06; 6.2.3.2.8 si P > 20 kW o MT)",
        `${
          data.sptData.resistividad === undefined
            ? "La resistividad del terreno no se registró en la plataforma: debe medirse en terreno."
            : `Resistividad del terreno declarada: ${data.sptData.resistividad} Ω·m.`
        }
Se proyecta un SPT del tipo "${data.sptData.tipo}".
Valor de resistencia de puesta a tierra declarado por el proyectista: ${data.sptData.resistenciaEsperada} Ω (no es una medición verificada).
Límite de la tierra de servicio: 20 ohm (RIC N°06 6.1); hasta 80 ohm solo con una excepción de 6.2 acreditada (6.2.1: potencia instalada hasta 10 kW, neutralización, general omnipolar con neutro, 300 mA en alimentadores y 30 mA o menos en circuitos). El resultado de esa verificación figura en la sección de verificación de diseño.
Nota: El valor final quedará condicionado a la medición instrumental obligatoria en terreno mediante telurómetro, adjuntada en el protocolo de pruebas SEC.`,
        y,
        true,
      );
    } else {
      y = this.writeSection(
        "Puesta a Tierra (RIC N°06) — PENDIENTE",
        `No se registró un estudio de resistividad de terreno ni un cálculo de SPT para este proyecto en la plataforma.
Esta memoria NO incluye una resistividad ni resistencia de electrodo estimada: presentar un valor sin datos reales del terreno induciría a error en una declaración ante la SEC.
Antes de tramitar el TE-1 se debe: (1) efectuar la medición de resistividad de terreno, (2) dimensionar el electrodo/malla de tierra según el método correspondiente (ej. Dwight/Tagg) con ese dato real, y (3) adjuntar el protocolo de medición instrumental con telurómetro.`,
        y,
        true,
      );
    }
  }

  /** Texto del 6.2.3.2.7 a partir de lo declarado: nunca se supone un Icu ni una Icc. */
  private textoPoderDeCorte(data: ElectricalMemoPayload): string {
    const g = data.proteccionGeneral;
    const declaradas = Object.values(data.protecciones ?? {}).filter(
      (p): p is ProteccionDeclarada => !!p && etiquetaIcu(p) !== `Icu ${POR_DECLARAR}`,
    ).length;
    const total = data.auditResult?.computedTablero.circuits.length ?? 0;
    const lineaG = g
      ? `• Interruptor general: ${etiquetaMarcaModelo(g)}, ${etiquetaIcu(g)}.`
      : `• Interruptor general: marca, modelo e Icu ${POR_DECLARAR}.`;
    const icc = data.icc;
    const lineaIcc = !icc
      ? "• Icc en el empalme: por declarar. La informa la empresa distribuidora; sin ella esta memoria no estima la Icc en el tablero."
      : `• ${icc.descripcion}`;
    let contraste = "";
    if (icc && data.auditResult) {
      const filas = [
        { nombre: "General", proteccion: g ?? normalizarProteccion(undefined, false) },
        ...data.auditResult.computedTablero.circuits.map((c) => ({
          nombre: c.name || c.id,
          proteccion:
            data.protecciones?.[c.id] ??
            normalizarProteccion(undefined, c.type === "ALUMBRADO"),
        })),
      ];
      const malas = contrastarIcu(icc, filas).filter((x) => x.estado === "insuficiente");
      if (malas.length > 0) {
        contraste = `\n• Icu INSUFICIENTE según la estimación en: ${malas.map((m) => m.nombre).join(", ")}. Reespecificar o coordinar con la protección aguas arriba (filiación) antes de tramitar el TE-1.`;
      } else if (icc.iccTableroKA !== null) {
        contraste = "\n• Los Icu declarados no son menores que la Icc estimada; es una estimación de apoyo: verificar con la Icc que informe la distribuidora.";
      }
    }
    return `El poder de corte (Icu) de cada protección lo declara el proyectista según el equipo que se instalará; esta memoria NO lo supone.
${lineaG}
• Protecciones de circuitos con Icu declarado: ${declaradas} de ${total}.
${lineaIcc}${contraste}
La Icc oficial en el punto de empalme la informa la empresa distribuidora; si es mayor que el Icu declarado de cualquier protección, esa protección debe reespecificarse antes de tramitar el TE-1.`;
  }

  /** Tablas de ampacidad (RIC N°04) y de protecciones declaradas por circuito. */
  private renderTablasProtecciones(
    data: ElectricalMemoPayload,
    yInicial: number,
  ): number {
    const audit = data.auditResult;
    if (!audit || audit.computedTablero.circuits.length === 0) return yInicial;
    let y = this.asegurarEspacio(data, yInicial, 50);
    const nombre = (id: string) =>
      audit.computedTablero.circuits.find((c) => c.id === id)?.name || id;
    const estilo = {
      font: "courier",
      fontSize: 7,
      cellPadding: 2,
      lineWidth: 0.3,
      lineColor: [0, 0, 0] as [number, number, number],
      textColor: [0, 0, 0] as [number, number, number],
    };
    const cabeza = {
      font: "courier",
      fillColor: [0, 0, 0] as [number, number, number],
      textColor: 255,
      fontSize: 6.5,
      fontStyle: "bold" as const,
    };

    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(10);
    this.doc.text("PROTECCIONES DECLARADAS POR CIRCUITO (RIC N°18 6.3.15.3)", 20, y);
    autoTable(this.doc, {
      startY: y + 3,
      head: [["CIRCUITO", "POLOS", "IN (A)", "CURVA", "ICU", "MARCA / MODELO"]],
      body: [
        (() => {
          const g = data.proteccionGeneral ?? normalizarProteccion(undefined, false);
          return [
            "GENERAL",
            audit.computedTablero.phases === 3 ? "4" : "2",
            String(audit.computedTablero.disyuntorGeneralAmp),
            "—",
            etiquetaIcu(g).replace("Icu ", "").toUpperCase(),
            etiquetaMarcaModelo(g).toUpperCase(),
          ];
        })(),
        ...audit.computedTablero.circuits.map((c) => {
          const p =
            data.protecciones?.[c.id] ??
            normalizarProteccion(undefined, c.type === "ALUMBRADO");
          return [
            nombre(c.id).toUpperCase(),
            c.phases === 3 ? "3" : "1",
            String(c.disyuntorAmp),
            p.curva,
            etiquetaIcu(p).replace("Icu ", "").toUpperCase(),
            etiquetaMarcaModelo(p).toUpperCase(),
          ];
        }),
      ],
      theme: "grid",
      styles: estilo,
      headStyles: cabeza,
    });
    y =
      (this.doc as unknown as { lastAutoTable: { finalY: number } })
        .lastAutoTable.finalY + 8;

    y = this.asegurarEspacio(data, y, 50);
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(10);
    this.doc.text(
      "CAPACIDAD DE TRANSPORTE POR CIRCUITO — Iz = It × ft × fn (RIC N°04 6.2.6)",
      20,
      y,
    );
    const filas = audit.circuitResults.map((r) => {
      const k = r.condicionesAmpacidad;
      return [
        nombre(r.circuitId).toUpperCase(),
        k ? `${k.metodoInstalacion} / ${k.familiaAislacion === "70C" ? "70" : "90"} °C` : "—",
        k ? String(k.temperaturaAmbC) : "—",
        k?.ampacidadTabuladaA == null ? "VERIFICAR" : String(k.ampacidadTabuladaA),
        k ? k.factorTemperatura.toFixed(2) : "—",
        k ? `${k.factorAgrupamiento.toFixed(2)} (${k.conductoresActivos})` : "—",
        r.cableAmpacityCorregida.toFixed(1),
        r.reglaOroOk ? "CUMPLE" : "NO CUMPLE",
      ];
    });
    autoTable(this.doc, {
      startY: y + 3,
      head: [["CIRCUITO", "MÉTODO / AISL.", "T (°C)", "It (A)", "ft", "fn (COND.)", "Iz (A)", "ID<IN≤IZ"]],
      body: filas,
      theme: "grid",
      styles: estilo,
      headStyles: cabeza,
    });
    y =
      (this.doc as unknown as { lastAutoTable: { finalY: number } })
        .lastAutoTable.finalY + 4;
    y = this.asegurarEspacio(data, y, 24);
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(8);
    const nota = this.doc.splitTextToSize(
      "HIPÓTESIS: LAS CONDICIONES (TEMPERATURA, AISLACIÓN, MÉTODO Y CONDUCTORES CON CARGA EN EL DUCTO) SON LAS DECLARADAS POR EL PROYECTISTA; SI NO SE DECLARARON SE USÓ 25 °C, AISLACIÓN 70 °C, MÉTODO B1 Y SOLO LOS CONDUCTORES DEL CIRCUITO. It SALE DE LAS TABLAS 4.4/4.5, ft DE LA 4.7 Y fn DE LA 4.6 DEL RIC N°04.",
      170,
    );
    this.doc.text(nota, 20, y + 3);
    return y + 6 + nota.length * 3.4;
  }

  /** Cajetín del unilineal: proyecto, propietario, profesional, lámina, fecha. */
  private dibujarCajetin(data: ElectricalMemoPayload, y: number): number {
    const campos = camposCajetin({
      proyecto: data.projectName,
      propietario: data.propietario?.nombre,
      profesional: data.profesional?.nombre,
      registro: data.profesional?.reg,
      fecha: data.date,
    });
    const x0 = 20;
    const ancho = 170;
    const fh = 8;
    this.doc.setDrawColor(0, 0, 0);
    this.doc.rect(x0, y, ancho, fh * 3);
    this.doc.line(x0 + ancho / 2, y, x0 + ancho / 2, y + fh * 3);
    this.doc.line(x0, y + fh, x0 + ancho, y + fh);
    this.doc.line(x0, y + fh * 2, x0 + ancho, y + fh * 2);
    this.doc.setFontSize(7);
    campos.forEach((c, i) => {
      const col = i % 2;
      const fila = Math.floor(i / 2);
      this.doc.setFont("courier", "bold");
      const etiqueta = `${c.etiqueta.toUpperCase()}: `;
      const x = x0 + col * (ancho / 2) + 2;
      const yt = y + fila * fh + 5;
      this.doc.text(etiqueta, x, yt);
      this.doc.setFont("courier", "normal");
      const resto = this.doc.splitTextToSize(
        c.valor.toUpperCase(),
        ancho / 2 - 6 - this.doc.getTextWidth(etiqueta),
      )[0];
      this.doc.text(resto, x + this.doc.getTextWidth(etiqueta), yt);
    });
    return y + fh * 3 + 4;
  }

  /** Página de simbología y criterio del PE del unilineal (RIC N°18 6.3.9 / N°06). */
  private renderSimbologiaYCriterios(data: ElectricalMemoPayload) {
    const audit = data.auditResult;
    if (!audit || audit.computedTablero.circuits.length === 0) return;
    this.doc.addPage();
    this.drawHeader(data);
    let y = 40;
    const entrada = entradaUnilinealDesdeAuditoria(audit, {});
    const estilo = {
      font: "courier",
      fontSize: 7,
      cellPadding: 2,
      lineWidth: 0.3,
      lineColor: [0, 0, 0] as [number, number, number],
      textColor: [0, 0, 0] as [number, number, number],
    };
    const cabeza = {
      font: "courier",
      fillColor: [0, 0, 0] as [number, number, number],
      textColor: 255,
      fontSize: 6.5,
      fontStyle: "bold" as const,
    };

    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(10);
    this.doc.text(`SIMBOLOGÍA DEL ESQUEMA UNILINEAL (${FUENTE_SIMBOLOGIA})`, 20, y);
    autoTable(this.doc, {
      startY: y + 3,
      head: [["SÍMBOLO", "REPRESENTACIÓN", "SIGNIFICADO"]],
      body: simbologiaUsada(entrada).map((sm, i) => [
        String(i + 1),
        sm.representacion.toUpperCase(),
        sm.significado.toUpperCase(),
      ]),
      theme: "grid",
      styles: estilo,
      headStyles: cabeza,
      columnStyles: { 0: { cellWidth: 16 }, 1: { cellWidth: 52 } },
    });
    y =
      (this.doc as unknown as { lastAutoTable: { finalY: number } })
        .lastAutoTable.finalY + 3;
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(8);
    const notaSim = this.doc.splitTextToSize(NOTA_SIMBOLOGIA.toUpperCase(), 170);
    this.doc.text(notaSim, 20, y + 3);
    y += 8 + notaSim.length * 3.4;

    y = this.asegurarEspacio(data, y, 50);
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(10);
    this.doc.text(`CONDUCTOR DE PROTECCIÓN (PE) POR CIRCUITO (${FUENTE_PE})`, 20, y);
    autoTable(this.doc, {
      startY: y + 3,
      head: [["CIRCUITO", "FASE (MM²)", "PE (MM²)", "CRITERIO", "ESTADO"]],
      body: audit.computedTablero.circuits.map((c) => {
        const k = criterioPE(c.sectionMm2);
        return [
          (c.name || c.id).toUpperCase(),
          String(k.faseMm2),
          String(k.peMm2),
          k.regla.toUpperCase(),
          "VERIFICAR",
        ];
      }),
      theme: "grid",
      styles: estilo,
      headStyles: cabeza,
    });
    y =
      (this.doc as unknown as { lastAutoTable: { finalY: number } })
        .lastAutoTable.finalY + 3;
    y = this.asegurarEspacio(data, y, 24);
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(8);
    const notaPE = this.doc.splitTextToSize(NOTA_CRITERIO_PE.toUpperCase(), 170);
    this.doc.text(notaPE, 20, y + 3);
  }

  private renderCapitulo3(data: ElectricalMemoPayload) {
    this.doc.addPage();
    this.drawHeader(data);

    let y = 40;
    y = this.writeSection(
      "6.2.4 ESPECIFICACIONES TÉCNICAS (RIC N°18 6.2.4)",
      "",
      y,
    );

    y = this.writeSection(
      "6.2.4 a) Normativa y Reglamentación",
      `Toda la ejecución de las obras eléctricas se regirá estrictamente por:
• Decreto Supremo N°8/2019: Reglamento de Seguridad de las Instalaciones de Consumo de Energía Eléctrica.
• Pliegos Técnicos Normativos RIC 01 al 19 (Tableros, Alimentadores, Conductores, Puesta a Tierra, etc.).`,
      y,
      true,
    );

    y = this.writeSection(
      "6.2.4 b) Características de los Materiales",
      `Todos los materiales contarán obligatoriamente con certificación vigente y Sello QR de la SEC.
• Conductores: De cobre electrolítico, aislación tipo RZ1-K/H07Z1-K (libre de halógenos), retardantes a la llama y baja emisión de humos tóxicos.
• Canalizaciones: Tuberías Conduit de PVC Rígido Clase IV (autoextinguibles) para zonas embutidas u ocultas.
• Tableros: Gabinetes autoextinguibles IP41 (interior) o IP65 (exterior), con mandil protector y tarjeteros de identificación.
• Artefactos: Enchufes con alveolos protegidos (mecanismo infantil) y bornes de conexión seguros.`,
      y,
      true,
    );

    y = this.writeSection(
      "6.2.4 c) Criterios de Montaje y Ejecución",
      `Las canalizaciones ocultas irán por losas o muros sin debilitar la estructura. Las cajas de derivación quedarán accesibles.
Los empalmes de cables en cajas de derivación se realizarán exclusivamente mediante conectores de torsión aislados (tipo resorte) o regletas; se prohíbe el uso de cinta aisladora como único medio de unión.`,
      y,
      true,
    );

    y = this.writeSection(
      "6.2.4 d) Pruebas y Ensayos de Puesta en Servicio",
      `Antes de solicitar la energización y cerrar el TE-1, el instalador registrará las pruebas del Pliego RIC N°19:
1. Continuidad Eléctrica: 100% de los conductores de tierra de protección.
2. Resistencia de Aislamiento: Megóhmetro a 500V DC (mínimo 0,5 MΩ).
3. Prueba de Diferenciales: Verificación instrumental de tiempo de disparo (< 30 ms) ante fuga de 30mA.`,
      y,
      true,
    );
  }

  private renderCapitulo4(data: ElectricalMemoPayload) {
    this.doc.addPage();
    this.drawHeader(data);

    let y = 40;
    y = this.writeSection(
      "6.2.3.2.1 ANÁLISIS DE CARGAS — ANEXO 18.4",
      "",
      y,
    );

    // Cuadro de cargas
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(11);
    this.doc.text("CUADRO DE CARGAS DE ALUMBRADO (Figura 18.4.1)", 20, y);
    y += 5;

    if (
      data.auditResult &&
      data.auditResult.computedTablero.circuits.length > 0
    ) {
      // Filas por figura del Anexo 18.4 desde la función pura (una sola fuente
      // con la pantalla). Curva y poder de ruptura no están en el cuadro de
      // cargas: no se imprimen valores supuestos.
      const cuadro = cuadroCargasAnexo184(data.auditResult);
      const alumbradoCircuits = cuadro.alumbrado;
      const fuerzaCircuits = cuadro.fuerza;

      if (alumbradoCircuits.length > 0) {
        const rows = alumbradoCircuits.map((f) => [
          f.tablero,
          String(f.numero),
          String(f.centrosPortalampara),
          String(f.centrosEnchufe),
          String(f.centrosOtros),
          String(f.centrosTotal),
          `${f.potenciaW} W`,
          `${f.tensionV} V (${f.fases}F)`,
          f.diferencial ?? "—",
          f.disyuntor,
          `${f.seccionMm2} mm² ${f.conductorTipo}`,
          f.ductoMm === null ? "VERIFICAR" : `PVC ${f.ductoMm}`,
          f.nombre,
        ]);
        autoTable(this.doc, {
          startY: y,
          head: [
            [
              {
                content: "CUADRO DE CARGAS DE ALUMBRADO",
                colSpan: 13,
                styles: {
                  halign: "center",
                  fillColor: [255, 255, 255],
                  textColor: [0, 0, 0],
                  fontSize: 9,
                },
              },
            ],
            [
              {
                content: "TDA",
                rowSpan: 2,
                styles: { halign: "center", valign: "middle" },
              },
              {
                content: "CTO\nN°",
                rowSpan: 2,
                styles: { halign: "center", valign: "middle" },
              },
              {
                content: "PORT.",
                rowSpan: 2,
                styles: { halign: "center", valign: "middle" },
              },
              {
                content: "ENCH",
                rowSpan: 2,
                styles: { halign: "center", valign: "middle" },
              },
              {
                content: "OTROS",
                rowSpan: 2,
                styles: { halign: "center", valign: "middle" },
              },
              {
                content: "TOTAL\nCENTROS",
                rowSpan: 2,
                styles: { halign: "center", valign: "middle" },
              },
              {
                content: "POTENCIA\nW",
                rowSpan: 2,
                styles: { halign: "center", valign: "middle" },
              },
              {
                content: "FASE",
                rowSpan: 2,
                styles: { halign: "center", valign: "middle" },
              },
              {
                content: "PROTECCIONES",
                colSpan: 2,
                styles: { halign: "center" },
              },
              {
                content: "CANALIZACION",
                colSpan: 2,
                styles: { halign: "center" },
              },
              {
                content: "UBICACION",
                rowSpan: 2,
                styles: { halign: "center", valign: "middle" },
              },
            ],
            ["DIF.", "DISY.", "COND. mm", "DUCTO Ø"],
          ],
          body: rows,
          theme: "grid",
          styles: {
            font: "courier",
            fontSize: 7,
            halign: "center",
            cellPadding: 2,
            valign: "middle",
            lineWidth: 1,
            lineColor: [0, 0, 0],
            textColor: [0, 0, 0],
          },
          headStyles: {
            font: "courier",
            fillColor: [0, 0, 0],
            textColor: 255,
            fontSize: 6,
            halign: "center",
            fontStyle: "bold",
          },
          columnStyles: {
            12: { halign: "left" }, // Ubicación left aligned
          },
        });
        y =
          (this.doc as unknown as { lastAutoTable: { finalY: number } })
            .lastAutoTable.finalY + 15;
      }

      if (fuerzaCircuits.length > 0) {
        if (y > 220) {
          this.doc.addPage();
          this.drawHeader(data);
          y = 40;
        }

        this.doc.setFont("courier", "bold");
        this.doc.setFontSize(11);
        this.doc.text("CUADRO DE CARGAS DE FUERZA (Figura 18.4.2)", 20, y);
        y += 5;

        const fRows = fuerzaCircuits.map((f) => [
          f.tablero,
          String(f.numero),
          `${f.seccionMm2} mm² ${f.conductorTipo}`,
          f.ductoMm === null ? "VERIFICAR" : `PVC ${f.ductoMm}`,
          f.diferencial ?? "—",
          f.disyuntor,
          "-", // Term
          "1", // Motor N
          f.motorIn !== undefined ? String(f.motorIn) : "-",
          `${f.tensionV} V (${f.fases}F)`,
          f.motorHp !== undefined ? String(f.motorHp) : "-",
          (f.potenciaW / 1000).toFixed(2),
          f.partida === "Directa" ? "X" : "",
          f.partida === "Indirecta" ? "X" : "",
          (f.potenciaW / 1000).toFixed(2),
          f.nombre,
        ]);

        autoTable(this.doc, {
          startY: y,
          head: [
            [
              {
                content: "CUADRO DE CARGAS DE FUERZA",
                colSpan: 16,
                styles: {
                  halign: "center",
                  fillColor: [255, 255, 255],
                  textColor: [0, 0, 0],
                  fontSize: 9,
                },
              },
            ],
            [
              {
                content: "TDF",
                rowSpan: 2,
                styles: { halign: "center", valign: "middle" },
              },
              {
                content: "CTO\nN°",
                rowSpan: 2,
                styles: { halign: "center", valign: "middle" },
              },
              {
                content: "CANALIZACION",
                colSpan: 2,
                styles: { halign: "center" },
              },
              {
                content: "TAB. DE COMANDOS PROTEC",
                colSpan: 3,
                styles: { halign: "center" },
              },
              {
                content: "MOTOR\nN°",
                rowSpan: 2,
                styles: { halign: "center", valign: "middle" },
              },
              {
                content: "In\nA",
                rowSpan: 2,
                styles: { halign: "center", valign: "middle" },
              },
              {
                content: "FASE",
                rowSpan: 2,
                styles: { halign: "center", valign: "middle" },
              },
              { content: "POTENCIA", colSpan: 2, styles: { halign: "center" } },
              { content: "PARTIDA", colSpan: 2, styles: { halign: "center" } },
              {
                content: "TOTAL",
                rowSpan: 2,
                styles: { halign: "center", valign: "middle" },
              },
              {
                content: "UBICACION",
                rowSpan: 2,
                styles: { halign: "center", valign: "middle" },
              },
            ],
            [
              "COND. mm",
              "DUCTO Ø",
              "DIF.",
              "DISY.",
              "TERM.",
              "H.P.",
              "KW.",
              "DIRECTA",
              "INDIRECTA",
            ],
          ],
          body: fRows,
          theme: "grid",
          styles: {
            font: "courier",
            fontSize: 6,
            halign: "center",
            cellPadding: 2,
            valign: "middle",
            lineWidth: 1,
            lineColor: [0, 0, 0],
            textColor: [0, 0, 0],
          },
          headStyles: {
            font: "courier",
            fillColor: [0, 0, 0],
            textColor: 255,
            fontSize: 5,
            halign: "center",
            fontStyle: "bold",
          },
          columnStyles: {
            15: { halign: "left" }, // Ubicación left aligned
          },
        });
        y =
          (this.doc as unknown as { lastAutoTable: { finalY: number } })
            .lastAutoTable.finalY + 15;
      }
    } else {
      this.doc.setFont("courier", "bold");
      this.doc.setFontSize(10);
      this.doc.text("NO SE HA DEFINIDO EL CUADRO DE CARGAS.", 20, y);
      y += 15;
    }

    // 4.1.2 Cuadro Resumen de Cargas
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(11);
    this.doc.text("CUADRO RESUMEN DE CARGAS (Figura 18.4.4)", 20, y);
    y += 5;

    if (data.auditResult) {
      const circuits = data.auditResult.computedTablero.circuits;
      const alumbradoCtos = circuits.filter(
        (c) => c.type === "ALUMBRADO" || c.type === "ENCHUFES",
      ).length;
      const alumbradoW = circuits
        .filter((c) => c.type === "ALUMBRADO" || c.type === "ENCHUFES")
        .reduce((acc, c) => acc + c.powerWatts, 0);

      const fuerzaCtos = circuits.filter(
        (c) => c.type === "FUERZA" || c.type === "INDUSTRIAL",
      ).length;
      const fuerzaW = circuits
        .filter((c) => c.type === "FUERZA" || c.type === "INDUSTRIAL")
        .reduce((acc, c) => acc + c.powerWatts, 0);

      const climaCtos = circuits.filter(
        (c) => c.type === "CLIMATIZACION" || c.type === "IRVE",
      ).length;
      const climaW = circuits
        .filter((c) => c.type === "CLIMATIZACION" || c.type === "IRVE")
        .reduce((acc, c) => acc + c.powerWatts, 0);

      autoTable(this.doc, {
        startY: y,
        head: [
          [
            {
              content: "CUADRO RESUMEN DE CARGAS",
              colSpan: 9,
              styles: {
                halign: "center",
                fillColor: [255, 255, 255],
                textColor: [0, 0, 0],
              },
            },
          ],
          [
            { content: "T.D.A.", colSpan: 3, styles: { halign: "center" } },
            { content: "T.D.F.", colSpan: 3, styles: { halign: "center" } },
            { content: "T.D.C.", colSpan: 3, styles: { halign: "center" } },
          ],
          [
            "DESIGNACION",
            "CANTIDAD CTOS.",
            "POTENCIA kW",
            "DESIGNACION",
            "CANTIDAD MOTORES U OTROS",
            "POTENCIA kW",
            "DESIGNACION",
            "CANTIDAD CTOS.",
            "POTENCIA kW",
          ],
        ],
        body: [
          [
            data.auditResult.computedTablero.name || "TDA",
            String(alumbradoCtos),
            (alumbradoW / 1000).toFixed(2),
            fuerzaCtos > 0 ? "TDF" : "-",
            String(fuerzaCtos),
            (fuerzaW / 1000).toFixed(2),
            climaCtos > 0 ? "TDC" : "-",
            String(climaCtos),
            (climaW / 1000).toFixed(2),
          ],
          [
            "TOTALES",
            "",
            "",
            "",
            "",
            "",
            "POTENCIA TOTAL",
            "",
            ((alumbradoW + fuerzaW + climaW) / 1000).toFixed(2),
          ],
        ],
        theme: "grid",
        styles: {
          fontSize: 7,
          halign: "center",
          cellPadding: 1,
          valign: "middle",
        },
        headStyles: {
          fillColor: [30, 41, 59],
          textColor: 255,
          fontSize: 6,
          halign: "center",
        },
      });

      y =
        (this.doc as unknown as { lastAutoTable: { finalY: number } })
          .lastAutoTable.finalY + 15;
    }

    // 4.1.3 Cuadro Resumen de Alimentadores
    if (
      data.auditResult &&
      data.auditResult.computedTablero.circuits.length > 0
    ) {
      if (y > 220) {
        this.doc.addPage();
        this.drawHeader(data);
        y = 40;
      }

      this.doc.setFont("courier", "bold");
      this.doc.setFontSize(11);
      this.doc.text(
        "CUADRO DE RESUMEN DE ALIMENTADORES (Figura 18.4.5)",
        20,
        y,
      );
      y += 5;

      const empalmeAmp = data.auditResult.computedTablero.empalmeAmp;
      const totalW = data.auditResult.potenciaDemandadaWatts;
      const tension = data.auditResult.computedTablero.phases === 3 ? 380 : 220;
      const current =
        totalW / (tension === 380 ? 1.732 * tension * 0.93 : tension * 0.93);

      let secPhase = 4;
      if (current > 20) secPhase = 6;
      if (current > 30) secPhase = 10;
      if (current > 45) secPhase = 16;
      if (current > 65) secPhase = 25;
      if (current > 85) secPhase = 35;

      let secTierra = secPhase;
      if (secPhase > 16 && secPhase <= 35) secTierra = 16;
      if (secPhase > 35) secTierra = secPhase / 2;

      // Largo: el declarado por el proyectista. Sin él no se inventa uno.
      const feederLength = data.alimentadorLargoM;
      const alimDeclarado = data.alimentadorData;
      const seccionFinal = alimDeclarado?.seccionMm2 ?? secPhase;
      const tierraFinal = alimDeclarado?.seccionPEMm2 ?? secTierra;
      const K = tension === 380 ? 1.732 : 2;
      const feederDropV =
        feederLength === undefined
          ? null
          : alimDeclarado
            ? (alimDeclarado.voltageDropPct / 100) * tension
            : (K * 0.021 * feederLength * current) / secPhase;

      autoTable(this.doc, {
        startY: y,
        head: [
          [
            {
              content: "CUADRO DE RESUMEN DE ALIMENTADORES",
              colSpan: 11,
              styles: {
                halign: "center",
                fillColor: [255, 255, 255],
                textColor: [0, 0, 0],
              },
            },
          ],
          [
            {
              content: "ALIMENTADOR O SUB ALIMENTADOR",
              colSpan: 3,
              styles: { halign: "center" },
            },
            {
              content: "CONDUCTORES",
              colSpan: 3,
              styles: { halign: "center" },
            },
            {
              content: "TIPO AISLACION",
              rowSpan: 2,
              styles: { halign: "center", valign: "middle" },
            },
            {
              content: "LONG.\n(mts)",
              rowSpan: 2,
              styles: { halign: "center", valign: "middle" },
            },
            {
              content: "POTENCIA\n(kW)",
              rowSpan: 2,
              styles: { halign: "center", valign: "middle" },
            },
            {
              content: "PROT.\nASIGNADA\n(A)",
              rowSpan: 2,
              styles: { halign: "center", valign: "middle" },
            },
            {
              content: "Vp (V)",
              rowSpan: 2,
              styles: { halign: "center", valign: "middle" },
            },
          ],
          ["NOMBRE", "DESDE", "HASTA", "FASE mm²", "NEUTRO mm²", "T.P. mm²"],
        ],
        body: [
          [
            "Alimentador General",
            "Empalme",
            data.auditResult.computedTablero.name || "TDA",
            String(seccionFinal),
            String(seccionFinal),
            String(tierraFinal),
            "EVA (Libre Halógenos)",
            feederLength === undefined ? "POR DECLARAR" : String(feederLength),
            (totalW / 1000).toFixed(2),
            String(empalmeAmp),
            feederDropV === null ? "POR DECLARAR" : feederDropV.toFixed(2),
          ],
        ],
        theme: "grid",
        styles: {
          font: "courier",
          fontSize: 7,
          halign: "center",
          cellPadding: 2,
          valign: "middle",
          lineWidth: 1,
          lineColor: [0, 0, 0],
          textColor: [0, 0, 0],
        },
        headStyles: {
          font: "courier",
          fillColor: [0, 0, 0],
          textColor: 255,
          fontSize: 6,
          halign: "center",
          fontStyle: "bold",
        },
      });

      y =
        (this.doc as unknown as { lastAutoTable: { finalY: number } })
          .lastAutoTable.finalY + 15;
    }

    if (y > 200) {
      this.doc.addPage();
      this.drawHeader(data);
      y = 40;
    }

    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(11);
    this.doc.text("6.2.5 CUBICACIÓN DE MATERIALES (RIC N°18 6.2.5)", 20, y);
    y += 5;

    const cubicacion =
      data.auditResult && data.auditResult.computedTablero.circuits.length > 0
        ? cubicarTablero(data.auditResult)
        : null;
    if (cubicacion) {
      const filas: string[][] = [
        ...(cubicacion.general
          ? [[cubicacion.general.descripcion, "un", "1", "Cuadro de cargas"]]
          : []),
        ...cubicacion.diferenciales.map((d) => [
          d.descripcion,
          "un",
          String(d.cantidad),
          "Cuadro de cargas",
        ]),
        ...cubicacion.disyuntores.map((d) => [
          d.descripcion,
          "un",
          String(d.cantidad),
          "Cuadro de cargas",
        ]),
        ...cubicacion.conductores.map((c) => [
          `Conductor ${c.seccionMm2} mm² ${c.funcion === "fase-neutro" ? "fase y neutro" : "protección (PE)"}`,
          "m",
          c.metros.toFixed(1),
          c.funcion === "proteccion" ? "RIC N°06 Anexo 6.7" : "Cuadro de cargas",
        ]),
        ...cubicacion.ductos.map((d) => [
          d.diametroMm === null
            ? "Ducto sin diámetro tabulado"
            : `Tubería PVC Ø ${d.diametroMm} mm`,
          "m",
          d.metros.toFixed(1),
          d.estado === "verificar" ? `VERIFICAR · ${d.nota ?? d.fuente}` : d.fuente,
        ]),
      ];
      autoTable(this.doc, {
        startY: y,
        head: [["MATERIAL", "UNIDAD", "CANTIDAD", "FUENTE / ESTADO"]],
        body: filas,
        theme: "grid",
        headStyles: {
          font: "courier",
          fillColor: [0, 0, 0],
          textColor: 255,
          fontStyle: "bold",
        },
        styles: {
          font: "courier",
          fontSize: 8,
          lineWidth: 1,
          lineColor: [0, 0, 0],
          textColor: [0, 0, 0],
        },
      });
      y =
        (this.doc as unknown as { lastAutoTable: { finalY: number } })
          .lastAutoTable.finalY + 6;
      this.doc.setFont("courier", "normal");
      this.doc.setFontSize(8);
      const nota = this.doc.splitTextToSize(
        `${FUENTE_CUBICACION}: cantidades sumadas desde los circuitos del cuadro de cargas, con los largos declarados y sin mermas. ${cubicacion.pendientes.join(" ")}`,
        170,
      );
      this.doc.text(nota, 20, y);
      y += nota.length * 4 + 8;
    } else if (data.bomData && data.bomData.length > 0) {
      const tableData: string[][] = data.bomData.map((item, index) => [
        String(index + 1),
        String(item.description),
        String(item.unit),
        String(item.quantity),
      ]);

      autoTable(this.doc, {
        startY: y,
        head: [["ÍTEM", "DESCRIPCIÓN DEL MATERIAL", "UNIDAD", "CANTIDAD"]],
        body: tableData,
        theme: "grid",
        headStyles: {
          font: "courier",
          fillColor: [0, 0, 0],
          textColor: 255,
          fontStyle: "bold",
        },
        styles: {
          font: "courier",
          fontSize: 8,
          lineWidth: 1,
          lineColor: [0, 0, 0],
          textColor: [0, 0, 0],
        },
      });
      y =
        (this.doc as unknown as { lastAutoTable: { finalY: number } })
          .lastAutoTable.finalY + 15;
    } else {
      this.doc.setFont("courier", "bold");
      this.doc.setFontSize(10);
      this.doc.text("NO SE REGISTRARON MATERIALES EN EL PROYECTO.", 20, y);
      y += 15;
    }

    if (data.unilinealDataUri) {
      if (y > 150) {
        this.doc.addPage();
        this.drawHeader(data);
        y = 40;
      }
      this.doc.setFont("courier", "bold");
      this.doc.setFontSize(11);
      this.doc.text("DIAGRAMA UNILINEAL (RIC N°18 6.3.15)", 20, y);
      y += 10;
      this.doc.addImage(
        data.unilinealDataUri,
        "JPEG",
        20,
        y,
        170,
        90,
        undefined,
        "FAST",
      );
      y += 100;
    }

    if (y > 220) {
      this.doc.addPage();
      this.drawHeader(data);
      y = 40;
    }

    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(11);
    this.doc.text("FIRMA DEL INSTALADOR", 20, y);
    y += 10;

    const firma = `El instalador autorizado que suscribe declara que el diseño, los cálculos matemáticos y las especificaciones técnicas presentadas en esta memoria explicativa se ajustan estrictamente a las exigencias normativas vigentes en el territorio nacional.

______________________________________________
${data.profesional?.nombre?.toUpperCase() || "Sin registro"}
Instalador Eléctrico Autorizado SEC
Licencia Clase y N°: ${data.profesional?.reg || "Sin registro"}
RUT: ${data.profesional?.rut || "Sin registro"}`;

    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(10);
    this.doc.text(this.doc.splitTextToSize(firma.toUpperCase(), 170), 20, y);

    // Only generate if no custom image was provided
    if (!data.unilinealDataUri) {
      this.renderDiagramaUnilineal(data);
    }
  }

  private renderDiagramaUnilineal(data: ElectricalMemoPayload) {
    if (
      !data.auditResult ||
      data.auditResult.computedTablero.circuits.length === 0
    )
      return;

    this.doc.addPage();
    this.drawHeader(data);
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(12);
    this.doc.text(
      "ANEXO 18.5: DIAGRAMA UNILINEAL (GENERADO AUTOMÁTICAMENTE)",
      105,
      40,
      { align: "center" },
    );

    // Cajas y líneas principales
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(8);
    this.doc.rect(70, 50, 60, 50); // Empalme
    this.doc.text("EMPALME", 100, 55, { align: "center" });

    // Medidor
    this.doc.rect(95, 60, 10, 10);
    this.doc.text("M", 100, 67, { align: "center" });
    this.doc.line(100, 70, 100, 80); // Linea a disyuntor empalme

    // Disyuntor General Empalme (simbolo)
    this.doc.circle(100, 82, 2);
    this.doc.line(100, 84, 100, 100);

    // Texto Empalme (derecha)
    this.doc.text(
      `Tensión: ${data.auditResult.computedTablero.phases === 3 ? "380V Trifásico" : "220V Monofásico"}`,
      132,
      65,
    );
    this.doc.text(
      `Capacidad: ${data.auditResult.computedTablero.empalmeAmp}A`,
      132,
      70,
    );

    // Alimentador al TDA
    this.doc.line(100, 100, 100, 120);
    this.doc.text(`Alimentador principal`, 105, 110);

    // TDA Box
    this.doc.rect(20, 120, 170, 100);
    this.doc.setFont("helvetica", "bold");
    this.doc.text(data.auditResult.computedTablero.name || "T.D.A.", 25, 128);
    this.doc.setFont("helvetica", "normal");

    // Barra de distribución
    this.doc.setLineWidth(1.5);
    this.doc.line(30, 140, 180, 140);
    this.doc.setLineWidth(0.2); // reset

    // Circuitos
    const circuits = data.auditResult.computedTablero.circuits;
    const spacing = 140 / Math.max(circuits.length, 1);

    circuits.forEach((c, i) => {
      const x = 35 + i * spacing;
      // Bajada desde barra
      this.doc.line(x, 140, x, 150);
      // Disyuntor
      this.doc.circle(x, 152, 2);
      this.doc.text(`${c.disyuntorAmp}A`, x + 3, 154);

      // Diferencial
      const diff = data.auditResult?.computedTablero.diferenciales.find((d) =>
        d.circuitIds.includes(c.id),
      );
      if (diff) {
        this.doc.line(x, 154, x, 164);
        this.doc.rect(x - 3, 164, 6, 8); // caja dif
        this.doc.text(`${diff.sensibilidadMa}mA`, x + 4, 169);
        this.doc.line(x, 172, x, 185);
      } else {
        this.doc.line(x, 154, x, 185);
      }

      // Carga final
      this.doc.circle(x, 187, 2);
      this.doc.setFontSize(7);
      this.doc.text(c.name || String(c.id), x, 192, { align: "center" });

      this.doc.setFontSize(6);
      this.doc.text(c.type.substring(0, 6), x, 195, { align: "center" });
      this.doc.setFontSize(8);
    });

    // Puesta a tierra
    // TP goes down from TDA
    this.doc.line(30, 140, 25, 140);
    this.doc.line(25, 140, 25, 230);
    this.doc.line(15, 230, 35, 230);
    this.doc.line(18, 233, 32, 233);
    this.doc.line(22, 236, 28, 236);
    this.doc.text("Puesta a Tierra", 10, 242);

    this.dibujarCajetin(data, 250);
    this.renderSimbologiaYCriterios(data);
  }

  /**
   * Verificacion contra los pliegos RIC (Parte D).
   *
   * Las filas «No cumple» van VISIBLES: si el proyecto no cumple, el PDF lo
   * dice. Y si no hay verificacion registrada, el PDF no afirma cumplimiento:
   * lo declara. Una memoria explicativa es un documento que se firma ante la
   * SEC; no puede callarse lo que no se verifico.
   */
  private renderVerificacionRIC(data: ElectricalMemoPayload) {
    this.doc.addPage();
    this.drawHeader(data);
    const hallazgos = data.hallazgosRIC ?? [];

    let y = 40;
    y = this.writeSection(
      "VERIFICACION CONTRA LOS PLIEGOS RIC (DISENO)",
      `Se presentan ${hallazgos.length} exigencia(s) verificada(s) contra los pliegos RIC, cada una con su pliego y numeral. Las exigencias que NO CUMPLEN se muestran: quedan observaciones abiertas que deben resolverse antes de la declaracion. Las marcadas VERIFICAR no tienen datos declarados y no cuentan como cumplidas. Esta verificacion de diseno no reemplaza el informe de verificacion inicial de RIC N°18 6.2.6, que contiene los resultados de los ensayos de RIC N°19 y se adjunta por separado.`,
      y,
    );

    const filas = hallazgos.map((h) => [
      h.pliego,
      h.numeral,
      h.exigencia,
      h.detalle,
      h.estado === "cumple"
        ? "CUMPLE"
        : h.estado === "incumple"
          ? "NO CUMPLE"
          : h.estado === "verificar"
            ? "VERIFICAR"
            : "NO APLICA",
    ]);

    y = renderTablaHallazgos(this.doc, {
      titulo: "Detalle de exigencias",
      headers: ["Pliego", "Numeral", "Exigencia", "Detalle", "Estado"],
      anchos: [22, 22, 46, 56, 24],
      filas,
      y,
      margen: { left: 20, right: 20 },
      fontSize: 7.5,
    });

    if (hallazgos.length === 0) {
      this.doc.setFont("courier", "normal");
      this.doc.setFontSize(9);
      this.doc.setTextColor(90, 90, 90);
      this.doc.text(
        this.doc.splitTextToSize(
          "NO SE REGISTRO UNA VERIFICACION CONTRA LOS PLIEGOS RIC EN ESTE PROYECTO. Este documento NO afirma cumplimiento normativo: la verificacion contra los pliegos es un paso previo y obligatorio, y su resultado forma parte de esta memoria.",
          170,
        ),
        20,
        y + 4,
      );
      this.doc.setTextColor(0, 0, 0);
    }
  }

  private renderAnexos(data: ElectricalMemoPayload) {
    const { conductorData, caidaData, ilumData, bpcData, ipData } = data;
    if (!conductorData && !caidaData && !ilumData && !bpcData && !ipData)
      return;

    this.doc.addPage();
    this.drawHeader(data);

    let y = 40;
    y = this.writeSection(
      "ANEXOS: CÁLCULOS COMPLEMENTARIOS",
      "Cálculos auxiliares adjuntos de las memorias de cálculo individual de la plataforma.",
      y,
    );

    if (conductorData) {
      if (y > 210) {
        this.doc.addPage();
        this.drawHeader(data);
        y = 40;
      }
      y = this.sec8Header("A.1 CONDUCTOR INDIVIDUAL — RIC N°4", y);
      const rows: [string, string][] = [
        ["Descripción", conductorData.nombre],
        ["Sección seleccionada", `${conductorData.seccionMm2} mm²`],
        ["Iz corregida", `${conductorData.izCorregidaA.toFixed(0)} A`],
        ["Disjuntor", `${conductorData.disyuntorAmp} A`],
        ["Estado", conductorData.cumple ? "CUMPLE" : "NO CUMPLE"],
      ];
      y = this.kvTable(rows, y);
    }

    if (caidaData) {
      if (y > 210) {
        this.doc.addPage();
        this.drawHeader(data);
        y = 40;
      }
      y = this.sec8Header("A.2 CAÍDA DE TENSIÓN — RIC N°3", y);
      const rows: [string, string][] = [
        ["Sección", `${caidaData.seccionMm2} mm²`],
        ["ΔV absoluta", `${caidaData.vDrop.toFixed(4)} V`],
        ["ΔV%", `${caidaData.pct.toFixed(2)}%`],
        ["Diagnóstico", caidaData.cumpleTotal ? "Válido" : "INFRACCIÓN"],
      ];
      y = this.kvTable(rows, y);
    }

    // ── 8.4 Iluminación ─────────────────────────────────────────────────────
    if (ilumData) {
      if (y > 210) {
        this.doc.addPage();
        this.drawHeader(data);
        y = 40;
      }
      y = this.sec8Header("A.3 ILUMINACIÓN — DS 594 MINSAL", y);
      const rows: [string, string][] = [
        ["Recinto", ilumData.tipoRecinto],
        ["Superficie", `${ilumData.area.toFixed(1)} m²`],
        ["Iluminancia mínima", `${ilumData.luxMin} lux  (${ilumData.norma})`],
        ["Artefactos calculados", `${ilumData.n} unidades`],
        ["Iluminancia real", `${ilumData.luxReal.toFixed(0)} lux`],
        [
          "Estado",
          ilumData.cumple
            ? `CUMPLE — ${ilumData.luxReal.toFixed(0)} lux ≥ ${ilumData.luxMin} lux mínimo`
            : `NO CUMPLE — ${ilumData.luxReal.toFixed(0)} lux < ${ilumData.luxMin} lux requeridos`,
        ],
      ];
      y = this.kvTable(rows, y);
      y += 4;
    }

    // ── 8.5 Bandeja portaconductores ─────────────────────────────────────────
    if (bpcData) {
      if (y > 180) {
        this.doc.addPage();
        this.drawHeader(data);
        y = 40;
      }
      y = this.sec8Header("A.4 BANDEJA PORTACONDUCTORES (BPC) — RIC N°4", y);
      this.doc.setFont("helvetica", "normal");
      this.doc.setFontSize(10);
      this.doc.text(
        [
          `Dimensiones: ${bpcData.anchoBandejaMm} × ${bpcData.altoBandejaMm} mm   (Área transversal: ${bpcData.areaTransversalMm2.toFixed(0)} mm²)`,
          `Área ocupada por conductores: ${bpcData.areaTotalMm2.toFixed(0)} mm²`,
          `Ocupación: ${bpcData.ocupacionPct.toFixed(1)}%  (Límite: ≤40%)   →  ${bpcData.cumple ? "CUMPLE" : "NO CUMPLE"}`,
        ],
        20,
        y,
      );
      y += 20;
    }

    // ── 8.6 Grado de protección IP ───────────────────────────────────────────
    if (ipData) {
      if (y > 210) {
        this.doc.addPage();
        this.drawHeader(data);
        y = 40;
      }
      y = this.sec8Header("A.5 GRADO DE PROTECCIÓN IP — IEC 60529", y);
      const rows: [string, string][] = [
        ["Código IP", ipData.codigo],
        ["Descripción", ipData.descripcion],
      ];
      y = this.kvTable(rows, y);
    }
  }

  private sec8Header(title: string, y: number): number {
    this.doc.setFontSize(11);
    this.doc.setFont("helvetica", "bold");
    this.doc.setTextColor(30, 41, 59);
    this.doc.text(title, 20, y);
    this.doc.setTextColor(0, 0, 0);
    return y + 7;
  }

  private kvTable(rows: [string, string][], startY: number): number {
    autoTable(this.doc, {
      startY,
      body: rows,
      theme: "plain",
      styles: { fontSize: 9, cellPadding: 2 },
      columnStyles: {
        0: { fontStyle: "bold", cellWidth: 60, textColor: [50, 50, 80] },
        1: { cellWidth: 120 },
      },
      margin: { left: 22, right: 20 },
    });
    return (this.doc as unknown as { lastAutoTable: { finalY: number } })
      .lastAutoTable.finalY;
  }
}
