/**
 * Resumen del impacto de las penalidades (dinero y plazo) para la cabecera
 * del informe. Solo suma lo que el código pudo calcular Y la cita respalda;
 * lo demás se cuenta aparte y se dice por qué (nada se oculta ni se asume).
 */
import type { ImpactoPenalidad, UnidadMonetaria } from "./penalidades";
import { redondearMonto } from "./penalidades";
import type { PenalidadContrato, ResumenImpacto } from "./tipos";

export function resumirImpacto(penalidades: ReadonlyArray<Pick<PenalidadContrato, "impacto" | "incluidaEnTotales">>): ResumenImpacto {
  const notas: string[] = [];
  const porUnidad = new Map<UnidadMonetaria, { monto: number; clausulas: number }>();
  let sinTope = 0;
  let calculadas = 0;
  let incompletas = 0;
  let unidadNoDeterminada = 0;
  let excluidas = 0;
  let diasMin: number | null = null;
  let clpTotal = 0;
  let clpCompleto = true;
  let conMonto = 0;

  for (const p of penalidades) {
    const i: ImpactoPenalidad = p.impacto;
    if (i.estado === "calculado") calculadas++;
    else if (i.estado === "unidad_no_determinada") unidadNoDeterminada++;
    else incompletas++;

    if (!p.incluidaEnTotales) {
      excluidas++;
      continue;
    }
    if (i.unidad !== null && i.estado === "calculado") {
      if (i.topeMonto === null) {
        sinTope++;
      } else {
        const acum = porUnidad.get(i.unidad) ?? { monto: 0, clausulas: 0 };
        acum.monto += i.topeMonto;
        acum.clausulas += 1;
        porUnidad.set(i.unidad, acum);
        conMonto++;
        if (i.topeEquivalenteCLP === null) clpCompleto = false;
        else clpTotal += i.topeEquivalenteCLP;
      }
    }
    if (i.diasHastaTope !== null) diasMin = diasMin === null ? i.diasHastaTope : Math.min(diasMin, i.diasHastaTope);
  }

  if (unidadNoDeterminada > 0) {
    notas.push(`${unidadNoDeterminada} penalidad(es) con unidad no determinada: no se suman, revise la unidad (CLP, UF…) en el documento.`);
  }
  if (excluidas > 0) {
    notas.push(`${excluidas} penalidad(es) fuera de los totales: la cita no está verificada o no contiene todas las cifras extraídas.`);
  }
  if (sinTope > 0) {
    notas.push(`${sinTope} penalidad(es) sin tope: la exposición no tiene límite superior y no entra a la suma.`);
  }
  if (porUnidad.size > 1) {
    notas.push("Hay penalidades en distintas unidades: no se suman entre sí.");
  }
  if (conMonto > 1) {
    notas.push("La suma de topes es referencial: las cláusulas pueden superponerse y no necesariamente se acumulan.");
  }

  return {
    penalidades: penalidades.length,
    calculadas,
    incompletas,
    unidadNoDeterminada,
    excluidas,
    sinTope,
    exposicionMaximaPorUnidad: [...porUnidad.entries()].map(([unidad, v]) => ({
      unidad,
      monto: redondearMonto(v.monto, unidad),
      clausulas: v.clausulas,
    })),
    exposicionMaximaCLPReferencial: conMonto > 0 && clpCompleto ? Math.round(clpTotal) : null,
    diasMinimosHastaTope: diasMin,
    notas,
  };
}
