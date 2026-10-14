/**
 * Dobles en memoria del Reporte del domingo (puertos de reportes, fuentes y
 * correo). Compartidos por las pruebas del servicio y de las rutas API: ninguna
 * toca Firestore, Resend ni Gemini.
 */
import { ErrorReporte, type ConfigReporte, type CorreoReporte, type FuentesLeidas, type PuertoCorreo, type PuertoReportes, type ReporteSemanalDoc } from "@/lib/domain/asistentes/reporteSemanal";
import { entradaCompleta } from "@/lib/domain/asistentes/reporteSemanal/__tests__/fixtures";

export function fuentesDe(extra: Partial<FuentesLeidas> = {}): FuentesLeidas {
  const e = entradaCompleta();
  return { proyectoNombre: e.proyecto.nombre, partidas: e.partidas, tareas: e.tareas, curvaProgramada: e.curvaProgramada, partes: e.partes, tarjetas: e.tarjetas, incidencias: e.incidencias, ...extra };
}

export function crearReportesMemoria() {
  const docs = new Map<string, ReporteSemanalDoc>();
  let config: ConfigReporte | null = null;
  const k = (p: string, c: string) => `${p}/${c}`;
  const repo: PuertoReportes = {
    async leer(p, c) {
      return structuredClone(docs.get(k(p, c)) ?? null);
    },
    async listar(p, limite) {
      return [...docs.entries()]
        .filter(([key]) => key.startsWith(`${p}/`))
        .map(([, d]) => structuredClone(d))
        .sort((a, b) => b.clave.localeCompare(a.clave))
        .slice(0, limite);
    },
    async crear(doc) {
      const key = k(doc.proyectoId, doc.clave);
      if (docs.has(key)) return false;
      docs.set(key, structuredClone(doc));
      return true;
    },
    async reemplazar(p, c, construir) {
      const nuevo = construir(structuredClone(docs.get(k(p, c)) ?? null));
      docs.set(k(p, c), structuredClone(nuevo));
      return structuredClone(nuevo);
    },
    async modificar(p, c, fn) {
      const previo = docs.get(k(p, c));
      if (!previo) throw new ErrorReporte("no_existe", "No existe el reporte de esa semana.");
      const nuevo = fn(structuredClone(previo));
      docs.set(k(p, c), structuredClone(nuevo));
      return structuredClone(nuevo);
    },
    async leerConfig() {
      return config ? structuredClone(config) : null;
    },
    async guardarConfig(_p, c) {
      config = structuredClone(c);
    },
  };
  return { repo, docs, setConfig: (c: ConfigReporte | null) => (config = c) };
}

export function crearCorreo(resultado: { ok: boolean; error?: string } = { ok: true }) {
  const enviados: CorreoReporte[] = [];
  const correo: PuertoCorreo = {
    async enviar(c) {
      enviados.push(c);
      return resultado;
    },
  };
  return { correo, enviados };
}

