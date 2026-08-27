// @ts-nocheck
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
export async function signInvoiceXmlAdvanced(invoiceData: any, p12Buffer: Buffer, p12Password: string): Promise<string> {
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
            FchEmis: invoiceData.fecha_emision || new Date().toISOString().slice(0,10)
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

  // Reference to the element with Id attribute
  sig.addReference(`//*[@Id='${docId}']`, [
    'http://www.w3.org/2001/10/xml-exc-c14n#',
    'http://www.w3.org/2000/09/xmldsig#enveloped-signature'
  ], 'http://www.w3.org/2001/04/xmlenc#sha256');

  /* @ts-ignore */
sig.privateKey = privateKeyPem;

  const certBase64 = certPem
    .replace('-----BEGIN CERTIFICATE-----', '')
    .replace('-----END CERTIFICATE-----', '')
    .replace(/\r?\n|\r/g, '');

  /* @ts-ignore */
sig.keyInfoProvider = {
    getKeyInfo: () => `<X509Data><X509Certificate>${certBase64}</X509Certificate></X509Data>`,
    getKey: () => privateKeyPem || ""
  };

  // Place signature as sibling after Documento node
  sig.computeSignature(unsignedXml, {
    location: { reference: `//*[@Id='${docId}']`, action: 'after' }
  });

  const signedXml = sig.getSignedXml();
  return signedXml;
}
