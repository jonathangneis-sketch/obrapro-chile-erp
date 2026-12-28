import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ensureOrgClaim } from "../claimEmpresa";

const pedir = vi.fn();
const usuario = (claims: Record<string, unknown>) => ({
  getIdTokenResult: vi.fn().mockResolvedValue({ claims }),
  getIdToken: vi.fn().mockResolvedValue("tok"),
});
type U = Parameters<typeof ensureOrgClaim>[0];

beforeEach(() => {
  pedir.mockReset().mockResolvedValue({ ok: true });
  vi.stubGlobal("fetch", pedir);
});
afterEach(() => vi.unstubAllGlobals());

describe("ensureOrgClaim", () => {
  it("token completo: no pide nada", async () => {
    const completo = usuario({ organizationId: "o1", role: "owner", rolAplicacion: "SUPER_ADMIN" });
    expect(await ensureOrgClaim(completo as unknown as U, "o1")).toBe(false);
    expect(pedir).not.toHaveBeenCalled();
  });

  it.each([
    ["sin rol de aplicación (cuenta antigua)", { organizationId: "o1", role: "owner" }],
    ["con un rol que no existe", { organizationId: "o1", role: "editor", rolAplicacion: "editor" }],
    ["sin tenencia", { organizationId: "o1", rolAplicacion: "ADMIN" }],
    ["de otra empresa", { organizationId: "o2", role: "owner", rolAplicacion: "SUPER_ADMIN" }],
    ["sin nada", {}],
  ])("token %s: lo pide al servidor y lo refresca", async (_n, claims) => {
    const u = usuario(claims);
    expect(await ensureOrgClaim(u as unknown as U, "o1")).toBe(true); // avisa para renovar la cookie
    expect(JSON.parse(pedir.mock.calls[0][1].body)).toEqual({ idToken: "tok", organizationId: "o1" });
    expect(u.getIdToken).toHaveBeenLastCalledWith(true);
  });

  it("si el servidor lo niega no refresca ni lanza", async () => {
    pedir.mockResolvedValue({ ok: false });
    const u = usuario({});
    await expect(ensureOrgClaim(u as unknown as U, "o1")).resolves.toBe(false);
    expect(u.getIdToken).not.toHaveBeenCalledWith(true);
  });
});
