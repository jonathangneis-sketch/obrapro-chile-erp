/**
 * ObraPro Chile — useElectricalState
 *
 * Hook de estado para el módulo de instalaciones eléctricas SEC.
 *
 * Responsabilidades:
 *   - Gestión de filas de circuitos (CRUD + persistencia localStorage)
 *   - Vinculación a proyectos del portafolio
 *   - Sincronización bidireccional con localStorage de proyecto
 *   - Cálculo determinístico (delegado a ElectricalEngine)
 *   - Exposición de resultados calculados (circuitos + resumen + rawAudit)
 *
 * Fuera de este hook (no es su responsabilidad):
 *   - Renderizado JSX
 *   - Generación / exportación de PDFs
 *   - Interacción con Firestore (eso es responsabilidad de projectService)
 */

"use client";

import {
  useState,
  useEffect,
  useCallback,
  useMemo,
  startTransition,
} from "react";
import { ElectricalEngine, RICTableroInput } from "@/lib/engines/electric";
import type {
  FamiliaAislacion,
  MetodoInstalacionRIC,
} from "@/lib/electrico/pliegos";
import {
  etiquetaIcu,
  icuNumerico,
  normalizarProteccion,
  type ProteccionDeclarada,
  type ProteccionGuardada,
} from "@/lib/electrico/protecciones";

// ─── Domain constants ────────────────────────────────────────────────────────

const SYSTEM_VOLTAGE_MONO = 220 as const;
const SYSTEM_VOLTAGE_TRI = 380 as const;
const COPPER_RESISTIVITY = 0.0171 as const; // Ω·mm²/m — cobre a 20°C (estándar RIC)
const DEMAND_THRESHOLD_W = 3000 as const;
const DEMAND_FACTOR_BASE = 1.0 as const;
const DEMAND_FACTOR_EXCESS = 0.35 as const;
/**
 * RIC N°03 5.1.3: cada tramo (alimentador, subalimentador o circuito) ≤ 3 % y
 * total en el punto más desfavorable ≤ 5 %. RIC N°10 5.1.5.2 aplica ese punto
 * a los circuitos finales. Antes el circuito se aceptaba hasta 5 % (el límite
 * total), lo que dejaba sin margen al alimentador; la suma la verifica
 * `verificarCaidaAcumulada` (src/lib/electrico/pliegos/caidaTension.ts).
 */
const MAX_VOLTAGE_DROP_SUPPLY_PCT = 3 as const;
const MAX_VOLTAGE_DROP_CIRCUIT_PCT = 3 as const;

/** Ductos disponibles para selección — RIC N°04 Art. 8 */
export const DUCTO_OPTIONS = [
  { id: "pvc_20", label: "PVC 20mm" },
  { id: "pvc_25", label: "PVC 25mm" },
  { id: "pvc_32", label: "PVC 32mm" },
  { id: "emt_12", label: 'EMT 1/2"' },
  { id: "emt_34", label: 'EMT 3/4"' },
  { id: "emt_1", label: 'EMT 1"' },
] as const;

// ─── Enums ───────────────────────────────────────────────────────────────────

export enum CircuitType {
  Iluminacion = "Iluminación",
  EnchufesNormales = "Enchufes Normales",
  Climatizacion = "Climatización",
  Fuerza = "Fuerza",
  Empalme = "Empalme",
  CircuitoEspecial = "Circuito Especial",
}

export enum ComplianceStatus {
  OK = "OK",
  WARNING = "WARNING",
  CRITICAL = "CRITICAL",
  INCOMPLETE = "INCOMPLETE",
}

// ─── Interfaces ──────────────────────────────────────────────────────────────

export interface ConductorSpec {
  sectionMm2: number;
  breakerLabel: string;
  breakerAmperes: number;
  conductorTipo?: string;
  canalizacionId?: string;
  diferencialLabel?: string;
  /** Marca, modelo, Icu y curva declarados (o la curva por defecto). */
  proteccion?: ProteccionDeclarada;
}

export interface VoltageDropResult {
  deltaV: number;
  dropPct: number;
  maxAllowedPct: number;
  exceeds: boolean;
}

export interface CircuitValidation {
  status: ComplianceStatus;
  alerts: string[];
}

export interface CircuitRow {
  id: string;
  type: CircuitType;
  quantity: string;
  powerW: string;
  lengthM: string;
  /** Fases del circuito: 1 = monofásico 220V, 3 = trifásico 380V */
  phases: 1 | 3;
  /** ID del ducto seleccionado — RIC N°04 Art. 8 */
  ductoId: string;
  /** Cantidad de conductores agrupados en el ducto — factor corrección agrupamiento */
  numConductoresAgrupados: number;

  // Extensiones RIC 18
  ubicacion?: string;
  centrosPort?: string;
  centrosEnch?: string;
  centrosOtros?: string;
  motorHp?: string;
  motorKw?: string;
  motorIn?: string;
  partida?: "Directa" | "Indirecta";
  /** Columna «FASE» del Anexo 18.4 (R, S, T o R-S-T). Vacía = por declarar. */
  faseAsignada?: "R" | "S" | "T" | "R-S-T";
  /** Columna «MOTOR N°» de la figura 18.4.2. Vacía = por declarar. */
  motorNumero?: string;
  /** Columna «TERM.» de la figura 18.4.2. Vacía = por declarar. */
  termico?: string;
  /** Cuadro del Anexo 18.4 elegido por el proyectista (corrige el de oficio). */
  figuraAnexo?: "18.4.1" | "18.4.2" | "18.4.3";

  // Condiciones de instalación (RIC N°04): vacías = valores por defecto del motor.
  /** Temperatura ambiente (°C) para ft, Tabla 4.7. */
  temperaturaAmbC?: string;
  /** Familia de aislación: 70 °C (Tabla 4.4) o 90 °C (Tabla 4.5). */
  familiaAislacion?: FamiliaAislacion;
  /** Método de instalación de las Tablas 4.4/4.5. */
  metodoInstalacion?: MetodoInstalacionRIC;

  // Protección del circuito, declarada por el proyectista (RIC N°18 6.3.15.3).
  protMarca?: string;
  protModelo?: string;
  /** Poder de ruptura Icu (kA). */
  protIcuKA?: string;
  /** Curva de disparo B/C/D; vacía = B en alumbrado, C en el resto. */
  protCurva?: string;

  /**
   * Fila generada por «Proponer circuitos» o «Completar faltantes»: valores
   * ESTIMATIVOS que el profesional debe confirmar. Se limpia al editar
   * potencia, cantidad o largo, o al confirmar la propuesta.
   */
  propuesta?: boolean;
}

export interface CircuitCalculated {
  id: string;
  type: CircuitType;
  quantity: number;
  powerW: number;
  lengthM: number;
  totalPowerW: number;
  currentA: number;
  spec: ConductorSpec;
  voltageDrop: VoltageDropResult | null;
  validation: CircuitValidation;
}

export interface ProjectSummary {
  totalInstalledW: number;
  maxDemandW: number;
  totalCurrentA: number;
  activeAlerts: number;
  criticalAlerts: number;
  overallStatus: ComplianceStatus;
  /** Tensión de sistema: 220V monofásico o 380V trifásico */
  systemVoltage: 220 | 380;
  /** Tipo de sistema: Monofásico o Trifásico */
  systemType: "Monofásico" | "Trifásico";
}

export interface ProjectInfo {
  nombre: string;
  propietario: string;
  profesional: string;
  ubicacion: string;
  rolAvaluo?: string;
  arquitecto?: string;
  comuna?: string;
  destinoEdificacion?: string;
  superficieM2?: number;
  permisoEdificacion?: string;
  profesionalResponsable?: string;
}

// Internal portfolio types

interface PortfolioProject {
  id: string;
  nombre: string;
  tipo: string;
  region: string;
}

interface FilaCargas {
  id: string;
  circuito: string;
  nombre: string;
  uso: string;
  potenciaW: number;
  cantidad: number;
  fp: number;
  fdPercent: number;
  fasesCount: 1 | 3;
  tableroId: string;
}

interface ProjectDetailRecord {
  id: string;
  nombre: string;
  mandante?: string;
  region?: string;
  cuadroCargas: FilaCargas[];
  tableros?: { id: string; nombre: string }[];
  rolAvaluo?: string;
  arquitecto?: string;
  comuna?: string;
  destinoEdificacion?: string;
  superficieM2?: number;
  permisoEdificacion?: string;
  profesionalResponsable?: string;
}

// ─── Conductor specs (RIC 04) ─────────────────────────────────────────────────

export const CONDUCTOR_SPECS: Record<CircuitType, ConductorSpec> = {
  [CircuitType.Iluminacion]: {
    sectionMm2: 1.5,
    breakerLabel: "1x10A",
    breakerAmperes: 10,
  },
  [CircuitType.EnchufesNormales]: {
    sectionMm2: 2.5,
    breakerLabel: "1x16A",
    breakerAmperes: 16,
  },
  [CircuitType.Climatizacion]: {
    sectionMm2: 2.5,
    breakerLabel: "1x16A",
    breakerAmperes: 16,
  },
  [CircuitType.Fuerza]: {
    sectionMm2: 4.0,
    breakerLabel: "1x20A",
    breakerAmperes: 20,
  },
  [CircuitType.Empalme]: {
    sectionMm2: 4.0,
    breakerLabel: "2x25A",
    breakerAmperes: 25,
  },
  [CircuitType.CircuitoEspecial]: {
    sectionMm2: 4.0,
    breakerLabel: "1x20A",
    breakerAmperes: 20,
  },
};

// ─── Pure math utilities ──────────────────────────────────────────────────────

function parseInputSafe(raw: string): number {
  const n = parseFloat(raw);
  return Number.isNaN(n) ? -1 : n;
}

function calcVoltageDrop(
  lengthCm: number,
  sectionMm2: number,
  currentA: number,
  circuitType: CircuitType,
  systemVoltage: number = SYSTEM_VOLTAGE_MONO,
): VoltageDropResult {
  const lengthM = lengthCm / 100;
  const deltaV = ((COPPER_RESISTIVITY * lengthM) / sectionMm2) * currentA * 2;
  const dropPct = (deltaV / systemVoltage) * 100;
  const maxAllowedPct =
    circuitType === CircuitType.Empalme
      ? MAX_VOLTAGE_DROP_SUPPLY_PCT
      : MAX_VOLTAGE_DROP_CIRCUIT_PCT;
  return { deltaV, dropPct, maxAllowedPct, exceeds: dropPct > maxAllowedPct };
}

// ─── Portfolio mapping helpers ────────────────────────────────────────────────

function usoToCircuitType(uso: string): CircuitType {
  const map: Record<string, CircuitType> = {
    Alumbrado: CircuitType.Iluminacion,
    Iluminación: CircuitType.Iluminacion,
    Enchufes: CircuitType.EnchufesNormales,
    Fuerza: CircuitType.Fuerza,
    Clima: CircuitType.Climatizacion,
    Climatización: CircuitType.Climatizacion,
    Empalme: CircuitType.Empalme,
  };
  return map[uso] ?? CircuitType.CircuitoEspecial;
}

function circuitTypeToUso(type: CircuitType): string {
  const map: Record<CircuitType, string> = {
    [CircuitType.Iluminacion]: "Alumbrado",
    [CircuitType.EnchufesNormales]: "Enchufes",
    [CircuitType.Climatizacion]: "Clima",
    [CircuitType.Fuerza]: "Fuerza",
    [CircuitType.Empalme]: "Empalme",
    [CircuitType.CircuitoEspecial]: "Fuerza",
  };
  return map[type];
}

function filaToCircuitRow(fila: FilaCargas): CircuitRow {
  return {
    id: fila.id,
    type: usoToCircuitType(fila.uso),
    quantity: String(fila.cantidad),
    powerW: String(fila.potenciaW),
    lengthM: "15",
    phases: (fila.fasesCount === 3 ? 3 : 1) as 1 | 3,
    ductoId: "pvc_20",
    numConductoresAgrupados: 3,
  };
}

function circuitRowToFila(row: CircuitRow, original?: FilaCargas): FilaCargas {
  const cantidad = parseFloat(row.quantity);
  const potenciaW = parseFloat(row.powerW);
  return {
    id: row.id,
    circuito: original?.circuito ?? row.id.slice(-4).toUpperCase(),
    nombre: original?.nombre ?? row.type,
    uso: circuitTypeToUso(row.type),
    potenciaW: Number.isFinite(potenciaW)
      ? potenciaW
      : (original?.potenciaW ?? 0),
    cantidad: Number.isFinite(cantidad) ? cantidad : (original?.cantidad ?? 1),
    fp: original?.fp ?? 0.93,
    fdPercent: original?.fdPercent ?? 100,
    fasesCount: original?.fasesCount ?? 1,
    tableroId: original?.tableroId ?? "",
  };
}

/** Temperatura escrita por el usuario; vacía o inválida = valor por defecto del motor. */
function temperaturaDeclarada(raw: string | undefined): number | undefined {
  if (raw === undefined || raw.trim() === "") return undefined;
  const n = parseFloat(raw.replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
}

/** Protección declarada de una fila (curva por defecto B en alumbrado, C en el resto). */
export function proteccionDeFila(r: CircuitRow): ProteccionDeclarada {
  return normalizarProteccion(
    {
      marca: r.protMarca,
      modelo: r.protModelo,
      icuKA: r.protIcuKA,
      curva: r.protCurva,
    },
    r.type === CircuitType.Iluminacion,
  );
}

// ─── Row factory ─────────────────────────────────────────────────────────────

let _rowCounter = 0;

function generateRowId(): string {
  _rowCounter += 1;
  return `circuit_${Date.now()}_${_rowCounter}`;
}

export function createEmptyRow(
  type: CircuitType = CircuitType.Iluminacion,
): CircuitRow {
  return {
    id: generateRowId(),
    type,
    quantity: "1",
    powerW: "",
    lengthM: "",
    phases: 1,
    ductoId: "pvc_20",
    numConductoresAgrupados: 3,
    ubicacion: "",
    centrosPort: "",
    centrosEnch: "",
    centrosOtros: "",
    motorHp: "",
    motorKw: "",
    motorIn: "",
    partida: "Directa",
  };
}

/**
 * Normaliza la fase que llega de un `<select>` (`"1"` / `"3"`) al tipo del
 * modelo. Sin esto, `phases` quedaba como texto y la detección de tablero
 * trifásico (`phases === 3`) nunca se cumplía.
 */
export function normalizarFase(valor: string | number): 1 | 3 {
  return Number(valor) === 3 ? 3 : 1;
}

/**
 * Un proyecto nuevo parte sin circuitos: antes traía tres circuitos de ejemplo
 * que aparecían en la memoria de un proyecto real. Las plantillas del flujo
 * guiado proponen los circuitos de partida (vacíos de potencia y largo).
 */
const DEFAULT_ROWS: CircuitRow[] = [];

const DEFAULT_PROJECT_INFO: ProjectInfo = {
  nombre: "",
  propietario: "",
  profesional: "",
  ubicacion: "",
};

import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { useToolMigration } from "@/hooks/useToolMigration";

export interface EstadoHerramientaElectrico {
  rows: CircuitRow[];
  projectInfo: ProjectInfo;
  /** Interruptor general: marca, modelo e Icu declarados. */
  proteccionGeneral?: ProteccionGuardada;
  /** Declaraciones del tablero (RIC N°02); sin declarar = «por verificar». */
  tableroDeclarado?: TableroDeclaradoGuardado;
}

/** Cada ítem: «si» / «no» / ausente (sin declarar). */
export interface TableroDeclaradoGuardado {
  omnipolar?: "si" | "no";
  piloto?: "si" | "no";
  instrumentos?: "si" | "no";
}

const aBooleano = (v: "si" | "no" | undefined): boolean | undefined =>
  v === "si" ? true : v === "no" ? false : undefined;

const DEFAULT_ESTADO: EstadoHerramientaElectrico = {
  rows: DEFAULT_ROWS,
  projectInfo: DEFAULT_PROJECT_INFO,
};

/**
 * Entrada del motor desde las filas del cuadro de cargas (pura, sin React).
 * Una fila sin cantidad, potencia o largo no entra: antes entraba como
 * -1 × -1 = 1 W y sumaba potencia que nadie declaró.
 */
export function entradaTableroDesdeFilas(
  rows: readonly CircuitRow[],
  declaraciones: {
    tablero?: TableroDeclaradoGuardado;
    proteccionGeneral?: ProteccionGuardada;
  } = {},
): {
  engineInput: RICTableroInput;
  hasTrifasico: boolean;
} {
  const hasTrifasico = rows.some((r) => normalizarFase(r.phases) === 3);
  // Build engine input — tipado estricto sin cast
    const engineInput: RICTableroInput = {
      id: "main-tablero",
      name: "Tablero Principal",
      phases: (hasTrifasico ? 3 : 1) as 1 | 3,
      declarado: {
        omnipolar: aBooleano(declaraciones.tablero?.omnipolar),
        piloto: aBooleano(declaraciones.tablero?.piloto),
        instrumentos: aBooleano(declaraciones.tablero?.instrumentos),
        icuGeneralKA:
          icuNumerico(declaraciones.proteccionGeneral?.icuKA) ?? undefined,
      },
      // Una fila sin cantidad, potencia o largo no se calcula: antes entraba al
      // motor como -1 × -1 = 1 W y sumaba potencia que nadie declaró.
      circuits: rows
        .filter(
          (r) =>
            r.type !== CircuitType.Empalme &&
            parseInputSafe(r.quantity) >= 1 &&
            parseInputSafe(r.powerW) > 0 &&
            parseInputSafe(r.lengthM) > 0,
        )
        .map((r) => ({
          id: r.id,
          name: r.ubicacion || `C-${r.id.slice(-4).toUpperCase()}`,
          type:
            r.type === CircuitType.Iluminacion
              ? ("ALUMBRADO" as const)
              : r.type === CircuitType.Fuerza
                ? ("FUERZA" as const)
                : r.type === CircuitType.Climatizacion
                  ? ("CLIMATIZACION" as const)
                  : r.type === CircuitType.CircuitoEspecial
                    ? ("INDUSTRIAL" as const)
                    : ("ENCHUFES" as const),
          powerWatts:
            parseInputSafe(r.powerW) * (parseInputSafe(r.quantity) || 1),
          lengthMeters: parseInputSafe(r.lengthM),
          location: "INTERIOR" as const,
          phases: normalizarFase(r.phases),
          cantidadCentros: parseInputSafe(r.quantity) || 1,

          centrosPort: parseInputSafe(r.centrosPort || "0"),
          centrosEnch: parseInputSafe(r.centrosEnch || "0"),
          centrosOtros: parseInputSafe(r.centrosOtros || "0"),
          motorHp: parseInputSafe(r.motorHp || "0") || undefined,
          motorKw: parseInputSafe(r.motorKw || "0") || undefined,
          motorIn: parseInputSafe(r.motorIn || "0") || undefined,
          partida: r.partida,
          faseAsignada: r.faseAsignada,
          motorNumero: r.motorNumero?.trim() || undefined,
          termico: r.termico?.trim() || undefined,
          figuraAnexo: r.figuraAnexo,
          temperaturaAmbC: temperaturaDeclarada(r.temperaturaAmbC),
          familiaAislacion: r.familiaAislacion,
          metodoInstalacion: r.metodoInstalacion,
          conductoresActivosDucto: r.numConductoresAgrupados,
        })),
    };

  return { engineInput, hasTrifasico };
}

export function useElectricalState(externalProjectId?: string) {
  // Sin obra no se persiste nada: antes se usaba el id comodín "demo", que
  // mezclaba en un mismo documento el estado eléctrico de cualquier empresa
  // que abriera la herramienta sin obra seleccionada.
  const projectId = externalProjectId || "";

  const { estado, setEstado, metadata } =
    useEstadoHerramienta<EstadoHerramientaElectrico>(
      projectId || null,
      "electrico",
      DEFAULT_ESTADO,
    );

  // Migración automática desde la key de localStorage antigua (ej: obrapro_sec_cargas_legacy)
  useToolMigration<EstadoHerramientaElectrico>(
    projectId,
    "electrico",
    "obrapro_sec_cargas_legacy",
    (migratedData) => {
      setEstado(migratedData, "Migración automática desde localStorage");
    },
  );

  const {
    rows = [],
    projectInfo = DEFAULT_PROJECT_INFO,
    proteccionGeneral,
    tableroDeclarado,
  } = estado || {};

  // ── Row mutations ─────────────────────────────────────────────────────────

  const persistRows = (next: CircuitRow[]) => {
    setEstado(
      (prev) => ({ ...prev, rows: next }),
      "Actualización masiva de circuitos",
    );
  };

  const handleAddRow = () => {
    setEstado(
      (prev) => ({ ...prev, rows: [...prev.rows, createEmptyRow()] }),
      "Nuevo circuito agregado",
    );
  };

  const handleUpdateRow = (
    id: string,
    field: keyof CircuitRow,
    value: string,
  ) => {
    setEstado(
      (prev) => ({
        ...prev,
        rows: prev.rows.map((r) => {
          if (r.id !== id) return r;
          /**
           * Un `<select>` entrega `"1"` o `"3"` (texto), pero `phases` es
           * `1 | 3`. Antes el valor quedaba como string y las comparaciones
           * `phases === 3` —incluida la que decide si el tablero es trifásico—
           * eran siempre falsas. Se normaliza en el único punto de escritura.
           */
          if (field === "phases") {
            return { ...r, phases: normalizarFase(value) };
          }
          if (field === "numConductoresAgrupados") {
            const n = Math.floor(parseFloat(value));
            return {
              ...r,
              numConductoresAgrupados: Number.isFinite(n) && n >= 1 ? n : 3,
            };
          }
          /**
           * Un `<select>` con la opción «Por declarar» entrega `""`. Guardarlo
           * tal cual dejaba el campo como una cadena vacía que no es ninguno
           * de sus valores válidos: `partida: ""` llegaba a contar como
           * declarada y mandaba el circuito al cuadro de fuerza. Sin valor =
           * sin declarar.
           */
          if (
            field === "partida" ||
            field === "faseAsignada" ||
            field === "figuraAnexo"
          ) {
            if (value === "") {
              const { [field]: _vacio, ...sinCampo } = r;
              void _vacio;
              return sinCampo as CircuitRow;
            }
            return { ...r, [field]: value };
          }
          // Editar un valor de cálculo equivale a revisarlo: deja de ser propuesta.
          if (field === "powerW" || field === "quantity" || field === "lengthM") {
            const { propuesta: _revisada, ...sinMarca } = r;
            void _revisada;
            return { ...sinMarca, [field]: value };
          }
          return { ...r, [field]: value };
        }),
      }),
      `Actualización de circuito ${id.split("_").pop()}`,
    );
  };

  const handleRemoveRow = (id: string) => {
    setEstado(
      (prev) => ({
        ...prev,
        rows: prev.rows.filter((r) => r.id !== id),
      }),
      "Eliminación de circuito",
    );
  };

  const handleUpdateProteccionGeneral = (
    campo: keyof ProteccionGuardada,
    valor: string,
  ) => {
    setEstado(
      (prev) => ({
        ...prev,
        proteccionGeneral: { ...(prev.proteccionGeneral ?? {}), [campo]: valor },
      }),
      "Protección general declarada",
    );
  };

  const handleUpdateTableroDeclarado = (
    campo: keyof TableroDeclaradoGuardado,
    valor: "si" | "no" | undefined,
  ) => {
    setEstado(
      (prev) => ({
        ...prev,
        tableroDeclarado: { ...(prev.tableroDeclarado ?? {}), [campo]: valor },
      }),
      "Declaración del tablero",
    );
  };

  const saveProjectInfo = (info: ProjectInfo) => {
    setEstado(
      (prev) => ({ ...prev, projectInfo: info }),
      "Actualización de datos del proyecto",
    );
  };

  // ── Deterministic computation (memoized) ──────────────────────────────────

  const { calculatedCircuits, summary, rawAudit } = useMemo(() => {
    const { engineInput, hasTrifasico } = entradaTableroDesdeFilas(rows, {
      tablero: tableroDeclarado,
      proteccionGeneral,
    });
    const systemVoltage = hasTrifasico
      ? SYSTEM_VOLTAGE_TRI
      : SYSTEM_VOLTAGE_MONO;
    const systemType = hasTrifasico
      ? ("Trifásico" as const)
      : ("Monofásico" as const);

    const audit = ElectricalEngine.auditTablero(engineInput);

    const calcCircs: CircuitCalculated[] = rows.map((r) => {
      const q = parseInputSafe(r.quantity);
      const p = parseInputSafe(r.powerW);
      const l = parseInputSafe(r.lengthM);
      const invalid = q < 1 || p <= 0 || l <= 0;

      const comp = audit.computedTablero.circuits.find((c) => c.id === r.id);
      const res = audit.circuitResults.find((c) => c.circuitId === r.id);

      if (invalid || !comp || !res) {
        return {
          id: r.id,
          type: r.type,
          quantity: Math.max(0, q),
          powerW: Math.max(0, p),
          lengthM: Math.max(0, l),
          totalPowerW: 0,
          currentA: 0,
          spec: CONDUCTOR_SPECS[r.type],
          voltageDrop: null,
          validation: {
            status: ComplianceStatus.INCOMPLETE,
            alerts: ["Datos incompletos"],
          },
        };
      }

      const dropPct = res.voltageDropPercent;
      const maxPct =
        r.type === CircuitType.Empalme
          ? MAX_VOLTAGE_DROP_SUPPLY_PCT
          : MAX_VOLTAGE_DROP_CIRCUIT_PCT;
      const exceeds = dropPct > maxPct;

      const isReglaOroOk = res.reglaOroOk;
      const status =
        !isReglaOroOk || exceeds || !res.isValid
          ? ComplianceStatus.CRITICAL
          : ComplianceStatus.OK;
      const alerts: string[] = [...res.warnings, ...res.normativeRefs];

      if (exceeds) {
        alerts.push(
          `RIC 03: Caída de tensión (${dropPct.toFixed(2)}%) supera el máximo permitido del ${maxPct}%.`,
        );
      }
      const diff = audit.computedTablero.diferenciales.find((d) =>
        d.circuitIds.includes(r.id),
      );
      const prot = proteccionDeFila(r);

      return {
        id: r.id,
        type: r.type,
        quantity: q,
        powerW: p,
        lengthM: l,
        totalPowerW: comp.powerWatts,
        currentA: res.currentIn,
        spec: {
          sectionMm2: comp.sectionMm2,
          breakerLabel: `${normalizarFase(r.phases) === 3 ? "3" : "1"}x${comp.disyuntorAmp}A, ${prot.curva}, ${etiquetaIcu(prot)}`,
          breakerAmperes: comp.disyuntorAmp,
          conductorTipo: comp.conductorTipo,
          canalizacionId: comp.canalizacionId,
          proteccion: prot,
          diferencialLabel: diff
            ? `${normalizarFase(r.phases) === 3 ? "4" : "2"}x${diff.capacidadAmp}A, ${diff.sensibilidadMa}mA`
            : "—",
        },
        voltageDrop: {
          deltaV: 0,
          dropPct,
          maxAllowedPct: maxPct,
          exceeds,
        },
        validation: { status, alerts },
      };
    });

    const totalInstalledW = audit.potenciaTotalWatts;
    const maxDemandW = audit.potenciaDemandadaWatts;
    const circuitVoltage = systemVoltage;
    const totalCurrentA = audit.corrienteTotalAmp;
    const criticalAlerts = calcCircs.filter(
      (c) => c.validation.status === ComplianceStatus.CRITICAL,
    ).length;
    const activeAlerts = calcCircs.filter(
      (c) => c.validation.status !== ComplianceStatus.OK,
    ).length;

    const summary: ProjectSummary = {
      totalInstalledW,
      maxDemandW,
      totalCurrentA,
      activeAlerts,
      criticalAlerts,
      overallStatus:
        criticalAlerts > 0
          ? ComplianceStatus.CRITICAL
          : activeAlerts > 0
            ? ComplianceStatus.WARNING
            : ComplianceStatus.OK,
      systemVoltage: circuitVoltage as 220 | 380,
      systemType,
    };

    return { calculatedCircuits: calcCircs, summary, rawAudit: audit };
  }, [rows, tableroDeclarado, proteccionGeneral]);

  // ─── Voltage drop helper (exposed for PDF / external use) ────────────────
  const computeCircuitVoltageDrop = useCallback(
    (
      lengthCm: number,
      sectionMm2: number,
      currentA: number,
      type: CircuitType,
    ) => calcVoltageDrop(lengthCm, sectionMm2, currentA, type),
    [],
  );

  return {
    // State
    rows,
    projectInfo,

    // Computed
    calculatedCircuits,
    summary,
    rawAudit,
    metadata,

    // Mutations
    handleAddRow,
    handleUpdateRow,
    handleRemoveRow,
    saveProjectInfo,
    proteccionGeneral,
    handleUpdateProteccionGeneral,
    tableroDeclarado,
    handleUpdateTableroDeclarado,
    persistRows,
    computeCircuitVoltageDrop,
  };
}
