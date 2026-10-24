import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import { adminDb } from "../lib/firebaseAdmin";

/**
 * Backfill: `ocId` en gastos históricos (`proyectos/{id}/gastos`).
 *
 * ⚠️ POR DEFECTO NO ESCRIBE NADA. Corre en modo simulación y reporta qué haría.
 *
 *   npx tsx src/scripts/backfill-gastos-ocid.ts            → simulación (seguro)
 *   npx tsx src/scripts/backfill-gastos-ocid.ts --apply    → aplica los cambios
 *
 * ── Por qué existe ──────────────────────────────────────────────────────────
 * El costo incurrido de obra sumaba dos veces el mismo material: una por el
 * consumo de bodega imputado a la partida (`costoIncurridoTotal`) y otra por la
 * factura de ESE MISMO material (`gasto.montoNeto`). `calcularResumenCostos`
 * ya distingue ambos casos con el campo `ocId`: una factura CON `ocId` no se
 * vuelve a sumar (su costo entró por bodega); una factura SIN `ocId` sí suma
 * (servicios, subcontratos, fletes, permisos: no entran por bodega).
 *
 * Los gastos anteriores al campo no tienen `ocId`, así que hoy TODOS se tratan
 * como "sin OC" y el doble conteo persiste en los números históricos. Este
 * script intenta reconstruir el vínculo.
 *
 * ── Asimetría de riesgo (regla dura del script) ─────────────────────────────
 * NO marcar una factura que sí venía de OC → se sobre-reporta el costo. Malo,
 * pero visible y conservador: la obra se ve más cara de lo que es.
 *
 * Marcar mal una factura que NO venía de esa OC → ese costo DESAPARECE del
 * incurrido. Una obra con pérdida se ve rentable y nadie se entera hasta el
 * cierre. Es estrictamente peor.
 *
 * Por eso: ante cualquier ambigüedad el script NO escribe. Reporta el caso
 * para revisión manual y sigue. Un falso negativo se corrige después; un falso
 * positivo se descubre tarde y mal.
 *
 * ── Criterio de match ───────────────────────────────────────────────────────
 * 1. Misma obra: la OC debe ser del mismo `proyectoId` que el gasto.
 * 2. Mismo proveedor: RUT del gasto (`rutProveedor`) == RUT del proveedor de la
 *    OC, resuelto vía `organizaciones/{orgId}/proveedores/{proveedorId}` porque
 *    `OrdenCompra` solo guarda `proveedorId` y `proveedorNombre` (el nombre
 *    desnormalizado no sirve para cruzar: "Sodimac S.A." vs "SODIMAC SA").
 *    Ambos RUT se normalizan (sin puntos, sin guion, k minúscula).
 * 3. Mismo monto: neto del gasto ≈ subtotal de la OC, o total ≈ total.
 *    Tolerancia: el mayor entre $1.000 y 0,5 % (redondeos de IVA y descuentos).
 * 4. Estado de la OC facturable: APROBADA / ENVIADA / RECEPCIONADA_PARCIAL /
 *    RECEPCIONADA. Una OC ANULADA nunca movió bodega, así que su factura debe
 *    seguir sumando como gasto independiente.
 * 5. La OC no debe estar ya tomada por otro gasto (`ocId` existente).
 *
 * Solo se escribe cuando el match es 1:1 en AMBAS direcciones: exactamente una
 * OC calza con el gasto Y esa OC no calza con ningún otro gasto. Dos facturas
 * del mismo proveedor por el mismo monto contra una sola OC es el caso
 * peligroso: elegir una al azar borraría el costo de la otra.
 *
 * NOTA: una factura parcial (entrega parcial de una OC grande) no calzará por
 * monto y quedará en "sin match". Es el resultado correcto para este script:
 * mejor dejarla sumando que adivinar.
 */

const APPLY = process.argv.includes("--apply");

/** Ver regla 4: estados en los que la OC ya pudo mover material a bodega. */
const ESTADOS_OC_FACTURABLES = new Set([
  "APROBADA",
  "ENVIADA",
  "RECEPCIONADA_PARCIAL",
  "RECEPCIONADA",
]);

const TOLERANCIA_ABSOLUTA = 1000;
const TOLERANCIA_RELATIVA = 0.005;

interface OcCandidata {
  id: string;
  numero: string;
  proyectoId: string;
  organizationId: string;
  proveedorId: string;
  proveedorNombre: string;
  subtotal: number;
  total: number;
  estado: string;
  rutProveedor: string | null;
}

interface GastoPendiente {
  id: string;
  proyectoId: string;
  path: string;
  numeroDocumento: string;
  razonSocial: string;
  rutNormalizado: string;
  montoNeto: number;
  montoTotal: number;
}

function fmt(n: number): string {
  return formatCLPCanonical(n);
}

/** "76.123.456-K" → "76123456k". Sin esto el cruce falla por formato. */
function normalizarRut(rut: unknown): string {
  if (typeof rut !== "string") return "";
  return rut.replace(/[^0-9kK]/g, "").toLowerCase();
}

function montosCalzan(a: number, b: number): boolean {
  if (a <= 0 || b <= 0) return false;
  const tolerancia = Math.max(
    TOLERANCIA_ABSOLUTA,
    Math.max(a, b) * TOLERANCIA_RELATIVA,
  );
  return Math.abs(a - b) <= tolerancia;
}

function num(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}

/**
 * RUT del proveedor de cada OC. Se cachea por (orgId, proveedorId) porque una
 * obra concentra muchas OC en pocos proveedores y cada lectura es una llamada.
 */
async function construirCacheRutProveedores(
  claves: Set<string>,
): Promise<Map<string, string>> {
  const cache = new Map<string, string>();
  for (const clave of claves) {
    const [orgId, proveedorId] = clave.split("|");
    if (!orgId || !proveedorId) continue;
    const snap = await adminDb()
      .collection("organizaciones")
      .doc(orgId)
      .collection("proveedores")
      .doc(proveedorId)
      .get();
    const rut = normalizarRut(snap.data()?.rut);
    if (rut) cache.set(clave, rut);
  }
  return cache;
}

async function run() {
  const db = adminDb();
  console.log(`Proyecto Firebase: ${process.env.FIREBASE_PROJECT_ID}`);

  console.log(
    APPLY
      ? "\n⚠️  MODO APLICAR — se escribirá `ocId` en los gastos con match único.\n"
      : "\n🔍 MODO SIMULACIÓN — no se escribirá nada. Usa --apply para ejecutar.\n",
  );

  // ── 1. Órdenes de compra ────────────────────────────────────────────────────
  const ocSnap = await db.collection("ordenes_compra").get();
  console.log(`OC brutas en la colección: ${ocSnap.size}`);
  const ocsPorProyecto = new Map<string, OcCandidata[]>();
  const clavesProveedor = new Set<string>();
  const ocsCrudas: OcCandidata[] = [];

  for (const d of ocSnap.docs) {
    const data = d.data();
    const estado = str(data.estado);
    if (!ESTADOS_OC_FACTURABLES.has(estado)) continue;
    const proyectoId = str(data.proyectoId);
    const organizationId = str(data.organizationId);
    const proveedorId = str(data.proveedorId);
    if (!proyectoId || !organizationId || !proveedorId) continue;

    clavesProveedor.add(`${organizationId}|${proveedorId}`);
    ocsCrudas.push({
      id: d.id,
      numero: str(data.numero) || d.id,
      proyectoId,
      organizationId,
      proveedorId,
      proveedorNombre: str(data.proveedorNombre),
      subtotal: num(data.subtotal),
      total: num(data.total),
      estado,
      rutProveedor: null,
    });
  }

  const rutPorProveedor = await construirCacheRutProveedores(clavesProveedor);
  let ocsSinRut = 0;
  for (const oc of ocsCrudas) {
    const rut =
      rutPorProveedor.get(`${oc.organizationId}|${oc.proveedorId}`) ?? null;
    if (!rut) ocsSinRut++;
    oc.rutProveedor = rut;
    const lista = ocsPorProyecto.get(oc.proyectoId) ?? [];
    lista.push(oc);
    ocsPorProyecto.set(oc.proyectoId, lista);
  }

  console.log(`OC facturables cargadas:            ${ocsCrudas.length}`);
  console.log(
    `  · sin RUT de proveedor resoluble: ${ocsSinRut} (no cruzables)`,
  );

  // ── 2. Gastos ───────────────────────────────────────────────────────────────
  const proyectosSnap = await adminDb().collection("proyectos").get();
  const pendientes: GastoPendiente[] = [];
  const ocsYaTomadas = new Set<string>();
  let gastosTotales = 0;
  let yaVinculados = 0;
  let sinRut = 0;
  let montoSinRut = 0;

  for (const proyecto of proyectosSnap.docs) {
    const pid = proyecto.id;
    const gastosSnap = await adminDb()
      .collection("proyectos")
      .doc(pid)
      .collection("gastos")
      .get();

    for (const g of gastosSnap.docs) {
      gastosTotales++;
      const data = g.data();
      const ocIdActual = str(data.ocId);
      if (ocIdActual) {
        // Ya vinculado: no se toca (el script es idempotente) y su OC queda
        // reservada, para no asignarla también a otro gasto.
        yaVinculados++;
        ocsYaTomadas.add(ocIdActual);
        continue;
      }

      const rutNormalizado = normalizarRut(data.rutProveedor);
      const montoNeto = num(data.montoNeto);
      if (!rutNormalizado) {
        sinRut++;
        montoSinRut += montoNeto;
        continue;
      }

      pendientes.push({
        id: g.id,
        proyectoId: pid,
        path: `proyectos/${pid}/gastos/${g.id}`,
        numeroDocumento: String(data.numeroDocumento ?? "s/n"),
        razonSocial: str(data.razonSocial),
        rutNormalizado,
        montoNeto,
        montoTotal: num(data.montoTotal),
      });
    }
  }

  // ── 3. Candidatos por gasto ─────────────────────────────────────────────────
  const candidatosPorGasto = new Map<string, OcCandidata[]>();
  /** Cuántos gastos apuntan a cada OC como su ÚNICO candidato (ver regla 1:1). */
  const gastosPorOcUnica = new Map<string, number>();

  for (const gasto of pendientes) {
    const candidatas = (ocsPorProyecto.get(gasto.proyectoId) ?? []).filter(
      (oc) =>
        !ocsYaTomadas.has(oc.id) &&
        oc.rutProveedor === gasto.rutNormalizado &&
        (montosCalzan(gasto.montoNeto, oc.subtotal) ||
          montosCalzan(gasto.montoTotal, oc.total)),
    );
    candidatosPorGasto.set(gasto.id, candidatas);
    if (candidatas.length === 1) {
      const ocId = candidatas[0].id;
      gastosPorOcUnica.set(ocId, (gastosPorOcUnica.get(ocId) ?? 0) + 1);
    }
  }

  // ── 4. Clasificar y (opcionalmente) escribir ────────────────────────────────
  let nUnicos = 0;
  let montoUnicos = 0;
  let nAmbiguos = 0;
  let montoAmbiguos = 0;
  let nSinMatch = 0;
  let montoSinMatch = 0;
  const ambiguos: string[] = [];

  for (const gasto of pendientes) {
    const candidatas = candidatosPorGasto.get(gasto.id) ?? [];
    const etiqueta = `${gasto.path} [doc ${gasto.numeroDocumento} · ${gasto.razonSocial}] ${fmt(gasto.montoNeto)}`;

    if (candidatas.length === 0) {
      nSinMatch++;
      montoSinMatch += gasto.montoNeto;
      continue;
    }

    // Ambigüedad directa: varias OC calzan con esta factura.
    if (candidatas.length > 1) {
      nAmbiguos++;
      montoAmbiguos += gasto.montoNeto;
      ambiguos.push(
        `${etiqueta}\n      calzan ${candidatas.length} OC: ` +
          candidatas.map((c) => `${c.numero} (${fmt(c.total)})`).join(", "),
      );
      continue;
    }

    const oc = candidatas[0];

    // Ambigüedad inversa: esta OC es también el único candidato de otro gasto.
    // Asignarla a ambos haría desaparecer los dos costos; a uno solo, elegido
    // arbitrariamente, haría desaparecer el que no correspondía.
    if ((gastosPorOcUnica.get(oc.id) ?? 0) > 1) {
      nAmbiguos++;
      montoAmbiguos += gasto.montoNeto;
      ambiguos.push(
        `${etiqueta}\n      la OC ${oc.numero} calza con ${gastosPorOcUnica.get(oc.id)} facturas distintas`,
      );
      continue;
    }

    nUnicos++;
    montoUnicos += gasto.montoNeto;
    console.log(
      `  → ${etiqueta}  ⇒ OC ${oc.numero} [${oc.estado}]` +
        (APPLY ? "" : "  (simulado)"),
    );

    if (APPLY) {
      await adminDb()
        .collection("proyectos")
        .doc(gasto.proyectoId)
        .collection("gastos")
        .doc(gasto.id)
        .update({
          ocId: oc.id,
          _ocIdBackfill: {
            criterio: "rut+monto",
            ocNumero: oc.numero,
            aplicadoEn: new Date().toISOString(),
          },
        });
      ocsYaTomadas.add(oc.id);
    }
  }

  // ── 5. Reporte ──────────────────────────────────────────────────────────────
  console.log("\n" + "=".repeat(64));
  console.log(APPLY ? "RESULTADO" : "SIMULACIÓN — nada de esto se escribió");
  console.log("=".repeat(64));
  console.log(`Gastos revisados:                   ${gastosTotales}`);
  console.log(`Ya tenían ocId (intactos):          ${yaVinculados}`);
  console.log(
    `Sin RUT de proveedor (no cruzable): ${sinRut}  ${fmt(montoSinRut)}`,
  );
  console.log("");
  console.log(
    `✅ Match único (se vincula):        ${nUnicos}  ${fmt(montoUnicos)}`,
  );
  console.log(
    `⚠️  Match ambiguo (NO se toca):      ${nAmbiguos}  ${fmt(montoAmbiguos)}`,
  );
  console.log(
    `○  Sin match (gasto sin OC real):   ${nSinMatch}  ${fmt(montoSinMatch)}`,
  );
  console.log("");
  console.log(
    `Impacto en el incurrido: dejará de contarse dos veces ${fmt(montoUnicos)}.`,
  );
  console.log(
    `Doble conteo aún pendiente de revisión manual: hasta ${fmt(montoAmbiguos)}.`,
  );

  if (ambiguos.length > 0) {
    console.log(`\n⚠️  Requieren revisión manual (${ambiguos.length}):`);
    ambiguos.forEach((a) => console.log(`   - ${a}`));
    console.log(
      "\n   Vincúlalos a mano desde Control de Gastos. El script NO adivina:\n" +
        "   marcar la OC equivocada borra ese costo de la obra.",
    );
  }

  if (!APPLY) {
    console.log(
      "\nPara aplicar:  npx tsx src/scripts/backfill-gastos-ocid.ts --apply\n",
    );
  }
}

run().catch((e) => {
  console.error("Falló el backfill de ocId:", e);
  process.exitCode = 1;
});
