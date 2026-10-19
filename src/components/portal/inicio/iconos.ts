import {
  Building2,
  CalendarDays,
  Clock,
  FileText,
  HardHat,
  History,
  Home,
  KeyRound,
  Menu,
  Scale,
  ShieldAlert,
  ShieldCheck,
  User as UserIcon,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ClaveAcceso } from "@/lib/portal/accesos";

/**
 * Un solo ícono por acceso, monocromo (hereda el color del texto). Se usa en el
 * menú lateral, la barra inferior, la página «Más» y la grilla del inicio.
 */
export const ICONO_ACCESO: Record<ClaveAcceso | "inicio" | "mas", LucideIcon> =
  {
    inicio: Home,
    mas: Menu,
    asistencia: Clock,
    historial: History,
    solicitudes: CalendarDays,
    empresa: Building2,
    liquidaciones: Wallet,
    documentos: FileText,
    accidente: HardHat,
    "ley-karin": ShieldAlert,
    derechos: Scale,
    "mis-datos": ShieldCheck,
    perfil: UserIcon,
    clave: KeyRound,
  };
