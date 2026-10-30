"use client";

import { useEffect, useMemo } from "react";
import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import { B2BBadge, B2BPanel } from "@/components/b2b";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import {
  ESTUDIO_GEOTECNICO_VACIO,
  resolverTensionAdmisibleInforme,
  type EstudioGeotecnicoInput,
} from "@/lib/domain/soil/estudioGeotecnico";
import {
  SoilMechanicsEngine,
  type CapaAsentamientoSchmertmann,
  type SPTInput,
} from "@/lib/engines/soilMechanics";

type Numero = number | null;
type CapaEntrada = {
  espesorM: Numero;
  moduloElasticidadMPa: Numero;
  Iz: Numero;
};

interface EstadoMecanicaSuelos extends EstudioGeotecnicoInput {
  spt: {
    N_medido: Numero;
    esfuerzoVerticalEfectivoKPa: Numero;
    relacionEnergiaPct: Numero;
    diametroPerforacionMm: Numero;
    largoBarrasM: Numero;
    muestreador: SPTInput["muestreador"];
    factorMuestreador: Numero;
  };
  asentamiento: {
    presionNetaKPa: Numero;
    C1: Numero;
    C2: Numero;
    capas: CapaEntrada[];
  };
}

const ESTADO_VACIO: EstadoMecanicaSuelos = {
  ...ESTUDIO_GEOTECNICO_VACIO,
  spt: {
    N_medido: null,
    esfuerzoVerticalEfectivoKPa: null,
    relacionEnergiaPct: null,
    diametroPerforacionMm: null,
    largoBarrasM: null,
    muestreador: "estandar",
    factorMuestreador: null,
  },
  asentamiento: {
    presionNetaKPa: null,
    C1: null,
    C2: null,
    capas: [{ espesorM: null, moduloElasticidadMPa: null, Iz: null }],
  },
};

function numeroDesdeInput(valor: string): Numero {
  if (!valor.trim()) return null;
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : null;
}

export default function SuelosEstudioPanel({
  projectId,
  onInformeChange,
}: {
  projectId: string | null;
  /** Avisa al flujo si el informe tiene σ admisible con referencia, fecha y profesional. */
  onInformeChange?: (completo: boolean) => void;
}) {
  const { estado, setEstado, cargando, guardando } =
    useEstadoHerramienta<EstadoMecanicaSuelos>(
      projectId,
      "mecanica-suelos",
      ESTADO_VACIO,
    );

  const datos: EstadoMecanicaSuelos = {
    ...ESTADO_VACIO,
    ...estado,
    spt: { ...ESTADO_VACIO.spt, ...estado.spt },
    asentamiento: {
      ...ESTADO_VACIO.asentamiento,
      ...estado.asentamiento,
      capas:
        Array.isArray(estado.asentamiento?.capas) &&
        estado.asentamiento.capas.length > 0
          ? estado.asentamiento.capas
          : ESTADO_VACIO.asentamiento.capas,
    },
  };
  const qAdmInforme = resolverTensionAdmisibleInforme(datos);
  const informeCompleto = qAdmInforme !== null;

  useEffect(() => {
    if (!cargando) onInformeChange?.(informeCompleto);
  }, [cargando, informeCompleto, onInformeChange]);

  const actualizarInforme = <K extends keyof EstudioGeotecnicoInput>(
    campo: K,
    valor: EstudioGeotecnicoInput[K],
  ) => setEstado((prev) => ({ ...ESTADO_VACIO, ...prev, [campo]: valor }));

  const actualizarSPT = (
    campo: keyof EstadoMecanicaSuelos["spt"],
    valor: Numero | SPTInput["muestreador"],
  ) =>
    setEstado((prev) => ({
      ...ESTADO_VACIO,
      ...prev,
      spt: { ...ESTADO_VACIO.spt, ...prev.spt, [campo]: valor },
    }));

  const actualizarAsentamiento = (
    campo: "presionNetaKPa" | "C1" | "C2",
    valor: Numero,
  ) =>
    setEstado((prev) => ({
      ...ESTADO_VACIO,
      ...prev,
      asentamiento: {
        ...ESTADO_VACIO.asentamiento,
        ...prev.asentamiento,
        capas: prev.asentamiento?.capas ?? ESTADO_VACIO.asentamiento.capas,
        [campo]: valor,
      },
    }));

  const actualizarCapa = (
    indice: number,
    campo: keyof CapaEntrada,
    valor: Numero,
  ) =>
    setEstado((prev) => {
      const capas = [
        ...(prev.asentamiento?.capas ?? ESTADO_VACIO.asentamiento.capas),
      ];
      capas[indice] = { ...capas[indice], [campo]: valor };
      return {
        ...ESTADO_VACIO,
        ...prev,
        asentamiento: {
          ...ESTADO_VACIO.asentamiento,
          ...prev.asentamiento,
          capas,
        },
      };
    });

  const spt = useMemo(() => {
    const x = datos.spt;
    if (
      x.N_medido === null ||
      x.esfuerzoVerticalEfectivoKPa === null ||
      x.relacionEnergiaPct === null ||
      x.diametroPerforacionMm === null ||
      x.largoBarrasM === null
    ) {
      return null;
    }
    try {
      return SoilMechanicsEngine.calcSPT({
        N_medido: x.N_medido,
        esfuerzoVerticalEfectivoKPa: x.esfuerzoVerticalEfectivoKPa,
        relacionEnergiaPct: x.relacionEnergiaPct,
        diametroPerforacionMm: x.diametroPerforacionMm,
        largoBarrasM: x.largoBarrasM,
        muestreador: x.muestreador,
        ...(x.factorMuestreador === null
          ? {}
          : { factorMuestreador: x.factorMuestreador }),
      });
    } catch {
      return null;
    }
  }, [datos.spt]);

  const asentamiento = useMemo(() => {
    const x = datos.asentamiento;
    if (
      x.presionNetaKPa === null ||
      x.C1 === null ||
      x.C2 === null ||
      x.capas.length === 0 ||
      x.capas.some(
        (capa) =>
          capa.espesorM === null ||
          capa.moduloElasticidadMPa === null ||
          capa.Iz === null,
      )
    ) {
      return null;
    }
    try {
      return SoilMechanicsEngine.calcAsentamientoPorCapas({
        presionNetaKPa: x.presionNetaKPa,
        C1: x.C1,
        C2: x.C2,
        capas: x.capas as CapaAsentamientoSchmertmann[],
      });
    } catch {
      return null;
    }
  }, [datos.asentamiento]);

  return (
    <div className="flex flex-col gap-5">
      <B2BPanel relleno="normal" marcas>
        <div className="flex items-start gap-3">
          <AlertTriangle
            size={18}
            aria-hidden
            className="mt-0.5 shrink-0"
            style={{ color: "var(--status-warning)" }}
          />
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <strong
                className="text-[12px]"
                style={{ color: "var(--text-primary)" }}
              >
                Datos de referencia del estudio geotécnico
              </strong>
              <B2BBadge tono="alerta">Requiere firma profesional</B2BBadge>
            </div>
            <p
              className="text-[12px] leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              El estudio de mecánica de suelos y el proyecto de fundaciones
              deben ser revisados y firmados por el profesional competente. Esta
              pantalla procesa datos declarados; no reemplaza el informe ni
              determina cumplimiento normativo.
            </p>
          </div>
        </div>
      </B2BPanel>

      <section className="flex flex-col gap-4 border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 @xl:p-5">
        <div>
          <h2
            className="text-[14px] font-semibold"
            style={{ color: "var(--text-primary)" }}
          >
            Tensión admisible del informe
          </h2>
          <p
            className="mt-1 text-[12px]"
            style={{ color: "var(--text-secondary)" }}
          >
            Transcribe el valor del informe geotécnico firmado. No se infiere
            desde SPT.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 @xl:grid-cols-2">
          <CampoNumero
            label="σ admisible informada (kN/m²)"
            value={datos.tensionAdmisibleKNm2}
            onChange={(valor) =>
              actualizarInforme("tensionAdmisibleKNm2", valor)
            }
          />
          <CampoTexto
            label="Referencia del informe (folio/página)"
            value={datos.referenciaInforme}
            onChange={(valor) => actualizarInforme("referenciaInforme", valor)}
            placeholder="Ej.: IG-24, pág. 18"
          />
          <CampoTexto
            label="Fecha del informe"
            value={datos.fechaInforme}
            onChange={(valor) => actualizarInforme("fechaInforme", valor)}
            type="date"
          />
          <CampoTexto
            label="Profesional responsable / registro"
            value={datos.profesionalResponsable}
            onChange={(valor) =>
              actualizarInforme("profesionalResponsable", valor)
            }
            placeholder="Nombre y registro profesional"
          />
        </div>
        {qAdmInforme !== null ? (
          <p
            className="border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-[12px]"
            style={{ color: "var(--text-primary)" }}
          >
            La zapata consume este mismo valor del proyecto:{" "}
            <strong>{qAdmInforme} kN/m²</strong>
            <span
              className="block mt-1"
              style={{ color: "var(--text-secondary)" }}
            >
              {datos.referenciaInforme} · {datos.fechaInforme} ·{" "}
              {datos.profesionalResponsable}
            </span>
          </p>
        ) : (
          <p
            role="status"
            className="text-[12px]"
            style={{ color: "var(--status-warning)" }}
          >
            Verificar: registra σ admisible, referencia, fecha y profesional del
            informe para habilitar la zapata.
          </p>
        )}
        <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
          {cargando
            ? "Cargando datos del proyecto…"
            : guardando
              ? "Guardando en el proyecto…"
              : "El dato queda guardado en la herramienta del proyecto."}
        </p>
      </section>

      <section className="flex flex-col gap-4 border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 @xl:p-5">
        <div>
          <h2
            className="text-[14px] font-semibold"
            style={{ color: "var(--text-primary)" }}
          >
            Normalización de SPT — Youd et al. (2001)
          </h2>
          <p
            className="mt-1 text-[12px]"
            style={{ color: "var(--text-secondary)" }}
          >
            Ecuaciones 8–9 y Tabla 2: informa energía, diámetro, barras y tipo
            de muestreador. El resultado es (N1)60; no se convierte en φ ni en
            capacidad portante.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 @xl:grid-cols-3">
          <CampoNumero
            label="N medido (golpes)"
            value={datos.spt.N_medido}
            onChange={(v) => actualizarSPT("N_medido", v)}
          />
          <CampoNumero
            label="σ'v efectiva (kPa)"
            value={datos.spt.esfuerzoVerticalEfectivoKPa}
            onChange={(v) => actualizarSPT("esfuerzoVerticalEfectivoKPa", v)}
          />
          <CampoNumero
            label="Relación de energía ER (%)"
            value={datos.spt.relacionEnergiaPct}
            onChange={(v) => actualizarSPT("relacionEnergiaPct", v)}
          />
          <CampoNumero
            label="Diámetro perforación (mm)"
            value={datos.spt.diametroPerforacionMm}
            onChange={(v) => actualizarSPT("diametroPerforacionMm", v)}
          />
          <CampoNumero
            label="Largo de barras (m)"
            value={datos.spt.largoBarrasM}
            onChange={(v) => actualizarSPT("largoBarrasM", v)}
          />
          <label
            className="flex flex-col gap-1 text-[12px]"
            style={{ color: "var(--text-secondary)" }}
          >
            Muestreador
            <select
              value={datos.spt.muestreador}
              onChange={(e) =>
                actualizarSPT(
                  "muestreador",
                  e.target.value as SPTInput["muestreador"],
                )
              }
              className="min-h-10 border border-[var(--border-default)] bg-[var(--bg-base)] px-3 text-[12px]"
            >
              <option value="estandar">Estándar</option>
              <option value="sin_liners">Sin liners</option>
            </select>
          </label>
          {datos.spt.muestreador === "sin_liners" && (
            <CampoNumero
              label="CS declarado (1,1–1,3)"
              value={datos.spt.factorMuestreador}
              onChange={(v) => actualizarSPT("factorMuestreador", v)}
              step="0.01"
            />
          )}
        </div>
        {spt ? (
          <Resultado
            titulo="(N1)60"
            valor={spt.N1_60 === null ? "VERIFICAR" : String(spt.N1_60)}
            unidad="golpes normalizados"
            notas={spt.observaciones}
          />
        ) : (
          <p className="text-[12px]" style={{ color: "var(--text-muted)" }}>
            Completa los factores del ensayo. Un diámetro o largo sin factor
            tabulado queda como «verificar».
          </p>
        )}
      </section>

      <section className="flex flex-col gap-4 border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 @xl:p-5">
        <div>
          <h2
            className="text-[14px] font-semibold"
            style={{ color: "var(--text-primary)" }}
          >
            Asentamiento por capas — Schmertmann (1970)
          </h2>
          <p
            className="mt-1 text-[12px]"
            style={{ color: "var(--text-secondary)" }}
          >
            Método de literatura, no norma chilena. Los valores C1, C2, Iz y Es
            se transcriben del estudio y del diagrama del método; la app no
            rellena ni interpola tablas.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 @xl:grid-cols-3">
          <CampoNumero
            label="Presión neta ΔP (kPa)"
            value={datos.asentamiento.presionNetaKPa}
            onChange={(v) => actualizarAsentamiento("presionNetaKPa", v)}
          />
          <CampoNumero
            label="Corrección C1 declarada"
            value={datos.asentamiento.C1}
            onChange={(v) => actualizarAsentamiento("C1", v)}
            step="0.01"
          />
          <CampoNumero
            label="Corrección C2 declarada"
            value={datos.asentamiento.C2}
            onChange={(v) => actualizarAsentamiento("C2", v)}
            step="0.01"
          />
        </div>
        <div className="flex flex-col gap-2">
          {datos.asentamiento.capas.map((capa, indice) => (
            <div
              key={indice}
              className="grid grid-cols-1 items-end gap-2 border border-[var(--border-subtle)] p-3 @xl:grid-cols-[1fr_1fr_1fr_auto]"
            >
              <CampoNumero
                label={`Capa ${indice + 1}: espesor Δz (m)`}
                value={capa.espesorM}
                onChange={(v) => actualizarCapa(indice, "espesorM", v)}
              />
              <CampoNumero
                label="Módulo Es (MPa)"
                value={capa.moduloElasticidadMPa}
                onChange={(v) =>
                  actualizarCapa(indice, "moduloElasticidadMPa", v)
                }
              />
              <CampoNumero
                label="Factor de influencia Iz"
                value={capa.Iz}
                onChange={(v) => actualizarCapa(indice, "Iz", v)}
                step="0.01"
              />
              <button
                type="button"
                aria-label={`Eliminar capa ${indice + 1}`}
                disabled={datos.asentamiento.capas.length === 1}
                onClick={() =>
                  setEstado((prev) => ({
                    ...ESTADO_VACIO,
                    ...prev,
                    asentamiento: {
                      ...ESTADO_VACIO.asentamiento,
                      ...prev.asentamiento,
                      capas: (
                        prev.asentamiento?.capas ??
                        ESTADO_VACIO.asentamiento.capas
                      ).filter((_, i) => i !== indice),
                    },
                  }))
                }
                className="flex min-h-10 items-center justify-center gap-2 border border-[var(--border-default)] px-3 text-[12px] disabled:opacity-40"
                style={{ color: "var(--text-secondary)" }}
              >
                <Trash2 size={14} aria-hidden /> Quitar
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setEstado((prev) => ({
                ...ESTADO_VACIO,
                ...prev,
                asentamiento: {
                  ...ESTADO_VACIO.asentamiento,
                  ...prev.asentamiento,
                  capas: [
                    ...(prev.asentamiento?.capas ??
                      ESTADO_VACIO.asentamiento.capas),
                    { espesorM: null, moduloElasticidadMPa: null, Iz: null },
                  ],
                },
              }))
            }
            className="flex min-h-10 self-start items-center gap-2 border border-[var(--border-default)] px-3 text-[12px]"
            style={{ color: "var(--text-primary)" }}
          >
            <Plus size={14} aria-hidden /> Agregar capa
          </button>
        </div>
        {asentamiento ? (
          <Resultado
            titulo="Asentamiento estimado"
            valor={String(asentamiento.asentamientoMm)}
            unidad="mm"
            notas={asentamiento.observaciones}
          />
        ) : (
          <p className="text-[12px]" style={{ color: "var(--text-muted)" }}>
            Completa presión neta, C1, C2 y cada capa. No se muestra “cumple”
            porque no se verifica un límite normativo.
          </p>
        )}
      </section>
    </div>
  );
}

function CampoNumero({
  label,
  value,
  onChange,
  step = "any",
}: {
  label: string;
  value: Numero;
  onChange: (value: Numero) => void;
  step?: string;
}) {
  return (
    <label
      className="flex flex-col gap-1 text-[12px]"
      style={{ color: "var(--text-secondary)" }}
    >
      {label}
      <input
        type="number"
        step={step}
        value={value ?? ""}
        onChange={(e) => onChange(numeroDesdeInput(e.target.value))}
        className="min-h-10 border border-[var(--border-default)] bg-[var(--bg-base)] px-3 text-[12px]"
      />
    </label>
  );
}

function CampoTexto({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "date";
  placeholder?: string;
}) {
  return (
    <label
      className="flex flex-col gap-1 text-[12px]"
      style={{ color: "var(--text-secondary)" }}
    >
      {label}
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-10 border border-[var(--border-default)] bg-[var(--bg-base)] px-3 text-[12px]"
      />
    </label>
  );
}

function Resultado({
  titulo,
  valor,
  unidad,
  notas,
}: {
  titulo: string;
  valor: string;
  unidad: string;
  notas: string[];
}) {
  return (
    <B2BPanel relleno="compacto" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline gap-2">
        <strong
          className="font-mono text-[16px]"
          style={{ color: "var(--text-primary)" }}
        >
          {titulo}: {valor}
        </strong>
        <span
          className="text-[12px]"
          style={{ color: "var(--text-secondary)" }}
        >
          {unidad}
        </span>
      </div>
      {notas.map((nota) => (
        <p
          key={nota}
          className="text-[12px] leading-relaxed"
          style={{ color: "var(--text-secondary)" }}
        >
          {nota}
        </p>
      ))}
    </B2BPanel>
  );
}
