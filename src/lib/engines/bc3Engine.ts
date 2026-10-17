/**
 * OBRAPRO CHILE — Motor de Presupuestos BC3 / FIEBDC-3
 *
 * Motor nativo de ObraPro para interpretar, importar y descomponer presupuestos
 * de construcción en formato estándar de intercambio FIEBDC-3 (.bc3).
 *
 * Permite a empresas constructoras migrar proyectos históricos o bases de datos
 * técnicas de la industria directo a la nube de ObraPro, con desglose automático
 * de costos directos (Mano de Obra con leyes sociales, Materiales, Maquinaria, Subcontratos).
 *
 * Registros FIEBDC-3 soportados:
 *   ~V : Metadatos de versión y procedencia
 *   ~C : Catálogo de Conceptos (Capítulos, Partidas y Recursos elementales)
 *   ~D : Descomposiciones jerárquicas (Árbol WBS / EDT y análisis de precios unitarios APU)
 *   ~T : Textos descriptivos y especificaciones técnicas
 *   ~M : Líneas de cubicación y medición detallada
 */

export type TipoRecursoBc3 =
  | "mano_de_obra"
  | "material"
  | "maquinaria"
  | "subcontrato"
  | "partida"
  | "capitulo";

export interface RecursoApuBc3 {
  codigo: string;
  tipo: TipoRecursoBc3;
  descripcion: string;
  unidad: string;
  rendimiento: number;
  precioUnitario: number;
  total: number;
}

export interface LineaMedicionBc3 {
  comentario?: string;
  unidades: number;
  longitud: number;
  latitud: number;
  altura: number;
  subtotal: number;
}

export interface PartidaBc3 {
  codigo: string;
  descripcion: string;
  textoDetalle?: string;
  unidad: string;
  cantidad: number;
  precioUnitario: number;
  total: number;
  esCapitulo: boolean;
  hijos?: PartidaBc3[];
  apu?: RecursoApuBc3[];
  mediciones?: LineaMedicionBc3[];
}

export interface PresupuestoBc3Parsed {
  versionFiebdc: string;
  propiedadSoftware?: string;
  fecha?: string;
  tituloProyecto?: string;
  moneda: string;
  capitulos: PartidaBc3[];
  totalNeto: number;
  estadisticas: {
    totalCapitulos: number;
    totalPartidas: number;
    totalRecursosApu: number;
    desgloseMontos: {
      manoDeObra: number;
      materiales: number;
      maquinaria: number;
      subcontratos: number;
      otros: number;
    };
  };
}

interface ConceptoRaw {
  codigo: string;
  unidad: string;
  resumen: string;
  precio: number;
  tipoNum?: number; // 1: MO, 2: Maq, 3: Mat, 4: Otros
}

interface DescompuestoItemRaw {
  codigoHijo: string;
  factor: number;
  rendimiento: number;
}

/**
 * Limpia y normaliza el código eliminando el terminador canónico ## del formato BC3.
 */
export function normalizarCodigoBc3(codigo: string): string {
  return codigo.trim().replace(/##+$/, "").trim();
}

/**
 * Determina el tipo de recurso según el tipo numérico oficial de FIEBDC-3
 * o el prefijo/unidad típico en construcción chilena.
 */
export function inferirTipoRecurso(
  tipoNum?: number,
  unidad = "",
): TipoRecursoBc3 {
  if (tipoNum === 1) return "mano_de_obra";
  if (tipoNum === 2) return "maquinaria";
  if (tipoNum === 3) return "material";
  if (tipoNum === 4) return "subcontrato";

  const u = unidad.toLowerCase().trim();
  if (u === "h" || u === "dia" || u === "jornal" || u === "hh")
    return "mano_de_obra";
  if (u === "hm" || (u === "mes" && tipoNum === 2)) return "maquinaria";
  if (u === "gl" || u === "est") return "subcontrato";

  return "material";
}

/**
 * Parsea el contenido de un archivo .bc3 (FIEBDC-3) y produce un presupuesto estructurado para ObraPro.
 */
export function parsearPresupuestoBc3(
  contenidoTexto: string,
): PresupuestoBc3Parsed {
  const lineas = contenidoTexto.split(/\r?\n/);

  let versionFiebdc = "FIEBDC-3/2020";
  let propiedadSoftware = "Estándar FIEBDC-3 / BC3";
  let fecha = "";
  let codigoRaiz = "";

  const conceptos = new Map<string, ConceptoRaw>();
  const descomposiciones = new Map<string, DescompuestoItemRaw[]>();
  const textos = new Map<string, string>();
  const mediciones = new Map<string, LineaMedicionBc3[]>();

  for (let i = 0; i < lineas.length; i++) {
    const rawLinea = lineas[i].trim();
    if (!rawLinea || !rawLinea.startsWith("~")) continue;

    const tipoRegistro = rawLinea.substring(0, 2);
    const campos = rawLinea.substring(2).split("|");

    // ~V: Versión
    if (tipoRegistro === "~V") {
      propiedadSoftware = campos[1] || propiedadSoftware;
      versionFiebdc = campos[2] || versionFiebdc;
      fecha = campos[3] || "";
    }

    // ~C: Concepto (~C|CODIGO##|UNIDAD|RESUMEN|PRECIO|FECHA|TIPO|)
    else if (tipoRegistro === "~C") {
      const codigoRaw = campos[1] || "";
      if (!codigoRaw) continue;
      const codigo = normalizarCodigoBc3(codigoRaw);
      const unidad = (campos[2] || "").trim();
      const resumen = (campos[3] || "").trim();
      const precio = parseFloat((campos[4] || "0").replace(",", ".")) || 0;
      const tipoNum = campos[6] ? parseInt(campos[6], 10) : undefined;

      conceptos.set(codigo, {
        codigo,
        unidad,
        resumen,
        precio,
        tipoNum,
      });

      // El primer concepto sin unidad o con código raíz es típicamente el proyecto
      if (
        !codigoRaiz &&
        (!unidad ||
          codigo.toUpperCase() === "PROYECTO" ||
          codigo.toUpperCase() === "OBRA")
      ) {
        codigoRaiz = codigo;
      }
    }

    // ~D: Descompuesto (~D|CODIGO_PADRE##|HIJO1\FACTOR\RENDIMIENTO\...|...)
    else if (tipoRegistro === "~D") {
      const padreRaw = campos[1] || "";
      if (!padreRaw) continue;
      const padre = normalizarCodigoBc3(padreRaw);
      if (!codigoRaiz) codigoRaiz = padre;

      const itemsHijos: DescompuestoItemRaw[] = [];
      for (let j = 2; j < campos.length; j++) {
        const bloqueHijo = campos[j].trim();
        if (!bloqueHijo) continue;
        const subcampos = bloqueHijo.split("\\");
        const codigoHijo = normalizarCodigoBc3(subcampos[0] || "");
        if (!codigoHijo) continue;
        const factor = parseFloat((subcampos[1] || "1").replace(",", ".")) || 1;
        const rendimiento =
          parseFloat((subcampos[2] || "1").replace(",", ".")) || 1;

        itemsHijos.push({
          codigoHijo,
          factor,
          rendimiento,
        });
      }
      descomposiciones.set(padre, itemsHijos);
    }

    // ~T: Textos extensos (~T|CODIGO##|TEXTO|)
    else if (tipoRegistro === "~T") {
      const codRaw = campos[1] || "";
      if (codRaw) {
        const codigo = normalizarCodigoBc3(codRaw);
        textos.set(codigo, (campos[2] || "").trim());
      }
    }

    // ~M: Mediciones / Cubicaciones (~M|CODIGO##|TIPO\COMENTARIO\UNIDADES\LONG\LAT\ALT\TOTAL\)
    else if (tipoRegistro === "~M") {
      const codRaw = campos[1] || "";
      if (codRaw) {
        const codigo = normalizarCodigoBc3(codRaw);
        const lineasMed: LineaMedicionBc3[] = [];
        for (let j = 2; j < campos.length; j++) {
          const item = campos[j].trim();
          if (!item) continue;
          const sub = item.split("\\");
          const comentario = sub[1] || undefined;
          const u = parseFloat((sub[2] || "1").replace(",", ".")) || 1;
          const l = parseFloat((sub[3] || "1").replace(",", ".")) || 1;
          const a = parseFloat((sub[4] || "1").replace(",", ".")) || 1;
          const h = parseFloat((sub[5] || "1").replace(",", ".")) || 1;
          const subtotal =
            parseFloat(
              (sub[6] || (u * l * a * h).toString()).replace(",", "."),
            ) || u * l * a * h;
          lineasMed.push({
            comentario,
            unidades: u,
            longitud: l,
            latitud: a,
            altura: h,
            subtotal,
          });
        }
        mediciones.set(codigo, lineasMed);
      }
    }
  }

  // Si no se detectó raíz explícita, usar el primer elemento de descomposiciones
  if (!codigoRaiz && descomposiciones.size > 0) {
    codigoRaiz = descomposiciones.keys().next().value || "";
  }

  // Estadísticas globales de agregación
  let totalManoDeObra = 0;
  let totalMateriales = 0;
  let totalMaquinaria = 0;
  let totalSubcontratos = 0;
  let totalOtros = 0;
  let totalPartidasCount = 0;
  let totalCapitulosCount = 0;
  let totalRecursosCount = 0;

  // Función recursiva para armar el árbol
  function construirNodo(
    codigo: string,
    cantidadPadre = 1,
    visitados = new Set<string>(),
  ): PartidaBc3 {
    if (visitados.has(codigo)) {
      const c = conceptos.get(codigo);
      return {
        codigo,
        descripcion: c?.resumen || codigo,
        unidad: c?.unidad || "ud",
        cantidad: cantidadPadre,
        precioUnitario: c?.precio || 0,
        total: (c?.precio || 0) * cantidadPadre,
        esCapitulo: false,
      };
    }

    const c = conceptos.get(codigo);
    const subHijos = descomposiciones.get(codigo);
    const esCap = Boolean(subHijos && subHijos.length > 0 && !c?.unidad);
    const textoDetalle = textos.get(codigo);
    const meds = mediciones.get(codigo);

    if (esCap) {
      totalCapitulosCount++;
      const nuevosVisitados = new Set(visitados);
      nuevosVisitados.add(codigo);

      const hijosConstruidos: PartidaBc3[] = [];
      let sumaTotal = 0;

      for (const h of subHijos || []) {
        const nodoHijo = construirNodo(
          h.codigoHijo,
          h.rendimiento * h.factor,
          nuevosVisitados,
        );
        hijosConstruidos.push(nodoHijo);
        sumaTotal += nodoHijo.total;
      }

      return {
        codigo,
        descripcion: c?.resumen || codigo,
        textoDetalle,
        unidad: c?.unidad || "",
        cantidad: cantidadPadre,
        precioUnitario: sumaTotal,
        total: sumaTotal * cantidadPadre,
        esCapitulo: true,
        hijos: hijosConstruidos,
      };
    }

    // Es Partida (con APU descompuesto o precio directo)
    totalPartidasCount++;
    const apuItems: RecursoApuBc3[] = [];
    let costoUnitario = c?.precio || 0;

    if (subHijos && subHijos.length > 0) {
      costoUnitario = 0;
      for (const sh of subHijos) {
        const recursoConcepto = conceptos.get(sh.codigoHijo);
        const tipoRec = inferirTipoRecurso(
          recursoConcepto?.tipoNum,
          recursoConcepto?.unidad,
        );
        const puRecurso = recursoConcepto?.precio || 0;
        const rendimientoTotal = sh.rendimiento * sh.factor;
        const subtotalRecurso = puRecurso * rendimientoTotal;

        costoUnitario += subtotalRecurso;
        totalRecursosCount++;

        // Acumular para desglose general del proyecto
        const costoTotalObra = subtotalRecurso * cantidadPadre;
        if (tipoRec === "mano_de_obra") totalManoDeObra += costoTotalObra;
        else if (tipoRec === "material") totalMateriales += costoTotalObra;
        else if (tipoRec === "maquinaria") totalMaquinaria += costoTotalObra;
        else if (tipoRec === "subcontrato") totalSubcontratos += costoTotalObra;
        else totalOtros += costoTotalObra;

        apuItems.push({
          codigo: sh.codigoHijo,
          tipo: tipoRec,
          descripcion: recursoConcepto?.resumen || sh.codigoHijo,
          unidad: recursoConcepto?.unidad || "ud",
          rendimiento: rendimientoTotal,
          precioUnitario: puRecurso,
          total: subtotalRecurso,
        });
      }
    } else {
      // Partida simple sin descompuesto elemental
      totalOtros += costoUnitario * cantidadPadre;
    }

    return {
      codigo,
      descripcion: c?.resumen || codigo,
      textoDetalle,
      unidad: c?.unidad || "ud",
      cantidad: cantidadPadre,
      precioUnitario: costoUnitario,
      total: costoUnitario * cantidadPadre,
      esCapitulo: false,
      apu: apuItems.length > 0 ? apuItems : undefined,
      mediciones: meds,
    };
  }

  const capitulos: PartidaBc3[] = [];
  let totalNeto = 0;

  if (codigoRaiz && descomposiciones.has(codigoRaiz)) {
    const hijosRaiz = descomposiciones.get(codigoRaiz) || [];
    for (const hr of hijosRaiz) {
      const cap = construirNodo(hr.codigoHijo, hr.rendimiento * hr.factor);
      capitulos.push(cap);
      totalNeto += cap.total;
    }
  } else {
    // Si no hay raíz jerárquica, listar todos los conceptos como partidas planas
    conceptos.forEach((c) => {
      const p: PartidaBc3 = {
        codigo: c.codigo,
        descripcion: c.resumen,
        unidad: c.unidad || "ud",
        cantidad: 1,
        precioUnitario: c.precio,
        total: c.precio,
        esCapitulo: false,
      };
      capitulos.push(p);
      totalNeto += p.total;
    });
  }

  const tituloProyecto =
    conceptos.get(codigoRaiz)?.resumen || "Presupuesto Importado";

  return {
    versionFiebdc,
    propiedadSoftware,
    fecha,
    tituloProyecto,
    moneda: "CLP",
    capitulos,
    totalNeto: Math.round(totalNeto),
    estadisticas: {
      totalCapitulos: totalCapitulosCount,
      totalPartidas: totalPartidasCount,
      totalRecursosApu: totalRecursosCount,
      desgloseMontos: {
        manoDeObra: Math.round(totalManoDeObra),
        materiales: Math.round(totalMateriales),
        maquinaria: Math.round(totalMaquinaria),
        subcontratos: Math.round(totalSubcontratos),
        otros: Math.round(totalOtros),
      },
    },
  };
}

/** Alias para parsearPresupuestoBc3 */
export const parsearBc3 = parsearPresupuestoBc3;
