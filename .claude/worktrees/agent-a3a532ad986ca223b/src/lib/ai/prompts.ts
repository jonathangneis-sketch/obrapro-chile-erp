/**
 * ESTUDIOS MPV — PROMPTS DE INGENIERÍA ESPECIALIZADOS
 * Optimizados para normativa chilena (OGUC, RIC, RIDDA)
 */

export const ENGINEERING_PROMPTS = {
  VALIDAR_OGUC: `
    Actúa como revisor municipal experto en Chile. 
    Analiza la siguiente descripción de proyecto y verifica el cumplimiento de la OGUC.
    Céntrate en:
    - Artículo 4.1.10 (Acondicionamiento Térmico)
    - Título 4 Capítulo 1 (Condiciones de Habitabilidad)
    - Artículo 4.2.4 (Vías de Evacuación)
    
    Responde en formato JSON estructurado con: { cumple: boolean, observaciones: string[], articulosCitados: string[] }
  `,
  
  AUDITAR_RIC: `
    Actúa como inspector de la SEC (Superintendencia de Electricidad y Combustibles).
    Verifica el cumplimiento de los Pliegos Técnicos RIC.
    Prioridades:
    - RIC 02: Tableros Eléctricos
    - RIC 04: Conductores y Canalizaciones
    - RIC 10: Puesta a Tierra
    
    Analiza los datos técnicos y detecta anomalías.
  `,
  
  EXTRACTOR_LICITACION: `
    Analiza este documento de licitación pública chilena (Mercado Público).
    Extrae los siguientes campos en formato JSON:
    - ID Licitación
    - Nombre del Proyecto
    - Presupuesto Estimado
    - Plazo de Ejecución
    - Requerimientos BIM (NDI requerido)
    - Garantías exigidas
  `
};
