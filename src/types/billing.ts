export type Plan = 'free' | 'estudio' | 'pro' | 'enterprise';
export type EstadoSuscripcion = 'active' | 'trialing' | 'past_due' | 'cancelled';

export interface Suscripcion {
  orgId: string;
  plan: Plan;
  estado: EstadoSuscripcion;
  flowCommerceOrder: string;
  flowToken?: string;
  activadoEn: string;
  venceEn: string;
  creadoEn: string;
  actualizadoEn: string;
}

export interface PlanConfig {
  id: Plan;
  nombre: string;
  precioCLP: number;
  descripcion: string;
  features: string[];
}

/** Límites y capacidades por plan — FUENTE ÚNICA de enforcement (UI + server). */
export interface PlanLimits {
  /** Máximo de proyectos activos. Infinity = ilimitado. */
  maxProyectos: number;
  /** Acceso al copiloto IA. */
  ia: boolean;
  /** Exportación de PDF profesional. */
  pdfExport: boolean;
}

export const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  free:       { maxProyectos: 1,        ia: false, pdfExport: false },
  estudio:    { maxProyectos: 5,        ia: false, pdfExport: true },
  pro:        { maxProyectos: Infinity, ia: true,  pdfExport: true },
  enterprise: { maxProyectos: Infinity, ia: true,  pdfExport: true },
};

/** Límites del plan, con fallback seguro a `free` para valores desconocidos. */
export function planLimits(plan: Plan | string | undefined): PlanLimits {
  return PLAN_LIMITS[(plan as Plan)] ?? PLAN_LIMITS.free;
}

export const PLANES: PlanConfig[] = [
  {
    id: 'free',
    nombre: 'Gratuito',
    precioCLP: 0,
    descripcion: 'Para explorar ObraPro',
    features: [
      '1 proyecto activo',
      'Herramientas de cálculo básicas',
      'Normativa de referencia',
      'Sin IA ni exportación PDF',
    ],
  },
  {
    id: 'estudio',
    nombre: 'Estudio',
    precioCLP: 19990,
    descripcion: 'Para estudios técnicos SpA o EIRL pequeñas',
    features: [
      'Hasta 5 proyectos activos',
      'APU encadenado',
      'Exportación PDF ilimitada',
      'Gestión documental CDE',
    ],
  },
  {
    id: 'pro',
    nombre: 'Pro',
    precioCLP: 29990,
    descripcion: 'Para constructoras y estudios en operación',
    features: [
      'Proyectos ilimitados',
      'Todos los motores normativos (RIC, NCh, RIDAA)',
      'IA ObraPro Copiloto',
      'Gantt CPM + Curva S',
      'Estados de pago (EDP)',
      'RRHH + liquidaciones',
      'Exportación PDF profesional',
      'Soporte prioritario',
    ],
  },
  {
    id: 'enterprise',
    nombre: 'Enterprise',
    precioCLP: -1,
    descripcion: 'Para empresas con múltiples obras simultáneas',
    features: [
      'Todo lo de Pro',
      'Multi-organización',
      'SSO / SAML',
      'SLA contractual',
      'Capacitación en terreno',
      'Precio a convenir',
    ],
  },
];
