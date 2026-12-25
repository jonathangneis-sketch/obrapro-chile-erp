/**
 * NOTA DE MIGRACIÓN (xml-crypto v2 → v6)
 *
 * Este archivo tenía `// @ts-nocheck` al tope, inyectado por un script suelto
 * de la raíz del repositorio. Eso apagó el chequeo de tipos justo donde más
 * hacía falta: `xml-crypto` pasó a v6 y cambió su API, el código quedó escrito
 * contra la v2, y TypeScript lo habría marcado de inmediato. Sin ese aviso, la
 * firma de facturas electrónicas quedó ROTA en silencio — el test fallaba con
 * "digestAlgorithm is required".
 *
 * Qué cambió en v6:
 *   `addReference(xpath, transforms, digest)`  →  `addReference({ xpath, transforms, digestAlgorithm })`
 *   `keyInfoProvider`                          →  eliminado; se usa `publicCert`
 *
 * VERIFICADO: el test de este módulo firma con un P12 real generado en memoria
 * y valida la firma criptográficamente con `xml-crypto` y el certificado
 * público. Eso prueba que el digest, la canonicalización y la firma cuadran.
 * NO prueba que el SII acepte el DTE: su esquema y sus requisitos de
 * referencia se validan solo contra el ambiente de certificación del SII.
 */
import { fechaISOChile } from "@/lib/utils/fechaChile";
import forge from 'node-forge';
import { SignedXml } from 'xml-crypto';
import { create } from 'xmlbuilder2';

/**
 * signInvoiceXmlAdvanced
 * - Construye el XML DTE mínimo (ajusta a spec SII).
 * - Inserta un Id en el nodo Documento (ej: ID="DOC-<invoiceId>").
 * - Firma usando Exclusive C14N y referencia por Id.
 *
 * Retorna: XML firmado (string)
 */
export interface SignInvoiceAdvancedData {
  invoiceId?: string | number;
  tipo_dte?: string | number;
  folio?: string | number;
  fecha_emision?: string;
  emisor_rut?: string;
  emisor_razon?: string;
  receptor_rut?: string;
  receptor_razon?: string;
  monto_neto?: number;
  iva?: number;
  monto_total?: number;
  [key: string]: unknown;
}

export async function signInvoiceXmlAdvanced(invoiceData: SignInvoiceAdvancedData, p12Buffer: Buffer, p12Password: string): Promise<string> {
  // 1) Construir XML base (ajusta a spec SII completa)
  const docId = `DOC-${invoiceData.invoiceId || Date.now()}`;
  const xmlObj = {
    DTE: {
      Documento: {
        '@Id': docId,
        Encabezado: {
          IdDoc: {
            TipoDTE: invoiceData.tipo_dte,
            Folio: invoiceData.folio || 0,
            FchEmis: invoiceData.fecha_emision || fechaISOChile()
          },
          Emisor: {
            RUTEmisor: invoiceData.emisor_rut,
            RznSoc: invoiceData.emisor_razon
          },
          Receptor: {
            RUTRecep: invoiceData.receptor_rut,
            RznSocRecep: invoiceData.receptor_razon
          }
        },
        Totales: {
          MntNeto: invoiceData.monto_neto,
          IVA: invoiceData.iva,
          MntTotal: invoiceData.monto_total
        }
      }
    }
  };

  const xmlDoc = create({ version: '1.0', encoding: 'UTF-8' }, xmlObj);
  const unsignedXml = xmlDoc.end({ prettyPrint: false });

  // 2) Extraer clave privada y certificado desde P12 (node-forge)
  const p12Asn1 = forge.asn1.fromDer(p12Buffer.toString('binary'));
  const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, p12Password);

  let privateKeyPem: string | null = null;
  let certPem: string | null = null;

  for (const sc of p12.safeContents) {
    for (const sb of sc.safeBags) {
      if (sb.type === forge.pki.oids.pkcs8ShroudedKeyBag || sb.type === forge.pki.oids.keyBag) {
        if (sb.key) {
          privateKeyPem = forge.pki.privateKeyToPem(sb.key);
        }
      } else if (sb.type === forge.pki.oids.certBag) {
        if (sb.cert) {
           certPem = forge.pki.certificateToPem(sb.cert);
        }
      }
    }
  }

  if (!privateKeyPem || !certPem) throw new Error('Clave privada o certificado no encontrados en P12');

  // 3) Firmar con xml-crypto: Exclusive C14N, Reference by ID
  const sig = new SignedXml();

  // Use RSA-SHA256 (ajusta si SII requiere otro)
  sig.signatureAlgorithm = 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256';
  // v6 dejó de asumir un valor por defecto. El SII exige Exclusive C14N.
  sig.canonicalizationAlgorithm = 'http://www.w3.org/2001/10/xml-exc-c14n#';

  // Reference to the element with Id attribute
  sig.addReference({
    xpath: `//*[@Id='${docId}']`,
    transforms: ['http://www.w3.org/2001/10/xml-exc-c14n#',
    'http://www.w3.org/2000/09/xmldsig#enveloped-signature'],
    digestAlgorithm: 'http://www.w3.org/2001/04/xmlenc#sha256',
  });

  sig.privateKey = privateKeyPem;

  // `publicCert` emite el mismo <X509Data><X509Certificate> que antes se
  // construía a mano, y es la forma soportada desde xml-crypto v3.
  sig.publicCert = certPem;

  // Place signature as sibling after Documento node
  sig.computeSignature(unsignedXml, {
    location: { reference: `//*[@Id='${docId}']`, action: 'after' }
  });

  const signedXml = sig.getSignedXml();
  return signedXml;
}
