"use client";

import { useState } from "react";
import { DownloadCloud, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { ExportService } from "@/lib/services/ExportService";
import { HRRepository } from "@/lib/repositories/HRRepository";
import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import { codificarLatin1 } from "@/lib/domain/hr/lreArchivo";
import { resolverContratoVigentePorPeriodo } from "@/lib/domain/hr/contratoVigente";
import { useAuth } from "@/contexts/AuthContext";
import type { Finiquito, ContratoTrabajo } from "@/types/rrhh";

export function EnterpriseExportWidget() {
  const { sesion } = useAuth();
  const [loading, setLoading] = useState<string | null>(null);

  /*
   * RETIRADO 2026-08-13 — botón "Test PDF Contrato".
   *
   * Generaba un PDF de contrato laboral con datos ficticios HARDCODEADOS
   * ("Juan Carlos Pérez Soto", RUT 12.345.678-9, sueldo 850.000, empresa
   * "Constructora XYZ" RUT 76.000.000-1), ignorando por completo los datos
   * reales de la organización. Estaba montado en el dashboard PRINCIPAL, es
   * decir, en la primera pantalla que ve cualquier usuario en producción.
   *
   * Era una herramienta de desarrollo dejada en la aplicación. Un contrato de
   * trabajo con datos inventados es un documento peligroso de tener a un clic:
   * la emisión real vive en `/dashboard/rrhh/contratos`, con el trabajador y
   * la empresa verdaderos. Se elimina en vez de "arreglarse" porque este widget
   * es de exportaciones rápidas, no el lugar donde se emiten contratos.
   */

  /**
   * Genera el Libro de Remuneraciones Electrónico del mes en curso.
   *
   * ⚠️ CORREGIDO 2026-08-13 (P1-1) — ANTES ESTO ERA UNA MENTIRA.
   *
   * El cuerpo completo de esta función era:
   *
   *     await new Promise(resolve => setTimeout(resolve, 1000));
   *     toast.success("Archivo LRE Exportado correctamente",
   *                   { description: "Se ha enviado al correo de RRHH." });
   *
   * No generaba archivo ni enviaba correo alguno. El LRE es una obligación
   * mensual e ineludible ante la Dirección del Trabajo, así que el riesgo no
   * era la ausencia de la función: era la CONFIRMACIÓN FALSA. Un usuario que
   * ve "Exportado correctamente" deja de presentarlo, creyendo que ya cumplió.
   *
   * `ExportService.generateLREFile()` ya existía, completo y con validación de
   * RUT, sin ningún consumidor. Aquí simplemente se enchufa.
   */
  const handleExportLRE = async () => {
    if (!sesion?.organizationId) {
      toast.error("No hay una organización activa en la sesión.");
      return;
    }
    setLoading("lre");
    try {
      const periodo = new Date().toISOString().slice(0, 7); // YYYY-MM
      const orgId = sesion.organizationId;

      const [liquidaciones, perfil, finiquitos, contratos, proyectos] = await Promise.all([
        new HRRepository().listLiquidacionesPorPeriodo(orgId, periodo),
        organizacionRepository.getPerfil(orgId),
        RRHHDocumentosRepository.listFiniquitos<Finiquito>(orgId),
        RRHHDocumentosRepository.listContratos<ContratoTrabajo>(orgId),
        new ProjectRepository().listByOrganization(orgId),
      ]);

      if (liquidaciones.length === 0) {
        // Se informa y se detiene: generar un LRE vacío y llamarlo éxito sería
        // repetir el problema que esta corrección viene a eliminar.
        toast.error(`Sin liquidaciones emitidas para el período ${periodo}`, {
          description: "Cierra la nómina del mes antes de generar el LRE.",
        });
        return;
      }

      const empresaRut = (perfil as { rut?: string } | null)?.rut;
      if (!empresaRut) {
        toast.error("Falta el RUT de la empresa", {
          description: "Complétalo en Mi Empresa → Perfil antes de generar el LRE.",
        });
        return;
      }

      // Causal de término (columna 1104, ver `lreArchivo.ts`): solo interesa
      // el finiquito cuyo término cae DENTRO del período que se exporta —
      // un finiquito de un mes anterior no debe aparecer como causal de un
      // trabajador que este mes sigue vigente en la liquidación.
      const finiquitosPorTrabajador: Record<string, Pick<Finiquito, "causal" | "fechaTermino">> = {};
      for (const f of finiquitos) {
        const fechaTermino = f.fechaTermino?.toDate?.();
        if (!fechaTermino) continue;
        if (fechaTermino.toISOString().slice(0, 7) !== periodo) continue;
        finiquitosPorTrabajador[f.trabajadorId] = { causal: f.causal, fechaTermino: f.fechaTermino };
      }

      // Contrato vigente EN EL PERÍODO exportado (no "el primero que
      // aparezca" ni "el vigente hoy") — mismo criterio que `PreviredService`
      // (`resolverContratoVigentePorPeriodo`), para que las fechas de
      // inicio/término de contrato del LRE correspondan al contrato real de
      // ese mes cuando el trabajador tiene renovaciones históricas.
      const contratosDelTrabajador = new Map<string, ContratoTrabajo[]>();
      for (const c of contratos) {
        const lista = contratosDelTrabajador.get(c.trabajadorId);
        if (lista) lista.push(c);
        else contratosDelTrabajador.set(c.trabajadorId, [c]);
      }
      const contratosPorTrabajador: Record<string, Pick<ContratoTrabajo, "fechaInicio" | "fechaTermino">> = {};
      for (const [trabajadorId, lista] of contratosDelTrabajador) {
        const elegido = resolverContratoVigentePorPeriodo(
          lista.map((c) => ({
            ...c,
            fechaInicioMs: c.fechaInicio?.toMillis?.() ?? 0,
            fechaTerminoMs: c.fechaTermino?.toMillis?.(),
          })),
          periodo,
        );
        if (elegido) {
          contratosPorTrabajador[trabajadorId] = {
            fechaInicio: elegido.fechaInicio,
            fechaTermino: elegido.fechaTermino,
          };
        }
      }

      const rutObraPorProyecto: Record<string, string> = {};
      for (const p of proyectos) {
        if (typeof p.rutObra === "string" && p.rutObra) rutObraPorProyecto[p.id] = p.rutObra;
      }

      const csv = ExportService.generateLREFile(liquidaciones, empresaRut, {
        finiquitosPorTrabajador,
        contratosPorTrabajador,
        rutObraPorProyecto,
      });

      // Descarga real en el navegador, codificada en Latin-1/ANSI — el
      // instructivo de carga LRE exige esa codificación (ver
      // `codificarLatin1` en `lreArchivo.ts`); un CSV en UTF-8 con tildes
      // podría mostrarse corrupto en el sistema de la DT.
      const nombreArchivo = `${ExportService.nombreArchivoLRE(empresaRut, periodo)}.csv`;
      // `as BufferSource` — TS 5.7+ distingue ArrayBuffer de ArrayBufferLike
      // en el tipo de Blob, pero un Uint8Array recién creado (como el que
      // devuelve `codificarLatin1`) siempre está respaldado por un
      // ArrayBuffer real, nunca por un SharedArrayBuffer.
      const blob = new Blob([codificarLatin1(csv) as unknown as BufferSource], {
        type: "text/csv;charset=iso-8859-1;",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nombreArchivo;
      a.click();
      URL.revokeObjectURL(url);

      toast.success(`LRE ${periodo} generado`, {
        description: `${liquidaciones.length} liquidaciones. Revísalo antes de presentarlo a la DT — formato acercado al oficial, no certificado byte a byte (ver detalle en el código).`,
      });
    } catch (error) {
      toast.error("Error generando el LRE", {
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setLoading(null);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2 }}
      className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-5 flex flex-col justify-between h-full relative group"
    >
      <div className="flex items-center gap-2 mb-4">
        <DownloadCloud className="text-[var(--status-info)]" size={18} />
        <h3 className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-[0.14em]">
          Exportaciones Rápidas
        </h3>
      </div>

      <div className="flex flex-col gap-3">
        <button
          onClick={handleExportLRE}
          disabled={loading !== null}
          className="flex items-center justify-between p-3 bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] hover:bg-[color-mix(in_srgb,var(--primary)_20%,transparent)] border border-[color-mix(in_srgb,var(--primary)_20%,transparent)] rounded-xl transition-colors disabled:opacity-50"
        >
          <div className="flex items-center gap-3">
            <DownloadCloud size={16} className="text-[var(--primary)]" />
            <span className="text-[13px] font-bold text-[var(--primary)]">Generar LRE Mensual</span>
          </div>
          {loading === "lre" && <Loader2 size={14} className="animate-spin text-[var(--primary)]" />}
        </button>
      </div>
    </motion.div>
  );
}
