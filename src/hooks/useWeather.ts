/**
 * OBRAPRO CHILE — Hook: useWeather
 * Obtiene el clima actual para las coordenadas dadas, cacheando por 15 min.
 */

import { useState, useCallback, useRef } from "react";
import { auth } from "@/lib/firebase";

export interface WeatherData {
  condicion: string;
  temperatura: number;
  sensacionTermica: number;
  humedad: number;
  viento: number;
  visibilidad: number;
  presion: number;
  icono: string;
  iconoUrl: string;
  ciudad: string;
  timestamp: number;
}

interface State {
  data: WeatherData | null;
  loading: boolean;
  error: string | null;
  lastCoords: string | null;
}

const CACHE: Map<string, { data: WeatherData; expiresAt: number }> = new Map();
const CACHE_TTL = 15 * 60 * 1000; // 15 min

export function useWeather() {
  const [state, setState] = useState<State>({
    data: null,
    loading: false,
    error: null,
    lastCoords: null,
  });
  const abortRef = useRef<AbortController | null>(null);

  const fetchWeather = useCallback(async (lat: number, lng: number): Promise<WeatherData | undefined> => {
    if (Math.abs(lat) < 0.001 && Math.abs(lng) < 0.001) return undefined;

    const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;

    // Cache hit
    const cached = CACHE.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      setState({
        data: cached.data,
        loading: false,
        error: null,
        lastCoords: key,
      });
      return cached.data;
    }

    abortRef.current?.abort();
    abortRef.current = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));

    try {
      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch(
        `/api/integraciones/openweather?lat=${lat}&lng=${lng}`,
        {
          signal: abortRef.current.signal,
          headers: idToken ? { Authorization: `Bearer ${idToken}` } : {},
        },
      );

      if (!res.ok) {
        const err = (await res
          .json()
          .catch(() => ({ error: "Error desconocido" }))) as { error?: string };
        throw new Error((err.error as string) ?? `HTTP ${res.status}`);
      }

      const data: WeatherData = (await res.json()) as WeatherData;
      CACHE.set(key, { data, expiresAt: Date.now() + CACHE_TTL });
      setState({ data, loading: false, error: null, lastCoords: key });
      return data;
    } catch (err) {
      if ((err as Error).name === "AbortError") return undefined;
      setState((s) => ({
        ...s,
        loading: false,
        error: (err as Error).message,
      }));
      throw err;
    }
  }, []);

  return { ...state, fetchWeather };
}
