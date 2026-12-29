import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AvisoHorasExtraSinCalcular } from "../AvisoHorasExtraSinCalcular";

describe("AvisoHorasExtraSinCalcular", () => {
  it("nombra a quienes tienen horas extra, y calla si no hay", () => {
    expect(renderToStaticMarkup(<AvisoHorasExtraSinCalcular nombres={["Ana Soto"]} />)).toContain("Ana Soto");
    expect(renderToStaticMarkup(<AvisoHorasExtraSinCalcular nombres={[]} />)).toBe("");
    expect(renderToStaticMarkup(<AvisoHorasExtraSinCalcular nombres={null} />)).toContain("No pudimos revisar");
  });
});
