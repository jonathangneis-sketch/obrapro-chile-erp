"use client";

/**
 * Licencia del instalador (DS 92 arts. 6° y 7°): qué clase exige este proyecto
 * y qué puede hacer cada clase. Todo sale de `lib/electrico/licenciaInstalador`;
 * la pantalla no decide nada por su cuenta.
 */

import { B2BBadge, type B2BBadgeTono } from "@/components/b2b/B2BBadge";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import {
  CLASES_INSTALADOR,
  matrizAlcance,
  type ClaseInstalador,
  type EstadoLicenciaElectrica,
  type EvaluacionLicenciaElectrica,
} from "@/lib/electrico/licenciaInstalador";

const ETIQUETA_ESTADO: Record<EstadoLicenciaElectrica, string> = {
  dentro: "Alcanza",
  excede: "No alcanza",
  verificar: "Por verificar",
  "sin-datos": "Sin potencia declarada",
};

const TONO_ESTADO: Record<EstadoLicenciaElectrica, B2BBadgeTono> = {
  dentro: "ok",
  excede: "alerta",
  verificar: "neutro",
  "sin-datos": "neutro",
};

/** De mayor a menor alcance, como se lee el decreto. */
const ORDEN_COLUMNAS: readonly ClaseInstalador[] = [...CLASES_INSTALADOR].reverse();

interface Props {
  licencia: ClaseInstalador;
  evaluacion: EvaluacionLicenciaElectrica;
}

export default function AlcanceLicencia({ licencia, evaluacion }: Props) {
  const filas = matrizAlcance();
  const requerida =
    evaluacion.claseMinima === null
      ? null
      : evaluacion.claseMinima === evaluacion.claseMaxima
        ? `clase ${evaluacion.claseMinima}`
        : `clase ${evaluacion.claseMinima} a ${evaluacion.claseMaxima}, según lo que falta declarar`;

  return (
    <B2BPanel relleno="normal" className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)]">
          Licencia del instalador
        </p>
        <B2BBadge tono={TONO_ESTADO[evaluacion.estado]}>
          {ETIQUETA_ESTADO[evaluacion.estado]}
        </B2BBadge>
      </div>

      {requerida && (
        <p className="text-sm text-[var(--text-secondary)]">
          Este proyecto exige como mínimo licencia{" "}
          <strong className="text-[var(--text-primary)]">{requerida}</strong>
          {evaluacion.tipos.length > 0 && (
            <> (tipo {evaluacion.tipos.join(" y ")} del art. 6°)</>
          )}
          . Elegiste la clase {licencia}.
        </p>
      )}
      {evaluacion.mensaje && (
        <p
          role={evaluacion.estado === "excede" ? "alert" : undefined}
          className="text-xs text-[var(--status-warning)]"
        >
          {evaluacion.mensaje}
        </p>
      )}

      {evaluacion.detalle.length > 0 && (
        <ul className="grid gap-1 text-xs text-[var(--text-secondary)]">
          {evaluacion.detalle.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] border-collapse text-xs">
          <caption className="pb-2 text-left text-[var(--text-muted)]">
            Quién puede proyectar, ejecutar o dirigir cada tipo de instalación
            (art. 7°). La clase E solo ejecuta tipos F y G.
          </caption>
          <thead>
            <tr className="border-b border-[var(--border-default)] text-[var(--text-muted)]">
              <th scope="col" className="py-1 pr-3 text-left font-semibold">
                Instalación (art. 6°)
              </th>
              {ORDEN_COLUMNAS.map((c) => (
                <th
                  key={c}
                  scope="col"
                  className={`px-2 py-1 text-center font-mono ${
                    c === licencia
                      ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                      : ""
                  }`}
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => {
              const exigido = evaluacion.tipos.includes(f.tipo.id);
              return (
                <tr
                  key={f.tipo.id}
                  className="border-b border-[var(--border-subtle)]"
                >
                  <th
                    scope="row"
                    className="py-1.5 pr-3 text-left font-normal text-[var(--text-secondary)]"
                  >
                    <span
                      className={`font-mono font-bold ${
                        exigido ? "text-[var(--text-primary)]" : ""
                      }`}
                    >
                      {f.tipo.nombre}
                    </span>
                    {exigido && " · el de este proyecto"}
                    <span className="block text-[var(--text-muted)]">
                      {f.tipo.descripcion}
                    </span>
                  </th>
                  {ORDEN_COLUMNAS.map((c) => (
                    <td
                      key={c}
                      className={`px-2 py-1 text-center font-mono ${
                        c === licencia ? "bg-[var(--bg-elevated)]" : ""
                      }`}
                    >
                      {f.proyecta[c]
                        ? "Sí"
                        : f.ejecuta[c]
                          ? "Solo ejecuta"
                          : "—"}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <details className="text-xs text-[var(--text-muted)]">
        <summary className="cursor-pointer font-semibold text-[var(--text-secondary)]">
          Supuestos y fuente
        </summary>
        <ul className="mt-2 grid list-disc gap-1 pl-4">
          {evaluacion.supuestos.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <p className="mt-2">Fuente: {evaluacion.fuente}.</p>
      </details>
    </B2BPanel>
  );
}
