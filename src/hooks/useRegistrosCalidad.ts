"use client";

/**
 * Lista en vivo de hormigonados o protocolos, y envío que funciona sin señal:
 * guarda en el equipo, no bloquea la pantalla y avisa si el servidor rechaza.
 */
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { calidadTerrenoService } from "@/lib/services/calidadTerrenoService";
import type { ColeccionCalidad, EscrituraCalidad, RegistrosCalidad } from "@/lib/repositories/CalidadTerrenoRepository";
import { anotarEnvio, cerrarEnvio, revisarEnvios, type EnvioPendiente } from "@/lib/utils/enviosPendientes";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";

interface Estado<T> {
  clave: string;
  lista: T[];
  desdeCache: boolean;
  error: boolean;
}

function avisarRechazo(e: EnvioPendiente, motivo?: string) {
  toast.error(`No se guardó «${e.etiqueta}». ${motivo ?? "El servidor no lo aceptó: revísalo e ingrésalo de nuevo."}`, {
    id: `rechazo-${e.id}-${e.actualizadoEn}`,
    duration: Infinity,
    closeButton: true,
  });
}

export function useRegistrosCalidad<C extends ColeccionCalidad>(coleccion: C, proyectoId: string, uid: string) {
  const clave = `obrapro:calidad:${uid}:${proyectoId}:${coleccion}`;
  const [estado, setEstado] = useState<Estado<RegistrosCalidad[C]> | null>(null);

  useEffect(() => {
    if (!proyectoId || !uid) return;
    return calidadTerrenoService.suscribir(
      proyectoId,
      coleccion,
      (lista, desdeCache) => {
        setEstado({ clave, lista, desdeCache, error: false });
        if (!desdeCache) revisarEnvios(clave, lista).forEach((e) => avisarRechazo(e));
      },
      () => setEstado((previo) => ({ clave, lista: previo?.clave === clave ? previo.lista : [], desdeCache: true, error: true })),
    );
  }, [clave, coleccion, proyectoId, uid]);

  /** Devuelve true si quedó guardado en el equipo (el servidor puede responder después). */
  const enviar = useCallback(
    (etiqueta: string, escribir: () => EscrituraCalidad): boolean => {
      let escritura: EscrituraCalidad;
      try {
        escritura = escribir();
      } catch (err) {
        toast.error(mensajeErrorUsuario(err, "No se pudo guardar."));
        return false;
      }
      const envio = { id: escritura.id, actualizadoEn: escritura.actualizadoEn, etiqueta };
      anotarEnvio(clave, envio);
      escritura.confirmado.then(
        () => cerrarEnvio(clave, envio),
        (err: unknown) => {
          cerrarEnvio(clave, envio);
          console.error(`[calidad] el servidor rechazó una escritura en ${coleccion}`, err);
          avisarRechazo(envio, mensajeErrorUsuario(err, "Inténtalo de nuevo."));
        },
      );
      toast.success(navigator.onLine ? "Guardado." : "Guardado en este equipo. Se enviará al volver la señal.");
      return true;
    },
    [clave, coleccion],
  );

  const vigente = estado?.clave === clave ? estado : null;
  return {
    lista: vigente?.lista ?? SIN_REGISTROS,
    cargando: !vigente,
    error: vigente?.error ?? false,
    /** Sin conexión con el servidor: la lista puede estar incompleta. */
    desdeCache: vigente?.desdeCache ?? false,
    enviar,
  };
}

const SIN_REGISTROS: never[] = [];
