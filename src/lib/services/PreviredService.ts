import { neutralizarFormula } from "@/lib/export/celdaSegura";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import type { Trabajador, ContratoTrabajo } from "@/types/rrhh";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import {
  esLiquidacionDeclarable,
  sumarCotizacionesDeclaradas,
} from "@/lib/domain/hr/obligacionPrevisional";
import {
  getTasaAFP,
  getCodigoMutual,
  getTasaCesantiaEmpleador,
  calcularTasaMutualTotal,
  getTasaSIS,
  SIS_VERIFICADO_HASTA,
  periodoSisPosteriorAVerificado,
  TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL,
  aplicarTopeImponible,
  resolverTopesPrevisionales,
  calcularAporteReformaEmpleador,
  type TopesPrevisionales,
  CODIGO_FONASA_PREVIRED,
} from "@/lib/domain/hr/previredIndicadores";
import {
  construirFilaPrevired105,
  resolverTipoJornadaPrevired,
  splitRutPrevired,
  resolverMovimientoPersonal,
  reformaSinDeclararEnArchivo,
  CODIGOS_CCAF_PREVIRED,
  PERIODO_CAMPOS_V101,
  type FilaPreviredInput,
} from "@/lib/domain/hr/previredArchivo";
import { resolverContratoVigentePorPeriodo } from "@/lib/domain/hr/contratoVigente";
import { montoAsignacionFamiliarDeLiquidacion } from "@/lib/domain/hr/asignacionFamiliar";
import { aniosCompletosEntre, evaluarCesantiaOnceAnios, fechaIngresoISODeTimestamp } from "@/lib/domain/hr/antiguedadServicio";

/**
 * OBRAPRO CHILE — Generador REAL del archivo Previred (105 columnas).
 *
 * Es la ÚNICA implementación de este trámite conectada a la aplicación
 * (`POST /api/integraciones/previred/generate`, invocada desde
 * `dashboard/rrhh/previred-mutual`). Las otras dos que existían en el
 * repositorio quedaron marcadas como no-usadas — ver:
 *   - `ExportService.ts` (el generador `generatePreviredFile` que tenía se
 *     eliminó por completo: no tenía llamador ni test, y calculaba las
 *     leyes sociales con tasas hardcodeadas propias en vez de las de
 *     `previredIndicadores.ts`).
 *   - `RrhhComplianceService.generatePreviredFile` — sigue ahí, marcada
 *     "MOCK — NO usado en producción" (banner ya existente), porque un test
 *     (`src/tests/rrhh.compliance.test.ts`) depende de su forma exacta.
 *
 * ── Qué cambió respecto de la versión anterior (auditoría 2026-08-21) ────
 *   1. Lee la LIQUIDACIÓN REAL ya cerrada del período
 *      (`FuenteDatosPrevired.listLiquidacionesPorPeriodo`) en vez de recalcular
 *      desde `Trabajador.sueldoBase` — antes, un trabajador con horas
 *      extra, bonos, o cuyo sueldo base cambió a mitad de mes salía con
 *      cifras que no coincidían con lo que efectivamente se le pagó.
 *   2. Llena bastantes más columnas del archivo 105 con datos reales
 *      (días trabajados reales, asignación familiar, obra/centro de
 *      costos, período) — ver el detalle completo, y los gaps que siguen
 *      pendientes, en el encabezado de `previredArchivo.ts`.
 *   3. Los índices de columna y los códigos de AFP/Isapre/Mutualidad se
 *      verificaron contra el layout oficial de Previred — varios estaban
 *      corridos o eran de una tabla no oficial (ver el detalle en
 *      `previredArchivo.ts` y `previredIndicadores.ts`).
 *   4. Usa el código de actividad económica SII de la OBRA
 *      (`Proyecto.codigoActividadSII`, con fallback al de la organización,
 *      `Organizacion.codigoActividadSII`) — antes no existía ningún campo
 *      de actividad económica SII en el sistema.
 *
 * No se generan liquidaciones "de emergencia" en este servicio: si el
 * período no tiene liquidaciones cerradas, se rechaza explícitamente en vez
 * de inventar cifras a partir del maestro de trabajadores.
 */
/**
 * Origen de los datos que necesita el archivo Previred.
 *
 * Se inyecta en vez de instanciar repositorios acá dentro porque este archivo
 * lo importan DOS entornos: la ruta de servidor (que llama
 * `generarArchivoCSV`) y una página cliente (que llama
 * `resolverActividadEconomicaSII`). Los repositorios del SDK cliente no se
 * autentican en el servidor, así que cablearlos aquí hacía que la generación
 * del archivo fallara siempre con PERMISSION_DENIED; y un import directo de
 * `firebase-admin` rompería el bundle del navegador.
 *
 * La ruta de servidor pasa `nominaAdminRepository` (Admin SDK). El cálculo de
 * las 105 columnas no sabe —ni necesita saber— de dónde vinieron los datos, lo
 * que además lo deja testeable con un doble en memoria.
 */
/** Un trabajador cuya fila no se puede completar con los datos del sistema. */
export interface TrabajadorIncompletoPrevired {
  nombre: string;
  rut: string;
  motivos: string[];
}

/** Lo que devuelve `generarArchivoCSV`: el archivo y el total real que declara. */
export interface ResultadoArchivoPrevired {
  csv: string;
  totalCotizacionesPrevisionales: number;
  cantidadTrabajadores: number;
  /**
   * Cosas que RRHH debe revisar antes de subir el archivo a Previred (campos
   * obligatorios de la v101 que no se pudieron llenar, cotizaciones de la
   * reforma que el archivo no declara). Vacío si no hay nada.
   */
  advertencias: string[];
  /** Filas incompletas, con lo que falta en cada una. Si hay alguna, el archivo NO está listo para subir. */
  incompletos: TrabajadorIncompletoPrevired[];
}

export interface FuenteDatosPrevired {
  listLiquidacionesPorPeriodo(orgId: string, periodo: string): Promise<LiquidacionSueldo[]>;
  listTrabajadores(orgId: string): Promise<Trabajador[]>;
  listContratos<T>(orgId: string): Promise<T[]>;
  listProyectos(orgId: string): Promise<{ id: string; [k: string]: unknown }[]>;
  /** Caja de Compensación del perfil de la empresa (`cajaCompensacion`), si tiene. */
  getCajaCompensacion?(orgId: string): Promise<string | undefined>;
}

export class PreviredService {
  /**
   * Genera el archivo Previred de 105 columnas de una organización, para un
   * período ya liquidado.
   * @param orgId ID de la organización
   * @param periodo Formato "YYYY-MM"
   * @param fuente Origen de los datos (ver `FuenteDatosPrevired`). La ruta de
   *   servidor inyecta el repositorio con Admin SDK.
   * @param valorUF UF vigente del PERÍODO que se declara (no la de "hoy") —
   *   ver `indicadoresEconomicosAdminService.getDelPeriodo(periodo)`. Se
   *   recibe ya resuelta en vez de buscarla acá adentro: este método no sabe
   *   si corre en un contexto con SDK cliente o Admin SDK, y las reglas de
   *   Firestore de `indicadores_economicos_chile` solo permiten leer con
   *   sesión de usuario autenticada — un proceso de servidor puro (como la
   *   ruta que llama a este método) no la tiene. Ver
   *   src/lib/services/indicadoresEconomicosAdminService.ts.
   */
  static async generarArchivoCSV(
    orgId: string,
    periodo: string,
    fuente: FuenteDatosPrevired,
    valorUF: number,
    topesVivos?: Partial<TopesPrevisionales> | null,
  ): Promise<ResultadoArchivoPrevired> {
    // Mismos topes del período que usa la liquidación (D07-02).
    const topes = resolverTopesPrevisionales(topesVivos, periodo);
    const todasDelPeriodo = await fuente.listLiquidacionesPorPeriodo(orgId, periodo);

    /**
     * ⚠ CORREGIDO 28-ago-2026 — el repositorio devuelve TODAS las
     * liquidaciones del período, borradores incluidos, y acá no se filtraban:
     * un borrador entraba al archivo y se le declaraba a Previred una
     * cotización que todavía no existía. El mensaje de error de más abajo ya
     * decía "liquidaciones cerradas", pero solo comprobaba que la lista no
     * estuviera vacía. Ahora comprueba lo que dice.
     *
     * El criterio (`estado !== "borrador"`) es el mismo que ya aplican
     * `cotizacionesPagadas.ts`, el portal del trabajador y costos-por-obra.
     */
    const liquidaciones = (todasDelPeriodo ?? []).filter(esLiquidacionDeclarable);

    // Nunca se recalcula "a la rápida" desde el maestro de trabajadores: el
    // archivo Previred debe reflejar lo que la liquidación oficial del
    // período dice que se pagó, o no generarse.
    if (liquidaciones.length === 0) {
      const hayBorradores = (todasDelPeriodo ?? []).length > 0;
      throw new Error(
        `No hay liquidaciones cerradas para el período ${periodo}. ` +
          (hayBorradores
            ? `Las ${todasDelPeriodo.length} liquidación(es) del período siguen en BORRADOR: emítelas en ` +
              "dashboard/rrhh/liquidaciones antes de generar el archivo. "
            : "Cierra la nómina del mes (dashboard/rrhh/liquidaciones) antes de generar el archivo Previred. ") +
          "Este generador nunca recalcula desde el sueldo base del maestro de trabajadores.",
      );
    }

    /**
     * ⚠ CORREGIDO 07-ago-2026, y de nuevo 2026-09-16 — antes esto era
     * "best-effort": si mindicador.cl no respondía se seguía adelante con
     * `valorUF = null`, y más abajo el cálculo caía a `base` SIN TOPE. Sigue
     * siendo estricto: sin una UF válida del PERÍODO que se declara, no se
     * genera el archivo. La diferencia con la versión anterior es que ya no
     * se pide "la UF de hoy" en vivo acá adentro — se recibe como parámetro,
     * resuelta por el llamador contra el historial del período (ver
     * `indicadoresEconomicosAdminService`), que es la UF correcta a declarar
     * aunque el archivo se genere días o semanas después de cerrado el mes.
     */
    if (!valorUF || valorUF <= 0) {
      throw new Error(
        `No hay un valor de UF válido para el período ${periodo}. No se genera el ` +
          "archivo Previred para no emitir cotizaciones mal calculadas. Si el período " +
          "es reciente, puede que el cron de indicadores económicos todavía no lo haya " +
          "capturado — reintenta en unas horas o revisa /api/cron/indicadores-chile.",
      );
    }

    const [trabajadores, contratos, proyectos, caja] = await Promise.all([
      fuente.listTrabajadores(orgId),
      fuente.listContratos<ContratoTrabajo>(orgId),
      fuente.listProyectos(orgId),
      fuente.getCajaCompensacion?.(orgId) ?? Promise.resolve(undefined),
    ]);
    const codigoCCAF = caja ? CODIGOS_CCAF_PREVIRED[caja] : undefined;
    const usaV101 = periodo >= PERIODO_CAMPOS_V101;

    const trabajadorPorId = new Map(trabajadores.map((t) => [t.id, t]));
    const proyectoPorId = new Map(proyectos.map((p) => [p.id, p]));

    // Un trabajador puede tener varios contratos históricos (renovaciones);
    // se agrupan por trabajador y, para cada liquidación, se resuelve el
    // contrato VIGENTE EN EL PERÍODO de esa liquidación (no "vigente hoy")
    // — ver `resolverContratoVigentePorPeriodo` para el criterio completo.
    // Antes de esto, generar el archivo de un mes anterior después de que un
    // trabajador renovó o terminó contrato podía tomar el `codigoPrevired`
    // del contrato equivocado.
    const contratosPorTrabajador = new Map<string, ContratoTrabajo[]>();
    for (const c of contratos) {
      const lista = contratosPorTrabajador.get(c.trabajadorId);
      if (lista) lista.push(c);
      else contratosPorTrabajador.set(c.trabajadorId, [c]);
    }

    const trabajadoresSinAFPReconocida: string[] = [];
    const sinTipoJornada: string[] = [];
    const sinFechaIngresoIndefinido: string[] = [];
    const incompletos: TrabajadorIncompletoPrevired[] = [];
    let conMutual = false;
    const filas: string[] = [];
    // Se acumula con los MISMOS montos que ya se escriben en cada fila del
    // archivo — nunca un recálculo aparte — para que el total que llega a
    // Finanzas (puente nómina → finanzas) sea, por construcción, exactamente
    // lo que este archivo le declara a Previred.
    let totalCotizacionesPrevisionales = 0;

    for (const liq of liquidaciones as LiquidacionSueldo[]) {
      const trabajador: Trabajador | undefined = trabajadorPorId.get(liq.trabajadorId);
      const contrato = resolverContratoVigentePorPeriodo(
        (contratosPorTrabajador.get(liq.trabajadorId) ?? []).map((c) => ({
          ...c,
          estadoContrato: c.estadoContrato,
          fechaInicioMs: c.fechaInicio?.toMillis?.() ?? 0,
          fechaTerminoMs: c.fechaTermino?.toMillis?.(),
        })),
        liq.periodo,
      );

      // AFP: se usa el snapshot de la propia liquidación (institución al
      // momento de emitir) y solo se cae al maestro si la liquidación no lo
      // trae (liquidaciones emitidas antes de que el motor unificado
      // registrara la institución).
      const nombreAFP = liq.descuentoAFP.institucion || trabajador?.afp;
      const tasaAFPInfo = getTasaAFP(nombreAFP);
      if (!tasaAFPInfo) {
        trabajadoresSinAFPReconocida.push(liq.trabajadorRut || liq.trabajadorId);
        continue;
      }

      const proyectoId = liq.proyectoId || trabajador?.proyectoId;
      const proyecto = proyectoId ? proyectoPorId.get(proyectoId) : undefined;
      // codigoActividadSII (Proyecto.codigoActividadSII / Organizacion.codigoActividadSII)
      // se resuelve acá para quien lo necesite (ver `resolverActividadEconomicaSII`
      // más abajo), pero deliberadamente NO se escribe en ninguna columna del
      // archivo Previred: se verificó el layout oficial completo (columnas
      // 1-105, tres pasadas) y no existe ningún campo de actividad económica
      // SII en el formato de 105 columnas — es un dato de registro
      // DT/SII/F30, no de la declaración previsional mensual. Forzarlo en
      // una columna que no le corresponde (ej. la 105, "Centro de Costos /
      // Obra") corrompería un campo que Previred sí valida. Se expone en la
      // ficha de la obra (`dashboard/rrhh/previred-mutual`) para que quede
      // disponible y trazable en vez de huérfano como `codigoPrevired`.

      const centroCostosObra =
        (typeof proyecto?.rutObra === "string" && proyecto.rutObra) ||
        (typeof proyecto?.codigo === "string" && proyecto.codigo) ||
        (typeof proyecto?.nombre === "string" && proyecto.nombre) ||
        undefined;

      const baseCotizableAFP = aplicarTopeImponible(liq.totalImponible, topes.topeImponibleUF, valorUF);
      const baseCotizableCesantia = aplicarTopeImponible(
        liq.totalImponible,
        topes.topeCesantiaUF,
        valorUF,
      );

      const previsionSalud = (liq.descuentoSalud.institucion || trabajador?.prevision || "").toLowerCase();
      const codigoInstitucionSalud = previsionSalud === "fonasa" ? CODIGO_FONASA_PREVIRED : "";

      const codigoMutual = getCodigoMutual(trabajador?.mutual);
      const tasaMutualAdicional = liq.tasaMutualAdicional ?? TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIA_DEFAULT;
      const montoMutual =
        liq.costoEmpleador?.mutual ??
        Math.round(baseCotizableAFP * calcularTasaMutualTotal(tasaMutualAdicional));
      // Campo 29 (SIS): se sigue declarando aquí (la v101 no dice otra cosa); la
      // tasa es la del período, no una constante.
      const montoSIS =
        liq.costoEmpleador?.sis ?? Math.round(baseCotizableAFP * getTasaSIS(liq.periodo));
      // Cesantía del empleador: lo que dice el snapshot de la liquidación; si no
      // lo trae, se recalcula con la regla de los 11 años según la fecha de
      // ingreso del trabajador.
      const fechaIngresoISO = fechaIngresoISODeTimestamp(trabajador?.fechaIngreso);
      const cesantia11 =
        liq.tipoContrato === "indefinido"
          ? evaluarCesantiaOnceAnios(fechaIngresoISO, liq.periodo)
          : null;
      if (cesantia11?.estado === "sin_fecha") {
        sinFechaIngresoIndefinido.push(liq.trabajadorRut || liq.trabajadorId);
      }
      const montoCesantiaEmpleador =
        liq.costoEmpleador?.afcEmpleador ??
        Math.round(
          baseCotizableCesantia *
            getTasaCesantiaEmpleador(liq.tipoContrato, {
              cumpleOnceAnios: cesantia11?.estado === "aplica",
            }),
        );
      // Reforma (Ley 21.735): el snapshot de la liquidación manda. El SIS (campo
      // 29) es parte del seguro social; lo que queda es la expectativa de vida.
      const reforma =
        liq.costoEmpleador?.reformaPrevisional ??
        calcularAporteReformaEmpleador(baseCotizableAFP, liq.periodo);
      const capitalizacionIndividualEmpleador = usaV101 ? reforma.capitalizacionIndividual : 0;
      const rentabilidadProtegida = usaV101 ? reforma.rentabilidadProtegida : 0;
      const expectativaVida = usaV101 ? Math.max(0, reforma.seguroSocial - montoSIS) : 0;

      const motivos: string[] = [];
      const diasLicencia = liq.diasLicencia ?? 0;
      if (diasLicencia > 0) {
        motivos.push(
          `${diasLicencia} día(s) de licencia médica: falta la renta del mes anterior a la licencia (RIMA, campo 92), el ` +
            "movimiento con sus fechas (15 a 17) y la entidad pagadora (103 y 104). El SIS (29) y la expectativa de vida (94) " +
            "van calculados solo por los días trabajados",
        );
      }
      const mov = resolverMovimientoPersonal({
        periodo: liq.periodo,
        tipoContrato: liq.tipoContrato,
        fechaIngresoISO,
        fechaTerminoISO: fechaIngresoISODeTimestamp(trabajador?.fechaTermino),
        diasTrabajados: liq.diasTrabajados ?? 30,
        diasLicencia,
        diasSinGoce: liq.diasPermisoSinGoce,
      });
      if (mov.motivo) motivos.push(mov.motivo);
      if (codigoInstitucionSalud === "") {
        motivos.push("Isapre: falta cuál es (75), el FUN (76) y el plan pactado (78 y 79)");
      }
      const cargas = trabajador?.asignacionFamiliar;
      if (cargas && ["A", "B", "C"].includes(cargas.tramo) && cargas.numeroCargas > 0) {
        // La liquidación paga la asignación con este mismo tramo y cargas de la
        // ficha (línea «Asignación Familiar»); el archivo aún no llena el monto.
        const montoAF = montoAsignacionFamiliarDeLiquidacion(liq.itemsHaberesNoImponibles);
        motivos.push(
          montoAF > 0
            ? `tiene cargas familiares (tramo ${cargas.tramo}, ${cargas.numeroCargas}): la liquidación pagó $${montoAF.toLocaleString("es-CL")} ` +
                "de asignación; declara ese monto a mano (22 y 73, o 91 con caja)"
            : `tiene cargas familiares (tramo ${cargas.tramo}, ${cargas.numeroCargas}), pero su liquidación no trae la asignación: ` +
                "vuelve a guardarla; el monto va en 22 y 73, o 91 con caja",
        );
      }
      const nacimiento = fechaIngresoISODeTimestamp(trabajador?.fechaNacimiento);
      if (nacimiento && (aniosCompletosEntre(nacimiento, `${liq.periodo}-01`) ?? 0) >= 65) {
        motivos.push("tiene 65 años o más: revisa el tipo de trabajador (campo 12) y si le corresponde el SIS");
      }
      if (trabajador?.trabajoPesado) motivos.push("trabajo pesado: faltan el puesto, la tasa y la cotización (37 a 39)");
      if (!trabajador?.sexo || trabajador.sexo === "otro") motivos.push("falta el sexo (campo 6)");
      if (!trabajador?.mutual) motivos.push("falta la mutual en la ficha: se declaró al ISL (71)");
      if (liq.afiliadaCCAF && !codigoCCAF) {
        motivos.push("la liquidación indica Caja de Compensación, pero el perfil de la empresa no dice cuál (83, 84 y 90)");
      }
      if (codigoMutual !== "00") conMutual = true;

      const tipoJornada = resolverTipoJornadaPrevired(contrato?.jornadaTipo);
      if (!tipoJornada) motivos.push("falta el tipo de jornada en el contrato (campo 93)");
      if (usaV101 && motivos.length > 0) {
        incompletos.push({ nombre: liq.trabajadorNombre, rut: liq.trabajadorRut, motivos });
      }
      if (!tipoJornada) sinTipoJornada.push(liq.trabajadorRut || liq.trabajadorId);

      const filaInput: FilaPreviredInput = {
        rut: liq.trabajadorRut,
        apellidoPaterno: (trabajador?.apellidos || liq.trabajadorNombre.split(" ").slice(1)[0] || "").split(
          " ",
        )[0],
        apellidoMaterno: (trabajador?.apellidos || "").split(" ")[1] || "",
        nombres: trabajador?.nombres || liq.trabajadorNombre.split(" ")[0] || "",
        sexo: trabajador?.sexo,
        nacionalidad: trabajador?.nacionalidad,
        periodo: liq.periodo,
        tipoPagoCodigo: contrato?.codigoPrevired,
        // Fallback documentado: liquidaciones emitidas antes de que el motor
        // persistiera `diasTrabajados` no lo traen — 30 es el supuesto de
        // "mes completo", no un dato real de esa liquidación puntual.
        diasTrabajados: liq.diasTrabajados ?? 30,
        tramoAsignacionFamiliar: trabajador?.asignacionFamiliar?.tramo,
        numeroCargas: trabajador?.asignacionFamiliar?.numeroCargas,
        tipoJornada,
        codigoAFP: tasaAFPInfo.codigo,
        rentaImponibleAFP: baseCotizableAFP,
        cotizacionAFP: liq.descuentoAFP.monto,
        cotizacionSIS: montoSIS,
        codigoInstitucionSalud,
        rentaImponibleSalud: baseCotizableAFP,
        cotizacionSalud: liq.descuentoSalud.monto,
        codigoMutual,
        rentaImponibleMutual: baseCotizableAFP,
        cotizacionMutual: montoMutual,
        rentaImponibleCesantia: baseCotizableCesantia,
        cotizacionCesantiaTrabajador: liq.descuentoSeguroCesantia,
        cotizacionCesantiaEmpleador: montoCesantiaEmpleador,
        centroCostosObra,
        capitalizacionIndividualEmpleador,
        expectativaVida,
        rentabilidadProtegida,
        movimiento: mov.movimiento,
        codigoCCAF,
        faltaRIMA: diasLicencia > 0,
      };

      filas.push(construirFilaPrevired105(filaInput).map(neutralizarFormula).join(";"));
      totalCotizacionesPrevisionales += sumarCotizacionesDeclaradas({
        afpTrabajador: filaInput.cotizacionAFP,
        saludTrabajador: filaInput.cotizacionSalud,
        cesantiaTrabajador: filaInput.cotizacionCesantiaTrabajador,
        sisEmpleador: filaInput.cotizacionSIS,
        mutualEmpleador: filaInput.cotizacionMutual,
        cesantiaEmpleador: filaInput.cotizacionCesantiaEmpleador,
        reformaSinSISEmpleador: capitalizacionIndividualEmpleador + expectativaVida + rentabilidadProtegida,
      });
    }

    /**
     * ⚠ Igual criterio que antes de la reescritura: una cotización de AFP en
     * $0 por un código no reconocido es peor que no tener archivo. Se
     * bloquea la generación completa y se devuelve la lista exacta de RUTs a
     * corregir, en vez de generar un archivo parcialmente incorrecto.
     */
    if (trabajadoresSinAFPReconocida.length > 0) {
      throw new Error(
        `No se genera el archivo Previred: ${trabajadoresSinAFPReconocida.length} ` +
          `trabajador(es) tienen una AFP que el sistema no reconoce, y su cotización ` +
          `saldría en $0. Corrige la AFP de: ${trabajadoresSinAFPReconocida.join(", ")}`,
      );
    }

    // En el formato 105 de Previred no hay cabecera: solo datos, una fila
    // por trabajador, separadas por CRLF.
    const advertencias: string[] = [];
    if (reformaSinDeclararEnArchivo(periodo)) {
      advertencias.push(
        "Este archivo no declara la cotización del empleador de la reforma previsional (1 % de agosto 2025 a julio 2026, " +
          "Ley 21.735): declárala aparte en Previred.",
      );
    }
    if (usaV101) {
      const enArchivo = new Set(liquidaciones.map((l) => l.trabajadorId));
      const ausentes = trabajadores.filter((t) => {
        const ingreso = fechaIngresoISODeTimestamp(t.fechaIngreso);
        return (t.estado === "activo" || t.estado === "licencia") && !enArchivo.has(t.id) && (!ingreso || ingreso.slice(0, 7) <= periodo);
      });
      if (ausentes.length > 0) {
        advertencias.push(
          `${ausentes.length} trabajador(es) sin liquidación en ${periodo} no están en el archivo. Si alguno estuvo todo el mes con ` +
            "licencia médica, igual hay que declararlo (SIS y expectativa de vida sobre la renta del mes anterior).",
        );
      }
      if (conMutual) {
        advertencias.push(
          "El código de sucursal de la mutual (campo 99) va en 0: el sistema no lo tiene. Revísalo en Previred, «Datos del Empleador».",
        );
      }
    }
    if (periodoSisPosteriorAVerificado(periodo)) {
      advertencias.push(
        `La tasa SIS de ${periodo} (campo 29) es la de noviembre 2026: Previred la confirmó solo hasta ` +
          `${SIS_VERIFICADO_HASTA}. Compárala con los indicadores de Previred antes de subir el archivo.`,
      );
    }
    if (!usaV101 && sinTipoJornada.length > 0) {
      advertencias.push(
        `El campo 93 (tipo de jornada, obligatorio en la v101) quedó en blanco para ${sinTipoJornada.length} trabajador(es) ` +
          "sin contrato con jornada registrada: complétalo antes de subir el archivo.",
      );
    }
    if (sinFechaIngresoIndefinido.length > 0) {
      advertencias.push(
        `${sinFechaIngresoIndefinido.length} trabajador(es) indefinido(s) sin fecha de ingreso: no se pudo comprobar la ` +
          "regla de cesantía de 11 años (Ley 19.728 art. 9).",
      );
    }

    return {
      csv: filas.join("\r\n"),
      totalCotizacionesPrevisionales,
      cantidadTrabajadores: filas.length,
      advertencias,
      incompletos,
    };
  }

  /** @deprecated usar `splitRutPrevired` de `@/lib/domain/hr/previredArchivo` — se mantiene como alias por compatibilidad. */
  static splitRut(rutFormat: string) {
    return splitRutPrevired(rutFormat);
  }

  /**
   * Código Previred de la AFP (columna 26 del archivo mensual — ver
   * `previredIndicadores.TASAS_AFP_VIGENTES` para la fuente y el detalle de
   * verificación). Delega en el dominio: NUNCA declarar una segunda tabla
   * de códigos acá — ver `previredCodigosAFP.test.ts`.
   */
  static mapAfp(afp: string): string {
    return getTasaAFP(afp)?.codigo ?? "00";
  }

  /**
   * Resuelve el código de actividad económica SII a mostrar/usar para una
   * obra: el propio de la obra (`Proyecto.codigoActividadSII`) si lo tiene,
   * si no el de la organización (`Organizacion.codigoActividadSII`).
   *
   * NO se usa dentro de `generarArchivoCSV`: el layout oficial de Previred
   * (105 columnas, verificado completo) no tiene ningún campo para esto —
   * ver la nota junto a la resolución de `centroCostosObra` más arriba. Este
   * método existe para que el dato quede genuinamente disponible (ficha de
   * la obra, `dashboard/rrhh/previred-mutual`) en vez de huérfano, para
   * cuando se necesite en otro trámite (F30, registro DT/SII) que sí lo pida.
   */
  static async resolverActividadEconomicaSII(
    orgId: string,
    proyectoId?: string,
  ): Promise<{ codigo: string | undefined; origen: "obra" | "empresa" | "ninguno" }> {
    const [perfilOrg, proyecto] = await Promise.all([
      organizacionRepository.getPerfil(orgId),
      proyectoId ? new ProjectRepository().getById(proyectoId).catch(() => null) : Promise.resolve(null),
    ]);

    const codigoProyecto =
      typeof (proyecto as { codigoActividadSII?: unknown } | null)?.codigoActividadSII === "string"
        ? (proyecto as { codigoActividadSII?: string }).codigoActividadSII
        : undefined;
    if (codigoProyecto) return { codigo: codigoProyecto, origen: "obra" };

    const codigoOrg =
      typeof (perfilOrg as { codigoActividadSII?: unknown } | null)?.codigoActividadSII === "string"
        ? (perfilOrg as { codigoActividadSII?: string }).codigoActividadSII
        : undefined;
    if (codigoOrg) return { codigo: codigoOrg, origen: "empresa" };

    return { codigo: undefined, origen: "ninguno" };
  }
}

/**
 * Tasa adicional de mutualidad a usar cuando la liquidación no trae
 * `tasaMutualAdicional` propia (liquidaciones emitidas antes de que el
 * motor unificado la registrara). Mismo valor referencial que usa
 * `liquidacionEngine`/`LiquidacionFormModal` por defecto — ver
 * `TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL` en `previredIndicadores.ts`.
 */
const TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIA_DEFAULT = TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL;
