"use client";

import React, { useMemo, useState } from "react";
import { FileCheck2, FileText } from "lucide-react";
import { Aviso, Boton, ErrorCarga, Esqueleto, Seccion, Tarjeta } from "@/components/portal/ui";
import { SelectorMes } from "./SelectorMes";

export interface CertificadosDTO {
  antiguedad: {
    disponible: boolean;
    motivo: string | null;
    fechaIngreso: string | null;
    antiguedad: string | null;
  };
  cotizaciones: { periodos: string[] };
}

/** Rango inicial: los últimos 12 meses con liquidación (o todos los que haya). */
export function rangoInicial(periodos: readonly string[]): { desde: string; hasta: string } {
  // `periodos` viene del más reciente al más antiguo.
  const hasta = periodos[0] ?? "";
  const desde = periodos[Math.min(11, periodos.length - 1)] ?? "";
  return { desde, hasta };
}

export function SeccionCertificados({
  datos,
  cargando,
  error,
  onReintentar,
  descargando,
  onVer,
}: {
  datos: CertificadosDTO | null;
  cargando: boolean;
  error: string | null;
  onReintentar: () => void;
  descargando: string | null;
  /** Abre el certificado en la vista previa; desde ahí se descarga. */
  onVer: (clave: string, ruta: string, nombreBase: string, titulo: string) => void;
}) {
  // La lista llega de la API en cada carga; se compara por contenido para no reiniciar la elección.
  const clavePeriodos = (datos?.cotizaciones.periodos ?? []).join(",");
  const periodos = useMemo(() => (clavePeriodos ? clavePeriodos.split(",") : []), [clavePeriodos]);
  const [elegido, setElegido] = useState<{ desde?: string; hasta?: string }>({});
  const inicial = useMemo(() => rangoInicial(periodos), [periodos]);
  // Lo que eligió el trabajador manda mientras siga siendo un mes con liquidación.
  const desde = elegido.desde && periodos.includes(elegido.desde) ? elegido.desde : inicial.desde;
  const hasta = elegido.hasta && periodos.includes(elegido.hasta) ? elegido.hasta : inicial.hasta;
  const rangoInvertido = desde !== "" && hasta !== "" && desde > hasta;

  return (
    <Seccion titulo="Certificados">
      {!datos && (error ? <ErrorCarga mensaje={error} onReintentar={onReintentar} /> : cargando ? <Esqueleto filas={2} alto={150} /> : null)}

      {datos && (
        <div className="flex flex-col gap-3">
          <Tarjeta>
            <h3 className="text-[16px] font-semibold text-[var(--pt-text)]">Certificado de antigüedad</h3>
            <p className="mt-1 text-[14px] leading-relaxed text-[var(--pt-text-soft)]">
              Dice desde cuándo trabajas en la empresa y en qué cargo. Te sirve para trámites en bancos o para arrendar.
            </p>
            {datos.antiguedad.disponible ? (
              <>
                {datos.antiguedad.antiguedad && (
                  <p className="mt-2 text-[13px] text-[var(--pt-text-muted)]">Tu antigüedad hoy: {datos.antiguedad.antiguedad}</p>
                )}
                <Boton
                  className="mt-3 w-full sm:w-auto"
                  variante="secundario"
                  icono={FileText}
                  cargando={descargando === "cert-antiguedad"}
                  onClick={() => onVer("cert-antiguedad", "/api/portal/certificados/antiguedad", "Certificado_de_antiguedad", "Certificado de antigüedad")}
                >
                  Ver certificado
                </Boton>
              </>
            ) : (
              <div className="mt-3">
                <Aviso tono="info">{datos.antiguedad.motivo ?? "Este certificado no está disponible por ahora."}</Aviso>
              </div>
            )}
          </Tarjeta>

          <Tarjeta>
            <h3 className="text-[16px] font-semibold text-[var(--pt-text)]">Certificado de cotizaciones</h3>
            <p className="mt-1 text-[14px] leading-relaxed text-[var(--pt-text-soft)]">
              Muestra lo que se descontó de tu sueldo para AFP, salud y seguro de cesantía en los meses que elijas. Se pide, por ejemplo, para
              postular a un subsidio de vivienda.
            </p>
            {periodos.length === 0 ? (
              <p className="mt-3 text-[14px] text-[var(--pt-text-muted)]">
                Todavía no tienes liquidaciones emitidas, así que no hay nada que certificar.
              </p>
            ) : (
              <>
                <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                  <SelectorMes etiqueta="Desde" valor={desde} opciones={[...periodos].reverse()} onChange={(p) => setElegido({ desde: p, hasta })} />
                  <SelectorMes etiqueta="Hasta" valor={hasta} opciones={periodos} onChange={(p) => setElegido({ desde, hasta: p })} />
                </div>
                {rangoInvertido && (
                  <p role="alert" className="mt-2 text-[14px] font-medium text-[var(--pt-danger)]">
                    El mes de inicio no puede ser después del mes de término.
                  </p>
                )}
                <Boton
                  className="mt-3 w-full sm:w-auto"
                  variante="secundario"
                  icono={FileText}
                  disabled={rangoInvertido || !desde || !hasta}
                  cargando={descargando === "cert-cotizaciones"}
                  onClick={() =>
                    onVer(
                      "cert-cotizaciones",
                      `/api/portal/certificados/cotizaciones?desde=${encodeURIComponent(desde)}&hasta=${encodeURIComponent(hasta)}`,
                      `Certificado_de_cotizaciones_${desde}_${hasta}`,
                      "Certificado de cotizaciones",
                    )
                  }
                >
                  Ver certificado
                </Boton>
                <p className="mt-3 text-[13px] leading-relaxed text-[var(--pt-text-muted)]">
                  Informa lo descontado en tus liquidaciones. Que el pago llegó a cada institución lo acreditan tu AFP, Fonasa o tu Isapre y la AFC.
                </p>
              </>
            )}
          </Tarjeta>

          <p className="flex items-start gap-2 text-[13px] leading-relaxed text-[var(--pt-text-muted)]">
            <FileCheck2 size={16} className="mt-0.5 shrink-0" aria-hidden />
            Salen con el nombre y el logo de tu empresa. Si quien te los pide exige firma y timbre del empleador, llévalos a Recursos Humanos.
          </p>
        </div>
      )}
    </Seccion>
  );
}
