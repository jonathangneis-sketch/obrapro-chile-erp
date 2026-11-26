import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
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
}
import { useAuth } from "@/contexts/AuthContext";
import { PERMISSIONS } from "@/lib/domain/rbac/permissions";
import { aFechaLocal, esFechaVencida } from "@/lib/utils/fechaChile";

export interface FinanzasDashboard {
  ingresosRealesMes: number;
  /** Cuentas por Cobrar: facturas emitidas aún no pagadas. */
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
  facturasVencidasCount: number;
  /** Cuántas facturas recibidas están pendientes de pago. */
  facturasPorPagarCount: number;
  loading: boolean;
}

const EMPTY: FinanzasDashboard = {
  ingresosRealesMes: 0,
  pendienteCobro: 0,
  pendientePago: 0,
  totalGastosMes: 0,
  margenGlobal: null,
  facturasPendientesCount: 0,
  facturasVencidasCount: 0,
  facturasPorPagarCount: 0,
  loading: false,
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

        const facturasData =
          await DashboardRepository.getFinanzasFacturacion<FacturaFinanzasResumen>(
            organizationId,
          );

        const hoy = new Date();
        const mesActual = hoy.getMonth();
        const anioActual = hoy.getFullYear();

        let ingresosRealesMes = 0;
        let pendienteCobro = 0;
        let totalGastosMes = 0;
        let ingresosTotales = 0; // emitidas pagadas + pendientes (para margen)
        let gastosTotales = 0;
        let facturasPendientesCount = 0;
        let facturasVencidasCount = 0;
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
              pendienteCobro += monto;
              facturasPendientesCount++;
              // Verificar si está vencida
              if (f.fechaVencimiento) {
                if (esFechaVencida(f.fechaVencimiento, hoy)) {
                  facturasVencidasCount++;
                }
              }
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
          facturasVencidasCount,
          facturasPorPagarCount,
          loading: false,
        });
      } catch (error) {
        const msg = mensajeErrorUsuario(error, "");
        const isPermission =
          msg.toLowerCase().includes("permission") ||
          msg.toLowerCase().includes("insufficient");
        if (isPermission) {
          setData({ ...EMPTY, loading: false });
        } else {
          console.error("useFinanzasDashboard error:", error);
          setData({ ...EMPTY, loading: false });
        }
      }
    };

    fetchData();
  }, [user, sesion, authLoading]);

  return data;
}
