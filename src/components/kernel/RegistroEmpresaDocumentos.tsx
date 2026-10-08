"use client";

/**
 * Deja disponible el membrete de la empresa (nombre, RUT y logo) para los
 * generadores de PDF del navegador: memorias técnicas, presupuestos, APU y
 * planillas. Se monta una vez en el layout del panel; no dibuja nada.
 */
import { useEffect } from "react";
import { useEmpresaDocumento } from "@/hooks/useEmpresaDocumento";
import { registrarEmpresaDocumentos } from "@/lib/pdf/marca/empresaActual";

export function RegistroEmpresaDocumentos() {
  const empresa = useEmpresaDocumento();
  useEffect(() => {
    if (empresa) registrarEmpresaDocumentos(empresa);
  }, [empresa]);
  return null;
}
