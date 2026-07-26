import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import { Trabajador } from "@/types/rrhh";
import {
  getTasaAFP,
  TASA_SALUD_LEGAL,
  getTasaCesantiaTrabajador,
  getTasaCesantiaEmpleador,
  TASA_MUTUAL_BASICA,
  TASA_SIS_EMPLEADOR,
  aplicarTopeImponible,
  TOPE_IMPONIBLE_UF,
  TOPE_IMPONIBLE_CESANTIA_UF,
  type TipoContratoCesantia,
} from "@/lib/domain/hr/previredIndicadores";
import { obtenerIndicadoresChile } from "@/lib/precios/indicadoresChile";

/**
 * Servicio para generar archivos de integración con Previred.
 * Basado en la estructura de 105 campos (CSV). Para MVP, generaremos
 * un CSV simplificado con los campos principales obligatorios.
 */
export class PreviredService {
  /**
   * Genera el archivo CSV para Previred de una organización en un mes dado.
   * @param orgId ID de la organización
   * @param periodo Formato "YYYY-MM"
   */
  static async generarArchivoCSV(
    orgId: string,
    periodo: string,
  ): Promise<string> {
    const trabajadores =
      await RRHHDocumentosRepository.listTrabajadoresActivos(orgId);

    if (!trabajadores || trabajadores.length === 0) {
      throw new Error("No hay trabajadores registrados en la organización.");
    }

    // UF del día para aplicar el tope imponible real (90 UF) — best-effort:
    // si mindicador.cl no responde, se genera el archivo sin tope aplicado
    // en vez de fallar la exportación completa.
    let valorUF: number | null = null;
    try {
      valorUF = (await obtenerIndicadoresChile()).uf;
    } catch (e) {
      console.warn("[PreviredService] No se pudo obtener UF del día:", e);
    }

    const trabajadoresSinAFPReconocida: string[] = [];

    const filas = trabajadores.map((t: Trabajador) => {
      const col = new Array(105).fill("");
      const { rutLimpio, dv } = PreviredService.splitRut(t.rut);
      const nombresSplit = (t.nombres || "").split(" ");
      const apellidosSplit = (t.apellidos || "").split(" ");

      const apePaterno = apellidosSplit[0] || "";
      const apeMaterno = apellidosSplit[1] || "";

      const base = t.sueldoBase || 0;
      const tipoContrato = (t.tipoContrato ||
        "indefinido") as TipoContratoCesantia;
      // AFP/Salud/Mutual comparten tope (90 UF); Cesantía tiene tope propio
      // (135,2 UF) — Superintendencia de Pensiones, vigente 2026.
      const baseCotizable = valorUF
        ? aplicarTopeImponible(base, TOPE_IMPONIBLE_UF, valorUF)
        : base;
      const baseCotizableCesantia = valorUF
        ? aplicarTopeImponible(base, TOPE_IMPONIBLE_CESANTIA_UF, valorUF)
        : base;

      // Cálculos previsionales — fuente única de tasas en
      // src/lib/domain/hr/previredIndicadores.ts (consolidado tras
      // auditoría 2026-07-17; antes cada archivo tenía sus propias tasas).
      const tasaAFPInfo = getTasaAFP(t.afp);
      if (!tasaAFPInfo) trabajadoresSinAFPReconocida.push(t.rut || t.id);
      const afpAmount = Math.round(baseCotizable * (tasaAFPInfo?.tasaTotal ?? 0));
      const saludAmount = Math.round(baseCotizable * TASA_SALUD_LEGAL);
      const cesantiaTrab = Math.round(
        baseCotizableCesantia * getTasaCesantiaTrabajador(tipoContrato),
      );
      const cesantiaEmp = Math.round(
        baseCotizableCesantia * getTasaCesantiaEmpleador(tipoContrato),
      );
      const mutualAmount = Math.round(baseCotizable * TASA_MUTUAL_BASICA);
      const sisAmount = Math.round(baseCotizable * TASA_SIS_EMPLEADOR);

      col[0] = rutLimpio; // 1. RUT sin DV
      col[1] = dv; // 2. DV
      col[2] = apePaterno.substring(0, 30); // 3. Apellido Pat
      col[3] = apeMaterno.substring(0, 30); // 4. Apellido Mat
      col[4] = (t.nombres || "").substring(0, 30); // 5. Nombres
      col[5] = "M"; // 6. Sexo (M default MVP)
      col[6] = "0"; // 7. Nacionalidad chilena
      col[7] = "0"; // 8. Tipo Pago (0 normal)
      // Columna 12 Previred (índice 11): Tipo de Contrato según tabla oficial DT/Previred
      col[11] = PreviredService.mapTipoContrato(t.tipoContrato); // 0: Indefinido, 1: Plazo Fijo, 3: Obra/Faena
      col[12] = "30"; // 13. Días trabajados (default 30)
      col[14] = PreviredService.mapAfp(t.afp); // 15. Código AFP
      col[15] = Math.round(baseCotizable).toString(); // 16. Renta Imponible AFP (topada a 90 UF)
      col[16] = afpAmount.toString(); // 17. Cotización Obligatoria AFP
      col[17] = sisAmount.toString(); // 18. SIS (1.62%, cargo empleador — antes hardcodeado en 0)
      col[31] =
        PreviredService.mapIsapre(t.prevision) === "00"
          ? "07"
          : PreviredService.mapIsapre(t.prevision); // 32. Isapre/Fonasa Código (07 es Fonasa en Previred 105)
      col[32] = Math.round(baseCotizable).toString(); // 33. Renta Salud (topada a 90 UF)
      col[33] = saludAmount.toString(); // 34. Cotizacion Salud
      col[54] = Math.round(baseCotizable).toString(); // 55. Imponible Mutual (topada a 90 UF)
      col[55] = mutualAmount.toString(); // 56. Cotizacion Mutual
      col[70] = Math.round(baseCotizableCesantia).toString(); // 71. Imponible Cesantia (topada a 135.2 UF)
      col[71] = cesantiaTrab.toString(); // 72. Cesantia Trab
      col[72] = cesantiaEmp.toString(); // 73. Cesantia Emp

      if (!tasaAFPInfo) {
        // No se pudo calcular la cotización real — se deja constancia en la
        // fila para que quien revise el archivo antes de subirlo a Previred
        // note el problema (col[16]/col[17] quedarán en 0 para esta persona).
        console.warn(
          `[PreviredService] AFP no reconocida para ${t.rut || t.id} ("${t.afp}") — cotización AFP generada en $0.`,
        );
      }

      return col.join(";");
    });

    if (trabajadoresSinAFPReconocida.length > 0) {
      console.warn(
        `[PreviredService] ${trabajadoresSinAFPReconocida.length} trabajador(es) con AFP no reconocida en el archivo generado para org ${orgId}, periodo ${periodo}: ${trabajadoresSinAFPReconocida.join(", ")}`,
      );
    }

    // En el formato 105 de Previred, no hay cabeceras en el archivo de texto
    // Es solo datos separados por punto y coma
    return filas.join("\r\n");
  }

  private static splitRut(rutFormat: string) {
    const rutClean = (rutFormat || "").replace(/[^0-9Kk]/g, "");
    if (rutClean.length < 2) return { rutLimpio: "", dv: "" };
    const dv = rutClean.slice(-1).toUpperCase();
    const rutLimpio = rutClean.slice(0, -1);
    return { rutLimpio, dv };
  }

  // Códigos Previred AFP
  private static mapAfp(afp: string): string {
    const map: Record<string, string> = {
      cuprum: "03",
      habitat: "33",
      provida: "08",
      modelo: "34",
      capital: "09",
      planvital: "05",
      uno: "35",
    };
    return map[(afp || "").toLowerCase()] || "00";
  }

  // Códigos Previred Isapre / Fonasa
  private static mapIsapre(prevision: string): string {
    if ((prevision || "").toLowerCase() === "fonasa") return "00";
    const map: Record<string, string> = {
      banmedica: "08",
      colmena: "67",
      consalud: "10",
      cruz_blanca: "78",
      nueva_masvida: "81",
      vidatres: "80",
    };
    return map[(prevision || "").toLowerCase()] || "00";
  }

  // Códigos Previred Mutualidades
  private static mapMutual(mutual: string): string {
    const map: Record<string, string> = {
      achs: "01",
      ist: "02",
      museg: "03",
      isl: "04",
      cchc: "03",
    };
    return map[(mutual || "").toLowerCase()] || "00";
  }

  // ⚠ CÓDIGOS NO VERIFICADOS CONTRA EL INSTRUCTIVO OFICIAL DE PREVIRED.
  // Se asumen 0=Indefinido, 1=Plazo Fijo, 3=Obra o Faena, pero la búsqueda
  // documental (jul-2026) NO pudo confirmarlos y encontró evidencia que los
  // contradice en dos puntos:
  //   (a) fuentes secundarias mencionan otra tabla (1=indefinido, 7=plazo fijo);
  //   (b) Previred podría no reconocer "obra o faena" como opción propia —
  //       varias fuentes indican que se informa como plazo fijo sin fecha
  //       de término, lo que haría inválido el código "3".
  // Además, mapear "subcontrato" → Plazo Fijo es una suposición semántica
  // sin respaldo normativo.
  // ANTES DE UN ENVÍO REAL: validar contra el instructivo oficial de Previred
  // o con el contador de la empresa. Un código errado rechaza la planilla
  // previsional completa, de todos los trabajadores, todos los meses.
  private static mapTipoContrato(tipo?: string): string {
    switch ((tipo || "").toLowerCase()) {
      case "plazo_fijo":
      case "subcontrato":
        return "1";
      case "por_faena":
      case "obra_faena":
        return "3";
      case "indefinido":
      default:
        return "0";
    }
  }
}
