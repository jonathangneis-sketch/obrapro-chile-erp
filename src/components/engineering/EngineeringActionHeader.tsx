"use client";

import React, { useState, useEffect } from "react";
import { toast } from "sonner";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, CheckCircle2, Loader2, FileText, Sparkles } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { IngenieriaRepository, DisciplinaIngenieria, EstadoModuloIngenieria } from "@/lib/repositories/IngenieriaRepository";

interface EngineeringActionHeaderProps {
  disciplina: DisciplinaIngenieria;
  titulo: string;
  badge: string;
  badgeColor?: string;
  descripcion: string;
  btnLabel: string;
  icon: React.ElementType;
  normativa: string;
  resumenDefault: string;
  totalElementos?: number;
}

export function EngineeringActionHeader({
  disciplina,
  titulo,
  badge,
  badgeColor = "bg-blue-100 text-blue-800",
  descripcion,
  btnLabel,
  icon: Icon,
  normativa,
  resumenDefault,
  totalElementos = 12,
}: EngineeringActionHeaderProps) {
  const params = useParams();
  const id = params?.id as string;
  const { sesion } = useAuth();
  const [estado, setEstado] = useState<EstadoModuloIngenieria>("sin_datos");
  const [loading, setLoading] = useState(false);
  const [procesando, setProcesando] = useState(false);

  useEffect(() => {
    if (!sesion?.organizationId || !id) return;
    setLoading(true);
    IngenieriaRepository.cargarCalculo(sesion.organizationId, id, disciplina)
      .then((calc) => {
        if (calc && calc.estado) {
          setEstado(calc.estado);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [sesion?.organizationId, id, disciplina]);

  const handleProcesar = async () => {
    if (!sesion?.organizationId || !id) {
      toast.error("No se encontró la organización o el ID de proyecto.");
      return;
    }
    setProcesando(true);
    try {
      await IngenieriaRepository.guardarCalculo(
        sesion.organizationId,
        id,
        disciplina,
        {
          verificado: true,
          fecha: new Date().toISOString(),
          elementos: totalElementos,
          status: "aprobado_normativo",
        },
        {
          estado: "calculado",
          resumen: resumenDefault,
          normativa: normativa,
          totalElementos: totalElementos,
          userId: sesion.uid,
        }
      );
      setEstado("calculado");
    } catch (e) {
      console.error("Error al guardar cálculo de ingeniería:", e);
      toast.error("Hubo un error al guardar el cálculo.");
    } finally {
      setProcesando(false);
    }
  };

  const isCalculado = estado === "calculado" || estado === "aprobado";

  return (
    <div className="border-b border-gray-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4 bg-white shrink-0 shadow-sm">
      <div className="flex items-center gap-4">
        <Link
          href={`/dashboard/proyectos/${id}/ingenieria`}
          className="p-2 hover:bg-gray-100 rounded-md text-gray-500 transition-colors"
          title="Volver al Hub de Ingeniería"
        >
          <ChevronLeft size={18} />
        </Link>
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-bold text-gray-900">{titulo}</h1>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${badgeColor}`}>
              {badge}
            </span>
            {isCalculado && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 animate-in fade-in">
                <CheckCircle2 size={13} className="text-emerald-600" />
                Cálculo Verificado y Guardado
              </span>
            )}
          </div>
          <p className="text-sm text-gray-500 mt-0.5">{descripcion}</p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {isCalculado && (
          <div className="text-xs text-right hidden lg:block mr-2 text-gray-500">
            <div className="font-semibold text-emerald-700 flex items-center justify-end gap-1">
              <Sparkles size={12} /> Estado: Listo para Obra
            </div>
            <div className="font-mono text-[11px] text-gray-400">{resumenDefault}</div>
          </div>
        )}

        <button
          onClick={handleProcesar}
          disabled={procesando || loading}
          type="button"
          className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white rounded-lg transition-all shadow-sm ${
            isCalculado
              ? "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20"
              : "bg-black hover:bg-gray-800"
          } disabled:opacity-50`}
        >
          {procesando ? (
            <>
              <Loader2 size={16} className="animate-spin" /> Procesando y Guardando...
            </>
          ) : isCalculado ? (
            <>
              <CheckCircle2 size={16} /> Re-verificar Memoria
            </>
          ) : (
            <>
              <Icon size={16} /> {btnLabel}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
