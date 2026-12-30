import { useState, useEffect } from "react";
import { DashboardRepository } from "@/lib/repositories/DashboardRepository";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";

/** Forma mínima que este dashboard consume de un doc de
 * `finanzas_facturacion` — no la entidad completa. */
interface FacturaFinanzasResumen {
  monto?: number;
  tipo?: string;
  estado?: string;
  fechaEmision?: string;
  fechaVencimiento?: string;
  edpId?: string;
  montoLiquidoCobro?: number;
  montoRetencionGarantia?: number;
}
import { useAuth } from "@/contexts/AuthContext";
import { PERMISSIONS } from "@/lib/domain/rbac/permissions";
import { aFechaLocal } from "@/lib/utils/fechaChile";
import {
  contarCobrosVencidos,
  facturaACobranza,
  type CuentaEdpCobranza,
} from "@/lib/domain/finanzas/cxcConsolidada";

export interface FinanzasDashboard {
  ingresosRealesMes: number;
  /** Cuentas por Cobrar: facturas emitidas aún no pagadas, sin la retención de garantía. */
  pendienteCobro: number;
  /**
   * Cuentas por Pagar: facturas RECIBIDAS aún no pagadas.
   *
   * Agregado sep-2026. Antes el hook solo sumaba las recibidas ya *pagadas*
   * (`totalGastosMes`), de modo que la deuda con proveedores no se calculaba en
   * ninguna parte. Por eso el "Snapshot Financiero del Mes" del panel principal
   * traía las tres cifras escritas a mano en el componente
   * (145.000.000 / 85.000.000 / 60.000.000): no existía de dónde sacarlas.
   */
  pendientePago: number;
  totalGastosMes: number;
  margenGlobal: number | null;
  facturasPendientesCount: number;
  /**
   * Facturas y EDP en mora, igual que «Cuentas por cobrar». null = no se pudo
   * leer: no equivale a cero.
   */
  cobrosVencidos: number | null;
  /** Cuántas facturas recibidas están pendientes de pago. */
  facturasPorPagarCount: number;
  loading: boolean;
  /**
   * La carga falló. Con `error` las cifras NO son "cero": no se pudieron leer, y
   * la pantalla debe decirlo en vez de mostrar $0 y "0 facturas vencidas", que se
   * leen como "no hay deuda".
   */
  error: boolean;
}

const EMPTY: FinanzasDashboard = {
  ingresosRealesMes: 0,
  pendienteCobro: 0,
  pendientePago: 0,
  totalGastosMes: 0,
  margenGlobal: null,
  facturasPendientesCount: 0,
  cobrosVencidos: null,
  facturasPorPagarCount: 0,
  loading: false,
  error: false,
};

export function useFinanzasDashboard(): FinanzasDashboard {
  const { user, sesion, loading: authLoading } = useAuth();
  const [data, setData] = useState<FinanzasDashboard>({
    ...EMPTY,
    loading: true,
  });

  useEffect(() => {
    if (authLoading) return;

    const fetchData = async () => {
      try {
        if (!user) {
          setData({ ...EMPTY, loading: false });
          return;
        }

        const isGuest = esSesionInvitada(user);
        if (isGuest) {
          setData({ ...EMPTY, loading: false });
          return;
        }

        const organizationId = sesion?.organizationId;
        if (!organizationId) {
          setData({ ...EMPTY, loading: false });
          return;
        }

        // Un rol sin el módulo Finanzas (jefe de terreno, RRHH, bodeguero…)
        // no puede leer facturas: las reglas lo niegan y la consulta solo
        // ensuciaba la consola en cada visita al inicio.
        const rol = sesion?.rolAplicacion;
        if (!rol || !PERMISSIONS.finanzas.includes(rol)) {
          setData({ ...EMPTY, loading: false });
          return;
        }

        const [facturasData, cuentasEdp] = await Promise.all([
          DashboardRepository.getFinanzasFacturacion<FacturaFinanzasResumen>(
            organizationId,
          ),
          // Si solo falla esta lectura, el resto de las cifras sigue siendo válido.
          DashboardRepository.getCuentasPorCobrarPendientes<CuentaEdpCobranza>(
            organizationId,
          ).catch(() => null),
        ]);

        const hoy = new Date();
        const mesActual = hoy.getMonth();
        const anioActual = hoy.getFullYear();

        let ingresosRealesMes = 0;
        let pendienteCobro = 0;
        let totalGastosMes = 0;
        let ingresosTotales = 0; // emitidas pagadas + pendientes (para margen)
        let gastosTotales = 0;
        let facturasPendientesCount = 0;
        let pendientePago = 0;
        let facturasPorPagarCount = 0;

        facturasData.forEach((f) => {
          const monto: number = typeof f.monto === "number" ? f.monto : 0;
          const tipo: string = f.tipo ?? "";
          const estado: string = f.estado ?? "";

          if (tipo.toLowerCase().startsWith("emitida")) {
            if (estado === "Pagada") {
              ingresosTotales += monto;
              // Filtrar por mes actual
              if (f.fechaEmision) {
                const fecha = aFechaLocal(f.fechaEmision) ?? new Date(NaN);
                if (
                  fecha.getMonth() === mesActual &&
                  fecha.getFullYear() === anioActual
                ) {
                  ingresosRealesMes += monto;
                }
              }
            } else if (estado === "Pendiente") {
              ingresosTotales += monto;
              // Lo exigible: la retención de garantía se cobra al cierre de la obra.
              pendienteCobro += facturaACobranza({ ...f, id: "" }).monto;
              facturasPendientesCount++;
            }
          } else if (tipo.toLowerCase().startsWith("recibida")) {
            if (estado === "Pagada") {
              gastosTotales += monto;
              // Filtrar por mes actual
              if (f.fechaEmision) {
                const fecha = aFechaLocal(f.fechaEmision) ?? new Date(NaN);
                if (
                  fecha.getMonth() === mesActual &&
                  fecha.getFullYear() === anioActual
                ) {
                  totalGastosMes += monto;
                }
              }
            } else if (estado === "Pendiente") {
              // Lo que la empresa DEBE. Esta rama no existía: las facturas
              // recibidas sin pagar no se contaban en ningún indicador.
              pendientePago += monto;
              facturasPorPagarCount++;
            }
          }
        });

        // Margen global
        const margenGlobal =
          ingresosTotales > 0
            ? ((ingresosTotales - gastosTotales) / ingresosTotales) * 100
            : null;

        setData({
          ingresosRealesMes,
          pendienteCobro,
          pendientePago,
          totalGastosMes,
          margenGlobal,
          facturasPendientesCount,
          cobrosVencidos: cuentasEdp ? contarCobrosVencidos(facturasData, cuentasEdp, hoy) : null,
          facturasPorPagarCount,
          loading: false,
          error: false,
        });
      } catch (error) {
        console.error("useFinanzasDashboard error:", error);
        setData({ ...EMPTY, loading: false, error: true });
      }
    };

    fetchData();
  }, [user, sesion, authLoading]);

  return data;
}
