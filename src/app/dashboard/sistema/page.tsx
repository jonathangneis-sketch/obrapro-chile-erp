"use client";

import {
  Blocks,
  CalendarDays,
  CircleDollarSign,
  FileText,
  Fingerprint,
  Ruler,
  Tags,
} from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import {
  B2BBadge,
  B2BButton,
  B2BInput,
  B2BKpi,
  B2BPanel,
  B2BField,
  B2BEmptyState,
  B2BLoadingState,
  B2BErrorState,
  B2BDetail,
} from "@/components/b2b";
import { formatCLP, formatFechaCL, formatRUT } from "@/lib/formato";
import { useAuth } from "@/contexts/AuthContext";

const TOKENS = [
  ["Fondo base", "--bg-base"],
  ["Superficie", "--bg-surface"],
  ["Texto principal", "--text-primary"],
  ["Borde", "--border-default"],
  ["Acento", "--primary"],
  ["Éxito", "--status-success"],
  ["Advertencia", "--status-warning"],
  ["Error", "--status-error"],
] as const;

export default function SistemaDisenoPage() {
  const { sesion, loading } = useAuth();
  const esAdministrador =
    sesion?.rolAplicacion === "SUPER_ADMIN" ||
    sesion?.rolAplicacion === "ADMIN";

  if (process.env.NODE_ENV !== "development" && !esAdministrador) {
    if (loading) return null;
    return (
      <main className="mx-auto w-full max-w-3xl p-6 text-[var(--text-primary)]">
        <h1 className="text-titulo font-semibold">Catálogo restringido</h1>
        <p className="mt-2 text-cuerpo text-[var(--text-secondary)]">
          Esta página está disponible solo para administradores.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-7xl p-4 @md:p-6">
      <EncabezadoPagina
        icono={Blocks}
        seccion="Administración del producto"
        titulo="Sistema de diseño"
        descripcion="Catálogo interno de componentes, tokens y formatos canónicos. Los valores de muestra indican ausencia de datos reales."
      />

      <section aria-labelledby="componentes-canonicos" className="space-y-4">
        <h2
          id="componentes-canonicos"
          className="font-mono text-cuerpo font-bold uppercase tracking-widest text-[var(--text-primary)]"
        >
          Componentes canónicos
        </h2>
        <div className="grid gap-4 @lg:grid-cols-2 @2xl:grid-cols-3">
          <B2BPanel relleno="normal" className="space-y-4">
            <div className="flex items-center gap-2 text-cuerpo font-semibold text-[var(--text-primary)]">
              <Blocks size={16} /> Encabezado de página
            </div>
            <div className="border-b border-[var(--border-default)] pb-4">
              <p className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-secondary)]">
                Obra / Ejecución
              </p>
              <p className="mt-2 text-titulo font-bold text-[var(--text-primary)]">
                Título de sección
              </p>
              <p className="mt-2 text-cuerpo text-[var(--text-secondary)]">
                Descripción breve y verificable.
              </p>
            </div>
            <code className="block break-all text-caption text-[var(--text-muted)]">
              EncabezadoPagina
            </code>
          </B2BPanel>

          <B2BPanel relleno="normal" className="space-y-4">
            <div className="flex items-center gap-2 text-cuerpo font-semibold text-[var(--text-primary)]">
              <Blocks size={16} /> Panel y acción
            </div>
            <div className="flex flex-wrap gap-2">
              <B2BButton type="button" disabled>
                Acción principal
              </B2BButton>
              <B2BButton type="button" variant="outline" disabled>
                Acción secundaria
              </B2BButton>
            </div>
            <code className="block break-all text-caption text-[var(--text-muted)]">
              B2BPanel · B2BButton
            </code>
          </B2BPanel>

          <B2BPanel relleno="normal" className="space-y-4">
            <div className="flex items-center gap-2 text-cuerpo font-semibold text-[var(--text-primary)]">
              <Tags size={16} /> Estado
            </div>
            <div className="flex flex-wrap gap-2">
              <B2BBadge tono="neutro">Sin registro</B2BBadge>
              <B2BBadge tono="alerta">Requiere revisión</B2BBadge>
              <B2BBadge tono="ok">Verificado</B2BBadge>
            </div>
            <code className="block break-all text-caption text-[var(--text-muted)]">
              B2BBadge
            </code>
          </B2BPanel>

          <B2BPanel relleno="normal" className="space-y-4">
            <div className="flex items-center gap-2 text-cuerpo font-semibold text-[var(--text-primary)]">
              <CircleDollarSign size={16} /> Indicador
            </div>
            <B2BKpi
              etiqueta="Monto"
              valor={formatCLP(undefined)}
              nota="Sin datos disponibles"
            />
            <code className="block break-all text-caption text-[var(--text-muted)]">
              B2BKpi
            </code>
          </B2BPanel>

          <B2BPanel relleno="normal" className="space-y-4">
            <div className="flex items-center gap-2 text-cuerpo font-semibold text-[var(--text-primary)]">
              <Fingerprint size={16} /> Campo de entrada
            </div>
            <B2BInput
              aria-label="Dato sin registro"
              placeholder="Sin registro"
              disabled
            />
            <code className="block break-all text-caption text-[var(--text-muted)]">
              B2BInput
            </code>
          </B2BPanel>

          <B2BPanel relleno="normal" className="space-y-4">
            <div className="flex items-center gap-2 text-cuerpo font-semibold text-[var(--text-primary)]">
              <Fingerprint size={16} /> Campo con ayuda
            </div>
            <B2BField
              id="campo-catalogo"
              label="Código de referencia"
              help="Formato definido por el procedimiento de la obra."
            >
              <B2BInput aria-label="Sin registro" placeholder="Sin registro" disabled />
            </B2BField>
            <code className="block break-all text-caption text-[var(--text-muted)]">
              B2BField
            </code>
          </B2BPanel>

          <B2BPanel relleno="normal" className="space-y-4">
            <div className="flex items-center gap-2 text-cuerpo font-semibold text-[var(--text-primary)]">
              <Blocks size={16} /> Estados y detalle
            </div>
            <B2BLoadingState />
            <B2BEmptyState />
            <B2BErrorState />
            <B2BDetail titulo="Ver detalle">
              El detalle se expande sin salir del contexto.
            </B2BDetail>
            <code className="block break-all text-caption text-[var(--text-muted)]">
              Estados canónicos · B2BDetail
            </code>
          </B2BPanel>

          <B2BPanel relleno="normal" className="space-y-4">
            <div className="flex items-center gap-2 text-cuerpo font-semibold text-[var(--text-primary)]">
              <FileText size={16} /> Documento
            </div>
            <p className="text-cuerpo leading-relaxed text-[var(--text-secondary)]">
              Los PDF usan una sola capa de composición, membrete compartido y
              reglas para evitar títulos huérfanos y cortes dentro de una fila.
            </p>
            <code className="block break-all text-caption text-[var(--text-muted)]">
              src/lib/pdf
            </code>
          </B2BPanel>
        </div>
      </section>

      <section aria-labelledby="tokens-sistema" className="mt-10 space-y-4">
        <h2
          id="tokens-sistema"
          className="font-mono text-cuerpo font-bold uppercase tracking-widest text-[var(--text-primary)]"
        >
          Tokens y formatos
        </h2>
        <div className="grid gap-4 @lg:grid-cols-2">
          <B2BPanel relleno="normal">
            <h3 className="mb-4 flex items-center gap-2 text-cuerpo font-semibold text-[var(--text-primary)]">
              <Ruler size={16} /> Variables CSS
            </h3>
            <ul className="divide-y divide-[var(--border-subtle)]">
              {TOKENS.map(([nombre, variable]) => (
                <li
                  key={variable}
                  className="flex items-center justify-between gap-4 py-2 text-cuerpo"
                >
                  <span className="text-[var(--text-secondary)]">{nombre}</span>
                  <code className="font-mono text-caption text-[var(--text-primary)]">
                    var({variable})
                  </code>
                </li>
              ))}
            </ul>
          </B2BPanel>

          <B2BPanel relleno="normal">
            <h3 className="mb-4 flex items-center gap-2 text-cuerpo font-semibold text-[var(--text-primary)]">
              <CalendarDays size={16} /> Formatos
            </h3>
            <dl className="divide-y divide-[var(--border-subtle)] text-cuerpo">
              <div className="flex items-center justify-between gap-4 py-2">
                <dt className="text-[var(--text-secondary)]">Pesos</dt>
                <dd className="font-mono text-[var(--text-primary)]">
                  {formatCLP(undefined)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2">
                <dt className="text-[var(--text-secondary)]">Fecha</dt>
                <dd className="font-mono text-[var(--text-primary)]">
                  {formatFechaCL(undefined)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2">
                <dt className="text-[var(--text-secondary)]">RUT</dt>
                <dd className="font-mono text-[var(--text-primary)]">
                  {formatRUT(undefined)}
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-caption text-[var(--text-muted)]">
              Importación: <code>@/lib/formato</code>
            </p>
          </B2BPanel>
        </div>
      </section>
    </main>
  );
}
