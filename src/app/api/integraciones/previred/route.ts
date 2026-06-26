/**
 * OBRAPRO CHILE — API: Previred File Generator
 * POST /api/integraciones/previred
 * Genera el archivo TXT pipe-delimited para carga masiva en previred.com
 *
 * Formato: Previred Planilla Electrónica Unificada (PEU)
 * Cada línea = 1 trabajador, campos separados por |
 * Referencia: https://www.previred.com/web/previred/archivos-de-proceso
 */

import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, rateLimitHeaders, EXPORT_RATE_LIMIT } from '@/lib/security/rateLimit';
import { sanitizeRUT, sanitizeString, sanitizeNumber } from '@/lib/security/sanitize';
import { getClientIP, rateLimitedResponse, badRequestResponse } from '@/lib/security/apiAuth';
import { verifyRequestAuth } from '@/lib/auth/apiAuth';

// Códigos de AFP vigentes en Chile (2024)
const AFP_CODES: Record<string, string> = {
  'capital': '03', 'cuprum': '04', 'habitat': '05', 'modelo': '07',
  'planvital': '08', 'provida': '09', 'uno': '10',
};

// Códigos de Isapre vigentes
const ISAPRE_CODES: Record<string, string> = {
  'fonasa': '07', 'banmedica': '01', 'colmena': '03', 'consalud': '04',
  'cruz_blanca': '05', 'vida_tres': '13', 'esencial': '14',
};

// Código Mutual de Seguridad
const MUTUAL_CODES: Record<string, string> = {
  'achs': '01', 'ist': '02', 'museg': '03', 'cchc': '04',
};

interface Trabajador {
  rut: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno?: string;
  // Remuneraciones
  sueldoBase: number;
  horasExtra?: number;
  montoHorasExtra?: number;
  gratificacion?: number;
  colacion?: number;
  movilizacion?: number;
  otroHaberesTribut?: number;
  otroHaberesNoTribut?: number;
  // AFP
  afp: string;
  porcentajeAfp?: number;       // opcional, usa tasa legal si no se especifica
  // Salud
  previsionSalud: string;       // 'fonasa' | código isapre
  montoPactoIsapre?: number;    // monto cotización pactada isapre
  // Mutual (accidentes del trabajo)
  mutual?: string;
  // Contrato
  tipoContrato: 'indefinido' | 'plazo_fijo' | 'obra_faena' | 'aprendiz';
  cargasFamiliares?: number;
  pensionado?: boolean;
  // Licencias
  diasLicencia?: number;
  montoLicencia?: number;
}

interface PreviredPayload {
  rutEmpresa: string;
  periodo: string;  // AAAAMM ej "202503"
  trabajadores: Trabajador[];
}

function formatRutPrevired(rut: string): string {
  const clean = rut.replace(/[^0-9kK]/g, '');
  return `${clean.slice(0, -1)}-${clean.slice(-1).toUpperCase()}`;
}

const TIPO_CONTRATO: Record<string, string> = {
  indefinido: '1', plazo_fijo: '2', obra_faena: '3', aprendiz: '4',
};

function generarLineaTrabajador(t: Trabajador, periodo: string): string {
  const afpCode  = AFP_CODES[t.afp.toLowerCase()] ?? '09';
  const isapCode = t.previsionSalud.toLowerCase() === 'fonasa' ? '07'
                 : ISAPRE_CODES[t.previsionSalud.toLowerCase()] ?? '07';
  const mutualCode = t.mutual ? (MUTUAL_CODES[t.mutual.toLowerCase()] ?? '01') : '01';
  const tipoCtto  = TIPO_CONTRATO[t.tipoContrato] ?? '1';

  // Cálculos remuneración
  const totalHaberesTrib = t.sueldoBase
    + (t.montoHorasExtra ?? 0)
    + (t.gratificacion ?? 0)
    + (t.colacion ?? 0)
    + (t.movilizacion ?? 0)
    + (t.otroHaberesTribut ?? 0);

  // Tasa AFP 2024 (promedio referencial — usar la del trabajador si se conoce)
  const tasaAfp = t.porcentajeAfp ?? 10.58;
  const cotAfp  = Math.round(totalHaberesTrib * (tasaAfp / 100));

  // Cotización SIS (Seguro de Invalidez y Sobrevivencia): 1.49% a cargo del empleador
  const cotSIS  = Math.round(totalHaberesTrib * 0.0149);

  // Salud (7% si Fonasa, monto pactado si Isapre)
  const cotSalud = t.previsionSalud.toLowerCase() === 'fonasa'
    ? Math.round(totalHaberesTrib * 0.07)
    : (t.montoPactoIsapre ?? Math.round(totalHaberesTrib * 0.07));

  // Seguro cesantía
  const cotCesInd  = tipoCtto === '1' ? Math.round(totalHaberesTrib * 0.006) : 0;
  const cotCesEmp  = Math.round(totalHaberesTrib * (tipoCtto === '1' ? 0.024 : 0.03));

  const campos = [
    periodo,
    formatRutPrevired(t.rut),
    sanitizeString(`${t.apellidoPaterno} ${t.apellidoMaterno ?? ''}`.trim(), 30),
    sanitizeString(t.nombres, 30),
    tipoCtto,
    String(t.sueldoBase),
    String(t.montoHorasExtra ?? 0),
    String(t.horasExtra ?? 0),
    String(t.gratificacion ?? 0),
    String(t.colacion ?? 0),
    String(t.movilizacion ?? 0),
    String(t.otroHaberesTribut ?? 0),
    String(t.otroHaberesNoTribut ?? 0),
    afpCode,
    String(cotAfp),
    String(cotSIS),
    isapCode,
    String(cotSalud),
    String(t.cargasFamiliares ?? 0),
    mutualCode,
    String(t.diasLicencia ?? 0),
    String(t.montoLicencia ?? 0),
    t.pensionado ? '1' : '0',
    String(cotCesInd),
    String(cotCesEmp),
  ];
  return campos.join('|');
}

export async function POST(req: NextRequest) {
  const authResult = await verifyRequestAuth(req);
  if (authResult.error !== null) return authResult.error;

  const ip = getClientIP(req);
  const rl = checkRateLimit(`previred:${ip}`, EXPORT_RATE_LIMIT);
  if (!rl.allowed) return rateLimitedResponse(Math.ceil(rl.resetIn / 1000));

  let body: unknown;
  try { body = await req.json(); }
  catch { return badRequestResponse('Body JSON inválido.'); }

  const b = body as Partial<PreviredPayload>;
  if (!b.rutEmpresa) return badRequestResponse('rutEmpresa requerido.');
  if (!b.periodo || !/^\d{6}$/.test(b.periodo)) return badRequestResponse('periodo inválido. Formato AAAAMM (ej: 202503).');
  if (!b.trabajadores?.length) return badRequestResponse('Se requiere al menos 1 trabajador.');

  const lineas: string[] = [
    `# PREVIRED — Planilla Electrónica Unificada (PEU)`,
    `# Empresa: ${sanitizeRUT(b.rutEmpresa)} | Periodo: ${b.periodo}`,
    `# Generado por ObraPro Chile | ${new Date().toISOString()}`,
    `PERIODO|RUT_TRABAJADOR|APELLIDOS|NOMBRES|TIPO_CTTO|SUELDO_BASE|MONTO_HEX|HRS_EX|GRATIF|COLAC|MOVIL|OTROS_H_T|OTROS_H_NT|COD_AFP|COT_AFP|SIS|COD_SALUD|COT_SALUD|CARGAS|COD_MUTUAL|DIAS_LIC|MONTO_LIC|PENSIONADO|CES_TRAB|CES_EMP`,
  ];

  for (const t of b.trabajadores.slice(0, 500)) {
    try {
      lineas.push(generarLineaTrabajador(t as Trabajador, b.periodo));
    } catch {
      // skip invalid row
    }
  }

  const txt = lineas.join('\r\n'); // Windows line endings (requerido por Previred)
  const filename = `Previred_${sanitizeRUT(b.rutEmpresa).replace(/[^0-9kK]/g, '')}_${b.periodo}.txt`;

  return new NextResponse(txt, {
    status: 200,
    headers: {
      ...rateLimitHeaders(rl),
      'Content-Type': 'text/plain; charset=UTF-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}
