/**
 * OBRAPRO CHILE — XML de apoyo para la carga manual en el Portal DT.
 *
 * Funciones puras (sin Firestore ni Node), con tests. Antes el XML se armaba
 * con plantillas dentro de la ruta de API y los textos solo pasaban por
 * `sanitizeString`, que quita etiquetas HTML pero NO escapa `&`, `<`, `>` ni
 * comillas: una razón social como "Pérez & Hijos Ltda." producía un XML mal
 * formado que el Portal DT rechaza. Todo texto variable pasa ahora por
 * `escapeXml`.
 *
 * No es un formato oficial de la DT (la carga final es manual y la DT no
 * publica un esquema XML para estos documentos): es un insumo ordenado.
 */

export interface EmpresaDT {
  rut: string;
  razonSocial: string;
}

/** Escapa los cinco caracteres reservados de XML y quita caracteres de control inválidos. */
export function escapeXml(valor: unknown): string {
  const texto = valor === null || valor === undefined ? "" : String(valor);
  return (
    texto
      // Caracteres de control no permitidos por XML 1.0 (excepto tab, LF, CR).
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;")
  );
}

const CABECERA = '<?xml version="1.0" encoding="UTF-8"?>';

function bloqueEmpresa(e: EmpresaDT): string {
  return `  <Empresa>
    <RUT>${escapeXml(e.rut)}</RUT>
    <RazonSocial>${escapeXml(e.razonSocial)}</RazonSocial>
  </Empresa>`;
}

function elementoOpcional(nombre: string, valor: string | number | null | undefined): string {
  if (valor === null || valor === undefined || valor === "") return "";
  return `\n    <${nombre}>${escapeXml(valor)}</${nombre}>`;
}

export interface DatosTrabajadorDT {
  rut: string;
  nombre: string;
  cargo?: string;
}

export interface DatosContratoDT {
  tipoContrato?: string;
  fechaInicio: string;
  fechaTermino?: string;
  sueldoBase?: number;
  /** "exenta" = Art. 22 inc. 2 CT: sin jornada pactada. */
  jornada?: "completa" | "parcial" | "exenta";
  /** Solo si el contrato la declara; si no, no se inventa. */
  horasSemanales?: number;
}

export interface DatosFiniquitoDT {
  causal: string;
  total: number;
  indemnizacion?: number;
  aviso?: number;
}

/** El contrato por faena se informa como "obra_faena" (término del Registro DT). */
export function tipoContratoDT(tipo: string | undefined): string {
  return tipo === "por_faena" ? "obra_faena" : (tipo ?? "");
}

export function xmlContratoOFiniquito(params: {
  tipo: "contrato" | "finiquito";
  fechaGeneracion: string;
  empresa: EmpresaDT;
  trabajador: DatosTrabajadorDT;
  contrato: DatosContratoDT;
  finiquito?: DatosFiniquitoDT;
}): string {
  const { contrato: c, trabajador: t } = params;
  const sueldo = Math.max(0, Math.round(Number(c.sueldoBase) || 0));
  const bloqueFiniquito =
    params.tipo === "finiquito" && params.finiquito
      ? `
  <Finiquito>
    <CausalTermino>${escapeXml(params.finiquito.causal)}</CausalTermino>
    <MontoFiniquito>${Math.max(0, Math.round(params.finiquito.total || 0))}</MontoFiniquito>${
      params.finiquito.aviso ? `\n    <MontoAvisoPrevio>${Math.round(params.finiquito.aviso)}</MontoAvisoPrevio>` : ""
    }${
      params.finiquito.indemnizacion
        ? `\n    <MontoIndemnizacion>${Math.round(params.finiquito.indemnizacion)}</MontoIndemnizacion>`
        : ""
    }
  </Finiquito>`
      : "";

  return `${CABECERA}
<DocumentoDT tipo="${params.tipo}" version="1.0" fechaGeneracion="${escapeXml(params.fechaGeneracion)}">
${bloqueEmpresa(params.empresa)}
  <Trabajador>
    <RUT>${escapeXml(t.rut)}</RUT>
    <Nombre>${escapeXml(t.nombre)}</Nombre>
    <Cargo>${escapeXml(t.cargo ?? "")}</Cargo>
  </Trabajador>
  <Contrato>
    <TipoContrato>${escapeXml(tipoContratoDT(c.tipoContrato))}</TipoContrato>
    <FechaInicio>${escapeXml(c.fechaInicio)}</FechaInicio>${elementoOpcional("FechaTermino", c.fechaTermino)}
    <SueldoBase>${sueldo}</SueldoBase>${elementoOpcional("Jornada", c.jornada)}${elementoOpcional("HorasSemanales", c.horasSemanales)}
  </Contrato>${bloqueFiniquito}
  <!-- Generado por ObraPro Chile - Registro electronico laboral, art. 9 bis del Codigo del Trabajo -->
</DocumentoDT>`;
}

export interface FilaAsistenciaDT {
  trabajadorId: string;
  /** RUT de la ficha; vacío si la ficha no lo tiene. El id interno no identifica a nadie ante la DT. */
  trabajadorRut: string;
  trabajadorNombre: string;
  /** YYYY-MM-DD */
  fecha: string;
  /** HH:MM hora de Chile, o vacío si no hay marcaje. */
  entrada: string;
  salida: string;
  inicioColacion: string;
  finColacion: string;
  horasOrdinarias: number;
  horasExtra: number;
  horasExtraAprobadas?: number;
  estadoJornada: string;
  anomalias: string[];
}

export function xmlLibroAsistencia(params: {
  fechaGeneracion: string;
  empresa: EmpresaDT;
  /** YYYY-MM */
  mes: string;
  filas: readonly FilaAsistenciaDT[];
  /** SHA-256 hex del contenido de `filas`, calculado por el llamador. */
  hashContenido: string;
}): string {
  const r2 = (n: number) => (Math.round((Number(n) || 0) * 100) / 100).toString();
  const filasXml = params.filas
    .map(
      (f) => `      <Jornada fecha="${escapeXml(f.fecha)}" estado="${escapeXml(f.estadoJornada)}">
        <TrabajadorId>${escapeXml(f.trabajadorId)}</TrabajadorId>
        <Rut>${escapeXml(f.trabajadorRut)}</Rut>
        <Nombre>${escapeXml(f.trabajadorNombre)}</Nombre>
        <Entrada>${escapeXml(f.entrada)}</Entrada>
        <Salida>${escapeXml(f.salida)}</Salida>
        <InicioColacion>${escapeXml(f.inicioColacion)}</InicioColacion>
        <FinColacion>${escapeXml(f.finColacion)}</FinColacion>
        <HorasOrdinarias>${r2(f.horasOrdinarias)}</HorasOrdinarias>
        <HorasExtra>${r2(f.horasExtra)}</HorasExtra>${
          f.horasExtraAprobadas !== undefined
            ? `\n        <HorasExtraAprobadas>${r2(f.horasExtraAprobadas)}</HorasExtraAprobadas>`
            : ""
        }${f.anomalias.length > 0 ? `\n        <Anomalias>${escapeXml(f.anomalias.join(","))}</Anomalias>` : ""}
      </Jornada>`,
    )
    .join("\n");

  return `${CABECERA}
<DocumentoDT tipo="libro_asistencia" version="1.0" fechaGeneracion="${escapeXml(params.fechaGeneracion)}">
${bloqueEmpresa(params.empresa)}
  <LibroAsistencia>
    <MesRegistro>${escapeXml(params.mes)}</MesRegistro>
    <CantidadJornadas>${params.filas.length}</CantidadJornadas>
    <FirmaInmutabilidad>
      <Algoritmo>SHA-256</Algoritmo>
      <HashContenido>${escapeXml(params.hashContenido)}</HashContenido>
    </FirmaInmutabilidad>
    <Jornadas>
${filasXml}
    </Jornadas>
  </LibroAsistencia>
</DocumentoDT>`;
}
