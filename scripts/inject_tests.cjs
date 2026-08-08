const fs = require('fs');
const path = require('path');

const targetPath = path.join('c:', 'Estudios MVP', 'src', 'lib', 'engines', '__tests__', 'cubicacionEngine.test.ts');
let content = fs.readFileSync(targetPath, 'utf8');

const newTests = `
  describe("Nuevos Motores Críticos (Sprint 1)", () => {
    it("Traslapes (A/B/C) - Cálculo de empalmes", () => {
      const res = calcularLineaEspecializada("traslapes", { cantidad: 5, diametro: "12" }, "Empalmes pilar");
      expect(res.resultado.cantidadNeta).toBe(5);
      expect(res.resultado.unidad).toBe("un");
    });
    
    it("Recubrimientos - 50/70mm Art7.7", () => {
      const res = calcularLineaEspecializada("recubrimientos", { area: 10, espesor: 5 }, "Recubrimiento losa");
      expect(res.resultado.cantidadNeta).toBe(10);
      expect(res.resultado.unidad).toBe("m2");
    });
  });

  describe("Nuevos Motores de Obra (Sprint 2)", () => {
    it("Cerámica - 10% merma y saco adhesivo", () => {
      const res = calcularLineaEspecializada("ceramica", { largo: 5, ancho: 5 }, "Piso baño");
      expect(res.resultado.cantidadNeta).toBe(25); // 5x5
      expect(res.resultado.cantidadConMerma).toBe(27.5); // 10% merma
      expect(res.resultado.insumos[0].material).toBe("Cerámica");
      expect(res.resultado.insumos[1].material).toBe("Adhesivo Cerámico");
      expect(res.resultado.insumos[1].cantidad).toBe(4); // Math.ceil(25 * 4 / 25) = 4
    });

    it("Metalcon - Perfilería básica", () => {
      const res = calcularLineaEspecializada("metalcon", { largo: 100 }, "Estructura tabique");
      expect(res.resultado.cantidadNeta).toBe(100);
      expect(res.resultado.cantidadConMerma).toBe(105);
    });

    it("Radier - Volumen de hormigón", () => {
      const res = calcularLineaEspecializada("radier", { area: 50, espesor: 10 }, "Radier estacionamiento");
      expect(res.resultado.cantidadNeta).toBe(5); // 50 * 0.1 = 5m3
      expect(res.resultado.cantidadConMerma).toBe(5.25); // 5 * 1.05
    });
  });
`;

content = content.replace(
  '});\r\n\r\n// ── Pruebas de consolidación de presupuesto',
  '});\n' + newTests + '\n// ── Pruebas de consolidación de presupuesto'
);
content = content.replace(
  '});\n\n// ── Pruebas de consolidación de presupuesto',
  '});\n' + newTests + '\n// ── Pruebas de consolidación de presupuesto'
);

fs.writeFileSync(targetPath, content, 'utf8');
console.log("Injected tests successfully.");
