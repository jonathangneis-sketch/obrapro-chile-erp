"use client";

/**
 * MÓDULO SSO — Seguridad, Salud Ocupacional y Prevención de Riesgos
 * Ley N°16.744 · DS N°44 · DS N°594 · DS N°76/2006 (fuentes en `@/lib/engines/sso`)
 *
 * La página conserva el estado del módulo y orquesta las pestañas. Los
 * cálculos viven en `@/lib/engines/sso`; la presentación y el formato
 * canónico están en los componentes de `@/components/engineering/sso`.
 */

import { fechaISOChile } from "@/lib/utils/fechaChile";
import { useCallback, useMemo, useState } from "react";
import type { SetStateAction } from "react";
import { useParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { formatNumeroCL } from "@/lib/formato";
import {
  accidentesDelPeriodo,
  calcularTasasSUSESO,
  evaluarIPER,
  generarMatrizIPER,
  resumirAccidentes,
} from "@/lib/engines/sso";
import type { IPERItem } from "@/lib/engines/sso";
import { accidentesVigentes } from "@/lib/domain/prevencion/accidentes";
import { useAccidentesObra } from "@/hooks/useAccidentesObra";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { B2BButton, B2BErrorState, B2BLoadingState, B2BPanel } from "@/components/b2b";
import IperTab from "@/components/engineering/sso/IperTab";
import AccidentesTab from "@/components/engineering/sso/AccidentesTab";
import ChecklistDiarioTab from "@/components/engineering/sso/ChecklistDiarioTab";
import CharlasAstTab from "@/components/engineering/sso/CharlasAstTab";
import FirmasTab from "@/components/prevencion/FirmasTab";
import SsoHeader, { type SSOTab } from "@/components/engineering/sso/SsoHeader";
import SsoDashboardTab from "@/components/engineering/sso/SsoDashboardTab";
import SsoMemoriaTab from "@/components/engineering/sso/SsoMemoriaTab";

// ── Tipos locales ──────────────────────────────────────────────────────────────

/**
 * Estado persistido del módulo SSO por proyecto (Firestore vía useEstadoHerramienta).
 * Los accidentes ya no viven aquí: `accidentes_obra`, solo servidor. Los que
 * quedaron en documentos antiguos se conservan al guardar y el servidor los copia.
 */
interface SSOEstado {
  iperItems: IPERItem[];
  horasHombre: number;
  trabajadores: number;
  periodoMeses: number;
}

const SSO_ESTADO_INICIAL: SSOEstado = {
  iperItems: [],
  horasHombre: 0,
  trabajadores: 0,
  periodoMeses: 6,
};

export default function SSOPage() {
  const params = useParams();
  // Sin id en la ruta no se lee ni escribe estado: nunca se guarda SSO en una
  // obra comodín.
  const proyectoId = typeof params?.id === "string" ? params.id : "";

  const [activeTab, setActiveTab] = useState<SSOTab>("dashboard");

  // Estado real por proyecto. Los setters conservan la firma de useState para
  // que las pestañas no tengan que conocer la persistencia.
  const { estado: ssoEstado, setEstado: setSSOEstado, cargando: cargandoEstado } =
    useEstadoHerramienta<SSOEstado>(proyectoId || null, "sso", SSO_ESTADO_INICIAL);

  const { iperItems, horasHombre, trabajadores, periodoMeses } = ssoEstado;
  const { datos: accidentes, error: errorAccidentes, cargar: recargarAccidentes, poner: ponerAccidente } = useAccidentesObra(proyectoId);

  const setIperItems = useCallback(
    (v: SetStateAction<IPERItem[]>) =>
      setSSOEstado((p) => ({
        ...p,
        iperItems: typeof v === "function" ? v(p.iperItems) : v,
      })),
    [setSSOEstado],
  );
  const setHorasHombre = useCallback(
    (v: SetStateAction<number>) =>
      setSSOEstado((p) => ({
        ...p,
        horasHombre: typeof v === "function" ? v(p.horasHombre) : v,
      })),
    [setSSOEstado],
  );
  const setTrabajadores = useCallback(
    (v: SetStateAction<number>) =>
      setSSOEstado((p) => ({
        ...p,
        trabajadores: typeof v === "function" ? v(p.trabajadores) : v,
      })),
    [setSSOEstado],
  );
  const setPeriodoMeses = useCallback(
    (v: SetStateAction<number>) =>
      setSSOEstado((p) => ({
        ...p,
        periodoMeses: typeof v === "function" ? v(p.periodoMeses) : v,
      })),
    [setSSOEstado],
  );

  // ── Nuevo IPER ───────────────────────────────────────────────────────────────
  const [showFormIPER, setShowFormIPER] = useState(false);
  const [newIPER, setNewIPER] = useState<Omit<IPERItem, "id">>({
    tarea: "",
    peligro: "",
    riesgo: "",
    probabilidad: 3,
    consecuencia: 3,
    medidasControl: "",
    responsable: "",
    plazo: fechaISOChile(),
    estado: "pendiente",
  });

  // ── Cálculos (delegados al motor) ────────────────────────────────────────────
  // Solo los accidentes del período elegido (mismo lapso que las horas-hombre);
  // los de trayecto quedan fuera de las tasas dentro de `resumirAccidentes`.
  const resumen = useMemo(() => {
    const vigentes = accidentesVigentes(accidentes?.accidentes ?? []);
    const delPeriodo = accidentesDelPeriodo(vigentes, periodoMeses, fechaISOChile());
    return resumirAccidentes(delPeriodo);
  }, [accidentes, periodoMeses]);

  const tasas = useMemo(
    () =>
      calcularTasasSUSESO({
        accidentes: resumen.total,
        diasPerdidos: resumen.diasPerdidosTotal,
        horasHombre,
        trabajadoresPromedio: trabajadores,
        periodoMeses,
      }),
    [resumen, horasHombre, trabajadores, periodoMeses],
  );

  const matrizIPER = useMemo(() => generarMatrizIPER(), []);

  const iperConNivel = useMemo(
    () =>
      iperItems.map((item) => ({
        ...item,
        resultado: evaluarIPER({
          probabilidad: item.probabilidad,
          consecuencia: item.consecuencia,
        }),
      })),
    [iperItems],
  );

  // ── Handlers ─────────────────────────────────────────────────────────────────
  const agregarIPER = useCallback(() => {
    if (!newIPER.tarea.trim()) return;
    setIperItems((prev) => [...prev, { ...newIPER, id: `iper-${Date.now()}` }]);
    setNewIPER({
      tarea: "",
      peligro: "",
      riesgo: "",
      probabilidad: 3,
      consecuencia: 3,
      medidasControl: "",
      responsable: "",
      plazo: fechaISOChile(),
      estado: "pendiente",
    });
    setShowFormIPER(false);
  }, [newIPER, setIperItems]);

  const cambiarEstadoIPER = useCallback(
    (id: string, estado: IPERItem["estado"]) => {
      setIperItems((prev) =>
        prev.map((i) => (i.id === id ? { ...i, estado } : i)),
      );
    },
    [setIperItems],
  );

  const eliminarIPER = useCallback(
    (id: string) => {
      setIperItems((prev) => prev.filter((i) => i.id !== id));
    },
    [setIperItems],
  );

  const transicion = {
    initial: { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -8 },
    transition: { duration: 0.18 },
  };

  // Sin la lista no se muestran indicadores: un cero falso es peor que esperar.
  const usaAccidentes = activeTab === "dashboard" || activeTab === "accidentes" || activeTab === "memoria";
  const faltanAccidentes = usaAccidentes && !accidentes;
  // Mientras llega lo guardado (HH, matriz IPER) no se muestran ceros falsos.
  const usaEstado = activeTab === "dashboard" || activeTab === "iper" || activeTab === "memoria";
  const esperandoEstado = usaEstado && cargandoEstado;

  return (
    <div className="min-h-full bg-[var(--bg-base)] text-[var(--text-primary)]">
      <div className="mx-auto max-w-[1400px]">
        <SsoHeader
          activeTab={activeTab}
          onChange={setActiveTab}
          fatal={resumen.fatal}
        />

        <div className="px-4 pb-10 sm:px-6">
          <B2BPanel
            relleno="compacto"
            className="flex flex-wrap items-center justify-between gap-2 font-mono text-caption uppercase tracking-wide text-[var(--text-muted)]"
          >
            <span>
              Período: {periodoMeses} mes(es) · {trabajadores} trabajador(es)
            </span>
            <span>{formatNumeroCL(horasHombre)} HH</span>
          </B2BPanel>

          <div className="mt-6">
            <AnimatePresence mode="wait">
              <motion.div key={activeTab} {...transicion}>
                {esperandoEstado && !faltanAccidentes && <B2BLoadingState mensaje="Cargando datos de prevención" />}
                {faltanAccidentes && !errorAccidentes && <B2BLoadingState mensaje="Cargando accidentes" />}
                {faltanAccidentes && errorAccidentes && (
                  <div className="space-y-4">
                    <B2BErrorState mensaje={errorAccidentes} />
                    <B2BButton variant="outline" onClick={() => void recargarAccidentes()}>Reintentar</B2BButton>
                  </div>
                )}
                {activeTab === "dashboard" && accidentes && !cargandoEstado && (
                  <SsoDashboardTab
                    horasHombre={horasHombre}
                    setHorasHombre={setHorasHombre}
                    trabajadores={trabajadores}
                    setTrabajadores={setTrabajadores}
                    periodoMeses={periodoMeses}
                    setPeriodoMeses={setPeriodoMeses}
                    tasas={tasas}
                    resumen={resumen}
                    iperItems={iperItems}
                    iperConNivel={iperConNivel}
                  />
                )}
                {activeTab === "checklist" && (
                  <ChecklistDiarioTab proyectoId={proyectoId} />
                )}
                {activeTab === "firmas" && <FirmasTab proyectoId={proyectoId} />}
                {activeTab === "charlas" && (
                  <CharlasAstTab proyectoId={proyectoId} iperItems={iperItems} />
                )}
                {activeTab === "iper" && !cargandoEstado && (
                  <IperTab
                    matrizIPER={matrizIPER}
                    iperConNivel={iperConNivel}
                    iperItems={iperItems}
                    showFormIPER={showFormIPER}
                    setShowFormIPER={setShowFormIPER}
                    newIPER={newIPER}
                    setNewIPER={setNewIPER}
                    agregarIPER={agregarIPER}
                    cambiarEstadoIPER={cambiarEstadoIPER}
                    eliminarIPER={eliminarIPER}
                  />
                )}
                {activeTab === "accidentes" && accidentes && (
                  <AccidentesTab proyectoId={proyectoId} datos={accidentes} onGuardado={ponerAccidente} />
                )}
                {activeTab === "memoria" && accidentes && !cargandoEstado && (
                  <SsoMemoriaTab
                    proyectoId={proyectoId}
                    tasas={tasas}
                    resumen={resumen}
                    iperItems={iperItems}
                    iperConNivel={iperConNivel}
                    horasHombre={horasHombre}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
