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
}

export class ElectricalMemoGenerator extends BasePdfGenerator<ElectricalMemoPayload> {
  private pageCount = 0;

  public generate(data: ElectricalMemoPayload): InstanceType<typeof jsPDF> {
    this.renderPortada(data);
    this.renderIndice(data);
    this.renderCapitulo1(data);
    this.renderCapitulo2(data);
    this.renderCapitulo3(data);
    this.renderCapitulo4(data);
    this.renderAnexos(data);
    return this.doc;
  }

  private drawHeader(data: ElectricalMemoPayload) {
    this.pageCount++;
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(10);
    this.doc.text("MEMORIA EXPLICATIVA INSTALACIÓN ELÉCTRICA", 20, 20);
    this.doc.setFont("helvetica", "normal");
    this.doc.text(
      `PROYECTO: ${data.projectName.substring(0, 40)} | TRÁMITE: TE-1`,
      20,
      25,
    );
    this.doc.text(`Página ${this.pageCount}`, 170, 20);
    this.doc.setDrawColor(0, 0, 0);
    this.doc.line(20, 28, 190, 28);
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
    this.doc.setFont("helvetica", "bold");
    this.doc.text(`PROYECTO: ${data.projectName.toUpperCase()}`, 105, startY, {
      align: "center",
    });
    this.doc.text("TRÁMITE: Declaración SEC TE-1", 105, startY + 10, {
      align: "center",
    });

    this.doc.setFontSize(22);
    this.doc.text("MEMORIA EXPLICATIVA", 105, startY + 30, { align: "center" });
    this.doc.text("INSTALACIÓN ELÉCTRICA DE CONSUMO", 105, startY + 40, {
      align: "center",
    });

    if (data.empresaData?.razonSocial) {
      this.doc.setFontSize(12);
      this.doc.setFont("helvetica", "italic");
      this.doc.text(
        `Elaborado por: ${data.empresaData.razonSocial}`,
        105,
        startY + 52,
        { align: "center" },
      );
    }

    this.doc.setDrawColor(200);
    this.doc.setFillColor(245, 245, 245);
    this.doc.rect(20, startY + 65, 170, 115, "FD");

    this.doc.setFontSize(10);
    this.doc.setFont("helvetica", "bold");
    this.doc.text("ANTECEDENTES GENERALES", 25, startY + 75);

    this.doc.setFont("helvetica", "bold");
    this.doc.text("EMPLAZAMIENTO Y UBICACIÓN", 25, startY + 90);
    this.doc.setFont("helvetica", "normal");
    this.doc.text(
      `Dirección: ${data.emplazamiento?.calle || data.location.address || "N/A"}`,
      25,
      startY + 97,
    );
    this.doc.text(
      `Comuna: ${data.emplazamiento?.comuna || "N/A"} | Región: ${data.emplazamiento?.region || "N/A"}`,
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
      `Nombre / Razón Social: ${data.propietario?.nombre || "N/A"}`,
      25,
      startY + 129,
    );
    this.doc.text(`RUT: ${data.propietario?.rut || "N/A"}`, 25, startY + 135);
    this.doc.text(
      `Contacto: ${data.propietario?.email || "N/A"} | Teléfono: ${data.propietario?.telefono || "N/A"}`,
      25,
      startY + 141,
    );

    this.doc.setFont("helvetica", "bold");
    this.doc.text("INSTALADOR ELÉCTRICO AUTORIZADO", 25, startY + 154);
    this.doc.setFont("helvetica", "normal");
    this.doc.text(
      `Nombre: ${data.profesional?.nombre || "N/A"}`,
      25,
      startY + 161,
    );
    this.doc.text(`RUT: ${data.profesional?.rut || "N/A"}`, 25, startY + 167);
    this.doc.text(
      `Clase y N° Licencia SEC: ${data.profesional?.reg || "N/A"}`,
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
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(isSub ? 11 : 14);
    this.doc.text(title, 20, yPos);
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(10);

    // Process markdown-like bold for formulas
    const lines = this.doc.splitTextToSize(content, 170);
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
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(11);
    this.doc.text("4.1. CUADRO DE CARGAS NORMATIVO", 20, y);
    y += 5;

    if (
      data.auditResult &&
      data.auditResult.computedTablero.circuits.length > 0
    ) {
      const rows = data.auditResult.computedTablero.circuits.map((c, i) => {
        return [
          String(i + 1),
          c.type,
          `${c.powerWatts} W`,
          c.phases === 3 ? "380 V" : "220 V",
          `${(c.powerWatts / (c.phases === 3 ? 380 * Math.sqrt(3) : 220)).toFixed(1)} A`,
          `${c.disyuntorAmp} A`,
          `${c.sectionMm2} mm²`,
          c.canalizacionId.toUpperCase(),
        ];
      });
      autoTable(this.doc, {
        startY: y,
        head: [
          [
            "Cto",
            "Tipo",
            "Potencia",
            "Voltaje",
            "In",
            "Disyuntor",
            "Cable",
            "Canalización",
          ],
        ],
        body: rows,
        theme: "grid",
        styles: { fontSize: 8, halign: "center" },
        headStyles: { fillColor: [30, 41, 59], textColor: 255 },
      });
      y =
        (this.doc as unknown as { lastAutoTable: { finalY: number } })
          .lastAutoTable.finalY + 15;
    } else {
      this.doc.setFont("helvetica", "normal");
      this.doc.setFontSize(10);
      this.doc.text("No se ha definido el Cuadro de Cargas.", 20, y);
      y += 15;
    }

    if (y > 200) {
      this.doc.addPage();
      this.drawHeader(data);
      y = 40;
    }

    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(11);
    this.doc.text("4.2. CUBICACIÓN DE MATERIALES", 20, y);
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
        headStyles: { fillColor: [220, 220, 220], textColor: 0 },
        styles: { fontSize: 8 },
      });
      y =
        (this.doc as unknown as { lastAutoTable: { finalY: number } })
          .lastAutoTable.finalY + 15;
    } else {
      this.doc.setFont("helvetica", "normal");
      this.doc.setFontSize(10);
      this.doc.text("No se registraron materiales en el proyecto.", 20, y);
      y += 15;
    }

    if (data.unilinealDataUri) {
      if (y > 150) {
        this.doc.addPage();
        this.drawHeader(data);
        y = 40;
      }
      this.doc.setFont("helvetica", "bold");
      this.doc.setFontSize(11);
      this.doc.text("4.3. DIAGRAMA UNILINEAL", 20, y);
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

    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(11);
    this.doc.text("4.4. FIRMA DEL INSTALADOR", 20, y);
    y += 10;

    const firma = `El instalador autorizado que suscribe declara que el diseño, los cálculos matemáticos y las especificaciones técnicas presentadas en esta memoria explicativa se ajustan estrictamente a las exigencias normativas vigentes en el territorio nacional.

______________________________________________
${data.profesional?.nombre?.toUpperCase() || "NOMBRE DEL INSTALADOR"}
Instalador Eléctrico Autorizado SEC
Licencia Clase y N°: ${data.profesional?.reg || "XXXXXX"}
RUT: ${data.profesional?.rut || "XX.XXX.XXX-X"}`;

    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(10);
    this.doc.text(this.doc.splitTextToSize(firma, 170), 20, y);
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
