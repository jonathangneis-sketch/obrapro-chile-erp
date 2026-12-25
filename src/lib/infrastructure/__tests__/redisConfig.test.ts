import { describe, expect, it } from "vitest";
import { resolverConfigRedis } from "../redisConfig";

describe("resolverConfigRedis (EST-08: una sola regla para middleware y rutas)", () => {
  it("usa UPSTASH_* cuando están completas", () => {
    expect(
      resolverConfigRedis({ UPSTASH_REDIS_REST_URL: "https://u.test", UPSTASH_REDIS_REST_TOKEN: "t1" }),
    ).toEqual({ url: "https://u.test", token: "t1", origen: "UPSTASH" });
  });

  it("acepta KV_* (lo que inyecta Vercel) cuando no hay UPSTASH_*", () => {
    expect(
      resolverConfigRedis({ KV_REST_API_URL: "https://k.test", KV_REST_API_TOKEN: "t2" }),
    ).toEqual({ url: "https://k.test", token: "t2", origen: "KV" });
  });

  it("si hay ambas, gana UPSTASH_*", () => {
    const r = resolverConfigRedis({
      UPSTASH_REDIS_REST_URL: "https://u.test",
      UPSTASH_REDIS_REST_TOKEN: "t1",
      KV_REST_API_URL: "https://k.test",
      KV_REST_API_TOKEN: "t2",
    });
    expect(r?.origen).toBe("UPSTASH");
  });

  it("nunca mezcla la URL de un par con el token del otro", () => {
    expect(
      resolverConfigRedis({ UPSTASH_REDIS_REST_URL: "https://u.test", KV_REST_API_TOKEN: "t2" }),
    ).toBeNull();
  });

  it("un par UPSTASH incompleto no tapa a un par KV completo", () => {
    const r = resolverConfigRedis({
      UPSTASH_REDIS_REST_URL: "https://u.test",
      KV_REST_API_URL: "https://k.test",
      KV_REST_API_TOKEN: "t2",
    });
    expect(r?.origen).toBe("KV");
  });

  it("vacío o PENDIENTE cuenta como no configurado", () => {
    expect(resolverConfigRedis({ UPSTASH_REDIS_REST_URL: "PENDIENTE", UPSTASH_REDIS_REST_TOKEN: "x" })).toBeNull();
    expect(resolverConfigRedis({ KV_REST_API_URL: "  ", KV_REST_API_TOKEN: "x" })).toBeNull();
    expect(resolverConfigRedis({})).toBeNull();
  });
});
