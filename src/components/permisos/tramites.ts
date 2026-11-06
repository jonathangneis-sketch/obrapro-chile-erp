import type { ElementType } from "react";
import {
  Building2,
  CheckCircle2,
  Clock,
  FileText,
  Scale,
  XCircle,
} from "lucide-react";
import type { EstadoTramite } from "@/lib/services/tramitesService";

/** Configuración visual y catálogos del expediente DOM. */
export const ESTADOS_TRAMITE: Record<
  EstadoTramite,
  { label: string; clase: string; icon: ElementType }
> = {
  pendiente: {
    label: "Pendiente",
    clase:
      "border-[color-mix(in_srgb,var(--status-warning)_40%,transparent)] text-[var(--status-warning)]",
    icon: Clock,
  },
  en_tramitacion: {
    label: "En tramitación",
    clase:
      "border-[color-mix(in_srgb,var(--status-info)_40%,transparent)] text-[var(--status-info)]",
    icon: FileText,
  },
  aprobado: {
    label: "Aprobado",
    clase:
      "border-[color-mix(in_srgb,var(--status-success)_40%,transparent)] text-[var(--status-success)]",
    icon: CheckCircle2,
  },
  rechazado: {
    label: "Rechazado",
    clase:
      "border-[color-mix(in_srgb,var(--status-error)_40%,transparent)] text-[var(--status-error)]",
    icon: XCircle,
  },
};

export const ENTIDADES = [
  "DOM",
  "SEC",
  "SEREMI MINVU",
  "SEREMI Salud",
  "SASIPA",
  "Dirección de Obras",
  "SII",
  "Otra",
] as const;

export const TIPOS_TRAMITE = [
  "Permiso de Edificación (F.15-1)",
  "Recepción Final de Obras (F.15)",
  "Certificado de Informaciones Previas (CIP)",
  "Permiso SEC — Instalaciones Eléctricas",
  "Permiso SEC — Gas",
  "Anteproyecto DOM",
  "Certificado de Número Municipal",
  "Informe Sanitario",
  "Otro trámite",
] as const;

export const BASE_NORMATIVA = [
  { icon: FileText, label: "Ley 20.016" },
  { icon: Scale, label: "OGUC 2026" },
  { icon: Building2, label: "LGUC" },
] as const;
