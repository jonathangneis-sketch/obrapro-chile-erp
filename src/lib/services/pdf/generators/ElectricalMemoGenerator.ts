import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { BasePdfGenerator } from "./BasePdfGenerator";
import { TableroAuditResult, AlimentadorResult, BPCResult, IPResult, BPCConductor } from "@/lib/engines/electric";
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
  // Cálculos complementarios (opcionales — se omiten si no hay datos)
  conductorData?: ConductorPdfData;
  caidaData?: CaidaPdfData;
  ilumData?: IlumPdfData;
  alimentadorData?: AlimentadorPdfData;
  bpcData?: BPCPdfData;
  ipData?: IPResult;
}

export class ElectricalMemoGenerator extends BasePdfGenerator<ElectricalMemoPayload> {
  public generate(data: ElectricalMemoPayload): jsPDF {
    this.renderPortada(data);
    this.renderIndice(data);
    this.renderCapitulo1(data);
    this.renderCapitulo2(data);
    this.renderCapitulo3(data);
    this.renderCapitulo4(data);
    this.renderCapitulo5(data);
    this.renderCapitulo6(data, data.bomData);
    if (data.unilinealDataUri) {
      this.renderCapitulo7Unilineal(data);
    }
    this.renderCapitulo8Complementario(data);
    return this.doc;
  }

  private drawHeader(data: ElectricalMemoPayload, pageText: string) {
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(10);
    this.doc.text("MEMORIA TÉCNICA - ESPECIALIDAD ELÉCTRICA", 20, 20);
    this.doc.setFont("helvetica", "normal");
    this.doc.text(`PROYECTO: ${data.projectName.substring(0, 40)} | CLIENTE: ${data.clientName.substring(0, 30)}`, 20, 25);
    this.doc.text(pageText, 170, 20);
    this.doc.setDrawColor(0, 0, 0);
    this.doc.line(20, 28, 190, 28);
  }

  private renderPortada(data: ElectricalMemoPayload) {
    this.drawHeader(data, "Página 1 de 14");
    
    this.doc.setFontSize(16);
    this.doc.setFont("helvetica", "bold");
    this.doc.text(`PROYECTO: ${data.projectName.toUpperCase()}`, 105, 80, { align: "center" });
    this.doc.text("REVISIÓN A", 105, 95, { align: "center" });
    
    this.doc.setFontSize(22);
    this.doc.text("MEMORIA DESCRIPTIVA DEL PROYECTO ELÉCTRICO", 105, 120, { align: "center" });

    autoTable(this.doc, {
      startY: 180,
      head: [["REV.", "DESCRIPCIÓN", "APROBACIÓN\nINGENIERÍA", "APROBACIÓN\nCLIENTE"]],
      body: [
        ["A", "Para Revisión Interna", "ING. PROYECTO", ""]
      ],
      theme: "grid",
      styles: { halign: "center", fontSize: 10 },
      headStyles: { fillColor: [220, 220, 220], textColor: 0 }
    });

    autoTable(this.doc, {
      startY: (this.doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10,
      head: [["J. Proyecto", "Fecha", "Revisó", "Aprobó", "Fecha"]],
      body: [
        ["ING. PROY.", data.date, "REVISOR", "MANDANTE", data.date]
      ],
      theme: "grid",
      styles: { halign: "center", fontSize: 10 },
      headStyles: { fillColor: [220, 220, 220], textColor: 0 }
    });

    this.doc.setFontSize(12);
    this.doc.text("DOC-ELE-INF-001", 105, 270, { align: "center" });
  }

  private renderIndice(data: ElectricalMemoPayload) {
    this.doc.addPage();
    this.drawHeader(data, "Página 2 de 14");
    
    this.doc.setFontSize(16);
    this.doc.setFont("helvetica", "bold");
    this.doc.text("ÍNDICE", 20, 45);

    this.doc.setFontSize(11);
    this.doc.setFont("helvetica", "normal");
    const indice = `1 MEMORIA DESCRIPTIVA .................................................................................................. 3
1.1 DESCRIPCIÓN DEL PROYECTO................................................................................... 3
1.2 OBJETIVO....................................................................................................................... 3
1.3 ALCANCE........................................................................................................................ 3
1.4 UBICACIÓN GEOGRÁFICA............................................................................................ 4
1.5 NORMATIVA APLICABLE............................................................................................... 4
1.6 CRITERIOS DE DISEÑO................................................................................................. 5
1.7 DESCRIPCIÓN DEL SISTEMA ELÉCTRICO PROPUESTO .......................................... 6
1.8 FINALIDAD DE LA INSTALACIÓN.................................................................................. 6
1.9 CARACTERÍSTICAS DEL SISTEMA ELÉCTRICO ......................................................... 6
2 ESTUDIO DE CARGAS...................................................................................................... 6
2.1 REQUERIMIENTO DE CARGA....................................................................................... 6
2.2 FACTORES UTILIZADOS ............................................................................................... 6
2.3 CAPACIDAD INSTALADA INSTALACIONES PROYECTADAS ..................................... 7
3 CÁLCULOS......................................................................................................................... 7
3.1 CÁLCULO DE LOS CIRCUITOS EN BAJA TENSIÓN .................................................... 7
4 ESPECIFICACIONES......................................................................................................... 9
4.1 INSTALACIÓN Y MONTAJE ........................................................................................... 9
4.2 MATERIALES.................................................................................................................. 9
4.3 TABLEROS ELÉCTRICOS.............................................................................................. 9
4.4 CANALIZACIONES........................................................................................................ 10
4.5 CAJAS DE DERIVACIÓN .............................................................................................. 10
4.6 DISYUNTORES............................................................................................................. 11
4.7 CABLES Y CONDUCTORES ........................................................................................ 11
4.8 INTERRUPTORES ........................................................................................................ 12
4.9 ENCHUFES................................................................................................................... 12
5 PLANOS ........................................................................................................................... 13
6 CÓMPUTOS MÉTRICOS ................................................................................................. 14
7 DIAGRAMA UNILINEAL .................................................................................................. 15`;

    const lines = this.doc.splitTextToSize(indice, 170);
    this.doc.text(lines, 20, 60);
  }

  private writeSection(title: string, content: string, yPos: number): number {
    this.doc.setFont("helvetica", "bold");
    this.doc.text(title, 20, yPos);
    this.doc.setFont("helvetica", "normal");
    const lines = this.doc.splitTextToSize(content, 170);
    this.doc.text(lines, 20, yPos + 7);
    return yPos + 10 + (lines.length * 5);
  }

  private renderCapitulo1(data: ElectricalMemoPayload) {
    this.doc.addPage();
    this.drawHeader(data, "Página 3 de 14");
    
    this.doc.setFontSize(14);
    this.doc.setFont("helvetica", "bold");
    this.doc.text("1 MEMORIA DESCRIPTIVA", 20, 40);
    this.doc.setFontSize(11);

    let y = 50;
    const desc = `La instalación eléctrica para el proyecto ${data.projectName}, comprende la alimentación y distribución de energía en baja tensión para las unidades proyectadas.\n\nLa iluminación se estima será del tipo Plafón Led de 20 watts por centro de iluminación y todos los enchufes serán dobles de 10 A en el circuito de enchufes de uso general y de 10/16 A en el circuito de Cocina y Baño.\n\nEl suministro eléctrico en baja tensión requerido será entregado por la empresa distribuidora de energía a través de un Empalme en baja tensión, tal como se especifica en el pliego Técnico Normativo RIC 10.`;
    y = this.writeSection("1.1 DESCRIPCIÓN DEL PROYECTO", desc, y);

    const obj = `Diseñar y calcular el proyecto de instalaciones eléctricas del Proyecto "${data.projectName}", de modo tal que el sistema eléctrico sea confiable, seguro, de fácil operatividad, y que contemple en su diseño criterios de eficiencia, economía y mínimo mantenimiento.`;
    y = this.writeSection("1.2 OBJETIVO", obj, y);

    const alc = `El proyecto eléctrico contempla el diseño, cálculo y elaboración de:\n• Dimensionamiento de Conductores\n• Diseño de Tableros eléctricos\n• Disposición de Canalizaciones\n• Diagrama Unilineal\n• Planos de Iluminación y Enchufes\n• Cómputos de materiales y equipos requeridos`;
    y = this.writeSection("1.3 ALCANCE", alc, y);

    this.doc.addPage();
    this.drawHeader(data, "Página 4 de 14");
    y = 40;

    const ubi = `El proyecto se encuentra ubicado en ${data.location.address}. Coordenadas: Lat ${data.location.lat}, Lng ${data.location.lng}.`;
    y = this.writeSection("1.4 UBICACIÓN GEOGRÁFICA", ubi, y);

    const norm = `El desarrollo de este proyecto deberá estar de acuerdo con las exigencias de la última edición de los códigos, normas y/o reglamentos vigentes que se señalan a continuación:\n[1] SEC Pliegos Técnicos Normativos RIC\n[2] DS 92/83 Reglamento de Instaladores Eléctricos\n[3] DS 327 Reglamento de la Ley Gen de Serv Eléctricos\n[4] NCH 13/93 Dibujos Técnicos`;
    y = this.writeSection("1.5 NORMATIVA APLICABLE", norm, y);

    this.doc.addPage();
    this.drawHeader(data, "Página 5 de 14");
    y = 40;

    const crit = `El diseño de las instalaciones eléctricas se realizará de acuerdo a las siguientes consideraciones:\n• El Tablero General será diseñado según PTN RIC #02 de la SEC.\n• La canalización de los circuitos se realizará a la vista o embutida según arquitectura, utilizando molduras o PVC.\n• La determinación de la sección de los conductores se realizará evaluando:\n  a) La ampacidad del circuito deberá ser superior a la corriente máxima.\n  b) La caída de tensión máxima admisible en el circuito será inferior al 3% o 5% según corresponda.\n  c) La sección a seleccionar, será la menor sección comercial que cumpla con las consideraciones anteriores.`;
    y = this.writeSection("1.6 CRITERIOS DE DISEÑO", crit, y);

    const sis = `El sistema de baja tensión a diseñar será, 50 Hz, con un nivel de tensión de 220 V o 380 V, hilos según empalme (fase + neutro + tierra de protección).`;
    y = this.writeSection("1.7 DESCRIPCIÓN DEL SISTEMA ELÉCTRICO PROPUESTO", sis, y);

    const fin = `La instalación eléctrica proyectada tiene por finalidad proporcionar y distribuir, en forma segura y eficiente, la energía eléctrica necesaria para el correcto funcionamiento de cada unidad.`;
    y = this.writeSection("1.8 FINALIDAD DE LA INSTALACIÓN", fin, y);

    const car = `Para el proyecto se considerará que la carga a alimentar cumple con las siguientes características eléctricas:\n• Voltaje de alimentación: 220 [V] / 380 [V] – 50 Hz\n• Factor de potencia: 0.93`;
    y = this.writeSection("1.9 CARACTERÍSTICAS DEL SISTEMA ELÉCTRICO", car, y);
  }

  private renderCapitulo2(data: ElectricalMemoPayload) {
    this.doc.addPage();
    this.drawHeader(data, "Página 6 de 14");
    
    this.doc.setFontSize(14);
    this.doc.setFont("helvetica", "bold");
    this.doc.text("2 ESTUDIO DE CARGAS", 20, 40);
    this.doc.setFontSize(11);

    let y = 50;
    const req = `Las cargas de iluminación y de enchufes de las instalaciones proyectadas serán estimadas según lo definido por la Superintendencia de Electricidad y Combustibles SEC en los Pliegos Técnicos Normativos avalados por el DS 8.`;
    y = this.writeSection("2.1 REQUERIMIENTO DE CARGA", req, y);

    const fac = `Factor de Demanda\nEs la razón entre la demanda máxima y la carga total instalada, en un intervalo de tiempo (t). Generalmente es menor que uno, pudiendo llegar a ser igual si toda la carga está encendida.`;
    y = this.writeSection("2.2 FACTORES UTILIZADOS", fac, y);

    this.doc.addPage();
    this.drawHeader(data, "Página 7 de 14");
    y = 40;

    let capText = `La capacidad instalada de las instalaciones proyectadas, se determinará utilizando la información indicada en el Diagrama Unilineal del proyecto.\nPara el cálculo de la demanda máxima de la instalación, se determinará el factor de demanda según lo definido en el Pliego Técnico Normativo RIC 03.\n\n`;
    if (data.auditResult) {
      capText += `Carga Total Instalada: ${data.auditResult.potenciaTotalWatts} W\nDemanda Máxima Calculada: ${data.auditResult.potenciaDemandadaWatts.toFixed(0)} W`;
    }
    
    y = this.writeSection("2.3 CAPACIDAD INSTALADA INSTALACIONES PROYECTADAS", capText, y);
  }

  private renderCapitulo3(data: ElectricalMemoPayload) {
    this.doc.setFontSize(14);
    this.doc.setFont("helvetica", "bold");
    this.doc.text("3 CÁLCULOS", 20, 120);
    this.doc.setFontSize(11);

    let y = 130;
    const cal = `Cálculo por Ampacidad\nLa corriente de los alimentadores se calculará con la siguiente ecuación:\nIdem = Pot(watts) / Vn(volts)\n\nCálculo por Caída de Tensión\nLa máxima caída de tensión permisible para la acometida del Tablero Principal será del 3 % y el factor de potencia de la demanda máxima será 0,93.\nLa caída de tensión ΔV, se calcularán utilizando la siguiente ecuación:\nΔV = (0,0171 * L / S) * In * 2\nΔV% = (ΔV / 220) * 100`;
    y = this.writeSection("3.1 CÁLCULO DE LOS CIRCUITOS EN BAJA TENSIÓN", cal, y);

    this.doc.addPage();
    this.drawHeader(data, "Página 8 de 14");
    
    if (data.auditResult && data.auditResult.computedTablero.circuits.length > 0) {
      const c = data.auditResult.computedTablero.circuits[0]; // Usamos el primero como muestra
      const vDrop = (2 * c.lengthMeters * (c.powerWatts/(220*c.fp)) * 0.0171) / c.sectionMm2;
      const vDropPct = (vDrop / 220) * 100;

      const muestra = `Cálculo de muestra (Circuito 1):\n\nCálculo del Alimentador por su capacidad de transporte de corriente:\nIDem = ${c.powerWatts}w / 220v = ${(c.powerWatts/220).toFixed(2)} A\n\nDe acuerdo a la Tabla 4.4 del Pliego Técnico Normativo RIC 04, el conductor seleccionado correspondería a uno de ${c.sectionMm2} mm2 por su capacidad de transporte de corriente.\n\nCálculo por caída de tensión:\nΔV = (0,0171 * ${c.lengthMeters} / ${c.sectionMm2}) * ${(c.powerWatts/220).toFixed(2)} * 2 = ${vDrop.toFixed(2)}v\nΔV% = (${vDrop.toFixed(2)} / 220) * 100 = ${vDropPct.toFixed(2)}%\n\nEl conductor seleccionado, entonces es de sección ${c.sectionMm2} mm2.`;
      
      this.doc.setFont("helvetica", "normal");
      this.doc.text(this.doc.splitTextToSize(muestra, 170), 20, 50);
    }
  }

  private renderCapitulo4(data: ElectricalMemoPayload) {
    this.doc.addPage();
    this.drawHeader(data, "Página 9 de 14");
    
    this.doc.setFontSize(14);
    this.doc.setFont("helvetica", "bold");
    this.doc.text("4 ESPECIFICACIONES", 20, 40);
    this.doc.setFontSize(11);

    let y = 50;
    const inst = `Para la ejecución de los trabajos requeridos para el proyecto, se aplicarán las prescripciones de los códigos y normas vigentes, prevaleciendo en cualquier caso la exigencia más estricta.\nSerá responsabilidad del Contratista la inscripción de la instalación ante la SEC.`;
    y = this.writeSection("4.1 INSTALACIÓN Y MONTAJE", inst, y);

    const mat = `Será de cargo del Contratista el suministro de los equipos, materiales y accesorios que sean necesarios para el correcto funcionamiento de las instalaciones. Todos los materiales deberán ser nuevos, de la calidad especificada y contar con certificación SEC.`;
    y = this.writeSection("4.2 MATERIALES", mat, y);

    const tab = `Las dimensiones del tablero eléctrico, será lo suficientemente holgada para permitir un fácil montaje y cableado y deberán considerar una capacidad de reserva del 25% por sobre los elementos proyectados.`;
    y = this.writeSection("4.3 TABLEROS ELÉCTRICOS", tab, y);

    this.doc.addPage();
    this.drawHeader(data, "Página 10 de 14");
    y = 40;

    const can = `La canalización a utilizar será del tipo bandejas portaconductores (b.p.c) o tuberías EMT/PVC según lo indicado en los planos. El recorrido estará sujeto a la dificultad de montaje.`;
    y = this.writeSection("4.4 CANALIZACIONES", can, y);

    const cajas = `Las cajas de derivación a instalar, serán de dimensiones adecuadas para evitar el congestionamiento de cables.`;
    y = this.writeSection("4.5 CAJAS DE DERIVACIÓN", cajas, y);

    this.doc.addPage();
    this.drawHeader(data, "Página 11 de 14");
    y = 40;

    const dis = `Los disyuntores de circuitos serán modulares para fijación a riel DIN, con bornes cubiertos, con porta etiquetas, con capacidad nominal, curva de disparo y capacidad de ruptura según lo indicado en el diagrama unilineal.\nLos interruptores diferenciales serán modulares para fijación a riel DIN, sensibilidad de 30 mA.`;
    y = this.writeSection("4.6 DISYUNTORES", dis, y);

    const cab = `La sección mínima para los circuitos de iluminación será de 1,5 mm2. La sección mínima para los circuitos de enchufes será de 2,5 mm2.\n\nCódigo de colores según RIC 04:\n• Conductor Neutro: Blanco.\n• Conductores Activos: Azul, Negro o Rojo (Fase).\n• Conductor Tierra de Protección: Verde o Verde Amarillo.\n\nLos cables para circuitos de iluminación y de enchufes serán monopolares tipo H07Z1 (libres de halógenos).`;
    y = this.writeSection("4.7 CABLES Y CONDUCTORES", cab, y);

    this.doc.addPage();
    this.drawHeader(data, "Página 12 de 14");
    y = 40;

    const inte = `Los interruptores serán de tipo sencillo, doble o triple según se indique y ubicados a una altura de 1,40 m sobre piso terminado.`;
    y = this.writeSection("4.8 INTERRUPTORES", inte, y);

    const enc = `Se suministrarán e indicarán las salidas para este propósito y a una altura de 0,40 m sobre piso terminado.\nEn aquellos departamentos que se consideren como de uso universal, la altura mínima de los enchufes será de 0,5 m.`;
    y = this.writeSection("4.9 ENCHUFES", enc, y);
  }

  private renderCapitulo5(data: ElectricalMemoPayload) {
    this.doc.addPage();
    this.drawHeader(data, "Página 13 de 14");
    
    this.doc.setFontSize(14);
    this.doc.setFont("helvetica", "bold");
    this.doc.text("5 PLANOS", 20, 40);
    this.doc.setFontSize(11);
    this.doc.setFont("helvetica", "normal");
    this.doc.text("(Se adjuntan en anexo separata los planos DWG/PDF correspondientes al proyecto)", 20, 50);
  }

  private renderCapitulo6(data: ElectricalMemoPayload, bomData: BOMItemV1[]) {
    this.doc.addPage();
    this.drawHeader(data, "Página 14 de 14");
    
    this.doc.setFontSize(14);
    this.doc.setFont("helvetica", "bold");
    this.doc.text("6 CÓMPUTOS MÉTRICOS", 20, 40);
    
    if (!bomData || bomData.length === 0) {
      this.doc.setFontSize(11);
      this.doc.setFont("helvetica", "normal");
      this.doc.text("No se registraron materiales en esta red.", 20, 60);
      return;
    }

    const tableData: string[][] = bomData.map((item, index) => [
      String(index + 1),
      String(item.description),
      String(item.unit),
      String(item.quantity)
    ]);

    autoTable(this.doc, {
      startY: 60,
      head: [["ÍTEM", "DESCRIPCIÓN", "UNIDAD", "CANTIDAD"]],
      body: tableData,
      theme: "grid",
      headStyles: { fillColor: [220, 220, 220], textColor: 0 },
      styles: { fontSize: 9 }
    });
  }

  private renderCapitulo7Unilineal(data: ElectricalMemoPayload) {
    this.doc.addPage();
    this.drawHeader(data, "Página 15 de 15");

    this.doc.setFontSize(14);
    this.doc.setFont("helvetica", "bold");
    this.doc.text("7 DIAGRAMA UNILINEAL", 20, 40);

    this.doc.setFontSize(10);
    this.doc.setFont("helvetica", "normal");
    this.doc.text("Diagrama generado automáticamente a partir del Cuadro de Cargas.", 20, 50);

    if (data.unilinealDataUri) {
      this.doc.addImage(data.unilinealDataUri, "JPEG", 20, 60, 170, 120, undefined, "FAST");
    }
  }

  // ── Capítulo 8: Cálculos complementarios (generado solo si hay datos) ──────

  private renderCapitulo8Complementario(data: ElectricalMemoPayload) {
    const { alimentadorData, conductorData, caidaData, ilumData, bpcData, ipData } = data;
    if (!alimentadorData && !conductorData && !caidaData && !ilumData && !bpcData && !ipData) return;

    this.doc.addPage();
    this.drawHeader(data, "CALCULOS COMPLEMENTARIOS");

    let y = 40;
    this.doc.setFontSize(14);
    this.doc.setFont("helvetica", "bold");
    this.doc.text("8  CALCULOS COMPLEMENTARIOS", 20, y);
    y += 12;

    // ── 8.1 Alimentador principal ────────────────────────────────────────────
    if (alimentadorData) {
      y = this.sec8Header("8.1  ALIMENTADOR PRINCIPAL — RIC N°3 Tabla 3.1", y);
      const rows: [string, string][] = [
        ["Tipo de edificio",          alimentadorData.tipoEdificio],
        ["Potencia instalada",        `${(alimentadorData.potenciaTotalW / 1000).toFixed(2)} kW`],
        ["Factor de demanda",         `${(alimentadorData.factorDemanda * 100).toFixed(0)}%`],
        ["Potencia demandada",        `${(alimentadorData.potenciaDemandadaW / 1000).toFixed(2)} kW`],
        ["Corriente de diseño", `${alimentadorData.corrienteA.toFixed(1)} A`],
        ["Sección RZ1-K",       `${alimentadorData.seccionMm2} mm²`],
        ["Iz corregida",              `${alimentadorData.izCorregidaA.toFixed(0)} A`],
        ["Disjuntor general",         `${alimentadorData.disyuntorAmp} A`],
        ["Caída de tensión", `${alimentadorData.voltageDropPct.toFixed(2)}% ≤ 3.0%  ${alimentadorData.cumpleVDrop ? "CUMPLE" : "NO CUMPLE"}`],
        ["Normativa",                 alimentadorData.normRef],
      ];
      y = this.kvTable(rows, y);
      if (alimentadorData.warnings.length) {
        alimentadorData.warnings.forEach(w => {
          this.doc.setFont("helvetica", "italic");
          this.doc.setFontSize(9);
          this.doc.setTextColor(180, 60, 0);
          this.doc.text(`⚠  ${w}`, 22, y);
          this.doc.setTextColor(0, 0, 0);
          y += 6;
        });
      }
      y += 4;
    }

    // ── 8.2 Conductor individual ─────────────────────────────────────────────
    if (conductorData) {
      if (y > 210) { this.doc.addPage(); this.drawHeader(data, "CALCULOS COMPLEMENTARIOS (cont.)"); y = 40; }
      y = this.sec8Header("8.2  CONDUCTOR INDIVIDUAL — RIC N°4 Art. 4.2", y);
      const rows: [string, string][] = [
        ["Descripción",          conductorData.nombre],
        ["Uso / tipo",                conductorData.tipo],
        ["Potencia",                  `${conductorData.potenciaW} W`],
        ["Longitud",                  `${conductorData.longitudM} m`],
        ["Sistema",                   conductorData.fases === 3 ? "Trifásico 380V" : "Monofásico 220V"],
        ["Sección seleccionada", `${conductorData.seccionMm2} mm²  H07Z1-K`],
        ["Iz corregida",              `${conductorData.izCorregidaA.toFixed(0)} A`],
        ["Disjuntor",                 `${conductorData.disyuntorAmp} A`],
        ["Caída de tensión", `${conductorData.voltageDropPct.toFixed(2)}%`],
        ["Estado RIC N°4",        conductorData.cumple ? "CUMPLE  —  Id < In ≤ Iz_corr" : "NO CUMPLE — revisar sección"],
      ];
      y = this.kvTable(rows, y);
      conductorData.warnings.filter(Boolean).forEach(w => {
        this.doc.setFont("helvetica", "italic");
        this.doc.setFontSize(9);
        this.doc.setTextColor(180, 60, 0);
        this.doc.text(`⚠  ${w}`, 22, y);
        this.doc.setTextColor(0, 0, 0);
        y += 6;
      });
      y += 4;
    }

    // ── 8.3 Caída de tensión ─────────────────────────────────────────────────
    if (caidaData) {
      if (y > 210) { this.doc.addPage(); this.drawHeader(data, "CALCULOS COMPLEMENTARIOS (cont.)"); y = 40; }
      y = this.sec8Header("8.3  CAÍDA DE TENSIÓN — RIC N°3 Art. 5.1.3", y);
      const k = caidaData.fases === 3 ? "√3" : "2";
      const rows: [string, string][] = [
        ["Fórmula aplicada",  `ΔV = ${k} × L × I × ρ / S`],
        ["Sección",           `${caidaData.seccionMm2} mm²`],
        ["Corriente",              `${caidaData.corrienteA.toFixed(1)} A`],
        ["Longitud",               `${caidaData.longitudM} m`],
        ["Voltaje nominal",        `${caidaData.voltaje} V`],
        ["ΔV absoluta",       `${caidaData.vDrop.toFixed(4)} V`],
        ["ΔV%",               `${caidaData.pct.toFixed(2)}%`],
        ["Límite alimentador", "≤3.0%"],
        ["Límite total acum.", "≤5.0%"],
        ["Diagnóstico",       caidaData.cumpleTerminal
            ? `CUMPLE límite alimentador. Margen restante para terminal: ${(5 - caidaData.pct).toFixed(2)}%`
            : caidaData.cumpleTotal
              ? `Válido como circuito terminal (alimentador debe tener ΔV ≤ ${(5 - caidaData.pct).toFixed(2)}%)`
              : "INFRACCIÓN — excede 5.0% total. Aumentar sección o reducir longitud"],
      ];
      y = this.kvTable(rows, y);
      y += 4;
    }

    // ── 8.4 Iluminación ─────────────────────────────────────────────────────
    if (ilumData) {
      if (y > 210) { this.doc.addPage(); this.drawHeader(data, "CALCULOS COMPLEMENTARIOS (cont.)"); y = 40; }
      y = this.sec8Header("8.4  ILUMINACIÓN — DS 594 MINSAL · Método de Lúmenes", y);
      const rows: [string, string][] = [
        ["Recinto",                ilumData.tipoRecinto],
        ["Superficie",             `${ilumData.area.toFixed(1)} m²`],
        ["Iluminancia mínima", `${ilumData.luxMin} lux  (${ilumData.norma})`],
        ["Artefactos calculados",  `${ilumData.n} unidades`],
        ["Iluminancia real",       `${ilumData.luxReal.toFixed(0)} lux`],
        ["Estado",                 ilumData.cumple
            ? `CUMPLE — ${ilumData.luxReal.toFixed(0)} lux ≥ ${ilumData.luxMin} lux mínimo`
            : `NO CUMPLE — ${ilumData.luxReal.toFixed(0)} lux < ${ilumData.luxMin} lux requeridos`],
      ];
      y = this.kvTable(rows, y);
      y += 4;
    }

    // ── 8.5 Bandeja portaconductores ─────────────────────────────────────────
    if (bpcData) {
      if (y > 180) { this.doc.addPage(); this.drawHeader(data, "CALCULOS COMPLEMENTARIOS (cont.)"); y = 40; }
      y = this.sec8Header("8.5  BANDEJA PORTACONDUCTORES (BPC) — RIC N°4 Art. 6.3", y);
      this.doc.setFont("helvetica", "normal");
      this.doc.setFontSize(10);
      this.doc.text([
        `Dimensiones: ${bpcData.anchoBandejaMm} × ${bpcData.altoBandejaMm} mm   (Área transversal: ${bpcData.areaTransversalMm2.toFixed(0)} mm²)`,
        `Área ocupada por conductores: ${bpcData.areaTotalMm2.toFixed(0)} mm²`,
        `Ocupación: ${bpcData.ocupacionPct.toFixed(1)}%  (Límite: ≤40%)   →  ${bpcData.cumple ? "CUMPLE" : "NO CUMPLE"}`,
      ], 20, y);
      y += 20;

      if (bpcData.conductores.length) {
        const bpcRows = bpcData.conductores.map((c, i) => {
          const od = Math.sqrt(c.seccionMm2) * 2.5 + 2;
          const area = (Math.PI * (od / 2) ** 2 * c.cantidad).toFixed(1);
          return [(i + 1).toString(), c.descripcion ?? `Conductor ${i + 1}`, `${c.seccionMm2} mm²`, c.cantidad.toString(), `${area} mm²`];
        });
        autoTable(this.doc, {
          startY: y,
          head: [["#", "Descripción", "Sección", "Cantidad", "Área total"]],
          body: bpcRows,
          theme: "grid",
          styles: { fontSize: 8 },
          headStyles: { fillColor: [30, 41, 59], textColor: 255 },
          margin: { left: 20, right: 20 },
        });
        y = (this.doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
      }
      y += 4;
    }

    // ── 8.6 Grado de protección IP ───────────────────────────────────────────
    if (ipData) {
      if (y > 210) { this.doc.addPage(); this.drawHeader(data, "CALCULOS COMPLEMENTARIOS (cont.)"); y = 40; }
      y = this.sec8Header("8.6  GRADO DE PROTECCIÓN IP — IEC 60529", y);
      const rows: [string, string][] = [
        ["Código IP",      ipData.codigo],
        ["Descripción",   ipData.descripcion],
        ["Aplicaciones",       ipData.aplicaciones.join(" · ")],
      ];
      y = this.kvTable(rows, y);
    }
  }

  // ── Helpers internos cap. 8 ──────────────────────────────────────────────────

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
    return (this.doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  }
}
