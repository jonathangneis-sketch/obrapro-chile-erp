import { IObraForecastRepository } from "../domain/repositories/ObraForecastRepository";
import { ObraForecast } from "../domain/entities/ObraForecast";
import { Money } from "../domain/value-objects/Money";

export interface CreateForecastParams {
  orgId: string;
  obraId: string;
  bac: number;
  incurrido: number;
  comprometido: number;
  avanceFisicoPct: number;
  creadoPor: string;
  eacAjustado?: number;
  justificacion?: string;
}

export interface ApproveForecastParams {
  orgId: string;
  obraId: string;
  eacAprobado: number;
  aprobadoPor: string;
  justificacion: string;
}

export class ForecastApplicationService {
  constructor(private readonly repo: IObraForecastRepository) {}

  async createForecast(params: CreateForecastParams): Promise<ObraForecast> {
    const latest = await this.repo.getLatest(params.orgId, params.obraId);
    const version = latest ? latest.version + 1 : 1;

    let cpi: number | undefined;
    if (params.incurrido > 0) {
      const ev = params.bac * params.avanceFisicoPct;
      cpi = ev / params.incurrido;
    }

    let eacCalculado: Money | undefined;
    if (cpi && cpi > 0) {
      eacCalculado = new Money(Math.round(params.bac / cpi), "CLP");
    }
    
    const eacAjustado = params.eacAjustado ? new Money(params.eacAjustado, "CLP") : undefined;
    const eacFinalAmount = eacAjustado ? eacAjustado.amount : (eacCalculado ? eacCalculado.amount : params.bac);
    const varianzaAbsoluta = new Money(eacFinalAmount - params.bac, "CLP");
    const varianzaPct = params.bac > 0 ? varianzaAbsoluta.amount / params.bac : 0;

    const props = {
      orgId: params.orgId,
      obraId: params.obraId,
      bac: new Money(params.bac, "CLP"),
      eacCalculado,
      eacAjustado,
      eacAprobado: undefined,
      cpi,
      varianzaAbsoluta,
      varianzaPct,
      version,
      justificacion: params.justificacion,
      actualizadoEn: new Date(),
      actualizadoPor: params.creadoPor,
    };

    const forecast = new ObraForecast(props);
    await this.repo.save(forecast);

    return forecast;
  }

  async approveEAC(params: ApproveForecastParams): Promise<ObraForecast> {
    const latest = await this.repo.getLatest(params.orgId, params.obraId);
    if (!latest) {
      throw new Error(`No hay forecast previo para la obra ${params.obraId}`);
    }

    const eacAprobado = new Money(params.eacAprobado, "CLP");
    const varianzaAbsoluta = new Money(eacAprobado.amount - latest.bac.amount, "CLP");
    const varianzaPct = latest.bac.amount > 0 ? varianzaAbsoluta.amount / latest.bac.amount : 0;

    const props = {
      orgId: params.orgId,
      obraId: params.obraId,
      bac: latest.bac,
      eacCalculado: latest.eacCalculado,
      eacAjustado: latest.eacAjustado,
      eacAprobado,
      cpi: latest.cpi,
      varianzaAbsoluta,
      varianzaPct,
      version: latest.version + 1,
      justificacion: params.justificacion,
      actualizadoEn: new Date(),
      actualizadoPor: params.aprobadoPor,
    };

    const newForecast = new ObraForecast(props);
    await this.repo.save(newForecast);

    return newForecast;
  }

  async getLatestForecast(orgId: string, obraId: string): Promise<ObraForecast | null> {
    return this.repo.getLatest(orgId, obraId);
  }

  async getForecastHistory(orgId: string, obraId: string): Promise<ObraForecast[]> {
    return this.repo.getHistory(orgId, obraId);
  }
}
