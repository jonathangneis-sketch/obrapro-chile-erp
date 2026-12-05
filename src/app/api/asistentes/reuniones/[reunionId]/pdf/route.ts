/**
 * GET /api/asistentes/reuniones/{reunionId}/pdf?proyectoId=…
 *
 * PDF del acta con la marca ObraPro y el logo de la empresa. Se genera al
 * pedirlo, con el estado actual de la reunión (un borrador sale marcado como
 * «no emitido»). Header: Authorization: Bearer <idToken> — se descarga con
 * `fetch` y no con un enlace directo.
 */
import { NextResponse } from "next/server";
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { generarPdfActa, nombreArchivoActa } from "@/lib/services/asistentes/reunionesPdfService";
import { BASE_DATOS, ctxServicio, reunionIdDeUrl, servicioReuniones } from "@/lib/services/asistentes/reunionesRutas";
import { nombreArchivoSeguro } from "@/lib/api/nombreArchivo";

export const runtime = "nodejs";
export const maxDuration = 30;

export const GET = crearRutaAsistente({
  ...BASE_DATOS,
  soloLectura: true,
  async handler(ctx) {
    const d = await (await servicioReuniones()).datosParaPdf(ctxServicio(ctx), reunionIdDeUrl(ctx.req));
    const buffer = await generarPdfActa({
      reunion: d.reunion,
      segmentos: d.segmentos,
      compromisos: d.compromisos,
      obraNombre: d.obraNombre,
      org: d.org,
    });
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${nombreArchivoSeguro(nombreArchivoActa(d.reunion), "acta.pdf")}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  },
});
