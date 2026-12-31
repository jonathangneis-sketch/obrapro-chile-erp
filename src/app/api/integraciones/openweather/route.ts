/**
 * OBRAPRO CHILE — API: OpenWeather Integration
 * GET /api/integraciones/openweather?lat=X&lng=Y
 *
 * Devuelve condición climática actual para las coordenadas de la obra.
 * Requiere OPENWEATHER_API_KEY en env o en Firestore (config org).
 * ✅ Auth + Rate limit (20 req/10min por IP)
 */

import { NextRequest, NextResponse } from "next/server";
import { checkRateLimitAsync, rateLimitHeaders } from "@/lib/security/rateLimit";
import { sanitizeNumber } from "@/lib/security/sanitize";
import {
  getClientIP,
  rateLimitedResponse,
  badRequestResponse,
} from "@/lib/security/apiAuth";
import { verifyRequestAuth } from "@/lib/auth/apiAuth";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";
import { adminDb } from "@/lib/firebaseAdmin";

const WEATHER_LIMIT = { windowMs: 10 * 60_000, max: 20 };

// Mapa de condiciones OWM → condición en español para Parte Diario
const CONDITION_MAP: Record<number, string> = {
  200: "Tormenta eléctrica",
  201: "Tormenta con lluvia",
  202: "Tormenta intensa",
  300: "Llovizna",
  301: "Llovizna moderada",
  302: "Llovizna intensa",
  500: "Lluvia ligera",
  501: "Lluvia moderada",
  502: "Lluvia intensa",
  503: "Lluvia muy intensa",
  504: "Lluvia extrema",
  511: "Lluvia helada",
  520: "Chubascos ligeros",
  521: "Chubascos moderados",
  522: "Chubascos intensos",
  600: "Nevada ligera",
  601: "Nevada moderada",
  602: "Nevada intensa",
  701: "Neblina",
  711: "Humo",
  721: "Bruma",
  741: "Niebla",
  751: "Arena",
  761: "Polvo",
  762: "Ceniza volcánica",
  781: "Tornado",
  800: "Despejado",
  801: "Pocas nubes",
  802: "Nubes dispersas",
  803: "Nublado parcial",
  804: "Muy nublado",
};

export interface WeatherResult {
  condicion: string; // Para Parte Diario
  descripcion: string; // descripción completa
  temperatura: number; // °C
  sensacionTermica: number; // °C
  humedad: number; // %
  viento: number; // km/h
  visibilidad: number; // km
  presion: number; // hPa
  icono: string; // código OWM (01d, 02n, etc.)
  iconoUrl: string; // URL directa del icono
  ciudad: string;
  pais: string;
  timestamp: number;
}

export async function GET(req: NextRequest) {
  const authResult = await verifyRequestAuth(req);
  if (authResult.error !== null) return authResult.error;
  const invitado = denyIfAnonimo(authResult.payload);
  if (invitado) return invitado;

  const ip = getClientIP(req);
  const rl = await checkRateLimitAsync(`weather:${ip}`, WEATHER_LIMIT);
  if (!rl.allowed) return rateLimitedResponse(Math.ceil(rl.resetIn / 1000));

  const params = req.nextUrl.searchParams;
  const lat = sanitizeNumber(params.get("lat"), -90, 90);
  const lng = sanitizeNumber(params.get("lng"), -180, 180);

  if (!lat && !lng)
    return badRequestResponse("Se requieren parámetros lat y lng.");
  if (Math.abs(lat) < 0.001 && Math.abs(lng) < 0.001)
    return badRequestResponse("Coordenadas inválidas.");

  // Prioridad: key guardada por la organización en Integraciones > env var.
  let apiKey: string | undefined;
  if (authResult.organizationId) {
    try {
      const snap = await adminDb()
        .collection("organizaciones")
        .doc(authResult.organizationId)
        .collection("integraciones")
        .doc("openweather")
        .get();
      apiKey = (snap.data()?.apiKey as string | undefined)?.trim() || undefined;
    } catch (err) {
      console.error("[/api/integraciones/openweather] Firestore:", err);
    }
  }
  apiKey ??= process.env.OPENWEATHER_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "OpenWeather no configurado. Agrégalo en Configuración → Integraciones, o define OPENWEATHER_API_KEY.",
      },
      { status: 503, headers: rateLimitHeaders(rl) },
    );
  }

  try {
    const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lng}&appid=${apiKey}&units=metric&lang=es`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6_000) });

    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as Record<
        string,
        unknown
      >;
      // El mensaje del proveedor se registra; al cliente solo un texto propio.
      console.error(
        `[openweather] HTTP ${res.status}:`,
        (err.message as string) ?? res.statusText,
      );
      return NextResponse.json(
        { error: "El servicio de clima no respondió. Intenta de nuevo más tarde." },
        { status: 502, headers: rateLimitHeaders(rl) },
      );
    }

    const d = (await res.json()) as {
      weather: { id: number; description: string; icon: string }[];
      main: {
        temp: number;
        feels_like: number;
        humidity: number;
        pressure: number;
      };
      wind: { speed: number };
      visibility: number;
      name: string;
      sys: { country: string };
    };

    const weatherId = d.weather[0]?.id ?? 800;
    const result: WeatherResult = {
      condicion:
        CONDITION_MAP[weatherId] ?? d.weather[0]?.description ?? "Despejado",
      descripcion: d.weather[0]?.description ?? "",
      temperatura: Math.round(d.main.temp),
      sensacionTermica: Math.round(d.main.feels_like),
      humedad: d.main.humidity,
      viento: Math.round((d.wind.speed ?? 0) * 3.6), // m/s → km/h
      visibilidad: Math.round((d.visibility ?? 10000) / 1000),
      presion: d.main.pressure,
      icono: d.weather[0]?.icon ?? "01d",
      iconoUrl: `https://openweathermap.org/img/wn/${d.weather[0]?.icon ?? "01d"}@2x.png`,
      ciudad: d.name ?? "",
      pais: d.sys?.country ?? "CL",
      timestamp: Date.now(),
    };

    return NextResponse.json(result, {
      headers: {
        ...rateLimitHeaders(rl),
        "Cache-Control": "private, max-age=900", // 15min cache
      },
    });
  } catch (err) {
    console.error("[/api/integraciones/openweather]", err);
    return NextResponse.json(
      { error: "No se pudo obtener el clima." },
      { status: 503 },
    );
  }
}
