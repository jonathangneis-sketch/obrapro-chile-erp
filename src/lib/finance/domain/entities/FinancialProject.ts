import { ProjectId } from "../value-objects/Ids";
import { Contract } from "./Contract";
import { Budget } from "./Budget";

/**
 * Representa la salud financiera de la obra.
 * Conecta el Presupuesto (Costos esperados) con el Contrato (Ingresos esperados).
 */
export class FinancialProject {
  constructor(
    public readonly id: ProjectId,
    public readonly name: string,
    public readonly activeContract: Contract,
    public readonly activeBudget: Budget
  ) {}
}
