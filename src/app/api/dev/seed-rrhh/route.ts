import { NextResponse } from "next/server";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { respuestaErrorInterno } from "@/lib/api/respuestaError";

// Helper para generar RUT válido para testing
function generarRutMock(): string {
  const max = 25000000;
  const min = 10000000;
  const cuerpo = Math.floor(Math.random() * (max - min + 1) + min).toString();
  
  let suma = 0;
  let multiplo = 2;
  for (let i = 1; i <= cuerpo.length; i++) {
    const index = multiplo * parseInt(cuerpo.charAt(cuerpo.length - i));
    suma += index;
    if (multiplo < 7) { multiplo += 1; } else { multiplo = 2; }
  }
  
  const dvEsperado = 11 - (suma % 11);
  const dvActual = dvEsperado === 11 ? "0" : dvEsperado === 10 ? "K" : dvEsperado.toString();
  
  return `${cuerpo}-${dvActual}`;
}

// ⚠ Auditoría "OBRAPRO Enterprise OS" (2026-09-30): este endpoint siembra
// trabajadores y asistencia FALSOS. Tenía autenticación de staff (no era
// anónimo) pero ningún guard de entorno — cualquier usuario staff autenticado
// podía sembrar datos mock en CUALQUIER entorno, incluida producción, solo
// por conocer la ruta. Un guard explícito es más seguro que confiar en que
// nadie descubra /api/dev/* en producción.
const ES_PRODUCCION = process.env.NODE_ENV === "production";

export async function POST(req: Request) {
  try {
    if (ES_PRODUCCION) {
      return NextResponse.json(
        { error: "Este endpoint de datos de prueba no está disponible en producción." },
        { status: 404 },
      );
    }

    const sesion = await verificarSesionStaff(req);
    if (!sesion.ok) {
      return NextResponse.json({ error: sesion.error }, { status: sesion.status });
    }

    const { organizationId } = sesion.sesion;
    const db = adminDb();
    
    // Nombres y apellidos mock
    const nombresMock = ["Juan", "María", "Pedro", "Ana", "Carlos", "Luis", "Carmen", "José", "Laura", "Diego", "Valentina", "Camila"];
    const apellidosMock = ["Pérez", "González", "Rojas", "Soto", "Silva", "Contreras", "Morales", "Muñoz", "Díaz", "Torres", "López", "Tapia"];
    
    const batch = db.batch();
    const hoy = new Date();
    const fechaStr = hoy.toISOString().split("T")[0]; // YYYY-MM-DD

    const trabajadoresMock = [];

    // Generar 10 trabajadores mock
    for (let i = 0; i < 10; i++) {
      const rut = generarRutMock();
      const id = rut.replace("-", ""); // Firestore ID como rut sin guion
      const nombre = nombresMock[Math.floor(Math.random() * nombresMock.length)];
      const apellido = apellidosMock[Math.floor(Math.random() * apellidosMock.length)];
      
      const trabajadorRef = db.collection("trabajadores").doc(id);
      
      // Distribución de estados
      const estado = i % 10 === 0 ? "licencia" : (i % 5 === 0 ? "vacaciones" : "activo");
      
      const sueldoBase = 500000 + Math.floor(Math.random() * 500000);
      
      const trabajadorData = {
        id,
        organizationId,
        rut,
        nombres: nombre,
        apellidos: apellido,
        cargoId: "cargo-mock",
        tipoContrato: "indefinido",
        fechaIngreso: Timestamp.fromDate(new Date("2026-01-01")),
        sueldoBase,
        afp: "habitat",
        prevision: "fonasa",
        mutual: "achs",
        estado,
        seguridad: {
          tieneODI: true,
          eppEntregado: true,
        },
        creadoEn: FieldValue.serverTimestamp(),
      };
      
      // Update with merge true para no sobreescribir completamente si ya existe
      batch.set(trabajadorRef, trabajadorData, { merge: true });
      trabajadoresMock.push(trabajadorData);
      
      // Seed Asistencia (solo para hoy)
      const estadoAsistencia = estado === "activo" ? (Math.random() > 0.1 ? "presente" : "ausente") : estado;
      const horasExtras = estadoAsistencia === "presente" ? (Math.random() > 0.7 ? Math.floor(Math.random() * 3) + 1 : 0) : 0;
      
      const asistenciaRef = db.collection("asistencia_diaria").doc(`${id}_${fechaStr}`);
      const asistenciaData = {
        id: `${id}_${fechaStr}`,
        trabajadorId: id,
        fecha: fechaStr,
        estado: estadoAsistencia,
        horasOrdinarias: estadoAsistencia === "presente" ? 8 : 0,
        horasExtras,
        atrasoMinutos: 0,
        organizationId,
        actualizadoEn: new Date().toISOString(),
      };
      
      batch.set(asistenciaRef, asistenciaData, { merge: true });

      // Seed Vacaciones (si está de vacaciones)
      if (estado === "vacaciones") {
        const vacacionesRef = db.collection("vacaciones").doc(id);
        const vacacionesData = {
          id,
          organizationId,
          trabajadorId: id,
          diasDisponibles: 15,
          diasUsados: 5,
          periodos: [
            {
              inicio: Timestamp.fromDate(new Date()),
              fin: Timestamp.fromDate(new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)),
              diasConsumidos: 5,
            }
          ]
        };
        batch.set(vacacionesRef, vacacionesData, { merge: true });
      }
    }

    await batch.commit();

    return NextResponse.json({ 
      success: true, 
      message: `Sembrados 10 trabajadores y sus registros de asistencia para ${fechaStr}.` 
    });
  } catch (error: unknown) {
    return respuestaErrorInterno("api/dev/seed-rrhh", error, "No se pudo sembrar los datos de prueba.");
  }
}
