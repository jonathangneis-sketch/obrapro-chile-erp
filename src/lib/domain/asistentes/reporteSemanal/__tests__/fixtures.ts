import { semanaDeFecha, type EntradaReporte } from "..";

export const SEMANA = semanaDeFecha("2026-10-14"); // 2026-W42: 12 al 18 de octubre

/** Obra de ejemplo con TODAS las fuentes presentes. Cifras verificadas a mano en armarReporte.test.ts. */
export function entradaCompleta(): EntradaReporte {
  return {
    proyecto: { id: "obra-1", nombre: "Edificio Los Alerces" },
    semana: SEMANA,
    generadoEn: new Date("2026-10-18T22:00:00Z"), // domingo 19:00 hora de Chile (verano)
    partidas: [
      { id: "pA", codigo: "A.1", descripcion: "Hormigón de fundaciones", unidad: "m3", cantidad: 100, precioUnitario: 6000, subtotal: 600_000, avancePct: 50, cantidadEjecutada: 50 },
      { id: "pB", codigo: "B.1", descripcion: "Moldaje de muros", unidad: "m2", cantidad: 200, precioUnitario: 2000, subtotal: 400_000, avancePct: 20, cantidadEjecutada: 40 },
    ],
    tareas: [
      { tareaId: "T1", partidaId: "pA", inicio: "2026-10-05", termino: null, duracionDias: 20, avanceReal: 0 },
      { tareaId: "T2", partidaId: "pB", inicio: "2026-10-12", termino: "2026-10-19", duracionDias: 7, avanceReal: 0 },
      { tareaId: "T3", partidaId: "pX", inicio: "2026-11-01", termino: null, duracionDias: 10, avanceReal: 0 },
    ],
    curvaProgramada: [
      { fecha: "2026-10-04", avancePct: 20 },
      { fecha: "2026-10-11", avancePct: 30 },
      { fecha: "2026-10-18", avancePct: 45 },
      { fecha: "2026-11-01", avancePct: 100 },
    ],
    partes: [
      { fecha: "2026-10-05", avance: [{ partidaId: "pA", nombre: "Hormigón", unidad: "m3", cantidadHoy: 10 }], fotosUrls: ["https://x/f0.jpg", "https://x/f00.jpg", "https://x/f000.jpg", "https://x/f0000.jpg"] },
      { fecha: "2026-10-13", avance: [{ partidaId: "pA", nombre: "Hormigón", unidad: "m3", cantidadHoy: 5 }, { partidaId: "pB", nombre: "Moldaje", unidad: "m2", cantidadHoy: 10 }], fotosUrls: ["https://x/f1.jpg", "https://x/f2.jpg", "https://x/f3.jpg"] },
      { fecha: "2026-10-15", avance: [{ partidaId: "pA", nombre: "Hormigón", unidad: "m3", cantidadHoy: 5 }], fotosUrls: ["https://x/f3.jpg", "https://x/f4.jpg"] },
    ],
    tarjetas: [
      { id: "k1", estado: "TERMINADA", fin: "2026-10-14" },
      { id: "k2", estado: "TERMINADA", fin: "2026-10-16" },
      { id: "k3", estado: "TERMINADA", fin: "2026-10-18" },
      { id: "k4", estado: "EN_CURSO", fin: "2026-10-17" },
      { id: "k5", estado: "TERMINADA", fin: "2026-10-25" }, // otra semana
      { id: "k6", estado: "POR_HACER", fin: null }, // sin fecha
    ],
    incidencias: {
      rdi: [
        { estado: "Abierta", fecha: "2026-10-13" },
        { estado: "Cerrada", fecha: "2026-10-14" },
        { estado: "PENDIENTE", fecha: "2026-09-01" },
      ],
      ncr: null,
      sso: [
        { fecha: "2026-10-15", tipo: "leve", diasPerdidos: 3, resuelto: false },
        { fecha: "2026-09-10", tipo: "leve", diasPerdidos: 1, resuelto: true },
      ],
    },
    realCierreSemanaAnterior: 31,
  };
}
