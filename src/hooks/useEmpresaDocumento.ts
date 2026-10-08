"use client";

/**
 * Membrete de la empresa para los documentos que se generan en el navegador
 * (certificados, reportes, presupuestos, memorias). Lee el perfil de la
 * organización una vez y entrega el `EmpresaDocumento` con su logo.
 *
 * Si la lectura falla, entrega un membrete mínimo con el nombre del workspace:
 * un documento sin logo es preferible a no poder exportar.
 */
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import { empresaDocumentoDesdeOrganizacion, type EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";

export function useEmpresaDocumento(): EmpresaDocumento | null {
  const { sesion } = useAuth();
  const [empresa, setEmpresa] = useState<EmpresaDocumento | null>(null);

  useEffect(() => {
    const orgId = sesion?.organizationId;
    if (!orgId) return;
    let cancelado = false;
    organizacionRepository
      .getPerfil(orgId)
      .then((perfil) => {
        if (!cancelado) setEmpresa(empresaDocumentoDesdeOrganizacion(perfil as Record<string, unknown> | null));
      })
      .catch(() => {
        if (!cancelado) setEmpresa(empresaDocumentoDesdeOrganizacion(null));
      });
    return () => {
      cancelado = true;
    };
  }, [sesion?.organizationId]);

  return empresa;
}
