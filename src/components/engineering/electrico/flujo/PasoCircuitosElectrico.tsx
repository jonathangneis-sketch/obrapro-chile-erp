"use client";

/**
 * Paso «Circuitos» del flujo eléctrico.
 *
 * Antes este paso reutilizaba la tabla histórica de `MemoriaElectrica`: trece
 * columnas, 1.200 px de ancho mínimo dentro de una columna de ~400 px y una
 * fila vacía con `colSpan={13}` que quedaba fuera del área visible. El
 * resultado se leía como una hoja de cálculo rota.
 *
 * Aquí cada circuito es una ficha: identificación y estado arriba; datos de
 * entrada a la izquierda; resultado del motor a la derecha. En pantallas
 * angostas la ficha se apila y no hay desplazamiento horizontal. Los ceros de
 * un cuadro vacío no se muestran como indicadores: el estado vacío explica qué
 * falta y ofrece las dos formas de empezar.
 */

import {
  AlertTriangle,
  CheckCircle2,
  CircuitBoard,
  Plus,
  ShieldAlert,
  Trash2,
  Wand2,
  Zap,
} from "lucide-react";
import { useMemo, type ReactNode } from "react";
import {
  casoEjemploHabitacional,
  completarFaltantes,
  confirmarPropuesta,
  contarPropuestos,
  proponerCircuitos,
} from "@/lib/electrico/propuestaCircuitos";
import AvisoMotorObsoleto from "@/components/engineering/AvisoMotorObsoleto";
import { B2BButton } from "@/components/b2b/B2BButton";
import {
  CircuitType,
  ComplianceStatus,
  DUCTO_OPTIONS,
  type CircuitCalculated,
  type CircuitRow,
  proteccionDeFila,
  type useElectricalState,
} from "@/hooks/useElectricalState";
import {
  CURVAS_DISPARO,
  proteccionCompleta,
} from "@/lib/electrico/protecciones";
import { cn } from "@/lib/utils";

type Electrico = ReturnType<typeof useElectricalState>;

const ETIQUETA_ESTADO: Record<ComplianceStatus, string> = {
  [ComplianceStatus.OK]: "Conforme",
  [ComplianceStatus.WARNING]: "Revisar",
  [ComplianceStatus.CRITICAL]: "No cumple",
  [ComplianceStatus.INCOMPLETE]: "Por completar",
};

const CLASE_ESTADO: Record<ComplianceStatus, string> = {
  [ComplianceStatus.OK]:
    "border-[var(--status-success)] text-[var(--status-success)]",
  [ComplianceStatus.WARNING]:
    "border-[var(--status-warning)] text-[var(--status-warning)]",
  [ComplianceStatus.CRITICAL]:
    "border-[var(--status-error)] text-[var(--status-error)]",
  [ComplianceStatus.INCOMPLETE]:
    "border-[var(--border-default)] text-[var(--text-muted)]",
};

const BORDE_ESTADO: Record<ComplianceStatus, string> = {
  [ComplianceStatus.OK]: "border-l-[var(--status-success)]",
  [ComplianceStatus.WARNING]: "border-l-[var(--status-warning)]",
  [ComplianceStatus.CRITICAL]: "border-l-[var(--status-error)]",
  [ComplianceStatus.INCOMPLETE]: "border-l-[var(--border-strong)]",
};

const ETIQUETA_CAMPO =
  "font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]";

const CAMPO =
  "h-11 w-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 font-mono text-cuerpo tabular-nums text-[var(--text-primary)] outline-none transition-colors placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)]";

/** Métodos de las Tablas 4.4/4.5; en 70 °C solo A1, B1 y E tienen capacidad tabulada. */
const METODOS_INSTALACION = ["A1", "A2", "B1", "B2", "D1", "D2", "E", "F"] as const;

const fmt = (n: number, decimales = 0) =>
  Number.isFinite(n)
    ? n.toLocaleString("es-CL", {
        minimumFractionDigits: decimales,
        maximumFractionDigits: decimales,
      })
    : "—";

function etiquetaCantidad(tipo: CircuitType): string {
  switch (tipo) {
    case CircuitType.Iluminacion:
      return "Centros de luz";
    case CircuitType.EnchufesNormales:
      return "Centros de enchufe";
    case CircuitType.Fuerza:
      return "Equipos / motores";
    case CircuitType.Climatizacion:
      return "Equipos";
    case CircuitType.Empalme:
      return "Empalmes";
    default:
      return "Cantidad";
  }
}

function etiquetaDucto(id?: string): string {
  if (!id) return "Por definir";
  return DUCTO_OPTIONS.find((d) => d.id === id)?.label ?? id.toUpperCase();
}

function EstadoBadge({ estado }: { estado: ComplianceStatus | null }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center border px-2 py-0.5 font-mono text-caption font-bold uppercase tracking-widest",
        estado
          ? CLASE_ESTADO[estado]
          : "border-[var(--border-default)] text-[var(--text-muted)]",
      )}
    >
      {estado ? ETIQUETA_ESTADO[estado] : "Sin circuitos"}
    </span>
  );
}

function DatoResumen({
  etiqueta,
  valor,
  nota,
  className,
}: {
  etiqueta: string;
  valor: ReactNode;
  nota?: string;
  className?: string;
}) {
  return (
    <div className={cn("bg-[var(--bg-surface)] px-4 py-2", className)}>
      <dt className={ETIQUETA_CAMPO}>{etiqueta}</dt>
      <dd className="mt-2 min-w-0 font-mono text-caption font-bold tabular-nums text-[var(--text-primary)]">
        {valor}
      </dd>
      {nota && (
        <p className="mt-2 font-mono text-caption uppercase tracking-wide text-[var(--text-muted)]">
          {nota}
        </p>
      )}
    </div>
  );
}

function CampoNumero({
  id,
  etiqueta,
  unidad,
  valor,
  placeholder,
  onChange,
  min = 0,
}: {
  id: string;
  etiqueta: string;
  unidad?: string;
  valor: string;
  placeholder: string;
  onChange: (valor: string) => void;
  min?: number;
}) {
  return (
    <label htmlFor={id} className="grid min-w-0 gap-2">
      <span className={ETIQUETA_CAMPO}>{etiqueta}</span>
      <div className="relative">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={min}
          step="any"
          value={valor}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={cn(CAMPO, unidad && "pr-9")}
        />
        {unidad && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center font-mono text-caption font-bold uppercase text-[var(--text-muted)]"
          >
            {unidad}
          </span>
        )}
      </div>
    </label>
  );
}

function CampoTexto({
  id,
  etiqueta,
  valor,
  placeholder,
  onChange,
}: {
  id: string;
  etiqueta: string;
  valor: string;
  placeholder: string;
  onChange: (valor: string) => void;
}) {
  return (
    <label htmlFor={id} className="grid min-w-0 gap-2">
      <span className={ETIQUETA_CAMPO}>{etiqueta}</span>
      <input
        id={id}
        type="text"
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(CAMPO, "font-sans")}
      />
    </label>
  );
}

function Resultado({
  etiqueta,
  valor,
  nota,
  alerta = false,
}: {
  etiqueta: string;
  valor: ReactNode;
  nota?: string;
  alerta?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className={ETIQUETA_CAMPO}>{etiqueta}</dt>
      <dd
        className={cn(
          "mt-2 break-words font-mono text-caption font-bold tabular-nums",
          alerta
            ? "text-[var(--status-error)]"
            : "text-[var(--text-primary)]",
        )}
      >
        {valor}
        {nota && (
          <span className="ml-1 font-mono text-caption font-normal text-[var(--text-muted)]">
            {nota}
          </span>
        )}
      </dd>
    </div>
  );
}

function FichaCircuito({
  numero,
  row,
  calc,
  onCambio,
  onEliminar,
}: {
  numero: string;
  row: CircuitRow;
  calc?: CircuitCalculated;
  onCambio: (campo: keyof CircuitRow, valor: string) => void;
  onEliminar: () => void;
}) {
  const estado = calc?.validation.status ?? ComplianceStatus.INCOMPLETE;
  const alertas =
    estado === ComplianceStatus.INCOMPLETE
      ? []
      : (calc?.validation.alerts ?? []);
  const caida = calc?.voltageDrop;
  const idBase = `cto-${row.id}`;
  const descripcion = row.ubicacion?.trim() || row.type;
  const prot = proteccionDeFila(row);

  return (
    <article
      id={idBase}
      aria-label={`Circuito ${numero}: ${descripcion}`}
      className={cn(
        "@container min-w-0 border border-l-4 border-[var(--border-default)] bg-[var(--bg-surface)]",
        BORDE_ESTADO[estado],
      )}
    >
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b border-[var(--border-subtle)] p-4 @lg:p-4 @2xl:grid-cols-[auto_minmax(0,1fr)_minmax(0,15rem)_auto] @2xl:items-end">
        <div
          aria-hidden="true"
          className="flex h-11 w-12 shrink-0 flex-col items-center justify-center self-start bg-[var(--text-primary)] text-[var(--bg-surface)] @2xl:self-end"
        >
          <span className="font-mono text-caption font-bold uppercase tracking-widest opacity-70">
            CTO
          </span>
          <span className="font-mono text-cuerpo font-black leading-none tabular-nums">
            {numero}
          </span>
        </div>

        <div className="col-span-3 row-start-2 grid min-w-0 gap-2 @md:grid-cols-2 @2xl:contents">
          <label htmlFor={`${idBase}-ubicacion`} className="grid min-w-0 gap-2">
            <span className={ETIQUETA_CAMPO}>Ubicación</span>
            <input
              id={`${idBase}-ubicacion`}
              type="text"
              value={row.ubicacion ?? ""}
              onChange={(e) => onCambio("ubicacion", e.target.value)}
              placeholder="Ej.: Living, cocina, dormitorio…"
              className={cn(CAMPO, "font-sans font-semibold")}
            />
          </label>
          <label htmlFor={`${idBase}-tipo`} className="grid min-w-0 gap-2">
            <span className={ETIQUETA_CAMPO}>Tipo de circuito</span>
            <select
              id={`${idBase}-tipo`}
              value={row.type}
              onChange={(e) => onCambio("type", e.target.value)}
              className={CAMPO}
            >
              {Object.values(CircuitType).map((tipo) => (
                <option key={tipo} value={tipo}>
                  {tipo}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="col-start-3 row-start-1 flex items-center gap-2 justify-self-end @2xl:col-start-4 @2xl:row-start-1">
          <EstadoBadge estado={estado} />
          <button
            type="button"
            onClick={onEliminar}
            aria-label={`Eliminar circuito ${numero}`}
            title="Eliminar circuito"
            className="flex h-10 w-10 shrink-0 items-center justify-center border border-transparent text-[var(--text-muted)] transition-colors hover:border-[var(--status-error)] hover:text-[var(--status-error)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="grid @2xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <section className="min-w-0 p-4 @lg:p-4 @2xl:border-r @2xl:border-[var(--border-subtle)]">
          <h4 className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
            Datos de entrada
          </h4>

          <div className="mt-4 grid grid-cols-2 gap-4">
            <CampoNumero
              id={`${idBase}-potencia`}
              etiqueta="Potencia unitaria"
              unidad="W"
              valor={row.powerW}
              placeholder="1200"
              onChange={(valor) => onCambio("powerW", valor)}
            />
            <CampoNumero
              id={`${idBase}-largo`}
              etiqueta="Largo del circuito"
              unidad="m"
              valor={row.lengthM}
              placeholder="15"
              onChange={(valor) => onCambio("lengthM", valor)}
            />
            <CampoNumero
              id={`${idBase}-cantidad`}
              etiqueta={etiquetaCantidad(row.type)}
              valor={row.quantity}
              placeholder="1"
              min={1}
              onChange={(valor) => onCambio("quantity", valor)}
            />
            <label htmlFor={`${idBase}-fase`} className="grid min-w-0 gap-2">
              <span className={ETIQUETA_CAMPO}>Fase</span>
              <select
                id={`${idBase}-fase`}
                value={row.phases}
                onChange={(e) => onCambio("phases", e.target.value)}
                className={CAMPO}
              >
                <option value={1}>1~ · 220 V</option>
                <option value={3}>3~ · 380 V</option>
              </select>
            </label>
          </div>

          {(row.type === CircuitType.Iluminacion ||
            row.type === CircuitType.EnchufesNormales) && (
            <details className="mt-4 border-t border-dashed border-[var(--border-subtle)] pt-4">
              <summary className="cursor-pointer py-1 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                Desglose de centros <span className="font-normal">(opcional)</span>
              </summary>
              <div className="mt-2 grid grid-cols-1 @sm:grid-cols-3 gap-2">
                <CampoNumero
                  id={`${idBase}-port`}
                  etiqueta="Port."
                  valor={row.centrosPort ?? ""}
                  placeholder="0"
                  onChange={(valor) => onCambio("centrosPort", valor)}
                />
                <CampoNumero
                  id={`${idBase}-ench`}
                  etiqueta="Ench."
                  valor={row.centrosEnch ?? ""}
                  placeholder="0"
                  onChange={(valor) => onCambio("centrosEnch", valor)}
                />
                <CampoNumero
                  id={`${idBase}-otros`}
                  etiqueta="Otros"
                  valor={row.centrosOtros ?? ""}
                  placeholder="0"
                  onChange={(valor) => onCambio("centrosOtros", valor)}
                />
              </div>
            </details>
          )}

          {row.type === CircuitType.Fuerza && (
            <details className="mt-4 border-t border-dashed border-[var(--border-subtle)] pt-4">
              <summary className="cursor-pointer py-1 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                Datos del motor <span className="font-normal">(opcional)</span>
              </summary>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <CampoNumero
                  id={`${idBase}-hp`}
                  etiqueta="Potencia"
                  unidad="HP"
                  valor={row.motorHp ?? ""}
                  placeholder="1,5"
                  onChange={(valor) => onCambio("motorHp", valor)}
                />
                <CampoNumero
                  id={`${idBase}-motor-in`}
                  etiqueta="Corriente"
                  unidad="A"
                  valor={row.motorIn ?? ""}
                  placeholder="7,5"
                  onChange={(valor) => onCambio("motorIn", valor)}
                />
                <label htmlFor={`${idBase}-motor-n`} className="grid min-w-0 gap-2">
                  <span className={ETIQUETA_CAMPO}>Motor N°</span>
                  <input
                    id={`${idBase}-motor-n`}
                    value={row.motorNumero ?? ""}
                    placeholder="Por declarar"
                    onChange={(e) => onCambio("motorNumero", e.target.value)}
                    className={CAMPO}
                  />
                </label>
                <label htmlFor={`${idBase}-term`} className="grid min-w-0 gap-2">
                  <span className={ETIQUETA_CAMPO}>Térmico</span>
                  <input
                    id={`${idBase}-term`}
                    value={row.termico ?? ""}
                    placeholder="Por declarar"
                    onChange={(e) => onCambio("termico", e.target.value)}
                    className={CAMPO}
                  />
                </label>
                <label htmlFor={`${idBase}-partida`} className="grid min-w-0 gap-2">
                  <span className={ETIQUETA_CAMPO}>Partida</span>
                  <select
                    id={`${idBase}-partida`}
                    value={row.partida ?? ""}
                    onChange={(e) => onCambio("partida", e.target.value)}
                    className={CAMPO}
                  >
                    <option value="">Por declarar</option>
                    <option value="Directa">Directa</option>
                    <option value="Indirecta">Indirecta</option>
                  </select>
                </label>
              </div>
            </details>
          )}

          <details className="mt-4 border-t border-dashed border-[var(--border-subtle)] pt-4">
            <summary className="cursor-pointer py-1 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] hover:text-[var(--text-primary)]">
              Cuadro de cargas · Anexo 18.4{" "}
              <span className="font-normal">(opcional)</span>
            </summary>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <label htmlFor={`${idBase}-fase`} className="grid min-w-0 gap-2">
                <span className={ETIQUETA_CAMPO}>Fase</span>
                <select
                  id={`${idBase}-fase`}
                  value={row.faseAsignada ?? ""}
                  onChange={(e) => onCambio("faseAsignada", e.target.value)}
                  className={CAMPO}
                >
                  <option value="">Por declarar</option>
                  <option value="R">R</option>
                  <option value="S">S</option>
                  <option value="T">T</option>
                  <option value="R-S-T">R-S-T</option>
                </select>
              </label>
              <label htmlFor={`${idBase}-figura`} className="grid min-w-0 gap-2">
                <span className={ETIQUETA_CAMPO}>Cuadro</span>
                <select
                  id={`${idBase}-figura`}
                  value={row.figuraAnexo ?? ""}
                  onChange={(e) => onCambio("figuraAnexo", e.target.value)}
                  className={CAMPO}
                >
                  <option value="">Según el tipo</option>
                  <option value="18.4.1">18.4.1 · Alumbrado</option>
                  <option value="18.4.2">18.4.2 · Fuerza</option>
                  <option value="18.4.3">18.4.3 · Calefacción</option>
                </select>
              </label>
            </div>
          </details>

          <details className="mt-4 border-t border-dashed border-[var(--border-subtle)] pt-4">
            <summary className="cursor-pointer py-1 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] hover:text-[var(--text-primary)]">
              Condiciones de instalación · RIC N°04{" "}
              <span className="font-normal">(opcional)</span>
            </summary>
            <p className="mt-2 text-caption leading-snug text-[var(--text-muted)]">
              Si no las declaras, el cálculo usa 25 °C, aislación 70 °C, método
              B1 y solo los conductores del propio circuito. La ampacidad sale
              de las Tablas 4.4/4.5 × ft (4.7) × fn (4.6).
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <CampoNumero
                id={`${idBase}-temp`}
                etiqueta="Temperatura ambiente"
                unidad="°C"
                valor={row.temperaturaAmbC ?? ""}
                placeholder="25"
                onChange={(valor) => onCambio("temperaturaAmbC", valor)}
              />
              <CampoNumero
                id={`${idBase}-agrup`}
                etiqueta="Conductores con carga en el ducto"
                valor={String(row.numConductoresAgrupados ?? 3)}
                placeholder="3"
                min={1}
                onChange={(valor) => onCambio("numConductoresAgrupados", valor)}
              />
              <label htmlFor={`${idBase}-aisl`} className="grid min-w-0 gap-2">
                <span className={ETIQUETA_CAMPO}>Aislación</span>
                <select
                  id={`${idBase}-aisl`}
                  value={row.familiaAislacion ?? "70C"}
                  onChange={(e) => onCambio("familiaAislacion", e.target.value)}
                  className={CAMPO}
                >
                  <option value="70C">70 °C (Tabla 4.4)</option>
                  <option value="90C">90 °C (Tabla 4.5)</option>
                </select>
              </label>
              <label htmlFor={`${idBase}-metodo`} className="grid min-w-0 gap-2">
                <span className={ETIQUETA_CAMPO}>Método de instalación</span>
                <select
                  id={`${idBase}-metodo`}
                  value={row.metodoInstalacion ?? "B1"}
                  onChange={(e) => onCambio("metodoInstalacion", e.target.value)}
                  className={CAMPO}
                >
                  {METODOS_INSTALACION.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </details>

          <details
            open={!proteccionCompleta(prot)}
            className="mt-4 border-t border-dashed border-[var(--border-subtle)] pt-4"
          >
            <summary className="cursor-pointer py-1 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] hover:text-[var(--text-primary)]">
              Protección del circuito · RIC N°18 6.3.15.3{" "}
              <span className="font-normal">
                {proteccionCompleta(prot) ? "(declarada)" : "(por declarar)"}
              </span>
            </summary>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <CampoTexto
                id={`${idBase}-marca`}
                etiqueta="Marca"
                valor={row.protMarca ?? ""}
                placeholder="Por declarar"
                onChange={(valor) => onCambio("protMarca", valor)}
              />
              <CampoTexto
                id={`${idBase}-modelo`}
                etiqueta="Modelo"
                valor={row.protModelo ?? ""}
                placeholder="Por declarar"
                onChange={(valor) => onCambio("protModelo", valor)}
              />
              <CampoNumero
                id={`${idBase}-icu`}
                etiqueta="Poder de ruptura Icu"
                unidad="kA"
                valor={row.protIcuKA ?? ""}
                placeholder="Por declarar"
                onChange={(valor) => onCambio("protIcuKA", valor)}
              />
              <label htmlFor={`${idBase}-curva`} className="grid min-w-0 gap-2">
                <span className={ETIQUETA_CAMPO}>Curva de disparo</span>
                <select
                  id={`${idBase}-curva`}
                  value={prot.curva}
                  onChange={(e) => onCambio("protCurva", e.target.value)}
                  className={CAMPO}
                >
                  {CURVAS_DISPARO.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="mt-2 text-caption leading-snug text-[var(--text-muted)]">
              Marca, modelo e Icu los declaras tú; el sistema no los supone. La
              curva parte en B (alumbrado) o C (resto) y es editable.
            </p>
          </details>
        </section>

        <section className="min-w-0 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 @lg:p-4 @2xl:border-t-0">
          <h4 className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
            Resultado del cálculo
          </h4>

          {calc && estado !== ComplianceStatus.INCOMPLETE ? (
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4">
              <Resultado
                etiqueta="Diferencial"
                valor={calc.spec.diferencialLabel || "—"}
              />
              <Resultado
                etiqueta="Disyuntor"
                valor={calc.spec.breakerLabel}
              />
              <Resultado
                etiqueta="Conductor"
                valor={`${fmt(calc.spec.sectionMm2, 1)} mm²`}
                nota={calc.spec.conductorTipo}
              />
              <Resultado
                etiqueta="Canalización"
                valor={etiquetaDucto(calc.spec.canalizacionId)}
              />
              <Resultado
                etiqueta="Caída de tensión"
                valor={`${fmt(caida?.dropPct ?? 0, 2)} %`}
                nota={`máx. ${fmt(caida?.maxAllowedPct ?? 5, 0)} %`}
                alerta={caida?.exceeds ?? false}
              />
              <Resultado
                etiqueta="Carga total"
                valor={`${fmt(calc.totalPowerW)} W`}
                nota={`${fmt(calc.currentA, 1)} A`}
              />
            </dl>
          ) : (
            <p className="mt-4 border border-dashed border-[var(--border-default)] px-4 py-2 text-caption leading-relaxed text-[var(--text-muted)]">
              Completa potencia, cantidad y largo para que el motor calcule
              protecciones, conductor y caída de tensión.
            </p>
          )}

          {alertas.length > 0 && (
            <ul
              className={cn(
                "mt-4 grid gap-2 border-t pt-2",
                estado === ComplianceStatus.CRITICAL
                  ? "border-[color-mix(in_srgb,var(--status-error)_30%,transparent)]"
                  : "border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]",
              )}
            >
              {alertas.map((alerta, i) => (
                <li
                  key={`${i}-${alerta}`}
                  className={cn(
                    "flex items-start gap-2 text-caption leading-snug",
                    estado === ComplianceStatus.CRITICAL
                      ? "text-[var(--status-error)]"
                      : "text-[var(--status-warning)]",
                  )}
                >
                  <AlertTriangle
                    size={12}
                    aria-hidden="true"
                    className="mt-2 shrink-0"
                  />
                  <span className="font-mono">{alerta}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </article>
  );
}

export default function PasoCircuitosElectrico({
  projectId,
  electrico,
  nombrePlantilla,
  cantidadPlantilla = 0,
  onCargarPlantilla,
  superficieM2 = null,
  pisos = null,
  exigeCocina = false,
}: {
  projectId: string;
  electrico: Electrico;
  nombrePlantilla?: string | null;
  cantidadPlantilla?: number;
  onCargarPlantilla?: () => void;
  superficieM2?: number | null;
  pisos?: number | null;
  /** Vivienda: RIC 10 pide circuito exclusivo de cocina/lavadero. */
  exigeCocina?: boolean;
}) {
  const {
    rows,
    calculatedCircuits,
    summary,
    metadata,
    handleAddRow,
    handleUpdateRow,
    handleRemoveRow,
  } = electrico;
  const vacio = rows.length === 0;
  const propuestos = contarPropuestos(rows);
  const ctxPropuesta = { superficieM2, pisos };

  const proponer = () => {
    electrico.persistRows(proponerCircuitos(ctxPropuesta));
  };
  const cargarEjemplo = () => {
    electrico.persistRows(casoEjemploHabitacional());
  };
  const completar = () => {
    const { filas } = completarFaltantes(rows, ctxPropuesta, { exigeCocina });
    electrico.persistRows(filas);
  };
  const confirmar = () => {
    electrico.persistRows(confirmarPropuesta(rows));
  };

  const calcById = useMemo(() => {
    const mapa = new Map<string, CircuitCalculated>();
    for (const circuito of calculatedCircuits) mapa.set(circuito.id, circuito);
    return mapa;
  }, [calculatedCircuits]);

  const incompletos = calculatedCircuits.filter(
    (c) => c.validation.status === ComplianceStatus.INCOMPLETE,
  ).length;
  const estadoResumen: ComplianceStatus | null = vacio
    ? null
    : incompletos === rows.length
      ? ComplianceStatus.INCOMPLETE
      : summary.overallStatus;
  const conPlantilla =
    !!onCargarPlantilla && !!nombrePlantilla && cantidadPlantilla > 0;

  return (
    <div className="grid gap-4">
      {!vacio && (
        <AvisoMotorObsoleto
          projectId={projectId}
          herramienta="electrico"
          metadata={metadata}
          correccion="En 0.28.0 se corrigió la tensión usada para circuitos monofásicos en tableros trifásicos: los estados anteriores podían calcularlos a 380 V en vez de 220 V."
        />
      )}

      <section className="@container border border-[var(--border-default)] bg-[var(--bg-surface)]">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-default)] px-4 py-4 @lg:px-4">
          <div className="flex min-w-0 items-center gap-4">
            <CircuitBoard
              size={20}
              aria-hidden="true"
              className="shrink-0 text-[var(--primary)]"
            />
            <div className="min-w-0">
              <h3 className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
                Cuadro de cargas
              </h3>
              <p className="mt-2 text-caption text-[var(--text-secondary)]">
                {vacio
                  ? "Sin circuitos · RIC N°04 / N°18"
                  : `${rows.length} circuito${rows.length === 1 ? "" : "s"} · RIC N°04 / N°18`}
              </p>
            </div>
          </div>
          {!vacio && (
            <div className="flex w-full flex-wrap gap-2 @lg:w-auto">
              <B2BButton
                variant="outline"
                icon={Wand2}
                onClick={completar}
                className="justify-center"
              >
                Completar faltantes
              </B2BButton>
              {propuestos > 0 && (
                <B2BButton
                  variant="outline"
                  icon={CheckCircle2}
                  onClick={confirmar}
                  className="justify-center"
                >
                  Confirmar propuesta ({propuestos})
                </B2BButton>
              )}
              <B2BButton
                icon={Plus}
                onClick={handleAddRow}
                className="justify-center"
              >
                Agregar circuito
              </B2BButton>
            </div>
          )}
        </header>
        {propuestos > 0 && (
          <p className="border-b border-[var(--border-default)] bg-[var(--bg-elevated)] px-4 py-2 text-caption text-[var(--text-secondary)] @lg:px-4">
            <strong className="font-mono text-caption uppercase tracking-widest text-[var(--text-primary)]">
              Estimativo
            </strong>{" "}
            · {propuestos} circuito{propuestos === 1 ? "" : "s"} con valores
            propuestos por el sistema (densidad de carga y largos típicos por
            superficie). No son exigencia normativa: corrígelos con el plano y
            luego confirma.
          </p>
        )}

        {!vacio && (
          <dl className="grid grid-cols-2 gap-px border-b border-[var(--border-default)] bg-[var(--border-subtle)] @2xl:grid-cols-5">
            <DatoResumen
              etiqueta="Sistema"
              valor={`${summary.systemType} · ${summary.systemVoltage} V`}
            />
            <DatoResumen
              etiqueta="Circuitos"
              valor={String(rows.length).padStart(2, "0")}
              nota={
                incompletos > 0 ? `${incompletos} por completar` : undefined
              }
            />
            <DatoResumen
              etiqueta="Potencia instalada"
              valor={`${fmt(summary.totalInstalledW / 1000, 1)} kW`}
            />
            <DatoResumen
              etiqueta="Demanda máxima"
              valor={`${fmt(summary.maxDemandW / 1000, 1)} kW`}
            />
            <DatoResumen
              etiqueta="Estado"
              valor={<EstadoBadge estado={estadoResumen} />}
              nota={
                summary.activeAlerts > 0
                  ? `${summary.activeAlerts} con alerta${summary.activeAlerts === 1 ? "" : "s"}`
                  : undefined
              }
              className="col-span-2 @2xl:col-span-1"
            />
          </dl>
        )}

        {vacio ? (
          <div className="grid gap-6 p-4 @lg:p-6 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] @2xl:items-center">
            <div className="min-w-0">
              <span className="inline-flex h-12 w-12 items-center justify-center bg-[var(--text-primary)] text-[var(--bg-surface)]">
                <Zap size={22} aria-hidden="true" />
              </span>
              <h4 className="mt-4 font-mono text-cuerpo font-black uppercase tracking-tight text-[var(--text-primary)]">
                Sin circuitos todavía
              </h4>
              <p className="mt-2 max-w-xl text-cuerpo leading-relaxed text-[var(--text-secondary)]">
                {conPlantilla ? (
                  <>
                    Genera los circuitos desde la superficie (en el paso «Datos»),
                    parte con los {cantidadPlantilla} típicos de «
                    {nombrePlantilla}» o agrega uno en blanco. Completa
                    potencia, cantidad y largo: el motor calcula protecciones,
                    conductor, canalización y caída de tensión.
                  </>
                ) : (
                  <>
                    Agrega el primer circuito. Completa potencia, cantidad y
                    largo: el motor calcula protecciones, conductor,
                    canalización y caída de tensión.
                  </>
                )}
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                {superficieM2 ? (
                  <B2BButton icon={Wand2} onClick={proponer}>
                    Generar circuitos automáticos ({superficieM2} m²)
                  </B2BButton>
                ) : null}
                {conPlantilla && (
                  <B2BButton
                    variant={superficieM2 ? "outline" : "primary"}
                    icon={Plus}
                    onClick={onCargarPlantilla}
                  >
                    Cargar plantilla ({cantidadPlantilla})
                  </B2BButton>
                )}
                <B2BButton
                  variant="outline"
                  icon={Plus}
                  onClick={handleAddRow}
                >
                  Circuito en blanco
                </B2BButton>
                <B2BButton variant="ghost" icon={Zap} onClick={cargarEjemplo}>
                  Caso de ejemplo 5,5 kW
                </B2BButton>
              </div>
            </div>

            <div className="border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
              <p className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
                Cada circuito entrega
              </p>
              <ul className="mt-4 grid gap-2 text-caption text-[var(--text-secondary)]">
                <li className="flex items-start gap-2">
                  <ShieldAlert
                    size={14}
                    aria-hidden="true"
                    className="mt-2 shrink-0 text-[var(--primary)]"
                  />
                  Diferencial y disyuntor según RIC N°04.
                </li>
                <li className="flex items-start gap-2">
                  <CircuitBoard
                    size={14}
                    aria-hidden="true"
                    className="mt-2 shrink-0 text-[var(--primary)]"
                  />
                  Conductor, ducto y caída de tensión.
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    size={14}
                    aria-hidden="true"
                    className="mt-2 shrink-0 text-[var(--status-success)]"
                  />
                  Estado por circuito y alertas normativas.
                </li>
              </ul>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 p-4 @lg:p-4">
            {rows.map((row, i) => (
              <FichaCircuito
                key={row.id}
                numero={String(i + 1).padStart(2, "0")}
                row={row}
                calc={calcById.get(row.id)}
                onCambio={(campo, valor) =>
                  handleUpdateRow(row.id, campo, valor)
                }
                onEliminar={() => handleRemoveRow(row.id)}
              />
            ))}

            <button
              type="button"
              onClick={handleAddRow}
              className="flex min-h-11 w-full items-center justify-center gap-2 border border-dashed border-[var(--border-default)] bg-[var(--bg-base)] px-4 py-4 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-secondary)] transition-colors hover:border-[var(--primary)] hover:text-[var(--primary)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
            >
              <Plus size={14} aria-hidden="true" />
              Agregar otro circuito
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
