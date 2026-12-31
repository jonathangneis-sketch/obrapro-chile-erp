import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { denyIfSinEscritura } from "@/lib/auth/apiAuth";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import {
  calcularAvancePctDesdeMetrado,
  calcularDeltasAvanceParteDiario,
  cantidadEjecutadaBase,
} from "@/lib/domain/obra/avanceParteDiario";
import { fechaHoyChile } from "@/lib/domain/hr/asistenciaHoy";
import {
  horasPerdidasRegistradas,
  type DatosOperativosRdo,
} from "@/lib/domain/obra/parteDiario";

export const runtime = "nodejs";

interface AvancePayload {
  partidaId: string;
  nombre: string;
  unidad: string;
  cantidadHoy: number;
}

interface ParteDiarioPayload {
  /** Ausente: quien guarda no ve la dotación (plan); se conserva la guardada. */
  asistencia?: Array<Record<string, unknown>>;
  avance: AvancePayload[];
  operativo: DatosOperativosRdo;
  paralizacion: { horasPerdidas: number | null; causa: string | null };
  clima: {
    condicion: string | null;
    fotosUrls?: string[];
    fotos?: Array<Record<string, unknown>>;
    novedades: Array<Record<string, unknown>>;
  };
}

function validarPayload(value: unknown): ParteDiarioPayload | null {
  if (!value || typeof value !== "object") return null;
  const body = value as Record<string, unknown>;
  const { asistencia } = body;
  if (
    (asistencia !== undefined && !Array.isArray(asistencia)) ||
    (Array.isArray(asistencia) && asistencia.length > 500) ||
    !Array.isArray(body.avance) ||
    body.avance.length > 200 ||
    !body.clima ||
    typeof body.clima !== "object"
  )
    return null;
  const clima = body.clima as Record<string, unknown>;
  const operativoBody = body.operativo;
  if (
    operativoBody !== undefined &&
    (!operativoBody ||
      typeof operativoBody !== "object" ||
      Array.isArray(operativoBody))
  )
    return null;
  const operativo = {} as DatosOperativosRdo;
  const camposOperativos: (keyof DatosOperativosRdo)[] = [
    "horaInicio",
    "horaTermino",
    "condicionManana",
    "condicionTarde",
    "horasPerdidas",
    "causaParalizacion",
    "actividades",
    "frentes",
    "restricciones",
    "maquinaria",
    "materiales",
    "subcontratos",
    "charlaSeguridad",
    "asistentesCharla",
    "incidentes",
    "visitasInstrucciones",
    "observaciones",
  ];
  for (const campo of camposOperativos) {
    const valor =
      (operativoBody as Record<string, unknown> | undefined)?.[campo] ?? "";
    if (typeof valor !== "string" || valor.length > 5000) return null;
    operativo[campo] = valor;
  }
  let horasPerdidas: number | null;
  try {
    horasPerdidas = horasPerdidasRegistradas(operativo.horasPerdidas);
  } catch {
    return null;
  }
  if (
    Array.isArray(asistencia) &&
    asistencia.some((item) => {
      if (!item || typeof item !== "object") return true;
      const trabajador = item as Record<string, unknown>;
      return (
        typeof trabajador.trabajadorId !== "string" ||
        trabajador.trabajadorId.length > 128 ||
        typeof trabajador.nombre !== "string" ||
        trabajador.nombre.length > 200 ||
        typeof trabajador.rut !== "string" ||
        trabajador.rut.length > 20 ||
        typeof trabajador.cargo !== "string" ||
        trabajador.cargo.length > 120 ||
        !["sin_registro", "presente", "ausente", "licencia"].includes(
          String(trabajador.estado),
        )
      );
    })
  )
    return null;
  if (
    Array.isArray(clima.fotos) &&
    clima.fotos.some((item) => {
      if (!item || typeof item !== "object") return true;
      const foto = item as Record<string, unknown>;
      return (
        typeof foto.ruta !== "string" ||
        typeof foto.leyenda !== "string" ||
        typeof foto.tomadaEn !== "string" ||
        !Number.isFinite(foto.bytes) ||
        Number(foto.bytes) < 0 ||
        Number(foto.bytes) > 1_000_000 ||
        !(
          foto.ancho === null ||
          (Number.isFinite(foto.ancho) &&
            Number(foto.ancho) >= 0 &&
            Number(foto.ancho) <= 1920)
        ) ||
        !(
          foto.alto === null ||
          (Number.isFinite(foto.alto) &&
            Number(foto.alto) >= 0 &&
            Number(foto.alto) <= 1920)
        )
      );
    })
  )
    return null;

  if (
    !(clima.condicion === null || typeof clima.condicion === "string") ||
    (clima.fotosUrls !== undefined &&
      (!Array.isArray(clima.fotosUrls) ||
        clima.fotosUrls.length > 30 ||
        !clima.fotosUrls.every((url) => typeof url === "string"))) ||
    (clima.fotos !== undefined &&
      (!Array.isArray(clima.fotos) || clima.fotos.length > 30)) ||
    !Array.isArray(clima.novedades) ||
    clima.novedades.length > 200 ||
    clima.novedades.some(
      (item) =>
        !item ||
        typeof item !== "object" ||
        typeof (item as Record<string, unknown>).id !== "string" ||
        typeof (item as Record<string, unknown>).texto !== "string" ||
        String((item as Record<string, unknown>).texto).length > 2000 ||
        !["info", "alerta", "incidente"].includes(
          String((item as Record<string, unknown>).tipo),
        ) ||
        typeof (item as Record<string, unknown>).hora !== "string",
    )
  )
    return null;

  const avance: AvancePayload[] = [];
  for (const item of body.avance) {
    if (!item || typeof item !== "object") return null;
    const linea = item as Record<string, unknown>;
    if (
      typeof linea.partidaId !== "string" ||
      !linea.partidaId.trim() ||
      typeof linea.nombre !== "string" ||
      typeof linea.unidad !== "string" ||
      typeof linea.cantidadHoy !== "number" ||
      !Number.isFinite(linea.cantidadHoy) ||
      linea.cantidadHoy < 0
    )
      return null;
    avance.push({
      partidaId: linea.partidaId.trim(),
      nombre: linea.nombre,
      unidad: linea.unidad,
      cantidadHoy: linea.cantidadHoy,
    });
  }

  return {
    ...(Array.isArray(asistencia)
      ? {
          asistencia: asistencia.map((item) => {
            const a = item as Record<string, unknown>;
            return {
              trabajadorId: a.trabajadorId,
              nombre: a.nombre,
              rut: a.rut,
              cargo: a.cargo,
              estado: a.estado,
            };
          }),
        }
      : {}),
    avance,
    operativo,
    paralizacion: {
      horasPerdidas,
      causa: operativo.causaParalizacion.trim() || null,
    },
    clima: {
      condicion: clima.condicion as string | null,
      ...(Array.isArray(clima.fotosUrls)
        ? { fotosUrls: clima.fotosUrls as string[] }
        : {}),
      ...(Array.isArray(clima.fotos)
        ? {
            fotos: clima.fotos.flatMap((item) => {
              if (!item || typeof item !== "object") return [];
              const foto = item as Record<string, unknown>;
              if (
                typeof foto.ruta !== "string" ||
                typeof foto.leyenda !== "string" ||
                typeof foto.tomadaEn !== "string" ||
                !Number.isFinite(foto.bytes) ||
                !(foto.ancho === null || Number.isFinite(foto.ancho)) ||
                !(foto.alto === null || Number.isFinite(foto.alto))
              )
                return [];
              return [
                {
                  ruta: foto.ruta,
                  leyenda: foto.leyenda.slice(0, 200),
                  tomadaEn: foto.tomadaEn,
                  bytes: foto.bytes,
                  ancho: foto.ancho,
                  alto: foto.alto,
                },
              ];
            }),
          }
        : {}),
      novedades: clima.novedades.map((item) => {
        const n = item as Record<string, unknown>;
        return { id: n.id, texto: n.texto, tipo: n.tipo, hora: n.hora };
      }),
    },
  };
}

function fechaValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const [year, month, day] = fecha.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string; fecha: string }> },
) {
  const auth = await verificarSesionStaff(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { sesion } = auth;
  const forbidden = denyIfSinEscritura(sesion, "control_obra");
  if (forbidden) return forbidden;

  const { id: proyectoId, fecha } = await context.params;
  if (!proyectoId || !fechaValida(fecha) || fecha > fechaHoyChile()) {
    return NextResponse.json(
      { error: "Proyecto o fecha inválidos." },
      { status: 400 },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido." }, { status: 400 });
  }
  const payload = validarPayload(rawBody);
  if (!payload) {
    return NextResponse.json(
      { error: "Los datos del parte no son válidos." },
      { status: 400 },
    );
  }
  const rutaEsperada = `obras/${sesion.organizationId}/${proyectoId}/parte-diario/${fecha}/`;
  if (
    payload.clima.fotos?.some(
      (foto) =>
        typeof foto.ruta !== "string" ||
        !foto.ruta.startsWith(rutaEsperada) ||
        foto.ruta.includes(".."),
    )
  ) {
    return NextResponse.json(
      { error: "La ruta de una fotografía no corresponde a este parte." },
      { status: 400 },
    );
  }

  try {
    const db = adminDb();
    const [authUser, perfil] = await Promise.all([
      adminAuth().getUser(sesion.uid),
      db.collection("usuarios").doc(sesion.uid).get(),
    ]);
    const perfilData = perfil.data() ?? {};
    const creadorNombre =
      authUser.displayName?.trim() ||
      (typeof perfilData.nombreCompleto === "string"
        ? perfilData.nombreCompleto
        : typeof perfilData.nombre === "string"
          ? perfilData.nombre
          : "");
    if (!creadorNombre)
      return NextResponse.json(
        { error: "Completa tu nombre en el perfil antes de guardar el parte." },
        { status: 422 },
      );
    const creadorRut = typeof perfilData.rut === "string" ? perfilData.rut : "";
    const creadorCargo =
      typeof perfilData.cargo === "string"
        ? perfilData.cargo
        : typeof perfilData.cargoId === "string"
          ? perfilData.cargoId
          : "";
    const proyectoSnap = await db.collection("proyectos").doc(proyectoId).get();
    if (
      !proyectoSnap.exists ||
      proyectoSnap.data()?.organizationId !== sesion.organizationId
    ) {
      return NextResponse.json(
        { error: "Proyecto no encontrado." },
        { status: 404 },
      );
    }

    const parteRef = db
      .collection("proyectos")
      .doc(proyectoId)
      .collection("partes_diarios")
      .doc(fecha);
    const resultado = await db.runTransaction(async (tx) => {
      const parteSnap = await tx.get(parteRef);
      const anterior = parteSnap.data();
      if (anterior?.estado === "cerrado") {
        return {
          ok: false as const,
          status: 409,
          error: "El parte está cerrado y no se puede editar.",
        };
      }

      const avanceAnterior = Array.isArray(anterior?.avance)
        ? (anterior.avance as Array<{ partidaId: string; cantidadHoy: number }>)
        : [];
      const deltas = calcularDeltasAvanceParteDiario(
        avanceAnterior,
        payload.avance,
      );
      const refsPartidas = deltas.map(({ partidaId }) =>
        db
          .collection("proyectos")
          .doc(proyectoId)
          .collection("presupuesto_partidas")
          .doc(partidaId),
      );
      const snapshotsPartidas = await Promise.all(
        refsPartidas.map((ref) => tx.get(ref)),
      );
      // Una partida borrada del presupuesto no se vuelve a crear como documento
      // «fantasma». Si el parte le quitaba avance, ya no hay acumulado que
      // ajustar y se omite; si le suma avance, se rechaza con un motivo claro.
      const indiceBorradaConAvance = deltas.findIndex(
        (d, index) => !snapshotsPartidas[index].exists && d.delta > 1e-9,
      );
      if (indiceBorradaConAvance >= 0) {
        return {
          ok: false as const,
          status: 409,
          error: `La partida ${deltas[indiceBorradaConAvance].partidaId} ya no existe en el presupuesto. Quítala del parte antes de guardar.`,
        };
      }
      const nuevasCantidades = snapshotsPartidas.map((snap, index) => {
        if (!snap.exists) return 0;
        // Con avance puesto a mano y sin cantidad, parte de su equivalente: nunca de cero.
        return cantidadEjecutadaBase(snap.data() ?? {}) + deltas[index].delta;
      });
      const indiceNegativo = nuevasCantidades.findIndex(
        (cantidad) => cantidad < -1e-9,
      );
      if (indiceNegativo >= 0) {
        return {
          ok: false as const,
          status: 409,
          error: `El ajuste dejaría negativo el acumulado de la partida ${deltas[indiceNegativo].partidaId}. Revisa el diagnóstico de avance antes de continuar.`,
        };
      }

      const ahora = FieldValue.serverTimestamp();
      tx.set(
        parteRef,
        {
          ...payload,
          // Sin asistencia en el envío nunca se borra la guardada; un parte
          // nuevo queda con la lista vacía que esperan el cierre y el PDF.
          asistencia:
            payload.asistencia ??
            (Array.isArray(anterior?.asistencia) ? anterior.asistencia : []),
          fecha,
          proyectoId,
          organizationId: sesion.organizationId,
          creadoEn: anterior?.creadoEn ?? anterior?.createdAt ?? ahora,
          creadoPor: anterior?.creadoPor ?? anterior?.createdBy ?? sesion.uid,
          creadoPorNombre: anterior
            ? (anterior.creadoPorNombre ?? "Sin registro")
            : creadorNombre,
          creadoPorRut: anterior ? (anterior.creadoPorRut ?? "") : creadorRut,
          creadoPorCargo: anterior
            ? (anterior.creadoPorCargo ?? "")
            : creadorCargo,
          actualizadoEn: ahora,
          actualizadoPor: sesion.uid,
          // Mantener los campos históricos sin reescribirlos.
          ...(anterior?.createdAt
            ? { createdAt: anterior.createdAt }
            : { createdAt: ahora }),
          ...(anterior?.createdBy
            ? { createdBy: anterior.createdBy }
            : { createdBy: sesion.uid }),
          updatedAt: ahora,
        },
        { merge: true },
      );

      deltas.forEach((_, index) => {
        if (!snapshotsPartidas[index].exists) return;
        const cantidadEjecutada =
          Math.abs(nuevasCantidades[index]) < 1e-9
            ? 0
            : nuevasCantidades[index];
        /**
         * `cantidadEjecutada` es el datum primario del parte diario y lo leen
         * EDP y el reporte semanal. `avancePct` es su derivado —EVM y la curva
         * S lo usan— y antes nadie lo actualizaba al guardar el parte: una obra
         * con avance real aparecía en 0 % en el tablero. Se sincroniza en la
         * misma transacción y solo si la partida tiene cantidad de contrato.
         */
        const cantidadContrato = snapshotsPartidas[index].data()?.cantidad;
        const avancePct = calcularAvancePctDesdeMetrado(
          cantidadEjecutada,
          typeof cantidadContrato === "number"
            ? cantidadContrato
            : Number.NaN,
        );
        tx.set(
          refsPartidas[index],
          {
            cantidadEjecutada,
            ...(avancePct === null ? {} : { avancePct }),
            _ts: ahora,
          },
          { merge: true },
        );
      });
      return { ok: true as const };
    });

    if (!resultado.ok) {
      return NextResponse.json(
        { error: resultado.error },
        { status: resultado.status },
      );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[api/proyectos/partes-diarios PUT] Error:", error);
    return NextResponse.json(
      { error: "No se pudo guardar el parte diario." },
      { status: 500 },
    );
  }
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; fecha: string }> },
) {
  const auth = await verificarSesionStaff(request);
  if (!auth.ok)
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { id: proyectoId, fecha } = await context.params;
  if (!proyectoId || !fechaValida(fecha) || fecha > fechaHoyChile()) {
    return NextResponse.json(
      { error: "Proyecto o fecha inválidos." },
      { status: 400 },
    );
  }
  try {
    const db = adminDb();
    const proyecto = await db.collection("proyectos").doc(proyectoId).get();
    if (
      !proyecto.exists ||
      proyecto.data()?.organizationId !== auth.sesion.organizationId
    ) {
      return NextResponse.json(
        { error: "Proyecto no encontrado." },
        { status: 404 },
      );
    }
    const parte = await db
      .collection("proyectos")
      .doc(proyectoId)
      .collection("partes_diarios")
      .doc(fecha)
      .get();
    if (!parte.exists) return NextResponse.json({ parte: null });
    return NextResponse.json({ parte: parte.data() });
  } catch (error) {
    console.error("[api/proyectos/partes-diarios GET] Error:", error);
    return NextResponse.json(
      { error: "No se pudo cargar el parte diario." },
      { status: 500 },
    );
  }
}
