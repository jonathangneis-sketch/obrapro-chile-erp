/** Copia de lo firmado al correo de cada persona, con su constancia en PDF. */
import { adminDb } from "@/lib/firebaseAdmin";
import { formatFechaHoraChile } from "@/lib/formato";
import { correoDeTrabajador } from "@/lib/services/email/destinatarioTrabajador";
import { textoDesdeHtml } from "@/lib/services/email/enviarEmail";
import { renderCorreo } from "@/lib/services/email/plantillaCorreo";
import { enviarPorResend, remitente } from "@/lib/services/email/transporteResend";
import {
  ETIQUETA_TIPO_SESION, type EstadoCopia, type RegistroFirma, type SesionFirma,
} from "@/lib/domain/prevencion/firma/tipos";

/**
 * Solo recibe copia quien estaba en la lista. A un desconocido no se le escribe:
 * con un QR filtrado, cualquiera usaría ObraPro para enviar correos a terceros.
 * El correo de la ficha manda sobre el que se escribió al firmar: ese campo lo
 * llena quien tiene el teléfono en la mano.
 */
async function destinatario(s: SesionFirma, r: RegistroFirma): Promise<string | null> {
  if (r.fueraDeCuadrilla) return null;
  if (r.trabajadorId) {
    const snap = await adminDb().collection("trabajadores").doc(r.trabajadorId).get();
    const ficha = snap.exists ? (snap.data() as Record<string, unknown>) : null;
    if (ficha?.organizationId === s.organizationId) {
      const correo = correoDeTrabajador(ficha as Parameters<typeof correoDeTrabajador>[0]);
      if (correo) return correo;
    }
  }
  return r.correo;
}

export async function enviarCopiaFirmada(p: {
  sesion: SesionFirma;
  registro: RegistroFirma;
  empresaNombre: string;
  adjunto: Buffer | null;
  generarPdf: () => Promise<Buffer>;
  urlVerificacion: string;
}): Promise<EstadoCopia> {
  const { sesion: s, registro: r } = p;
  try {
    const para = await destinatario(s, r);
    if (!para) return "sin_correo";
    const tipo = ETIQUETA_TIPO_SESION[s.tipo];
    const titulo = {
      firma: "Tu copia de lo que firmaste",
      negativa: "Tu copia del registro de que no firmaste",
      desconoce: "Tu copia del aviso de que esa firma no es tuya",
    }[r.clase];
    const { html } = renderCorreo({
      categoria: `Prevención · ${p.empresaNombre}`,
      tono: "info",
      saludo: `Hola, ${r.nombre}`,
      titulo,
      parrafos: ["Va adjunta en PDF. Guárdala: es tu respaldo."],
      filas: [
        { etiqueta: "Registro", valor: `${tipo}: ${s.titulo}` },
        { etiqueta: "Obra", valor: s.proyectoNombre },
        { etiqueta: "Registrado el", valor: formatFechaHoraChile(r.en) },
      ],
      boton: { texto: "Verificar el registro", url: p.urlVerificacion },
      nota: "Si no reconoces esta firma, avisa de inmediato a tu empresa.",
      destinatario: para,
    });
    const resultado = await enviarPorResend(
      {
        from: remitente(undefined, "ObraPro <no-reply@obrapro.cl>"),
        to: para,
        subject: `Tu copia: ${tipo} del ${s.fecha.split("-").reverse().join("-")}`,
        html,
        text: textoDesdeHtml(html),
        attachments: [
          { filename: `constancia-${s.fecha}.pdf`, content: await p.generarPdf() },
          ...(p.adjunto && s.documento ? [{ filename: s.documento.nombre, content: p.adjunto }] : []),
        ],
      },
      {
        etiqueta: "email:copia-firma",
        evento: "copia_registro_firmado",
        destinatarioTipo: "trabajador",
        organizationId: s.organizationId,
        entidadRef: `sesiones_firma/${s.id}`,
      },
    );
    return resultado.ok ? "enviado" : "fallido";
  } catch (err) {
    console.error("[correoCopiaFirmada]", err);
    return "fallido";
  }
}
