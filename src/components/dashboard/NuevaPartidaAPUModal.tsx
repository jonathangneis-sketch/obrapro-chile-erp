"use client";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

import React, { useState, useEffect, useMemo } from "react";
import {
  Plus,
  Trash2,
  Save,
  Settings,
  Database,
  Calculator,
  Printer,
  Bot,
  AlertTriangle,
  Lightbulb,
} from "lucide-react";
import { toast } from "sonner";
import { B2BButton, B2BModal } from "@/components/b2b";
import {
  getResourcesAction,
  createApuAction,
} from "@/lib/services/apuClientService";
import { Resource, APU, APUDetail, ResourceSnapshot } from "@/types/apu";
import {
  APUEngine,
  APUDetallado,
  MaterialAPU,
  ManoObraAPU,
  HerramientaAPU,
  SubcontratoAPU,
  LEYES_SOCIALES_PCT,
} from "@/lib/engines/apuEngine";
import CalculadoraLeyesSociales from "@/components/apus/CalculadoraLeyesSociales";
import { APUAuditorService, AuditResult } from "@/lib/engines/apuAuditor";
import { parseNumeroChile } from "@/lib/utils/numeroChile";

interface Props {
  proyectoId: string;
  onClose: () => void;
  onSave: (apu: APU, precioUnitario: number) => void;
}

/**
 * Campo numérico que entiende cómo se escribe en Chile: "12.500" son doce mil
 * quinientos pesos y "0,125" es un rendimiento decimal. Antes se cambiaba toda
 * coma por punto y se usaba `parseFloat`: "12.500" quedaba en 12,5 y
 * "1.234.567" en 1,23, y el APU se guardaba mil veces más barato sin aviso.
 */
const DecimalInput = ({
  value,
  onChange,
  className,
}: {
  value: number;
  onChange: (v: number) => void;
  className?: string;
}) => {
  const [local, setLocal] = useState(value.toString());
  const [prevValue, setPrevValue] = useState(value);

  if (value !== prevValue) {
    setPrevValue(value);
    if (parseNumeroChile(local) !== value) {
      setLocal(value.toString());
    }
  }

  return (
    <input
      type="text"
      inputMode="decimal"
      value={local}
      onChange={(e) => {
        const val = e.target.value.replace(/[^0-9.,]/g, "");
        setLocal(val);
        const parsed = parseNumeroChile(val);
        if (parsed !== null) {
          onChange(parsed);
        } else if (val === "") {
          onChange(0);
        }
      }}
      onBlur={() => {
        if (parseNumeroChile(local) === null) setLocal("0");
      }}
      className={className}
    />
  );
};

export default function NuevaPartidaAPUModal({
  onClose,
  onSave,
}: Props) {
  const [recursosDisponibles, setRecursosDisponibles] = useState<Resource[]>(
    [],
  );
  const [saving, setSaving] = useState(false);

  // ESTADO CORE DEL MOTOR APUEngine
  const [apuDraft, setApuCore] = useState<APUDetallado>({
    id: crypto.randomUUID(),
    codigo: "",
    descripcion: "",
    unidad: "un",
    cantidad: 1,
    materiales: [],
    manoObra: [],
    herramientas: [],
    subcontratos: [],
  });

  const [rendimientoDiario, setRendimientoDiario] = useState(1);
  const [leyesSociales, setLeyesSociales] = useState(LEYES_SOCIALES_PCT);
  const [auditResult, setAuditResult] = useState<AuditResult | null>(null);

  useEffect(() => {
    async function load() {
      const res = await getResourcesAction();
      if (res.success && res.data) {
        setRecursosDisponibles(res.data);
      }
    }
    load();
  }, []);

  const apuCore = useMemo(
    () => APUEngine.calcularAPUDetallado(apuDraft, leyesSociales),
    [apuDraft, leyesSociales],
  );

  // Si cambia el rendimiento diario, actualizar toda la mano de obra
  const handleRendimientoChange = (nuevoRendimiento: number) => {
    setRendimientoDiario(nuevoRendimiento);
    if (nuevoRendimiento > 0) {
      setApuCore((prev) =>
        prev.manoObra.length > 0
          ? {
              ...prev,
              manoObra: prev.manoObra.map((mo) => ({
                ...mo,
                rendimientoHD: 1 / nuevoRendimiento,
              })),
            }
          : prev,
      );
    }
  };

  const agregarRecurso = (resourceId: string) => {
    const recurso = recursosDisponibles.find((r) => r.id === resourceId);
    if (!recurso) return;

    if (recurso.categoria === "MATERIAL") {
      setApuCore((prev) => ({
        ...prev,
        materiales: [
          ...prev.materiales,
          {
            id: recurso.id,
            descripcion: recurso.descripcion,
            unidad: recurso.unidad,
            precioComercial: recurso.precioBase,
            consumo: 1,
          },
        ],
      }));
    } else if (recurso.categoria === "MANO_OBRA") {
      setApuCore((prev) => ({
        ...prev,
        manoObra: [
          ...prev.manoObra,
          {
            id: recurso.id,
            cargo: recurso.descripcion,
            sueldoDiarioCLP: recurso.precioBase,
            rendimientoHD: 1 / rendimientoDiario,
          },
        ],
      }));
    } else if (recurso.categoria === "EQUIPO") {
      setApuCore((prev) => ({
        ...prev,
        herramientas: [
          ...prev.herramientas,
          {
            id: recurso.id,
            descripcion: recurso.descripcion,
            precioHerramienta: recurso.precioBase,
            factorDesgaste: 0.03,
          },
        ],
      }));
    }
  };

  const cargarEjemploMoldaje = () => {
    setApuCore({
      id: crypto.randomUUID(),
      codigo: "1.1.1.-",
      descripcion: "Moldaje de cimientos",
      unidad: "M2",
      cantidad: 88,
      materiales: [
        {
          id: crypto.randomUUID(),
          descripcion: "Terciado moldaje 12 mm 1,22 x 2,44",
          unidad: "Pl",
          precioComercial: 18100,
          consumo: 0.42045455,
        },
        {
          id: crypto.randomUUID(),
          descripcion: "Pino bruto 2 x 2 x 3.20 m",
          unidad: "Pz",
          precioComercial: 2050,
          consumo: 1.89772727,
        },
        {
          id: crypto.randomUUID(),
          descripcion: "Pino Bruto 2 x 3 x 3.20 m.",
          unidad: "Pz",
          precioComercial: 2450,
          consumo: 0.90909091,
        },
        {
          id: crypto.randomUUID(),
          descripcion: "Pino cuartón 4x4x3.2m",
          unidad: "Pz",
          precioComercial: 3245,
          consumo: 0.30681818,
        },
        {
          id: crypto.randomUUID(),
          descripcion: "Pino bruto 1 x 2 x 3.20 m.",
          unidad: "Pz",
          precioComercial: 850,
          consumo: 0.13636364,
        },
        {
          id: crypto.randomUUID(),
          descripcion: 'Clavo corriente 4"',
          unidad: "Kg",
          precioComercial: 2050,
          consumo: 0.09090909,
        },
        {
          id: crypto.randomUUID(),
          descripcion: 'Clavo corriente 2.1/2"',
          unidad: "Kg",
          precioComercial: 2000,
          consumo: 0.03409091,
        },
        {
          id: crypto.randomUUID(),
          descripcion: "Alambre recocido Nº 14",
          unidad: "Kg",
          precioComercial: 1600,
          consumo: 0.09090909,
        },
        {
          id: crypto.randomUUID(),
          descripcion: "Mascarillas desechables",
          unidad: "C/U",
          precioComercial: 60,
          consumo: 0.56818182,
        },
        {
          id: crypto.randomUUID(),
          descripcion: "Guante de policotón PVC pigmentado",
          unidad: "Par",
          precioComercial: 700,
          consumo: 0.06818182,
        },
        {
          id: crypto.randomUUID(),
          descripcion: "Lente de seguridad",
          unidad: "C/U",
          precioComercial: 1420,
          consumo: 0.06818182,
        },
        {
          id: crypto.randomUUID(),
          descripcion: "Antirruido desechable",
          unidad: "C/U",
          precioComercial: 850,
          consumo: 0.13636364,
        },
      ],
      manoObra: [
        {
          id: crypto.randomUUID(),
          cargo: "Carpintero",
          unidad: "Días",
          sueldoDiarioCLP: 27300,
          rendimientoHD: 0.15909091,
        },
        {
          id: crypto.randomUUID(),
          cargo: "Ayudante de carpintero",
          unidad: "Días",
          sueldoDiarioCLP: 23200,
          rendimientoHD: 0.18181818,
        },
        {
          id: crypto.randomUUID(),
          cargo: "Jornalero",
          unidad: "Días",
          sueldoDiarioCLP: 18600,
          rendimientoHD: 0.18181818,
        },
      ],
      herramientas: [
        {
          id: crypto.randomUUID(),
          descripcion: "Transporte menor (flete)",
          unidad: "C/U",
          precioHerramienta: 10000,
          factorDesgaste: 0.03409091,
        },
        {
          id: crypto.randomUUID(),
          descripcion: "Sierra Circular",
          unidad: "Día",
          precioHerramienta: 3500,
          factorDesgaste: 0.05681818,
        },
        {
          id: crypto.randomUUID(),
          descripcion: "Desgaste de Herramientas",
          unidad: "C/U",
          precioHerramienta: 15000,
          factorDesgaste: 0.01136364,
        },
      ],
      subcontratos: [],
    });
    setLeyesSociales(0.45); // 45% del PDF
    setRendimientoDiario(1); // Rendimiento fijo para que use el factor directo
  };

  const agregarMaterialManual = () => {
    setApuCore((prev) => ({
      ...prev,
      materiales: [
        ...prev.materiales,
        {
          id: crypto.randomUUID(),
          descripcion: "Nuevo Insumo",
          unidad: "un",
          precioComercial: 0,
          consumo: 1,
        },
      ],
    }));
  };

  const agregarManoObraManual = () => {
    setApuCore((prev) => ({
      ...prev,
      manoObra: [
        ...prev.manoObra,
        {
          id: crypto.randomUUID(),
          cargo: "Nuevo Cargo",
          sueldoDiarioCLP: 0,
          rendimientoHD: 1 / rendimientoDiario,
        },
      ],
    }));
  };

  const eliminarMaterial = (idx: number) => {
    const nuevo = [...apuCore.materiales];
    nuevo.splice(idx, 1);
    setApuCore((prev) => ({ ...prev, materiales: nuevo }));
  };

  const actualizarMaterial = (
    idx: number,
    campo: keyof MaterialAPU,
    valor: unknown,
  ) => {
    const nuevo = [...apuCore.materiales];
    nuevo[idx] = { ...nuevo[idx], [campo]: valor as never };
    setApuCore((prev) => ({ ...prev, materiales: nuevo }));
  };

  const eliminarManoObra = (idx: number) => {
    const nuevo = [...apuCore.manoObra];
    nuevo.splice(idx, 1);
    setApuCore((prev) => ({ ...prev, manoObra: nuevo }));
  };

  const actualizarManoObra = (
    idx: number,
    campo: keyof ManoObraAPU,
    valor: unknown,
  ) => {
    const nuevo = [...apuCore.manoObra];
    nuevo[idx] = { ...nuevo[idx], [campo]: valor as never };
    setApuCore((prev) => ({ ...prev, manoObra: nuevo }));
  };

  const agregarHerramientaManual = () => {
    setApuCore((prev) => ({
      ...prev,
      herramientas: [
        ...prev.herramientas,
        {
          id: crypto.randomUUID(),
          descripcion: "Nuevo Equipo",
          precioHerramienta: 0,
          factorDesgaste: 0.03,
        },
      ],
    }));
  };

  const eliminarHerramienta = (idx: number) => {
    const nuevo = [...apuCore.herramientas];
    nuevo.splice(idx, 1);
    setApuCore((prev) => ({ ...prev, herramientas: nuevo }));
  };

  const actualizarHerramienta = (
    idx: number,
    campo: keyof HerramientaAPU,
    valor: unknown,
  ) => {
    const nuevo = [...apuCore.herramientas];
    nuevo[idx] = { ...nuevo[idx], [campo]: valor as never };
    setApuCore((prev) => ({ ...prev, herramientas: nuevo }));
  };

  const agregarSubcontratoManual = () => {
    setApuCore((prev) => ({
      ...prev,
      subcontratos: [
        ...(prev.subcontratos || []),
        {
          id: crypto.randomUUID(),
          descripcion: "Nuevo Subcontrato",
          unidad: "gl",
          cantidad: 1,
          precioUnitario: 0,
        },
      ],
    }));
  };

  const eliminarSubcontrato = (idx: number) => {
    const nuevo = [...(apuCore.subcontratos || [])];
    nuevo.splice(idx, 1);
    setApuCore((prev) => ({ ...prev, subcontratos: nuevo }));
  };

  const actualizarSubcontrato = <K extends keyof SubcontratoAPU>(
    idx: number,
    campo: K,
    valor: SubcontratoAPU[K],
  ) => {
    const nuevo = [...(apuCore.subcontratos || [])];
    nuevo[idx] = { ...nuevo[idx], [campo]: valor };
    setApuCore((prev) => ({ ...prev, subcontratos: nuevo }));
  };

  const guardarAPU = async () => {
    setSaving(true);
    try {
      const detallesDB: APUDetail[] = [
        ...apuCore.materiales.map((m) => ({
          id: crypto.randomUUID(),
          recurso: {
            recursoId: m.id,
            codigo: "",
            descripcion: m.descripcion,
            categoria: "MATERIAL",
            unidad: m.unidad,
            precioSnapshot: m.precioComercial || 0,
          } as ResourceSnapshot,
          rendimiento: m.consumo || 0,
          factorAjuste: 1,
          subtotal: m.costoUnitario || 0,
        })),
        ...apuCore.manoObra.map((mo) => ({
          id: crypto.randomUUID(),
          recurso: {
            recursoId: mo.id,
            codigo: "",
            descripcion: mo.cargo,
            categoria: "MANO_OBRA",
            unidad: "día",
            precioSnapshot: mo.sueldoDiarioCLP || 0,
          } as ResourceSnapshot,
          rendimiento: mo.rendimientoHD || 0,
          // Las leyes sociales van solo en `leyesSocialesPct`: ponerlas también
          // aquí las cobraba dos veces al reabrir o reutilizar el APU.
          factorAjuste: 1,
          subtotal: mo.costoUnitario || 0,
        })),
        ...apuCore.herramientas.map((h) => ({
          id: crypto.randomUUID(),
          recurso: {
            recursoId: h.id,
            codigo: "",
            descripcion: h.descripcion,
            categoria: "EQUIPO",
            unidad: "un",
            precioSnapshot: h.precioHerramienta || 0,
          } as ResourceSnapshot,
          rendimiento: h.factorDesgaste || 0,
          factorAjuste: 1,
          subtotal: h.costoUnitario || 0,
        })),
        ...(apuCore.subcontratos || []).map((s) => ({
          id: crypto.randomUUID(),
          recurso: {
            recursoId: s.id,
            codigo: "",
            descripcion: s.descripcion,
            categoria: "SUBCONTRATO",
            unidad: s.unidad || "gl",
            precioSnapshot: s.precioUnitario || 0,
          } as ResourceSnapshot,
          rendimiento: s.cantidad || 0,
          factorAjuste: 1,
          subtotal: s.costoUnitario || 0,
        })),
      ];

      const nuevoApuDB: Omit<
        APU,
        "organizationId" | "creadoEn" | "actualizadoEn"
      > = {
        id: apuCore.id,
        codigo: apuCore.codigo || `APU-${Date.now().toString().slice(-4)}`,
        version: 1,
        estado: "VIGENTE",
        descripcion: apuCore.descripcion || "Nuevo APU",
        unidad: apuCore.unidad,
        rendimientoDiario: rendimientoDiario,
        leyesSocialesPct: leyesSociales,
        detalles: detallesDB,
        recursosIds: [
          ...apuCore.materiales.map((m) => m.id),
          ...apuCore.manoObra.map((m) => m.id),
          ...apuCore.herramientas.map((h) => h.id),
          ...(apuCore.subcontratos || []).map((s) => s.id),
        ],
        costoDirecto: apuCore.precioUnitario || 0,
      };

      const res = await createApuAction(nuevoApuDB);
      if (!res.success) throw new Error(res.error);

      toast.success("APU Guardado Exitosamente");
      onSave(nuevoApuDB as unknown as APU, apuCore.precioUnitario || 0);
    } catch (error) {
      toast.error(mensajeErrorUsuario(error, "Error al guardar"));
    } finally {
      setSaving(false);
    }
  };

  const formatMoney = (amount: number) => formatCLPCanonical(amount);

  return (
    <B2BModal
      abierto={true}
      onCerrar={() => {
        if (!saving) onClose();
      }}
      titulo="Constructor de Partida"
      descripcion="Análisis de Precio Unitario Directo"
      icono={Calculator}
      tamano="xl"
      cerrarAlClicFuera={false}
      pie={
        <>
          <div className="mr-auto flex items-center gap-4 min-w-0">
            <Calculator
              size={24}
              className="shrink-0 text-[var(--text-primary)]"
            />
            <div>
              <p className="text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] font-mono">
                Costo Directo Unitario Neto
              </p>
              <p className="text-titulo font-black font-mono tracking-tighter text-[var(--text-primary)]">
                {formatMoney(apuCore.precioUnitario || 0)}
              </p>
            </div>
          </div>
          <B2BButton
            type="button"
            variant="outline"
            icon={Bot}
            onClick={() => setAuditResult(APUAuditorService.audit(apuCore))}
          >
            Auditar
          </B2BButton>
          <B2BButton
            type="button"
            variant="outline"
            icon={Printer}
            onClick={async () => {
              // Generar PDF usando el core actual y un nombre de proyecto dummy o sacarlo de las props.
              // jsPDF se carga al pulsar, no al abrir el modal.
              const { PDFService } = await import("@/lib/services/pdfService");
              void PDFService.generateApuPDF(apuCore, "PROYECTO EN CURSO");
            }}
          >
            Imprimir APU
          </B2BButton>
          <B2BButton
            type="button"
            variant="primary"
            icon={Save}
            onClick={guardarAPU}
            disabled={!apuCore.descripcion}
            cargando={saving}
          >
            Guardar y agregar APU
          </B2BButton>
        </>
      }
    >
      <div className="mb-6 flex justify-end">
        <B2BButton
          type="button"
          variant="ghost"
          tamano="sm"
          onClick={cargarEjemploMoldaje}
        >
          Cargar Ejemplo (Moldaje PDF)
        </B2BButton>
      </div>

      {/* Audit Panel */}
      {auditResult && (
        <div className="mb-6 max-h-[30dvh] overflow-y-auto bg-[var(--bg-base)] border-2 border-[var(--text-primary)] p-4">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <Bot size={16} className="text-[var(--primary)]" />
            <h3 className="text-caption font-bold uppercase tracking-widest font-mono">
              Auditoría IA (Heurística)
            </h3>
            <span
              className={`ml-auto font-mono text-caption font-black px-2 py-0.5 ${auditResult.score === 100 ? "bg-[var(--status-success)] text-[var(--text-primary)]" : "bg-[var(--status-warning)] text-[var(--text-primary)]"}`}
            >
              SCORE: {auditResult.score}/100
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            {auditResult.warnings.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-caption font-bold uppercase text-[var(--status-error)] flex items-center gap-2">
                  <AlertTriangle size={10} /> Advertencias
                </h4>
                {auditResult.warnings.map((w, i) => (
                  <p
                    key={i}
                    className="text-caption font-mono text-[var(--text-secondary)]"
                  >
                    • {w}
                  </p>
                ))}
              </div>
            )}
            {auditResult.tips.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-caption font-bold uppercase text-[var(--status-info)] flex items-center gap-2">
                  <Lightbulb size={10} /> Recomendaciones
                </h4>
                {auditResult.tips.map((t, i) => (
                  <p
                    key={i}
                    className="text-caption font-mono text-[var(--text-secondary)]"
                  >
                    • {t}
                  </p>
                ))}
              </div>
            )}
            {auditResult.warnings.length === 0 &&
              auditResult.tips.length === 0 && (
                <p className="text-caption font-mono text-[var(--status-success)]">
                  APU estructurado correctamente según parámetros estándar.
                </p>
              )}
          </div>
        </div>
      )}

      {/* Contenido scrolleable */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* COLUMNA IZQUIERDA: CONFIGURACIÓN GENERAL */}
        <div className="min-w-0 lg:col-span-1 space-y-6">
          <div className="border-2 border-[var(--text-primary)] p-6 bg-[var(--bg-surface)] dark:bg-transparent">
            <h2 className="text-caption font-bold font-mono uppercase tracking-widest border-b-2 border-[var(--text-primary)] pb-4 mb-4 flex items-center gap-2">
              <Settings size={14} /> Configuración General
            </h2>
            <div className="space-y-4">
              <div>
                <label htmlFor="nueva-partida-apumodal-nombre-de-la-partida" className="block text-caption font-bold text-[var(--text-muted)] mb-2 uppercase tracking-widest font-mono">
                  Nombre de la Partida
                </label>
                <input id="nueva-partida-apumodal-nombre-de-la-partida"
                  type="text"
                  value={apuCore.descripcion}
                  onChange={(e) =>
                    setApuCore({ ...apuCore, descripcion: e.target.value })
                  }
                  placeholder="Ej: Moldaje de Cimientos"
                  className="w-full bg-transparent border-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none px-4 py-2 text-caption font-bold font-mono text-[var(--text-primary)] uppercase transition-colors"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="nueva-partida-apumodal-unidad" className="block text-caption font-bold text-[var(--text-muted)] mb-2 uppercase tracking-widest font-mono">
                    Unidad
                  </label>
                  <input id="nueva-partida-apumodal-unidad"
                    type="text"
                    value={apuCore.unidad}
                    onChange={(e) =>
                      setApuCore({ ...apuCore, unidad: e.target.value })
                    }
                    className="w-full bg-transparent border-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none px-4 py-2 text-caption font-bold font-mono text-[var(--text-primary)] uppercase text-center transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-caption font-bold text-[var(--text-muted)] mb-2 uppercase tracking-widest font-mono">
                    Rend. Diario
                  </label>
                  <DecimalInput
                    value={rendimientoDiario}
                    onChange={handleRendimientoChange}
                    className="w-full bg-transparent border-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none px-4 py-2 text-caption font-bold font-mono text-[var(--text-primary)] uppercase text-center transition-colors"
                  />
                </div>
              </div>

              <div className="@container pt-2">
                <CalculadoraLeyesSociales
                  value={leyesSociales}
                  onChange={setLeyesSociales}
                />
              </div>
            </div>
          </div>

          <div className="border-2 border-[var(--text-primary)] p-6 bg-[var(--bg-surface)] dark:bg-transparent">
            <h2 className="text-caption font-bold font-mono uppercase tracking-widest border-b-2 border-[var(--text-primary)] pb-4 mb-4 flex items-center gap-2">
              <Database size={14} /> Catálogo Insumos
            </h2>
            <div className="max-h-[250px] overflow-y-auto pr-2 space-y-2">
              {recursosDisponibles.map((r) => (
                <button
                  key={r.id}
                  onClick={() => agregarRecurso(r.id)}
                  className="w-full text-left p-4 border-2 border-[var(--border-subtle)] hover:border-[var(--text-primary)] transition-colors group flex justify-between items-center gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-caption font-bold text-[var(--text-primary)] uppercase font-mono line-clamp-1">
                      {r.descripcion}
                    </p>
                    <div className="flex flex-wrap gap-x-2 text-caption font-bold text-[var(--text-muted)] mt-2 uppercase font-mono tracking-widest">
                      <span>{r.categoria.substring(0, 3)}</span> •{" "}
                      <span>
                        {formatMoney(r.precioBase)}/{r.unidad}
                      </span>
                    </div>
                  </div>
                  <Plus
                    size={14}
                    className="shrink-0 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* COLUMNA DERECHA: ENSAMBLAJE DEL APU */}
        <div className="min-w-0 lg:col-span-2 space-y-6">
          {/* MATERIALES */}
          <div className="border-2 border-[var(--text-primary)] bg-[var(--bg-surface)] dark:bg-transparent">
            <div className="px-4 py-4 bg-[var(--bg-base)] border-b-2 border-[var(--text-primary)] flex flex-wrap justify-between items-center gap-2">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 min-w-0">
                <h2 className="text-caption font-bold uppercase tracking-widest text-[var(--text-primary)] font-mono">
                  1. Materiales
                </h2>
                <B2BButton
                  type="button"
                  variant="primary"
                  tamano="sm"
                  icon={Plus}
                  onClick={agregarMaterialManual}
                >
                  Manual
                </B2BButton>
              </div>
              <span className="text-caption font-black font-mono tracking-widest text-[var(--primary)] tabular-nums whitespace-nowrap">
                {formatMoney(apuCore.costoMateriales || 0)}
              </span>
            </div>
            {apuCore.materiales.length === 0 ? (
              <div className="p-6 text-center text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] font-mono">
                Selecciona un material del catálogo
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left font-mono">
                  <thead className="text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] border-b-2 border-[var(--border-subtle)]">
                    <tr>
                      <th className="px-4 py-4">Insumo</th>
                      <th className="px-4 py-4 text-center">Unidad</th>
                      <th className="px-4 py-4 text-center">C. Neto</th>
                      <th className="px-4 py-4 text-center">Pérdida %</th>
                      <th className="px-4 py-4 text-right">P. Unit.</th>
                      <th className="px-4 py-4 text-right">Total</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y-2 divide-[var(--border-subtle)]">
                    {apuCore.materiales.map((m, idx) => (
                      <tr key={idx} className="text-caption font-bold">
                        <td className="px-4 py-4">
                          <input
                            type="text"
                            value={m.descripcion}
                            onChange={(e) =>
                              actualizarMaterial(
                                idx,
                                "descripcion",
                                e.target.value,
                              )
                            }
                            className="w-full bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none uppercase"
                          />
                        </td>
                        <td className="px-4 py-4">
                          <input
                            type="text"
                            value={m.unidad || ""}
                            onChange={(e) =>
                              actualizarMaterial(idx, "unidad", e.target.value)
                            }
                            className="w-12 mx-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-center uppercase"
                          />
                        </td>
                        <td className="px-4 py-4">
                          <DecimalInput
                            value={m.consumo}
                            onChange={(v) =>
                              actualizarMaterial(idx, "consumo", v)
                            }
                            className="w-16 mx-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-center"
                          />
                        </td>
                        <td className="px-4 py-4">
                          <DecimalInput
                            value={m.mermaPct || 0}
                            onChange={(v) =>
                              actualizarMaterial(idx, "mermaPct", v)
                            }
                            className="w-16 mx-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-center"
                          />
                        </td>
                        <td className="px-4 py-4 text-right">
                          <DecimalInput
                            value={m.precioComercial}
                            onChange={(v) =>
                              actualizarMaterial(idx, "precioComercial", v)
                            }
                            className="w-20 ml-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-right"
                          />
                        </td>
                        <td className="px-4 py-4 text-right text-[var(--primary)] whitespace-nowrap tabular-nums">
                          {formatMoney(m.costoUnitario || 0)}
                        </td>
                        <td className="px-4 py-4 text-center">
                          <button
                            onClick={() => eliminarMaterial(idx)}
                            className="inline-flex h-9 w-9 items-center justify-center text-[var(--text-muted)] hover:text-[var(--status-error)]"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* MAQUINARIAS Y EQUIPOS */}
          <div className="border-2 border-[var(--text-primary)] bg-[var(--bg-surface)] dark:bg-transparent">
            <div className="px-4 py-4 bg-[var(--bg-base)] border-b-2 border-[var(--text-primary)] flex flex-wrap justify-between items-center gap-2">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 min-w-0">
                <h2 className="text-caption font-bold uppercase tracking-widest text-[var(--text-primary)] font-mono">
                  2. Maquinarias y Equipos
                </h2>
                <B2BButton
                  type="button"
                  variant="primary"
                  tamano="sm"
                  icon={Plus}
                  onClick={agregarHerramientaManual}
                >
                  Manual
                </B2BButton>
              </div>
              <span className="text-caption font-black font-mono tracking-widest text-[var(--primary)] tabular-nums whitespace-nowrap">
                {formatMoney(apuCore.costoHerramientas || 0)}
              </span>
            </div>
            {apuCore.herramientas.length === 0 ? (
              <div className="p-6 text-center text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] font-mono">
                No hay equipos asignados
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left font-mono">
                  <thead className="text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] border-b-2 border-[var(--border-subtle)]">
                    <tr>
                      <th className="px-4 py-4">Equipo</th>
                      <th className="px-4 py-4 text-center">Unidad</th>
                      <th className="px-4 py-4 text-center">F. Desgaste</th>
                      <th className="px-4 py-4 text-right">P. Unit.</th>
                      <th className="px-4 py-4 text-right">Total</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y-2 divide-[var(--border-subtle)]">
                    {apuCore.herramientas.map((h, idx) => (
                      <tr key={idx} className="text-caption font-bold">
                        <td className="px-4 py-4">
                          <input
                            type="text"
                            value={h.descripcion}
                            onChange={(e) =>
                              actualizarHerramienta(
                                idx,
                                "descripcion",
                                e.target.value,
                              )
                            }
                            className="w-full bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none uppercase"
                          />
                        </td>
                        <td className="px-4 py-4">
                          <input
                            type="text"
                            value={h.unidad || ""}
                            onChange={(e) =>
                              actualizarHerramienta(
                                idx,
                                "unidad",
                                e.target.value,
                              )
                            }
                            className="w-12 mx-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-center uppercase"
                            placeholder="%"
                          />
                        </td>
                        <td className="px-4 py-4">
                          <DecimalInput
                            value={h.factorDesgaste}
                            onChange={(v) =>
                              actualizarHerramienta(idx, "factorDesgaste", v)
                            }
                            className="w-16 mx-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-center"
                          />
                        </td>
                        <td className="px-4 py-4 text-right">
                          <DecimalInput
                            value={h.precioHerramienta}
                            onChange={(v) =>
                              actualizarHerramienta(idx, "precioHerramienta", v)
                            }
                            className="w-20 ml-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-right"
                          />
                        </td>
                        <td className="px-4 py-4 text-right text-[var(--primary)] whitespace-nowrap tabular-nums">
                          {formatMoney(h.costoUnitario || 0)}
                        </td>
                        <td className="px-4 py-4 text-center">
                          <button
                            onClick={() => eliminarHerramienta(idx)}
                            className="inline-flex h-9 w-9 items-center justify-center text-[var(--text-muted)] hover:text-[var(--status-error)]"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* MANO DE OBRA */}
          <div className="border-2 border-[var(--text-primary)] bg-[var(--bg-surface)] dark:bg-transparent">
            <div className="px-4 py-4 bg-[var(--bg-base)] border-b-2 border-[var(--text-primary)] flex flex-wrap justify-between items-center gap-2">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 min-w-0">
                <h2 className="text-caption font-bold uppercase tracking-widest text-[var(--text-primary)] font-mono">
                  3. Mano de Obra (+{Math.round(leyesSociales * 100)}% LS)
                </h2>
                <B2BButton
                  type="button"
                  variant="primary"
                  tamano="sm"
                  icon={Plus}
                  onClick={agregarManoObraManual}
                >
                  Manual
                </B2BButton>
              </div>
              <span className="text-caption font-black font-mono tracking-widest text-[var(--primary)] tabular-nums whitespace-nowrap">
                {formatMoney(apuCore.costoManoObra || 0)}
              </span>
            </div>
            {apuCore.manoObra.length === 0 ? (
              <div className="p-6 text-center text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] font-mono">
                Selecciona mano de obra del catálogo
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left font-mono">
                  <thead className="text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] border-b-2 border-[var(--border-subtle)]">
                    <tr>
                      <th className="px-4 py-4">Cargo</th>
                      <th className="px-4 py-4 text-center">Unidad</th>
                      <th className="px-4 py-4 text-center">Rend. HD</th>
                      <th className="px-4 py-4 text-right">Día Bruto</th>
                      <th className="px-4 py-4 text-right">Total (+LS)</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y-2 divide-[var(--border-subtle)]">
                    {apuCore.manoObra.map((mo, idx) => (
                      <tr key={idx} className="text-caption font-bold">
                        <td className="px-4 py-4">
                          <input
                            type="text"
                            value={mo.cargo}
                            onChange={(e) =>
                              actualizarManoObra(idx, "cargo", e.target.value)
                            }
                            className="w-full bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none uppercase"
                          />
                        </td>
                        <td className="px-4 py-4">
                          <input
                            type="text"
                            value={mo.unidad || ""}
                            onChange={(e) =>
                              actualizarManoObra(idx, "unidad", e.target.value)
                            }
                            className="w-12 mx-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-center uppercase"
                            placeholder="HD"
                          />
                        </td>
                        <td className="px-4 py-4">
                          <DecimalInput
                            value={mo.rendimientoHD || 0}
                            onChange={(v) =>
                              actualizarManoObra(idx, "rendimientoHD", v)
                            }
                            className="w-20 mx-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-center"
                          />
                        </td>
                        <td className="px-4 py-4 text-right">
                          <DecimalInput
                            value={mo.sueldoDiarioCLP || 0}
                            onChange={(v) =>
                              actualizarManoObra(idx, "sueldoDiarioCLP", v)
                            }
                            className="w-24 ml-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-right"
                          />
                        </td>
                        <td className="px-4 py-4 text-right text-[var(--primary)] whitespace-nowrap tabular-nums">
                          {formatMoney(mo.costoUnitario || 0)}
                        </td>
                        <td className="px-4 py-4 text-center">
                          <button
                            onClick={() => eliminarManoObra(idx)}
                            className="inline-flex h-9 w-9 items-center justify-center text-[var(--text-muted)] hover:text-[var(--status-error)]"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* SUB-CONTRATOS */}
          <div className="border-2 border-[var(--text-primary)] bg-[var(--bg-surface)] dark:bg-transparent">
            <div className="px-4 py-4 bg-[var(--bg-base)] border-b-2 border-[var(--text-primary)] flex flex-wrap justify-between items-center gap-2">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 min-w-0">
                <h2 className="text-caption font-bold uppercase tracking-widest text-[var(--text-primary)] font-mono">
                  4. Sub-Contratos
                </h2>
                <B2BButton
                  type="button"
                  variant="primary"
                  tamano="sm"
                  icon={Plus}
                  onClick={agregarSubcontratoManual}
                >
                  Manual
                </B2BButton>
              </div>
              <span className="text-caption font-black font-mono tracking-widest text-[var(--primary)] tabular-nums whitespace-nowrap">
                {formatMoney(apuCore.costoSubcontratos || 0)}
              </span>
            </div>
            {!apuCore.subcontratos || apuCore.subcontratos.length === 0 ? (
              <div className="p-6 text-center text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] font-mono">
                No hay subcontratos asignados
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left font-mono">
                  <thead className="text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] border-b-2 border-[var(--border-subtle)]">
                    <tr>
                      <th className="px-4 py-4">Descripción</th>
                      <th className="px-4 py-4 text-center">Unidad</th>
                      <th className="px-4 py-4 text-center">Rendimiento</th>
                      <th className="px-4 py-4 text-right">P. Unit.</th>
                      <th className="px-4 py-4 text-right">Total</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y-2 divide-[var(--border-subtle)]">
                    {apuCore.subcontratos.map((s, idx) => (
                      <tr key={idx} className="text-caption font-bold">
                        <td className="px-4 py-4">
                          <input
                            type="text"
                            value={s.descripcion}
                            onChange={(e) =>
                              actualizarSubcontrato(
                                idx,
                                "descripcion",
                                e.target.value,
                              )
                            }
                            className="w-full bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none uppercase"
                          />
                        </td>
                        <td className="px-4 py-4">
                          <input
                            type="text"
                            value={s.unidad || ""}
                            onChange={(e) =>
                              actualizarSubcontrato(
                                idx,
                                "unidad",
                                e.target.value,
                              )
                            }
                            className="w-12 mx-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-center uppercase"
                          />
                        </td>
                        <td className="px-4 py-4">
                          <DecimalInput
                            value={s.cantidad}
                            onChange={(v) =>
                              actualizarSubcontrato(idx, "cantidad", v)
                            }
                            className="w-16 mx-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-center"
                          />
                        </td>
                        <td className="px-4 py-4 text-right">
                          <DecimalInput
                            value={s.precioUnitario}
                            onChange={(v) =>
                              actualizarSubcontrato(idx, "precioUnitario", v)
                            }
                            className="w-20 ml-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-right"
                          />
                        </td>
                        <td className="px-4 py-4 text-right text-[var(--primary)] whitespace-nowrap tabular-nums">
                          {formatMoney(s.costoUnitario || 0)}
                        </td>
                        <td className="px-4 py-4 text-center">
                          <button
                            onClick={() => eliminarSubcontrato(idx)}
                            className="inline-flex h-9 w-9 items-center justify-center text-[var(--text-muted)] hover:text-[var(--status-error)]"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </B2BModal>
  );
}
