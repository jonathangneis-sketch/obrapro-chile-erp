import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import { adminDb } from "../lib/firebaseAdmin";

/**
 * Diagnóstico de EDPs antes de decidir el backfill EDP → Cuentas por Cobrar.
 *
 * ⚠️ SOLO LECTURA. No escribe absolutamente nada. Se puede correr contra
 * producción sin riesgo.
 *
 * Uso:
 *   npx tsx src/scripts/diagnostico-edps.ts
 *
 * Nota: ni `tsx` ni `ts-node` están en devDependencies, así que `npx` los
 * descargará al vuelo (o instálalos con `npm i -D tsx`).
 *
 * ── Qué responde ────────────────────────────────────────────────────────────
 * 1. ¿Cuántos EDP hay en cada colección y en qué estado?
 * 2. Dentro de la colección `edps` (que mezclaba dos modelos), ¿cuáles son del
 *    Panel Maestro —que deben QUEDARSE— y cuáles son `EstadoDePago` legacy?
 * 3. ¿Cuánta plata hay en juego en cada grupo?
 * 4. ¿Cuántas Cuentas por Cobrar existen ya, y a qué EDP apuntan?
 *
 * La pregunta 4 es la decisiva y es la que faltaba: `addCuentaPorCobrar` usa
 * `addDoc` sin clave natural, o sea NO es idempotente. Si el backfill corre sin
 * saber qué CxC ya existen, duplicaría deuda por cobrar. Duplicar una CxC de
 * $180M no es un error de datos: es una cobranza que se emite dos veces.
 *
 * Hipótesis a confirmar: NINGÚN EDP llegó nunca a `aprobado_mandante`, porque
 * `aprobarEDP` buscaba en `estados_de_pago` mientras la vista escribía en
 * `edps`, y lanzaba "EDP no encontrado" antes de crear la CxC. Si es así, el
 * resultado esperado es: 0 aprobados y 0 CxC de origen EDP.
 */

/** Discrimina el modelo de un documento de la colección `edps`. */
function esModeloPanelMaestro(data: FirebaseFirestore.DocumentData): boolean {
  // `EDP` (presupuestoMaestroService) tiene `partidas` y `numero`.
  // `EstadoDePago` (@/types/finanzas) tiene `lineas` y `numeroEdp` — nunca esos dos.
  return "partidas" in data || "numero" in data;
}

function fmt(n: number): string {
  return formatCLPCanonical(n);
}

async function run() {
  console.log("Analizando colecciones de EDP (solo lectura)...\n");

  const proyectosSnap = await adminDb().collection("proyectos").get();
  console.log(`Proyectos encontrados: ${proyectosSnap.size}\n`);

  let totalPanel = 0;
  let totalLegacyEnEdps = 0;
  let totalCanonica = 0;
  let montoLegacy = 0;
  let montoCanonica = 0;

  const estadosPanel: Record<string, number> = {};
  const estadosLegacy: Record<string, number> = {};
  const estadosCanonica: Record<string, number> = {};

  /** EDP legacy que viven en `edps` y son candidatos reales a migrar. */
  const candidatosMigrar: {
    proyectoId: string;
    edpId: string;
    estado: string;
    monto: number;
  }[] = [];

  /** ids de EDP que están aprobados en cualquier colección (deberían tener CxC). */
  const edpsAprobados = new Set<string>();

  for (const proyecto of proyectosSnap.docs) {
    const pid = proyecto.id;

    // ── Colección `edps`: mezcla Panel Maestro + EstadoDePago legacy ─────────
    const legacySnap = await adminDb()
      .collection("proyectos")
      .doc(pid)
      .collection("edps")
      .get();

    legacySnap.forEach((doc) => {
      const data = doc.data();
      if (esModeloPanelMaestro(data)) {
        totalPanel++;
        const estado = String(data.estado ?? "sin estado");
        estadosPanel[estado] = (estadosPanel[estado] ?? 0) + 1;
      } else {
        totalLegacyEnEdps++;
        const estado = String(
          data.flujoEstado ?? data.estadoPago ?? "sin estado",
        );
        estadosLegacy[estado] = (estadosLegacy[estado] ?? 0) + 1;
        const monto = Number(
          data.montoNetoCobrado ?? data.montoTotalCobrado ?? 0,
        );
        montoLegacy += monto;
        candidatosMigrar.push({
          proyectoId: pid,
          edpId: doc.id,
          estado,
          monto,
        });
        if (
          estado === "aprobado_mandante" ||
          estado === "facturado" ||
          estado === "pagado"
        ) {
          edpsAprobados.add(doc.id);
        }
      }
    });

    // ── Colección canónica `estados_de_pago` ────────────────────────────────
    const canonicaSnap = await adminDb()
      .collection("proyectos")
      .doc(pid)
      .collection("estados_de_pago")
      .get();

    totalCanonica += canonicaSnap.size;
    canonicaSnap.forEach((doc) => {
      const data = doc.data();
      const estado = String(data.flujoEstado ?? "sin flujoEstado");
      estadosCanonica[estado] = (estadosCanonica[estado] ?? 0) + 1;
      montoCanonica += Number(data.montoNetoCobrado ?? 0);
      if (
        estado === "aprobado_mandante" ||
        estado === "facturado" ||
        estado === "pagado"
      ) {
        edpsAprobados.add(doc.id);
      }
    });
  }

  // ── Cuentas por Cobrar ya existentes (colección raíz, no por proyecto) ─────
  const cxcSnap = await adminDb().collection("cuentas_por_cobrar").get();
  const cxcPorEdp = new Map<string, number>();
  let cxcSinEdp = 0;
  let montoCxc = 0;

  cxcSnap.forEach((doc) => {
    const data = doc.data();
    montoCxc += Number(data.montoTotal ?? data.montoNeto ?? data.monto ?? 0);
    const edpId = data.edpId as string | undefined;
    if (edpId) {
      cxcPorEdp.set(edpId, (cxcPorEdp.get(edpId) ?? 0) + 1);
    } else {
      cxcSinEdp++;
    }
  });

  const cxcDuplicadas = [...cxcPorEdp.entries()].filter(([, n]) => n > 1);
  const aprobadosSinCxc = [...edpsAprobados].filter((id) => !cxcPorEdp.has(id));

  // ── Reporte ────────────────────────────────────────────────────────────────
  console.log("=".repeat(66));
  console.log(
    "COLECCIÓN `edps` (obsoleta para EstadoDePago, viva para el Panel)",
  );
  console.log("=".repeat(66));
  console.log(
    `\n[Panel Maestro] ${totalPanel} documentos — NO MIGRAR, se quedan aquí`,
  );
  if (totalPanel > 0) console.table(estadosPanel);

  console.log(
    `\n[EstadoDePago legacy] ${totalLegacyEnEdps} documentos — candidatos a migrar`,
  );
  console.log(`Monto involucrado: ${fmt(montoLegacy)}`);
  if (totalLegacyEnEdps > 0) console.table(estadosLegacy);

  console.log("\n" + "=".repeat(66));
  console.log("COLECCIÓN `estados_de_pago` (canónica)");
  console.log("=".repeat(66));
  console.log(`${totalCanonica} documentos — Monto: ${fmt(montoCanonica)}`);
  if (totalCanonica > 0) console.table(estadosCanonica);

  console.log("\n" + "=".repeat(66));
  console.log("CUENTAS POR COBRAR");
  console.log("=".repeat(66));
  console.log(`${cxcSnap.size} documentos — Monto: ${fmt(montoCxc)}`);
  console.log(
    `  con edpId: ${cxcPorEdp.size} · sin edpId (otros ingresos): ${cxcSinEdp}`,
  );

  console.log("\n" + "=".repeat(66));
  console.log("VEREDICTO");
  console.log("=".repeat(66));

  console.log(
    `\nEDP en estado aprobado/facturado/pagado: ${edpsAprobados.size}`,
  );
  if (edpsAprobados.size === 0) {
    console.log("  → CONFIRMA LA HIPÓTESIS: la aprobación nunca funcionó.");
    console.log(
      "    Un backfill filtrando por 'aprobado_mandante' NO encontraría nada.",
    );
  } else {
    console.log(
      `  → Hay ${edpsAprobados.size} EDP aprobados. La hipótesis NO se cumple:`,
    );
    console.log("    revisar cómo llegaron a ese estado antes de migrar.");
  }

  console.log(`\nEDP aprobados SIN su CxC: ${aprobadosSinCxc.length}`);
  if (aprobadosSinCxc.length > 0) {
    console.log(
      "  → Deuda por cobrar que el sistema no ve. Estos SÍ requieren backfill:",
    );
    aprobadosSinCxc.slice(0, 20).forEach((id) => console.log(`    - ${id}`));
    if (aprobadosSinCxc.length > 20) {
      console.log(`    ... y ${aprobadosSinCxc.length - 20} más`);
    }
  }

  console.log(
    `\nCxC DUPLICADAS (mismo edpId más de una vez): ${cxcDuplicadas.length}`,
  );
  if (cxcDuplicadas.length > 0) {
    console.log(
      "  → ⚠️ Cobranza emitida más de una vez. Revisar ANTES de cualquier backfill,",
    );
    console.log(
      "    porque `addCuentaPorCobrar` usa addDoc y no es idempotente:",
    );
    cxcDuplicadas
      .slice(0, 20)
      .forEach(([id, n]) => console.log(`    - edpId ${id}: ${n} CxC`));
  }

  if (totalLegacyEnEdps > 0) {
    console.log(
      `\nDetalle de candidatos a migrar (primeros 20 de ${candidatosMigrar.length}):`,
    );
    console.table(
      candidatosMigrar.slice(0, 20).map((c) => ({
        proyecto: c.proyectoId,
        edp: c.edpId,
        estado: c.estado,
        monto: fmt(c.monto),
      })),
    );
  }

  console.log("\n(Este script no escribió nada.)\n");
}

run().catch((e) => {
  console.error("Falló el diagnóstico:", e);
  process.exitCode = 1;
});
