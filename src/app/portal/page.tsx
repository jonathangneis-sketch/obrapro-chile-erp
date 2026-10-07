"use client";

/**
 * Portal del Trabajador — Inicio (Centro de Autogestión).
 *
 * Panel de resumen: responde "¿cuánto me pagaron, qué me falta hacer y cómo va
 * mi jornada?" y lleva a la página que ejecuta cada tarea. No reimplementa
 * ninguna de esas páginas.
 *
 * Antes esta pantalla tenía cuatro pestañas —"Mis liquidaciones", "Mi contrato",
 * "Mi finiquito", "Mis datos"— que duplicaban `/portal/remuneraciones`,
 * `/portal/documentos` y `/portal/perfil` con los mismos endpoints y DTO
 * copiados, incluidos los mismos endpoints de firma (el mismo finiquito se
 * podía firmar desde dos pantallas con dos modales de PIN distintos). Todos los
 * datos de acá salen de las mismas APIs que usa cada página de destino, así que
 * no hay dos fuentes de verdad que se puedan desincronizar.
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertCircle, ArrowRight, ArrowUpRight, Building2, CalendarDays, CheckCircle2,
  ChevronRight, Clock, Coffee, FileText, History, LogIn, LogOut, PenTool,
  RefreshCw, Sparkles, Umbrella, User as UserIcon, Wallet,
} from "lucide-react";
import { usePortalSession } from "@/hooks/usePortalSession";
import {
  AvisoPorFirmar, CerrarSesionMovil, EncabezadoMovil, GrillaAccesos,
  JornadaCompacta, ResumenDeslizable, type TarjetaResumen,
} from "@/components/portal/inicio/InicioMovil";

/* ══════════════════════ Formato ══════════════════════ */

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

function periodoLegible(periodo: string): string {
  const [anio, mes] = periodo.split("-");
  const i = Number(mes) - 1;
  if (!anio || Number.isNaN(i) || i < 0 || i > 11) return periodo;
  return `${MESES[i]} de ${anio}`;
}

const fmt = (n: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n ?? 0);

const hora = (ts: number) =>
  new Date(ts).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false });

const hoyISO = () => {
  return new Date().toISOString().slice(0, 10);
};

/* ══════════════════════ Tipos ══════════════════════ */

interface DescuentoPrevisionalDTO { porcentaje: number; monto: number; institucion?: string }

interface LiquidacionDTO {
  id: string; periodo: string; alcanceLiquido: number;
  totalHaberes: number; totalDescuentos: number;
  descuentoAFP: DescuentoPrevisionalDTO | null;
  descuentoSalud: DescuentoPrevisionalDTO | null;
  descuentoSeguroCesantia: number;
  impuestoUnico: number;
  otrosDescuentos: number;
  firmadaEn: string | null; tienePdf: boolean;
}
interface ContratoDTO { id: string; estadoContrato: string; firmadaEn: string | null }
interface FiniquitoDTO { id: string; firmadaEn: string | null }
interface SolicitudDTO { id: string; tipo: string; estado: string }
interface MarcajeDTO {
  id: string; tipo: "entrada" | "salida" | "inicio_colacion" | "fin_colacion";
  timestamp: number; fechaISO: string;
}
interface PerfilDTO { trabajador: { nombres: string; apellidos: string }; empresa: { nombre: string } }

const MARCA = {
  entrada:         { etiqueta: "Entrada",         icono: LogIn },
  inicio_colacion: { etiqueta: "Inicio colación", icono: Coffee },
  fin_colacion:    { etiqueta: "Fin colación",    icono: Coffee },
  salida:          { etiqueta: "Salida",          icono: LogOut },
} as const;

/* ══════════════════════ Página ══════════════════════ */

export default function PortalInicio() {
  const router = useRouter();
  const { user, cargando: cargandoSesion, authFetch, salir } = usePortalSession();

  const [perfil, setPerfil] = useState<PerfilDTO | null>(null);
  const [liquidaciones, setLiquidaciones] = useState<LiquidacionDTO[]>([]);
  const [contratos, setContratos] = useState<ContratoDTO[]>([]);
  const [finiquitos, setFiniquitos] = useState<FiniquitoDTO[]>([]);
  const [solicitudes, setSolicitudes] = useState<SolicitudDTO[]>([]);
  const [diasVacaciones, setDiasVacaciones] = useState<number | null>(null);
  const [marcasHoy, setMarcasHoy] = useState<MarcajeDTO[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!cargandoSesion && !user) router.replace("/portal/login");
  }, [cargandoSesion, user, router]);

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const respuestas = await Promise.all([
        authFetch("/api/portal/perfil"),
        authFetch("/api/portal/liquidaciones"),
        authFetch("/api/portal/contratos"),
        authFetch("/api/portal/finiquitos"),
        authFetch("/api/portal/solicitudes"),
        authFetch("/api/portal/asistencia"),
      ]);
      const [rPerfil, rLiq, rContratos, rFiniquitos, rSolicitudes, rAsistencia] = respuestas;

      if (respuestas.some((r) => r.status === 401)) {
        await salir();
        router.replace("/portal/login");
        return;
      }

      // Perfil, liquidaciones y documentos son el corazón del panel. Solicitudes
      // y asistencia son complementarias: si fallan, su tarjeta muestra un
      // estado neutro en vez de tumbar toda la pantalla.
      const critica = [rPerfil, rLiq, rContratos, rFiniquitos].find((r) => !r.ok);
      if (critica) {
        const cuerpo = await critica.json().catch(() => ({}));
        throw new Error(cuerpo?.error ?? "No se pudieron cargar tus datos.");
      }

      setPerfil((await rPerfil.json()) as PerfilDTO);
      setLiquidaciones(((await rLiq.json()) as { liquidaciones?: LiquidacionDTO[] }).liquidaciones ?? []);
      setContratos(((await rContratos.json()) as { contratos?: ContratoDTO[] }).contratos ?? []);
      setFiniquitos(((await rFiniquitos.json()) as { finiquitos?: FiniquitoDTO[] }).finiquitos ?? []);

      if (rSolicitudes.ok) {
        const j = (await rSolicitudes.json()) as { solicitudes?: SolicitudDTO[]; diasDisponibles?: number };
        setSolicitudes(j.solicitudes ?? []);
        setDiasVacaciones(typeof j.diasDisponibles === "number" ? j.diasDisponibles : null);
      }
      if (rAsistencia.ok) {
        const j = (await rAsistencia.json()) as { marcajes?: MarcajeDTO[] };
        const hoy = hoyISO();
        setMarcasHoy((j.marcajes ?? []).filter((m) => m.fechaISO === hoy).sort((a, b) => a.timestamp - b.timestamp));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudieron cargar tus datos.");
    } finally {
      setCargando(false);
    }
  }, [authFetch, router, salir]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mismo patrón que el resto del portal: carga inicial ligada a la sesión.
    if (user) void cargarDatos();
  }, [user, cargarDatos]);

  /* ── Derivados ── */

  const ultima = useMemo(
    () => [...liquidaciones].sort((a, b) => b.periodo.localeCompare(a.periodo))[0] ?? null,
    [liquidaciones],
  );
  const liquidacionesPorFirmar = useMemo(
    () => liquidaciones.filter((l) => !l.firmadaEn && l.tienePdf).length,
    [liquidaciones],
  );
  const documentosPorFirmar = useMemo(
    () =>
      contratos.filter((c) => !c.firmadaEn && c.estadoContrato !== "borrador").length +
      finiquitos.filter((f) => !f.firmadaEn).length,
    [contratos, finiquitos],
  );
  const solicitudesPendientes = useMemo(
    () => solicitudes.filter((s) => (s.estado ?? "").toLowerCase() === "pendiente").length,
    [solicitudes],
  );

  const totalPorFirmar = liquidacionesPorFirmar + documentosPorFirmar;

  const ultimaMarca = marcasHoy.length
    ? (() => {
        const m = marcasHoy[marcasHoy.length - 1];
        return { etiqueta: MARCA[m.tipo].etiqueta.toLowerCase(), hora: hora(m.timestamp) };
      })()
    : null;

  const tarjetasResumen: TarjetaResumen[] = [
    {
      href: "/portal/remuneraciones",
      etiqueta: "Última liquidación",
      valor: ultima ? fmt(ultima.alcanceLiquido) : "—",
      nota: ultima ? periodoLegible(ultima.periodo) : "Aún no hay liquidaciones",
      tono: "verde",
      icono: Wallet,
    },
    {
      href: "/portal/solicitudes",
      etiqueta: "Vacaciones",
      valor: diasVacaciones !== null ? `${diasVacaciones} ${diasVacaciones === 1 ? "día" : "días"}` : "—",
      nota: diasVacaciones === null
        ? "Saldo no registrado"
        : solicitudesPendientes > 0
          ? `${solicitudesPendientes} en revisión`
          : "Disponibles",
      tono: "morado",
      icono: Umbrella,
    },
    {
      href: "/portal/documentos",
      etiqueta: "Por firmar",
      valor: String(documentosPorFirmar),
      nota: documentosPorFirmar > 0 ? "Requieren tu atención" : "Nada pendiente",
      tono: documentosPorFirmar > 0 ? "naranjo" : "gris",
      icono: PenTool,
    },
  ];

  if (cargandoSesion || (cargando && !perfil && !error)) return <InicioEsqueleto />;
  if (!user) return null;

  const nombre = perfil?.trabajador?.nombres?.split(" ")[0] ?? "";

  return (
    <div className="flex-1 bg-[var(--pt-bg)] p-4 pt-5 sm:p-8 max-w-6xl mx-auto w-full space-y-4 sm:space-y-6">

      {/* ═══════════ CELULAR: saludo compacto, aviso y resumen ═══════════ */}
      <div className="space-y-4 md:hidden">
        <EncabezadoMovil
          nombre={nombre}
          empresa={perfil?.empresa?.nombre}
          cargando={cargando}
          onActualizar={() => void cargarDatos()}
        />
        <AvisoPorFirmar total={totalPorFirmar} />
      </div>

      {/* ═══════════ HERO (tablet y escritorio) ═══════════ */}
      <motion.section
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="relative hidden md:block overflow-hidden pt-card border border-[var(--pt-border)] px-6 py-8 sm:px-10 sm:py-11"
      >
        {/* Tactical Crosshairs Decorativos */}
        <div className="absolute top-8 right-10 flex items-center justify-center opacity-30">
          <div className="w-[1px] h-8 bg-[var(--pt-accent)] absolute"></div>
          <div className="w-8 h-[1px] bg-[var(--pt-accent)] absolute"></div>
        </div>
        <div className="absolute bottom-0 left-10 w-[1px] h-12 bg-[var(--pt-border)]"></div>
        <div className="absolute top-0 right-1/3 w-[1px] h-12 bg-[var(--pt-border)]"></div>

        <div className="relative z-10">
          <span className="inline-flex items-center gap-2 border border-[var(--pt-border)] px-3 py-1 text-[11px] font-mono tracking-widest text-[var(--pt-text-muted)] uppercase">
            <Sparkles size={13} className="text-[var(--pt-accent)]" />
            Centro_Autogestion
          </span>

          <h1 className="mt-5 text-[38px] sm:text-[56px] font-black font-sora tracking-[-0.04em] leading-[1.04] uppercase">
            <span className="text-[var(--pt-text-muted)]">HOLA,</span>{" "}
            <span className="text-[var(--pt-text)]">
              {nombre || "TRABAJADOR"}
            </span>
          </h1>

          <p className="mt-3.5 max-w-lg text-[15px] sm:text-[16px] text-[var(--pt-text-soft)] font-medium leading-relaxed">
            {totalPorFirmar > 0 ? (
              <>
                Tienes{" "}
                <strong className="text-[var(--pt-text)] font-bold">
                  {totalPorFirmar} documento{totalPorFirmar > 1 ? "s" : ""} esperando tu firma
                </strong>
                . Revísalos antes de firmar; si algo no cuadra, habla con Recursos Humanos primero.
              </>
            ) : (
              <>Todo al día. Acá revisas tus liquidaciones, marcas asistencia y gestionas tus solicitudes.</>
            )}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 text-[12.5px] font-medium text-[var(--pt-text-muted)]">
            {perfil && (
              <>
                <span className="flex items-center gap-1.5"><Building2 size={13} /> {perfil.empresa.nombre}</span>
                <span className="text-[var(--pt-border)]">·</span>
              </>
            )}
            <button
              onClick={() => void cargarDatos()}
              disabled={cargando}
              className="flex items-center gap-1.5 hover:text-[var(--pt-text)] transition-colors disabled:opacity-50"
            >
              <RefreshCw size={12.5} className={cargando ? "animate-spin" : ""} /> Actualizar
            </button>
          </div>
        </div>
      </motion.section>

      {/* ═══════════ ERROR ═══════════ */}
      {error && (
        <div role="alert" className="flex flex-col sm:flex-row sm:items-center gap-4 border border-[var(--pt-danger-border)] bg-[var(--pt-danger-soft)] px-5 py-4">
          <AlertCircle size={20} className="text-[var(--pt-danger)] shrink-0" />
          <p className="flex-1 text-[13.5px] font-mono text-[var(--pt-danger)] uppercase">{error}</p>
          <button
            onClick={() => void cargarDatos()}
            className="shrink-0 flex items-center gap-2 text-[12px] font-mono uppercase text-[var(--pt-danger)] border border-[var(--pt-danger-border)] hover:bg-[var(--pt-danger)] hover:text-[#000] px-4 py-2 transition-colors"
          >
            <RefreshCw size={14} /> Reintentar
          </button>
        </div>
      )}

      {/* ═══════════ LIQUIDACIÓN + INDICADORES ═══════════ */}
      {/* Celular: resumen deslizable + jornada con botón grande */}
      <div className="space-y-4 md:hidden">
        <ResumenDeslizable tarjetas={tarjetasResumen} />
        <JornadaCompacta ultima={ultimaMarca} />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.06, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="hidden md:grid lg:grid-cols-5 gap-4 sm:gap-5"
      >
        <div className="lg:col-span-3">
          <TarjetaLiquidacion liquidacion={ultima} />
        </div>

        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-4 sm:gap-5">
          <Indicador
            href="/portal/solicitudes"
            icono={Umbrella}
            tono="verde"
            etiqueta="Vacaciones"
            /* El saldo llega en `null` cuando la empresa no lo tiene registrado.
               Antes la API respondía 15 fijo para todos —nadie escribe ese campo
               en el sistema— así que esta tarjeta afirmaba un saldo inventado. */
            valor={diasVacaciones !== null ? String(diasVacaciones) : "—"}
            unidad={diasVacaciones !== null ? (diasVacaciones === 1 ? "día disponible" : "días disponibles") : ""}
            nota={diasVacaciones === null
              ? "Saldo no registrado · Solicitar"
              : solicitudesPendientes > 0
                ? `${solicitudesPendientes} solicitud${solicitudesPendientes > 1 ? "es" : ""} en revisión`
                : "Solicitar feriado legal"}
          />
          <Indicador
            href="/portal/documentos"
            icono={PenTool}
            tono={documentosPorFirmar > 0 ? "naranjo" : "gris"}
            etiqueta="Por firmar"
            valor={String(documentosPorFirmar)}
            unidad={documentosPorFirmar === 1 ? "documento" : "documentos"}
            nota={documentosPorFirmar > 0 ? "Requieren tu atención" : "Nada pendiente"}
          />
          <Indicador
            href="/portal/remuneraciones"
            icono={Wallet}
            tono="azul"
            etiqueta="Liquidaciones"
            valor={String(liquidaciones.length)}
            unidad={liquidaciones.length === 1 ? "emitida" : "emitidas"}
            nota={liquidacionesPorFirmar > 0
              ? `${liquidacionesPorFirmar} sin declarar conforme`
              : "Todas al día"}
          />
        </div>
      </motion.div>

      {/* ═══════════ JORNADA DE HOY ═══════════ */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.12, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="hidden md:block"
      >
        <JornadaHoy marcas={marcasHoy} />
      </motion.div>

      {/* ═══════════ ACCESOS DIRECTOS (todas las pantallas) ═══════════ */}
      <GrillaAccesos
        globos={{
          documentos: documentosPorFirmar,
          liquidaciones: liquidacionesPorFirmar,
          solicitudes: solicitudesPendientes,
        }}
      />

      <CerrarSesionMovil
        onSalir={() => {
          void salir().then(() => router.replace("/portal/login"));
        }}
      />
    </div>
  );
}

/* ══════════════════════ Tarjeta de liquidación ══════════════════════ */

function TarjetaLiquidacion({ liquidacion }: { liquidacion: LiquidacionDTO | null }) {
  if (!liquidacion) {
    return (
      <div className="h-full pt-card border border-dashed border-[var(--pt-border)] p-8 flex flex-col items-center justify-center text-center min-h-[280px]">
        <div className="w-14 h-14 bg-[var(--pt-elevated)] border border-[var(--pt-border)] text-[var(--pt-text-muted)] flex items-center justify-center mb-4">
          <Wallet size={26} />
        </div>
        <h3 className="text-[17px] font-black uppercase text-[var(--pt-text)] tracking-wider">Sin Liquidaciones</h3>
        <p className="mt-2 text-[13px] font-mono text-[var(--pt-text-soft)] max-w-xs leading-relaxed uppercase">
          Aparecerán acá apenas tu empresa emita la primera.
        </p>
        <Link
          href="/portal/asistencia"
          className="mt-6 inline-flex items-center gap-2 text-[12px] font-mono text-[var(--pt-text)] border border-[var(--pt-border)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)] px-5 py-2.5 transition-colors uppercase tracking-widest"
        >
          <Clock size={15} /> Ir a asistencia
        </Link>
      </div>
    );
  }

  // El total de haberes es el 100% de la barra. Se recalcula desde el líquido +
  // descuentos cuando el total no viene o no cuadra, para que los dos segmentos
  // siempre sumen exactamente el ancho de la barra.
  const descuentos = Math.max(0, liquidacion.totalDescuentos ?? 0);
  const liquido = Math.max(0, liquidacion.alcanceLiquido ?? 0);
  const total = liquidacion.totalHaberes && liquidacion.totalHaberes >= liquido + descuentos
    ? liquidacion.totalHaberes
    : liquido + descuentos;
  const pctLiquido = total > 0 ? (liquido / total) * 100 : 100;
  const pctDescuentos = total > 0 ? (descuentos / total) * 100 : 0;
  const firmada = Boolean(liquidacion.firmadaEn);

  // Solo las partidas con monto: mostrar "$0" en cuatro filas es ruido.
  const desglose = [
    { etiqueta: liquidacion.descuentoAFP?.institucion ?? "AFP", monto: liquidacion.descuentoAFP?.monto ?? 0 },
    { etiqueta: liquidacion.descuentoSalud?.institucion ?? "Salud", monto: liquidacion.descuentoSalud?.monto ?? 0 },
    { etiqueta: "Seguro de cesantía", monto: liquidacion.descuentoSeguroCesantia ?? 0 },
    { etiqueta: "Impuesto único", monto: liquidacion.impuestoUnico ?? 0 },
    { etiqueta: "Otros descuentos", monto: liquidacion.otrosDescuentos ?? 0 },
  ].filter((d) => d.monto > 0);

  return (
    <div className="h-full pt-card border border-[var(--pt-border)] p-6 sm:p-7 flex flex-col relative">
      <div className="absolute top-0 right-0 w-4 h-4 border-t border-r border-[var(--pt-accent)]" />
      <div className="absolute bottom-0 left-0 w-4 h-4 border-b border-l border-[var(--pt-accent)]" />
      
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[11.5px] font-mono font-bold uppercase tracking-[0.15em] text-[var(--pt-text-muted)]">
            [ LIQUIDACIÓN ]
          </p>
          <p className="mt-1 text-[16px] font-black text-[var(--pt-text-soft)] uppercase tracking-wide">
            {periodoLegible(liquidacion.periodo)}
          </p>
        </div>
        {firmada ? (
          <span className="shrink-0 inline-flex items-center gap-1.5 text-[10.5px] font-mono font-bold px-2 py-1 bg-[var(--pt-ok-soft)] text-[var(--pt-ok)] border border-[var(--pt-ok-border)] uppercase tracking-widest">
            <CheckCircle2 size={13} /> CONFORME
          </span>
        ) : (
          <span className="shrink-0 inline-flex items-center gap-1.5 text-[10.5px] font-mono font-bold px-2 py-1 bg-[var(--pt-accent-soft)] text-[var(--pt-accent)] border border-[var(--pt-accent-ring)] uppercase tracking-widest">
            <PenTool size={13} /> POR DECLARAR
          </span>
        )}
      </div>

      {/* Cifra principal */}
      <div className="mt-7">
        <div className="pt-num text-[44px] sm:text-[54px] font-mono font-black tracking-tighter text-[var(--pt-accent)] leading-none">
          {fmt(liquido)}
        </div>
        <p className="mt-2 text-[12.5px] font-mono font-medium uppercase tracking-widest text-[var(--pt-text-muted)]">
          LÍQUIDO / HABERES: {fmt(total)}
        </p>
      </div>

      {/* Barra de composición: dos segmentos que suman el total de haberes.
          Extremos exteriores redondeados 4px, 2px de aire entre segmentos,
          y etiquetas directas debajo (los colores no cargan solos el
          significado). */}
      <div className="mt-6">
        <div className="flex gap-[2px] h-3.5" role="img"
             aria-label={`Del total de ${fmt(total)} en haberes, ${fmt(liquido)} son líquido y ${fmt(descuentos)} descuentos.`}>
          <div
            className="rounded-l-none bg-[var(--pt-serie-liquido)]"
            style={{ width: `${pctLiquido}%`, borderTopRightRadius: pctDescuentos === 0 ? 4 : 0, borderBottomRightRadius: pctDescuentos === 0 ? 4 : 0 }}
          />
          {pctDescuentos > 0 && (
            <div className="rounded-r-none bg-[var(--pt-serie-descuento)]" style={{ width: `${pctDescuentos}%` }} />
          )}
        </div>

        <div className="mt-3.5 flex flex-wrap gap-x-6 gap-y-2">
          <LeyendaMonto color="var(--pt-serie-liquido)" etiqueta="Líquido" monto={fmt(liquido)} />
          <LeyendaMonto color="var(--pt-serie-descuento)" etiqueta="Descuentos" monto={fmt(descuentos)} />
        </div>
      </div>

      {/* Desglose de los descuentos. Antes acá había un `mt-auto` que dejaba un
          hueco vacío para igualar la altura de la columna de indicadores; se
          reemplazó por el detalle real que la API ya entregaba y que el
          trabajador quiere ver: en qué se le fue lo que no recibió. */}
      {desglose.length > 0 && (
        <dl className="mt-6 pt-5 border-t border-[var(--pt-border-subtle)] grid grid-cols-2 gap-x-6 gap-y-3">
          {desglose.map((d) => (
            <div key={d.etiqueta} className="flex items-baseline justify-between gap-3">
              <dt className="text-[12.5px] font-medium text-[var(--pt-text-muted)] truncate">{d.etiqueta}</dt>
              <dd className="pt-num text-[13px] font-bold text-[var(--pt-text-soft)] shrink-0">{fmt(d.monto)}</dd>
            </div>
          ))}
        </dl>
      )}

      <Link
        href="/portal/remuneraciones"
        className="group mt-auto pt-6 inline-flex items-center gap-1.5 text-[13.5px] font-bold text-[var(--pt-text-soft)] hover:text-[var(--pt-accent)] transition-colors"
      >
        Ver detalle y descargar PDF
        <ArrowRight size={15} className="group-hover:translate-x-0.5 transition-transform" />
      </Link>
    </div>
  );
}

function LeyendaMonto({ color, etiqueta, monto }: { color: string; etiqueta: string; monto: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="w-2.5 h-2.5 rounded-none shrink-0" style={{ background: color }} />
      <div>
        <div className="text-[11.5px] font-semibold text-[var(--pt-text-muted)] leading-none">{etiqueta}</div>
        <div className="pt-num mt-1 text-[14px] font-bold text-[var(--pt-text)] leading-none">{monto}</div>
      </div>
    </div>
  );
}

/* ══════════════════════ Indicadores ══════════════════════ */

const TONOS = {
  naranjo: "bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]",
  azul:    "bg-[rgba(42,120,214,0.15)] text-[rgba(42,120,214,0.9)]",
  verde:   "bg-[var(--pt-ok-soft)] text-[var(--pt-ok)]",
  gris:    "bg-[var(--pt-elevated)] text-[var(--pt-text-soft)]",
} as const;

type Tono = keyof typeof TONOS;

function Indicador({
  href, icono: Icono, tono, etiqueta, valor, unidad, nota,
}: {
  href: string; icono: typeof Clock; tono: Tono;
  etiqueta: string; valor: string; unidad: string; nota: string;
}) {
  return (
    <Link
      href={href}
      className="group flex flex-col justify-between pt-card border border-[var(--pt-border)] hover:border-[var(--pt-accent)] p-5 transition-all min-h-[118px] relative"
    >
      <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-[var(--pt-border)] group-hover:border-[var(--pt-accent)] transition-colors" />
      <div className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-[var(--pt-border)] group-hover:border-[var(--pt-accent)] transition-colors" />

      <div className="flex items-start justify-between">
        <span className="text-[11.5px] font-mono font-bold uppercase tracking-[0.15em] text-[var(--pt-text-muted)] leading-tight">
          {etiqueta}
        </span>
      </div>

      <div className="mt-4 flex items-baseline gap-2">
        <span className="pt-num font-mono text-[36px] font-black text-[var(--pt-text)] leading-none">
          {valor}
        </span>
        {unidad && <span className="text-[11.5px] font-mono uppercase tracking-widest text-[var(--pt-text-muted)]">{unidad}</span>}
      </div>

      <p className="mt-3 text-[11px] font-mono uppercase text-[var(--pt-text-muted)] flex items-center gap-1.5 truncate border-t border-[var(--pt-border-subtle)] pt-2">
        <span className="text-[var(--pt-accent)] opacity-0 group-hover:opacity-100 transition-opacity">›</span> {nota}
      </p>
    </Link>
  );
}

/* ══════════════════════ Jornada de hoy ══════════════════════ */

function JornadaHoy({ marcas }: { marcas: MarcajeDTO[] }) {
  return (
    <div className="pt-card border border-[var(--pt-border)] p-6 sm:p-7 relative">
      <div className="absolute top-0 right-0 w-4 h-4 border-t border-r border-[var(--pt-accent)]" />
      <div className="absolute bottom-0 left-0 w-4 h-4 border-b border-l border-[var(--pt-accent)]" />

      <div className="flex items-center justify-between gap-4 mb-8">
        <div>
          <p className="text-[11.5px] font-mono font-bold uppercase tracking-[0.15em] text-[var(--pt-text-muted)]">
            [ JORNADA DE HOY ]
          </p>
        </div>
        <Link
          href="/portal/asistencia"
          className="group shrink-0 inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-widest text-[var(--pt-text-soft)] hover:text-[var(--pt-accent)] transition-colors"
        >
          Ver registro
          <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </div>

      {marcas.length === 0 ? (
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 border border-[var(--pt-accent-ring)] bg-[var(--pt-accent-soft)] p-5">
          <div className="w-10 h-10 bg-[var(--pt-accent)] text-[#000] flex items-center justify-center shrink-0">
            <Clock size={20} />
          </div>
          <div className="flex-1">
            <p className="text-[13px] font-mono font-bold uppercase tracking-wide text-[var(--pt-text)]">SIN MARCAS DE ASISTENCIA</p>
            <p className="text-[11px] font-mono uppercase text-[var(--pt-text-soft)] mt-1">
              ESCANEA EL CÓDIGO QR EN OBRA PARA INICIAR JORNADA.
            </p>
          </div>
        </div>
      ) : (
        /* Línea de tiempo: horizontal en pantallas anchas, vertical en el
           celular, que es desde donde entra la mayoría de los trabajadores. */
        <ol className="relative flex flex-col sm:flex-row sm:items-start gap-5 sm:gap-0">
          <span
            aria-hidden
            className="absolute left-[13px] top-2 bottom-2 w-px bg-[var(--pt-border)] sm:left-0 sm:right-0 sm:top-[13px] sm:bottom-auto sm:h-px sm:w-auto"
          />
          {marcas.map((m) => {
            const info = MARCA[m.tipo];
            const Icono = info.icono;
            return (
              <li key={m.id} className="relative z-10 flex sm:flex-col items-center gap-4 sm:gap-0 sm:flex-1 sm:text-center">
                <div className="w-7 h-7 pt-card border border-[var(--pt-accent)] text-[var(--pt-accent)] flex items-center justify-center shrink-0 sm:mx-auto">
                  <Icono size={14} />
                </div>
                <div className="sm:mt-4 min-w-0">
                  <div className="pt-num text-[14px] font-mono font-bold text-[var(--pt-text)] tracking-wider">
                    {hora(m.timestamp)}
                  </div>
                  <div className="mt-1 text-[10.5px] font-mono uppercase tracking-widest text-[var(--pt-text-muted)] truncate">
                    {info.etiqueta}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

/* ══════════════════════ Accesos ══════════════════════ */

function Acceso({
  href, icono: Icono, tono, titulo, detalle,
}: { href: string; icono: typeof Clock; tono: Tono; titulo: string; detalle: string }) {
  return (
    <Link
      href={href}
      className="group flex flex-col gap-3 pt-card border border-[var(--pt-border)] hover:border-[var(--pt-accent)] p-4 transition-all relative"
    >
      <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-[var(--pt-border)] group-hover:border-[var(--pt-accent)] transition-colors" />
      <div className="flex items-center justify-between">
        <div className="text-[var(--pt-text-muted)] group-hover:text-[var(--pt-accent)] transition-colors">
          <Icono size={20} strokeWidth={1.5} />
        </div>
        <ArrowUpRight size={15} className="text-[var(--pt-border)] group-hover:text-[var(--pt-accent)] shrink-0 transition-colors" />
      </div>
      <div className="mt-2">
        <h3 className="text-[12.5px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)] leading-tight">{titulo}</h3>
        <p className="text-[10.5px] font-mono uppercase tracking-wider text-[var(--pt-text-muted)] mt-1 truncate border-t border-[var(--pt-border-subtle)] pt-1.5">{detalle}</p>
      </div>
    </Link>
  );
}

/* ══════════════════════ Esqueleto de carga ══════════════════════ */

/** Reserva la misma geometría que el panel real: al llegar los datos la
 *  página no da un salto. Reemplaza al spinner centrado anterior. */
function InicioEsqueleto() {
  return (
    <div className="flex-1 bg-[var(--pt-bg)] p-4 pt-5 sm:p-8 max-w-6xl mx-auto w-full space-y-4 sm:space-y-6" aria-busy="true" aria-label="Cargando tu panel">
      {/* Celular */}
      <div className="space-y-4 md:hidden">
        <div className="pt-skeleton h-12" />
        <div className="pt-skeleton h-[112px]" />
        <div className="pt-skeleton h-[128px]" />
        <div className="grid grid-cols-3 min-[400px]:grid-cols-4 gap-2.5">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <div key={i} className="pt-skeleton h-[92px]" />)}
        </div>
      </div>
      {/* Tablet y escritorio */}
      <div className="hidden md:block space-y-5 sm:space-y-6">
        <div className="pt-skeleton h-[236px]" />
        <div className="grid lg:grid-cols-5 gap-4 sm:gap-5">
          <div className="lg:col-span-3 pt-skeleton h-[300px]" />
          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-4 sm:gap-5">
            {[0, 1, 2].map((i) => <div key={i} className="pt-skeleton h-[118px]" />)}
          </div>
        </div>
        <div className="pt-skeleton h-[190px]" />
      </div>
    </div>
  );
}
