import axios from 'axios';
import { XMLParser } from 'fast-xml-parser';

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });

export type SiiResult = { ok: boolean; transient?: boolean; data?: unknown; error?: unknown };

/**
 * callSiiRecepcionDTE
 * - signedXml: XML firmado (string)
 * - tenantConfig: { siiEndpoint, siiRUT, siiEnvironment }
 */
export async function callSiiRecepcionDTE(signedXml: string, tenantConfig: { siiEndpoint: string }) : Promise<SiiResult> {
  // SII expects the XML inside a specific SOAP envelope; many implementations use CDATA
  const soapEnvelope = `<?xml version="1.0" encoding="UTF-8"?>
  <soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:cli="http://www.sii.cl/">
    <soapenv:Header/>
    <soapenv:Body>
      <cli:RecepcionDTE>
        <archivo><![CDATA[${signedXml}]]></archivo>
      </cli:RecepcionDTE>
    </soapenv:Body>
  </soapenv:Envelope>`;

  try {
    const res = await axios.post(tenantConfig.siiEndpoint, soapEnvelope, {
      headers: {
        'Content-Type': 'text/xml; charset=utf-8',
        'SOAPAction': 'RecepcionDTE' // ajustar si SII requiere otro
      },
      timeout: 45_000
    });

    // Parse SOAP response
    const parsed = parser.parse(res.data);
    // Navega la estructura real; aquí un ejemplo genérico
    const body = parsed['soapenv:Envelope']?.['soapenv:Body'] || parsed;
    const reception = body['cli:RecepcionDTEResponse'] || body;

    // Heurística: si HTTP 200 y response contiene codigo OK -> success
    if (res.status >= 200 && res.status < 300) {
      // Extrae trackId o estado según la respuesta real
      return { ok: true, data: reception };
    }

    // 5xx -> transient
    if (res.status >= 500) return { ok: false, transient: true, error: res.data };

    // 4xx -> permanent
    return { ok: false, transient: false, error: res.data };
  } catch (err: unknown) {
    const errorObj = err as { code?: string; response?: { status?: number; data?: unknown }; message?: string };
    if (errorObj.code === 'ECONNABORTED' || (errorObj.response && (errorObj.response.status ?? 0) >= 500)) {
      return { ok: false, transient: true, error: errorObj.message || errorObj.response?.data };
    }
    return { ok: false, transient: false, error: errorObj.message || errorObj.response?.data };
  }
}
