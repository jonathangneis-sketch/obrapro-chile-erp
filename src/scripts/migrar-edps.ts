import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import { adminDb } from "../lib/firebaseAdmin";

/**
 * Migración: EstadoDePago legacy en `edps` → `estados_de_pago` (+ backfill CxC).
 *
 * ⚠️ POR DEFECTO NO ESCRIBE NADA. Corre en modo simulación y reporta qué haría.
 *
 *   npx tsx src/scripts/migrar-edps.ts            → simulación (seguro)
 *   npx tsx src/scripts/migrar-edps.ts --apply    → aplica los cambios
 *
 * ── Qué hace y qué NO hace ──────────────────────────────────────────────────
 * MIGRA: documentos de `proyectos/{id}/edps` que son del modelo `EstadoDePago`
 *        (@/types/finanzas) hacia `proyectos/{id}/estados_de_pago`.
 *
 * NO TOCA: documentos del Panel Maestro (modelo `EDP` de
 *        `presupuestoMaestroService`, con `partidas`/`numero`). Esos VIVEN en
 *        `edps` legítimamente y moverlos los dejaría invisibles para el panel.
 *
 * NO BORRA el original. Lo marca con `_migradoA` y `_migradoEn`. Un borrado es
 * irreversible y no hay nada que ganar haciéndolo en la misma pasada: si algo
 * sale mal, se necesita el original para reconstruir.
 *
 * ── Idempotencia ────────────────────────────────────────────────────────────
 * Dos decisiones para que correrlo dos veces NO duplique nada:
 *
 * 1. El EDP migrado CONSERVA SU ID en la colección destino. Si ya existe, se
 *    salta. (Conservar el id además preserva cualquier referencia externa.)
 *
 * 2. La Cuenta por Cobrar se crea con id determinístico `edp_{edpId}` en vez de
 *    `addDoc`. Esto es un cambio deliberado respecto de
 *    `FinanzasRepository.addCuentaPorCobrar`, que usa `addDoc` sin clave
 *    natural y por tanto NO es idempotente: reintentar el backfill con ese
 *    método duplicaría deuda por cobrar. Duplicar una CxC no es un error de
 *    datos, es una cobranza emitida dos veces al mandante.
 *
 * ── Qué NO resuelve ─────────────────────────────────────────────────────────
 * Si el diagnóstico confirma 0 EDP aprobados, este script no tendrá CxC que
 * crear: el problema no era de datos sino que la aprobación nunca funcionó
 * (`aprobarEDP` buscaba en otra colección). Eso ya se corrigió en el código;
 * los EDP futuros generarán su CxC por el camino normal.
 */

const APPLY = process.argv.includes("--apply");

/** Estados en los que un EDP ya es exigible y debería tener su CxC. */
const ESTADOS_COBRABLES = ["aprobado_mandante", "facturado", "pagado"];

function esModeloPanelMaestro(data: FirebaseFirestore.DocumentData): boolean {
  return "partidas" in data || "numero" in data;
}

function fmt(n: number): string {
  return formatCLPCanonical(n);
}

async function run() {
  console.log(
    APPLY
      ? "\n⚠️  MODO APLICAR — se escribirá en Firestore.\n"
      : "\n🔍 MODO SIMULACIÓN — no se escribirá nada. Usa --apply para ejecutar.\n",
  );

  const proyectosSnap = await adminDb().collection("proyectos").get();

  // CxC existentes indexadas por edpId, para no duplicar.
  const cxcSnap = await adminDb().collection("cuentas_por_cobrar").get();
  const cxcExistentes = new Set<string>();
  cxcSnap.forEach((d) => {
    const edpId = d.data().edpId as string | undefined;
    if (edpId) cxcExistentes.add(edpId);
  });
  console.log(`CxC existentes con edpId: ${cxcExistentes.size}\n`);

  let panelIntactos = 0;
  let migrados = 0;
  let yaEnDestino = 0;
  let cxcCreadas = 0;
  let cxcOmitidas = 0;
  let montoMigrado = 0;
  const problemas: string[] = [];

  for (const proyecto of proyectosSnap.docs) {
    const pid = proyecto.id;
    const orgIdProyecto = proyecto.data().organizationId as string | undefined;

    const legacySnap = await adminDb()
      .collection("proyectos")
      .doc(pid)
      .collection("edps")
      .get();

    for (const docSnap of legacySnap.docs) {
      const data = docSnap.data();

      if (esModeloPanelMaestro(data)) {
        panelIntactos++;
        continue;
      }

      // Ya migrado en una corrida anterior.
      if (data._migradoA) {
        yaEnDestino++;
        continue;
      }

      const destinoRef = adminDb()
        .collection("proyectos")
        .doc(pid)
        .collection("estados_de_pago")
        .doc(docSnap.id);

      const yaExiste = (await destinoRef.get()).exists;
      if (yaExiste) {
        yaEnDestino++;
        console.log(`  = ${pid}/${docSnap.id} ya existe en destino, se omite`);
        continue;
      }

      const estado = String(data.flujoEstado ?? "sin estado");
      const monto = Number(data.montoNetoCobrado ?? 0);
      const organizationId =
        (data.organizationId as string | undefined) ?? orgIdProyecto;

      if (!organizationId) {
        // Sin tenant no se puede migrar: la CxC quedaría huérfana y visible
        // para nadie (o peor, para todos). Se reporta y se salta.
        problemas.push(`${pid}/${docSnap.id}: sin organizationId, NO migrado`);
        continue;
      }

      console.log(
        `  → ${pid}/${docSnap.id} [${estado}] ${fmt(monto)}` +
          (APPLY ? "" : "  (simulado)"),
      );
      migrados++;
      montoMigrado += monto;

      if (APPLY) {
        const batch = adminDb().batch();
        batch.set(destinoRef, {
          ...data,
          organizationId,
          _migradoDesde: `proyectos/${pid}/edps/${docSnap.id}`,
          _migradoEn: new Date().toISOString(),
        });
        // El original NO se borra: se marca, para poder auditar y revertir.
        batch.update(docSnap.ref, {
          _migradoA: `proyectos/${pid}/estados_de_pago/${docSnap.id}`,
          _migradoEn: new Date().toISOString(),
        });
        await batch.commit();
      }

      // ── Backfill de Cuenta por Cobrar, solo si el EDP ya era exigible ──────
      if (!ESTADOS_COBRABLES.includes(estado)) continue;

      if (cxcExistentes.has(docSnap.id)) {
        cxcOmitidas++;
        console.log(`     · CxC ya existe para este EDP, no se duplica`);
        continue;
      }

      console.log(
        `     · CxC a crear: ${fmt(monto)}` + (APPLY ? "" : " (simulado)"),
      );
      cxcCreadas++;

      if (APPLY) {
        // Id determinístico → correr esto dos veces no crea dos cobranzas.
        await adminDb()
          .collection("cuentas_por_cobrar")
          .doc(`edp_${docSnap.id}`)
          .set(
            {
              organizationId,
              edpId: docSnap.id,
              proyectoId: pid,
              projectId: pid,
              mandanteId: data.mandanteId ?? pid,
              numeroEdp: data.numeroEdp ?? null,
              nombreCorto: data.nombreCorto ?? null,
              monto: Number(data.montoTotalCobrado ?? monto),
              montoNeto: monto,
              montoTotal: Number(data.montoTotalCobrado ?? monto),
              fechaEmisionCxC: new Date().toISOString().slice(0, 10),
              // Si el EDP ya estaba pagado, la CxC nace cobrada: crear deuda
              // que ya se pagó obligaría a cobrarla de nuevo.
              estadoCobranza: estado === "pagado" ? "cobrado" : "pendiente",
              _origen: "migracion-edps",
              _migradoEn: new Date().toISOString(),
            },
            { merge: true },
          );
        cxcExistentes.add(docSnap.id);
      }
    }
  }

  console.log("\n" + "=".repeat(60));
  console.log(APPLY ? "RESULTADO" : "SIMULACIÓN — nada de esto se escribió");
  console.log("=".repeat(60));
  console.log(`Panel Maestro intactos (correcto):  ${panelIntactos}`);
  console.log(
    `EDP migrados:                       ${migrados}  ${fmt(montoMigrado)}`,
  );
  console.log(`Ya estaban en destino:              ${yaEnDestino}`);
  console.log(`CxC creadas:                        ${cxcCreadas}`);
  console.log(`CxC omitidas (ya existían):         ${cxcOmitidas}`);

  if (problemas.length > 0) {
    console.log(`\n⚠️  Requieren revisión manual (${problemas.length}):`);
    problemas.forEach((p) => console.log(`   - ${p}`));
  }

  if (!APPLY) {
    console.log(
      "\nPara aplicar:  npx tsx src/scripts/migrar-edps.ts --apply\n",
    );
  }
}

run().catch((e) => {
  console.error("Falló la migración:", e);
  process.exitCode = 1;
});
