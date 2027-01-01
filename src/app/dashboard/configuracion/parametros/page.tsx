"use client";
import {
  formatCLP as formatCLPCanonical,
  formatPorcentaje,
} from "@/lib/formato";

/**
 * Parámetros Globales (Chile) — panel de SOLO LECTURA.
 *
 * ⚠ REESCRITO 2026-09-30. Esta pantalla tenía un formulario (sueldo mínimo, IVA,
 * mutual, SIS) cuyo botón "Guardar" mostraba "Parámetros actualizados
 * correctamente. Regirán en los próximos cálculos de liquidaciones", pero nada
 * en el sistema leía ese documento: el motor de remuneraciones usa las constantes
 * de `previredIndicadores.ts`. Peor, los valores por omisión del formulario eran
 * falsos (sueldo mínimo $500.000 cuando el IMM vigente es $553.553; SIS 1,54 %
 * cuando el motor aplica 1,62 %), así que la gente "confirmaba" números que no
 * eran los que se usaban.
 *
 * Ahora se muestran los valores REALES que aplica el motor, importados de la
 * misma fuente, y se dice con todas las letras que cambian con el código (tras
 * verificar contra la fuente oficial), no desde esta pantalla.
 */

import React, { useEffect, useState } from "react";
import { Settings2, Calculator, RefreshCw, Info } from "lucide-react";
import {
  indicadoresEconomicosService,
  type IndicadorDiarioChile,
} from "@/lib/services/indicadoresEconomicosService";
import {
  IMM_VIGENTE,
  TOPE_IMPONIBLE_UF,
  TOPE_IMPONIBLE_CESANTIA_UF,
  TASA_SALUD_LEGAL,
  TASA_CESANTIA_TRABAJADOR_INDEFINIDO,
  TASA_CESANTIA_EMPLEADOR_INDEFINIDO,
  TASA_CESANTIA_EMPLEADOR_PLAZO_FIJO,
  TASA_MUTUAL_BASICA,
  TASA_CESANTIA_EMPLEADOR_ONCE_ANIOS,
  TASA_MUTUAL_ADICIONAL_TOPE_DS110,
  TASA_MUTUAL_ADICIONAL_TOPE_DS67,
  GRATIFICACION_TOPE_IMM_MULTIPLICADOR,
  getTasaSIS,
  getTramoReformaPrevisional,
  resolverUTMRespaldo,
  sisIncluidoEnReforma,
  periodoActualYYYYMM,
  periodoPosteriorAUltimaTasaVerificada,
  REFORMA_VERIFICADA_HASTA_PERIODO,
} from "@/lib/domain/hr/previredIndicadores";
import {
  avisosParametrosLegales,
  estadoIMMPeriodo,
  type AvisoLegal,
} from "@/lib/domain/hr/parametrosLiquidacion";
import {
  parametrosLegalesService,
} from "@/lib/services/parametrosLegalesService";
import type { ParametrosLiquidacionVivos } from "@/lib/domain/hr/parametrosPrevired";
import { AvisosLegales } from "@/components/rrhh/AvisosLegales";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { AvisoIndicadoresRespaldo } from "@/components/rrhh/AvisoIndicadoresRespaldo";
import { esDatoDesactualizado } from "@/lib/domain/hr/fechaIndicadorPeriodo";
import { fechaISOChile } from "@/lib/utils/fechaChile";

const pct = (n: number, dec = 2) => formatPorcentaje(n * 100, dec);
const clp = (n: number) => `${formatCLPCanonical(Math.round(n))}`;

interface Fila {
  etiqueta: string;
  valor: string;
  nota?: string;
}

function Tarjeta({
  titulo,
  icono,
  filas,
}: {
  titulo: string;
  icono: React.ReactNode;
  filas: Fila[];
}) {
  return (
    <section className="border border-[var(--border-default)] bg-[var(--bg-surface)] rounded-xl p-6 @md:p-8">
      <div className="flex items-center gap-2 mb-6">
        {icono}
        <h2 className="text-cuerpo font-semibold text-[var(--text-primary)] m-0">
          {titulo}
        </h2>
      </div>
      <dl className="grid grid-cols-1 @md:grid-cols-2 gap-x-6 gap-y-6">
        {filas.map((f) => (
          <div key={f.etiqueta} className="min-w-0">
            <dt className="text-caption font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
              {f.etiqueta}
            </dt>
            <dd className="m-0 break-words px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-md text-cuerpo font-bold text-[var(--text-primary)]">
              {f.valor}
            </dd>
            {f.nota && (
              <dd className="text-caption text-[var(--text-muted)] mt-2">
                {f.nota}
              </dd>
            )}
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function ParametrosPage() {
  const [indicadorHoy, setIndicadorHoy] = useState<IndicadorDiarioChile | null>(
    null,
  );
  const [cargandoIndicador, setCargandoIndicador] = useState(true);

  useEffect(() => {
    indicadoresEconomicosService
      .getHoy()
      .then(setIndicadorHoy)
      .catch((e) =>
        console.warn(
          "[Parametros] No se pudo obtener el indicador del día:",
          e,
        ),
      )
      .finally(() => setCargandoIndicador(false));
  }, []);

  const periodo = periodoActualYYYYMM();
  const [vivos, setVivos] = useState<ParametrosLiquidacionVivos | null | undefined>(undefined);
  useEffect(() => {
    let cancelado = false;
    parametrosLegalesService
      .getParaLiquidacion(periodo)
      .then((p) => {
        if (!cancelado) setVivos(p);
      })
      .catch(() => {
        if (!cancelado) setVivos(null);
      });
    return () => {
      cancelado = true;
    };
  }, [periodo]);
  const imm = estadoIMMPeriodo(periodo, vivos?.estado === "exacto", vivos?.immMensual);
  const utmRespaldo = resolverUTMRespaldo(periodo);
  const avisos: AvisoLegal[] =
    vivos === undefined ? [] : avisosParametrosLegales({ periodo, vivos });
  const tramo = getTramoReformaPrevisional(periodo);
  const reformaVencida = periodoPosteriorAUltimaTasaVerificada(periodo);

  const economicos: Fila[] = [
    {
      etiqueta: "Valor UF hoy (CLP)",
      valor: indicadorHoy ? indicadorHoy.uf.toLocaleString("es-CL") : "—",
      nota: `Automático · tope imponible ${TOPE_IMPONIBLE_UF.toLocaleString("es-CL")} UF (AFP y salud)`,
    },
    {
      etiqueta: "Valor UTM del mes (CLP)",
      valor: indicadorHoy ? indicadorHoy.utm.toLocaleString("es-CL") : "—",
      nota: "Automático · usado para el impuesto único (Art. 43 LIR)",
    },
    {
      etiqueta: "Ingreso Mínimo Mensual (CLP)",
      valor: imm.estado === "pendiente_decreto" ? `${clp(imm.monto)} (valor anterior)` : clp(vivos?.immMensual ?? IMM_VIGENTE),
      nota:
        imm.estado === "pendiente_decreto"
          ? "Valor de enero aún no publicado: el decreto sale a más tardar el 15-01-2027. Mientras tanto se usa el de diciembre."
          : `Ley 21.830 · base del tope de gratificación legal (${GRATIFICACION_TOPE_IMM_MULTIPLICADOR.toLocaleString("es-CL")} IMM al año)`,
    },
    {
      etiqueta: "UTM de respaldo del período (CLP)",
      valor: utmRespaldo.valor.toLocaleString("es-CL"),
      nota: utmRespaldo.exacto
        ? `Tabla del SII para ${utmRespaldo.periodoFuente} · solo se usa si falla la UTM automática`
        : `SIN valor del SII para ${periodo}: se arrastra el de ${utmRespaldo.periodoFuente}. Cargar la UTM publicada.`,
    },
    {
      etiqueta: "IVA",
      valor: "19 %",
      nota: "Tasa general (DL 825). Fija en los cálculos de facturación y compras.",
    },
  ];

  const tasas: Fila[] = [
    {
      etiqueta: "Mutual básica (Ley 16.744)",
      valor: pct(TASA_MUTUAL_BASICA),
      nota: `La cotización adicional es propia de cada empresa: hasta ${pct(TASA_MUTUAL_ADICIONAL_TOPE_DS110, 1)} por actividad (DS 110) y hasta ${pct(TASA_MUTUAL_ADICIONAL_TOPE_DS67, 1)} diferenciada (DS 67).`,
    },
    {
      etiqueta: "SIS (cargo empleador)",
      valor: pct(getTasaSIS(periodo)),
      nota: sisIncluidoEnReforma(periodo)
        ? "Incluido en el 3,5 % de la reforma previsional (no se suma aparte desde ago-2026)."
        : "Se paga aparte de la reforma previsional.",
    },
    { etiqueta: "Salud legal (trabajador)", valor: pct(TASA_SALUD_LEGAL) },
    {
      etiqueta: "Cesantía contrato indefinido",
      valor: `Trabajador ${pct(TASA_CESANTIA_TRABAJADOR_INDEFINIDO, 1)} · Empleador ${pct(TASA_CESANTIA_EMPLEADOR_INDEFINIDO, 1)}`,
      nota: `Tope imponible de cesantía ${TOPE_IMPONIBLE_CESANTIA_UF.toLocaleString("es-CL")} UF`,
    },
    {
      etiqueta: "Cesantía indefinido con 11 años o más",
      valor: `Trabajador 0 % · Empleador ${pct(TASA_CESANTIA_EMPLEADOR_ONCE_ANIOS, 1)}`,
      nota: "Ley 19.728 art. 9. Se cuenta desde la fecha de ingreso, al primer día del período. Criterio del mes del aniversario por confirmar con la AFC.",
    },
    {
      etiqueta: "Cesantía plazo fijo / por obra",
      valor: `Empleador ${pct(TASA_CESANTIA_EMPLEADOR_PLAZO_FIJO, 1)}`,
    },
    {
      etiqueta: "Reforma previsional (Ley 21.735)",
      valor: tramo
        ? `${pct(tramo.capitalizacionIndividual + tramo.rentabilidadProtegida + tramo.seguroSocial, 1)} del empleador`
        : "Aún no vigente",
      nota: tramo
        ? `Desde ${tramo.desdePeriodo}: cuenta individual ${pct(tramo.capitalizacionIndividual, 1)} · rentabilidad protegida ${pct(tramo.rentabilidadProtegida, 1)} · seguro social ${pct(tramo.seguroSocial, 1)}`
        : undefined,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
      <EncabezadoPagina
        seccion="Configuración"
        icono={Settings2}
        titulo="Parámetros globales (Chile)"
        descripcion="Valores que aplica el motor de RRHH y Finanzas. Solo lectura."
      />

      <div className="w-full max-w-[800px] flex flex-col gap-6">
        <div
          role="note"
          className="flex items-start gap-4 p-4 border border-[color-mix(in_srgb,var(--status-info)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)] rounded-lg text-caption text-[var(--text-primary)] leading-relaxed"
        >
          <Info
            size={16}
            className="text-[var(--status-info)] shrink-0 mt-2"
            aria-hidden
          />
          <p className="m-0">
            Estos parámetros son normativos y no se editan desde esta pantalla:
            los fija el sistema tras verificarlos contra la fuente oficial
            (Previred, Dirección del Trabajo, SII), para que todas las
            liquidaciones de tu organización usen las mismas cifras. Si detectas
            un valor desactualizado, avísanos.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-caption text-[var(--text-secondary)]">
          <RefreshCw
            size={14}
            className="text-[var(--text-muted)] shrink-0"
            aria-hidden
          />
          {cargandoIndicador
            ? "Actualizando UF y UTM..."
            : indicadorHoy
              ? `UF y UTM se actualizan solas todos los días (fuente: ${indicadorHoy.fuente}).`
              : "No se pudo cargar el valor del día — los cálculos usan el último valor histórico guardado."}
        </div>

        {indicadorHoy &&
          esDatoDesactualizado(fechaISOChile(), indicadorHoy.fecha) && (
            <AvisoIndicadoresRespaldo desactualizadoDesde={indicadorHoy.fecha} />
          )}

        <AvisosLegales avisos={avisos} />

        <Tarjeta
          titulo="Indicadores Económicos"
          icono={
            <Calculator
              size={20}
              className="text-[var(--primary)]"
              aria-hidden
            />
          }
          filas={economicos}
        />

        <Tarjeta
          titulo="Tasas Legales (RRHH)"
          icono={
            <Settings2
              size={20}
              className="text-[var(--status-error)]"
              aria-hidden
            />
          }
          filas={tasas}
        />

        {reformaVencida && (
          <p
            role="alert"
            className="text-caption text-[var(--status-warning)] font-medium"
          >
            Las tasas de la reforma previsional se verificaron por última vez
            para el periodo {REFORMA_VERIFICADA_HASTA_PERIODO}. Confirma que
            sigan vigentes antes de cerrar liquidaciones de este mes.
          </p>
        )}
      </div>
    </div>
  );
}
