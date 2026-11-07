/**
 * checklistsObra.ts — ObraPro Chile
 * ═══════════════════════════════════════════════════════════════════════════
 * Protocolos ITO, checklists de calidad y procedimientos constructivos.
 *
 * Estructura basada en:
 *   - NCh 430:2008 (Hormigón Armado — recubrimientos, separadores)
 *   - NCh 433:2009 mod.2012 (Diseño Sísmico)
 *   - RIDAA / NCh2485 (Instalaciones AP/AS)
 *   - RIC SEC (Instalaciones Eléctricas)
 *   - DS N°594/2000 MINSAL (Seguridad e Higiene en obra)
 *   - DS N°44/2024 MINTRAB (gestión preventiva; reemplazó al DS 40/1969 desde el 01-02-2025)
 *   - ChileCubica.com (I.T.O., Control y Metodologías, Procedimientos U.P.V.)
 *   - Resolución INN 2024 (protocolos de hormigonado)
 */

// ─── Tipos ───────────────────────────────────────────────────────────────────

export type EtapaObra =
  | "Obras Previas"
  | "Fundaciones"
  | "Obra Gruesa"
  | "Cubierta"
  | "Instalaciones"
  | "Terminaciones"
  | "Recepción Final";

export type CriticidadItem = "Crítico" | "Importante" | "Recomendado";
export type EstadoItem = "Pendiente" | "Aprobado" | "Rechazado" | "N/A";

export interface ItemChecklist {
  id: string;
  descripcion: string;
  referencia: string; // Norma o artículo de referencia
  criticidad: CriticidadItem;
  estado: EstadoItem;
  observacion?: string;
  foto_requerida?: boolean;
}

export interface ProtocoloITO {
  id: string;
  etapa: EtapaObra;
  titulo: string;
  descripcion: string;
  icon_key: string; // Para mapear a Lucide icon en el componente
  items: ItemChecklist[];
  duracion_estimada: string; // "30 min", "2 horas"
  responsible: string; // "ITO", "Capataz + ITO", etc.
}

// ─── Protocolos ──────────────────────────────────────────────────────────────

export const PROTOCOLOS_ITO: ProtocoloITO[] = [
  // ══════════════════════ OBRAS PREVIAS ════════════════════════════════════

  {
    id: "ito-01",
    etapa: "Obras Previas",
    titulo: "Instalación de Faenas",
    descripcion:
      "Verificación del campamento de obra, bodegas, caseta ITO y servicios básicos según DS N°594.",
    icon_key: "hard-hat",
    duracion_estimada: "1 hora",
    responsible: "ITO + Prevencionista",
    items: [
      {
        id: "of-01",
        descripcion: "Caseta ITO con dimensiones mínimas (6 m²) y cerramiento",
        referencia: "DS 594 Art. 25",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "of-02",
        descripcion:
          "Servicios higiénicos: mínimo 1 WC + 1 urinario × 15 trabajadores varones; 1 WC × 15 trabajadoras",
        referencia: "DS 594 Art. 14-16",
        criticidad: "Crítico",
        estado: "Pendiente",
        foto_requerida: true,
      },
      {
        id: "of-03",
        descripcion:
          "Agua potable disponible en obra (red pública o camión aljibe certificado SISS)",
        referencia: "DS 594 Art. 12",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "of-04",
        descripcion:
          "Bodega de materiales: sin mezcla con productos químicos peligrosos, con ventilación",
        referencia: "DS 594 Art. 57",
        criticidad: "Importante",
        estado: "Pendiente",
      },
      {
        id: "of-05",
        descripcion:
          "Cierre perimetral de obra ≥ 2m de altura, con señalética de acceso restringido",
        referencia: "OGUC Art. 5.1.2",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "of-06",
        descripcion:
          "Reglamento Interno de Orden, Higiene y Seguridad (RIOHS) exhibido en obra",
        referencia: "DS 44 (reemplazó al DS 40) — verificar artículo",
        criticidad: "Importante",
        estado: "Pendiente",
      },
      {
        id: "of-07",
        descripcion:
          "Libro de Obra iniciado con firma del profesional a cargo y ITO",
        referencia: "LGUC Art. 144",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "of-08",
        descripcion:
          "Mutualidad acreditada (ACHS/IST/Mutual CChC) y trabajadores con derecho vigente",
        referencia: "Ley 16.744 Art. 12",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "of-09",
        descripcion:
          "Botiquín de primeros auxilios completo según tabla MINSAL en lugar accesible",
        referencia: "DS 594 Art. 21",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "of-10",
        descripcion:
          "Señalética de seguridad: EPP obligatorio, zona de peligro, extintor, salida emergencia",
        referencia: "DS 44 + DS 594",
        criticidad: "Importante",
        estado: "Pendiente",
      },
    ],
  },

  // ══════════════════════ FUNDACIONES ══════════════════════════════════════

  {
    id: "ito-02",
    etapa: "Fundaciones",
    titulo: "Verificación de Excavaciones y Emplantillado",
    descripcion:
      "Control geotécnico de terreno de fundación, dimensiones de excavación y hormigón de emplantillado (H8).",
    icon_key: "layers",
    duracion_estimada: "2 horas",
    responsible: "ITO + Capataz",
    items: [
      {
        id: "fu-01",
        descripcion:
          "Cota de fondo de excavación coincide con plano de cimientos (± 5cm)",
        referencia: "Plano Fundaciones",
        criticidad: "Crítico",
        estado: "Pendiente",
        foto_requerida: true,
      },
      {
        id: "fu-02",
        descripcion:
          "Terreno de fundación libre de materia orgánica, rellenos sueltos o agua",
        referencia: "NCh 3171 / NCh433 §5.3",
        criticidad: "Crítico",
        estado: "Pendiente",
        foto_requerida: true,
      },
      {
        id: "fu-03",
        descripcion:
          "Estudio de suelos disponible en obra, tensión admisible verificada (mín. 1 kg/cm²)",
        referencia: "NCh 3171:2010",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "fu-04",
        descripcion:
          "Emplantillado H8 (8 MPa) de espesor ≥ 8cm colocado y curado antes de armar enfierradura",
        referencia: "NCh 430:2008 §7.4",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "fu-05",
        descripcion:
          "Dimensiones planta de zapata/viga conforme a plano (largo, ancho y profundidad)",
        referencia: "Plano Fundaciones",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "fu-06",
        descripcion:
          "Nivel superior de fundación (NPT referencia) verificado con nivel óptico",
        referencia: "Plano Arquitectura",
        criticidad: "Importante",
        estado: "Pendiente",
      },
      {
        id: "fu-07",
        descripcion:
          "Anclajes de pilares o paredes emplazados según plano, con diámetro y longitud correctos",
        referencia: "Plano Estructural",
        criticidad: "Crítico",
        estado: "Pendiente",
        foto_requerida: true,
      },
    ],
  },

  {
    id: "ito-03",
    etapa: "Fundaciones",
    titulo: "Protocolo de Enfierradura — Fundaciones y Muros Subterráneos",
    descripcion:
      "Verificación de armadura antes del hormigonado según NCh 430:2008. El ITO debe autorizar antes de iniciar la vaciada.",
    icon_key: "grid",
    duracion_estimada: "1.5 horas",
    responsible: "ITO",
    items: [
      {
        id: "ef-01",
        descripcion:
          "Diámetros de barras conforme a plano (tollerancia: usar cinta métrica, no visual)",
        referencia: "NCh 430:2008 §9.4",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "ef-02",
        descripcion:
          "Traslapes mínimos cumplidos: para fy=420 MPa, traslape ≥ 40∅ para tracción / ≥ 25∅ compresión",
        referencia: "NCh 430:2008 §12.13",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "ef-03",
        descripcion:
          "Separadores de hormigón o PVC colocados (distancia máx. 1.0m). Prohibido use de tablas de madera.",
        referencia: "NCh 430:2008 §7.5",
        criticidad: "Crítico",
        estado: "Pendiente",
        foto_requerida: true,
      },
      {
        id: "ef-04",
        descripcion:
          "Recubrimiento libre ≥ 5.0cm en contacto con terreno; ≥ 3.0cm en interior protegido",
        referencia: "NCh 430:2008 §7.5",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "ef-05",
        descripcion:
          "Estribos de pilares/vigas: diámetro, espaciado y ganchos de cierre a 135° conforme a plano",
        referencia: "NCh 430:2008 §21.5",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "ef-06",
        descripcion:
          "Armadura limpia: sin oxido suelto, grasa, pintura, barro ni polvo que impida adherencia",
        referencia: "NCh 430:2008 §5.4",
        criticidad: "Importante",
        estado: "Pendiente",
      },
      {
        id: "ef-07",
        descripcion:
          "Espacio libre entre barras paralelas ≥ 25mm (o ≥ diámetro de barra si mayor)",
        referencia: "NCh 430:2008 §7.6",
        criticidad: "Importante",
        estado: "Pendiente",
      },
      {
        id: "ef-08",
        descripcion:
          "Armadura firmemente sujeta para no desplazarse durante el hormigonado",
        referencia: "NCh 430:2008 §7.4",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
    ],
  },

  {
    id: "ito-04",
    etapa: "Fundaciones",
    titulo: "Protocolo de Hormigonado — Control de Calidad",
    descripcion:
      "Verificación del hormigón en planta + en obra. El ITO autoriza INICIO y FIN de vaciada. Muestras obligatorias.",
    icon_key: "flask-conical",
    duracion_estimada: "Por vaciada",
    responsible: "ITO + Laboratorio",
    items: [
      {
        id: "hg-01",
        descripcion:
          "Guía de despacho de hormigón premezclado con: resistencia especificada, razón A/C, aditivos, hora de salida planta (máx. 90 min en obra)",
        referencia: "NCh 1017:2009",
        criticidad: "Crítico",
        estado: "Pendiente",
        foto_requerida: true,
      },
      {
        id: "hg-02",
        descripcion:
          "Ensayo de Asentamiento de Cono (slump): valor dentro de ±2.5cm del especificado. Mínimo 1 ensayo × 50 m³ o por vaciada",
        referencia: "NCh 1019 / NCh 171",
        criticidad: "Crítico",
        estado: "Pendiente",
        foto_requerida: true,
      },
      {
        id: "hg-03",
        descripcion:
          "Temperatura del hormigón en descarga ≤ 35°C (verano) / ≥ 10°C (invierno). Registrar con termómetro",
        referencia: "NCh 170:2016 §7.4",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "hg-04",
        descripcion:
          "Confección de probetas cilíndricas (150×300mm): mínimo 2 × 50m³ o 1 par × vaciada. Curar en obra 24h y enviar a laboratorio",
        referencia: "NCh 1017 + NCh 1564",
        criticidad: "Crítico",
        estado: "Pendiente",
        foto_requerida: true,
      },
      {
        id: "hg-05",
        descripcion:
          "Vibrado mecánico con vibradora de aguja (∅ ≥ 38mm). Profundidad máx. capa 40cm, espaciado ≤ 50cm entre inserciones",
        referencia: "NCh 430:2008 §7.3",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "hg-06",
        descripcion:
          "No agregar agua al camión en obra. Prohibición absoluta bajo cualquier pretexto",
        referencia: "NCh 170:2016 §9.3",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "hg-07",
        descripcion:
          "Curado del hormigón iniciado antes de 4 horas post-hormigonado: arpillera húmeda, membrana de curado o inundación. Mínimo 7 días.",
        referencia: "NCh 430:2008 §7.9",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "hg-08",
        descripcion:
          "Moldajes: limpieza de fond, desmoldante aplicado, estanqueidad verificada (sin fugas). Puntales sin deformación.",
        referencia: "NCh 430:2008 §7.2",
        criticidad: "Importante",
        estado: "Pendiente",
      },
      {
        id: "hg-09",
        descripcion:
          "Resultado probeta a 28 días ≥ f'c especificado. Si < f'c: activar protocolo de rebotes y/o extracción de testigos (NCh 1171).",
        referencia: "NCh 170 + NCh 1171",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
    ],
  },

  // ══════════════════════ OBRA GRUESA ══════════════════════════════════════

  {
    id: "ito-05",
    etapa: "Obra Gruesa",
    titulo: "Control de Losa y Elementos Horizontales",
    descripcion:
      "Verificación de losa maciza, losa nervada o loseta prefabricada antes de hormigonado.",
    icon_key: "square",
    duracion_estimada: "2 horas",
    responsible: "ITO",
    items: [
      {
        id: "lo-01",
        descripcion:
          "Espesor de losa conforme a plano. Verificar con separadores calibrados o regla de 3m",
        referencia: "Plano Estructural",
        criticidad: "Crítico",
        estado: "Pendiente",
        foto_requerida: true,
      },
      {
        id: "lo-02",
        descripcion:
          "Armadura inferior y superior correctamente posicionada con los recubrimientos especificados",
        referencia: "NCh 430:2008 §7.5",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "lo-03",
        descripcion:
          "Pasos de instalaciones (embutidas) colocados y asegurados antes del hormigonado",
        referencia: "Plano Instalaciones",
        criticidad: "Importante",
        estado: "Pendiente",
        foto_requerida: true,
      },
      {
        id: "lo-04",
        descripcion:
          "Soporte de moldaje (puntales metálicos) a distancia ≤ 1.0m y sin inclinación > 2%",
        referencia: "Plano Moldaje / NCh 430",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "lo-05",
        descripcion:
          "Hormigonado continuo de la losa sin juntas frías no planificadas",
        referencia: "NCh 430:2008 §7.3",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "lo-06",
        descripcion:
          "Pendiente hacia desagüe en losa de baños y terrazas ≥ 1.5% (1.5 cm/m)",
        referencia: "RIDAA + Plano Arq.",
        criticidad: "Importante",
        estado: "Pendiente",
      },
    ],
  },

  {
    id: "ito-06",
    etapa: "Obra Gruesa",
    titulo: "Verificación de Albañilería Confinada",
    descripcion:
      "Control de muros de albañilería de ladrillo o bloques con pilares y vigas de confinamiento.",
    icon_key: "layout",
    duracion_estimada: "1.5 horas",
    responsible: "ITO + Capataz",
    items: [
      {
        id: "al-01",
        descripcion:
          "Mortero de junta: relación cemento:arena 1:4 o 1:5, espesor uniforme 10-15mm, juntas trabadas",
        referencia: "NCh 2123:2003",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "al-02",
        descripcion:
          "Plomada y nivel verificados cada 4 hiladas (tolerancia: 3mm en 3m de altura)",
        referencia: "NCh 2123:2003 §9",
        criticidad: "Crítico",
        estado: "Pendiente",
        foto_requerida: true,
      },
      {
        id: "al-03",
        descripcion:
          "Engrapes metálicos (sargento) entre albañilería y pilares cada 60cm de altura",
        referencia: "NCh 2123:2003 §8.3",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "al-04",
        descripcion:
          "Humectación de bloques/ladrillos antes de colocar (absorción ≤ 20 g/200cm²/min)",
        referencia: "NCh 167 (ladrillos)",
        criticidad: "Importante",
        estado: "Pendiente",
      },
      {
        id: "al-05",
        descripcion:
          "Anclajes de viga de confinamiento a pilar con dovelas o mecánico (segun plano)",
        referencia: "NCh 2123:2003 §10",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "al-06",
        descripcion:
          "Abertura de ventanas y puertas con lintelado (dintel armado) de altura ≥ 150mm",
        referencia: "NCh 2123:2003 §6.4",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
    ],
  },

  // ══════════════════════ CUBIERTA ══════════════════════════════════════════

  {
    id: "ito-07",
    etapa: "Cubierta",
    titulo: "Control de Techumbre e Impermeabilización",
    descripcion:
      "Verificación de estructura de cubierta, pendientes, impermeabilización y terminación.",
    icon_key: "home",
    duracion_estimada: "2 horas",
    responsible: "ITO + Jefe de Obra",
    items: [
      {
        id: "cu-01",
        descripcion:
          "Pendiente de cubierta según especificación: zinc ondulado ≥ 5%, teja ≥ 30%, membrana ≥ 2%",
        referencia: "NCh 432 / Fabricante",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "cu-02",
        descripcion:
          "Estructura de madera o metálica tratada contra humedad e incendio (autoclave o galvanizado)",
        referencia: "NCh 789 / OGUC",
        criticidad: "Importante",
        estado: "Pendiente",
      },
      {
        id: "cu-03",
        descripcion:
          "Fijación de cubierta: tornillos autoperforantes o ganchos cada máx. 30cm en cabios",
        referencia: "Manual Maestro/fabricante",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "cu-04",
        descripcion:
          "Traslape de planchas o tejas según fabricante: zinc ≥ 1.5 ondas; teja ≥ 80mm",
        referencia: "NCh 432 / Fabricante",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "cu-05",
        descripcion:
          "Impermeabilización de cubierta plana: membrana bituminosa ≥ 4mm con traslapas ≥ 10cm sellados",
        referencia: "NCh 2508 / Fabricante",
        criticidad: "Crítico",
        estado: "Pendiente",
        foto_requerida: true,
      },
      {
        id: "cu-06",
        descripcion:
          "Prueba de estanqueidad: inundación 24h o ensayo con agua a presión sin filtraciones",
        referencia: "NCh 2508 / Especif.",
        criticidad: "Crítico",
        estado: "Pendiente",
        foto_requerida: true,
      },
      {
        id: "cu-07",
        descripcion:
          "Canaletas y bajadas de aguas lluvias instaladas con sección suficiente (∅≥100mm para hasta 50m² de cubierta)",
        referencia: "RIDAA + Plano",
        criticidad: "Importante",
        estado: "Pendiente",
      },
    ],
  },

  // ══════════════════════ INSTALACIONES ═════════════════════════════════════

  {
    id: "ito-08",
    etapa: "Instalaciones",
    titulo: "Protocolo Red Agua Fría y Caliente",
    descripcion:
      "Prueba hidráulica de la red AP interior antes de sellar muros o cubrir cañerías.",
    icon_key: "droplets",
    duracion_estimada: "3 horas (incl. prueba)",
    responsible: "ITO + Gasista/Sanitario",
    items: [
      {
        id: "ap-01",
        descripcion:
          "Material de cañerías conforme a especificación: cobre tipo L / PEX tipo B / PP-R. Prohibido PVC presión para agua caliente.",
        referencia: "NCh 2485 §6.1 / RIDAA",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "ap-02",
        descripcion:
          "Diámetros conforme a plano AP. Caudal punta verificado con cálculo UH (Unidades Hunter)",
        referencia: "NCh 2485:2000 §7",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "ap-03",
        descripcion:
          "Prueba hidráulica: 1.5× presión de trabajo por 30 min sin caída de presión. Mínimo 10 bar en zona baja.",
        referencia: "RIDAA §45 / NCh 2485 §10.3",
        criticidad: "Crítico",
        estado: "Pendiente",
        foto_requerida: true,
      },
      {
        id: "ap-04",
        descripcion:
          "Válvulas de corte individual por recinto húmedo (baño, cocina, lavandería)",
        referencia: "RIDAA §38 / NCh 2485",
        criticidad: "Importante",
        estado: "Pendiente",
      },
      {
        id: "ap-05",
        descripcion:
          "Aislación de cañerías de agua caliente: mínimo 13mm espesor en espacio no habitado",
        referencia: "OGUC Art. 4.1.10 / Especif.",
        criticidad: "Importante",
        estado: "Pendiente",
      },
      {
        id: "ap-06",
        descripcion:
          "Llave de paso general de la vivienda accesible y señalizada",
        referencia: "RIDAA §36",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
    ],
  },

  {
    id: "ito-09",
    etapa: "Instalaciones",
    titulo: "Protocolo Red de Alcantarillado",
    descripcion:
      "Verificación de pendientes, cámaras y prueba de hermeticidad de la red AS antes de rellenar.",
    icon_key: "arrow-down-circle",
    duracion_estimada: "2 horas",
    responsible: "ITO",
    items: [
      {
        id: "as-01",
        descripcion:
          "Pendientes mínimas: colector ∅110mm ≥ 1%; ∅75mm ≥ 2%; ∅50mm (bajada WC) ≥ 4%",
        referencia: "RIDAA §73 / NCh 1105",
        criticidad: "Crítico",
        estado: "Pendiente",
        foto_requerida: true,
      },
      {
        id: "as-02",
        descripcion:
          "Cámara de inspección en cada cambio de dirección >45° y cada 15m de colector recto",
        referencia: "RIDAA §87",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "as-03",
        descripcion:
          "Sifones en todos los artefactos (WC, lavamanos, tina, lavaplatos). Cierre hídrico ≥ 50mm",
        referencia: "RIDAA §78 / NCh 1105",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "as-04",
        descripcion:
          "Prueba de humo o bola de hule: verificar estanqueidad antes de cubrir red. 0 fugas.",
        referencia: "RIDAA §97",
        criticidad: "Crítico",
        estado: "Pendiente",
        foto_requerida: true,
      },
      {
        id: "as-05",
        descripcion:
          "Pendiente de piso de recintos húmedos hacia sumidero ≥ 1.5%",
        referencia: "Plano Arquitectura",
        criticidad: "Importante",
        estado: "Pendiente",
      },
      {
        id: "as-06",
        descripcion:
          "Empalme a red pública autorizado por empresa sanitaria (certificado de empalme)",
        referencia: "RIDAA §100 / SISS",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
    ],
  },

  {
    id: "ito-10",
    etapa: "Instalaciones",
    titulo: "Protocolo Instalación Eléctrica",
    descripcion:
      "Verificación de tablero, circuitos y puesta a tierra según RIC SEC. Antes de estucar o tapar.",
    icon_key: "zap",
    duracion_estimada: "2 horas",
    responsible: "ITO + Inspector SEC",
    items: [
      {
        id: "el-01",
        descripcion:
          "Calibre de conductores conforme a plano eléctrico (mínimo 2.5mm² circuitos de enchufes; 1.5mm² iluminación)",
        referencia: "Pliegos RIC SEC N°01 al N°19",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "el-02",
        descripcion:
          "Tablero general con disyuntor diferencial de 30mA en todos los circuitos de baños, cocina y exterior",
        referencia: "RIC N°4 Art. 9.3.5",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "el-03",
        descripcion:
          "Puesta a tierra: resistencia de tierra medida ≤ 25 Ω (idealmente ≤ 5 Ω)",
        referencia: "RIC N°4 Art. 14.2",
        criticidad: "Crítico",
        estado: "Pendiente",
        foto_requerida: true,
      },
      {
        id: "el-04",
        descripcion:
          "Caída de tensión total ≤ 6% (troncal ≤ 3% + circuito ≤ 3%)",
        referencia: "RIC N°4 Art. 8.4",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "el-05",
        descripcion:
          "Canalización en conduit (caño) para todo embutido en hormigón o muro. Prohibido conductor directo en hormigón.",
        referencia: "RIC N°4 Art. 12.5",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "el-06",
        descripcion:
          "Cada circuito identificado en tablero con etiqueta permanente",
        referencia: "RIC N°4 Art. 10.2",
        criticidad: "Importante",
        estado: "Pendiente",
      },
      {
        id: "el-07",
        descripcion:
          "Protocolo SEC entregado: certificado de instalación eléctrica domiciliaria firmado por instalador autorizado",
        referencia: "RIC Formulario Inscripción",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
    ],
  },

  // ══════════════════════ TERMINACIONES ════════════════════════════════════

  {
    id: "ito-11",
    etapa: "Terminaciones",
    titulo: "Control de Estucos y Revoques",
    descripcion:
      "Verificación de adherencia, plomada, nivel y espesor de estucos exteriores e interiores.",
    icon_key: "paintbrush",
    duracion_estimada: "1 hora",
    responsible: "ITO + Maestro",
    items: [
      {
        id: "te-01",
        descripcion:
          "Superficie base limpia de polvo, grasa y pinturas sueltas. Humedecida antes de aplicar estuco.",
        referencia: "Especificaciones técnicas",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "te-02",
        descripcion:
          "Aplomado con regla de 2m: variación máx. ±3mm en 2m lineal",
        referencia: "NCh 2123 / Especif.",
        criticidad: "Crítico",
        estado: "Pendiente",
        foto_requerida: true,
      },
      {
        id: "te-03",
        descripcion:
          "Espesor de estuco: 15-20mm interior (2 capas); 20-25mm exterior (revestimiento monocapa)",
        referencia: "Especificaciones técnicas",
        criticidad: "Importante",
        estado: "Pendiente",
      },
      {
        id: "te-04",
        descripcion:
          "Ensayo de adherencia (percusión): sin sonido hueco en >5% del área. Zonas huecas > 0.3 m² → demoler.",
        referencia: "NCh ISO 4624 (adherencia)",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "te-05",
        descripcion:
          "Filete perimetral y escuadras de vanos perfectamente alineados (nivel óptico o nivel de burbuja largo)",
        referencia: "Especificaciones técnicas",
        criticidad: "Importante",
        estado: "Pendiente",
      },
      {
        id: "te-06",
        descripcion:
          "Pintura de base (sello/fijador) aplicada uniformemente antes de pintura de terminación",
        referencia: "Especificaciones / Fabricante",
        criticidad: "Importante",
        estado: "Pendiente",
      },
    ],
  },

  {
    id: "ito-12",
    etapa: "Terminaciones",
    titulo: "Control de Cerámica y Porcelanato",
    descripcion:
      "Verificación de colocación, adherencia y rejuntado de cerámicos en pisos y muros.",
    icon_key: "grid",
    duracion_estimada: "1 hora",
    responsible: "ITO",
    items: [
      {
        id: "ce-01",
        descripcion:
          "Superficie de apoyo plana: variación máx. 3mm bajo regla de 2m antes de colocar adhesivo",
        referencia: "NCh 2640 (mortero adhesivo)",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "ce-02",
        descripcion:
          "Adhesivo aplicado con llana dentada del tamaño adecuado al formato de pieza (> 30×30: llana T10)",
        referencia: "Fabricante adhesivo (MAPEI/Weber)",
        criticidad: "Importante",
        estado: "Pendiente",
      },
      {
        id: "ce-03",
        descripcion:
          "Cobertura de adhesivo en reverso de pieza ≥ 85% (verificar al levantar pieza colocada)",
        referencia: "ISO 13007-1 (adhesivos)",
        criticidad: "Crítico",
        estado: "Pendiente",
        foto_requerida: true,
      },
      {
        id: "ce-04",
        descripcion:
          "Juntas de dilatación ≥ 6mm cada 9m² en pisos (o borde de paño). Usar sellar de poliuretano, no mortero.",
        referencia: "NCh 2640 / ISO 13007",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "ce-05",
        descripcion:
          "Rejuntado: 48h post-colocación mínimo. Grosor uniforme, sin huecos ni grietas.",
        referencia: "Fabricante fragua",
        criticidad: "Importante",
        estado: "Pendiente",
      },
      {
        id: "ce-06",
        descripcion:
          "Prueba de percusión: sin sonido hueco. Zona hueca > 20 cm² → reposición.",
        referencia: "NCh 2640",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
    ],
  },

  // ══════════════════════ RECEPCIÓN FINAL ══════════════════════════════════

  {
    id: "ito-13",
    etapa: "Recepción Final",
    titulo: "Inspección Previa a Recepción Municipal",
    descripcion:
      "Lista de verificación final antes de solicitar Recepción Final de Obras a la Dirección de Obras Municipales (DOM).",
    icon_key: "check-circle",
    duracion_estimada: "4-8 horas",
    responsible: "ITO + Profesional Responsable",
    items: [
      {
        id: "rf-01",
        descripcion:
          "Certificado de Instalación Eléctrica (CIE) emitido por SEC entregado al propietario",
        referencia: "Ley General de Servicios Eléctricos",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "rf-02",
        descripcion:
          "Empalme sanitario ejecutado y certificado de la empresa sanitaria disponible",
        referencia: "RIDAA / SISS",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "rf-03",
        descripcion:
          "Ensayos de hormigón (probetas 28 días) con resultados ≥ f'c en todos los elementos",
        referencia: "NCh 170 / NCh 1564",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "rf-04",
        descripcion:
          "Libro de Obra cerrado y firmado por profesional responsable e ITO. Sin observaciones pendientes.",
        referencia: "LGUC Art. 144",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "rf-05",
        descripcion:
          "Manual de Uso y Mantención entregado al propietario (sistemas, garantías, periodicidad de mantención)",
        referencia: "Ley 21.442:2022 (Copropiedad)",
        criticidad: "Importante",
        estado: "Pendiente",
      },
      {
        id: "rf-06",
        descripcion:
          "Planos As-Built (conforme a obra) firmados y disponibles para archivo DOM",
        referencia: "OGUC Art. 5.1.7",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "rf-07",
        descripcion:
          "Área construida conforme a permiso de edificación (tolerancia DOM: ±1% o ±5m²)",
        referencia: "OGUC Art. 5.1.2",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "rf-08",
        descripcion:
          "Accesibilidad universal implementada según proyecto (rampas ≤ 8%, pasamanos, señalética)",
        referencia: "Ley 20.422 + OGUC 4.1.7",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "rf-09",
        descripcion:
          "Extintores colocados y con carga vigente (1 × piso mínimo, ubicación señalizada)",
        referencia: "DS 594 + OGUC Cap 4.3",
        criticidad: "Crítico",
        estado: "Pendiente",
      },
      {
        id: "rf-10",
        descripcion:
          "Garantías de subcontratos recopiladas: instalación eléctrica, sanitaria, cubierta (mínimo 1 año)",
        referencia: "CC Art. 2003 (vicios ocultos)",
        criticidad: "Importante",
        estado: "Pendiente",
      },
    ],
  },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

export function getProtocolosByEtapa(etapa: EtapaObra): ProtocoloITO[] {
  return PROTOCOLOS_ITO.filter((p) => p.etapa === etapa);
}

export function getItemsCriticos(protocolo: ProtocoloITO): ItemChecklist[] {
  return protocolo.items.filter((i) => i.criticidad === "Crítico");
}

export function calcularAvance(protocolo: ProtocoloITO): number {
  const total = protocolo.items.length;
  const aprobados = protocolo.items.filter(
    (i) => i.estado === "Aprobado" || i.estado === "N/A",
  ).length;
  return total > 0 ? Math.round((aprobados / total) * 100) : 0;
}

export const ETAPAS_OBRA: EtapaObra[] = [
  "Obras Previas",
  "Fundaciones",
  "Obra Gruesa",
  "Cubierta",
  "Instalaciones",
  "Terminaciones",
  "Recepción Final",
];
