"use client";

/**
 * Lecturas propias de «Por resolver hoy»: compras por aprobar y stock crítico.
 *
 * Costo por visita al inicio (sin refresco automático):
 *  - compras: solo las OC pendientes de aprobación de la empresa;
 *  - stock: solo la bodega de la obra activa. Firestore no puede comparar
 *    `stockActual` con `stockCritico` en la consulta, así que el total de la
 *    empresa exigiría leer cada material de cada obra.
 *
 * Quien llama decide si corresponde leer (rol y plan).
 */
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { getOrdenesCompra } from "@/lib/repositories/abastecimientoRepository";
import { contarOcPorAprobar } from "@/lib/services/abastecimientoService";
import { calcularAlertas, getItemsBodega } from "@/lib/services/bodegaService";
import {
  CARGANDO,
  ERROR_LECTURA,
  leido,
  type Lectura,
} from "@/lib/domain/inicio/porResolverHoy";

function useLectura(clave: string | null, leer: () => Promise<number>): Lectura {
  const [dato, setDato] = useState<{ clave: string; lectura: Lectura } | null>(null);
  useEffect(() => {
    if (!clave) return;
    let cancelado = false;
    leer()
      .then((n) => leido(n))
      .catch(() => ERROR_LECTURA)
      .then((lectura) => {
        if (!cancelado) setDato({ clave, lectura });
      });
    return () => {
      cancelado = true;
    };
    // `leer` depende solo de lo que ya va en `clave`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);
  return dato && dato.clave === clave ? dato.lectura : CARGANDO;
}

export function usePorResolverHoy({
  leerCompras,
  obraStockId,
}: {
  leerCompras: boolean;
  /** Obra cuya bodega se revisa; null = no se lee. */
  obraStockId: string | null;
}): { compras: Lectura; stockCritico: Lectura } {
  const { sesion } = useAuth();
  const orgId = sesion?.organizationId ?? null;
  const compras = useLectura(leerCompras && orgId ? `oc:${orgId}` : null, async () =>
    contarOcPorAprobar(await getOrdenesCompra(orgId!, { estado: "PENDIENTE_APROBACION" })),
  );
  const stockCritico = useLectura(orgId && obraStockId ? `stock:${obraStockId}` : null, async () =>
    calcularAlertas(await getItemsBodega(obraStockId!)).length,
  );
  return { compras, stockCritico };
}
