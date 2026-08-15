import { ObraForecast } from "../entities/ObraForecast";

export interface IObraForecastRepository {
  /** Obtiene la última versión del forecast para una obra */
  getLatest(orgId: string, obraId: string): Promise<ObraForecast | null>;
  
  /** Obtiene todas las versiones históricas */
  getHistory(orgId: string, obraId: string): Promise<ObraForecast[]>;
  
  /** Guarda una nueva versión del forecast */
  save(forecast: ObraForecast): Promise<void>;
}
