import { neutralizarFormula } from "@/lib/export/celdaSegura";
import { Timestamp } from "firebase/firestore";
import type { Trabajador } from "@/types/rrhh";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import {
  CATEGORIA_PERSONAL_LABELS,
  type CategoriaPersonal,
} from "@/lib/domain/obra/tipos";

/**
 * Helpers de presentación para `Trabajador`.
 *
 * Existen porque el modelo canónico (`@/types/rrhh`) guarda las fechas como
 * `Timestamp` de Firestore y los nombres separados en `nombres`/`apellidos`,
 * mientras que la UI necesita `Date` y un nombre único. Antes cada página
 * resolvía esto por su cuenta con `new Date(x as string)` — que sobre un
 * `Timestamp` produce `Invalid Date` silenciosamente y deja la vista vacía
 * sin ningún error visible (bug real detectado el 2026-08-13 en el módulo
 * de Cumpleaños).
 */

/**
 * Convierte a `Date` los formatos que conviven hoy en Firestore:
 * `Timestamp` (canónico), `Date` (ya hidratado por algún repositorio) y
 * `string` ISO (documentos legados anteriores a la migración a Timestamp).
 * Devuelve `null` en vez de `Invalid Date` para que el llamador tenga que
 * decidir explícitamente qué mostrar cuando no hay fecha.
 *
 * ── Por qué duck-typing y no `instanceof Timestamp` (corregido 2026-09-08) ──
 * El SDK de cliente (`firebase/firestore`) y el Admin SDK
 * (`firebase-admin/firestore`) implementan `Timestamp` como clases
 * DISTINTAS: un valor leído server-side con Admin SDK da `instanceof
 * Timestamp` (del cliente) = `false`, aunque tenga el mismo método
 * `.toDate()`. Con el `instanceof` estricto que había antes, esta función
 * devolvía `null` en silencio para CUALQUIER fecha leída desde una ruta API
 * o el cron (Admin SDK) — es decir, `vencimientosRRHHService` nunca
 * disparaba alertas con fecha (contrato a plazo fijo, visa, exámenes,
 * escrituración, feriado acumulado) desde el correo diario ni desde el
 * badge de notificaciones, solo desde el panel (que lee con SDK de
 * cliente). Comprobar `.toDate` como método, en vez del constructor exacto,
 * funciona igual con ambos SDKs.
 */
export function toDate(
  value: Timestamp | Date | string | undefined | null,
): Date | null {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  if (typeof (value as { toDate?: unknown }).toDate === "function") {
    const d = (value as { toDate: () => Date }).toDate();
    return isNaN(d.getTime()) ? null : d;
  }
  const parsed = new Date(value as string);
  return isNaN(parsed.getTime()) ? null : parsed;
}

/** Nombre para mostrar en listados: "Nombres Apellidos", sin espacios sobrantes. */
export function nombreCompleto(t: Pick<Trabajador, "nombres" | "apellidos">): string {
  return [t.nombres, t.apellidos].filter(Boolean).join(" ").trim() || "Sin nombre";
}

/** Inicial para los avatares circulares de los listados. */
export function inicial(t: Pick<Trabajador, "nombres">): string {
  return (t.nombres?.trim()[0] ?? "?").toUpperCase();
}

/**
 * Etiqueta legible del cargo. `Trabajador.cargoId` guarda la clave
 * (`"CAPATAZ"`), no el texto — mostrarla cruda deja la UI en mayúsculas
 * y con guiones bajos.
 */
export function cargoLabel(cargoId: string | undefined): string {
  if (!cargoId) return "Sin cargo";
  return (
    CATEGORIA_PERSONAL_LABELS[cargoId as CategoriaPersonal] ?? cargoId
  );
}

/**
 * Antigüedad laboral en texto, para certificados del Art. 67 del Código del
 * Trabajo. Cuenta meses completos: no redondea hacia arriba, porque el
 * certificado es un documento que el trabajador presenta ante terceros.
 */
export function antiguedadTexto(
  fechaIngreso: Timestamp | Date | string | undefined,
): string {
  const inicio = toDate(fechaIngreso);
  if (!inicio) return "—";

  const hoy = new Date();
  let meses =
    (hoy.getFullYear() - inicio.getFullYear()) * 12 +
    (hoy.getMonth() - inicio.getMonth());
  // Si aún no se cumple el día del mes, ese mes no está completo.
  if (hoy.getDate() < inicio.getDate()) meses--;
  if (meses < 0) return "—";

  if (meses < 12) return `${meses} ${meses === 1 ? "mes" : "meses"}`;
  const años = Math.floor(meses / 12);
  const resto = meses % 12;
  const txtAños = `${años} ${años === 1 ? "año" : "años"}`;
  return resto > 0
    ? `${txtAños} y ${resto} ${resto === 1 ? "mes" : "meses"}`
    : txtAños;
}

/** Fecha en formato chileno (dd-mm-aaaa) o "—" si no hay dato. */
export function fechaCL(
  value: Timestamp | Date | string | undefined | null,
): string {
  // Las fechas `YYYY-MM-DD` se leen como fecha calendario local: pasar por
  // `toDate` las interpretaba como medianoche UTC y las mostraba un día antes.
  return formatFechaCL(value);
}

/**
 * Exporta una nómina de trabajadores a CSV y dispara la descarga.
 *
 * Vive aquí y no en cada página porque el botón "Exportar" existe DUPLICADO en
 * `rrhh/lista` y `rrhh/trabajadores` (dos directorios de empleados que conviven);
 * ambos lo tenían sin `onClick`, es decir, visible y muerto. Una sola función
 * evita que las dos exportaciones diverjan en columnas o formato.
 *
 * Separador `;` y BOM UTF-8 porque es lo que Excel con configuración regional
 * chilena abre directo, sin asistente de importación y sin romper las tildes.
 * Las fechas pasan por `fechaCL`, que sabe leer `Timestamp` de Firestore — un
 * `new Date(timestamp)` produciría "Invalid Date" en toda la columna.
 */
export function exportarNominaCSV(
  trabajadores: Trabajador[],
  nombreArchivo = `nomina_${new Date().toISOString().slice(0, 10)}.csv`,
): void {
  const filas = trabajadores.map((t) => ({
    RUT: t.rut ?? "",
    Nombre: nombreCompleto(t),
    Cargo: cargoLabel(t.cargoId),
    Obra: t.proyectoId ?? "",
    Estado: t.estado ?? "",
    "Fecha ingreso": fechaCL(t.fechaIngreso),
  }));

  const encabezados = [
    "RUT",
    "Nombre",
    "Cargo",
    "Obra",
    "Estado",
    "Fecha ingreso",
  ] as const;

  const csv = [
    encabezados.join(";"),
    ...filas.map((f) =>
      encabezados
        .map((h) => `"${String(neutralizarFormula(f[h] ?? "")).replace(/"/g, '""')}"`)
        .join(";"),
    ),
  ].join("\n");

  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombreArchivo;
  enlace.click();
  URL.revokeObjectURL(url);
}
