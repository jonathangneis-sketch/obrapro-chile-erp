"use client";

/**
 * Licencia del instalador (DS 92 arts. 6°, 7° y 8°): qué clase exige este
 * proyecto y qué puede proyectar/ejecutar cada clase. Todo sale de
 * `lib/electrico/licenciaInstalador`; la pantalla no decide nada por su cuenta.
 * En Chile solo existen las clases A, B, C y D (verificado en la SEC).
 */

import { B2BBadge, type B2BBadgeTono } from "@/components/b2b/B2BBadge";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import {
  matrizAlcance,
  type ClaseInstalador,
  type EstadoLicenciaElectrica,
  type EvaluacionLicenciaElectrica,
} from "@/lib/electrico/licenciaInstalador";

const ETIQUETA_ESTADO: Record<EstadoLicenciaElectrica, string> = {
  dentro: "Alcanza",
  excede: "No alcanza",
  verificar: "Por verificar",
  "sin-datos": "Por declarar",
};

const TONO_ESTADO: Record<EstadoLicenciaElectrica, B2BBadgeTono> = {
  dentro: "ok",
  excede: "alerta",
  verificar: "neutro",
  "sin-datos": "neutro",
};

interface Props {
  licencia: ClaseInstalador | "";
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <p className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
            Licencia del instalador (DS 92 / SEC)
          </p>
          <B2BBadge tono={licencia ? TONO_ESTADO[evaluacion.estado] : "neutro"}>
            {licencia ? ETIQUETA_ESTADO[evaluacion.estado] : "Por declarar"}
          </B2BBadge>
        </div>
      </div>

      {!licencia ? (
        <p className="text-cuerpo text-[var(--text-secondary)]">
          Declara la clase de licencia del profesional (A, B, C o D) para contrastar
          con las exigencias del proyecto.
          {requerida && (
            <>
              {" "}Este proyecto exige como mínimo{" "}
              <strong className="text-[var(--text-primary)]">{requerida}</strong>
              {evaluacion.tipos.length > 0 && (
                <> (tipo {evaluacion.tipos.join(" y ")} del art. 6°)</>
              )}
              .
            </>
          )}
        </p>
      ) : (
        requerida && (
          <p className="text-cuerpo text-[var(--text-secondary)]">
            Este proyecto exige como mínimo licencia{" "}
            <strong className="text-[var(--text-primary)]">{requerida}</strong>
            {evaluacion.tipos.length > 0 && (
              <> (tipo {evaluacion.tipos.join(" y ")} del art. 6°)</>
            )}
            . Elegiste la clase {licencia}.
          </p>
        )
      )}

      {evaluacion.mensaje && (
        <p
          role={evaluacion.estado === "excede" ? "alert" : undefined}
          className="text-caption text-[var(--status-warning)]"
        >
          {evaluacion.mensaje}
        </p>
      )}

      {evaluacion.detalle.length > 0 && (
        <ul className="grid gap-2 text-caption text-[var(--text-secondary)]">
          {evaluacion.detalle.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[540px] border-collapse text-caption">
          <caption className="pb-2 text-left text-[var(--text-muted)]">
            Alcance reglamentario por clase de instalador (DS 92/1983 arts. 6°, 7° y 8°).
          </caption>
          <thead>
            <tr className="border-b border-[var(--border-default)] text-[var(--text-muted)]">
              <th scope="col" className="py-2 pr-3 text-left font-semibold">
                Clase
              </th>
              <th scope="col" className="py-2 px-4 text-left font-semibold">
                Alcance y tipos permitidos (art. 6° y 7°)
              </th>
              <th scope="col" className="py-2 pl-3 text-left font-semibold">
                Requisito de titulación (art. 8°)
              </th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => {
              const esSeleccionada = f.clase === licencia;
              const esMinima = f.clase === evaluacion.claseMinima;
              return (
                <tr
                  key={f.clase}
                  className={`border-b border-[var(--border-subtle)] transition-colors ${
                    esSeleccionada
                      ? "bg-[var(--bg-elevated)]"
                      : "hover:bg-[var(--bg-elevated)]/50"
                  }`}
                >
                  <th
                    scope="row"
                    className="py-2 pr-3 text-left font-mono font-bold text-[var(--text-primary)]"
                  >
                    <span>{f.nombre}</span>
                    {esSeleccionada && (
                      <span className="ml-1.5 inline-block text-caption font-normal text-[var(--text-muted)]">
                        (seleccionada)
                      </span>
                    )}
                    {esMinima && !esSeleccionada && (
                      <span className="ml-1.5 inline-block text-caption font-normal text-[var(--text-secondary)]">
                        (mínima exigida)
                      </span>
                    )}
                  </th>
                  <td className="py-2 px-4 text-[var(--text-secondary)]">
                    <p className="font-medium text-[var(--text-primary)]">{f.alcance}</p>
                    <p className="text-caption text-[var(--text-muted)]">
                      Tipos de instalación: {f.tipos.join(", ")}
                    </p>
                  </td>
                  <td className="py-2 pl-3 text-[var(--text-muted)]">
                    {f.requisito}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <details className="text-caption text-[var(--text-muted)]">
        <summary className="cursor-pointer py-1 font-semibold text-[var(--text-secondary)]">
          Supuestos y fuente legal
        </summary>
        <ul className="mt-2 grid list-disc gap-2 pl-4">
          {evaluacion.supuestos.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <p className="mt-2">Fuente: {evaluacion.fuente}.</p>
      </details>
    </B2BPanel>
  );
}
