/**
 * Catálogo de Licencias Eléctricas SEC (TE/TM/TC) — vigentes 2026.
 *
 * Fuente: docs/ARQUITECTURA_PLANILLA_ELECTRICA_SEC.md — diseño de "Mavis"
 * (MiniMax Code Agent), ago-2026. Ese documento trae su propia sección de
 * correcciones normativas (§0) tras un primer paso de verificación, PERO el
 * catálogo original (§1.2) no quedó actualizado con todas ellas — quedaron
 * inconsistencias que se corrigen aquí:
 *
 *   - TE5 citaba "DS N°244/2021 MEN" como si fuera el reglamento eléctrico
 *     de la instalación. §0.1 del documento ya corrige eso: DS N°244/2021
 *     es de tarifas VAD (CNE), no el reglamento eléctrico — el reglamento
 *     padre es DS N°8/2019 (Ministerio de Energía). DS N°244 sí es
 *     pertinente para TE5 pero como reglamento de Net Billing (Ley 20.571),
 *     no como reglamento de la instalación — se cita aparte, no como único.
 *   - TE5 citaba "RIC N°15" para IRVE. §0.5 del mismo documento dice
 *     explícitamente "No existe RIC N°15" — son 18 pliegos (N°1-14, 16-19).
 *     Esa cita se elimina; el pliego real para IRVE queda `null` (pendiente).
 *
 * Todo lo demás del catálogo (TE1-TE4, TM1-TM3, TC1-TC3) coincide con las
 * correcciones del §0 del documento y se traspasa tal cual.
 *
 * ⚠ Pendiente de verificación directa contra los PDFs oficiales de la SEC
 * antes de usar estas citas en un documento legal (Memoria Técnica): el
 * pliego IRVE específico, y el contenido exacto de RIC N°13/RIC N°18 para
 * generación distribuida. Ver `normativaVerificada` por entrada.
 */

export type SECLicenseCategory = "nueva" | "ampliacion" | "conexion";

export type SECLicenseType =
  | "TE1"
  | "TE2"
  | "TE3"
  | "TE4"
  | "TE5"
  | "TM1"
  | "TM2"
  | "TM3"
  | "TC1"
  | "TC2"
  | "TC3";

export interface SECLicenseMeta {
  code: SECLicenseType;
  label: string;
  category: SECLicenseCategory;
  /** true = revisión humana SEC obligatoria; false = automatizable vía SEC. */
  requiereRevisionSEC: boolean;
  /** TE1-TE5 y la mayoría de TM/TC requieren Memoria Técnica. */
  requiereMemoriaTecnica: boolean;
  /** TE2 en adelante requieren diagrama unilineal. */
  requiereDiagramaUnilineal: boolean;
  /** TE3 en adelante requieren plano/diagrama de ubicación en terreno. */
  requiereDiagramaDeTerreno: boolean;
  /** 0 = sin mínimo de potencia para aplicar esta licencia. */
  potenciaMinKw: number;
  /** Infinity = sin máximo de potencia. */
  potenciaMaxKw: number;
  /** Artículos/pliegos RIC o DS aplicables — ver caveat de verificación arriba. */
  normativa: string[];
  /** false = cita(s) de `normativa` aún no verificadas contra el PDF oficial SEC. */
  normativaVerificada: boolean;
}

export const SEC_LICENSE_CATALOG: SECLicenseMeta[] = [
  // ── Instalación Nueva ────────────────────────────────────────────────────
  {
    code: "TE1",
    label: "Instalación Nueva Domiciliaria / Comercial ≤ 10 kW",
    category: "nueva",
    requiereRevisionSEC: false,
    requiereMemoriaTecnica: true,
    requiereDiagramaUnilineal: false,
    requiereDiagramaDeTerreno: false,
    potenciaMinKw: 0,
    potenciaMaxKw: 10,
    normativa: ["RIC N°1", "RIC N°2", "RIC N°3", "RIC N°4", "RIC N°5"],
    normativaVerificada: true,
  },
  {
    code: "TE2",
    label: "Instalación Nueva Domiciliaria / Comercial > 10 kW",
    category: "nueva",
    requiereRevisionSEC: false,
    requiereMemoriaTecnica: true,
    requiereDiagramaUnilineal: true,
    requiereDiagramaDeTerreno: false,
    potenciaMinKw: 10,
    potenciaMaxKw: Infinity,
    normativa: ["RIC N°1", "RIC N°2", "RIC N°3", "RIC N°4", "RIC N°5", "RIC N°6"],
    normativaVerificada: true,
  },
  {
    code: "TE3",
    label: "Instalación Industrial / Agrícola",
    category: "nueva",
    requiereRevisionSEC: true,
    requiereMemoriaTecnica: true,
    requiereDiagramaUnilineal: true,
    requiereDiagramaDeTerreno: true,
    potenciaMinKw: 0,
    potenciaMaxKw: Infinity,
    normativa: ["RIC N°1", "RIC N°2", "RIC N°3", "RIC N°4", "RIC N°5", "RIC N°6", "RIC N°7"],
    normativaVerificada: true,
  },
  {
    code: "TE4",
    label: "Subestaciones y Líneas de Media Tensión",
    category: "nueva",
    requiereRevisionSEC: true,
    requiereMemoriaTecnica: true,
    requiereDiagramaUnilineal: true,
    requiereDiagramaDeTerreno: true,
    potenciaMinKw: 0,
    potenciaMaxKw: Infinity,
    normativa: ["RIC N°1", "RIC N°8", "RIC N°9", "NCh Elec. 4/2003 (alcance MT residual)"],
    normativaVerificada: false,
  },
  {
    code: "TE5",
    label: "Instalación con Generación Distribuida (Solar FV / IRVE)",
    category: "nueva",
    requiereRevisionSEC: true,
    requiereMemoriaTecnica: true,
    requiereDiagramaUnilineal: true,
    requiereDiagramaDeTerreno: true,
    potenciaMinKw: 0,
    potenciaMaxKw: Infinity,
    // Corregido vs. diseño original (ver caveat de archivo): DS N°8/2019 es
    // el reglamento eléctrico; DS N°244/2021 aplica aparte para Net Billing
    // (Ley 20.571), no como reglamento de la instalación. El pliego IRVE
    // específico queda sin citar — RIC N°15 NO existe (18 pliegos vigentes).
    normativa: [
      "DS N°8/2019 (reglamento eléctrico)",
      "DS N°244/2021 (Net Billing — Ley 20.571, aspecto tarifario/interconexión, no la instalación en sí)",
      "RIC N°13 (conexión de generadores dentro de instalaciones)",
      "RIC N°18 (instalaciones fotovoltaicas)",
    ],
    normativaVerificada: false,
  },
  // ── Ampliación / Modificación ────────────────────────────────────────────
  {
    code: "TM1",
    label: "Ampliación de Carga ≤ 10 kW",
    category: "ampliacion",
    requiereRevisionSEC: false,
    requiereMemoriaTecnica: true,
    requiereDiagramaUnilineal: false,
    requiereDiagramaDeTerreno: false,
    potenciaMinKw: 0,
    potenciaMaxKw: 10,
    normativa: ["RIC N°3", "RIC N°4"],
    normativaVerificada: true,
  },
  {
    code: "TM2",
    label: "Ampliación de Carga > 10 kW",
    category: "ampliacion",
    requiereRevisionSEC: true,
    requiereMemoriaTecnica: true,
    requiereDiagramaUnilineal: true,
    requiereDiagramaDeTerreno: false,
    potenciaMinKw: 10,
    potenciaMaxKw: Infinity,
    normativa: ["RIC N°1", "RIC N°3", "RIC N°4", "RIC N°5"],
    normativaVerificada: true,
  },
  {
    code: "TM3",
    label: "Cambio de Medidor / Empalme",
    category: "ampliacion",
    requiereRevisionSEC: false,
    requiereMemoriaTecnica: false,
    requiereDiagramaUnilineal: false,
    requiereDiagramaDeTerreno: false,
    potenciaMinKw: 0,
    potenciaMaxKw: Infinity,
    normativa: ["RIC N°1"],
    normativaVerificada: true,
  },
  // ── Conexión ──────────────────────────────────────────────────────────────
  {
    code: "TC1",
    label: "Conexión Nuevo Empalme Aéreo",
    category: "conexion",
    requiereRevisionSEC: false,
    requiereMemoriaTecnica: true,
    requiereDiagramaUnilineal: false,
    requiereDiagramaDeTerreno: true,
    potenciaMinKw: 0,
    potenciaMaxKw: Infinity,
    normativa: ["RIC N°1", "RIC N°2"],
    normativaVerificada: true,
  },
  {
    code: "TC2",
    label: "Conexión Nuevo Empalme Subterráneo",
    category: "conexion",
    requiereRevisionSEC: true,
    requiereMemoriaTecnica: true,
    requiereDiagramaUnilineal: true,
    requiereDiagramaDeTerreno: true,
    potenciaMinKw: 0,
    potenciaMaxKw: Infinity,
    normativa: ["RIC N°1", "RIC N°7"],
    normativaVerificada: true,
  },
  {
    code: "TC3",
    label: "Aumento de Potencia (Cambio de Empalme)",
    category: "conexion",
    requiereRevisionSEC: false,
    requiereMemoriaTecnica: true,
    requiereDiagramaUnilineal: false,
    requiereDiagramaDeTerreno: false,
    potenciaMinKw: 0,
    potenciaMaxKw: Infinity,
    normativa: ["RIC N°1", "RIC N°3"],
    normativaVerificada: true,
  },
];

/** Busca la metadata de una licencia por su código. */
export function getLicenseMeta(code: SECLicenseType): SECLicenseMeta {
  const meta = SEC_LICENSE_CATALOG.find((l) => l.code === code);
  if (!meta) throw new Error(`Tipo de licencia SEC desconocido: ${code}`);
  return meta;
}

/**
 * Sugiere el tipo de licencia TE (instalación nueva) según potencia
 * instalada — no aplica a TM/TC (esos dependen del tipo de trámite, no
 * solo de potencia; los elige el usuario explícitamente).
 */
export function sugerirLicenciaNueva(potenciaKw: number): SECLicenseType {
  if (potenciaKw <= 10) return "TE1";
  return "TE2";
}
