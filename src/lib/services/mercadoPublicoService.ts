import type { MPLicitacionItem } from "@/lib/domain/licitaciones/LicitacionTypes";

const MP_API_BASE = "https://api.mercadopublico.cl/servicios/v1/publico";

export class MercadoPublicoService {
  private ticket: string;

  constructor() {
    this.ticket = process.env.MERCADO_PUBLICO_TICKET || "";
  }

  /**
   * Obtiene licitaciones desde la API oficial de Mercado Público.
   * La API permite consultar por fecha o estado (Publicada).
   */
  async fetchLicitacionesActivas(estado: string = "publicada"): Promise<MPLicitacionItem[]> {
    if (!this.ticket) {
      console.warn("⚠️ MERCADO_PUBLICO_TICKET no está configurado. Usando modo MOCK.");
      return this.getMockLicitaciones();
    }

    try {
      const url = `${MP_API_BASE}/licitaciones.json?ticket=${this.ticket}&estado=${estado}`;
      console.log(`📡 Fetching: ${url}`);
      
      const res = await fetch(url, {
        method: "GET",
        headers: { "Content-Type": "application/json" }
      });

      if (!res.ok) {
        throw new Error(`MP API Error: ${res.statusText}`);
      }

      const data = await res.json();
      return data.Listado || [];
    } catch (error) {
      console.error("Error obteniendo licitaciones de Mercado Público:", error);
      return [];
    }
  }

  /**
   * Datos Mock para el entorno local y demos si no hay TICKET de ChileCompra.
   */
  private getMockLicitaciones(): MPLicitacionItem[] {
    return [
      {
        CodigoExterno: "1055-3-L126",
        Nombre: "Mantención demarcación vial Ruta 68 - V Región",
        CodigoEstado: 5,
        Estado: "Publicada",
        FechaCierre: "2026-08-20T15:00:00",
        MontoEstimado: 25000000,
        Comprador: {
          NombreOrganismo: "Dirección de Vialidad MOP",
          RegionUnidad: "Región de Valparaíso"
        }
      },
      {
        CodigoExterno: "2234-15-LE26",
        Nombre: "Reparación asfáltica sector oriente Providencia",
        CodigoEstado: 5,
        Estado: "Publicada",
        FechaCierre: "2026-08-25T18:00:00",
        MontoEstimado: 45000000,
        Comprador: {
          NombreOrganismo: "Municipalidad de Providencia",
          RegionUnidad: "Región Metropolitana de Santiago"
        }
      }
    ];
  }
}

export const mercadoPublicoService = new MercadoPublicoService();
