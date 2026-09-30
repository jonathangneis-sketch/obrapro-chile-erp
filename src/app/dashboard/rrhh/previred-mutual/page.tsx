"use client";

import { toast } from "sonner";
import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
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
  TASA_SIS_EMPLEADOR,
  aplicarTopeImponible,
  TOPE_IMPONIBLE_UF,
  type TipoContratoCesantia,
} from "@/lib/domain/hr/previredIndicadores";
import {
  indicadoresEconomicosService,
  esIndicadorDeRespaldo,
} from "@/lib/services/indicadoresEconomicosService";
import { AvisoIndicadoresRespaldo } from "@/components/rrhh/AvisoIndicadoresRespaldo";
import { PreviredService } from "@/lib/services/PreviredService";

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
  totalAPagar: number;
  /** Cantidad de trabajadores cuya AFP no se pudo reconocer — requieren corrección de ficha. */
  trabajadoresAfpNoReconocida: number;
}

export default function PreviredMutualPage() {
  const { user, sesion } = useAuth();
  const [loading, setLoading] = useState(true);
  /** true si la UF/UTM del período vinieron del respaldo local y no del cron. */
  const [indicadoresEnRespaldo, setIndicadoresEnRespaldo] = useState(false);
  const [periodo, setPeriodo] = useState(() =>
    new Date().toISOString().slice(0, 7),
  ); // AAAA-MM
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
    indicadoresEconomicosService.getDelPeriodoOFallback(periodo).then((ind) => {
      if (cancelado) return;
      setValorUF(ind.uf || null);
      setIndicadoresEnRespaldo(esIndicadorDeRespaldo(ind.fuente));
    });
    return () => {
      cancelado = true;
    };
  }, [periodo]);

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");

    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        setLoading(true);
        const orgId = sesion.organizationId;

        const activos =
          await rrhhDocumentosApplicationService.listTrabajadoresActivos(orgId);

        let tImponible = 0;
        let tAFP = 0;
        let tSalud = 0;
        let tCesantia = 0;
        let tMutual = 0;
        let tSIS = 0;
        let trabajadoresAfpNoReconocida = 0;
        const list: TrabajadorDetalle[] = [];

        activos.forEach((trab) => {
          const base = trab.sueldoBase || 0;
          const tipoContrato = (trab.tipoContrato ||
            "indefinido") as TipoContratoCesantia;
          // Tope imponible real (90 UF) — sin UF del día, se calcula sobre
          // el 100% de la renta (mejor sobreestimar que fallar en silencio).
          const baseCotizable = valorUF
            ? aplicarTopeImponible(base, TOPE_IMPONIBLE_UF, valorUF)
            : base;

          const tasaAFPInfo = getTasaAFP(trab.afp);
          if (!tasaAFPInfo) trabajadoresAfpNoReconocida++;

          const afp = baseCotizable * (tasaAFPInfo?.tasaTotal ?? 0);
          const salud = baseCotizable * TASA_SALUD_LEGAL;
          const cesantiaTrab =
            baseCotizable * getTasaCesantiaTrabajador(tipoContrato);
          const cesantiaEmp =
            baseCotizable * getTasaCesantiaEmpleador(tipoContrato);
          const mutual = baseCotizable * calcularTasaMutualTotal(tasaMutualAdicional);
          const sis = baseCotizable * TASA_SIS_EMPLEADOR;

          const totalDescuentos = afp + salud + cesantiaTrab;
          const liquido = base - totalDescuentos;

          const partesApellido = trab.apellidos?.split(" ") || [];

          list.push({
            id: trab.id,
            rut: trab.rut || "",
            nombre: trab.nombres || "",
            apellidoPat: partesApellido[0] || "",
            apellidoMat: partesApellido[1] || "",
            dias: 30, // asumiendo mes completo por defecto
            rentaImponible: base,
            afp,
            salud,
            cesantiaTrab,
            cesantiaEmp,
            mutual,
            sis,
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
        });

        setDetalles(list);
        setSummary({
          totalTrabajadores: list.length,
          totalImponible: tImponible,
          totalAFP: tAFP,
          totalSalud: tSalud,
          totalCesantia: tCesantia,
          totalSIS: tSIS,
          trabajadoresAfpNoReconocida,
          totalMutual: tMutual,
          totalAPagar: tAFP + tSalud + tCesantia + tMutual + tSIS,
        });
      } catch (error) {
        console.error("Error fetching previred data", error);
        toast.error(
          "No se pudieron calcular las cotizaciones Previred/Mutual. Revisa tu conexión y recarga.",
        );
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion, periodo, valorUF, tasaMutualAdicional]);

  const formatCLP = (val: number) =>
    Math.round(val).toLocaleString("es-CL", {
      style: "currency",
      currency: "CLP",
      maximumFractionDigits: 0,
    });

  const handleDownloadTXT = async () => {
    if (detalles.length === 0 || !sesion?.organizationId) return;

    try {
      const userToken = await user?.getIdToken();
      const res = await fetch(`/api/integraciones/previred/generate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${userToken}`,
        },
        body: JSON.stringify({
          orgId: sesion.organizationId,
          periodo: periodo,
        }),
      });

      if (!res.ok) {
        throw new Error("Error al generar archivo Previred");
      }

      const txtContent = await res.text();

      // Generar Blob
      const blob = new Blob([txtContent], {
        type: "text/plain;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute(
        "download",
        `previred_105_${periodo.replace("-", "")}.txt`,
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.warning(
        "Revisa el archivo antes de subirlo: la columna 75 (institución de salud) queda en blanco para trabajadores Isapre — el sistema hoy solo distingue Fonasa/Isapre, no cuál Isapre. Complétala a mano antes de cargarlo a Previred.",
        { duration: 10000 },
      );
    } catch (err) {
      console.error(err);
      toast.error(
        "No se pudo generar el archivo Previred. Inténtalo de nuevo.",
      );
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-[var(--text-muted)] text-[14px] animate-pulse">
          Calculando obligaciones previsionales...
        </p>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {indicadoresEnRespaldo && <AvisoIndicadoresRespaldo periodo={periodo} />}
      <div className="flex flex-wrap items-end justify-between gap-6 mb-8">
        <div className="flex items-center gap-5">
          <div className="w-14 h-14 rounded-2xl bg-[var(--primary)]/10 flex items-center justify-center border border-[var(--primary)]/20 shadow-inner shrink-0">
            <Shield size={26} className="text-[var(--primary)]" strokeWidth={2} />
          </div>
          <div>
            <h1 className="text-3xl font-black font-sora text-[var(--text-primary)] tracking-tight">
              Previred y Mutual
            </h1>
            <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium">
              Cotizaciones AFP/ISAPRE · Acreditación F30-1 · Ley 20.123
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 shadow-sm">
            <Calendar size={18} className="text-[var(--text-secondary)]" />
            <input
              type="month"
              value={periodo}
              onChange={(e) => setPeriodo(e.target.value)}
              className="border-none bg-transparent text-[var(--text-primary)] outline-none text-[14px] font-bold"
            />
          </div>
          <button
            onClick={handleDownloadTXT}
            disabled={detalles.length === 0}
            className="flex items-center gap-2 bg-[var(--primary)] hover:brightness-110 text-[var(--bg-surface)] rounded-xl px-6 py-3 text-[13px] font-bold shadow-[0_4px_12px_rgba(37,99,235,0.3)] hover:shadow-[0_6px_16px_rgba(37,99,235,0.4)] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download size={18} strokeWidth={2.5} />
            Descargar TXT (105)
          </button>
        </div>
      </div>

      {/* ── Banner: valores estimados ─────────────────────────────────────────── */}
      <div
        className="flex items-start gap-3 p-4 rounded-2xl text-[13px] font-medium"
        style={{
          background: "color-mix(in srgb, var(--primary) 8%, transparent)",
          border: "1px solid color-mix(in srgb, var(--primary) 20%, transparent)",
          color: "var(--text-secondary)",
        }}
      >
        <AlertCircle
          size={18}
          strokeWidth={2.5}
          style={{ color: "var(--primary)", marginTop: 1, flexShrink: 0 }}
        />
        <span>
          <strong style={{ color: "var(--text-primary)" }}>
            Montos calculados desde sueldo base de la ficha del trabajador.
          </strong>{" "}
          Para valores exactos y legalmente vinculantes, emita las liquidaciones del período en
          el módulo de{" "}
          <strong style={{ color: "var(--primary)" }}>Liquidaciones</strong>{" "}
          y el sistema usará esos importes confirmados.
        </span>
      </div>

      {!summary || summary.totalTrabajadores === 0 ? (
        <div className="p-16 text-center bg-[var(--bg-surface)] border-2 border-dashed border-[var(--border-subtle)] rounded-none flex flex-col items-center">
          <div className="w-16 h-16 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center mb-4">
            <ShieldAlert size={28} className="text-[var(--text-muted)]" strokeWidth={2} />
          </div>
          <p className="text-[var(--text-muted)] text-[14px] font-bold">
            No hay trabajadores activos registrados en este periodo.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {summary && summary.trabajadoresAfpNoReconocida > 0 && (
            <div className="flex items-center gap-3 p-4 bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-error)_25%,transparent)] rounded-2xl text-[var(--status-error)] text-[13px] font-bold shadow-sm">
              <AlertCircle size={18} strokeWidth={2.5} />
              {summary.trabajadoresAfpNoReconocida} trabajador(es) con AFP no reconocida — su cotización AFP se calculó en $0 en este resumen. Corrige el nombre de la AFP en su ficha.
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              {/* Panel Principal */}
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-none p-8 shadow-sm">
                <div className="flex justify-between items-center mb-8">
                  <h2 className="text-[16px] font-extrabold uppercase tracking-[0.1em] text-[var(--primary)] flex items-center gap-3">
                    <TrendingUp size={20} strokeWidth={2.5} /> Resumen Periodo
                  </h2>
                  <span className="px-3 py-1.5 bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border border-[color-mix(in_srgb,var(--status-success)_20%,transparent)] rounded-xl text-[11px] font-extrabold uppercase tracking-[0.1em]">
                    Cálculo Exitoso
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-8">
                  <div className="bg-[var(--bg-elevated)] p-6 rounded-2xl border border-[var(--border-subtle)]">
                    <div className="text-[11px] font-extrabold text-[var(--text-muted)] uppercase tracking-[0.2em] mb-2">
                      Trabajadores
                    </div>
                    <div className="text-4xl font-black font-sora text-[var(--text-primary)]">
                      {summary.totalTrabajadores}
                    </div>
                  </div>
                  <div className="bg-[var(--bg-elevated)] p-6 rounded-2xl border border-[var(--border-subtle)]">
                    <div className="text-[11px] font-extrabold text-[var(--text-muted)] uppercase tracking-[0.2em] mb-2">
                      Renta Imponible
                    </div>
                    <div className="text-4xl font-black font-sora text-[var(--text-primary)] tracking-tight">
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
                    { label: "Seguro Invalidez y Sobrevivencia (1.62%)", value: summary.totalSIS },
                  ].map((item, i) => (
                    <div key={i} className="flex justify-between items-center p-4 border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors">
                      <span className="text-[13px] font-medium text-[var(--text-secondary)]">{item.label}</span>
                      <span className="text-[14px] font-bold font-mono text-[var(--text-primary)]">{formatCLP(item.value)}</span>
                    </div>
                  ))}
                  <div className="p-5 bg-[var(--primary)] flex justify-between items-center text-[var(--bg-surface)]">
                    <span className="text-[13px] font-extrabold uppercase tracking-[0.1em]">Total a Pagar en Previred</span>
                    <span className="text-[22px] font-black font-sora tracking-tight">{formatCLP(summary.totalAPagar)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              {/* Mutual Card */}
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-none p-6 shadow-sm">
                <h3 className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-[var(--status-warning)] mb-4 flex items-center gap-2">
                  <ShieldAlert size={16} strokeWidth={2.5} /> Detalle Mutual
                </h3>
                <p className="text-[13px] text-[var(--text-secondary)] font-medium mb-4 leading-relaxed">
                  La Tasa de Cotización Básica es del {(TASA_MUTUAL_BASICA * 100).toFixed(2)}% de las remuneraciones imponibles. La cotización adicional (DS 67) depende de la siniestralidad de TU empresa — configúrala aquí cuando tu mutualidad te la informe.
                </p>
                <div className="space-y-2 mb-3">
                  <label className="text-[11px] font-bold text-[var(--text-muted)] block">
                    Tasa adicional diferenciada (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={TASA_MUTUAL_ADICIONAL_TOPE * 100}
                    step={0.01}
                    value={Number((tasaMutualAdicional * 100).toFixed(2))}
                    onChange={(e) => setTasaMutualAdicional(Math.max(0, Number(e.target.value)) / 100)}
                    className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-3 py-2 text-sm font-bold outline-none focus:border-[var(--primary)]"
                  />
                  <span className="text-[10px] text-[var(--text-muted)] block">
                    Referencial construcción: {(TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL * 100).toFixed(1)}% — NO es un valor legal fijo, es solo un supuesto de partida.
                  </span>
                </div>
                <div className="flex items-center gap-3 bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] p-3 rounded-xl border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] text-[var(--status-warning)] text-[12px] font-bold">
                  <AlertCircle size={16} strokeWidth={2.5} />
                  <span>
                    Tasa actual: {(TASA_MUTUAL_BASICA * 100).toFixed(2)}% + {(tasaMutualAdicional * 100).toFixed(2)}%
                  </span>
                </div>
              </div>

              {/* Pasos Card */}
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-none p-6 shadow-sm">
                <h3 className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-[var(--text-primary)] mb-4">
                  Instrucciones
                </h3>
                <ol className="list-decimal pl-4 space-y-3 text-[13px] font-medium text-[var(--text-secondary)]">
                  <li>Selecciona el mes y año correspondiente.</li>
                  <li>Haz clic en <strong className="text-[var(--text-primary)]">Descargar TXT (105)</strong> para obtener el archivo.</li>
                  <li>
                    Ingresa a <a href="https://www.previred.com" target="_blank" rel="noreferrer" className="text-[var(--primary)] hover:underline font-bold">previred.com</a>.
                  </li>
                  <li>Sube el archivo en la opción “Software de Remuneraciones” (formato 105 columnas).</li>
                </ol>
                <div className="flex items-start gap-3 bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] p-3 rounded-xl border border-[color-mix(in_srgb,var(--status-error)_20%,transparent)] text-[var(--status-error)] text-[11px] font-bold mt-4">
                  <AlertCircle size={16} strokeWidth={2.5} className="flex-shrink-0 mt-0.5" />
                  <span>
                    Trabajadores con previsión Isapre salen con la columna 75 (institución de salud) en blanco —
                    el sistema no registra CUÁL Isapre, solo si es Isapre o Fonasa. Complétala a mano antes de subir el archivo.
                  </span>
                </div>
              </div>

              {/* Actividad Económica SII */}
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-none p-6 shadow-sm">
                <h3 className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-[var(--text-primary)] mb-3">
                  Actividad Económica (SII)
                </h3>
                {actividadSII?.codigo ? (
                  <>
                    <p className="text-2xl font-black font-mono text-[var(--text-primary)]">{actividadSII.codigo}</p>
                    <p className="text-[12px] text-[var(--text-secondary)] mt-1">
                      {actividadSII.origen === "empresa" ? "Definida a nivel de empresa (Mi Empresa → Perfil)." : "Definida en la obra."}
                    </p>
                  </>
                ) : (
                  <p className="text-[12px] text-[var(--text-secondary)]">
                    Sin código configurado — complétalo en Mi Empresa → Perfil.
                  </p>
                )}
                <p className="text-[11px] text-[var(--text-muted)] mt-3 leading-relaxed">
                  Informativo: el archivo Previred de 105 columnas no tiene un campo para este dato (verificado contra el
                  layout oficial), así que no se incluye en el TXT descargado.
                </p>
              </div>
            </div>
          </div>

          {/* Tabla de Detalle de Trabajadores */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-none overflow-hidden shadow-2xl shadow-[color:color-mix(in_srgb,var(--ink)_5%,transparent)] mt-8">
            <div className="px-8 py-6 border-b border-[var(--border-subtle)] flex justify-between items-center bg-[var(--bg-elevated)]">
              <h3 className="text-[15px] font-black tracking-tight text-[var(--text-primary)] font-sora">
                Detalle por Trabajador
              </h3>
              <span className="px-3 py-1 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-lg text-[12px] font-bold text-[var(--text-muted)]">
                {detalles.length} registros
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                  <tr>
                    {["Nombre", "RUT", "Días", "Imponible", "AFP", "Salud", "Cesantía", "Mutual", "Líquido"].map((h) => (
                      <th key={h} className="px-8 py-5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {detalles.map((t) => (
                    <tr key={t.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors">
                      <td className="px-8 py-5 text-[13px] font-bold text-[var(--text-primary)] whitespace-nowrap">
                        {t.nombre} {t.apellidoPat}
                      </td>
                      <td className="px-8 py-5 text-[12px] font-mono text-[var(--text-secondary)]">
                        {t.rut}
                      </td>
                      <td className="px-8 py-5 text-[13px] font-bold text-[var(--text-primary)]">
                        {t.dias}
                      </td>
                      <td className="px-8 py-5 text-[13px] font-mono text-[var(--text-secondary)]">
                        {formatCLP(t.rentaImponible)}
                      </td>
                      <td className="px-8 py-5 text-[13px] font-mono text-[var(--status-error)]">
                        {formatCLP(t.afp)}
                      </td>
                      <td className="px-8 py-5 text-[13px] font-mono text-[var(--status-error)]">
                        {formatCLP(t.salud)}
                      </td>
                      <td className="px-8 py-5 text-[13px] font-mono text-[var(--status-error)]">
                        {formatCLP(t.cesantiaTrab + t.cesantiaEmp)}
                      </td>
                      <td className="px-8 py-5 text-[13px] font-mono text-[var(--status-error)]">
                        {formatCLP(t.mutual)}
                      </td>
                      <td className="px-8 py-5 text-[14px] font-bold font-mono text-[var(--status-success)]">
                        {formatCLP(t.liquido)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
