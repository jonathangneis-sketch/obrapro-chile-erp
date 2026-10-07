"use client";
import { toast } from "sonner";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ProyectoRepository } from "@/lib/repositories/ProyectoRepository";
import { vistaProyecto, type VistaProyecto } from "@/lib/domain/proyectos/vistaProyecto";
import { consultaDireccion, geocodificar } from "@/lib/services/geocodificacionService";
import { MapPin } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { BackLink } from "@/components/kernel/BackLink";
import type { Proyecto } from "./MapComponent";

const MapComponent = dynamic(() => import("./MapComponent"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center text-[var(--text-muted)]">
      Cargando motores de mapeo...
    </div>
  ),
});

const MAX_GEOCODIFICACIONES = 8; // el proxy permite 10 req/min por IP
const CLAVE_CACHE = "mapaObras:geocache:v1";

type Cache = Record<string, { lat: number; lng: number } | null>;

function leerCache(): Cache {
  try {
    return JSON.parse(sessionStorage.getItem(CLAVE_CACHE) || "{}") as Cache;
  } catch {
    return {};
  }
}
function guardarCache(c: Cache) {
  try {
    sessionStorage.setItem(CLAVE_CACHE, JSON.stringify(c));
  } catch {
    /* sin almacenamiento: se geocodifica de nuevo en la próxima visita */
  }
}

export default function MapaProyectosPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<Proyecto[]>([]);
  const [sinUbicacion, setSinUbicacion] = useState<VistaProyecto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");
    if (isGuest || !sesion?.organizationId || !user) {
      setLoading(false);
      return;
    }

    let cancelado = false;
    const fetchData = async () => {
      try {
        const docs = await ProyectoRepository.getAll();
        const vigentes = docs
          .map((d) => vistaProyecto(d as unknown as Record<string, unknown>))
          .filter((v) => v.fase === "ejecucion" || v.fase === "pausado" || v.fase === "recepcion");

        const conCoords: Proyecto[] = [];
        const pendientes: VistaProyecto[] = [];
        for (const v of vigentes) {
          if (v.lat !== null && v.lng !== null) {
            conCoords.push({ id: v.id, nombre: v.nombre, cliente: v.cliente, comuna: v.comuna, region: v.region, estado: v.etiquetaFase, lat: v.lat, lng: v.lng });
          } else {
            pendientes.push(v);
          }
        }
        if (!cancelado) {
          setItems(conCoords);
          setSinUbicacion(pendientes);
          setLoading(false);
        }

        // Proyectos sin coordenadas: se ubican por dirección/comuna (máx. 8, en
        // serie, con caché de sesión). Nunca se dibujan en posiciones inventadas.
        const cache = leerCache();
        const idToken = await user.getIdToken();
        let llamadas = 0;
        const aun: VistaProyecto[] = [];
        for (const v of pendientes) {
          if (cancelado) return;
          const consulta = consultaDireccion({ direccion: v.direccion, comuna: v.comuna, region: v.region });
          if (!v.comuna && !v.direccion) {
            aun.push(v);
            continue;
          }
          let coords = cache[consulta];
          if (coords === undefined && llamadas < MAX_GEOCODIFICACIONES) {
            llamadas += 1;
            coords = await geocodificar(consulta, idToken);
            cache[consulta] = coords;
          }
          if (coords) {
            conCoords.push({ id: v.id, nombre: v.nombre, cliente: v.cliente, comuna: v.comuna, region: v.region, estado: v.etiquetaFase, lat: coords.lat, lng: coords.lng });
          } else {
            aun.push(v);
          }
        }
        guardarCache(cache);
        if (!cancelado) {
          setItems([...conCoords]);
          setSinUbicacion(aun);
        }
      } catch (err) {
        console.error("Error fetching proyectos", err);
        if (!cancelado) {
          setError(true);
          toast.error("No se pudieron cargar los proyectos del mapa.");
          setLoading(false);
        }
      }
    };
    void fetchData();
    return () => {
      cancelado = true;
    };
  }, [user, sesion]);

  if (loading) {
    return (
      <div className="flex min-h-[50dvh] py-24 w-full items-center justify-center bg-[var(--bg-elevated)]">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-[var(--status-info)]" />
          <p className="text-xs font-bold uppercase tracking-widest text-[var(--text-muted)]">
            Sincronizando satélites...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-full flex-col overflow-hidden bg-[var(--bg-elevated)] p-4 @xl:p-6 @3xl:p-12">
      {/* Ethereal Background glow */}
      <div className="pointer-events-none absolute left-1/2 top-0 h-[500px] w-full max-w-[1000px] -translate-x-1/2 opacity-20">
        <div className="absolute inset-0 rounded-full bg-gradient-to-b from-[color-mix(in_srgb,var(--status-info)_20%,transparent)] via-transparent to-transparent blur-3xl" />
      </div>

      <div className="relative z-10 mx-auto flex w-full max-w-[1400px] flex-col gap-6 flex-grow">
        {/* BACK BUTTON */}
        <div className="mb-2">
          <BackLink href="/dashboard/proyectos" label="Volver a Proyectos" />
        </div>

        {/* HEADER */}
        <div className="flex flex-col gap-6">
          <div className="min-w-0">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--ink)_5%,transparent)] bg-[color-mix(in_srgb,var(--ink)_3%,transparent)] px-3 py-1">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--status-info)]" />
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
                Hub de Operaciones
              </p>
            </div>

            <h1 className="m-0 text-4xl @xl:text-5xl font-black tracking-tighter text-[var(--text-primary)] @3xl:text-6xl break-words">
              Mapa de <span className="font-serif font-normal italic text-[var(--status-info)]">Obras</span>
            </h1>
            <p className="mt-4 max-w-2xl text-base font-medium leading-relaxed text-[var(--text-muted)]">
              Ubicación satelital y distribución geográfica en tiempo real de todos los proyectos activos en el portafolio.
            </p>
          </div>
        </div>

        {error && (
          <div role="alert" className="border border-[var(--status-error)] p-4 text-sm text-[var(--status-error)]">
            No se pudieron cargar los proyectos. Recarga la página para reintentar.
          </div>
        )}

        {/* MAP CONTAINER */}
        <div className="mt-4 flex flex-grow flex-col rounded-none border border-[color-mix(in_srgb,var(--ink)_4%,transparent)] bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] p-2">
          <div className="relative h-full min-h-[420px] @3xl:min-h-[600px] w-full overflow-hidden rounded-none border border-[color-mix(in_srgb,var(--ink)_3%,transparent)] bg-[var(--bg-surface)] shadow-sm">
            <MapComponent proyectos={items} />
          </div>
        </div>

        {sinUbicacion.length > 0 && (
          <div className="border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
            <p className="mb-2 text-xs font-bold uppercase tracking-widest text-[var(--text-muted)]">
              Obras sin ubicación en el mapa ({sinUbicacion.length})
            </p>
            <ul className="flex flex-col gap-1 text-sm text-[var(--text-secondary)] break-words">
              {sinUbicacion.map((p) => (
                <li key={p.id}>
                  <Link href={`/dashboard/proyectos/${p.id}/resumen`} className="font-semibold text-[var(--primary)]">
                    {p.nombre}
                  </Link>{" "}
                  — no se pudo ubicar: falta dirección o comuna en la ficha de la obra.
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
