/**
 * GET /api/rrhh/ley-karin
 *
 * Bandeja de denuncias Ley Karín (Ley 21.643) para quien instruye el caso.
 *
 * Hasta ahora existía el canal para DENUNCIAR (portal del trabajador, canal
 * público y pantalla interna) y el motor de plazos (`plazosLeyKarin`), pero
 * ninguna pantalla leía la colección: `denuncias_karin` está cerrada a los
 * clientes en firestore.rules, así que la empresa recibía denuncias que nadie
 * podía ver ni instruir, y los plazos de 3 y 30 días hábiles corrían a ciegas.
 *
 * Confidencialidad: solo SUPER_ADMIN, ADMIN y RRHH (ni siquiera CONTADOR ni
 * jefaturas de obra, que podrían ser el denunciado). La organización sale del
 * token verificado. De una denuncia ANÓNIMA nunca se devuelve ningún dato del
 * denunciante.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { adminDb } from "@/lib/firebaseAdmin";
import {
  calcularPlazoLeyKarin,
  describirPlazo,
  esEstadoDenunciaKarin,
  type SeveridadPlazo,
} from "@/lib/domain/hr/plazosLeyKarin";
import type { RolObrasPro } from "@/types/core";

export const runtime = "nodejs";

const ROLES_INSTRUCTORES_KARIN: RolObrasPro[] = ["SUPER_ADMIN", "ADMIN", "RRHH"];

const ORDEN_SEVERIDAD: Record<SeveridadPlazo, number> = { vencido: 0, por_vencer: 1, ok: 2 };

function comoFecha(valor: unknown): Date | null {
  const v = valor as { toDate?: () => Date } | undefined;
  return typeof v?.toDate === "function" ? v.toDate() : null;
}

export async function GET(request: NextRequest) {
  const auth = await verificarSesionStaff(request, ROLES_INSTRUCTORES_KARIN);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  const accesoModulo = await verificarModuloDelPlan(sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }

  try {
    const snap = await adminDb()
      .collection("denuncias_karin")
      .where("organizacionId", "==", sesion.organizationId)
      .get();

    const hoy = new Date();
    const denuncias = snap.docs.map((doc) => {
      const d = doc.data();
      const estado = esEstadoDenunciaKarin(d.estado) ? d.estado : "ingresada";
      const fecha = comoFecha(d.fechaDenuncia) ?? hoy;
      const plazo = calcularPlazoLeyKarin(fecha, estado, hoy);
      const anonima = d.anonima === true;
      return {
        id: doc.id,
        tokenSeguimiento: (d.tokenSeguimiento as string) ?? "",
        tipo: (d.tipo as string) ?? "",
        anonima,
        canal: (d.canal as string | undefined) ?? null,
        estado,
        fechaDenuncia: fecha.toISOString(),
        denunciadoNombre: (d.denunciadoNombre as string) ?? "",
        denunciadoCargo: (d.denunciadoCargo as string) ?? "",
        descripcion: (d.descripcion as string) ?? "",
        testigos: Array.isArray(d.testigos) ? (d.testigos as string[]) : [],
        medidasResguardo: (d.medidasResguardo as string) ?? "",
        resolucion: (d.resolucion as string | undefined) ?? "",
        denuncianteNombre: anonima ? null : ((d.denuncianteNombre as string | undefined) ?? null),
        denuncianteRut: anonima ? null : ((d.denuncianteRut as string | undefined) ?? null),
        plazo: {
          descripcion: plazo.descripcion,
          fundamento: plazo.fundamento,
          texto: describirPlazo(plazo),
          severidad: plazo.severidad,
          cerrado: plazo.cerrado,
          diasHabilesRestantes: plazo.diasHabilesRestantes,
        },
      };
    });

    denuncias.sort((a, b) => {
      if (a.plazo.cerrado !== b.plazo.cerrado) return a.plazo.cerrado ? 1 : -1;
      const s = ORDEN_SEVERIDAD[a.plazo.severidad] - ORDEN_SEVERIDAD[b.plazo.severidad];
      if (s !== 0) return s;
      return a.fechaDenuncia.localeCompare(b.fechaDenuncia);
    });

    return NextResponse.json({ ok: true, denuncias });
  } catch (error) {
    console.error("[api/rrhh/ley-karin GET] Error:", error);
    return NextResponse.json({ error: "No se pudieron cargar las denuncias." }, { status: 500 });
  }
}
