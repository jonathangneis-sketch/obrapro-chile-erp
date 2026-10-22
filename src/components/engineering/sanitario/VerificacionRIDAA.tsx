"use client";

/**
 * Verificación del proyecto sanitario contra el RIDAA (DS MOP N°50) y sus
 * anexos. Los artefactos, tramos de alcantarillado y cámaras vienen del
 * proyecto cargado en la pestaña; los demás datos son declaraciones del
 * proyectista y viven en el estado local del panel.
 */

import { useMemo, useState } from "react";
import { B2BBadge, B2BKpi, B2BPanel, B2BSectionTitle } from "@/components/b2b";
import { B2BInput, B2BSelect } from "@/components/b2b/B2BInput";
import {
  resumenChequeos,
  verificarProyectoRIDAA,
  type ChequeoRIDAA,
  type ClaseRIDAA,
  type Estado,
} from "@/lib/sanitario/ridaa";
import type { SewerTramo } from "@/lib/engines/sewer";

interface Props {
  /** artefactos de la red de agua fría del proyecto */
  artefactos: { id: string; cantidad: number }[];
  /** consumo máximo diario del proyecto, m³/día */
  consumoDiarioM3: number;
  tramosAlcantarillado: SewerTramo[];
  camaras: { nombre: string; longitudM: number; diametroMm: number }[];
}

const TONO: Record<Estado, "ok" | "alerta" | "pro" | "neutro"> = {
  CUMPLE: "ok",
  NO_CUMPLE: "alerta",
  ADVERTENCIA: "pro",
  INFO: "neutro",
};
const TEXTO: Record<Estado, string> = {
  CUMPLE: "Cumple",
  NO_CUMPLE: "No cumple",
  ADVERTENCIA: "Verificar",
  INFO: "Dato",
};

function num(v: string): number | undefined {
  if (v.trim() === "") return undefined;
  const n = parseFloat(v.replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
}

function Campo({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
        {etiqueta}
      </span>
      {children}
    </label>
  );
}

export default function VerificacionRIDAA({ artefactos, consumoDiarioM3, tramosAlcantarillado, camaras }: Props) {
  const [clase, setClase] = useState<ClaseRIDAA>(1);
  const [pisos, setPisos] = useState(1);
  const [abastecimiento, setAbastecimiento] = useState<"MATRIZ" | "MECANICO">("MATRIZ");
  const [hospitalario, setHospitalario] = useState(false);
  const [presionLlave, setPresionLlave] = useState<string>("");
  const [medidor, setMedidor] = useState<string>("");
  const [estTotal, setEstTotal] = useState<string>("");
  const [estSup, setEstSup] = useState<string>("");
  const [soloIncumplen, setSoloIncumplen] = useState(false);

  const chequeos = useMemo(
    () =>
      verificarProyectoRIDAA({
        clase,
        pisos,
        hospitalario,
        abastecimiento,
        artefactos,
        consumoMaxDiarioM3: consumoDiarioM3,
        presionLlavePasoMca: num(presionLlave),
        medidorProyectadoMm: num(medidor),
        estanqueTotalM3: num(estTotal),
        estanqueSuperiorM3: num(estSup),
        tramosAlcantarillado: tramosAlcantarillado.map((t) => ({
          nombre: `${t.nudoOrigen}→${t.nudoDestino}`,
          diametroMm: t.diametroMm,
          pendientePct: t.pendientePercent,
          uehAcumuladas: t.uehAcumuladas,
          tipo: t.tipo,
        })),
        camaras: camaras.map((c) => ({ nombre: c.nombre, longitudTramoM: c.longitudM, diametroMm: c.diametroMm })),
      }),
    [clase, pisos, hospitalario, abastecimiento, artefactos, consumoDiarioM3, presionLlave, medidor, estTotal, estSup, tramosAlcantarillado, camaras],
  );
  const resumen = useMemo(() => resumenChequeos(chequeos), [chequeos]);
  const visibles: ChequeoRIDAA[] = soloIncumplen ? chequeos.filter((c) => c.estado === "NO_CUMPLE") : chequeos;

  return (
    <div className="flex flex-col gap-6">
      <B2BSectionTitle numero="04" titulo="Verificación contra el RIDAA (DS 50 MOP)" />

      <div className="grid grid-cols-2 gap-4 @3xl:grid-cols-4">
        <B2BKpi etiqueta="Cumplen" valor={resumen.cumple} />
        <B2BKpi etiqueta="No cumplen" valor={resumen.noCumple} alerta={resumen.noCumple > 0} />
        <B2BKpi etiqueta="Por verificar" valor={resumen.advertencia} />
        <B2BKpi
          etiqueta="Estado"
          valor={resumen.noCumple === 0 ? "Sin bloqueos" : "Con bloqueos"}
          alerta={resumen.noCumple > 0}
          nota="No reemplaza la revisión del prestador"
        />
      </div>

      <B2BPanel className="p-5" marcas>
        <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-4">
          <Campo etiqueta="Clase de artefactos (Anexo 5)">
            <B2BSelect value={clase} onChange={(e) => setClase(Number(e.target.value) as ClaseRIDAA)}>
              <option value={1}>Clase 1 — privado</option>
              <option value={2}>Clase 2 — uso semipúblico</option>
              <option value={3}>Clase 3 — uso público</option>
            </B2BSelect>
          </Campo>
          <Campo etiqueta="Pisos del edificio">
            <B2BInput type="number" min={1} value={pisos} onChange={(e) => setPisos(Math.max(1, num(e.target.value) ?? 1))} />
          </Campo>
          <Campo etiqueta="Abastecimiento">
            <B2BSelect value={abastecimiento} onChange={(e) => setAbastecimiento(e.target.value as "MATRIZ" | "MECANICO")}>
              <option value="MATRIZ">Desde la matriz</option>
              <option value="MECANICO">Medios mecánicos</option>
            </B2BSelect>
          </Campo>
          <Campo etiqueta="Presión tras llave de paso (m.c.a.)">
            <B2BInput type="number" value={presionLlave} onChange={(e) => setPresionLlave(e.target.value)} />
          </Campo>
          <Campo etiqueta="Medidor proyectado (mm)">
            <B2BInput type="number" value={medidor} onChange={(e) => setMedidor(e.target.value)} />
          </Campo>
          <Campo etiqueta="Estanques, volumen total (m³)">
            <B2BInput type="number" value={estTotal} onChange={(e) => setEstTotal(e.target.value)} />
          </Campo>
          <Campo etiqueta="Estanque superior (m³)">
            <B2BInput type="number" value={estSup} onChange={(e) => setEstSup(e.target.value)} />
          </Campo>
          <label className="flex items-center gap-2 self-end pb-2 text-[11px] text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={hospitalario}
              onChange={(e) => setHospitalario(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--primary)]"
            />
            Establecimiento hospitalario
          </label>
        </div>
        <p className="mt-3 text-[10px] text-[var(--text-muted)]">
          Consumo máximo diario del proyecto: {consumoDiarioM3.toFixed(2)} m³/día · {artefactos.reduce((s, a) => s + a.cantidad, 0)} artefacto(s) · {tramosAlcantarillado.length} tramo(s) de alcantarillado.
        </p>
      </B2BPanel>

      <label className="flex items-center gap-2 text-[11px] text-[var(--text-primary)]">
        <input
          type="checkbox"
          checked={soloIncumplen}
          onChange={(e) => setSoloIncumplen(e.target.checked)}
          className="h-3.5 w-3.5 accent-[var(--primary)]"
        />
        Mostrar sólo incumplimientos
      </label>

      <B2BPanel className="p-0">
        <ul className="divide-y divide-[var(--border-subtle)]">
          {visibles.length === 0 && (
            <li className="p-4 text-[11px] text-[var(--text-muted)]">Sin incumplimientos.</li>
          )}
          {visibles.map((c) => (
            <li key={c.id} className="flex flex-col gap-1 p-4 @3xl:flex-row @3xl:items-start @3xl:gap-4">
              <div className="w-28 shrink-0">
                <B2BBadge tono={TONO[c.estado]}>{TEXTO[c.estado]}</B2BBadge>
              </div>
              <div className="flex-1">
                <p className="text-[12px] font-semibold text-[var(--text-primary)]">{c.titulo}</p>
                <p className="text-[11px] text-[var(--text-secondary)]">{c.detalle}</p>
              </div>
              <span className="font-mono text-[10px] text-[var(--text-muted)]">{c.referencia}</span>
            </li>
          ))}
        </ul>
      </B2BPanel>
    </div>
  );
}
