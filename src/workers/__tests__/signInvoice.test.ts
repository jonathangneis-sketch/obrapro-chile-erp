import { describe, expect, it } from "vitest";
import { signInvoiceXmlAdvanced } from '../signInvoice.advanced';
import forge from 'node-forge';
import { SignedXml } from 'xml-crypto';
import { DOMParser } from '@xmldom/xmldom';
import * as xpath from 'xpath';

// Utilidad para crear un par de claves y certificado P12 de prueba en memoria
function generateMockP12(password: string): { p12Buffer: Buffer; certPem: string } {
  // Generar keypair
  const keys = forge.pki.rsa.generateKeyPair(2048);
  
  // Crear certificado
  const cert = forge.pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = '01';
  cert.validity.notBefore = new Date();
  cert.validity.notAfter = new Date();
  cert.validity.notAfter.setFullYear(cert.validity.notBefore.getFullYear() + 1);
  const attrs = [{ name: 'commonName', value: 'Test SII Cert' }];
  cert.setSubject(attrs);
  cert.setIssuer(attrs);
  cert.sign(keys.privateKey);

  // Crear P12
  const p12Asn1 = forge.pkcs12.toPkcs12Asn1(keys.privateKey, [cert], password);
  const p12Der = forge.asn1.toDer(p12Asn1).getBytes();
  const p12Buffer = Buffer.from(p12Der, 'binary');
  
  const certPem = forge.pki.certificateToPem(cert);
  
  return { p12Buffer, certPem };
}

/** Extrae el nodo <Signature> del XML firmado, que es lo que espera `loadSignature` desde xml-crypto v3. */
function extraerNodoFirma(xml: string): Node {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  const nodos = xpath.select("//*[local-name(.)='Signature']", doc as unknown as Node);
  if (!Array.isArray(nodos) || nodos.length === 0) {
    throw new Error('El XML no contiene un nodo Signature');
  }
  return nodos[0] as Node;
}

describe('signInvoiceXmlAdvanced', () => {
  it('should generate a valid XML signature verified by xml-crypto', async () => {
    const password = 'testpassword';
    const { p12Buffer, certPem } = generateMockP12(password);
    
    const invoiceData = {
      invoiceId: '12345',
      tipo_dte: 33,
      folio: 1,
      fecha_emision: '2023-10-01',
      emisor_rut: '76.543.210-K',
      emisor_razon: 'Empresa Test SpA',
      receptor_rut: '12.345.678-9',
      receptor_razon: 'Cliente Test SA',
      monto_neto: 100000,
      iva: 19000,
      monto_total: 119000
    };

    // 1) Generar y firmar el XML
    const signedXml = await signInvoiceXmlAdvanced(invoiceData, p12Buffer, password);

    // 2) Validar que el XML incluye el bloque de firma
    expect(signedXml).toContain('<Signature');
    expect(signedXml).toContain('<SignedInfo>');
    expect(signedXml).toContain('<SignatureValue>');
    expect(signedXml).toContain('<KeyInfo>');
    
    // 3) Verificar matemáticamente la firma con xml-crypto y el certificado público.
    //
    //    Esta parte también estaba escrita contra la API v2: `keyInfoProvider`
    //    desapareció, y `loadSignature` ya no acepta el documento completo —
    //    hay que darle el nodo <Signature>. Sigue siendo una verificación real:
    //    recalcula el digest de la referencia y comprueba la firma contra la
    //    clave pública del certificado.
    const nodoFirma = extraerNodoFirma(signedXml);
    expect(nodoFirma).toBeTruthy();

    const sig = new SignedXml({ publicCert: certPem });
    sig.loadSignature(nodoFirma);
    const isValid = sig.checkSignature(signedXml);

    if (!isValid) console.error('Errores de validación:', sig.getSignedReferences());
    expect(isValid).toBe(true);
  });

  it('rechaza un XML manipulado después de firmado', async () => {
    // Prueba de cordura del test anterior: si la verificación fuera vacua,
    // aceptaría cualquier cosa. Acá se altera el contenido firmado y la
    // comprobación debe fallar.
    const password = 'testpassword';
    const { p12Buffer, certPem } = generateMockP12(password);
    const firmado = await signInvoiceXmlAdvanced(
      { invoiceId: '999', tipo_dte: 33, folio: 7, fecha_emision: '2023-10-01',
        emisor_rut: '76.543.210-K', emisor_razon: 'Empresa Test SpA',
        receptor_rut: '12.345.678-9', receptor_razon: 'Cliente Test SA',
        monto_neto: 100000, iva: 19000, monto_total: 119000 },
      p12Buffer, password,
    );

    const manipulado = firmado.replace('119000', '999999');
    expect(manipulado).not.toBe(firmado);

    const sig = new SignedXml({ publicCert: certPem });
    sig.loadSignature(extraerNodoFirma(manipulado));

    expect(sig.checkSignature(manipulado)).toBe(false);
  });
});
