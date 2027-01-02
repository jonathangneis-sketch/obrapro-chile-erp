import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { calcularTasasSUSESO, resumirAccidentes } from "@/lib/engines/sso";
import SsoDashboardTab from "../SsoDashboardTab";
import SsoMemoriaTab from "../SsoMemoriaTab";

const nada = () => {};
const accidentes = [
  { id: "a", fecha: "2026-01-05", tipo: "grave" as const, diasPerdidos: 5, descripcion: "x", resuelto: false },
];
const resumen = resumirAccidentes(accidentes);
const tasas = (horasHombre: number) =>
  calcularTasasSUSESO({ accidentes: 1, diasPerdidos: 5, horasHombre });

const tablero = (hh: number) =>
  renderToStaticMarkup(
    <SsoDashboardTab horasHombre={hh} setHorasHombre={nada} trabajadores={0} setTrabajadores={nada} periodoMeses={6}
      setPeriodoMeses={nada} tasas={tasas(hh)} resumen={resumen} iperItems={[]} iperConNivel={[]} />,
  );
const memoria = (hh: number) =>
  renderToStaticMarkup(
    <SsoMemoriaTab proyectoId="o1" tasas={tasas(hh)} resumen={resumen} iperItems={[]} iperConNivel={[]} horasHombre={hh} />,
  );

describe("Prevención: tasas y textos legales", () => {
  it("con accidentes y sin horas-hombre no muestra tasa 0 «Bajo»", () => {
    expect(tablero(0)).toContain("Ingresa las horas-hombre");
    expect(tablero(0)).not.toContain(">Bajo<");
    expect(tablero(100_000)).toContain("10,0");
    expect(memoria(0)).toContain("—");
  });

  it("no presenta los indicadores internos como de SUSESO", () => {
    expect(tablero(1000)).not.toContain("SUSESO");
    expect(memoria(1000)).not.toContain("SUSESO");
    expect(tablero(1000)).toContain("días cargo");
  });

  it("la memoria cita el DS 44 y describe bien el DS 76", () => {
    expect(memoria(1000)).toContain("DS N°44");
    expect(memoria(1000)).toContain("artículo 66 bis");
    expect(memoria(1000)).not.toContain("Art. 5");
  });
});

describe("Prevención: trayecto fuera de las tasas", () => {
  it("el tablero y la memoria dicen cuántos de trayecto quedaron fuera", () => {
    const conTrayecto = resumirAccidentes([
      ...accidentes,
      { id: "t", fecha: "2026-01-06", tipo: "leve" as const, diasPerdidos: 2, descripcion: "x", resuelto: false, trayecto: true },
    ]);
    expect(conTrayecto.total).toBe(1);
    const html = renderToStaticMarkup(
      <SsoDashboardTab horasHombre={1000} setHorasHombre={nada} trabajadores={0} setTrabajadores={nada} periodoMeses={6}
        setPeriodoMeses={nada} tasas={tasas(1000)} resumen={conTrayecto} iperItems={[]} iperConNivel={[]} />,
    );
    expect(html).toContain("1 de trayecto (fuera del cálculo)");
    const mem = renderToStaticMarkup(
      <SsoMemoriaTab proyectoId="o1" tasas={tasas(1000)} resumen={conTrayecto} iperItems={[]} iperConNivel={[]} horasHombre={1000} />,
    );
    expect(mem).toContain("1 accidente(s) de trayecto");
  });
});
