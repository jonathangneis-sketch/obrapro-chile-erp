"use client";

/**
 * REMUNERACIONES — las liquidaciones de sueldo del trabajador, mes a mes.
 *
 * Cada liquidación muestra el líquido a pagar; al abrirla se ve de dónde sale
 * (haberes y descuentos), se ve el PDF dentro del portal (con «Descargar» en la
 * vista previa, para quien lo quiera guardar) y, si falta, se firma con el PIN
 * (firma electrónica simple, Ley 19.799). Las fechas pasan por
 * `@/lib/portal/fechas`.
 */

import React, { useMemo, useState } from "react";
import { FileText } from "lucide-react";
import { BotonActualizar, CargandoPagina, ErrorCarga, Esqueleto, PortalPagina, Seccion, Tarjeta, Vacio } from "@/components/portal/ui";
import { useCargaPortal } from "@/components/portal/perfil/useCargaPortal";
import { useDescargaPortal } from "@/components/portal/documentos/descarga";
import { useFirmaPortal } from "@/components/portal/documentos/useFirmaPortal";
import { TarjetaLiquidacion } from "@/components/portal/documentos/TarjetaLiquidacion";
import { agruparPorAnio, esperaFirma, type LiquidacionPortal } from "@/lib/portal/documentos/liquidaciones";
import { periodoLargo } from "@/lib/portal/fechas";

export default function RemuneracionesPage() {
  const carga = useCargaPortal<{ liquidaciones: LiquidacionPortal[] }>(
    "/api/portal/liquidaciones",
    "No pudimos cargar tus liquidaciones. Revisa tu conexión e inténtalo de nuevo.",
  );
  const { descargando, ver } = useDescargaPortal(carga.authFetch);
  const { pedirFirma, modal } = useFirmaPortal(carga.authFetch, carga.recargar);
  // Lo que el trabajador abrió o cerró a mano. Sin tocar nada, solo la más reciente va abierta.
  const [manual, setManual] = useState<Record<string, boolean>>({});

  const liquidaciones = useMemo(() => carga.datos?.liquidaciones ?? [], [carga.datos]);
  const grupos = useMemo(() => agruparPorAnio(liquidaciones), [liquidaciones]);
  const porFirmar = useMemo(() => liquidaciones.filter(esperaFirma).length, [liquidaciones]);
  const masReciente = grupos[0]?.liquidaciones[0]?.id;

  const firmar = (liq: LiquidacionPortal) =>
    pedirFirma({
      titulo: `liquidación de ${periodoLargo(liq.periodo, liq.periodo)}`,
      ruta: `/api/portal/liquidaciones/${liq.id}/firmar`,
    });

  if (carga.cargandoSesion) return <CargandoPagina />;

  return (
    <PortalPagina
      titulo="Remuneraciones"
      descripcion="Tus liquidaciones de sueldo, mes a mes."
      acciones={<BotonActualizar onClick={() => void carga.recargar()} cargando={carga.cargando} />}
    >
      {modal}

      {!carga.datos && (carga.error ? <ErrorCarga mensaje={carga.error} onReintentar={() => void carga.recargar()} /> : <Esqueleto filas={3} alto={150} />)}
      {carga.datos && carga.error && <ErrorCarga mensaje={carga.error} onReintentar={() => void carga.recargar()} />}

      {carga.datos && porFirmar > 0 && (
        <Tarjeta destacada>
          <p className="text-[16px] font-semibold text-[var(--pt-text)]">
            {porFirmar === 1 ? "Tienes 1 liquidación por firmar" : `Tienes ${porFirmar} liquidaciones por firmar`}
          </p>
          <p className="mt-1 text-[14px] leading-relaxed text-[var(--pt-text-soft)]">
            Revisa los montos y fírmalas con tu PIN. Firmar significa que las recibiste y estás de acuerdo.
          </p>
        </Tarjeta>
      )}

      {carga.datos && liquidaciones.length === 0 && (
        <Vacio
          icono={FileText}
          titulo="Aún no tienes liquidaciones"
          texto="Aparecerán aquí cuando tu empresa las emita. Si ya deberías tener una, pregunta en Recursos Humanos."
        />
      )}

      {grupos.map(({ anio, liquidaciones: delAnio }) => (
        <Seccion key={anio} titulo={anio}>
          <div className="flex flex-col gap-3">
            {delAnio.map((liq) => (
              <TarjetaLiquidacion
                key={liq.id}
                liq={liq}
                abierta={manual[liq.id] ?? liq.id === masReciente}
                onAlternar={() => setManual((m) => ({ ...m, [liq.id]: !(m[liq.id] ?? liq.id === masReciente) }))}
                onVer={() =>
                  void ver(
                    liq.id,
                    `/api/portal/liquidaciones/${liq.id}/pdf`,
                    `Liquidacion_${liq.periodo}`,
                    `Liquidación de ${periodoLargo(liq.periodo, liq.periodo)}`,
                    esperaFirma(liq) ? { texto: "Firmar con mi PIN", alPulsar: () => firmar(liq) } : undefined,
                  )
                }
                onFirmar={() => firmar(liq)}
                descargando={descargando === liq.id}
              />
            ))}
          </div>
        </Seccion>
      ))}
    </PortalPagina>
  );
}
