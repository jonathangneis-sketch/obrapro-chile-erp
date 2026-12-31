// @vitest-environment jsdom
/** El finiquito masivo usa la misma UF que el individual: la del mes anterior al pago (Art. 172). */
import { afterEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ getDelPeriodo: vi.fn(async () => ({ uf: 39_000, fecha: "2026-11-30", fuente: "cmf" })), getHoy: vi.fn() }));
vi.mock("@/lib/services/indicadoresEconomicosService", () => ({
  indicadoresEconomicosService: { getDelPeriodoOFallback: h.getDelPeriodo, getHoy: h.getHoy },
  esIndicadorDeRespaldo: () => false,
}));
vi.mock("@/lib/services/projectApplicationService", () => ({
  projectApplicationService: { listByOrganization: async () => [] },
}));
vi.mock("@/lib/services/rrhhDocumentosApplicationService", () => ({ rrhhDocumentosApplicationService: {} }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { desmontarTodo, montarPantalla } from "@/components/engineering/sso/__tests__/domMinimo";
import { fechaUFTopeFiniquito } from "@/lib/domain/hr/finiquitoCalculos";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import FiniquitoMasivoModal from "../FiniquitoMasivoModal";

afterEach(() => desmontarTodo());

it("pide la UF del mes anterior al pago aunque todavía no se elija la fecha de término", async () => {
  await montarPantalla(<FiniquitoMasivoModal isOpen onClose={() => {}} organizationId="org1" onSaved={() => {}} />);
  await vi.waitFor(() => expect(h.getDelPeriodo).toHaveBeenCalled());
  expect(h.getDelPeriodo).toHaveBeenCalledWith(fechaUFTopeFiniquito(fechaISOChile())!.slice(0, 7));
  expect(h.getHoy).not.toHaveBeenCalled();
});
