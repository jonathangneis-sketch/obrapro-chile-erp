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
 * signInvoiceXml
 * - invoiceData: objeto con los campos necesarios para construir el DTE XML
 * - p12Buffer: Buffer con el contenido del archivo .p12 (obtenido desde Secret Manager)
 * - p12Password: contraseña del p12
 *
 * Retorna: string con XML firmado (UTF-8)
 */
export interface SignInvoiceData {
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

export async function signInvoiceXml(invoiceData: SignInvoiceData, p12Buffer: Buffer, p12Password: string): Promise<string> {
  // 1) Construir el XML base del DTE (simplificado). En producción usa la estructura exacta SII.
  const xmlObj = {
    DTE: {
      Documento: {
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
        // Guardas que el archivo `.advanced` sí tenía: un safeBag puede venir
        // sin `key`/`cert`, y `@ts-nocheck` ocultaba que acá se pasaba
        // `undefined` a forge.
        if (safeBag.key) privateKeyPem = forge.pki.privateKeyToPem(safeBag.key);
      } else if (safeBag.type === forge.pki.oids.certBag) {
        if (safeBag.cert) certPem = forge.pki.certificateToPem(safeBag.cert);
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
  // v6 dejó de asumir un valor por defecto. El SII exige Exclusive C14N.
  sig.canonicalizationAlgorithm = 'http://www.w3.org/2001/10/xml-exc-c14n#';
  sig.addReference({
    xpath: "//*[local-name(.)='Documento']",
    transforms: ['http://www.w3.org/2000/09/xmldsig#enveloped-signature',
    'http://www.w3.org/2001/10/xml-exc-c14n#'],
    digestAlgorithm: 'http://www.w3.org/2001/04/xmlenc#sha256',
  });

  sig.privateKey = privateKeyPem;

  // `publicCert` emite el mismo <X509Data><X509Certificate> que antes se
  // construía a mano, y es la forma soportada desde xml-crypto v3.
  sig.publicCert = certPem;

  // Compute signature
  sig.computeSignature(unsignedXml, {
    location: { reference: "//*[local-name(.)='Documento']", action: 'after' }
  });

  const signedXml = sig.getSignedXml();

  // 4) Retornar XML firmado
  return signedXml;
}
