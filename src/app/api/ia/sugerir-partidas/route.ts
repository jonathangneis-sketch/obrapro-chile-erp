import { NextResponse } from 'next/server';
import { cookies } from "next/headers";
import { APURepository } from "@/lib/repositories/APURepository";
import { adminAuth } from "@/lib/firebaseAdmin";

export async function POST(request: Request) {
  try {
    const { descripcion } = await request.json();

    if (!descripcion) {
      return NextResponse.json({ error: "Descripción requerida" }, { status: 400 });
    }

    // 1. Obtener el OrganizationId desde la cookie de sesión o mock para dev
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get("session")?.value;
    let organizationId = "demo-org-123"; // Fallback para MVP local si no hay auth estricto
    
    if (sessionCookie) {
      try {
        const decodedClaims = await adminAuth().verifySessionCookie(sessionCookie, true);
        organizationId = decodedClaims.organizationId || decodedClaims.uid;
      } catch (e) {
        console.warn("Token no verificado en API Route, usando tenant por defecto");
      }
    }

    // 2. Traer el catálogo REAL de la empresa
    const repo = new APURepository();
    const recursosReales = await repo.listResourcesByOrganization(organizationId);

    // 3. MOTOR HEURÍSTICO LOCAL (Simulador de IA)
    // Lee la descripción y busca palabras clave para armar las partidas usando PRECIOS REALES
    const keywords = descripcion.toLowerCase();
    const partidasSugeridas = [];
    let contadorPartidas = 1;

    // Helper para buscar un recurso en la BD por palabra clave
    const findRecurso = (word: string) => recursosReales.find(r => r.descripcion.toLowerCase().includes(word));

    // LÓGICA DE NEGOCIO SEMÁNTICA:
    if (keywords.includes("baño") || keywords.includes("ceramica") || keywords.includes("piso")) {
      const ceramica = findRecurso("cerámica") || findRecurso("ceramica");
      const pegamento = findRecurso("cemento") || { precioBase: 5000 }; // Fallback de precio si no lo tiene
      const maestro = findRecurso("albañil") || findRecurso("jornal");

      partidasSugeridas.push({
        id: `ia-${contadorPartidas++}`,
        codigo: "1.1",
        descripcion: "Instalación Cerámica de Piso",
        unidad: "m2",
        cantidad: 15,
        precioUnitario: (ceramica?.precioBase || 6000) + (pegamento?.precioBase || 5000) + ((maestro?.precioBase || 40000)/10),
        subtotal: 0, // Se calcula después
        fuente: "IA (APU Real)"
      });
      partidasSugeridas.push({
        id: `ia-${contadorPartidas++}`,
        codigo: "1.2",
        descripcion: "Instalación de Artefactos Sanitarios",
        unidad: "GL",
        cantidad: 1,
        precioUnitario: (maestro?.precioBase || 60000) * 2, // 2 días de maestro
        subtotal: 0,
        fuente: "IA (APU Real)"
      });
    }

    if (keywords.includes("radier") || keywords.includes("hormigon") || keywords.includes("losa")) {
      const hormigon = findRecurso("hormigón") || findRecurso("cemento");
      const malla = findRecurso("acero") || { precioBase: 1500 };
      const jornal = findRecurso("jornal");

      partidasSugeridas.push({
        id: `ia-${contadorPartidas++}`,
        codigo: "2.1",
        descripcion: "Construcción Radier H30",
        unidad: "m3",
        cantidad: 5,
        precioUnitario: (hormigon?.precioBase || 90000) + ((malla?.precioBase || 1500)*10) + ((jornal?.precioBase || 35000)/2),
        subtotal: 0,
        fuente: "IA (APU Real)"
      });
    }

    if (keywords.includes("techo") || keywords.includes("cubierta") || keywords.includes("zinc")) {
      const madera = findRecurso("madera") || findRecurso("pino");
      const cubierta = { precioBase: 12000 };
      const maestro = findRecurso("maestro") || findRecurso("jornal");

      partidasSugeridas.push({
        id: `ia-${contadorPartidas++}`,
        codigo: "3.1",
        descripcion: "Estructura Techumbre y Cubierta",
        unidad: "m2",
        cantidad: 50,
        precioUnitario: (madera?.precioBase || 3000)*2 + cubierta.precioBase + ((maestro?.precioBase || 50000)/8),
        subtotal: 0,
        fuente: "IA (APU Real)"
      });
    }

    // 4. Fallback por defecto si no detectó palabras clave específicas (Ej: "Construcción de galpón")
    if (partidasSugeridas.length === 0) {
      const hormigon = findRecurso("hormigón") || findRecurso("cemento") || { precioBase: 85000 };
      const acero = findRecurso("acero") || { precioBase: 1200 };
      
      partidasSugeridas.push({
        id: `ia-default-1`,
        codigo: "1.1",
        descripcion: "Fundaciones y Radier H30",
        unidad: "m3",
        cantidad: 12,
        precioUnitario: hormigon.precioBase + 15000,
        subtotal: 0,
        fuente: "IA (APU Real)"
      });
      partidasSugeridas.push({
        id: `ia-default-2`,
        codigo: "1.2",
        descripcion: "Estructura Metálica A36",
        unidad: "kg",
        cantidad: 3500,
        precioUnitario: acero.precioBase + 500, // Precio material + mano de obra
        subtotal: 0,
        fuente: "IA (APU Real)"
      });
    }

    // 5. Calcular los subtotales de las partidas generadas
    partidasSugeridas.forEach(p => {
      p.subtotal = p.cantidad * p.precioUnitario;
    });

    // Simulamos tiempo de "pensamiento" de la IA (1 seg)
    await new Promise(resolve => setTimeout(resolve, 1000));

    return NextResponse.json({ 
      success: true, 
      partidas: partidasSugeridas 
    });

  } catch (error) {
    console.error("Error en API IA:", error);
    return NextResponse.json({ error: "Error al generar partidas con IA" }, { status: 500 });
  }
}
