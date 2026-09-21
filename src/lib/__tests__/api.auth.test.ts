import { describe, it, expect } from "vitest";
import { z } from "zod";

const AuthSchema = z.object({
  token: z.string().min(10, "Token muy corto"),
  organizationId: z.string().uuid("ID inválido"),
});

describe("API Auth Middleware & Zod Validation (api.auth)", () => {
  it("debe rechazar un payload sin token o con formato inválido", () => {
    const payload = { token: "123", organizationId: "no-uuid" };
    const result = AuthSchema.safeParse(payload);

    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = result.error.issues.map((e) => e.message);
      expect(errors).toContain("Token muy corto");
      expect(errors).toContain("ID inválido");
    }
  });

  it("debe aprobar un payload válido", () => {
    const payload = {
      token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      organizationId: "123e4567-e89b-12d3-a456-426614174000",
    };
    const result = AuthSchema.safeParse(payload);

    expect(result.success).toBe(true);
  });
});
