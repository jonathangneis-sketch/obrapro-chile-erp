/**
 * Planilla Eléctrica SEC — Schema de dominio (Fase 1: Fundamentos).
 *
 * Documento formal por proyecto que agrupa tableros, alimentadores, sistema
 * de tierras y cargas especiales (IRVE/Solar FV) de una instalación
 * eléctrica, con miras a generar Memoria Técnica + diagrama unilineal
 * exigibles por SEC según el tipo de licencia (ver `secLicenseTypes.ts`).
 *
 * Fuente: docs/ARQUITECTURA_PLANILLA_ELECTRICA_SEC.md §2.2, con ajustes:
 *   - Colección movida a raíz `proyectos/{proyectoId}/planillas_electricas/`
 *     (el diseño original ya proponía esto — es el patrón canónico según
 *     DATA_MODEL.md: `proyectos/{id}` vive en raíz, no bajo
 *     `organizaciones/{orgId}/proyectos/...` — ese path anidado es deuda
 *     técnica documentada (D4), no el patrón a seguir para colecciones
 *     nuevas).
 *   - `organizationId` se resuelve desde los claims del usuario autenticado
 *     (`getSecurityContext`, mismo mecanismo que `base.ts`), nunca desde
 *     input de UI — Firestore Rules son la barrera real, no el repositorio.
 *
 * Los tipos de auditoría (`TableroAuditResult`, `CircuitAuditResult`,
 * `AlimentadorResult`) se reusan tal cual del motor existente
 * (`@/lib/engines/electric`) — Fase 1 no crea motores nuevos, solo el
 * contenedor de datos donde vivirán sus resultados a partir de Fase 2.
 */

import type {
  TableroAuditResult,
  CircuitAuditResult,
  AlimentadorResult,
  RICType,
  TipoEdificio,
} from "@/lib/engines/electric";
import type { SECLicenseType } from "./secLicenseTypes";

export type PlanillaEstado =
  | "borrador"
  | "completada"
  | "en_revision"
  | "aprobada"
  | "rechazada";

export interface PlanillaHeader {
  // ── Datos del titular ────────────────────────────────────────────────────
  nombreTitular: string;
  /** Formato: 12.345.678-9 — validar con @/lib/security/rut antes de guardar. */
  rutTitular: string;
  direccionInstalacion: string;
  comuna: string;
  region: string;

  // ── Datos del instalador ─────────────────────────────────────────────────
  nombreInstalador: string;
  rutInstalador: string;
  /** Número de inscripción SEC (clase A/B/C/D según licencia instalador). */
  numeroInstaladorSEC: string;
  emailInstalador: string;
  telefonoInstalador: string;

  // ── Datos de la instalación ──────────────────────────────────────────────
  tipoPropiedad: "propia" | "arrendada" | "comodato";
  /**
   * Determina el factor de demanda RIC N°3 Tabla 3.1 aplicado por
   * `ElectricalEngine.calculateFeeder` a cada alimentador — se quedó fuera
   * de la Fase 1 por error (el schema del diseño original sí lo traía) y
   * se corrige acá, en Fase 2, al conectar el motor unificado.
   */
  tipoEdificio: TipoEdificio;
  destinoInstalacion: string;
  numeroPisos: number;
  superficieM2: number;
  /** Calculada desde tableros — no editable directo por el usuario. */
  potenciaInstaladaKw: number;
  /** Con factor de demanda aplicado — no editable directo por el usuario. */
  potenciaDemandadaKw: number;

  // ── Datos de conexión ────────────────────────────────────────────────────
  tipoEmpalme: "monofasico" | "trifasico";
  alimentacion: "aerea" | "subterranea";
  /** ej: "CGE", "Enel", "Chilquinta", "Saesa" — sin catálogo cerrado (varía por comuna). */
  empresaDistribuidora: string;
  numeroMedidor?: string;
  puntoConexion?: string;

  // ── Referencias ──────────────────────────────────────────────────────────
  permisoEdificacion?: string;
  fechaPermiso?: string;
}

export interface DiferencialSEC {
  id: string;
  capacidadAmp: number;
  sensibilidadMa: 30 | 300;
  /** IDs de CircuitoSEC protegidos por este diferencial. */
  circuitosAsignados: string[];
}

export interface CircuitoSEC {
  /** Clave estable de React — no persiste como identidad de negocio. */
  _lid: string;
  id: string;

  nombre: string;
  tipoCircuito: RICType;

  // ── Entradas ──────────────────────────────────────────────────────────────
  potenciaWatts: number;
  cantidadCentros: number;
  ubicacion: "INTERIOR" | "EXTERIOR" | "BNUP";
  fases: 1 | 3;
  longitudTrayectoM: number;

  // ── Resultado del cálculo (se completa en Fase 2, motor unificado) ────────
  seccionConductorMm2: number;
  tipoConductor: string;
  disyuntorAmp: number;
  proteccionDiferencial?: {
    si: number;
    capacidadAmp: number;
  };
  canalizacionId: string;
  diametroDuctoNominal: string;
  ocupacionDuctoPct: number;
  conductorTierraMm2: number;

  caidaTensionPct: number;
  caidaTensionCumple: boolean;

  /** null hasta que el motor unificado (Fase 2) calcule el circuito. */
  auditResult: CircuitAuditResult | null;
}

export interface TableroSEC {
  id: string;
  nombre: string;
  ubicacion: string;
  tipoTablero: "general" | "secundario" | "subalimentador" | "area";
  fases: 1 | 3;
  tensionNominal: 220 | 380;
  ipRating: string;

  circuitos: CircuitoSEC[];

  // ── Resumen (calculado — Fase 2) ────────────────────────────────────────
  potenciaTotalWatts: number;
  potenciaDemandadaWatts: number;
  corrienteDisenoAmp: number;
  disyuntorGeneralAmp: number;
  canalizacionAlimentador: string;
  areaDuctoMm2: number;

  diferenciales: DiferencialSEC[];

  /** null hasta que el motor unificado (Fase 2) audite el tablero. */
  auditResult: TableroAuditResult | null;
}

export interface AlimentadorSEC {
  id: string;
  nombre: string;
  origen: string;
  destino: string;
  longitudM: number;
  fases: 1 | 3;
  tensionNominal: 220 | 380;
  /** °C ambiente en el trayecto — afecta el factor de corrección f_t (RIC N°4 Tabla 4.2). */
  temperaturaAmbC: number;
  /** N° de conductores activos agrupados en el mismo ducto — afecta f_n (RIC N°4 Tabla 4.3). */
  numCondDucto: number;

  // ── Resultado del cálculo (Fase 2) ─────────────────────────────────────
  potenciaTotalW: number;
  factorDemanda: number;
  potenciaDemandadaW: number;
  corrienteDisenoAmp: number;
  seccionConductorMm2: number;
  tipoConductor: string;
  disyuntorAmp: number;
  canalizacionTipo: string;
  caidaTensionPct: number;
  caidaTensionCumple: boolean;
  factorTemperatura: number;
  factorAgrupamiento: number;
  izCorregidaA: number;

  auditResult: AlimentadorResult | null;
}

export interface SistemaTierrasSEC {
  tipoSistema: "TT" | "TN-S" | "TN-C-S" | "IT";
  /** RIC N°6 — objetivo habitual ≤ 20Ω salvo cálculo específico distinto. */
  resistenciaDisenioOhm: number;
  tipoElectrodo: "varilla" | "placa" | "malla" | "pozo";
  numeroElectrodos: number;
  longitudElectrodoM: number;
  /** Medida in situ o estimada por tabla de suelo. */
  resistividadTerrenoOhmM: number;

  // ── Resultado del cálculo (motor de tierras — Fase 2) ───────────────────
  resistenciaCalculadaOhm: number;
  cumpleResistencia: boolean;

  conductorProteccionMm2: number;
  conductorEquipotencialMm2: number;
  barraTierraNombre: string;
}

export type TipoCargaEspecial =
  | "IRVE"
  | "FV_SOLAR"
  | "BATERIAS"
  | "GRUPO_ELECTROGENO"
  | "UPS"
  | "HVAC_INDUSTRIAL";

export interface CargaEspecialSEC {
  id: string;
  tipo: TipoCargaEspecial;
  potenciaKw: number;
  tension: 220 | 380;
  fases: 1 | 3;

  /** Solo si tipo === "IRVE". Normativa exacta pendiente — ver secLicenseTypes.ts. */
  irve?: {
    numeroPuntosCarga: number;
    potenciaPuntoKw: number;
    tipoConector: "tipo1" | "tipo2" | "chademo" | "ccs";
    modoCarga: 1 | 2 | 3 | 4;
  };

  /** Solo si tipo === "FV_SOLAR". RIC N°18 (+ RIC N°13 si inyecta a red). */
  solarFV?: {
    potenciaInstaladaKwp: number;
    numeroPaneles: number;
    potenciaPanelW: number;
    inversores: {
      potenciaKva: number;
      eficienciaPct: number;
    }[];
    tipoRed: "monofasica" | "trifasica";
    /** true = acogido a Ley 20.571 / DS N°244/2021 (Net Billing). */
    netBilling: boolean;
  };
}

export interface DocumentoAdjuntoSEC {
  id: string;
  tipo:
    | "diagrama_unilineal"
    | "plano_ubicacion"
    | "diagrama_terreno"
    | "fotografia"
    | "memoria_pdf";
  nombre: string;
  /** URL de Firebase Storage. */
  storageUrl: string;
  uploadedAt: string;
  uploadedBy: string;
}

export interface PlanillaElectricaSEC {
  id: string;
  proyectoId: string;
  /** Resuelto desde los claims del usuario autenticado — nunca desde input de UI. */
  organizationId: string;

  header: PlanillaHeader;

  licenseType: SECLicenseType;
  /** Incremental — control de cambios, igual criterio que IngenieriaRepository. */
  version: number;

  tableros: TableroSEC[];
  alimentadores: AlimentadorSEC[];
  tierra: SistemaTierrasSEC;
  cargasEspeciales: CargaEspecialSEC[];
  documentos: DocumentoAdjuntoSEC[];

  createdAt: string;
  updatedAt: string;
  createdBy: string;
  estado: PlanillaEstado;
  notas?: string;
}

// ─────────────────────────────────────────────────────────────────────────
// Fábricas de valores por defecto — usadas por el repositorio y el store
// para crear una planilla nueva sin dejar campos numéricos en `undefined`.
// ─────────────────────────────────────────────────────────────────────────

export function crearHeaderVacio(): PlanillaHeader {
  return {
    nombreTitular: "",
    rutTitular: "",
    direccionInstalacion: "",
    comuna: "",
    region: "",
    nombreInstalador: "",
    rutInstalador: "",
    numeroInstaladorSEC: "",
    emailInstalador: "",
    telefonoInstalador: "",
    tipoPropiedad: "propia",
    tipoEdificio: "VIVIENDA",
    destinoInstalacion: "",
    numeroPisos: 1,
    superficieM2: 0,
    potenciaInstaladaKw: 0,
    potenciaDemandadaKw: 0,
    tipoEmpalme: "monofasico",
    alimentacion: "aerea",
    empresaDistribuidora: "",
  };
}

export function crearTierraVacia(): SistemaTierrasSEC {
  return {
    tipoSistema: "TT",
    resistenciaDisenioOhm: 20,
    tipoElectrodo: "varilla",
    numeroElectrodos: 1,
    longitudElectrodoM: 2.4,
    resistividadTerrenoOhmM: 100,
    resistenciaCalculadaOhm: 0,
    cumpleResistencia: false,
    conductorProteccionMm2: 0,
    conductorEquipotencialMm2: 0,
    barraTierraNombre: "",
  };
}
