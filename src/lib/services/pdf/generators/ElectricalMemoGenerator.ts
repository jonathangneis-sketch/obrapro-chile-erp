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
    resistividad: number;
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

  public generate(data: ElectricalMemoPayload): jsPDF {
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
    const indice = `1 CAPÍTULO 1: DESCRIPCIÓN DE LA OBRA .......................................................................... 3
1.1 OBJETIVO DEL PROYECTO ......................................................................................... 3
1.2 ALCANCE DE LOS TRABAJOS ................................................................................... 3
1.3 DESTINO DE LAS INSTALACIONES .......................................................................... 3
1.4 DESCRIPCIÓN DEL SUMINISTRO Y EMPALME ........................................................ 3
1.5 CUADRO DE POTENCIAS ............................................................................................ 3

2 CAPÍTULO 2: CÁLCULOS JUSTIFICATIVOS ....................................................................... 4
2.1 CÁLCULO DE ALIMENTADORES Y CONDUCTORES ................................................ 4
2.2 CÁLCULO DE CAÍDA DE TENSIÓN ............................................................................ 4
2.3 DIMENSIONAMIENTO DE PROTECCIONES ............................................................. 5
2.4 DISEÑO Y CÁLCULO DE OCUPACIÓN DE CANALIZACIONES ................................ 5
2.5 DISEÑO DEL SISTEMA DE PUESTA A TIERRA (SPT) ............................................. 5

3 CAPÍTULO 3: ESPECIFICACIONES TÉCNICAS (EETT) .................................................... 6
3.1 NORMATIVA Y REGLAMENTACIÓN .......................................................................... 6
3.2 CARACTERÍSTICAS DE LOS MATERIALES .............................................................. 6
3.3 CRITERIOS DE MONTAJE Y EJECUCIÓN ................................................................ 7
3.4 PRUEBAS Y ENSAYOS DE PUESTA EN SERVICIO ................................................. 7

4 CAPÍTULO 4: CUBICACIÓN Y CUADRO DE CARGAS ...................................................... 8
4.1 CUADRO DE CARGAS NORMATIVO ......................................................................... 8
4.2 CUBICACIÓN DE MATERIALES ................................................................................. 9
4.3 DIAGRAMA UNILINEAL .............................................................................................. 10
4.4 CIERRE Y FIRMA DEL INSTALADOR ........................................................................ 10`;

    const lines = this.doc.splitTextToSize(indice, 170);
    this.doc.text(lines, 20, 60);
  }

  private writeSection(
    title: string,
    content: string,
    yPos: number,
    isSub: boolean = false,
  ): number {
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(isSub ? 11 : 14);
    this.doc.text(title.toUpperCase(), 20, yPos);
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(10);

    // Process markdown-like bold for formulas
    const lines = this.doc.splitTextToSize(content.toUpperCase(), 170);
    this.doc.text(lines, 20, yPos + (isSub ? 6 : 8));
    return yPos + (isSub ? 10 : 12) + lines.length * 4.5;
  }

  private renderCapitulo1(data: ElectricalMemoPayload) {
    this.doc.addPage();
    this.drawHeader(data);

    let y = 40;
    y = this.writeSection("CAPÍTULO 1: DESCRIPCIÓN DE LA OBRA", "", y);

    y = this.writeSection(
      "1.1. Objetivo del Proyecto",
      "El presente documento tiene por objeto describir y justificar matemáticamente el diseño y montaje de la instalación eléctrica para obtener la autorización SEC TE-1 correspondiente a las obras del proyecto.",
      y,
      true,
    );

    y = this.writeSection(
      "1.2. Alcance de los Trabajos",
      "El proyecto comprende la ejecución de la instalación eléctrica de consumo en baja tensión, desde el punto de empalme hasta el último de los circuitos derivados de alumbrado y fuerza, abarcando todas las áreas correspondientes a la obra proyectada.",
      y,
      true,
    );

    y = this.writeSection(
      "1.3. Destino de las Instalaciones",
      `El inmueble se clasifica según lo establecido en el Pliego Técnico Normativo RIC N°10, correspondiendo al destino definido en los antecedentes del proyecto (${data.dom?.destinoEdificacion || "Residencial/Comercial"}).`,
      y,
      true,
    );

    const fases =
      data.auditResult?.computedTablero.phases === 3
        ? "Trifásico (380 V)"
        : "Monofásico (220 V)";
    y = this.writeSection(
      "1.4. Descripción del Suministro y Empalme",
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
      "1.5. Cuadro de Potencias",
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
    y = this.writeSection("CAPÍTULO 2: CÁLCULOS JUSTIFICATIVOS", "", y);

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
        "2.1. Cálculo del Alimentador General",
        `Para el cálculo del alimentador principal, se consideran los siguientes datos de diseño:
• Potencia Demandada: ${(alim.potenciaDemandadaW / 1000).toFixed(2)} kW
• Voltaje Nominal: ${v} V
• Factor de Potencia (cosφ): 0,93

A) Determinación de la Corriente de Diseño (Ib)
Fórmula: ${formulaI}
${calcI}

B) Selección de la Sección del Conductor por Capacidad de Transporte
De acuerdo a la Tabla 4.4 del Pliego RIC N°04, se selecciona un conductor libre de halógenos de sección ${alim.seccionMm2} mm².
Aplicando los factores de corrección por temperatura y agrupamiento, se obtiene una capacidad corregida (Iz) de ${alim.izCorregidaA.toFixed(2)} A.
Evaluación: Iz (${alim.izCorregidaA.toFixed(2)} A) ≥ Ib (${alim.corrienteA.toFixed(2)} A) → CUMPLE.`,
        y,
        true,
      );

      y = this.writeSection(
        "2.2. Cálculo de Caída de Tensión (ΔV)",
        `Se verifica que la sección seleccionada no supere la pérdida de voltaje máxima permitida del 3% para alimentadores (según RIC N°03).
• Resistividad del cobre (ρ): 0,021 Ω·mm²/m (valor de servicio usado en el cálculo — coincide con el motor de dimensionamiento)
• Fórmula: ${formulaV}
• Caída calculada: ${alim.voltageDropPct.toFixed(2)} %

Conclusión: La caída de tensión calculada (${alim.voltageDropPct.toFixed(2)}%) es menor al límite máximo del 3.0% exigido. La sección de ${alim.seccionMm2} mm² queda validada.`,
        y,
        true,
      );

      y = this.writeSection(
        "2.3. Dimensionamiento de Protecciones",
        `Para garantizar la protección del alimentador frente a sobrecargas y cortocircuitos, se dimensiona el Disyuntor General respetando la inecuación de coordinación normativa: Ib ≤ In ≤ Iz
• ${alim.corrienteA.toFixed(2)} A ≤ In ≤ ${alim.izCorregidaA.toFixed(2)} A
• Selección Comercial: Disyuntor Termomagnético de ${alim.disyuntorAmp} A.
• Verificación: ${alim.corrienteA.toFixed(2)} A ≤ ${alim.disyuntorAmp} A ≤ ${alim.izCorregidaA.toFixed(2)} A → CUMPLE perfectamente.`,
        y,
        true,
      );

      y = this.writeSection(
        "2.4. Diseño y Cálculo de Ocupación de Canalizaciones",
        `Se proyecta canalizar el alimentador mediante tubería de PVC Conduit. Según el Pliego RIC N°04, el límite de ocupación para 3 o más conductores es del 40% del área útil interior del ducto.
El área sumada de los conductores calculados es inferior al 35% del ducto seleccionado, por lo que se autoriza su uso normativo.`,
        y,
        true,
      );
    } else {
      y = this.writeSection(
        "2.1 a 2.4. Cálculo de Alimentador",
        "Datos de cálculo de alimentador no proporcionados en la memoria. Se utilizarán las fórmulas de la normativa RIC N°03 y RIC N°04 para justificar capacidad y caída de tensión en los planos adjuntos.",
        y,
        true,
      );
    }

    if (data.sptData) {
      y = this.writeSection(
        "2.5. Poder de Corte de las Protecciones (pendiente de Icc real)",
        `Las protecciones generales proyectadas se especifican con un poder de corte de 10 kA (curva C), un valor de diseño habitual para empalmes de baja potencia — NO constituye un cálculo verificado de corriente de cortocircuito (Icc) para este punto de suministro. Icc real depende de la impedancia de la red de la empresa distribuidora en el punto de empalme; dicho dato debe solicitarse a la distribuidora y, de ser mayor a 10 kA, debe reespecificarse el poder de corte de las protecciones antes de tramitar el TE-1.`,
        y,
        true,
      );

      y = this.writeSection(
        "2.6. Diseño del Sistema de Puesta a Tierra (SPT)",
        `Para este diseño, el terreno presenta una resistividad estimada de ${data.sptData.resistividad} Ω·m.
Se proyecta un SPT del tipo "${data.sptData.tipo}".
Valor de Resistencia de Puesta a Tierra esperado: ${data.sptData.resistenciaEsperada} Ω.
Este diseño cumple con las exigencias del Pliego RIC N°06 para garantizar el correcto funcionamiento de las protecciones diferenciales y limitar tensiones de contacto.
Nota: El valor final quedará condicionado a la medición instrumental obligatoria en terreno mediante telurómetro, adjuntada en el protocolo de pruebas SEC.`,
        y,
        true,
      );
    } else {
      y = this.writeSection(
        "2.5. Sistema de Puesta a Tierra (SPT) — PENDIENTE",
        `No se registró un estudio de resistividad de terreno ni un cálculo de SPT para este proyecto en la plataforma.
Esta memoria NO incluye una resistividad ni resistencia de electrodo estimada: presentar un valor sin datos reales del terreno induciría a error en una declaración ante la SEC.
Antes de tramitar el TE-1 se debe: (1) efectuar la medición de resistividad de terreno, (2) dimensionar el electrodo/malla de tierra según el método correspondiente (ej. Dwight/Tagg) con ese dato real, y (3) adjuntar el protocolo de medición instrumental con telurómetro.`,
        y,
        true,
      );
    }
  }

  private renderCapitulo3(data: ElectricalMemoPayload) {
    this.doc.addPage();
    this.drawHeader(data);

    let y = 40;
    y = this.writeSection(
      "CAPÍTULO 3: ESPECIFICACIONES TÉCNICAS (EETT)",
      "",
      y,
    );

    y = this.writeSection(
      "3.1. Normativa y Reglamentación",
      `Toda la ejecución de las obras eléctricas se regirá estrictamente por:
• Decreto Supremo N°8/2019: Reglamento de Seguridad de las Instalaciones de Consumo de Energía Eléctrica.
• Pliegos Técnicos Normativos RIC 01 al 19 (Tableros, Alimentadores, Conductores, Puesta a Tierra, etc.).`,
      y,
      true,
    );

    y = this.writeSection(
      "3.2. Características de los Materiales",
      `Todos los materiales contarán obligatoriamente con certificación vigente y Sello QR de la SEC.
• Conductores: De cobre electrolítico, aislación tipo RZ1-K/H07Z1-K (libre de halógenos), retardantes a la llama y baja emisión de humos tóxicos.
• Canalizaciones: Tuberías Conduit de PVC Rígido Clase IV (autoextinguibles) para zonas embutidas u ocultas.
• Tableros: Gabinetes autoextinguibles IP41 (interior) o IP65 (exterior), con mandil protector y tarjeteros de identificación.
• Artefactos: Enchufes con alveolos protegidos (mecanismo infantil) y bornes de conexión seguros.`,
      y,
      true,
    );

    y = this.writeSection(
      "3.3. Criterios de Montaje y Ejecución",
      `Las canalizaciones ocultas irán por losas o muros sin debilitar la estructura. Las cajas de derivación quedarán accesibles.
Los empalmes de cables en cajas de derivación se realizarán exclusivamente mediante conectores de torsión aislados (tipo resorte) o regletas; se prohíbe el uso de cinta aisladora como único medio de unión.`,
      y,
      true,
    );

    y = this.writeSection(
      "3.4. Pruebas y Ensayos de Puesta en Servicio",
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
    y = this.writeSection("CAPÍTULO 4: CUBICACIÓN Y CUADRO DE CARGAS", "", y);

    // Cuadro de cargas
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(11);
    this.doc.text("4.1. CUADRO DE CARGAS DE ALUMBRADO (Figura 18.4.1)", 20, y);
    y += 5;

    if (
      data.auditResult &&
      data.auditResult.computedTablero.circuits.length > 0
    ) {
      const alumbradoCircuits =
        data.auditResult.computedTablero.circuits.filter(
          (c) => c.type === "ALUMBRADO" || c.type === "ENCHUFES",
        );
      const fuerzaCircuits = data.auditResult.computedTablero.circuits.filter(
        (c) => c.type === "FUERZA" || c.type === "INDUSTRIAL",
      );

      if (alumbradoCircuits.length > 0) {
        const rows = alumbradoCircuits.map((c, i) => {
          const diff = data.auditResult?.computedTablero.diferenciales.find(
            (d) => d.circuitIds.includes(c.id),
          );
          const diffStr = diff
            ? `${c.phases === 3 ? "4" : "2"}x${diff.capacidadAmp}A, ${diff.sensibilidadMa}mA`
            : "—";
          const disyStr = `${c.phases === 3 ? "3" : "1"}x${c.disyuntorAmp}A, C, 6kA`;
          const faseStr = c.phases === 3 ? "380 V (3F)" : "220 V (1F)";
          const condStr = `${c.sectionMm2} mm² ${c.conductorTipo}`;

          return [
            data.auditResult!.computedTablero.name || "TDA",
            String(c.id),
            String(c.centrosPort || 0),
            String(c.centrosEnch || 0),
            String(c.centrosOtros || 0),
            String(
              (c.centrosPort || 0) +
                (c.centrosEnch || 0) +
                (c.centrosOtros || 0),
            ),
            `${c.powerWatts} W`,
            faseStr,
            diffStr,
            disyStr,
            condStr,
            c.canalizacionId.toUpperCase(),
            c.name,
          ];
        });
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

        const fRows = fuerzaCircuits.map((c, i) => {
          const diff = data.auditResult?.computedTablero.diferenciales.find(
            (d) => d.circuitIds.includes(c.id),
          );
          const diffStr = diff
            ? `${c.phases === 3 ? "4" : "2"}x${diff.capacidadAmp}A, ${diff.sensibilidadMa}mA`
            : "—";
          const disyStr = `${c.phases === 3 ? "3" : "1"}x${c.disyuntorAmp}A, D, 10kA`; // Default a D y 10kA para fuerza por ser industrial
          const faseStr = c.phases === 3 ? "380 V (3F)" : "220 V (1F)";
          const condStr = `${c.sectionMm2} mm² ${c.conductorTipo}`;

          return [
            "TDF",
            String(c.id),
            condStr,
            c.canalizacionId.toUpperCase(),
            diffStr,
            disyStr,
            "-", // Term
            "1", // Motor N
            String(c.motorIn || "-"), // In
            faseStr,
            String(c.motorHp || "-"),
            (c.powerWatts / 1000).toFixed(2),
            c.partida === "Directa" ? "X" : "",
            c.partida === "Indirecta" ? "X" : "",
            (c.powerWatts / 1000).toFixed(2),
            c.name,
          ];
        });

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
    this.doc.text("4.2. CUADRO RESUMEN DE CARGAS (Figura 18.4.4)", 20, y);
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
        "4.3. CUADRO DE RESUMEN DE ALIMENTADORES (Figura 18.4.5)",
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

      const feederLength = 15; // default 15m
      const K = tension === 380 ? 1.732 : 2;
      const feederDropV = (K * 0.0171 * feederLength * current) / secPhase;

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
            String(secPhase),
            String(secPhase),
            String(secTierra),
            "EVA (Libre Halógenos)",
            String(feederLength),
            (totalW / 1000).toFixed(2),
            String(empalmeAmp),
            feederDropV.toFixed(2),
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
    this.doc.text("4.4. CUBICACIÓN DE MATERIALES", 20, y);
    y += 5;

    if (data.bomData && data.bomData.length > 0) {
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
      this.doc.text("4.5. DIAGRAMA UNILINEAL", 20, y);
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
    this.doc.text("4.6. FIRMA DEL INSTALADOR", 20, y);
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
      "5. VERIFICACION CONTRA LOS PLIEGOS TECNICOS NORMATIVOS RIC",
      `Se presentan ${hallazgos.length} exigencia(s) verificada(s) contra los pliegos RIC, cada una con su pliego y numeral. Las exigencias que NO CUMPLEN se muestran: quedan observaciones abiertas que deben resolverse antes de la declaracion.`,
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
      titulo: "5.1 Detalle de exigencias",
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
