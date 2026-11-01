"use client";

import { useMemo, useState } from "react";
import { BookOpen, ExternalLink, ShieldCheck, Filter } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import {
  B2BBadge,
  B2BButton,
  B2BPanel,
  B2BKpi,
  B2BSelect,
} from "@/components/b2b";
import {
  REGISTRO_NORMAS_VIGENTES,
  verificarRegistro,
  type EspecialidadNorma,
  type EstadoNormaLegal,
  type NormaLegal,
} from "@/lib/normativa/registroVigencias";

const TONO_ESTADO: Record<EstadoNormaLegal, "ok" | "alerta" | "neutro"> = {
  vigente: "ok",
  por_entrar_en_vigencia: "alerta",
  verificar: "neutro",
  derogada: "alerta",
};

const ETIQUETA_ESTADO: Record<EstadoNormaLegal, string> = {
  vigente: "Vigente",
  por_entrar_en_vigencia: "Por entrar en vigencia",
  verificar: "Por verificar",
  derogada: "Derogada",
};

const ETIQUETA_ESPECIALIDAD: Record<EspecialidadNorma, string> = {
  electrica: "Eléctrica",
  rrhh: "Laboral / RRHH",
  sanitaria: "Sanitaria",
  gas: "Gas",
  termica: "Térmica / Clima",
  general: "General / Datos",
};

export default function NormativaVigenciasPage() {
  const [filtroEstado, setFiltroEstado] = useState<string>("todos");
  const [filtroEspecialidad, setFiltroEspecialidad] = useState<string>("todas");

  const reporte = useMemo(() => verificarRegistro("2026-11-01"), []);

  const normasFiltradas = useMemo(() => {
    return REGISTRO_NORMAS_VIGENTES.filter((norma) => {
      const pasaEstado =
        filtroEstado === "todos" ? true : norma.estado === filtroEstado;
      const pasaEsp =
        filtroEspecialidad === "todas"
          ? true
          : norma.especialidad === filtroEspecialidad;
      return pasaEstado && pasaEsp;
    });
  }, [filtroEstado, filtroEspecialidad]);

  return (
    <main className="mx-auto w-full max-w-7xl p-4 @md:p-6 space-y-6">
      <EncabezadoPagina
        icono={ShieldCheck}
        seccion="Configuración / Sistema"
        titulo="Normativa y vigencias"
        descripcion="Trazabilidad y respaldo oficial de leyes, decretos, pliegos RIC y normas técnicas citadas en ObraPro Chile. Auditoría legal de referencia al 01-11-2026."
      />

      {/* Tarjetas KPI de Estado */}
      <div className="grid grid-cols-2 gap-4 @lg:grid-cols-4">
        <B2BKpi
          etiqueta="Normas registradas"
          valor={reporte.resumen.total.toString()}
          nota="Leyes, decretos y pliegos"
        />
        <B2BKpi
          etiqueta="Vigentes al día"
          valor={reporte.resumen.vigentes.toString()}
          nota="Contrastadas formalmente"
        />
        <B2BKpi
          etiqueta="Por entrar en vigencia"
          valor={reporte.resumen.porEntrar.toString()}
          nota="Ley 21.719 (30 días restantes)"
          alerta
        />
        <B2BKpi
          etiqueta="Por verificar"
          valor={reporte.resumen.verificar.toString()}
          nota="Pendiente cotejo BCN"
        />
      </div>

      {/* Filtros */}
      <B2BPanel relleno="compacto" className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
            <Filter className="h-4 w-4" />
            <span>Filtros:</span>
          </div>

          <div className="w-44">
            <B2BSelect
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              aria-label="Filtrar por estado"
            >
              <option value="todos">Todos los estados</option>
              <option value="vigente">Vigente</option>
              <option value="por_entrar_en_vigencia">Por entrar en vigencia</option>
              <option value="verificar">Por verificar</option>
            </B2BSelect>
          </div>

          <div className="w-48">
            <B2BSelect
              value={filtroEspecialidad}
              onChange={(e) => setFiltroEspecialidad(e.target.value)}
              aria-label="Filtrar por especialidad"
            >
              <option value="todas">Todas las especialidades</option>
              <option value="electrica">Eléctrica</option>
              <option value="rrhh">Laboral / RRHH</option>
              <option value="sanitaria">Sanitaria</option>
              <option value="gas">Gas</option>
              <option value="termica">Térmica / Clima</option>
              <option value="general">General / Datos</option>
            </B2BSelect>
          </div>
        </div>

        <p className="font-mono text-xs text-[var(--text-muted)]">
          Mostrando {normasFiltradas.length} de {REGISTRO_NORMAS_VIGENTES.length} normas
        </p>
      </B2BPanel>

      {/* Tabla de Normas */}
      <B2BPanel relleno="normal" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-xs">
            <caption className="sr-only">
              Registro oficial de vigencias y normas legales
            </caption>
            <thead>
              <tr className="border-b border-[var(--border-default)] font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <th scope="col" className="py-2.5 pr-4 font-semibold">
                  Norma / Número
                </th>
                <th scope="col" className="py-2.5 px-3 font-semibold">
                  Denominación y emisor
                </th>
                <th scope="col" className="py-2.5 px-3 font-semibold">
                  Especialidad
                </th>
                <th scope="col" className="py-2.5 px-3 font-semibold">
                  Vigencia
                </th>
                <th scope="col" className="py-2.5 px-3 font-semibold">
                  Estado
                </th>
                <th scope="col" className="py-2.5 pl-3 font-semibold text-right">
                  Fuente oficial
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
              {normasFiltradas.map((norma) => (
                <tr
                  key={norma.id}
                  className="transition-colors hover:bg-[var(--bg-elevated)]/60"
                >
                  <td className="py-3 pr-4 font-mono font-bold text-[var(--text-primary)]">
                    <span>{norma.numeroAnio}</span>
                    <span className="block text-[10px] font-normal uppercase text-[var(--text-muted)]">
                      {norma.tipo.replace("_", " ")}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <p className="font-medium text-[var(--text-primary)]">
                      {norma.denominacionOficial}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Emisor: {norma.organismoEmisor}
                    </p>
                    {norma.articulosCitados.length > 0 && (
                      <div className="mt-1.5 space-y-0.5">
                        {norma.articulosCitados.map((art, idx) => (
                          <p key={idx} className="text-[10px] text-[var(--text-secondary)]">
                            <strong className="text-[var(--text-primary)]">{art.articulo}:</strong> {art.uso}
                          </p>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    <span className="inline-block border border-[var(--border-default)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                      {ETIQUETA_ESPECIALIDAD[norma.especialidad]}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px]">
                    <span className="block text-[var(--text-primary)]">{norma.fechaVigencia}</span>
                    <span className="text-[10px] text-[var(--text-muted)]">
                      Verif: {norma.ultimaVerificacion}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <B2BBadge tono={TONO_ESTADO[norma.estado]}>
                      {ETIQUETA_ESTADO[norma.estado]}
                    </B2BBadge>
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <a
                      href={norma.urlFuenteOficial}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[var(--primary)] hover:underline"
                    >
                      <span>Ver fuente</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </B2BPanel>
    </main>
  );
}

