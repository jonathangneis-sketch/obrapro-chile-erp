/**
 * Crea (o devuelve) el proyecto que nace de una licitación ganada o de una
 * propuesta aceptada del CRM. Solo servidor (Admin SDK).
 *
 * Qué garantiza:
 *  - Idempotente: el proyecto tiene un id fijo derivado del origen
 *    (`idProyectoDesdeOrigen`) y todo se escribe en UNA transacción que primero
 *    lo busca. Dos clics, o dos personas a la vez, dan un solo proyecto.
 *  - Respeta el límite de proyectos del plan (`comprobarLimiteProyectos`, la
 *    misma regla de `POST /api/projects`). Un proyecto que ya existe se
 *    devuelve aunque el plan esté al tope.
 *  - Cliente del CRM: se busca por RUT o nombre SOLO dentro de la misma
 *    organización; si no existe se crea. Solo si quien llama tiene acceso al
 *    CRM (el Admin SDK se salta las reglas, así que el permiso se exige aquí).
 *  - El monto adjudicado queda como presupuesto de venta del proyecto
 *    (referencia; el presupuesto por partidas se arma después en el estudio).
 *  - Guarda el vínculo de origen (licitacionOrigenId / propuestaOrigenId /
 *    oportunidadOrigenId) para la trazabilidad.
 */
import { randomUUID } from "node:crypto";
import type { DocumentReference, DocumentSnapshot, Transaction } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { comprobarLimiteProyectos } from "@/lib/services/limiteProyectos";
import {
  buscarClienteCoincidente,
  idProyectoDesdeOrigen,
  rutParaGuardar,
  type TipoOrigenProyecto,
} from "@/lib/domain/proyectos/origenProyecto";
import { limpiarRut } from "@/lib/rut";
import { fechaISOChile } from "@/lib/utils/fechaChile";

export type LeerDoc = (ref: DocumentReference) => Promise<DocumentSnapshot>;

export interface EntradaProyectoDesdeOrigen {
  organizationId: string;
  uid: string;
  origen: { tipo: TipoOrigenProyecto; id: string };
  vinculos: { licitacionId?: string; propuestaId?: string; oportunidadId?: string };
  nombre: string;
  /** Monto adjudicado (CLP). */
  monto: number;
  cliente: { nombre?: string; rut?: string; clienteId?: string };
  /** true solo si el rol puede ver y escribir el CRM (SUPER_ADMIN, ADMIN, GERENTE_PROYECTO). */
  puedeUsarCRM: boolean;
  /** Id de un proyecto ya creado por el mismo origen con otro id (documentos antiguos). */
  buscarExistente?: (leer: LeerDoc) => Promise<string | undefined>;
  /** Escrituras extra que deben ir en la misma transacción (seguimiento, avisos al CRM…). */
  alCrear?: (tx: Transaction, ctx: { proyectoId: string; clienteId?: string; ahora: string }) => void;
}

export type ResultadoProyectoDesdeOrigen =
  | {
      ok: true;
      proyectoId: string;
      yaExistia: boolean;
      clienteId?: string;
      clienteCreado: boolean;
      avisos: string[];
    }
  | { ok: false; error: string; upgrade?: boolean };

const SIN_CRM =
  "El proyecto se creó sin enlazar un cliente del CRM porque tu rol no tiene acceso al CRM. Un administrador puede enlazarlo después.";

export async function crearProyectoDesdeOrigen(
  entrada: EntradaProyectoDesdeOrigen,
): Promise<ResultadoProyectoDesdeOrigen> {
  const db = adminDb();
  const { organizationId: orgId } = entrada;
  const proyectoId = idProyectoDesdeOrigen(orgId, entrada.origen.tipo, entrada.origen.id);
  const proyectoRef = db.collection("proyectos").doc(proyectoId);

  /** Id del proyecto ya creado por este origen (propio o antiguo), de la misma organización. */
  const buscarProyecto = async (leer: LeerDoc): Promise<string | undefined> => {
    const propio = await leer(proyectoRef);
    if (propio.exists && propio.data()?.organizationId === orgId) return proyectoId;
    const otroId = await entrada.buscarExistente?.(leer);
    if (otroId && typeof otroId === "string" && !otroId.includes("/")) {
      const otro = await leer(db.collection("proyectos").doc(otroId));
      if (otro.exists && otro.data()?.organizationId === orgId) return otroId;
    }
    return undefined;
  };

  const previo = await buscarProyecto((r) => r.get());
  if (previo) return { ok: true, proyectoId: previo, yaExistia: true, clienteCreado: false, avisos: [] };

  const limite = await comprobarLimiteProyectos(orgId);
  if (!limite.ok) return { ok: false, error: limite.error, upgrade: true };

  // ── Cliente del CRM (solo con acceso al CRM, siempre dentro de la organización) ──
  const avisos: string[] = [];
  let clienteId: string | undefined;
  let razonSocial = (entrada.cliente.nombre ?? "").trim().slice(0, 200);
  let clienteNuevo: { id: string; datos: Record<string, unknown> } | undefined;

  if (!entrada.puedeUsarCRM) {
    avisos.push(SIN_CRM);
  } else {
    if (entrada.cliente.clienteId && !entrada.cliente.clienteId.includes("/")) {
      const dado = await db.collection("crm_clientes").doc(entrada.cliente.clienteId).get();
      const d = dado.data();
      if (dado.exists && d?.organizationId === orgId && d.archivado !== true) {
        clienteId = dado.id;
        razonSocial = String(d.razonSocial ?? razonSocial);
      }
    }
    if (!clienteId && (razonSocial || limpiarRut(entrada.cliente.rut))) {
      const lista = await db.collection("crm_clientes").where("organizationId", "==", orgId).limit(5000).get();
      const clientes: Array<Record<string, unknown> & { id: string }> = lista.docs.map((d) => ({
        ...(d.data() as Record<string, unknown>),
        id: d.id,
      }));
      const coincide = buscarClienteCoincidente(clientes, { rut: entrada.cliente.rut, nombre: razonSocial });
      if (coincide) {
        clienteId = coincide.id;
        razonSocial = String(coincide.razonSocial ?? razonSocial);
      } else if (razonSocial) {
        const rut = rutParaGuardar(entrada.cliente.rut);
        if (limpiarRut(entrada.cliente.rut) && !rut) {
          avisos.push("El RUT del cliente no es válido: el cliente se creó en el CRM sin RUT. Complétalo después.");
        }
        const id = randomUUID();
        const ahoraMs = Date.now();
        clienteNuevo = {
          id,
          datos: {
            id,
            organizationId: orgId,
            razonSocial,
            rut,
            tipo: "Empresa",
            email: "",
            telefono: "",
            contactoPrincipal: "",
            comuna: "",
            notas: "Creado automáticamente al crear un proyecto desde una licitación o propuesta.",
            archivado: false,
            creadoEn: ahoraMs,
            actualizadoEn: ahoraMs,
          },
        };
        clienteId = id;
      }
    }
  }

  // ── Escritura atómica ──
  const ahora = new Date().toISOString();
  const monto = Number.isFinite(entrada.monto) && entrada.monto > 0 ? entrada.monto : 0;
  const enTx: { yaExistia?: string } = {};

  await db.runTransaction(async (tx) => {
    enTx.yaExistia = undefined;
    // Lecturas primero (regla de Firestore: ninguna lectura después de escribir).
    enTx.yaExistia = await buscarProyecto((r) => tx.get(r));
    if (enTx.yaExistia) return;

    if (clienteNuevo) tx.set(db.collection("crm_clientes").doc(clienteNuevo.id), clienteNuevo.datos);

    const { licitacionId, propuestaId, oportunidadId } = entrada.vinculos;
    tx.set(proyectoRef, {
      nombre: entrada.nombre,
      // Año en hora de Chile: el servidor corre en UTC y el 31-dic de noche ya sería el año siguiente.
      codigo: `P-${fechaISOChile().slice(0, 4)}-${proyectoId.slice(3, 8).toUpperCase()}`,
      estado: "ADJUDICADO",
      moneda: "CLP",
      presupuestoVenta: monto,
      costoDirectoEstimado: 0,
      ...(razonSocial ? { mandante: razonSocial } : {}),
      ...(clienteId ? { clienteId } : {}),
      organizationId: orgId,
      createdBy: entrada.uid,
      ...(licitacionId ? { licitacionOrigenId: licitacionId, origenLicitacionId: licitacionId } : {}),
      ...(propuestaId ? { propuestaOrigenId: propuestaId } : {}),
      ...(oportunidadId ? { oportunidadOrigenId: oportunidadId } : {}),
      origenProyecto: { tipo: entrada.origen.tipo, id: entrada.origen.id },
      creadoEn: ahora,
      actualizadoEn: ahora,
      fechaCreacion: ahora,
    });
    entrada.alCrear?.(tx, { proyectoId, clienteId, ahora });
  });

  if (enTx.yaExistia) {
    return { ok: true, proyectoId: enTx.yaExistia, yaExistia: true, clienteCreado: false, avisos: [] };
  }
  return { ok: true, proyectoId, yaExistia: false, clienteId, clienteCreado: !!clienteNuevo, avisos };
}
