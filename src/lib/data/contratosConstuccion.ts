/**
 * contratosConstuccion.ts — ObraPro Chile
 * ═══════════════════════════════════════════════════════════════════════════
 * Modelos, cláusulas y datos de referencia para contratos de construcción.
 *
 * Fuentes:
 *   - CChC Contrato Tipo 2024 (Cámara Chilena de la Construcción)
 *   - Código Civil Chileno Arts. 1999-2003 (contratos de construcción)
 *   - Ley 19.886 y su reglamento (DS 661/2024, que reemplazó al DS 250/2004)
 *   - ChileCubica.com — "Contratos de Construcción" (estructura y categorías)
 *   - MINVU Bases Administrativas Tipo (contratos de vivienda pública)
 *   - UTM 2026: $65.984 CLP (Feb 2026, SII)
 */

// ─── Tipos ───────────────────────────────────────────────────────────────────

export type ModalidadContrato =
  | "Suma Alzada"
  | "Por Administración"
  | "Serie de Precios Unitarios"
  | "Trato Directo"
  | "Subcontrato"
  | "Licitación Pública";

export interface ModeloContrato {
  id: string;
  nombre: string;
  modalidad: ModalidadContrato;
  descripcion: string;
  cuando_usar: string[];
  ventajas: string[];
  desventajas: string[];
  garantias: GarantiaContrato[];
  clausulas_tipo: ClausulaContrato[];
  multas: MultaContrato[];
  variaciones: VariacionObra[];
}

export interface GarantiaContrato {
  tipo: string;
  monto_min: string;
  plazo: string;
  referencia: string;
}

export interface ClausulaContrato {
  numero: string;
  titulo: string;
  contenido: string;
  referencia_legal?: string;
}

export interface MultaContrato {
  tipo: string;
  valor: string;
  tope_maximo: string;
  referencia: string;
}

export interface VariacionObra {
  codigo: string;
  tipo: "Aumento" | "Disminución" | "Obra Extra" | "Partida Nueva";
  descripcion: string;
  procedimiento: string;
  plazo_aprobacion: string;
}

// ─── Modelos de contrato ──────────────────────────────────────────────────────

export const MODELOS_CONTRATO: ModeloContrato[] = [
  // ── SUMA ALZADA ────────────────────────────────────────────────────────────
  {
    id: "ct-01",
    nombre: "Contrato a Suma Alzada con Proyecto Definitivo",
    modalidad: "Suma Alzada",
    descripcion:
      "El contratista se obliga a ejecutar la obra por un precio fijo e invariable, asumiendo todos los riesgos de variación de costos. El mandante entrega el proyecto definitivo (planos + EETT) completo antes de licitación. Es la modalidad más usada en Chile para obras privadas.",
    cuando_usar: [
      "Proyecto definitivo completo y sin cambios previsibles",
      "Plazos superiores a 6 meses con riesgo de inflación conocido",
      "Mandante que prefiere precio fijo sin revisiones continuas",
      "Obras de hasta 50.000 UF de valor",
    ],
    ventajas: [
      "Precio certero para el mandante desde el inicio",
      "Incentivo al contratista a optimizar su proceso constructivo",
      "Menor carga administrativa (sin mediciones mensuales de volumen)",
      "Contrato simple y bien conocido por el mercado chileno",
    ],
    desventajas: [
      "Riesgo de calidad si el contratista busca optimizar materiales",
      "Variaciones de obra complican el contrato base",
      "Si el proyecto tiene errores, hay conflictos de responsabilidad",
      "No apto para obras con alto nivel de incertidumbre geotécnica",
    ],
    garantias: [
      {
        tipo: "Seriedad de Oferta",
        monto_min: "1–3% del presupuesto referencial",
        plazo: "Vigencia hasta adjudicación + 60 días hábiles",
        referencia: "CChC Contrato Tipo §3.1",
      },
      {
        tipo: "Fiel Cumplimiento de Contrato",
        monto_min: "5–10% del monto contratado",
        plazo: "Vigencia hasta Recepción Provisoria + 90 días",
        referencia: "CChC Contrato Tipo §3.2 / Ley 19.886 Art.68",
      },
      {
        tipo: "Correcta Ejecución / Calidad",
        monto_min: "5% del monto contratado",
        plazo: "Vigencia 1 año post-Recepción Final (vicios ocultos)",
        referencia: "CC Art. 2003 N°3 / CChC §3.3",
      },
      {
        tipo: "Anticipo (si aplica)",
        monto_min: "100% del monto anticipado",
        plazo: "Se va liberando en proporción al avance",
        referencia: "CChC Contrato Tipo §4.2",
      },
    ],
    clausulas_tipo: [
      {
        numero: "§1",
        titulo: "Partes y Objeto del Contrato",
        contenido:
          "El MANDANTE encarga y el CONTRATISTA acepta ejecutar la totalidad de las obras descritas en los documentos del contrato por la suma alzada de UF [___], IVA incluido.",
        referencia_legal: "CC Art. 1999",
      },
      {
        numero: "§2",
        titulo: "Documentos del Contrato (orden de prelación)",
        contenido:
          "1° Las Bases Administrativas y Técnicas; 2° Las respuestas a consultas; 3° La oferta del contratista; 4° Los planos definitivos; 5° Las Especificaciones Técnicas; 6° El presente contrato.",
        referencia_legal: "CChC Contrato Tipo §2",
      },
      {
        numero: "§3",
        titulo: "Plazo de Ejecución",
        contenido:
          "El plazo es de [___] días hábiles contados desde la Entrega del Terreno. Sólo se prorrogará por causas de fuerza mayor debidamente documentadas o variaciones aprobadas por el Mandante por escrito.",
        referencia_legal: "CChC §5",
      },
      {
        numero: "§4",
        titulo: "Estado de Pago y Anticipo",
        contenido:
          "Se emitirán Estados de Pago (EDP) mensuales. El Mandante dispondrá de 15 días hábiles para objetar o pagar. Anticipo opcional de hasta 20% contra boleta de garantía.",
        referencia_legal: "CChC §4",
      },
      {
        numero: "§5",
        titulo: "Multa por Atraso",
        contenido:
          "Multa de 0.1% del monto del contrato por cada día hábil de atraso en la fecha de término. Tope máximo: 10% del monto total. Descontable del EDP siguiente.",
        referencia_legal: "CChC §8 / CC Art. 1542",
      },
      {
        numero: "§6",
        titulo: "Variaciones de Obra",
        contenido:
          "Variaciones en ±[15]% del monto total son parte del contrato. Superado este umbral, se suscribe un Addendum con precio y plazo ajustados. Toda variación requiere Orden de Cambio escrita firmada por ambas partes antes de ejecutar.",
        referencia_legal: "CChC §9",
      },
      {
        numero: "§7",
        titulo: "Recepción Provisoria y Final",
        contenido:
          "Recepción Provisoria: al término físico de las obras. Plazo observaciones: 30 días hábiles. Recepción Final: una vez subsanadas observaciones y obtenida Recepción Municipal (si aplica). Retención: 5% EDP hasta Recepción Final.",
        referencia_legal: "CChC §11 / LGUC Art. 144",
      },
      {
        numero: "§8",
        titulo: "Seguridad y Subcontratistas",
        contenido:
          "El contratista es responsable solidario del cumplimiento de DS N°594 y Ley 16.744 en toda la obra, incluyendo subcontratistas. Debe entregar nómina de subcontratistas y verificar su inscripción en Mutual.",
        referencia_legal: "DS 76/2007 / Ley 20.123",
      },
    ],
    multas: [
      {
        tipo: "Atraso en entrega de obra",
        valor: "0.1% del monto contrato × día hábil",
        tope_maximo: "10% del monto contratado",
        referencia: "CChC §8.1",
      },
      {
        tipo: "Incumplimiento de seguridad (accidente grave)",
        valor: "50–200 UTM según gravedad",
        tope_maximo: "Sin tope (vía judicial)",
        referencia: "Ley 16.744 / DS 44",
      },
      {
        tipo: "Atraso en subsanar observaciones (post-provisoria)",
        valor: "0.05% del monto × día hábil",
        tope_maximo: "5% del monto",
        referencia: "CChC §11.3",
      },
    ],
    variaciones: [
      {
        codigo: "VO-1",
        tipo: "Obra Extra",
        descripcion:
          "Trabajos no contemplados en el proyecto original que el Mandante decide incorporar durante la ejecución.",
        procedimiento:
          "1. Solicitud escrita del Mandante/ITO → 2. Presupuesto del Contratista en 5 días hábiles → 3. Aprobación escrita → 4. Orden de Trabajo.",
        plazo_aprobacion:
          "5 días hábiles para presupuesto + 5 días para aprobación",
      },
      {
        codigo: "VO-2",
        tipo: "Aumento",
        descripcion:
          "Aumento de volumen o alcance de partidas existentes en el contrato.",
        procedimiento:
          "Misma Orden de Cambio. Precio unitario de la partida del contrato base × volumen adicional.",
        plazo_aprobacion: "3 días hábiles",
      },
      {
        codigo: "VO-3",
        tipo: "Disminución",
        descripcion:
          "Reducción de volumen o eliminación de partidas del alcance original.",
        procedimiento:
          "Orden de Cambio con deducción proporcional al precio unitario de contrato.",
        plazo_aprobacion: "3 días hábiles",
      },
      {
        codigo: "VO-4",
        tipo: "Partida Nueva",
        descripcion:
          "Trabajo de una especialidad o tipo de obra no listada en el itemizado del contrato.",
        procedimiento:
          "Análisis de Precio Unitario (APU) presentado por Contratista + negociación + Addendum.",
        plazo_aprobacion: "10 días hábiles",
      },
    ],
  },

  // ── ADMINISTRACIÓN DELEGADA ────────────────────────────────────────────────
  {
    id: "ct-02",
    nombre: "Contrato por Administración Delegada (Cost + Fee)",
    modalidad: "Por Administración",
    descripcion:
      "El mandante paga los costos directos reales de la obra (materiales, mano de obra, equipos, subcontratos) más un honorario fijo o porcentual al Administrador Delegado. El riesgo de costo es del mandante. Requiere un Presupuesto Techo (Upset Price) acordado.",
    cuando_usar: [
      "Obras de remodelación donde el alcance no está definido con precisión",
      "Proyectos de urgencia donde no hay tiempo para licitación",
      "Construcción donde el mandante quiere control directo de calidad de materiales",
      "Obra con alto componente de imprevistos geotécnicos",
    ],
    ventajas: [
      "Máxima transparencia: mandante ve todos los costos",
      "Permite comenzar obra con proyecto incompleto",
      "Facilita cambios sin negociación de precio adicional",
      "Mejor alineación de incentivos para calidad",
    ],
    desventajas: [
      "El mandante asume el riesgo de sobrecostos",
      "Requiere ITO activa y control administrativo permanente",
      "Puede generar desacuerdos en la validación de costos",
      "El Administrador puede tener bajo incentivo en eficiencia (salvo honorario variable)",
    ],
    garantias: [
      {
        tipo: "Fiel Rendición de Cuentas",
        monto_min: "10% del Presupuesto Techo",
        plazo: "Vigencia durante toda la obra + 60 días",
        referencia: "CChC Administración §3",
      },
    ],
    clausulas_tipo: [
      {
        numero: "§1",
        titulo: "Objeto y Modalidad",
        contenido:
          "El Administrador Delegado se obliga a ejecutar y administrar las obras descritas, a costo real más honorario de [___]%. El Mandante pagará directamente o vía reembolso todos los costos directos de obra.",
        referencia_legal: "CC Art. 2116 (mandato)",
      },
      {
        numero: "§2",
        titulo: "Presupuesto Techo (Upset Price)",
        contenido:
          "Las partes acuerdan un Presupuesto Techo de UF [___]. El Administrador alertará con 15 días de anticipación cuando el costo acumulado alcance el 80% del techo. Sin aprobación escrita, no se ejecutarán obras sobre el techo.",
        referencia_legal: "CChC Administración §5",
      },
      {
        numero: "§3",
        titulo: "Rendición de Cuentas",
        contenido:
          "El Administrador emitirá Informes de Avance y Costo mensuales con: i) Facturas/boletas de cada proveedor; ii) Libro de remuneraciones de trabajadores en obra; iii) Fotocopia guías de despacho. Plazo: día 5 del mes siguiente.",
        referencia_legal: "CChC Administración §7",
      },
    ],
    multas: [
      {
        tipo: "Atraso en rendición de cuentas mensual",
        valor: "0.05% del costo acumulado × día hábil",
        tope_maximo: "2% del Presupuesto Techo",
        referencia: "CChC Administración §8",
      },
    ],
    variaciones: [],
  },

  // ── SERIE DE PRECIOS UNITARIOS ──────────────────────────────────────────────
  {
    id: "ct-03",
    nombre: "Contrato a Serie de Precios Unitarios (con medición)",
    modalidad: "Serie de Precios Unitarios",
    descripcion:
      "El contratista oferta precios unitarios por partida. El pago mensual se calcula midiendo el volumen ejecutado × precio unitario. El precio final varía con la cubicación real. Común en obras de ingeniería civil (caminos, vialidad, movimiento de tierras).",
    cuando_usar: [
      "Obras con volúmenes difíciles de predecir: movimientos de tierra, perforaciones",
      "Vialidad, alcantarillado, obras de agua potable",
      "Contratos MOP, SERVIU, municipales donde se exige por ley",
      "Proyectos con cantidades referenciales pero inciertas",
    ],
    ventajas: [
      "El mandante paga exactamente lo ejecutado (no más, no menos)",
      "Incentivo al contratista a producir eficientemente",
      "Flexible ante cambios de alcance sin renegociar precios",
    ],
    desventajas: [
      "Costo final incierto para el mandante",
      "Requiere ITO de medición permanente (cubicaciones mensuales)",
      "Posibles disputas en la medición de partidas",
    ],
    garantias: [
      {
        tipo: "Fiel Cumplimiento",
        monto_min: "5–10% del monto referencial",
        plazo: "Vigencia hasta liquidación del contrato",
        referencia: "Reglamento Ley 19.886 (DS 661/2024) — verificar artículo",
      },
    ],
    clausulas_tipo: [
      {
        numero: "§1",
        titulo: "Precio y Medición",
        contenido:
          "El precio será la suma de los productos de cada precio unitario ofertado por el volumen real ejecutado y medido conjuntamente por ITO y Contratista, al momento de emisión del EDP.",
        referencia_legal: "Reglamento Ley 19.886 (DS 661/2024) — verificar artículo",
      },
      {
        numero: "§2",
        titulo: "Libro de Mediciones",
        contenido:
          "ITO y Contratista llevarán un Libro de Mediciones actualizado mensualmente, firmado por ambas partes. En caso de discrepancia, prevalece la medición del ITO.",
        referencia_legal: "CChC PU §6",
      },
    ],
    multas: [
      {
        tipo: "Atraso en plazo de ejecución",
        valor: "0.05–0.15% monto referencial × día hábil",
        tope_maximo: "10% monto referencial",
        referencia: "Reglamento Ley 19.886 (DS 661/2024) — verificar artículo",
      },
    ],
    variaciones: [],
  },

  // ── SUBCONTRATO ────────────────────────────────────────────────────────────
  {
    id: "ct-04",
    nombre: "Contrato de Subcontratación de Obra Especializada",
    modalidad: "Subcontrato",
    descripcion:
      "El Contratista General cede a un Subcontratista la ejecución de una especialidad (instalaciones eléctricas, sanitarias, climatización, terminaciones, etc.). El Mandante principal mantiene responsabilidad solidaria según Ley 20.123.",
    cuando_usar: [
      "Especialidades que requieren certificación SEC, SISS u otras",
      "Instalación eléctrica, gas, aire acondicionado, ascensores",
      "Terminaciones especializadas: pisos flotantes, ventanas termopanel",
      "Toda obra cuyo valor supere el 20% del contrato general",
    ],
    ventajas: [
      "Acceso a especialistas certificados sin contratarlos directamente",
      "Distribución de riesgo especializado",
      "Cumplimiento de normativa SEC, SISS (instaladores autorizados)",
    ],
    desventajas: [
      "Responsabilidad solidaria del Contratista General ante el Mandante",
      "Coordinación compleja entre contratista principal y subs",
      "El mandante debe verificar cumplimiento DS 76 del contratista",
    ],
    garantias: [
      {
        tipo: "Fiel Cumplimiento Subcontrato",
        monto_min: "5% del monto del subcontrato",
        plazo: "Vigencia durante ejecución + garantía técnica 1 año",
        referencia: "CChC §3 / Ley 20.123",
      },
    ],
    clausulas_tipo: [
      {
        numero: "§1",
        titulo: "Responsabilidad Solidaria",
        contenido:
          "El Contratista General es solidariamente responsable ante el Mandante de la correcta ejecución de los trabajos del Subcontratista, incluyendo el cumplimiento de sus obligaciones laborales y previsionales.",
        referencia_legal: "Ley 20.123 Art. 183-B / DS 76 Art. 3",
      },
      {
        numero: "§2",
        titulo: "Certificaciones Obligatorias",
        contenido:
          "El Subcontratista deberá presentar al Contratista General, antes de iniciar, los certificados de habilitación vigentes: instalador autorizado SEC / gásfiter SEC / fontanero habilitado SISS / técnico MINSAL.",
        referencia_legal: "RIC / RIDAA / Reglamentos SEC",
      },
      {
        numero: "§3",
        titulo: "Plan de Seguridad",
        contenido:
          "El Subcontratista presentará su Programa de Prevención de Riesgos al Contratista General antes del inicio. El Contratista General verificará su cumplimiento durante toda la obra.",
        referencia_legal: "DS 76:2007 / Ley 16.744",
      },
    ],
    multas: [
      {
        tipo: "Incumplimiento de seguridad por subcontratista",
        valor: "Solidaria con el contratista general",
        tope_maximo: "Sin tope (judicial)",
        referencia: "Ley 20.123 / DS 76",
      },
    ],
    variaciones: [],
  },
];

// ─── Datos de referencia UTM 2026 ─────────────────────────────────────────────

export const UTM_2026 = {
  valor_clp: 65_984, // CLP × UTM (Feb 2026, SII)
  fecha: "Febrero 2026",
  fuente: "SII Chile (www.sii.cl)",
  nota: "Actualizar mensualmente desde portal SII",
};

// Umbrales Ley 19.886 en UTM (2026)
export const UMBRALES_LICITACION_2026 = [
  {
    tipo: "Trato Directo",
    rango_utm: "≤ 10 UTM",
    rango_clp: "≤ $659.840",
    descripcion: "Sin formalidad. Cotización directa a proveedor seleccionado.",
  },
  {
    tipo: "Licitación Privada",
    rango_utm: "10–100 UTM",
    rango_clp: "$659.840–$6.598.400",
    descripcion:
      "Mínimo 3 proveedores invitados. Publicar en Mercado Público opcional.",
  },
  {
    tipo: "Licitación Privada Grande",
    rango_utm: "100–1000 UTM",
    rango_clp: "$6.598.400–$65.984.000",
    descripcion:
      "Mínimo 3 proveedores invitados por resolución fundada. Obligatorio Mercado Público.",
  },
  {
    tipo: "Licitación Pública",
    rango_utm: "> 1000 UTM",
    rango_clp: "> $65.984.000",
    descripcion:
      "Obligatorio publicar en Mercado Público con plazo ≥ 10 días hábiles.",
  },
];

// Estado de Pago (EDP) — campos estándar
export const CAMPOS_EDP = [
  {
    orden: 1,
    campo: "Nº EDP",
    descripcion: "Número correlativo del estado de pago",
  },
  { orden: 2, campo: "Período", descripcion: "Mes/año que cubre el avance" },
  {
    orden: 3,
    campo: "Monto Contrato",
    descripcion: "Valor total del contrato (UF)",
  },
  {
    orden: 4,
    campo: "Avance Acumulado Anterior",
    descripcion: "% avance certificado en EDPs anteriores",
  },
  {
    orden: 5,
    campo: "Avance Período",
    descripcion: "% avance verificado por ITO en el período",
  },
  {
    orden: 6,
    campo: "Monto Bruto Período",
    descripcion: "Avance Período × Monto Contrato",
  },
  {
    orden: 7,
    campo: "Retención (5%)",
    descripcion: "Retención hasta Recepción Final",
  },
  {
    orden: 8,
    campo: "Multas y Descuentos",
    descripcion: "Multas por atraso u otros descuentos acordados",
  },
  {
    orden: 9,
    campo: "Anticipo a Recuperar",
    descripcion: "Proporción del anticipo a descontar",
  },
  {
    orden: 10,
    campo: "Monto Neto a Pagar",
    descripcion: "Monto líquido: Bruto - Retención - Multas - Anticipo",
  },
  { orden: 11, campo: "IVA (19%)", descripcion: "Impuesto al Valor Agregado" },
  {
    orden: 12,
    campo: "Total con IVA",
    descripcion: "Monto final a pagar al contratista",
  },
];
