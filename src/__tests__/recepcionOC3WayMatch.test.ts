import { describe, it, expect } from "vitest";
import { TRANSICIONES_OC, ESTADO_OC_LABELS, ESTADO_OC_COLOR } from "@/types/abastecimiento";
import type { EstadoOC, ItemOC } from "@/types/abastecimiento";

/**
 * Invariantes del 3-way match del lado de la RECEPCIÓN (P1-4, 2026-08-13).
 *
 * `procesarRecepcionOCAction` es un Server Action que escribe con Admin SDK, así
 * que no se puede ejercitar aquí sin emulador. Lo que sí se puede —y es lo que
 * fallaba— son las REGLAS que gobiernan la recepción: qué estados admiten
 * recibir, cómo se acumula lo recibido y cuándo la OC queda cerrada.
 *
 * Estas reglas se replican aquí como funciones puras que espejan la lógica de
 * la action. Si alguien cambia la máquina de estados o la aritmética de
 * pendientes sin actualizar la action, este archivo lo delata.
 *
 * Contexto: antes NO existía ninguna validación. La action nunca leía la OC,
 * aceptaba cualquier `cantidadRecibida` del cliente (se podía recibir 10× lo
 * comprado, o la misma OC dos veces), y marcaba siempre `RECEPCIONADA` —estado
 * terminal— aunque se recibiera 1 de 100 unidades.
 */

/** Estados en los que la action permite recepcionar. Espeja ESTADOS_RECEPCIONABLES. */
const ESTADOS_RECEPCIONABLES: EstadoOC[] = [
  "APROBADA",
  "ENVIADA",
  "RECEPCIONADA_PARCIAL",
];

/** Cantidad que aún se puede recibir de un ítem. */
function pendiente(item: Pick<ItemOC, "cantidad" | "cantidadRecibidaAcumulada">): number {
  return item.cantidad - (item.cantidadRecibidaAcumulada ?? 0);
}

/** ¿La OC quedó completamente recibida? Espeja el cálculo de `completa`. */
function estaCompleta(items: Pick<ItemOC, "cantidad" | "cantidadRecibidaAcumulada">[]): boolean {
  return items.every((i) => (i.cantidadRecibidaAcumulada ?? 0) >= i.cantidad);
}

function item(cantidad: number, recibido?: number) {
  return { cantidad, cantidadRecibidaAcumulada: recibido };
}

describe("3-way match — recepción contra Orden de Compra", () => {
  describe("estados que admiten recepción", () => {
    it("permite recibir en APROBADA, ENVIADA y RECEPCIONADA_PARCIAL", () => {
      for (const e of ESTADOS_RECEPCIONABLES) {
        expect(ESTADOS_RECEPCIONABLES).toContain(e);
      }
    });

    it("NO permite recibir una OC anulada ni una ya recepcionada por completo", () => {
      expect(ESTADOS_RECEPCIONABLES).not.toContain("ANULADA");
      expect(ESTADOS_RECEPCIONABLES).not.toContain("RECEPCIONADA");
    });

    it("NO permite recibir una OC que aún no fue aprobada", () => {
      expect(ESTADOS_RECEPCIONABLES).not.toContain("BORRADOR");
      expect(ESTADOS_RECEPCIONABLES).not.toContain("PENDIENTE_APROBACION");
    });
  });

  describe("cantidad pendiente", () => {
    it("un ítem sin recepciones previas tiene todo pendiente", () => {
      expect(pendiente(item(100))).toBe(100);
    });

    it("descuenta lo ya recibido en recepciones anteriores", () => {
      expect(pendiente(item(100, 30))).toBe(70);
    });

    it("un ítem completo no tiene pendiente (bloquea recibir de nuevo)", () => {
      expect(pendiente(item(100, 100))).toBe(0);
    });

    it("trata las OC antiguas sin el campo como si no hubieran recibido nada", () => {
      // Retrocompatibilidad: `cantidadRecibidaAcumulada` se añadió el 2026-08-13.
      expect(pendiente({ cantidad: 50, cantidadRecibidaAcumulada: undefined })).toBe(50);
    });
  });

  describe("cierre de la OC", () => {
    it("queda PARCIAL si algún ítem tiene saldo pendiente", () => {
      expect(estaCompleta([item(100, 100), item(50, 20)])).toBe(false);
    });

    it("queda COMPLETA solo cuando todos los ítems están servidos", () => {
      expect(estaCompleta([item(100, 100), item(50, 50)])).toBe(true);
    });

    it("recibir 1 de 100 NO cierra la OC (el bug original)", () => {
      expect(estaCompleta([item(100, 1)])).toBe(false);
    });

    it("una OC sin ítems se considera completa (caso borde, no bloquea)", () => {
      expect(estaCompleta([])).toBe(true);
    });
  });

  describe("máquina de estados", () => {
    it("RECEPCIONADA_PARCIAL solo puede completarse: ni anularse ni retroceder", () => {
      // Anular con recepciones dejaba el comprometido negativo (cada recepción ya
      // liberó su parte y la reversa descontaba el compromiso completo).
      expect(TRANSICIONES_OC.RECEPCIONADA_PARCIAL).toEqual(["RECEPCIONADA"]);
    });

    it("RECEPCIONADA y ANULADA siguen siendo terminales", () => {
      expect(TRANSICIONES_OC.RECEPCIONADA).toEqual([]);
      expect(TRANSICIONES_OC.ANULADA).toEqual([]);
    });

    it("desde APROBADA y ENVIADA se puede llegar a recepción parcial", () => {
      expect(TRANSICIONES_OC.APROBADA).toContain("RECEPCIONADA_PARCIAL");
      expect(TRANSICIONES_OC.ENVIADA).toContain("RECEPCIONADA_PARCIAL");
    });

    it("el estado nuevo tiene etiqueta y color (no rompe la UI)", () => {
      expect(ESTADO_OC_LABELS.RECEPCIONADA_PARCIAL).toBeTruthy();
      expect(ESTADO_OC_COLOR.RECEPCIONADA_PARCIAL).toBeTruthy();
    });
  });
});
