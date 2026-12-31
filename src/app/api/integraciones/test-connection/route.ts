/**
 * OBRAPRO CHILE — API: Test de Conexión de Integraciones
 * POST /api/integraciones/test-connection
 * Body: { id: string, values: Record<string, string> }
 *
 * Dos modos de verificación, según si la integración tiene un endpoint
 * público seguro para probar credenciales:
 *
 *  - "live"   → llamada real de solo-lectura al proveedor (OpenWeather,
 *               Google Maps, WhatsApp Cloud API) que confirma que la
 *               credencial funciona de verdad.
 *  - "format" → SII, Previred, DT y SENCE no exponen un endpoint de prueba
 *               sin certificado/convenio real, así que se valida el RUT
 *               (módulo 11) y los campos obligatorios, y se informa
 *               explícitamente que la conexión en vivo aún no está hecha.
 *               Nunca se simula un "conectado" falso.
 */

import { NextRequest, NextResponse } from "next/server";
import {
  checkRateLimitAsync,
  rateLimitHeaders,
  API_RATE_LIMIT,
} from "@/lib/security/rateLimit";
import {
  getClientIP,
  rateLimitedResponse,
  badRequestResponse,
} from "@/lib/security/apiAuth";
import { verifyRequestAuth } from "@/lib/auth/apiAuth";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";
import { validarRUT } from "@/lib/security/rut";

interface TestResult {
  success: boolean;
  message: string;
  mode: "live" | "format";
}

function formatCheck(
  values: Record<string, string>,
  required: string[],
  ruts: string[] = [],
): { ok: boolean; error?: string } {
  for (const key of required) {
    if (!values[key] || !values[key].trim()) {
      return { ok: false, error: `Falta el campo obligatorio "${key}".` };
    }
  }
  for (const key of ruts) {
    if (values[key] && !validarRUT(values[key])) {
      return {
        ok: false,
        error: `El RUT ingresado en "${key}" no es válido (dígito verificador incorrecto).`,
      };
    }
  }
  return { ok: true };
}

async function testOpenWeather(
  values: Record<string, string>,
): Promise<TestResult> {
  if (!values.apiKey) {
    return {
      success: false,
      message: "Falta la API Key de OpenWeather.",
      mode: "live",
    };
  }
  try {
    // Santiago, Chile — solo para validar que la key responde.
    const url = `https://api.openweathermap.org/data/2.5/weather?lat=-33.45&lon=-70.66&appid=${encodeURIComponent(values.apiKey)}&units=metric`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (res.status === 401) {
      return {
        success: false,
        message: "API Key inválida o aún no activada por OpenWeather.",
        mode: "live",
      };
    }
    if (!res.ok) {
      return {
        success: false,
        message: `OpenWeather respondió ${res.status}. Verifica la key.`,
        mode: "live",
      };
    }
    const d = await res.json();
    return {
      success: true,
      message: `Conexión real verificada — clima Santiago: ${Math.round(d.main?.temp)}°C, ${d.weather?.[0]?.description ?? "OK"}.`,
      mode: "live",
    };
  } catch {
    return {
      success: false,
      message: "No se pudo contactar a OpenWeather (timeout o red).",
      mode: "live",
    };
  }
}

async function testGoogleMaps(
  values: Record<string, string>,
): Promise<TestResult> {
  if (!values.apiKey) {
    return {
      success: false,
      message: "Falta la API Key de Google Maps.",
      mode: "live",
    };
  }
  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=Santiago,Chile&key=${encodeURIComponent(values.apiKey)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    const d = await res.json();
    if (d.status === "REQUEST_DENIED") {
      return {
        success: false,
        message: "Google rechazó la key: verifica sus restricciones y que la API de Geocoding esté habilitada.",
        mode: "live",
      };
    }
    if (d.status !== "OK") {
      return {
        success: false,
        message: `Google Geocoding respondió "${d.status}".`,
        mode: "live",
      };
    }
    return {
      success: true,
      message: "Conexión real verificada — Geocoding API respondió correctamente.",
      mode: "live",
    };
  } catch {
    return {
      success: false,
      message: "No se pudo contactar a Google Maps (timeout o red).",
      mode: "live",
    };
  }
}

async function testWhatsApp(
  values: Record<string, string>,
): Promise<TestResult> {
  const check = formatCheck(values, ["phoneNumberId", "accessToken"]);
  if (!check.ok) return { success: false, message: check.error!, mode: "live" };
  try {
    const url = `https://graph.facebook.com/v19.0/${encodeURIComponent(values.phoneNumberId)}?fields=verified_name,display_phone_number&access_token=${encodeURIComponent(values.accessToken)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    const d = await res.json();
    if (!res.ok || d.error) {
      // El detalle de Meta queda en el registro del servidor, no en la respuesta.
      console.error("[test-connection] Meta rechazó las credenciales:", d.error?.message ?? res.statusText);
      return {
        success: false,
        message: "Meta rechazó las credenciales: revisa el token y el ID del número de teléfono.",
        mode: "live",
      };
    }
    return {
      success: true,
      message: `Conexión real verificada — número: ${d.display_phone_number ?? "OK"} (${d.verified_name ?? "sin verificar nombre"}).`,
      mode: "live",
    };
  } catch {
    return {
      success: false,
      message: "No se pudo contactar a la API de WhatsApp Business (timeout o red).",
      mode: "live",
    };
  }
}

function testSiiDte(values: Record<string, string>): TestResult {
  const check = formatCheck(
    values,
    ["rutEmpresa", "razonSocial", "giro", "ambiente"],
    ["rutEmpresa"],
  );
  if (!check.ok) return { success: false, message: check.error!, mode: "format" };

  const desde = Number(values.folioDesde);
  const hasta = Number(values.folioHasta);
  if (values.folioDesde && values.folioHasta && desde > hasta) {
    return {
      success: false,
      message: "El folio inicial no puede ser mayor que el folio final del CAF.",
      mode: "format",
    };
  }
  return {
    success: true,
    message: `Datos válidos para ${values.razonSocial} (${values.ambiente}). La emisión real de DTE requiere además cargar el certificado digital (.pfx) del SII — pendiente.`,
    mode: "format",
  };
}

function testPrevired(values: Record<string, string>): TestResult {
  const check = formatCheck(values, ["rutEmpresa", "mutual"], ["rutEmpresa"]);
  if (!check.ok) return { success: false, message: check.error!, mode: "format" };
  return {
    success: true,
    message: `Datos válidos para mutual ${values.mutual.toUpperCase()}. Previred no ofrece un endpoint de prueba público — el archivo de pago se valida al generarlo.`,
    mode: "format",
  };
}

function testDT(values: Record<string, string>): TestResult {
  const check = formatCheck(values, ["rutEmpresa"], ["rutEmpresa"]);
  if (!check.ok) return { success: false, message: check.error!, mode: "format" };
  if (values.codigoActividad && !/^\d{3,6}$/.test(values.codigoActividad)) {
    return {
      success: false,
      message: "Código de Actividad CIIU inválido (debe ser numérico, 3 a 6 dígitos).",
      mode: "format",
    };
  }
  return {
    success: true,
    message: "Datos válidos. El Portal DT no ofrece endpoint público de prueba — la carga se valida al exportar.",
    mode: "format",
  };
}

function testSence(values: Record<string, string>): TestResult {
  const check = formatCheck(values, ["rutEmpresa"], ["rutEmpresa"]);
  if (!check.ok) return { success: false, message: check.error!, mode: "format" };
  return {
    success: true,
    message: "Datos válidos. SENCE no ofrece endpoint público de prueba.",
    mode: "format",
  };
}

export async function POST(req: NextRequest) {
  const authResult = await verifyRequestAuth(req);
  if (authResult.error !== null) return authResult.error;
  const invitado = denyIfAnonimo(authResult.payload);
  if (invitado) return invitado;

  const ip = getClientIP(req);
  const rl = await checkRateLimitAsync(`integ-test:${ip}`, API_RATE_LIMIT);
  if (!rl.allowed) return rateLimitedResponse(Math.ceil(rl.resetIn / 1000));

  let body: { id?: string; values?: Record<string, string> };
  try {
    body = await req.json();
  } catch {
    return badRequestResponse("Body inválido.");
  }
  const { id, values } = body;
  if (!id || typeof id !== "string") {
    return badRequestResponse("Falta el id de la integración.");
  }
  const v = values ?? {};

  let result: TestResult;
  switch (id) {
    case "sii-dte":
      result = testSiiDte(v);
      break;
    case "previred":
      result = testPrevired(v);
      break;
    case "dt":
      result = testDT(v);
      break;
    case "sence":
      result = testSence(v);
      break;
    case "openweather":
      result = await testOpenWeather(v);
      break;
    case "google-maps":
      result = await testGoogleMaps(v);
      break;
    case "whatsapp":
      result = await testWhatsApp(v);
      break;
    default:
      return badRequestResponse(`Integración desconocida: ${id}`);
  }

  return NextResponse.json(result, {
    status: result.success ? 200 : 400,
    headers: rateLimitHeaders(rl),
  });
}
