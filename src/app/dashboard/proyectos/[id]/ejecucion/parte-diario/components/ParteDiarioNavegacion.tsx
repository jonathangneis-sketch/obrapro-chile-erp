"use client";

/**
 * Pestañas y contenido del parte diario. Se extrajeron de la página para que
 * el encabezado canónico viva en la página y esta quede bajo 400 líneas.
 */

import type { ElementType, ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar,
  CheckCircle2,
  CloudSun,
  TrendingUp,
  Users,
} from "lucide-react";
import { B2BButton } from "@/components/b2b";
import { cn } from "@/lib/utils";
import { AvanceTab } from "./AvanceTab";
import { AsistenciaTab } from "./AsistenciaTab";
import { ClimaTab } from "./ClimaTab";
import { useCoordenadasObra } from "@/hooks/useCoordenadasObra";
import { OperacionTab } from "./OperacionTab";

export type ParteDiarioTab = "clima" | "asistencia" | "avance" | "operacion";

const TABS: { id: ParteDiarioTab; label: string; icon: ElementType }[] = [
  { id: "clima", label: "Clima & Notas", icon: CloudSun },
  { id: "asistencia", label: "Asistencia", icon: Users },
  { id: "avance", label: "Avance Físico", icon: TrendingUp },
  {
    id: "operacion",
    label: "Jornada y registro operativo",
    icon: Calendar,
  },
];

interface ParteDiarioTabsProps {
  activeTab: ParteDiarioTab;
  onChange: (tab: ParteDiarioTab) => void;
  tieneClima: boolean;
  tieneAvance: boolean;
}

export function ParteDiarioTabs({
  activeTab,
  onChange,
  tieneClima,
  tieneAvance,
}: ParteDiarioTabsProps) {
  return (
    <nav
      className="mb-6 flex overflow-x-auto border-b border-[var(--border-default)]"
      role="tablist"
      aria-label="Secciones del parte diario"
    >
      {TABS.map((tab) => {
        const activo = activeTab === tab.id;
        return (
          <B2BButton
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activo}
            variant="ghost"
            icon={tab.icon}
            onClick={() => onChange(tab.id)}
            className={cn(
              // Crece, pero no se encoge: si no cabe, la barra se desliza.
              "grow shrink-0 whitespace-nowrap border-0 border-b-2",
              activo
                ? "border-b-[var(--primary)] text-[var(--primary)]"
                : "border-b-transparent text-[var(--text-secondary)]",
            )}
          >
            {tab.label}
            {tab.id === "clima" && tieneClima && (
              <CheckCircle2
                size={12}
                aria-hidden
                className="text-[var(--status-success)]"
              />
            )}
            {tab.id === "avance" && tieneAvance && (
              <span aria-hidden className="h-1.5 w-1.5 bg-[var(--accent)]" />
            )}
          </B2BButton>
        );
      })}
    </nav>
  );
}

const TRANSICION = { duration: 0.2 };

/** Un parte cerrado es inmutable: se ve, pero sus campos y botones no responden. */
function SoloLectura({ activa, children }: { activa: boolean; children: ReactNode }) {
  return (
    <fieldset disabled={activa} className="m-0 min-w-0 border-0 p-0">
      {children}
    </fieldset>
  );
}

/** Contenido animado de la pestaña activa. */
export function ParteDiarioContenido({
  activeTab,
  proyectoId,
  fecha,
  cerrado,
}: {
  activeTab: ParteDiarioTab;
  proyectoId: string;
  fecha: string;
  cerrado: boolean;
}) {
  const coordsObra = useCoordenadasObra(proyectoId);
  return (
    <AnimatePresence mode="wait">
      {activeTab === "clima" && (
        <motion.div
          key="clima"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={TRANSICION}
        >
          <SoloLectura activa={cerrado}>
            <ClimaTab coords={coordsObra} />
          </SoloLectura>
        </motion.div>
      )}

      {activeTab === "asistencia" && (
        <motion.div
          key="asistencia"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={TRANSICION}
        >
          <SoloLectura activa={cerrado}>
            <AsistenciaTab />
          </SoloLectura>
        </motion.div>
      )}

      {activeTab === "avance" && (
        <motion.div
          key="avance"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={TRANSICION}
        >
          <SoloLectura activa={cerrado}>
            <AvanceTab />
          </SoloLectura>
        </motion.div>
      )}

      {activeTab === "operacion" && (
        <motion.div
          key="operacion"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={TRANSICION}
        >
          <OperacionTab proyectoId={proyectoId} fecha={fecha} cerrado={cerrado} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
