/**
 * Costo laboral de una liquidación → costo de obra + cuenta por pagar (SERVIDOR).
 *
 * ── Por qué está en el servidor ─────────────────────────────────────────────
 * Antes lo hacían dos suscriptores de eventos que corrían en el NAVEGADOR de
 * quien liquidaba. Las reglas de Firestore solo dejan escribir `cost_ledger` y
 * `finanzas_facturacion` a SUPER_ADMIN, ADMIN, CONTADOR y GERENTE_PROYECTO:
 * cuando liquidaba RR.HH. ambas escrituras se negaban y el error se perdía en
 * la consola (el bus de eventos es "dispara y olvida"). Resultado: liquidación
 * sin costo de obra ni deuda de sueldos, y sin aviso. Aquí se hace con Admin
 * SDK, después de que la ruta verificó sesión, organización, rol y plan, y SIN
 * aflojar las reglas.
 *
 * ── Qué garantiza ───────────────────────────────────────────────────────────
 *  - Los montos salen de la liquidación guardada, no de lo que mande el cliente.
 *  - Idempotente: repetir o reliquidar compara contra lo ya registrado y solo
 *    escribe la diferencia (entradas de ajuste con signo, el libro es inmutable).
 *  - La cuenta por pagar de un borrador lleva `liquidacionBorrador: true`: se
 *    ve como borrador y no se puede pagar hasta emitir la liquidación.
 *  - Una sola transacción: libro de costos, rollup de la partida, retiro de la
 *    estimación por asistencia y cuentas por pagar quedan juntos o no quedan.
 *  - La liquidación manda: la estimación por asistencia de ese trabajador y mes
 *    se retira de la partida y los días quedan marcados como reemplazados.
 *  - Sin proyecto (o proyecto/partida que no existe): destino explícito
 *    `sin_proyecto` / obra sin partida, con aviso. Nunca una partida inventada.
 *  - Documentos antiguos: los asientos de liquidaciones anteriores (incluso los
 *    que cayeron en "mo_general") se leen y se corrigen solo con ajustes.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue, type DocumentReference } from "firebase-admin/firestore";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import {
  SIN_PROYECTO_ID,
  claveDestino,
  esSinProyecto,
  estimacionesARetirar,
  montosDeLiquidacion,
  planificarAjustesLedger,
  repartirCostoLiquidacion,
  ultimoDiaDelPeriodo,
  unirDestinos,
  type DestinoCosto,
  type NetoExistente,
} from "@/lib/domain/hr/costoLaboralLiquidacion";
import {
  idObligacionNomina,
  planificarObligacionesNomina,
} from "@/lib/domain/hr/cuentasPorPagarNomina";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { CostEntryCategory, CostEntryOriginType, CostEntryType } from "@/lib/finance/domain/enums/CostLedgerTypes";
import { IdempotencyKey } from "@/lib/finance/domain/value-objects/IdempotencyKey";

export interface DestinoResultado {
  obraId: string;
  partidaId?: string;
  monto: number;
  sinProyecto: boolean;
}

export type EstadoObligacion = "creada" | "actualizada" | "omitida";

export type ResultadoCostoLaboral =
  | {
      ok: true;
      costoEmpresa: number;
      /** Reparto final del costo (lo que debe quedar en la obra). */
      destinos: DestinoResultado[];
      /** Cuántas entradas nuevas se escribieron en el libro de costos (0 si ya estaba al día). */
      asientosEscritos: number;
      /** Estimación por asistencia que se retiró de las partidas porque ya hay liquidación. */
      estimacionAsistenciaRetirada: number;
      cuentasPorPagar: { sueldo: EstadoObligacion | "sin_monto"; previred: EstadoObligacion | "no_aplica" };
      avisos: string[];
    }
  | { ok: false; motivo: "no_encontrada" | "datos_invalidos"; error: string };

interface AsistenciaDoc {
  fecha?: string;
  estado?: string;
  partidaId?: string;
  proyectoId?: string;
  costoImputado?: number;
  costoReemplazadoPorLiquidacion?: string;
}

const COL_LIQ = "liquidaciones_sueldo";
const COL_ASIS = "asistencia_diaria";
const COL_FACT = "finanzas_facturacion";

function numero(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export async function imputarCostoLaboralLiquidacion(params: {
  organizationId: string;
  liquidacionId: string;
  actorUid: string;
}): Promise<ResultadoCostoLaboral> {
  const { organizationId, liquidacionId, actorUid } = params;
  const db = adminDb();

  return db.runTransaction(async (tx): Promise<ResultadoCostoLaboral> => {
    // ── 1. LECTURAS (todas antes de escribir) ────────────────────────────────
    const liqSnap = await tx.get(db.collection(COL_LIQ).doc(liquidacionId));
    const liq = liqSnap.exists ? (liqSnap.data() as LiquidacionSueldo) : undefined;
    // Una liquidación de otra organización responde igual que una inexistente.
    if (!liq || liq.organizationId !== organizationId) {
      return {
        ok: false,
        motivo: "no_encontrada",
        error: "La liquidación no existe o no pertenece a tu organización.",
      };
    }
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(liq.periodo ?? "") || !liq.trabajadorId) {
      return {
        ok: false,
        motivo: "datos_invalidos",
        error: "La liquidación no tiene período o trabajador válido; no se puede registrar su costo.",
      };
    }
    const periodo = liq.periodo;
    const montos = montosDeLiquidacion(liq);
    const avisos: string[] = [];

    // Asistencia del trabajador en el período (filtro de mes en memoria: igual
    // que el cliente, evita un índice compuesto).
    const asisSnap = await tx.get(
      db
        .collection(COL_ASIS)
        .where("organizationId", "==", organizationId)
        .where("trabajadorId", "==", liq.trabajadorId),
    );
    const dias = asisSnap.docs
      .map((d) => ({ ref: d.ref, id: d.id, data: d.data() as AsistenciaDoc }))
      .filter((d) => typeof d.data.fecha === "string" && d.data.fecha.startsWith(`${periodo}-`));

    // Libro de costos: lo que esta liquidación ya tiene registrado (también lo antiguo).
    const ledgerCol = db.collection("organizaciones").doc(organizationId).collection("cost_ledger");
    const ledgerSnap = await tx.get(
      ledgerCol.where("origenId", "==", liquidacionId).where("origenTipo", "==", CostEntryOriginType.LIQUIDACION),
    );
    const existentes: NetoExistente[] = [];
    const cuentaPorDestino = new Map<string, number>();
    for (const e of ledgerSnap.docs) {
      const d = e.data() as Record<string, unknown>;
      if (d.categoria !== CostEntryCategory.MANO_OBRA || d.tipo !== CostEntryType.INCURRIDO) continue;
      const obraId = String(d.obraId ?? "");
      if (!obraId) continue;
      const partidaId = typeof d.partidaId === "string" && d.partidaId ? d.partidaId : undefined;
      existentes.push({ obraId, partidaId, neto: numero(d.signo) * numero(d.monto) });
      const k = claveDestino(obraId, partidaId);
      cuentaPorDestino.set(k, (cuentaPorDestino.get(k) ?? 0) + 1);
    }

    // Proyectos y partidas candidatos: solo los de esta organización.
    const obrasCandidatas = new Set<string>();
    if (liq.proyectoId) obrasCandidatas.add(liq.proyectoId);
    for (const d of dias) if (d.data.proyectoId) obrasCandidatas.add(d.data.proyectoId);
    for (const e of existentes) if (!esSinProyecto(e.obraId)) obrasCandidatas.add(e.obraId);
    const obraValida = new Map<string, boolean>();
    for (const obraId of obrasCandidatas) {
      const s = await tx.get(db.collection("proyectos").doc(obraId));
      obraValida.set(obraId, s.exists && (s.data() as { organizationId?: string }).organizationId === organizationId);
    }
    const proyectoLiq = liq.proyectoId && obraValida.get(liq.proyectoId) ? liq.proyectoId : undefined;
    if (liq.proyectoId && !proyectoLiq) {
      avisos.push(
        "El proyecto asignado al trabajador no existe o no es de tu empresa: su costo quedó en «Sin proyecto».",
      );
    }
    // Proyecto donde la asistencia imputó el día: el que trae el registro (nuevos) o, en
    // los antiguos, el del trabajador. Un proyecto ajeno o inexistente no se toca jamás.
    const obraDeImputacion = (d: AsistenciaDoc): string | undefined =>
      d.proyectoId ? (obraValida.get(d.proyectoId) ? d.proyectoId : undefined) : proyectoLiq;

    const partidaRefs = new Map<string, DocumentReference>();
    const partidaExiste = new Map<string, boolean>();
    const buscarPartida = async (obraId: string | undefined, partidaId: string | undefined) => {
      if (!obraId || !partidaId || esSinProyecto(obraId)) return;
      const k = claveDestino(obraId, partidaId);
      if (partidaExiste.has(k)) return;
      const ref = db.collection("proyectos").doc(obraId).collection("presupuesto_partidas").doc(partidaId);
      partidaRefs.set(k, ref);
      partidaExiste.set(k, (await tx.get(ref)).exists);
    };
    for (const d of dias) await buscarPartida(obraDeImputacion(d.data), d.data.partidaId);
    // Partidas con asiento previo (por si hay que compensar).
    for (const e of existentes) {
      await buscarPartida(obraValida.get(e.obraId) ? e.obraId : undefined, e.partidaId);
    }
    const diasParaReparto = dias.map((d) => ({
      estado: String(d.data.estado ?? ""),
      proyectoId: obraDeImputacion(d.data),
      partidaId: d.data.proyectoId && !obraValida.get(d.data.proyectoId) ? undefined : d.data.partidaId,
    }));

    // Cuentas por pagar existentes (clave: liquidación + concepto), también las antiguas.
    const facturaCol = db.collection(COL_FACT);
    const buscarFactura = async (concepto: string) => {
      const s = await tx.get(
        facturaCol
          .where("organizationId", "==", organizationId)
          .where("liquidacionId", "==", liquidacionId)
          .where("concepto", "==", concepto),
      );
      return s.empty ? null : s.docs[0];
    };
    const facturaSueldo = await buscarFactura("sueldo_liquido");
    const facturaPrevired = await buscarFactura("previred_liquidacion");
    const agregadaSnap = await tx.get(
      facturaCol
        .where("organizationId", "==", organizationId)
        .where("periodo", "==", periodo)
        .where("numeroFactura", "==", `PREVIRED-${periodo}`),
    );
    const previredYaAgregado = agregadaSnap.docs.some((d) => (d.data() as { estado?: string }).estado !== "Anulada");

    // ── 2. CÁLCULO ───────────────────────────────────────────────────────────
    const existeObra = (obraId: string) => !esSinProyecto(obraId) && obraValida.get(obraId) === true;
    const existePartida = (obraId: string, partidaId?: string) =>
      !!partidaId && partidaExiste.get(claveDestino(obraId, partidaId)) === true;

    let objetivo: DestinoCosto[] = repartirCostoLiquidacion({
      costoTotal: montos.costoEmpresa,
      proyectoLiquidacion: proyectoLiq,
      dias: diasParaReparto,
    }).map((d) => {
      let obraId = d.obraId;
      let partidaId = d.partidaId;
      if (!existeObra(obraId)) {
        obraId = SIN_PROYECTO_ID;
        partidaId = undefined;
      }
      if (partidaId && !existePartida(obraId, partidaId)) {
        avisos.push("Una partida donde trabajó ya no existe en el presupuesto: esa parte del costo quedó en la obra, sin partida.");
        partidaId = undefined;
      }
      return { obraId, partidaId, monto: d.monto };
    });
    objetivo = unirDestinos(objetivo);
    const sinProyectoMonto = objetivo.filter((d) => esSinProyecto(d.obraId)).reduce((s, d) => s + d.monto, 0);
    if (sinProyectoMonto > 0 && !avisos.some((a) => a.includes("Sin proyecto"))) {
      avisos.push(
        "Este trabajador no tiene proyecto asignado: su costo quedó en «Sin proyecto». Asígnale un proyecto y vuelve a guardar la liquidación para moverlo a la obra.",
      );
    }
    if (montos.costoEmpresa <= 0) {
      avisos.push("La liquidación no tiene costo de empresa calculado: no se registró costo de obra.");
    }

    const ajustes = montos.costoEmpresa > 0 ? planificarAjustesLedger(existentes, objetivo) : [];

    // Estimación por asistencia que debe salir de las partidas.
    const retiro = estimacionesARetirar(
      dias.map((d) => ({
        ref: d.id,
        obraId: obraDeImputacion(d.data) ?? SIN_PROYECTO_ID,
        partidaId: d.data.partidaId,
        costoImputado: numero(d.data.costoImputado),
        reemplazado: !!d.data.costoReemplazadoPorLiquidacion,
      })),
    );
    // Solo se retira (y se marca) lo que se pudo descontar de una partida real.
    const retiroPorPartida = new Map<string, number>();
    let estimacionRetirada = 0;
    let estimacionSinPartida = 0;
    for (const r of retiro.porPartida) {
      const k = claveDestino(r.obraId, r.partidaId);
      if (!existePartida(r.obraId, r.partidaId)) {
        estimacionSinPartida += r.monto;
        continue;
      }
      retiroPorPartida.set(k, (retiroPorPartida.get(k) ?? 0) + r.monto);
      estimacionRetirada += r.monto;
    }
    if (estimacionSinPartida > 0) {
      avisos.push(
        "Parte de la estimación por asistencia estaba en una partida que no se encontró y no se pudo descontar: revisa el costo de mano de obra de esa obra para que no quede contado dos veces.",
      );
    }

    const obligaciones = planificarObligacionesNomina({
      liquidacionId,
      trabajadorNombre: liq.trabajadorNombre,
      trabajadorRut: liq.trabajadorRut,
      periodo,
      liquido: montos.liquido,
      previredTrabajador: montos.previredTrabajador,
      previredEmpleador: montos.previredEmpleador,
      previredYaAgregado,
      hoyISO: fechaISOChile(),
    });

    // ── 3. ESCRITURAS ────────────────────────────────────────────────────────
    const deltaPartida = new Map<string, number>();
    const sumarDelta = (k: string, delta: number) => deltaPartida.set(k, (deltaPartida.get(k) ?? 0) + delta);

    const fechaCosto = ultimoDiaDelPeriodo(periodo);
    for (const a of ajustes) {
      const k = claveDestino(a.obraId, a.partidaId);
      const previos = cuentaPorDestino.get(k) ?? 0;
      const baseKey = IdempotencyKey.build({
        origenTipo: CostEntryOriginType.LIQUIDACION,
        origenId: liquidacionId,
        tipo: CostEntryType.INCURRIDO,
        obraId: a.obraId,
        partidaId: a.partidaId,
        categoria: CostEntryCategory.MANO_OBRA,
      }).value;
      const idKey = previos === 0 ? baseKey : `${baseKey}:AJ${previos}`;
      const docId = `liq_${liquidacionId}_${a.obraId}_${a.partidaId ?? "_"}${previos === 0 ? "" : `_aj${previos}`}`;
      const ref = ledgerCol.doc(docId);
      tx.create(ref, {
        id: docId,
        orgId: organizationId,
        obraId: a.obraId,
        partidaId: a.partidaId ?? null,
        tipo: CostEntryType.INCURRIDO,
        categoria: CostEntryCategory.MANO_OBRA,
        monto: Math.abs(a.delta),
        moneda: "CLP",
        signo: a.delta > 0 ? 1 : -1,
        origenTipo: CostEntryOriginType.LIQUIDACION,
        origenId: liquidacionId,
        origenNumero: periodo,
        descripcion:
          previos === 0
            ? `Costo empresa de remuneraciones del período ${periodo}`
            : `Ajuste del costo de remuneraciones del período ${periodo}`,
        fecha: fechaCosto,
        creadoEn: FieldValue.serverTimestamp(),
        creadoPor: actorUid,
        idempotencyKey: idKey,
      });
      if (a.partidaId && existePartida(a.obraId, a.partidaId)) sumarDelta(k, a.delta);
    }

    // Retiro de la estimación por asistencia (solo lo descontable) y marca de los días.
    for (const [k, monto] of retiroPorPartida) sumarDelta(k, -monto);
    const refsDescontables = new Set<string>();
    for (const d of dias) {
      if (d.data.costoReemplazadoPorLiquidacion || !(numero(d.data.costoImputado) > 0)) continue;
      const obra = obraDeImputacion(d.data) ?? SIN_PROYECTO_ID;
      if (d.data.partidaId && !existePartida(obra, d.data.partidaId)) continue;
      refsDescontables.add(d.id);
    }
    for (const d of dias) {
      if (!refsDescontables.has(d.id)) continue;
      tx.update(d.ref, {
        costoEstimadoPorAsistencia: numero(d.data.costoImputado),
        costoImputado: 0,
        costoReemplazadoPorLiquidacion: liquidacionId,
      });
    }
    // Los días sin costo estimado también quedan marcados: si se corrigen después,
    // el repositorio sabe que ese mes ya tiene liquidación y no vuelve a estimar.
    for (const d of dias) {
      if (refsDescontables.has(d.id) || d.data.costoReemplazadoPorLiquidacion) continue;
      const obra = obraDeImputacion(d.data) ?? SIN_PROYECTO_ID;
      const sinDescontar = numero(d.data.costoImputado) > 0 && d.data.partidaId && !existePartida(obra, d.data.partidaId);
      if (sinDescontar) continue; // se deja a la vista de quien revise (ya se avisó)
      tx.update(d.ref, { costoReemplazadoPorLiquidacion: liquidacionId });
    }

    for (const [k, delta] of deltaPartida) {
      if (delta === 0) continue;
      const ref = partidaRefs.get(k);
      if (!ref) continue;
      tx.update(ref, {
        costoIncurridoManoObra: FieldValue.increment(delta),
        costoIncurridoTotal: FieldValue.increment(delta),
        actualizadoEn: FieldValue.serverTimestamp(),
      });
    }

    // Cuentas por pagar (idempotentes por liquidación + concepto).
    const resultadoCxp: { sueldo: EstadoObligacion | "sin_monto"; previred: EstadoObligacion | "no_aplica" } = {
      sueldo: "sin_monto",
      previred: "no_aplica",
    };
    // Un borrador ya pesa en el costo de la obra, pero su cuenta no se paga hasta emitirlo.
    const liquidacionBorrador = liq.estado === "borrador";
    for (const o of obligaciones) {
      const existente = o.concepto === "sueldo_liquido" ? facturaSueldo : facturaPrevired;
      let estado: EstadoObligacion;
      if (existente) {
        const previa = existente.data() as { estado?: string; monto?: number; fechaVencimiento?: string; entidad?: string; liquidacionBorrador?: boolean };
        if (previa.estado !== "Pendiente") {
          estado = "omitida"; // pagada o anulada: re-guardar no la "des-paga"
        } else if (
          previa.monto === o.monto &&
          previa.fechaVencimiento === o.fechaVencimiento &&
          previa.entidad === o.entidad &&
          (previa.liquidacionBorrador === true) === liquidacionBorrador
        ) {
          estado = "omitida"; // ya está al día: repetir no escribe nada
        } else {
          tx.update(existente.ref, {
            monto: o.monto,
            fechaVencimiento: o.fechaVencimiento,
            entidad: o.entidad,
            liquidacionBorrador,
            updatedAt: new Date().toISOString(),
          });
          estado = "actualizada";
        }
      } else {
        const { concepto, ...resto } = o;
        tx.create(facturaCol.doc(idObligacionNomina(liquidacionId, concepto)), {
          ...resto,
          concepto,
          liquidacionId,
          liquidacionBorrador,
          organizationId,
          creadoEn: FieldValue.serverTimestamp(),
        });
        estado = "creada";
      }
      if (o.concepto === "sueldo_liquido") resultadoCxp.sueldo = estado;
      else resultadoCxp.previred = estado;
    }

    return {
      ok: true,
      costoEmpresa: montos.costoEmpresa,
      destinos: objetivo.map((d) => ({ ...d, sinProyecto: esSinProyecto(d.obraId) })),
      asientosEscritos: ajustes.length,
      estimacionAsistenciaRetirada: estimacionRetirada,
      cuentasPorPagar: resultadoCxp,
      avisos,
    };
  });
}
