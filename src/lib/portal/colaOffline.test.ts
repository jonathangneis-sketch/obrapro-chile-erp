import { beforeEach, describe, expect, it } from "vitest";
import {
  contarPendientesOffline,
  esRechazoDefinitivoDeMarca,
  eliminarMarcaOffline,
  guardarMarcaOffline,
  limpiarColaOffline,
  obtenerMarcasOffline,
  registrarFalloSincronizacion,
} from "./colaOffline";

describe("colaOffline", () => {
  beforeEach(async () => {
    await limpiarColaOffline();
  });

  it("guarda y recupera marcajes en orden cronológico (FIFO)", async () => {
    const ahora = Date.now();

    // Guardamos en orden no cronológico para comprobar que el sorting FIFO por timestampOfflineMs funciona
    await guardarMarcaOffline({
      trabajadorId: "trabajador-1",
      tipo: "salida",
      timestampOfflineMs: ahora + 5000,
      geolocalizacion: { lat: -33.45, lng: -70.65, precision: 15 },
    });

    await guardarMarcaOffline({
      trabajadorId: "trabajador-1",
      tipo: "entrada",
      timestampOfflineMs: ahora,
      geolocalizacion: null,
      fotoComprobacion: "data:image/jpeg;base64,abc",
    });

    await guardarMarcaOffline({
      trabajadorId: "trabajador-1",
      tipo: "inicio_colacion",
      timestampOfflineMs: ahora + 2000,
      geolocalizacion: { lat: -33.45, lng: -70.65, precision: 20 },
    });

    const pendientes = await obtenerMarcasOffline("trabajador-1");
    expect(pendientes).toHaveLength(3);

    // Debe ordenar por timestampOfflineMs ascendente (FIFO)
    expect(pendientes[0].tipo).toBe("entrada");
    expect(pendientes[1].tipo).toBe("inicio_colacion");
    expect(pendientes[2].tipo).toBe("salida");

    expect(pendientes[0].fotoComprobacion).toBe("data:image/jpeg;base64,abc");
    expect(pendientes[0].intentos).toBe(0);
  });

  it("filtra marcajes por trabajadorId", async () => {
    await guardarMarcaOffline({
      trabajadorId: "trabajador-A",
      tipo: "entrada",
      timestampOfflineMs: 1000,
      geolocalizacion: null,
    });

    await guardarMarcaOffline({
      trabajadorId: "trabajador-B",
      tipo: "entrada",
      timestampOfflineMs: 2000,
      geolocalizacion: null,
    });

    const marcasA = await obtenerMarcasOffline("trabajador-A");
    expect(marcasA).toHaveLength(1);
    expect(marcasA[0].trabajadorId).toBe("trabajador-A");

    const marcasB = await obtenerMarcasOffline("trabajador-B");
    expect(marcasB).toHaveLength(1);
    expect(marcasB[0].trabajadorId).toBe("trabajador-B");

    const total = await contarPendientesOffline();
    expect(total).toBe(2);

    const pendientesA = await contarPendientesOffline("trabajador-A");
    expect(pendientesA).toBe(1);
  });

  it("elimina una marca una vez sincronizada", async () => {
    const marca = await guardarMarcaOffline({
      trabajadorId: "trabajador-1",
      tipo: "entrada",
      timestampOfflineMs: 1000,
      geolocalizacion: null,
    });

    expect(await contarPendientesOffline()).toBe(1);

    await eliminarMarcaOffline(marca.id);

    expect(await contarPendientesOffline()).toBe(0);
  });

  it("registra reintentos fallidos y el motivo del fallo", async () => {
    const marca = await guardarMarcaOffline({
      trabajadorId: "trabajador-1",
      tipo: "salida",
      timestampOfflineMs: 1000,
      geolocalizacion: null,
    });

    await registrarFalloSincronizacion(marca.id, "503 Service Unavailable");

    const pendientes = await obtenerMarcasOffline();
    expect(pendientes[0].intentos).toBe(1);
    expect(pendientes[0].ultimoError).toBe("503 Service Unavailable");

    await registrarFalloSincronizacion(marca.id, "Timeout");
    const pendientes2 = await obtenerMarcasOffline();
    expect(pendientes2[0].intentos).toBe(2);
    expect(pendientes2[0].ultimoError).toBe("Timeout");
  });

  it("limpia toda la cola", async () => {
    await guardarMarcaOffline({
      trabajadorId: "t1",
      tipo: "entrada",
      timestampOfflineMs: 100,
      geolocalizacion: null,
    });
    await guardarMarcaOffline({
      trabajadorId: "t2",
      tipo: "salida",
      timestampOfflineMs: 200,
      geolocalizacion: null,
    });

    expect(await contarPendientesOffline()).toBe(2);

    await limpiarColaOffline();

    expect(await contarPendientesOffline()).toBe(0);
  });
});

describe("esRechazoDefinitivoDeMarca", () => {
  it("los rechazos de negocio sacan la marca de la cola", () => {
    for (const status of [400, 404, 409, 410, 422]) {
      expect(esRechazoDefinitivoDeMarca(status)).toBe(true);
    }
  });

  it("los 4xx transitorios NO la descartan: se reintenta más tarde", () => {
    for (const status of [401, 403, 408, 425, 429]) {
      expect(esRechazoDefinitivoDeMarca(status)).toBe(false);
    }
  });

  it("éxito y errores de servidor no son rechazo definitivo", () => {
    for (const status of [200, 204, 500, 502, 503]) {
      expect(esRechazoDefinitivoDeMarca(status)).toBe(false);
    }
  });
});
