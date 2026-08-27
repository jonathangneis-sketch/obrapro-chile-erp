// @ts-nocheck
import { readFileSync } from 'fs';
import forge from 'node-forge';
import { SignedXml } from 'xml-crypto';
import { create } from 'xmlbuilder2';

/**
 * signInvoiceXml
 * - invoiceData: objeto con los campos necesarios para construir el DTE XML
 * - p12Buffer: Buffer con el contenido del archivo .p12 (obtenido desde Secret Manager)
 * - p12Password: contraseña del p12
 *
 * Retorna: string con XML firmado (UTF-8)
 */
export async function signInvoiceXml(invoiceData: any, p12Buffer: Buffer, p12Password: string): Promise<string> {
  // 1) Construir el XML base del DTE (simplificado). En producción usa la estructura exacta SII.
  const xmlObj = {
    DTE: {
      Documento: {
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
        // ... resto de nodos requeridos por SII
      }
    }
  };

  const xmlDoc = create({ version: '1.0', encoding: 'UTF-8' }, xmlObj);
  const unsignedXml = xmlDoc.end({ prettyPrint: false });

  // 2) Extraer clave privada y certificado desde P12
  const p12Asn1 = forge.asn1.fromDer(p12Buffer.toString('binary'));
  const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, p12Password);

  // Buscar keyBag y certBag
  let privateKeyPem: string | null = null;
  let certPem: string | null = null;

  for (const safeContent of p12.safeContents) {
    for (const safeBag of safeContent.safeBags) {
      if (safeBag.type === forge.pki.oids.pkcs8ShroudedKeyBag || safeBag.type === forge.pki.oids.keyBag) {
        const keyObj = safeBag.key;
        privateKeyPem = forge.pki.privateKeyToPem(keyObj);
      } else if (safeBag.type === forge.pki.oids.certBag) {
        const certObj = safeBag.cert;
        certPem = forge.pki.certificateToPem(certObj);
      }
    }
  }

  if (!privateKeyPem || !certPem) {
    throw new Error('No se pudo extraer clave privada o certificado del P12');
  }

  // 3) Firmar el XML con xml-crypto
  const sig = new SignedXml();

  // Configura transformaciones y algoritmos según SII (RSA-SHA256 es común)
  sig.signatureAlgorithm = 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256';
  sig.addReference("//*[local-name(.)='Documento']", [
    'http://www.w3.org/2000/09/xmldsig#enveloped-signature',
    'http://www.w3.org/2001/10/xml-exc-c14n#'
  ], 'http://www.w3.org/2001/04/xmlenc#sha256');

  sig.privateKey = privateKeyPem;

  // Incluir certificado en KeyInfo (base64)
  const certBase64 = certPem
    .replace('-----BEGIN CERTIFICATE-----', '')
    .replace('-----END CERTIFICATE-----', '')
    .replace(/\r?\n|\r/g, '');

  /* @ts-ignore */
/* @ts-ignore */
sig.keyInfoProvider = {
    getKeyInfo: () => `<X509Data><X509Certificate>${certBase64}</X509Certificate></X509Data>`,
    getKey: () => privateKeyPem || ""
  };

  // Compute signature
  sig.computeSignature(unsignedXml, {
    location: { reference: "//*[local-name(.)='Documento']", action: 'after' }
  });

  const signedXml = sig.getSignedXml();

  // 4) Retornar XML firmado
  return signedXml;
}
