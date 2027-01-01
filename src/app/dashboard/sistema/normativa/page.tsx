"use client";

import { useMemo, useState } from "react";
import { ExternalLink, ShieldCheck, Filter } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import {
  B2BBadge,
  B2BPanel,
  B2BKpi,
  B2BSelect,
} from "@/components/b2b";
import {
  REGISTRO_NORMAS_VIGENTES,
  verificarRegistro,
  type EspecialidadNorma,
  type EstadoNormaLegal,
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

  const reporte = useMemo(() => verificarRegistro(), []);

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
        descripcion="Trazabilidad y respaldo oficial de leyes, decretos, pliegos RIC y normas técnicas citadas en ObraPro Chile. Auditoría legal de referencia al día."
      />

      {/* Tarjetas KPI de Estado */}
      <div className="grid grid-cols-2 gap-4 @lg:grid-cols-5">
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
          nota="Vigencia futura"
          alerta={reporte.resumen.porEntrar > 0}
        />
        <B2BKpi
          etiqueta="Desactualizadas"
          valor={reporte.resumen.desactualizadas.toString()}
          nota="Verificación >90 días"
          alerta={reporte.resumen.desactualizadas > 0}
        />
        <B2BKpi
          etiqueta="Por verificar"
          valor={reporte.resumen.verificar.toString()}
          nota="Pendiente cotejo BCN"
        />
      </div>

      {/* Normas por entrar en vigencia */}
      {reporte.porEntrarEnVigencia.length > 0 && (
        <B2BPanel relleno="normal" className="border-l-4 border-l-[var(--status-warning)] space-y-4">
          <h2 className="font-mono text-caption font-bold uppercase tracking-wider text-[var(--text-primary)]">
            Por entrar en vigencia
          </h2>
          <div className="space-y-2">
            {reporte.porEntrarEnVigencia.map((norma) => (
              <div
                key={norma.id}
                className="flex flex-col @sm:flex-row @sm:items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2 last:border-b-0 last:pb-0"
              >
                <div>
                  <span className="font-mono font-bold text-caption text-[var(--text-primary)] mr-2">
                    {norma.numeroAnio}
                  </span>
                  <span className="text-caption text-[var(--text-secondary)]">
                    {norma.denominacionOficial}
                  </span>
                </div>
                <div className="font-mono text-caption text-[var(--text-secondary)] whitespace-nowrap">
                  Rige: {norma.fechaVigencia} ({norma.diasRestantes} días restantes)
                </div>
              </div>
            ))}
          </div>
        </B2BPanel>
      )}

      {/* Normas con cambio próximo programado */}
      {reporte.conCambioProximo.length > 0 && (
        <B2BPanel relleno="normal" className="border-l-4 border-l-[var(--primary)] space-y-4">
          <h2 className="font-mono text-caption font-bold uppercase tracking-wider text-[var(--text-primary)]">
            Próximo cambio programado (&le; 30 días)
          </h2>
          <div className="space-y-2">
            {reporte.conCambioProximo.map((norma) => (
              <div
                key={norma.id}
                className="flex flex-col @sm:flex-row @sm:items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2 last:border-b-0 last:pb-0"
              >
                <div>
                  <span className="font-mono font-bold text-caption text-[var(--text-primary)] mr-2">
                    {norma.numeroAnio}
                  </span>
                  <span className="text-caption text-[var(--text-secondary)]">
                    {norma.proximoCambio?.descripcion}
                  </span>
                </div>
                <div className="font-mono text-caption text-[var(--primary)] whitespace-nowrap">
                  Fecha: {norma.proximoCambio?.fecha} ({norma.diasRestantes} días)
                </div>
              </div>
            ))}
          </div>
        </B2BPanel>
      )}

      {/* Filtros */}
      <B2BPanel relleno="compacto" className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 text-caption font-semibold text-[var(--text-secondary)]">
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
              <option value="derogada">Derogada</option>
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

        <p className="font-mono text-caption text-[var(--text-muted)]">
          Mostrando {normasFiltradas.length} de {REGISTRO_NORMAS_VIGENTES.length} normas
        </p>
      </B2BPanel>

      {/* Tabla de Normas */}
      <B2BPanel relleno="normal" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-caption">
            <caption className="sr-only">
              Registro oficial de vigencias y normas legales
            </caption>
            <thead>
              <tr className="border-b border-[var(--border-default)] font-mono text-caption uppercase tracking-wider text-[var(--text-muted)]">
                <th scope="col" className="py-2 pr-4 font-semibold">
                  Norma / Número
                </th>
                <th scope="col" className="py-2 px-4 font-semibold">
                  Denominación y emisor
                </th>
                <th scope="col" className="py-2 px-4 font-semibold">
                  Especialidad
                </th>
                <th scope="col" className="py-2 px-4 font-semibold">
                  Vigencia
                </th>
                <th scope="col" className="py-2 px-4 font-semibold">
                  Estado
                </th>
                <th scope="col" className="py-2 pl-3 font-semibold text-right">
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
                  <td className="py-4 pr-4 font-mono font-bold text-[var(--text-primary)]">
                    <span>{norma.numeroAnio}</span>
                    <span className="block text-caption font-normal uppercase text-[var(--text-muted)]">
                      {norma.tipo.replace("_", " ")}
                    </span>
                  </td>
                  <td className="py-4 px-4">
                    <p className="font-medium text-[var(--text-primary)]">
                      {norma.denominacionOficial}
                    </p>
                    <p className="text-caption text-[var(--text-muted)]">
                      Emisor: {norma.organismoEmisor}
                    </p>
                    {norma.articulosCitados.length > 0 && (
                      <div className="mt-2 space-y-2">
                        {norma.articulosCitados.map((art, idx) => (
                          <p key={idx} className="text-caption text-[var(--text-secondary)]">
                            <strong className="text-[var(--text-primary)]">{art.articulo}:</strong> {art.uso}
                          </p>
                        ))}
                      </div>
                    )}
                    {norma.proximoCambio && (
                      <div className="mt-2 border-t border-[var(--border-subtle)] pt-1 text-caption text-[var(--primary)] font-mono">
                        <strong>Próximo cambio ({norma.proximoCambio.fecha}):</strong>{" "}
                        {norma.proximoCambio.descripcion}
                      </div>
                    )}
                  </td>
                  <td className="py-4 px-4">
                    <span className="inline-block border border-[var(--border-default)] px-2 py-0.5 font-mono text-caption text-[var(--text-secondary)]">
                      {ETIQUETA_ESPECIALIDAD[norma.especialidad]}
                    </span>
                  </td>
                  <td className="py-4 px-4 font-mono text-caption">
                    <span className="block text-[var(--text-primary)]">{norma.fechaVigencia}</span>
                    <span className="text-caption text-[var(--text-muted)]">
                      Verif: {norma.ultimaVerificacion}
                    </span>
                  </td>
                  <td className="py-4 px-4">
                    <B2BBadge tono={TONO_ESTADO[norma.estado]}>
                      {ETIQUETA_ESTADO[norma.estado]}
                    </B2BBadge>
                  </td>
                  <td className="py-4 pl-3 text-right">
                    <a
                      href={norma.urlFuenteOficial}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-6 items-center gap-2 font-mono text-caption font-semibold text-[var(--primary)] hover:underline"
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

