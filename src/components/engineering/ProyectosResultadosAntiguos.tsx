"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowUpRight } from "lucide-react";
import { B2BBadge, B2BPanel } from "@/components/b2b";
import { ProyectoRepository } from "@/lib/repositories/ProyectoRepository";
import {
  estadoHerramientaService,
  type HerramientaId,
} from "@/lib/services/estadoHerramientaService";
import {
  resolverEstadoMotorGuardado,
  type EstadoMotorGuardado,
} from "@/lib/domain/engineering/motorVersiones";

const HERRAMIENTAS = [
  { id: "gas-proyecto", label: "Gas", href: "gas" },
  { id: "sanitario-proyecto", label: "Agua", href: "sanitario" },
  { id: "electrico", label: "Eléctrico", href: "electrico" },
] as const satisfies ReadonlyArray<{
  id: HerramientaId;
  label: string;
  href: string;
}>;

type HerramientaConVersion = (typeof HERRAMIENTAS)[number];

interface AvisoProyecto {
  herramienta: HerramientaConVersion["id"];
  etiqueta: HerramientaConVersion["label"];
  href: HerramientaConVersion["href"];
  estado: Exclude<EstadoMotorGuardado, "sin_resultado" | "vigente">;
  versionMotor: string | undefined;
  actualizadoEn: string;
}

interface ProyectoAvisado {
  id: string;
  nombre: string;
  avisos: AvisoProyecto[];
}

export default function ProyectosResultadosAntiguos() {
  const [filas, setFilas] = useState<ProyectoAvisado[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    (async () => {
      try {
        const proyectos = await ProyectoRepository.getAll();
        const encontrados = await Promise.all(
          proyectos.map(async (proyecto) => {
            const avisos = await Promise.all(
              HERRAMIENTAS.map(async (herramienta) => {
                const { estado } =
                  await estadoHerramientaService.cargar<unknown>(
                    proyecto.id,
                    herramienta.id,
                  );
                if (!estado) return null;
                const estadoVersion = resolverEstadoMotorGuardado({
                  versionMotor: estado.versionMotor,
                  actualizadoEn: estado.actualizadoEn,
                });
                if (
                  estadoVersion !== "afectado" &&
                  estadoVersion !== "verificar"
                ) {
                  return null;
                }
                return {
                  herramienta: herramienta.id,
                  etiqueta: herramienta.label,
                  href: herramienta.href,
                  estado: estadoVersion,
                  versionMotor: estado.versionMotor,
                  actualizadoEn: estado.actualizadoEn,
                } satisfies AvisoProyecto;
              }),
            );
            const avisosValidos = avisos.filter(
              (aviso): aviso is AvisoProyecto => aviso !== null,
            );
            if (avisosValidos.length === 0) return null;
            return {
              id: proyecto.id,
              nombre: proyecto.nombre || proyecto.codigo || proyecto.id,
              avisos: avisosValidos,
            } satisfies ProyectoAvisado;
          }),
        );
        if (vigente) setFilas(encontrados.filter((fila) => fila !== null));
      } catch {
        if (vigente)
          setError(
            "No se pudo consultar el estado de los proyectos de esta organización.",
          );
      } finally {
        if (vigente) setCargando(false);
      }
    })();
    return () => {
      vigente = false;
    };
  }, []);

  return (
    <B2BPanel relleno="normal" marcas className="mb-8 flex flex-col gap-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <AlertTriangle
            size={17}
            aria-hidden
            style={{ color: "var(--status-warning)" }}
          />
          <h2
            className="text-[14px] font-semibold"
            style={{ color: "var(--text-primary)" }}
          >
            Resultados de ingeniería por revisar
          </h2>
          {!cargando && (
            <B2BBadge tono="alerta">{filas.length} proyectos</B2BBadge>
          )}
        </div>
        <p
          className="mt-2 text-[12px] leading-relaxed"
          style={{ color: "var(--text-secondary)" }}
        >
          Lista estados de gas, agua y eléctrico anteriores a 0.28.0 o sin sello
          de versión. La lista solo informa; recalcular y reemitir sigue siendo
          una acción del usuario.
        </p>
      </div>
      {cargando ? (
        <p className="text-[12px]" style={{ color: "var(--text-muted)" }}>
          Consultando proyectos…
        </p>
      ) : error ? (
        <p
          role="status"
          className="text-[12px]"
          style={{ color: "var(--status-warning)" }}
        >
          {error}
        </p>
      ) : filas.length === 0 ? (
        <p className="text-[12px]" style={{ color: "var(--text-muted)" }}>
          No se encontraron resultados anteriores ni estados sin versión.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-[var(--border-subtle)]">
          {filas.map((fila) => (
            <li
              key={fila.id}
              className="flex flex-col gap-2 py-3 @xl:flex-row @xl:items-center @xl:justify-between"
            >
              <div className="min-w-0">
                <strong
                  className="block break-words text-[12px]"
                  style={{ color: "var(--text-primary)" }}
                >
                  {fila.nombre}
                </strong>
                <div className="mt-2 flex flex-wrap gap-2">
                  {fila.avisos.map((aviso) => (
                    <span
                      key={aviso.herramienta}
                      className="inline-flex items-center gap-1.5 text-[11px]"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <B2BBadge tono="alerta">
                        {aviso.estado === "afectado"
                          ? "Recalcular"
                          : "Verificar"}
                      </B2BBadge>
                      {aviso.etiqueta} · {aviso.versionMotor ?? "sin sello"}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {fila.avisos.map((aviso) => (
                  <Link
                    key={aviso.herramienta}
                    href={`/dashboard/proyectos/${fila.id}/ingenieria/${aviso.href}`}
                    className="inline-flex min-h-10 items-center gap-2 border border-[var(--border-default)] px-3 text-[12px] font-semibold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    Abrir {aviso.etiqueta}{" "}
                    <ArrowUpRight size={14} aria-hidden />
                  </Link>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </B2BPanel>
  );
}
