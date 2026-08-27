import { signInvoiceXmlAdvanced } from '../signInvoice.advanced';
import forge from 'node-forge';
import { SignedXml } from 'xml-crypto';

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
    
    // 3) Verificar matemáticamente la firma usando xml-crypto y el certificado público
    const sig = new SignedXml();
    /* @ts-ignore */
sig.keyInfoProvider = {
      getKeyInfo: () => '',
      getKey: () => certPem // Validar usando la clave pública extraída del PEM
    };
    
    sig.loadSignature(signedXml);
    const isValid = sig.checkSignature(signedXml);
    
    expect(isValid).toBe(true);
    
    // Si queremos verificar los errores de validación de reference (por si fallara el digest):
    if (!isValid) {
      console.error(/* @ts-ignore */
sig.validationErrors);
    }
  });
});
