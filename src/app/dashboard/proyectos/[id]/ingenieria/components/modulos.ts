import type { ElementType } from "react";
import {
  Droplets,
  Flame,
  Layers,
  Thermometer,
  Zap,
} from "lucide-react";
import type {
  DisciplinaIngenieria,
  EstadoModuloIngenieria,
} from "@/lib/repositories/IngenieriaRepository";

/**
 * Configuración del hub de ingeniería. Las tarjetas y las disciplinas se
 * declaran acá para que la página no mezcle datos con presentación y quede
 * bajo 400 líneas.
 */
export interface ModuleConfig {
  disciplina: DisciplinaIngenieria;
  title: string;
  subtitle: string;
  description: string;
  icon: ElementType;
  normativa: string;
  isPro?: boolean;
  group: "instalaciones" | "calculo";
  /**
   * Ruta dentro de `/dashboard/proyectos/{id}`. Por defecto se usa
   * `ingenieria/{disciplina}`; Cubicaciones vive fuera del hub de ingeniería.
   */
  ruta?: string;
}

export const MODULES: ModuleConfig[] = [
  {
    disciplina: "electrico",
    title: "Eléctrico",
    subtitle: "Instalaciones",
    description:
      "Tableros, circuitos, conductores y verificación RIC completa.",
    icon: Zap,
    normativa: "Pliegos RIC SEC N°01 al N°19",
    group: "instalaciones",
  },
  {
    disciplina: "sanitario",
    title: "Sanitario",
    subtitle: "Instalaciones",
    description: "Agua potable, alcantarillado y cálculo Hunter NCh 2485.",
    icon: Droplets,
    normativa: "NCh 2485 · RIDAA DS N°50",
    group: "instalaciones",
  },
  {
    disciplina: "gas",
    title: "Gas",
    subtitle: "Instalaciones",
    description: "Redes gas natural/licuado, cálculos Renouard y memoria SEC.",
    icon: Flame,
    normativa: "DS N°66/2007 SEC",
    group: "instalaciones",
  },
  {
    disciplina: "termico",
    title: "Térmico",
    subtitle: "Instalaciones",
    description:
      "Envolvente térmica CEV, acondicionamiento y certificación MINVU.",
    icon: Thermometer,
    normativa: "NCh 853 · OGUC Art. 4.1.10",
    group: "instalaciones",
  },
  {
    disciplina: "cubicacion",
    title: "Cubicaciones",
    subtitle: "Presupuesto",
    description: "Calculadora de obras, presupuesto con IVA y APU por partida.",
    icon: Layers,
    normativa: "Precio referencial, verifica con tu proveedor",
    isPro: true,
    group: "calculo",
    ruta: "cubicacion",
  },
];

export const GROUPS = [
  {
    id: "instalaciones",
    label: "Instalaciones",
    description: "Sistemas del edificio",
  },
  {
    id: "calculo",
    label: "Cubicación y presupuesto",
    description: "Cantidades de obra y presupuesto",
  },
] as const;

/** Estado visual de cada módulo. Solo tokens; sin colores hex quemados. */
export const ESTADO_CONFIG: Record<
  EstadoModuloIngenieria,
  {
    label: string;
    color: string;
    dot: string;
  }
> = {
  sin_datos: {
    label: "Sin iniciar",
    color: "text-[var(--text-muted)]",
    dot: "bg-[var(--border-default)]",
  },
  en_progreso: {
    label: "En progreso",
    color: "text-[var(--status-warning)]",
    dot: "bg-[color-mix(in_srgb,var(--status-warning)_40%,transparent)]",
  },
  calculado: {
    label: "Calculado",
    color: "text-[var(--status-success)]",
    dot: "bg-[color-mix(in_srgb,var(--status-success)_40%,transparent)]",
  },
  aprobado: {
    label: "Aprobado",
    color: "text-[var(--primary)]",
    dot: "bg-[var(--primary)]",
  },
};
