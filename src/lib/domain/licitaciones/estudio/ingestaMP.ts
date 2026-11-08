/**
 * Normalización de licitaciones de la API de Mercado Público (ChileCompra).
 *
 * Funciones puras: reciben el JSON de la ficha de una licitación (consulta por
 * `codigo`) y devuelven un registro `LicitacionHistorica`, o el motivo por el
 * que se descarta. No hacen red ni leen Firestore.
 *
 * Alcance honesto de la fuente: la API pública informa **la adjudicación**
 * (proveedor y monto unitario por ítem), no las ofertas de los demás
 * oferentes. Por eso el registro queda con `ofertasCompletas: false` y sus
 * estadísticas se usan solo para lo que sí soportan (precio ganador ÷
 * presupuesto). Las ofertas completas salen de las actas de evaluación.
 *
 * Los nombres de campo se leyeron de la documentación pública de ChileCompra y
 * de integraciones de terceros; no se pudieron contrastar contra una respuesta
 * real (requiere ticket), así que el lector es tolerante: todo campo ausente
 * se trata como «sin dato» y nunca se inventa un valor.
 */
import type { LicitacionHistorica } from "./mercado";

type Obj = Record<string, unknown>;

const esObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const txt = (v: unknown): string | undefined => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
const numero = (v: unknown): number | undefined => {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v.trim().replace(/\./g, "").replace(",", "."));
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
};

export type MotivoDescarte =
  | "SIN_CODIGO"
  | "SIN_ADJUDICACION"
  | "MONEDA_DISTINTA_DE_CLP"
  | "VARIOS_PROVEEDORES"
  | "MONTO_ADJUDICADO_INVALIDO";

export interface ResultadoNormalizacion {
  registro?: LicitacionHistorica;
  descarte?: MotivoDescarte;
}

/** Saca la ficha de la respuesta de `licitaciones.json?codigo=...` (envoltura `Listado`) o acepta la ficha directa. */
export function fichaDeRespuesta(respuesta: unknown): Obj | null {
  if (!esObj(respuesta)) return null;
  const lista = respuesta["Listado"];
  if (Array.isArray(lista)) return esObj(lista[0]) ? lista[0] : null;
  return txt(respuesta["CodigoExterno"]) ? respuesta : null;
}

/** Fecha ISO (YYYY-MM-DD…) desde el texto de la API, o undefined. */
function fechaIso(v: unknown): string | undefined {
  const t = txt(v);
  if (!t) return undefined;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = /^(\d{2})[/-](\d{2})[/-](\d{4})/.exec(t);
  return dmy ? `${dmy[3]}-${dmy[2]}-${dmy[1]}` : undefined;
}

export function normalizarLicitacionMP(ficha: unknown): ResultadoNormalizacion {
  if (!esObj(ficha)) return { descarte: "SIN_CODIGO" };
  const codigo = txt(ficha["CodigoExterno"]);
  if (!codigo) return { descarte: "SIN_CODIGO" };

  const moneda = txt(ficha["Moneda"]);
  if (moneda && moneda.toUpperCase() !== "CLP" && moneda.toUpperCase() !== "PESO CHILENO")
    return { descarte: "MONEDA_DISTINTA_DE_CLP" };

  const itemsRaw = esObj(ficha["Items"]) ? ficha["Items"]["Listado"] : undefined;
  const items = Array.isArray(itemsRaw) ? itemsRaw.filter(esObj) : [];
  // Total adjudicado por proveedor (Σ cantidad × monto unitario de sus ítems).
  const porProveedor = new Map<string, { nombre?: string; total: number }>();
  for (const it of items) {
    const adj = it["Adjudicacion"];
    if (!esObj(adj)) continue;
    const rut = txt(adj["RutProveedor"]);
    const cant = numero(adj["Cantidad"]);
    const unit = numero(adj["MontoUnitario"]);
    if (!rut || cant === undefined || unit === undefined) continue;
    const prev = porProveedor.get(rut);
    porProveedor.set(rut, { nombre: txt(adj["NombreProveedor"]) ?? prev?.nombre, total: (prev?.total ?? 0) + cant * unit });
  }
  if (porProveedor.size === 0) return { descarte: "SIN_ADJUDICACION" };
  // Con varios adjudicatarios no hay un único «precio ganador» comparable con el presupuesto.
  if (porProveedor.size > 1) return { descarte: "VARIOS_PROVEEDORES" };
  const [rut, g] = [...porProveedor.entries()][0];
  if (!(g.total > 0)) return { descarte: "MONTO_ADJUDICADO_INVALIDO" };

  const comprador = esObj(ficha["Comprador"]) ? ficha["Comprador"] : {};
  const fechas = esObj(ficha["Fechas"]) ? ficha["Fechas"] : {};
  const visible = numero(ficha["VisibilidadMonto"]);
  const estimado = numero(ficha["MontoEstimado"]);
  // `VisibilidadMonto = 0` indica monto oculto: no se usa como presupuesto oficial.
  const presupuesto = visible === 0 ? undefined : estimado && estimado > 0 ? estimado : undefined;

  return {
    registro: {
      codigo,
      nombre: txt(ficha["Nombre"]),
      organismo: txt(comprador["NombreOrganismo"]) ?? "Sin registro",
      region: txt(comprador["RegionUnidad"]),
      presupuestoOficial: presupuesto,
      fechaAdjudicacion: fechaIso(fechas["FechaAdjudicacion"]) ?? fechaIso(ficha["FechaAdjudicacion"]),
      ofertas: [{ proveedor: rut, nombre: g.nombre, precio: Math.round(g.total), adjudicada: true }],
      ofertasCompletas: false,
    },
  };
}

/** Códigos del listado `licitaciones.json?fecha=…&estado=adjudicada` cuyo nombre sugiere obra/construcción. */
export const PALABRAS_OBRA_POR_DEFECTO = [
  "construcción", "construccion", "obra", "obras", "mejoramiento", "pavimentación", "pavimentacion",
  "edificación", "edificacion", "reposición", "reposicion", "conservación", "conservacion",
  "habilitación", "habilitacion", "ampliación", "ampliacion", "remodelación", "remodelacion",
  "reparación", "reparacion", "normalización", "normalizacion", "alcantarillado", "agua potable",
  "urbanización", "urbanizacion", "restauración", "restauracion",
];

export interface ItemListadoMP {
  codigo: string;
  nombre: string;
}

export function itemsDeListado(respuesta: unknown): ItemListadoMP[] {
  if (!esObj(respuesta) || !Array.isArray(respuesta["Listado"])) return [];
  const out: ItemListadoMP[] = [];
  for (const x of respuesta["Listado"]) {
    if (!esObj(x)) continue;
    const codigo = txt(x["CodigoExterno"]);
    if (codigo) out.push({ codigo, nombre: txt(x["Nombre"]) ?? "" });
  }
  return out;
}

export function esDeObra(nombre: string, palabras: string[] = PALABRAS_OBRA_POR_DEFECTO): boolean {
  const n = nombre.toLowerCase();
  return palabras.some((p) => p.trim() !== "" && n.includes(p.trim().toLowerCase()));
}

/** Fecha como la pide la API (ddmmaaaa) desde un Date en UTC. */
export function fechaParaApi(d: Date): string {
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}${mm}${d.getUTCFullYear()}`;
}

export const MOTIVO_DESCARTE_TEXTO: Record<MotivoDescarte, string> = {
  SIN_CODIGO: "sin código",
  SIN_ADJUDICACION: "sin adjudicación publicada",
  MONEDA_DISTINTA_DE_CLP: "moneda distinta de pesos",
  VARIOS_PROVEEDORES: "varios adjudicatarios",
  MONTO_ADJUDICADO_INVALIDO: "monto adjudicado inválido",
};
