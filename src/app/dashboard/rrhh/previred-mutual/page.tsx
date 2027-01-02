"use client";

import { toast } from "sonner";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { B2BButton } from "@/components/b2b/B2BButton";
import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { HRRepository } from "@/lib/repositories/HRRepository";
import {
  filasPrevisionalesDesdeLiquidaciones,
  totalizarFilasPrevisionales,
} from "@/lib/domain/hr/resumenPrevisional";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import { fechaISOLocal } from "@/lib/utils/fechaChile";
import { authFetch } from "@/lib/utils/authFetch";
import {
  Download,
  ShieldAlert,
  TrendingUp,
  AlertCircle,
  Calendar,
  Shield,
} from "lucide-react";
import {
  getTasaAFP,
  TASA_SALUD_LEGAL,
  getTasaCesantiaTrabajador,
  getTasaCesantiaEmpleador,
  TASA_MUTUAL_BASICA,
  TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL,
  TASA_MUTUAL_ADICIONAL_TOPE,
  calcularTasaMutualTotal,
  getTasaSIS,
  sisIncluidoEnReforma,
  aplicarTopeImponible,
  calcularAporteReformaEmpleador,
  resolverTopesPrevisionales,
  type TipoContratoCesantia,
} from "@/lib/domain/hr/previredIndicadores";
import { evaluarCesantiaOnceAnios, fechaIngresoISODeTimestamp } from "@/lib/domain/hr/antiguedadServicio";
import {
  avisosParametrosLegales,
  parametrosEmpleadorDesdePerfil,
  type AvisoLegal,
} from "@/lib/domain/hr/parametrosLiquidacion";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import { reformaSinDeclararEnArchivo } from "@/lib/domain/hr/previredArchivo";
import { AvisosLegales } from "@/components/rrhh/AvisosLegales";
import { RevisionArchivoPrevired } from "@/components/rrhh/RevisionArchivoPrevired";
import {
  indicadoresEconomicosService,
  esIndicadorDeRespaldo,
} from "@/lib/services/indicadoresEconomicosService";
import { AvisoIndicadoresRespaldo } from "@/components/rrhh/AvisoIndicadoresRespaldo";
import { parametrosLegalesService } from "@/lib/services/parametrosLegalesService";
import { PreviredService, type ResultadoArchivoPrevired } from "@/lib/services/PreviredService";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";

interface TrabajadorDetalle {
  id: string;
  rut: string;
  nombre: string;
  apellidoPat: string;
  apellidoMat: string;
  dias: number;
  rentaImponible: number;
  afp: number;
  salud: number;
  cesantiaTrab: number;
  cesantiaEmp: number;
  mutual: number;
  /** Seguro de Invalidez y Sobrevivencia (DL 3.500) — cargo del empleador. */
  sis: number;
  /** Cotización del empleador Ley 21.735. */
  reforma: number;
  totalDescuentos: number;
  liquido: number;
  /** false si trab.afp no coincide con ninguna AFP conocida (ver previredIndicadores). */
  afpReconocida: boolean;
}

interface PreviredSummary {
  totalTrabajadores: number;
  totalImponible: number;
  totalAFP: number;
  totalSalud: number;
  totalCesantia: number;
  totalMutual: number;
  totalSIS: number;
  totalReforma: number;
  totalAPagar: number;
  /** Cantidad de trabajadores cuya AFP no se pudo reconocer — requieren corrección de ficha. */
  trabajadoresAfpNoReconocida: number;
}

export default function PreviredMutualPage() {
  const { user, sesion } = useAuth();
  const [loading, setLoading] = useState(true);
  /** true si la UF/UTM del período vinieron del respaldo local y no del cron. */
  const [indicadoresEnRespaldo, setIndicadoresEnRespaldo] = useState(false);
  const [indicadorDesactualizadoDesde, setIndicadorDesactualizadoDesde] = useState<string | null>(null);
  // AAAA-MM en hora local (toISOString da el mes siguiente desde las ~20:00 del último día).
  const [periodo, setPeriodo] = useState(() => fechaISOLocal().slice(0, 7));
  /** "liquidaciones": cifras reales del período (las del archivo). "estimacion": sueldo base de la ficha. */
  const [fuente, setFuente] = useState<"liquidaciones" | "estimacion">("estimacion");
  /** Activos del período sin liquidación emitida: no entran al archivo Previred. */
  const [sinLiquidar, setSinLiquidar] = useState<string[]>([]);
  /** Lo que falta en el último archivo descargado. */
  const [revision, setRevision] = useState<Pick<ResultadoArchivoPrevired, "incompletos" | "advertencias"> | null>(null);
  const [avisosPeriodo, setAvisosPeriodo] = useState<AvisoLegal[]>([]);
  const [detalles, setDetalles] = useState<TrabajadorDetalle[]>([]);
  const [summary, setSummary] = useState<PreviredSummary | null>(null);
  const [valorUF, setValorUF] = useState<number | null>(null);
  /**
   * Tasa adicional diferenciada de mutualidad (Ley 16.744, DS 67) — antes
   * hardcodeada en "+0.00%" en la UI, como si ninguna empresa tuviera nunca
   * cotización adicional. Parte con el valor REFERENCIAL de construcción
   * (ver previredIndicadores.ts) pero es editable: la tasa real la fija la
   * mutualidad de cada empresa según su propia siniestralidad.
   */
  const [tasaMutualAdicional, setTasaMutualAdicional] = useState(
    TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL,
  );
  /**
   * Código de actividad económica SII de la empresa (`Organizacion.codigoActividadSII`,
   * agregado 2026-08-21). Se muestra acá como referencia — el archivo Previred
   * de 105 columnas NO tiene ningún campo para esto (verificado contra el
   * layout oficial completo), así que no viaja en el TXT descargado; queda
   * disponible para otros trámites que sí lo pidan (F30, registro DT/SII).
   */
  const [actividadSII, setActividadSII] = useState<{ codigo?: string; origen: string } | null>(null);
  /** `true` cuando la tasa adicional viene del perfil de la empresa (no la referencial). */
  const [tasaMutualDelPerfil, setTasaMutualDelPerfil] = useState(false);

  // Misma tasa adicional de mutual que usan las liquidaciones
  // (`parametrosEmpleadorDesdePerfil`): la del perfil de la empresa. Sin dato
  // en el perfil queda la referencial de construcción, y se dice.
  useEffect(() => {
    const orgId = sesion?.organizationId;
    if (!orgId || esSesionInvitada(user)) return;
    let cancelado = false;
    organizacionRepository
      .getPerfil(orgId)
      .then((perfil) => {
        if (cancelado) return;
        const empleador = parametrosEmpleadorDesdePerfil(perfil as Record<string, unknown> | null);
        setTasaMutualAdicional(empleador.tasaMutualAdicional);
        setTasaMutualDelPerfil(empleador.tasaMutualConocida);
      })
      .catch((err) => {
        console.error("[Previred] No se pudo leer el perfil de la empresa:", err);
        if (!cancelado) {
          toast.warning("No se pudo leer la tasa de mutual del perfil de la empresa: la estimación usa la referencial de construcción.");
        }
      });
    return () => {
      cancelado = true;
    };
  }, [sesion?.organizationId, user]);

  useEffect(() => {
    if (!sesion?.organizationId) return;
    PreviredService.resolverActividadEconomicaSII(sesion.organizationId)
      .then(setActividadSII)
      .catch(() => setActividadSII(null));
  }, [sesion?.organizationId]);

  // UF del período que se está estimando (`periodo`), no la de "hoy" —
  // auditoría 2026-09-16: esta pantalla proyecta el costo previsional de un
  // período elegible, y usaba la UF del día en que se abría la pantalla en
  // vez de la del período seleccionado.
  useEffect(() => {
    let cancelado = false;
    setValorUF(null);
    setRevision(null);
    indicadoresEconomicosService
      .getDelPeriodoOFallback(periodo)
      .then((ind) => {
        if (cancelado) return;
        setValorUF(ind.uf || null);
        setIndicadoresEnRespaldo(esIndicadorDeRespaldo(ind.fuente));
        setIndicadorDesactualizadoDesde(ind.desactualizado ? ind.fechaDato : null);
      })
      .catch((err) => {
        console.error("[Previred] No se pudo leer la UF del período:", err);
        if (!cancelado) {
          setValorUF(null);
          toast.error("No se pudo obtener la UF del período: los topes imponibles no se aplicaron.");
        }
      });
    return () => {
      cancelado = true;
    };
  }, [periodo]);

  useEffect(() => {
    const isGuest = esSesionInvitada(user);

    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }

    let cancelado = false;
    const fetchData = async () => {
      try {
        setLoading(true);
        const orgId = sesion.organizationId;

        const [activos, liquidacionesPeriodo, parametrosVivos] = await Promise.all([
          rrhhDocumentosApplicationService.listTrabajadoresActivos(orgId),
          new HRRepository().listLiquidacionesPorPeriodo(orgId, periodo),
          parametrosLegalesService.getParaLiquidacion(periodo),
        ]);
        if (cancelado) return;
        // Mismos topes vivos del período que usa la liquidación (D07-02).
        const topes = resolverTopesPrevisionales(parametrosVivos, periodo);
        // Topes o tasas del período sin publicar (p. ej. enero 2027): se avisa aquí también.
        setAvisosPeriodo(avisosParametrosLegales({ periodo, vivos: parametrosVivos }));

        // Fuente real: las liquidaciones emitidas del período, la misma que usa
        // el archivo Previred. Sin ninguna, se estima desde la ficha y el
        // archivo no se puede generar (el servidor lo rechaza igual).
        const filasReales = filasPrevisionalesDesdeLiquidaciones(liquidacionesPeriodo, valorUF, topes);
        if (filasReales.length > 0) {
          const declarados = new Set(
            liquidacionesPeriodo.filter((l) => l.estado !== "borrador").map((l) => l.trabajadorId),
          );
          setSinLiquidar(
            activos
              .filter((t) => !declarados.has(t.id))
              .map((t) => `${t.nombres} ${t.apellidos}`.trim()),
          );
          setFuente("liquidaciones");
          setDetalles(filasReales.map((f) => ({ ...f, apellidoPat: "", apellidoMat: "" })));
          setSummary(totalizarFilasPrevisionales(filasReales));
          return;
        }

        setFuente("estimacion");
        setSinLiquidar([]);
        let tImponible = 0;
        let tAFP = 0;
        let tSalud = 0;
        let tCesantia = 0;
        let tMutual = 0;
        let tSIS = 0;
        let tReforma = 0;
        let trabajadoresAfpNoReconocida = 0;
        const list: TrabajadorDetalle[] = [];

        activos.forEach((trab) => {
          const base = trab.sueldoBase || 0;
          const tipoContrato = (trab.tipoContrato ||
            "indefinido") as TipoContratoCesantia;
          // Tope imponible real (90 UF) — sin UF del día, se calcula sobre
          // el 100% de la renta (mejor sobreestimar que fallar en silencio).
          const baseCotizable = valorUF
            ? aplicarTopeImponible(base, topes.topeImponibleUF, valorUF)
            : base;

          const tasaAFPInfo = getTasaAFP(trab.afp);
          if (!tasaAFPInfo) trabajadoresAfpNoReconocida++;

          const afp = baseCotizable * (tasaAFPInfo?.tasaTotal ?? 0);
          const salud = baseCotizable * TASA_SALUD_LEGAL;
          // Regla de los 11 años (Ley 19.728 art. 9): antigüedad desde la fecha de ingreso.
          const fechaIngresoISO = fechaIngresoISODeTimestamp(trab.fechaIngreso);
          const cumpleOnceAnios =
            tipoContrato === "indefinido" &&
            evaluarCesantiaOnceAnios(fechaIngresoISO, periodo).estado === "aplica";
          const cesantiaTrab =
            baseCotizable * getTasaCesantiaTrabajador(tipoContrato, { cumpleOnceAnios });
          const cesantiaEmp =
            baseCotizable * getTasaCesantiaEmpleador(tipoContrato, { cumpleOnceAnios });
          const mutual = baseCotizable * calcularTasaMutualTotal(tasaMutualAdicional);
          // Desde ago-2026 el SIS ya está dentro del 3,5 % de la reforma: no se suma aparte.
          const sis = sisIncluidoEnReforma(periodo) ? 0 : baseCotizable * getTasaSIS(periodo);
          const reforma = calcularAporteReformaEmpleador(baseCotizable, periodo).total;

          const totalDescuentos = afp + salud + cesantiaTrab;
          const liquido = base - totalDescuentos;

          const partesApellido = trab.apellidos?.split(" ") || [];

          list.push({
            id: trab.id,
            rut: trab.rut || "",
            nombre: trab.nombres || "",
            apellidoPat: partesApellido[0] || "",
            apellidoMat: partesApellido[1] || "",
            dias: 30, // estimación: mes completo
            rentaImponible: base,
            afp,
            salud,
            cesantiaTrab,
            cesantiaEmp,
            mutual,
            sis,
            reforma,
            totalDescuentos,
            liquido,
            afpReconocida: !!tasaAFPInfo,
          });

          tImponible += base;
          tAFP += afp;
          tSalud += salud;
          tCesantia += cesantiaTrab + cesantiaEmp;
          tMutual += mutual;
          tSIS += sis;
          tReforma += reforma;
        });

        setDetalles(list);
        setSummary({
          totalTrabajadores: list.length,
          totalImponible: tImponible,
          totalAFP: tAFP,
          totalSalud: tSalud,
          totalCesantia: tCesantia,
          totalSIS: tSIS,
          totalReforma: tReforma,
          trabajadoresAfpNoReconocida,
          totalMutual: tMutual,
          totalAPagar: tAFP + tSalud + tCesantia + tMutual + tSIS + tReforma,
        });
      } catch (error) {
        if (cancelado) return;
        console.error("Error fetching previred data", error);
        setDetalles([]);
        setSummary(null);
        toast.error(
          "No se pudieron calcular las cotizaciones Previred/Mutual. Revisa tu conexión y recarga.",
        );
      } finally {
        if (!cancelado) setLoading(false);
      }
    };
    void fetchData();
    return () => {
      cancelado = true;
    };
  }, [user, sesion, periodo, valorUF, tasaMutualAdicional]);

  const handleDownloadTXT = async () => {
    if (fuente !== "liquidaciones" || detalles.length === 0 || !sesion?.organizationId) return;

    try {
      // La organización sale del token verificado en el servidor; no se envía en el body.
      const res = await authFetch(`/api/integraciones/previred/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ periodo }),
      });

      if (!res.ok) {
        // El servidor explica el motivo (p. ej. "No hay liquidaciones cerradas
        // para el período…"): se muestra en vez de un error genérico.
        let motivo = "";
        try {
          motivo = ((await res.json()) as { error?: string }).error ?? "";
        } catch {
          /* respuesta sin JSON */
        }
        throw new Error(motivo || "Error al generar archivo Previred");
      }

      const archivo = (await res.json()) as Pick<ResultadoArchivoPrevired, "csv" | "incompletos" | "advertencias"> & {
        nombreArchivo: string;
      };
      setRevision({ incompletos: archivo.incompletos, advertencias: archivo.advertencias });

      // Generar Blob
      const blob = new Blob([archivo.csv], {
        type: "text/plain;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute(
        "download",
        archivo.nombreArchivo,
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      if (archivo.incompletos.length > 0) {
        toast.warning(
          `El archivo está incompleto: faltan datos de ${archivo.incompletos.length} trabajador(es). Mira el detalle arriba antes de subirlo.`,
          { duration: 10000 },
        );
      } else {
        toast.success("Archivo generado. Valídalo en Previred antes de pagar.");
      }
    } catch (err) {
      console.error(err);
      toast.error(
        err instanceof Error && err.message
          ? err.message
          : "No se pudo generar el archivo Previred. Inténtalo de nuevo.",
      );
    }
  };

  if (loading && !summary) {
    return (
      <div className="flex items-center justify-center py-24">
        <p className="text-[var(--text-muted)] text-cuerpo animate-pulse">
          Calculando obligaciones previsionales...
        </p>
      </div>
    );
  }

  return (
    <div className="p-4 @md:p-6 @3xl:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {(indicadoresEnRespaldo || indicadorDesactualizadoDesde) && (
        <AvisoIndicadoresRespaldo
          periodo={periodo}
          desactualizadoDesde={indicadoresEnRespaldo ? null : indicadorDesactualizadoDesde}
        />
      )}
      <AvisosLegales avisos={avisosPeriodo} />
      {revision && (revision.incompletos.length > 0 || revision.advertencias.length > 0) && (
        <RevisionArchivoPrevired incompletos={revision.incompletos} advertencias={revision.advertencias} />
      )}
      <EncabezadoPagina
        seccion="Recursos humanos"
        icono={Shield}
        titulo="Previred y Mutual"
        descripcion="Cotizaciones AFP/ISAPRE · Acreditación F30-1 · Ley 20.123"
        acciones={
          <>
            <div className="flex items-center gap-2 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-4 py-2 shadow-sm">
              <Calendar size={18} aria-hidden className="text-[var(--text-secondary)]" />
              <input
                type="month"
                value={periodo}
                onChange={(e) => setPeriodo(e.target.value)}
                aria-label="Período"
                className="min-h-8 min-w-0 border-none bg-transparent text-[var(--text-primary)] outline-none foco-visible text-cuerpo font-bold"
              />
            </div>
            <B2BButton
              onClick={handleDownloadTXT}
              disabled={fuente !== "liquidaciones" || detalles.length === 0}
              title={
                fuente !== "liquidaciones"
                  ? "Emite las liquidaciones del período para poder generar el archivo"
                  : undefined
              }
              tamano="lg" className="flex"
            >
              <Download size={18} strokeWidth={2.5} aria-hidden />
              Descargar TXT (105)
            </B2BButton>
          </>
        }
      />

      {/* ── Banner: valores estimados ─────────────────────────────────────────── */}
      <div
        className="flex items-start gap-4 p-4 rounded-2xl text-caption font-medium"
        style={{
          background: "color-mix(in srgb, var(--primary) 8%, transparent)",
          border: "1px solid color-mix(in srgb, var(--primary) 20%, transparent)",
          color: "var(--text-secondary)",
        }}
      >
        <AlertCircle
          aria-hidden
          size={18}
          strokeWidth={2.5}
          style={{ color: "var(--primary)", marginTop: 1.0, flexShrink: 0 }}
        />
        <span>
          {fuente === "liquidaciones" ? (
            <>
              <strong style={{ color: "var(--text-primary)" }}>
                Montos tomados de las liquidaciones emitidas del período.
              </strong>{" "}
              Son las mismas cifras que declara el archivo Previred (los borradores no se incluyen).
              {summary && summary.totalReforma > 0 && reformaSinDeclararEnArchivo(periodo) && (
                <span className="mt-2 block">
                  <strong style={{ color: "var(--status-warning)" }}>
                    El archivo de este período no incluye la cotización del empleador de la reforma previsional
                    (Ley 21.735): {formatCLP(summary.totalReforma)}.
                  </strong>{" "}
                  Decláralo directamente en Previred. Desde las remuneraciones de agosto 2026 sí va en el archivo.
                </span>
              )}
            </>
          ) : (
            <>
              <strong style={{ color: "var(--text-primary)" }}>
                Estimación desde el sueldo base de la ficha: este período aún no tiene liquidaciones emitidas.
              </strong>{" "}
              Emite las liquidaciones en el módulo de{" "}
              <strong style={{ color: "var(--primary)" }}>Liquidaciones</strong>{" "}
              para obtener los importes definitivos y poder descargar el archivo.
            </>
          )}
        </span>
      </div>

      {!summary || summary.totalTrabajadores === 0 ? (
        <B2BPanel vacio relleno="amplio" className="text-center flex flex-col items-center">
          <div className="w-16 h-16 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center mb-4">
            <ShieldAlert aria-hidden size={28} className="text-[var(--text-muted)]" strokeWidth={2} />
          </div>
          <p className="text-[var(--text-muted)] text-cuerpo font-bold">
            No hay trabajadores activos ni liquidaciones emitidas en este período.
          </p>
        </B2BPanel>
      ) : (
        <div className="flex flex-col gap-8">
          {summary && summary.trabajadoresAfpNoReconocida > 0 && (
            <div className="flex items-center gap-4 p-4 bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-error)_25%,transparent)] rounded-2xl text-[var(--status-error)] text-caption font-bold shadow-sm">
              <AlertCircle aria-hidden size={18} strokeWidth={2.5} />
              {summary.trabajadoresAfpNoReconocida} trabajador(es) con AFP no reconocida — su cotización AFP se calculó en $0 en este resumen. Corrige el nombre de la AFP en su ficha.
            </div>
          )}

          {fuente === "liquidaciones" && sinLiquidar.length > 0 && (
            <div className="flex items-start gap-4 p-4 bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_25%,transparent)] rounded-2xl text-[var(--status-warning)] text-caption font-bold shadow-sm">
              <AlertCircle aria-hidden size={18} strokeWidth={2.5} className="shrink-0 mt-2" />
              <span>
                {sinLiquidar.length} trabajador(es) activo(s) sin liquidación emitida en {periodo} no entran al archivo:{" "}
                {sinLiquidar.slice(0, 6).join(", ")}
                {sinLiquidar.length > 6 ? "…" : ""}.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 @5xl:grid-cols-3 gap-6">
            <div className="@5xl:col-span-2 space-y-6 min-w-0">
              {/* Panel Principal */}
              <B2BPanel relleno="amplio">
                <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
                  <h2 className="text-cuerpo font-extrabold uppercase tracking-[0.1em] text-[var(--primary)] flex items-center gap-4">
                    <TrendingUp aria-hidden size={20} strokeWidth={2.5} /> Resumen Periodo
                  </h2>
                  <span className="px-4 py-2 bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border border-[color-mix(in_srgb,var(--status-success)_20%,transparent)] rounded-xl text-caption font-extrabold uppercase tracking-[0.1em]">
                    {fuente === "liquidaciones" ? "Según liquidaciones" : "Estimación"}
                  </span>
                </div>

                <div className="grid grid-cols-1 @xl:grid-cols-2 gap-4 mb-8">
                  <div className="bg-[var(--bg-elevated)] p-4 @md:p-6 rounded-2xl border border-[var(--border-subtle)] min-w-0">
                    <div className="text-caption font-extrabold text-[var(--text-muted)] uppercase tracking-[0.2em] mb-2">
                      Trabajadores
                    </div>
                    <div className="text-titulo font-black font-sora text-[var(--text-primary)]">
                      {summary.totalTrabajadores}
                    </div>
                  </div>
                  <div className="bg-[var(--bg-elevated)] p-4 @md:p-6 rounded-2xl border border-[var(--border-subtle)] min-w-0">
                    <div className="text-caption font-extrabold text-[var(--text-muted)] uppercase tracking-[0.2em] mb-2">
                      Renta Imponible
                    </div>
                    <div className="text-titulo @7xl:text-titulo font-black font-sora text-[var(--text-primary)] tracking-tight tabular-nums break-words">
                      {formatCLP(summary.totalImponible)}
                    </div>
                  </div>
                </div>

                <div className="bg-[var(--bg-base)] rounded-2xl border border-[var(--border-subtle)] overflow-hidden shadow-inner">
                  {[
                    { label: "Fondo de Pensiones (AFP)", value: summary.totalAFP },
                    { label: "Instituciones de Salud (Salud 7%)", value: summary.totalSalud },
                    { label: "Seguro Cesantía (AFC Trab. + Emp.)", value: summary.totalCesantia },
                    { label: `Seguro Accidentes (Mutual ${(calcularTasaMutualTotal(tasaMutualAdicional) * 100).toFixed(2)}%)`, value: summary.totalMutual },
                    sisIncluidoEnReforma(periodo)
                      ? { label: `SIS (${(getTasaSIS(periodo) * 100).toFixed(2).replace(".", ",")}%) — incluido en la cotización de la reforma`, value: 0 }
                      : { label: `Seguro Invalidez y Sobrevivencia (${(getTasaSIS(periodo) * 100).toFixed(2).replace(".", ",")}%)`, value: summary.totalSIS },
                    ...(summary.totalReforma > 0
                      ? [{ label: "Cotización empleador reforma previsional (Ley 21.735)", value: summary.totalReforma }]
                      : []),
                  ].map((item, i) => (
                    <div key={i} className="flex flex-wrap justify-between items-center gap-x-4 gap-y-2 p-4 border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors">
                      <span className="text-caption font-medium text-[var(--text-secondary)]">{item.label}</span>
                      <span className="text-cuerpo font-bold font-mono text-[var(--text-primary)] whitespace-nowrap tabular-nums">{formatCLP(item.value)}</span>
                    </div>
                  ))}
                  <div className="p-6 bg-[var(--text-primary)] flex flex-wrap justify-between items-center gap-x-4 gap-y-2 text-[var(--bg-surface)]">
                    <span className="text-caption font-extrabold uppercase tracking-[0.1em]">Total a Pagar en Previred</span>
                    <span className="text-titulo font-black font-sora tracking-tight whitespace-nowrap tabular-nums">{formatCLP(summary.totalAPagar)}</span>
                  </div>
                </div>
              </B2BPanel>
            </div>

            <div className="space-y-6">
              {/* Mutual Card */}
              <B2BPanel relleno="amplio">
                <h3 className="text-caption font-extrabold uppercase tracking-[0.1em] text-[var(--status-warning)] mb-4 flex items-center gap-2">
                  <ShieldAlert aria-hidden size={16} strokeWidth={2.5} /> Detalle Mutual
                </h3>
                <p className="text-caption text-[var(--text-secondary)] font-medium mb-4 leading-relaxed">
                  La Tasa de Cotización Básica es del {(TASA_MUTUAL_BASICA * 100).toFixed(2)}% de las remuneraciones imponibles. La cotización adicional (DS 110 por actividad, hasta 3,4 %; DS 67 diferenciada, hasta 6,8 %) depende de TU empresa — configúrala aquí cuando tu mutualidad te la informe.
                </p>
                <div className="space-y-2 mb-4">
                  <label htmlFor="previred-tasa-mutual-adicional" className="text-caption font-bold text-[var(--text-muted)] block">
                    Tasa adicional diferenciada (%)
                  </label>
                  <input
                    id="previred-tasa-mutual-adicional"
                    type="number"
                    min={0}
                    max={TASA_MUTUAL_ADICIONAL_TOPE * 100}
                    step={0.01}
                    value={Number((tasaMutualAdicional * 100).toFixed(2))}
                    onChange={(e) => setTasaMutualAdicional(Math.max(0, Number(e.target.value)) / 100)}
                    className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo font-bold outline-none focus:border-[var(--primary)]"
                  />
                  <span className="text-caption text-[var(--text-muted)] block">
                    {tasaMutualDelPerfil
                      ? "Tasa adicional tomada del perfil de la empresa (la misma que usan las liquidaciones)."
                      : `Referencial construcción: ${(TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL * 100).toFixed(1)}% — NO es un valor legal fijo, es solo un supuesto de partida. Registra la tasa de tu mutual en el perfil de la empresa.`}
                    {fuente === "liquidaciones" && (
                      <> Con liquidaciones emitidas se usa la tasa registrada en cada una; este campo solo afecta la estimación.</>
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-4 bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] p-4 rounded-xl border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] text-[var(--status-warning)] text-caption font-bold">
                  <AlertCircle aria-hidden size={16} strokeWidth={2.5} />
                  <span>
                    Tasa actual: {(TASA_MUTUAL_BASICA * 100).toFixed(2)}% + {(tasaMutualAdicional * 100).toFixed(2)}%
                  </span>
                </div>
              </B2BPanel>

              {/* Pasos Card */}
              <B2BPanel relleno="amplio">
                <h3 className="text-caption font-extrabold uppercase tracking-[0.1em] text-[var(--text-primary)] mb-4">
                  Instrucciones
                </h3>
                <ol className="list-decimal pl-4 space-y-4 text-caption font-medium text-[var(--text-secondary)]">
                  <li>Selecciona el mes y año correspondiente.</li>
                  <li>Haz clic en <strong className="text-[var(--text-primary)]">Descargar TXT (105)</strong> para obtener el archivo.</li>
                  <li>
                    Ingresa a <a href="https://www.previred.com" target="_blank" rel="noreferrer" className="text-[var(--primary)] hover:underline font-bold">previred.com</a>.
                  </li>
                  <li>Sube el archivo en la opción “Software de Remuneraciones” (formato 105 columnas).</li>
                </ol>
                <div className="flex items-start gap-4 bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] p-4 rounded-xl border border-[color-mix(in_srgb,var(--status-error)_20%,transparent)] text-[var(--status-error)] text-caption font-bold mt-4">
                  <AlertCircle aria-hidden size={16} strokeWidth={2.5} className="flex-shrink-0 mt-2" />
                  <span>
                    Trabajadores con previsión Isapre salen con la columna 75 (institución de salud) en blanco —
                    el sistema no registra CUÁL Isapre, solo si es Isapre o Fonasa. Complétala a mano antes de subir el archivo.
                  </span>
                </div>
              </B2BPanel>

              {/* Actividad Económica SII */}
              <B2BPanel relleno="amplio">
                <h3 className="text-caption font-extrabold uppercase tracking-[0.1em] text-[var(--text-primary)] mb-4">
                  Actividad Económica (SII)
                </h3>
                {actividadSII?.codigo ? (
                  <>
                    <p className="text-titulo font-black font-mono text-[var(--text-primary)]">{actividadSII.codigo}</p>
                    <p className="text-caption text-[var(--text-secondary)] mt-2">
                      {actividadSII.origen === "empresa" ? "Definida a nivel de empresa (Mi Empresa → Perfil)." : "Definida en la obra."}
                    </p>
                  </>
                ) : (
                  <p className="text-caption text-[var(--text-secondary)]">
                    Sin código configurado — complétalo en Mi Empresa → Perfil.
                  </p>
                )}
                <p className="text-caption text-[var(--text-muted)] mt-4 leading-relaxed">
                  Informativo: el archivo Previred de 105 columnas no tiene un campo para este dato (verificado contra el
                  layout oficial), así que no se incluye en el TXT descargado.
                </p>
              </B2BPanel>
            </div>
          </div>

          {/* Tabla de Detalle de Trabajadores */}
          <B2BPanel className="overflow-hidden mt-8">
            <div className="px-4 @md:px-8 py-6 border-b border-[var(--border-subtle)] flex flex-wrap justify-between items-center gap-2 bg-[var(--bg-elevated)]">
              <h3 className="text-cuerpo font-black tracking-tight text-[var(--text-primary)] font-sora">
                Detalle por Trabajador
              </h3>
              <span className="px-4 py-1 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-lg text-caption font-bold text-[var(--text-muted)]">
                {detalles.length} registros
              </span>
            </div>
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Detalle por trabajador">
              <table className="w-full min-w-[1000px] text-left border-collapse [&_td]:whitespace-nowrap">
                <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                  <tr>
                    {["Nombre", "RUT", "Días", "Imponible", "AFP", "Salud", "Cesantía", "Mutual", "Líquido"].map((h) => (
                      <th key={h} className="px-8 py-6 text-caption font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {detalles.map((t) => (
                    <tr key={t.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors">
                      <td className="px-8 py-6 text-caption font-bold text-[var(--text-primary)] whitespace-nowrap">
                        {t.nombre} {t.apellidoPat}
                      </td>
                      <td className="px-8 py-6 text-caption font-mono text-[var(--text-secondary)]">
                        {t.rut}
                      </td>
                      <td className="px-8 py-6 text-caption font-bold text-[var(--text-primary)]">
                        {t.dias}
                      </td>
                      <td className="px-8 py-6 text-caption font-mono text-[var(--text-secondary)]">
                        {formatCLP(t.rentaImponible)}
                      </td>
                      <td className="px-8 py-6 text-caption font-mono text-[var(--status-error)]">
                        {formatCLP(t.afp)}
                      </td>
                      <td className="px-8 py-6 text-caption font-mono text-[var(--status-error)]">
                        {formatCLP(t.salud)}
                      </td>
                      <td className="px-8 py-6 text-caption font-mono text-[var(--status-error)]">
                        {formatCLP(t.cesantiaTrab + t.cesantiaEmp)}
                      </td>
                      <td className="px-8 py-6 text-caption font-mono text-[var(--status-error)]">
                        {formatCLP(t.mutual)}
                      </td>
                      <td className="px-8 py-6 text-cuerpo font-bold font-mono text-[var(--status-success)]">
                        {formatCLP(t.liquido)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </B2BPanel>
        </div>
      )}
    </div>
  );
}
