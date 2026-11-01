import axios from 'axios';
import { XMLParser } from 'fast-xml-parser';

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });

type TenantConfig = {
  siiEndpoint: string; // homologacion o produccion
  siiRUT: string;
  // otros campos si aplica
};

/**
 * callSiiApi
 * - signedXml: XML firmado (string)
 * - tenantConfig: configuración del tenant (endpoints, rut)
 *
 * Retorna: objeto con resultado y metadata
 */
export async function callSiiApi(signedXml: string, tenantConfig: TenantConfig) {
  // Construir SOAP envelope (ejemplo genérico). Ajustar según especificación SII.
  const soapEnvelope = `<?xml version="1.0" encoding="UTF-8"?>
  <soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:sii="http://www.sii.cl/">
    <soapenv:Header/>
    <soapenv:Body>
      <sii:RecepcionDTE>
        <sii:archivo>${escapeXml(signedXml)}</sii:archivo>
      </sii:RecepcionDTE>
    </soapenv:Body>
  </soapenv:Envelope>`;

  try {
    const res = await axios.post(tenantConfig.siiEndpoint, soapEnvelope, {
      headers: {
        'Content-Type': 'text/xml; charset=utf-8',
        'SOAPAction': 'RecepcionDTE' // ajustar si SII requiere
      },
      timeout: 30_000
    });

    // Parsear respuesta SOAP
    const parsed = parser.parse(res.data);
    // Navegar al nodo de respuesta según SII (ejemplo hipotético)
    const body = parsed['soapenv:Envelope']?.['soapenv:Body'];
    const receptionResponse = body?.['sii:RecepcionDTEResponse'] || body;

    // Extraer códigos y trackId
    // Ajusta según la estructura real de SII
    const result = {
      statusCode: res.status,
      raw: parsed,
      receptionResponse
    };

    // Determinar si es success, transient error o permanent error
    // Ejemplo heurístico:
    if (res.status >= 200 && res.status < 300) {
      // SII puede devolver códigos internos; inspecciona receptionResponse para validar
      return { ok: true, result };
    } else if (res.status >= 500) {
      // transient
      const err = new Error('SII transient error') as Error & { transient?: boolean };
      err.transient = true;
      throw err;
    } else {
      // permanent
      return { ok: false, result };
    }
  } catch (err: unknown) {
    const errorObj = err as { code?: string; response?: { status?: number; data?: unknown }; message?: string };
    const isTransient = errorObj.code === 'ECONNABORTED' || (errorObj.response && (errorObj.response.status ?? 0) >= 500);
    if (isTransient) {
      const e = new Error('Transient SII error') as Error & { transient?: boolean };
      e.transient = true;
      throw e;
    }
    throw err;
  }
}

function escapeXml(xml: string) {
  // Si SII espera el XML dentro de un nodo, puede requerir CDATA o escape
  // Aquí usamos CDATA wrapper para mayor seguridad
  return `<![CDATA[${xml}]]>`;
}
