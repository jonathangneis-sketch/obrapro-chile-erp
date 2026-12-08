// `Mocked` se importa como TIPO: `vi` es un valor, no un namespace, así que
// `Mocked<T>` no compila (TS2503).
import { describe, it, expect, vi, beforeEach, type Mocked } from "vitest";
import { RRHHApplicationService } from "@/lib/services/rrhhApplicationService";
import { RRHHRepository } from "@/lib/repositories/RRHHRepo";
import { HRRepository } from "@/lib/repositories/HRRepository";

import type { User } from "firebase/auth";
import type { Trabajador } from "@/types/rrhh";
import type { AsistenciaDiaria } from "@/lib/domain/hr/remuneracionesTypes";

vi.mock("@/lib/repositories/RRHHRepo");
vi.mock("@/lib/repositories/HRRepository");

describe("RRHHApplicationService (Characterization Tests)", () => {
  let service: RRHHApplicationService;
  let mockRRHHRepo: Mocked<RRHHRepository>;
  let mockHRRepo: Mocked<HRRepository>;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new RRHHApplicationService();
    mockRRHHRepo = vi.mocked(new RRHHRepository());
    mockHRRepo = vi.mocked(new HRRepository());

    // Inyectar mocks (en TypeScript podemos forzar el acceso a propiedades privadas para tests)
    const serviceInterno = service as unknown as {
      rrhhRepo: Mocked<RRHHRepository>;
      hrRepo: Mocked<HRRepository>;
    };
    serviceInterno.rrhhRepo = mockRRHHRepo;
    serviceInterno.hrRepo = mockHRRepo;
  });

  describe("getNominaConAsistencia", () => {
    it("debe retornar activos y sus asistencias existentes", async () => {
      mockRRHHRepo.listTrabajadores.mockResolvedValue([
        {
          id: "1",
          nombres: "Juan",
          apellidos: "Perez",
          estado: "activo",
        } as unknown as Trabajador,
        {
          id: "2",
          nombres: "Ana",
          apellidos: "Gomez",
          estado: "finiquitado",
        } as unknown as Trabajador,
      ]);

      mockHRRepo.getAsistencia.mockResolvedValue({
        estado: "presente",
      } as unknown as AsistenciaDiaria);

      const result = await service.getNominaConAsistencia(
        "org1",
        "proj1",
        "2026-08-11",
      );

      expect(mockRRHHRepo.listTrabajadores).toHaveBeenCalledWith(
        "org1",
        "proj1",
      );
      // Solo el trabajador "1" es activo, el "2" es finiquitado
      expect(mockHRRepo.getAsistencia).toHaveBeenCalledTimes(1);
      expect(mockHRRepo.getAsistencia).toHaveBeenCalledWith(
        "1",
        "2026-08-11",
        "org1",
      );

      expect(result.activos.length).toBe(1);
      expect(result.activos[0].id).toBe("1");
      expect(result.existentes.length).toBe(1);
      expect(result.existentes[0]?.estado).toBe("presente");
    });
  });

  describe("guardarAsistenciaDelDia", () => {
    it("debe delegar el guardado si todos los presentes tienen partidaId", async () => {
      const registros = [
        { estado: "presente", partidaId: "partida1" },
        { estado: "ausente" },
      ];
      const mockUser = { uid: "user1" } as unknown as User;

      mockHRRepo.registrarAsistenciaDiaMasivo.mockResolvedValue([]);

      await service.guardarAsistenciaDelDia("proj1", registros, mockUser);

      expect(mockHRRepo.registrarAsistenciaDiaMasivo).toHaveBeenCalledWith(
        "proj1",
        registros,
        mockUser,
      );
    });

    it("debe rechazar si un trabajador presente no tiene partidaId asignada", async () => {
      const registros = [
        { estado: "presente" }, // falta partidaId
      ];
      const mockUser = { uid: "user1" } as unknown as User;

      await expect(
        service.guardarAsistenciaDelDia("proj1", registros, mockUser),
      ).rejects.toThrow(
        "Trabajadores 'Presentes' deben tener un Centro de Costo / Partida asignada.",
      );

      expect(mockHRRepo.registrarAsistenciaDiaMasivo).not.toHaveBeenCalled();
    });
  });
});
