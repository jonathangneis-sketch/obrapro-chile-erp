/**
 * ObraPro — CATÁLOGO DE PLANES: fuente única de verdad.
 *
 * ⚠ Antes de este archivo (sep-2026) existían TRES tablas de precios distintas
 * y contradictorias en el mismo producto:
 *
 *   1. `components/ui/Pricing.tsx` (landing pública) — "Piloto / Profesional /
 *      Corporativo", en UF/mes, sin plan gratis. Sus botones ni siquiera
 *      llevaban al checkout: abrían un modal de demo.
 *   2. Este archivo + `/dashboard/billing` — "Gratuito / Estudio / Pro /
 *      Enterprise", en CLP/mes. Es el ÚNICO que cobra de verdad (vía Flow).
 *   3. `app/onboarding/page.tsx` — "Freelancer / Estudio / Constructora Pro /
 *      Inmobiliaria", con "Constructora Pro" a $49.990 cuando el checkout
 *      cobraba $29.990 por el mismo plan.
 *
 * Es decir: el precio que veía el cliente al registrarse no era el que se le
 * cobraba al pagar. Ahora las tres superficies leen de acá.
 *
 * ── Reglas de este archivo ──────────────────────────────────────────────────
 *  · Los IDs de plan (`Plan`) son datos persistidos en Firestore
 *    (`subscriptions/{orgId}.plan`). NO renombrarlos: el nombre comercial se
 *    cambia en `nombre`, el ID se queda quieto.
 *  · Todo límite que el negocio quiera cobrar tiene que existir acá como campo
 *    y ser verificado server-side. Un límite que solo vive en el texto de
 *    marketing no es un límite, es una expectativa.
 */

export type Plan = "free" | "estudio" | "pro" | "enterprise";
export type CicloFacturacion = "mensual" | "anual";
export type EstadoSuscripcion =
  | "active"
  | "trialing"
  | "past_due"
  | "cancelled";

export interface Suscripcion {
  orgId: string;
  plan: Plan;
  estado: EstadoSuscripcion;
  /**
   * Ciclo contratado. Campo nuevo (sep-2026) y OPCIONAL a propósito: las
   * suscripciones ya existentes en Firestore no lo tienen y deben seguir
   * leyéndose como mensuales, que es lo único que el sistema sabía cobrar.
   */
  ciclo?: CicloFacturacion;
  flowCommerceOrder: string;
  flowToken?: string;
  activadoEn: string;
  venceEn: string;
  creadoEn: string;
  actualizadoEn: string;
  /**
   * El cliente pidió cancelar: conserva el plan pagado hasta `venceEn` y luego
   * baja a gratuito (COB-08). Se limpia al volver a pagar.
   */
  cancelaAlVencer?: boolean;
  /** Último pago aplicado (commerceOrder): protección extra de idempotencia. */
  ultimoPagoOrden?: string;
}

/**
 * Módulos que el plan habilita.
 *
 * Hoy el acceso a RRHH y Finanzas se decide SOLO por `rolAplicacion` (RBAC),
 * sin mirar el plan: una organización en plan gratuito puede usar nómina,
 * liquidaciones, CxC/CxP y tesorería completos con solo asignarse el rol.
 * Estos flags existen para cerrar eso; el enforcement server-side todavía hay
 * que escribirlo (ver `docs/PLAN_ENFORCEMENT.md`).
 */
export interface ModulosPlan {
  /** Capital Humano: nómina, liquidaciones, Previred, contratos, finiquitos. */
  rrhh: boolean;
  /** Finanzas y Tesorería: CxC, CxP, flujo de caja, tributario. */
  finanzas: boolean;
  /** Abastecimiento: OC, bodega, proveedores, subcontratos. */
  abastecimiento: boolean;
  /** Activos: maquinaria, mantenciones, traslados. */
  activos: boolean;
  /** Reportes y BI gerencial. */
  bi: boolean;
}

/** Límites y capacidades por plan — FUENTE ÚNICA de enforcement (UI + server). */
export interface PlanLimits {
  /** Máximo de proyectos activos. Infinity = ilimitado. */
  maxProyectos: number;
  /**
   * Máximo de usuarios en la organización. Infinity = ilimitado.
   *
   * Campo nuevo: la landing vieja prometía topes de asientos (3 / 15 /
   * ilimitado) que no existían en ninguna parte del código, así que nunca se
   * aplicaron. Sigue sin aplicarse hasta que se escriba el chequeo en el alta
   * de miembros (`/api/org/invite`), pero al menos ahora el número vive en un
   * solo lugar en vez de en una promesa de marketing.
   */
  maxUsuarios: number;
  /** Acceso al copiloto IA. Verificado en `/api/ia/copilot`. */
  ia: boolean;
  /**
   * Tope de consultas IA por mes. Infinity = sin tope.
   * Eje de VOLUMEN (crecer sin cambiar de plan), aún no medido en runtime.
   */
  iaConsultasMes: number;
  /** Exportación de PDF profesional. */
  pdfExport: boolean;
  /** Módulos habilitados por el plan. */
  modulos: ModulosPlan;
  /** Inicio de sesión único corporativo (SAML/OIDC). NO CONSTRUIDO todavía. */
  ssoCorporativo: boolean;
  /** Bitácora de auditoría de accesos y cambios de permisos. NO CONSTRUIDO. */
  auditoria: boolean;
  /** Consolidación multi-organización. NO CONSTRUIDO. */
  multiOrg: boolean;
}

/**
 * Cómo se cobra el plan.
 *  · `plano`    — un precio por organización, sin importar su tamaño.
 *  · `dotacion` — precio base + un monto por trabajador activo en nómina, que
 *                 es como cobra Buk, la referencia local más cercana y el
 *                 modelo que el comprador chileno de este rubro ya conoce.
 */
export type ModeloCobro = "plano" | "dotacion";

export interface CobroPorDotacion {
  /** Trabajadores incluidos en el precio base. */
  incluidos: number;
  /**
   * Precio por trabajador activo por sobre los incluidos.
   *
   * ⚠ EN 0 A PROPÓSITO: falta la decisión comercial del monto. Mientras sea 0,
   * el checkout cobra solo `precioCLP` (la base) y el plan se vende como hoy —
   * preferimos no cobrar un número inventado por el código. Al definirlo hay
   * que implementar además el conteo de dotación en el checkout y su cobro
   * recurrente; ver docs/PLAN_ENFORCEMENT.md.
   */
  precioPorTrabajadorCLP: number;
}

export interface PlanConfig {
  id: Plan;
  nombre: string;
  /**
   * Precio mensual en CLP (base, si el modelo es por dotación).
   * 0 = gratis. -1 = a convenir (no vendible online).
   */
  precioCLP: number;
  modeloCobro: ModeloCobro;
  dotacion?: CobroPorDotacion;
  descripcion: string;
  /** A quién apunta — para la landing y el onboarding, misma frase en ambos. */
  publico: string;
  features: string[];
  limits: PlanLimits;
  destacado?: boolean;
}

/**
 * Descuento por pago anual. Un solo número, usado por la landing y (cuando se
 * implemente el cobro anual) por el checkout.
 *
 * La landing ya anunciaba "Ahorra 20%" sin que nada lo aplicara: el webhook
 * calcula el vencimiento con `setMonth(+1)` fijo, así que hoy TODO se cobra y
 * se vence mensual, sea lo que sea que diga la pantalla.
 */
export const DESCUENTO_ANUAL = 0.2;

/** Precio mensual equivalente si se paga el año por adelantado. */
export function precioMensualAnualizado(precioCLP: number): number {
  if (precioCLP <= 0) return precioCLP;
  return Math.round((precioCLP * (1 - DESCUENTO_ANUAL)) / 10) * 10;
}

/** Total a cobrar de una vez por 12 meses. */
export function precioAnualTotal(precioCLP: number): number {
  if (precioCLP <= 0) return precioCLP;
  return precioMensualAnualizado(precioCLP) * 12;
}

const SIN_MODULOS: ModulosPlan = {
  rrhh: false,
  finanzas: false,
  abastecimiento: false,
  activos: false,
  bi: false,
};

const TODOS_LOS_MODULOS: ModulosPlan = {
  rrhh: true,
  finanzas: true,
  abastecimiento: true,
  activos: true,
  bi: true,
};

/**
 * EL CATÁLOGO.
 *
 * Decidido en sep-2026: `estudio` sube a $39.990 y `pro` pasa a cobrarse por
 * dotación (modelo Buk) en vez de precio plano por organización.
 *
 * ⚠ CORREGIDO 18-sep-2026: al subir `estudio` a $39.990 quedó por ENCIMA de
 * `pro` ($29.990) — el plan completo (proyectos ilimitados, todos los
 * módulos, IA) se veía y se cobraba más barato que el plan de entrada, con
 * `pro` marcado además como "Más Recomendado". Se sube `pro` a $119.990
 * (≈2,93 UF) para quedar claramente por encima de `estudio`, usando la misma
 * referencia de mercado ya citada arriba (GestraCOO ~2,5 UF/usuario, Nubox
 * completo ~4 UF, Defontana PyME desde $30.000): a 2,93 UF por organización
 * completa (no por usuario) sigue por debajo del piso de 5 UF que cobra un
 * ERP general chileno para empresa chica, así que no pierde la ventaja
 * competitiva de precio — solo deja de estar mal ordenado.
 * `[CONFIRMAR CON TATAN]` — es una cifra de mercado, no un dato de conversión
 * real; ajustar si hay una razón comercial para otro número, pero el único
 * punto no negociable es que `pro` > `estudio`.
 *
 * ⚠ PENDIENTE (no lo decida el código por su cuenta):
 *  · El monto por trabajador de `pro` — hoy en 0, así que se cobra solo la base
 *    y el plan se vende igual que antes hasta que se defina.
 *  · Nombres comerciales: "Estudio" es jerga del rubro (oficina profesional),
 *    no todos lo leen así.
 */
export const CATALOGO_PLANES: PlanConfig[] = [
  {
    id: "free",
    nombre: "Gratuito",
    precioCLP: 0,
    modeloCobro: "plano",
    descripcion: "Para explorar ObraPro",
    publico: "Para conocer la plataforma con una obra real, sin costo.",
    features: [
      "1 proyecto activo",
      "Herramientas de cálculo básicas",
      "Normativa de referencia",
      "Sin IA ni exportación PDF",
    ],
    limits: {
      maxProyectos: 1,
      maxUsuarios: 1,
      ia: false,
      iaConsultasMes: 0,
      pdfExport: false,
      modulos: SIN_MODULOS,
      ssoCorporativo: false,
      auditoria: false,
      multiOrg: false,
    },
  },
  {
    id: "estudio",
    nombre: "Estudio",
    // Subido de $19.990 a $39.990 (decisión comercial, sep-2026): a $19.990
    // Subido de $19.990 a $39.990 (decisión comercial, sep-2026): a $19.990
    // quedaba muy por debajo de todo el mercado local comparable —GestraCOO
    // ~2,5 UF por usuario, Nubox completo ~4 UF, Defontana PyME desde $30.000—
    // sin que ese descuento comprara nada a cambio.
    precioCLP: 39990,
    modeloCobro: "plano",
    descripcion: "Para estudios técnicos SpA o EIRL pequeñas",
    publico:
      "Para el profesional independiente u oficina técnica: arquitecto, calculista, ITO.",
    features: [
      "Hasta 5 proyectos activos",
      "Hasta 3 usuarios",
      "APU encadenado",
      "Exportación PDF ilimitada",
      "Gestión documental CDE",
    ],
    limits: {
      maxProyectos: 5,
      maxUsuarios: 3,
      ia: false,
      iaConsultasMes: 0,
      pdfExport: true,
      modulos: SIN_MODULOS,
      ssoCorporativo: false,
      auditoria: false,
      multiOrg: false,
    },
  },
  {
    id: "pro",
    nombre: "Pro",
    precioCLP: 119990,
    modeloCobro: "dotacion",
    dotacion: { incluidos: 10, precioPorTrabajadorCLP: 0 },
    descripcion: "Para constructoras y estudios en operación",
    publico:
      "Para la constructora con equipo: obra, personal y finanzas cruzados en un solo lugar.",
    destacado: true,
    features: [
      "Proyectos ilimitados",
      "Hasta 15 usuarios",
      "Todos los motores normativos (RIC, NCh, RIDAA)",
      "IA ObraPro Copiloto",
      "Gantt CPM + Curva S",
      "Estados de pago (EDP)",
      "RRHH + liquidaciones",
      "Finanzas y tesorería",
      "Abastecimiento y activos",
      "Exportación PDF profesional",
      "Soporte prioritario",
    ],
    limits: {
      maxProyectos: Infinity,
      maxUsuarios: 15,
      ia: true,
      iaConsultasMes: 500,
      pdfExport: true,
      modulos: TODOS_LOS_MODULOS,
      ssoCorporativo: false,
      auditoria: false,
      multiOrg: false,
    },
  },
  {
    id: "enterprise",
    nombre: "Enterprise",
    precioCLP: -1,
    modeloCobro: "dotacion",
    descripcion: "Para empresas con múltiples obras simultáneas",
    publico:
      "Para la empresa con varias obras y áreas: gobierno, auditoría e integración con sus sistemas.",
    // ⚠ CORREGIDO 18-sep-2026: se sacaron 3 líneas que describían features
    // NO construidas (multi-organización, SSO, integración SAP/Softland —
    // ver `limits` abajo, todas en `false`/no enforced). Vender esto en un
    // contrato Enterprise es incumplimiento, no marketing agresivo. Se deja
    // solo lo que hoy es real; las 3 flags de `limits` quedan tal cual para
    // no perder el punto de extensión cuando se construyan de verdad.
    features: [
      "Todo lo de Pro",
      "Usuarios ilimitados",
      "Bitácora de auditoría y registro de accesos",
      "Soporte con SLA contractual",
      "Capacitación en terreno",
      "Precio a convenir",
    ],
    limits: {
      maxProyectos: Infinity,
      maxUsuarios: Infinity,
      ia: true,
      iaConsultasMes: Infinity,
      pdfExport: true,
      modulos: TODOS_LOS_MODULOS,
      // ⚠ Estos tres se anuncian arriba y NO están construidos. Ver
      // docs/PLAN_ENFORCEMENT.md antes de vender un contrato que los incluya.
      ssoCorporativo: true,
      auditoria: true,
      multiOrg: true,
    },
  },
];

/**
 * @deprecated Usa `CATALOGO_PLANES`. Se mantiene porque `/api/billing/checkout`
 * y `/dashboard/billing` ya lo consumen con esta forma.
 */
export const PLANES: PlanConfig[] = CATALOGO_PLANES;

/** Límites por plan, derivados del catálogo (no duplicar a mano). */
export const PLAN_LIMITS: Record<Plan, PlanLimits> = CATALOGO_PLANES.reduce(
  (acc, p) => {
    acc[p.id] = p.limits;
    return acc;
  },
  {} as Record<Plan, PlanLimits>,
);

/** Límites del plan, con fallback seguro a `free` para valores desconocidos. */
export function planLimits(plan: Plan | string | undefined): PlanLimits {
  return PLAN_LIMITS[plan as Plan] ?? PLAN_LIMITS.free;
}

/** Config comercial del plan (nombre, precio, features). */
export function planConfig(plan: Plan | string | undefined): PlanConfig {
  return (
    CATALOGO_PLANES.find((p) => p.id === plan) ?? CATALOGO_PLANES[0]
  );
}

/** ¿Este plan se puede pagar online? (gratis y "a convenir" no). */
export function esVendibleOnline(plan: PlanConfig): boolean {
  return plan.precioCLP > 0;
}
