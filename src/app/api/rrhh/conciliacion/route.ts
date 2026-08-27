import { NextResponse } from "next/server";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs, limit, orderBy } from "firebase/firestore";
import { verificarSesionStaff } from "@/lib/auth/apiSession";

const orgPath = (orgId: string) => `organizaciones/${orgId}`;
const resumenCol = (orgId: string) => `${orgPath(orgId)}/resumen_jornada`;

export async function GET(req: Request) {
  try {
    const authResult = await verificarSesionStaff(req);
    if (!authResult.ok) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    const auth = authResult.sesion;

    const q = query(
      collection(db, resumenCol(auth.organizationId)),
      where("horasExtra", ">", 0),
      limit(200)
    );

    const snap = await getDocs(q);
    const resumenes = snap.docs.map((d) => d.data());

    // Ordenar en memoria por fecha (Firestore requiere índice compuesto para where + orderBy diferente)
    resumenes.sort((a, b) => b.fecha.localeCompare(a.fecha));

    return NextResponse.json(resumenes);
  } catch (error: any) {
    console.error("Error GET /api/rrhh/conciliacion:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
