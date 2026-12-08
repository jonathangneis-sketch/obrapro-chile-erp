export interface CivilOpcion {
  v: string | number;
  l: string;
}

export interface CivilVano {
  nombre?: string;
  ancho: number;
  alto: number;
  cant: number;
}

export type CivilCondicion = Record<
  string,
  string | number | boolean | Array<string | number | boolean>
>;

export interface CivilCampoMeta {
  gt?: number;
  ge?: number;
  max?: number;
  entero?: boolean;
  opcional?: boolean;
  grupo?: string;
  ayuda?: string;
  si?: CivilCondicion;
}

export interface CivilCampo extends CivilCampoMeta {
  k: string;
  label: string;
  tipo: "num" | "sel" | "txt" | "chk" | "vanos" | "consumos";
  unidad?: string;
  opciones?: CivilOpcion[];
  def?: unknown;
}

export interface CivilConsumoItem {
  k: string;
  label: string;
  unidad: string;
  rend: number;
}

export interface CivilCatalogoItem {
  id: string;
  label: string;
  pieza?: { l: number; h: number; junta: number };
  piezaU?: string;
  cajaM2?: number;
  consumos?: CivilConsumoItem[];
}

export interface CivilExtraRaw {
  k: string;
  label: string;
  valor: number;
  unidad: string;
  m?: boolean;
  mp?: number;
  dec?: number;
}

export interface CivilExtraComputed {
  k: string;
  label: string;
  unidad: string;
  valor: number;
  dec?: number;
  valorMerma?: number;
  mermaPct?: number;
}

export interface CivilCalcInputs {
  modo: string;
  tipo: string;
  sistema: string;
  placa: string;
  grado: string;
  elemento: string;
  mark: string;
  marco: string;
  largo: number;
  ancho: number;
  alto: number;
  prof: number;
  sobreancho: number;
  esponj: number;
  cant: number;
  recub: number;
  sepA: number;
  sepB: number;
  capas: number;
  diamA: number;
  diamB: number;
  nBar: number;
  lBar: number;
  diam: number;
  ganchos: number;
  nElem: number;
  lElem: number;
  b: number;
  h: number;
  diamE: number;
  sepE: number;
  lComercial: number;
  fTraslape: number;
  fGancho: number;
  umbral: number;
  junta: number | null;
  dist: number | null;
  mermaMortero: number;
  esp: number;
  base: number;
  empl: number;
  poli: boolean;
  trasPoli: number;
  caras: number;
  mExtra: number;
  tornM2: number;
  sup: number;
  guarda: number;
  bis: number;
  cer: number;
  perfil: number;
  merma: number;
  vanos: CivilVano[];
  consumos: Record<string, string | number | undefined>;
  [key: string]: unknown;
}

export type CivilCalcResult =
  | {
      neto: number;
      extras?: CivilExtraRaw[];
      pasos?: string[];
      avisos?: string[];
      error?: undefined;
    }
  | {
      error: Record<string, string>;
      neto?: undefined;
      extras?: undefined;
      pasos?: undefined;
      avisos?: undefined;
    };

export interface CivilCalculadora {
  id: string;
  cap: string;
  nombre: string;
  sub: string;
  unidad: string;
  merma: number;
  icon: string;
  entero?: boolean;
  catalogo?: CivilCatalogoItem[];
  campos: CivilCampo[];
  calc(i: CivilCalcInputs): CivilCalcResult;
}

export const VERSION = "2.0.0";
const EPS = 1e-9;

/* ───────────── utilidades numéricas ───────────── */
export const num = (v: unknown) =>
  v === "" || v === null || v === undefined ? NaN : Number(v);
export const ceilE = (v: number) => Math.ceil(v - EPS);
export const floorE = (v: number) => Math.floor(v + EPS);
export const r2 = (v: number, d = 2) => {
  const f = 10 ** d;
  return Math.round((v + Number.EPSILON) * f) / f;
};
export const fmtNum = (v: unknown, d = 2) =>
  Number(v).toLocaleString("es-CL", {
    minimumFractionDigits: 0,
    maximumFractionDigits: d,
  });
export const fmtCLP = (v: number | null | undefined) => formatCLPCanonical(v);
export const pct = (v: number) => 1 + v / 100;

export const nBarras = (span: number, sep: number) => ceilE(span / sep) + 1;

export const KG_M: Record<number, number> = {
  6: 0.222,
  8: 0.395,
  10: 0.617,
  12: 0.888,
  16: 1.578,
  18: 1.998,
  20: 2.466,
  22: 2.984,
  25: 3.853,
  28: 4.834,
  32: 6.313,
};
export const DIAMS = Object.keys(KG_M).map((d) => ({
  v: Number(d),
  l: "Ø" + d + " mm",
}));

const N = (
  k: string,
  label: string,
  unidad: string,
  def: number | null,
  o: CivilCampoMeta = {},
): CivilCampo =>
  Object.assign(
    { k, label, tipo: "num" as const, unidad, def, ge: 0 },
    o.gt !== undefined ? { ge: undefined } : {},
    o,
  );
const S = (
  k: string,
  label: string,
  opciones: CivilOpcion[],
  def: string | number,
  o: CivilCampoMeta = {},
): CivilCampo =>
  Object.assign({ k, label, tipo: "sel" as const, opciones, def }, o);
const T = (
  k: string,
  label: string,
  def = "",
  o: CivilCampoMeta = {},
): CivilCampo => Object.assign({ k, label, tipo: "txt" as const, def }, o);
const C = (
  k: string,
  label: string,
  def: boolean,
  o: CivilCampoMeta = {},
): CivilCampo => Object.assign({ k, label, tipo: "chk" as const, def }, o);
const V = (k: string, label: string, o: CivilCampoMeta = {}): CivilCampo =>
  Object.assign({ k, label, tipo: "vanos" as const, def: [] }, o);
const MERMA = (def: number) =>
  N("merma", "Merma / pérdida", "%", def, {
    ge: 0,
    max: 100,
    grupo: "Requerimiento de material",
    ayuda:
      "No forma parte de la cubicación neta (NCh 353). Se usa para el requerimiento/compra.",
  });
const G = (grupo: string, ...fs: CivilCampo[]): CivilCampo[] =>
  fs.map((f) => Object.assign(f, { grupo }));

const opt = (arr: ReadonlyArray<{ id: string; label: string }>): CivilOpcion[] =>
  arr.map((o) => ({ v: o.id, l: o.label }));

const LADRILLOS = [
  {
    id: "fiscal",
    label: "Ladrillo fiscal 29×14×7,1",
    l: 0.29,
    h: 0.071,
    e: 0.14,
    junta: 0.015,
  },
  {
    id: "princesa",
    label: "Ladrillo princesa 29×14×9,4",
    l: 0.29,
    h: 0.094,
    e: 0.14,
    junta: 0.015,
  },
  {
    id: "bloque19",
    label: "Bloque de hormigón 39×19×19",
    l: 0.39,
    h: 0.19,
    e: 0.19,
    junta: 0.01,
  },
  {
    id: "bloque15",
    label: "Bloque de hormigón 39×19×15",
    l: 0.39,
    h: 0.19,
    e: 0.15,
    junta: 0.01,
  },
];
const TABIQUES = [
  { id: "acero60", label: "Perfil acero galv. 60CA @40 cm", dist: 0.4 },
  { id: "acero90", label: "Perfil acero galv. 90CA @60 cm", dist: 0.6 },
  { id: "madera23", label: 'Madera 2×3" @40 cm', dist: 0.4 },
  { id: "madera24", label: 'Madera 2×4" @60 cm', dist: 0.6 },
];
const PLACAS = [
  { id: "st10", label: "Yeso-cartón ST 10 mm (1,2×2,4)", m2: 2.88 },
  { id: "rh10", label: "Yeso-cartón RH 10 mm (1,2×2,4)", m2: 2.88 },
  { id: "rf15", label: "Yeso-cartón RF 15 mm (1,2×2,4)", m2: 2.88 },
];
const REV_EXT = [
  {
    id: "eifs",
    label: "EIFS poliestireno 50 mm",
    pieza: { l: 1.0, h: 0.5, junta: 0 },
    piezaU: "planchas",
    consumos: [
      { k: "adhesivo", label: "Adhesivo", unidad: "kg", rend: 4 },
      { k: "basecoat", label: "Base coat", unidad: "kg", rend: 4 },
      { k: "malla", label: "Malla fibra de vidrio", unidad: "m²", rend: 1.1 },
      {
        k: "terminacion",
        label: "Terminación acrílica",
        unidad: "kg",
        rend: 2,
      },
    ],
  },
  {
    id: "estuco_ext",
    label: "Estuco exterior",
    consumos: [{ k: "mortero", label: "Mortero", unidad: "m³", rend: 0.02 }],
  },
  {
    id: "fibro",
    label: "Fibrocemento 1,2×2,4",
    pieza: { l: 1.2, h: 2.4, junta: 0 },
    piezaU: "planchas",
    consumos: [{ k: "tornillos", label: "Tornillos", unidad: "un", rend: 20 }],
  },
];
const REV_INT = [
  {
    id: "ceramica",
    label: "Cerámica muro 30×60",
    pieza: { l: 0.3, h: 0.6, junta: 0.003 },
    piezaU: "piezas",
    consumos: [
      { k: "adhesivo", label: "Adhesivo cerámico", unidad: "kg", rend: 5 },
      { k: "fragüe", label: "Fragüe", unidad: "kg", rend: 0.5 },
    ],
  },
  {
    id: "estuco_int",
    label: "Estuco interior",
    consumos: [{ k: "mortero", label: "Mortero", unidad: "m³", rend: 0.015 }],
  },
  {
    id: "pintura",
    label: "Pintura látex (total manos)",
    consumos: [{ k: "pintura", label: "Pintura", unidad: "L", rend: 0.2 }],
  },
];
const PISOS = [
  {
    id: "porc60",
    label: "Porcelanato 60×60",
    pieza: { l: 0.6, h: 0.6, junta: 0.002 },
    piezaU: "piezas",
    consumos: [
      { k: "adhesivo", label: "Adhesivo porcelanato", unidad: "kg", rend: 5 },
      { k: "fragüe", label: "Fragüe", unidad: "kg", rend: 0.5 },
    ],
  },
  {
    id: "ceramica40",
    label: "Cerámica 40×40",
    pieza: { l: 0.4, h: 0.4, junta: 0.003 },
    piezaU: "piezas",
    consumos: [
      { k: "adhesivo", label: "Adhesivo cerámico", unidad: "kg", rend: 5 },
      { k: "fragüe", label: "Fragüe", unidad: "kg", rend: 0.5 },
    ],
  },
  {
    id: "flotante",
    label: "Piso flotante 8 mm",
    cajaM2: 2.2,
    consumos: [
      { k: "espuma", label: "Espuma niveladora", unidad: "m²", rend: 1.0 },
    ],
  },
];
const byId = <T extends { id: string }>(arr: ReadonlyArray<T>, id: string): T =>
  arr.find((x) => x.id === id) || arr[0];

function areaVanos(vanos: CivilVano[] | undefined, umbral: number) {
  let bruta = 0,
    desc = 0;
  (vanos || []).forEach((v) => {
    const a = num(v.ancho) * num(v.alto),
      n = num(v.cant) || 1;
    if (!Number.isFinite(a)) return;
    bruta += a * n;
    if (a > umbral + EPS) desc += a * n;
  });
  return { bruta, desc };
}
const VANOS_UMBRAL = N("umbral", "Umbral de descuento de vanos", "m²", 0.5, {
  ge: 0,
  grupo: "Criterio de medición",
  ayuda: "Vanos con área ≤ umbral no se descuentan.",
});

interface AreaCalcConfig {
  id: string;
  cap: string;
  nombre: string;
  sub: string;
  icon: string;
  cat: CivilCatalogoItem[];
  merma: number;
  guarda?: boolean;
}

function areaCalc(o: AreaCalcConfig): CivilCalculadora {
  const cat = o.cat;
  return {
    id: o.id,
    cap: o.cap,
    nombre: o.nombre,
    sub: o.sub,
    unidad: "m²",
    merma: o.merma,
    icon: o.icon,
    catalogo: cat,
    campos: [
      ...G(
        "Superficie",
        S("tipo", "Material", opt(cat), cat[0].id),
        N("sup", "Superficie bruta", "m²", 40, { gt: 0 }),
        V("vanos", "Vanos a descontar"),
        ...(o.guarda ? [N("guarda", "Guardapolvo", "ml", 0, { ge: 0 })] : []),
      ),
      ...G(
        "Criterio de medición",
        VANOS_UMBRAL,
        N("junta", "Espesor de junta", "cm", null, {
          ge: 0,
          opcional: true,
          ayuda: "Vacío = valor por defecto.",
        }),
      ),
      {
        k: "consumos",
        label: "Consumos por m² (referenciales)",
        tipo: "consumos",
        def: {},
        grupo: "Requerimiento de material",
        ayuda: "Valores referenciales.",
      },
      MERMA(o.merma),
    ],
    calc(i: CivilCalcInputs) {
      const t = byId(cat, i.tipo),
        vv = areaVanos(i.vanos, i.umbral),
        neta = Math.max(0, i.sup - vv.desc),
        ex: CivilExtraRaw[] = [],
        pasos: string[] = [];
      ex.push({
        k: "desc",
        label: "Descuento de vanos",
        valor: vv.desc,
        unidad: "m²",
      });
      if (t.pieza) {
        const j = (i.junta == null ? t.pieza.junta * 100 : i.junta) / 100,
          pm2 = 1 / ((t.pieza.l + j) * (t.pieza.h + j));
        ex.push({
          k: "piezas",
          label: t.piezaU === "planchas" ? "Planchas" : "Piezas",
          valor: neta * pm2,
          unidad: "un",
          m: true,
        });
        pasos.push(
          `Piezas/m² = 1/((${t.pieza.l}+${fmtNum(j, 3)})×(${t.pieza.h}+${fmtNum(j, 3)})) = ${fmtNum(pm2)} → ${fmtNum(neta * pm2, 0)} un`,
        );
      }
      if (t.cajaM2)
        ex.push({
          k: "cajas",
          label: `Cajas de ${fmtNum(t.cajaM2)} m²`,
          valor: neta / t.cajaM2,
          unidad: "un",
          m: true,
        });
      (t.consumos || []).forEach((c: CivilConsumoItem) => {
        const r =
          i.consumos && i.consumos[c.k] != null && i.consumos[c.k] !== ""
            ? Number(i.consumos[c.k])
            : c.rend;
        ex.push({
          k: c.k,
          label: c.label,
          valor: neta * r,
          unidad: c.unidad,
          m: c.unidad !== "kg" && c.unidad !== "L",
          dec: c.unidad === "m³" ? 3 : 2,
        });
      });
      if (o.guarda && i.guarda > 0)
        ex.push({
          k: "guarda",
          label: "Guardapolvo",
          valor: i.guarda,
          unidad: "ml",
          m: true,
        });
      pasos.unshift(
        `Sup. neta = ${fmtNum(i.sup)} − vanos ${fmtNum(vv.desc)} = ${fmtNum(neta)} m²`,
      );
      return {
        neto: neta,
        extras: ex,
        pasos,
        avisos:
          vv.desc > i.sup ? ["El área de vanos supera la superficie."] : [],
      };
    },
  };
}
export const CALCULADORAS: CivilCalculadora[] = [
  {
    id: "excavacion",
    cap: "05",
    nombre: "Excavación",
    sub: "Masiva / zanja",
    unidad: "m³",
    merma: 0,
    icon: "shovel",
    campos: [
      ...G(
        "Geometría",
        S(
          "modo",
          "Tipo de excavación",
          [
            { v: "masiva", l: "Masiva (radier / fundación)" },
            { v: "zanja", l: "Zanja" },
          ],
          "masiva",
        ),
        N("largo", "Largo", "m", 23.3, { gt: 0 }),
        N("ancho", "Ancho (de la obra o de la zanja)", "m", 6, { gt: 0 }),
        N("prof", "Profundidad", "m", 0.45, { gt: 0 }),
        N("sobreancho", "Sobreancho por lado (trabajo)", "m", 0.4, {
          ge: 0,
          si: { modo: "masiva" },
        }),
      ),
      ...G("Suelo", N("esponj", "Esponjamiento", "%", 30, { ge: 0, max: 100 })),
      MERMA(0),
    ],
    calc(i: CivilCalcInputs) {
      const A = i.modo === "masiva" ? i.ancho + 2 * i.sobreancho : i.ancho;
      const banco = i.largo * A * i.prof,
        esp = banco * pct(i.esponj);
      const avisos = [];
      if (i.prof > 1.5) avisos.push("Profundidad > 1,5 m: evaluar entibación.");
      return {
        neto: banco,
        extras: [
          { k: "ancho", label: "Ancho de excavación", valor: A, unidad: "m" },
          {
            k: "esp",
            label: "Volumen esponjado (transporte)",
            valor: esp,
            unidad: "m³",
          },
        ],
        pasos: [
          `Ancho excavación = ${fmtNum(i.ancho)}${i.modo === "masiva" ? " + 2×" + fmtNum(i.sobreancho) : ""} = ${fmtNum(A)} m`,
          `V banco = ${fmtNum(i.largo)} × ${fmtNum(A)} × ${fmtNum(i.prof)} = ${fmtNum(banco)} m³`,
          `V esponjado = ${fmtNum(banco)} × (1 + ${fmtNum(i.esponj)}%) = ${fmtNum(esp)} m³`,
        ],
        avisos,
      };
    },
  },
  {
    id: "hormigon",
    cap: "06",
    nombre: "Hormigón",
    sub: "G5 – G35",
    unidad: "m³",
    merma: 5,
    icon: "drop",
    campos: [
      ...G(
        "Elemento",
        T("elemento", "Elemento (descripción)", "Fundación corrida"),
        S(
          "grado",
          "Grado",
          ["G10", "G15", "G17", "G20", "G25", "G30", "G35"].map((g) => ({
            v: g,
            l: g,
          })),
          "G25",
        ),
      ),
      ...G(
        "Geometría",
        N("largo", "Largo", "m", 10, { gt: 0 }),
        N("ancho", "Ancho", "m", 0.4, { gt: 0 }),
        N("alto", "Alto / espesor", "m", 0.5, { gt: 0 }),
        N("cant", "Cantidad de elementos", "un", 1, { gt: 0, entero: true }),
      ),
      MERMA(5),
    ],
    calc(i: CivilCalcInputs) {
      const v = i.largo * i.ancho * i.alto * i.cant;
      return {
        neto: v,
        extras: [],
        pasos: [
          `V = ${fmtNum(i.largo)} × ${fmtNum(i.ancho)} × ${fmtNum(i.alto)} × ${fmtNum(i.cant)} = ${fmtNum(v, 3)} m³`,
        ],
        avisos: [],
      };
    },
  },
  {
    id: "acero",
    cap: "06.2",
    nombre: "Acero de refuerzo",
    sub: "Ø6 – Ø32",
    unidad: "kg",
    merma: 5,
    icon: "rebar",
    campos: [
      S(
        "modo",
        "Tipo de armadura",
        [
          { v: "malla", l: "Parrilla / malla" },
          { v: "barras", l: "Barras longitudinales" },
          { v: "estribos", l: "Estribos" },
        ],
        "malla",
      ),
      ...G(
        "Parrilla",
        N("largo", "Largo (X)", "m", 23.3, { gt: 0, si: { modo: "malla" } }),
        N("ancho", "Ancho (Y)", "m", 6, { gt: 0, si: { modo: "malla" } }),
        N("recub", "Recubrimiento", "m", 0.03, {
          ge: 0,
          si: { modo: ["malla", "estribos"] },
        }),
        S("diamA", "Ø barras en X", DIAMS, 10, { si: { modo: "malla" } }),
        N("sepA", "Sep. X", "cm", 20, { gt: 0, si: { modo: "malla" } }),
        S("diamB", "Ø barras en Y", DIAMS, 10, { si: { modo: "malla" } }),
        N("sepB", "Sep. Y", "cm", 20, { gt: 0, si: { modo: "malla" } }),
        N("capas", "Capas", "un", 1, {
          gt: 0,
          max: 4,
          entero: true,
          si: { modo: "malla" },
        }),
      ),
      ...G(
        "Barras",
        N("nBar", "N° barras", "un", 4, {
          gt: 0,
          entero: true,
          si: { modo: "barras" },
        }),
        N("lBar", "Largo de cada barra", "m", 6, {
          gt: 0,
          si: { modo: "barras" },
        }),
        S("diam", "Diámetro", DIAMS, 12, { si: { modo: "barras" } }),
        N("ganchos", "Ganchos/barra", "un", 0, {
          ge: 0,
          max: 2,
          entero: true,
          si: { modo: "barras" },
        }),
      ),
      ...G(
        "Estribos",
        N("nElem", "N° elementos", "un", 4, {
          gt: 0,
          entero: true,
          si: { modo: "estribos" },
        }),
        N("lElem", "Largo del elemento", "m", 6, {
          gt: 0,
          si: { modo: "estribos" },
        }),
        N("b", "Ancho sección", "m", 0.2, { gt: 0, si: { modo: "estribos" } }),
        N("h", "Alto sección", "m", 0.4, { gt: 0, si: { modo: "estribos" } }),
        S("diamE", "Ø estribo", DIAMS, 8, { si: { modo: "estribos" } }),
        N("sepE", "Sep. estribos", "cm", 15, {
          gt: 0,
          si: { modo: "estribos" },
        }),
      ),
      ...G(
        "Parámetros de detalle",
        N("lComercial", "Largo comercial", "m", 12, { gt: 0 }),
        N("fTraslape", "Largo traslape", "× Ø", 40, { ge: 0 }),
        N("fGancho", "Largo gancho", "× Ø", 12, {
          ge: 0,
          si: { modo: ["barras", "estribos"] },
        }),
      ),
      MERMA(5),
    ],
    calc(i: CivilCalcInputs) {
      const pasos: string[] = [],
        avisos: string[] = [];
      const lap = (len: number, d: number) => {
        const tramos = Math.max(1, ceilE(len / i.lComercial)),
          tr = tramos - 1;
        return { tot: len + (tr * i.fTraslape * d) / 1000, tr };
      };
      let ml = 0,
        kg = 0;
      if (i.modo === "malla") {
        const sx = i.largo - 2 * i.recub,
          sy = i.ancho - 2 * i.recub;
        if (sx <= 0 || sy <= 0)
          return {
            error: { recub: "El recubrimiento es mayor que las dimensiones." },
          };
        const cA = nBarras(sy, i.sepA / 100),
          cB = nBarras(sx, i.sepB / 100);
        const lA = lap(sx, i.diamA),
          lB = lap(sy, i.diamB);
        const mlA = cA * lA.tot * i.capas,
          mlB = cB * lB.tot * i.capas;
        kg = mlA * KG_M[i.diamA] + mlB * KG_M[i.diamB];
        ml = mlA + mlB;
        pasos.push(`Peso = ${fmtNum(kg)} kg`);
      } else if (i.modo === "barras") {
        const d = i.diam,
          L0 = i.lBar + (i.ganchos * i.fGancho * d) / 1000,
          l = lap(L0, d);
        ml = i.nBar * l.tot;
        kg = ml * KG_M[d];
      } else {
        const d = i.diamE,
          bi = i.b - 2 * i.recub,
          hi = i.h - 2 * i.recub;
        if (bi <= 0 || hi <= 0)
          return {
            error: { recub: "El recubrimiento es mayor que la sección." },
          };
        const perim = 2 * (bi + hi) + (2 * i.fGancho * d) / 1000,
          porElem = nBarras(i.lElem, i.sepE / 100),
          tot = porElem * i.nElem;
        ml = tot * perim;
        kg = ml * KG_M[d];
      }
      return {
        neto: kg,
        avisos,
        pasos,
        extras: [
          { k: "ml", label: "Largo total", valor: ml, unidad: "ml", m: true },
        ],
      };
    },
  },
  {
    id: "albanileria",
    cap: "07",
    nombre: "Albañilería",
    sub: "Ladrillo / bloque",
    unidad: "m²",
    merma: 5,
    icon: "brick",
    campos: [
      ...G(
        "Muro",
        S("tipo", "Unidad de albañilería", opt(LADRILLOS), "fiscal"),
        N("largo", "Largo", "m", 12, { gt: 0 }),
        N("alto", "Alto", "m", 2.4, { gt: 0 }),
        V("vanos", "Vanos (puertas / ventanas)"),
      ),
      ...G(
        "Criterio de medición",
        VANOS_UMBRAL,
        N("junta", "Espesor de junta", "cm", null, { ge: 0, opcional: true }),
      ),
      ...G(
        "Requerimiento de material",
        N("mermaMortero", "Merma de mortero", "%", 10, { ge: 0, max: 100 }),
      ),
      MERMA(5),
    ],
    calc(i: CivilCalcInputs) {
      const u = byId(LADRILLOS, i.tipo),
        j = (i.junta == null ? u.junta * 100 : i.junta) / 100;
      const bruta = i.largo * i.alto,
        vv = areaVanos(i.vanos, i.umbral),
        neta = Math.max(0, bruta - vv.desc);
      const avisos: string[] = [];
      if (vv.desc > bruta) avisos.push("El área de vanos supera la del muro.");
      const nm2 = 1 / ((u.l + j) * (u.h + j)),
        nUn = neta * nm2;
      const mort = neta * u.e * (1 - nm2 * u.l * u.h);
      return {
        neto: neta,
        avisos,
        extras: [
          { k: "bruta", label: "Superficie bruta", valor: bruta, unidad: "m²" },
          {
            k: "un",
            label: "Ladrillos/Bloques",
            valor: nUn,
            unidad: "un",
            m: true,
          },
          {
            k: "mort",
            label: "Mortero de pega",
            valor: mort,
            unidad: "m³",
            m: true,
            mp: i.mermaMortero,
            dec: 3,
          },
        ],
        pasos: [`Sup. neta = ${fmtNum(neta)} m²`],
      };
    },
  },
  {
    id: "radier",
    cap: "08",
    nombre: "Radier",
    sub: "e = 8 – 15 cm",
    unidad: "m³",
    merma: 5,
    icon: "layers",
    campos: [
      ...G(
        "Geometría",
        N("largo", "Largo", "m", 23.3, { gt: 0 }),
        N("ancho", "Ancho", "m", 6, { gt: 0 }),
        N("esp", "Espesor", "m", 0.1, { gt: 0 }),
      ),
      ...G(
        "Capas bajo radier",
        N("base", "Base estabilizada (espesor)", "m", 0.1, { ge: 0 }),
        N("empl", "Emplantillado (espesor)", "m", 0, { ge: 0 }),
        C("poli", "Incluir polietileno", true),
        N("trasPoli", "Traslape polietileno", "%", 10, {
          ge: 0,
          si: { poli: true },
        }),
      ),
      MERMA(5),
    ],
    calc(i: CivilCalcInputs) {
      const sup = i.largo * i.ancho,
        v = sup * i.esp,
        per = 2 * (i.largo + i.ancho);
      const ex: CivilExtraRaw[] = [
        { k: "sup", label: "Superficie", valor: sup, unidad: "m²" },
      ];
      if (i.base > 0)
        ex.push({
          k: "base",
          label: "Base estabilizada",
          valor: sup * i.base,
          unidad: "m³",
        });
      if (i.empl > 0)
        ex.push({
          k: "empl",
          label: "Emplantillado",
          valor: sup * i.empl,
          unidad: "m³",
          m: true,
        });
      if (i.poli)
        ex.push({
          k: "poli",
          label: "Polietileno",
          valor: sup * pct(i.trasPoli),
          unidad: "m²",
        });
      ex.push({
        k: "mold",
        label: "Moldaje de borde",
        valor: per * i.esp,
        unidad: "m²",
      });
      return { neto: v, extras: ex, avisos: [], pasos: [] };
    },
  },
  {
    id: "tabique",
    cap: "09",
    nombre: "Tabiques",
    sub: "Volcanita / madera",
    unidad: "m²",
    merma: 10,
    icon: "panel",
    campos: [
      ...G(
        "Tabique",
        S("sistema", "Estructura", opt(TABIQUES), "acero60"),
        S("placa", "Placa", opt(PLACAS), "st10"),
        N("largo", "Largo", "m", 6, { gt: 0 }),
        N("alto", "Alto", "m", 2.4, { gt: 0 }),
        N("caras", "Caras revestidas", "un", 2, {
          gt: 0,
          max: 2,
          entero: true,
        }),
        N("capas", "Placas por cara", "un", 1, { gt: 0, max: 3, entero: true }),
        V("vanos", "Vanos"),
      ),
      ...G("Criterio de medición", VANOS_UMBRAL),
      ...G(
        "Estructura",
        N("dist", "Separación de montantes", "m", null, {
          gt: 0,
          opcional: true,
        }),
        N("mExtra", "Montantes adicionales", "un", 0, { ge: 0, entero: true }),
      ),
      ...G(
        "Requerimiento de material",
        N("tornM2", "Tornillos por m² de placa", "un/m²", 25, { ge: 0 }),
      ),
      MERMA(10),
    ],
    calc(i: CivilCalcInputs) {
      const t = byId(TABIQUES, i.sistema),
        d = i.dist == null ? t.dist : i.dist;
      const bruta = i.largo * i.alto,
        vv = areaVanos(i.vanos, i.umbral),
        neta = Math.max(0, bruta - vv.desc);
      const nMont = floorE(i.largo / d) + 1 + i.mExtra,
        mlSol = 2 * i.largo;
      const placaM2 = neta * i.caras * i.capas;
      return {
        neto: neta,
        avisos:
          vv.desc > bruta ? ["El área de vanos supera la del tabique."] : [],
        extras: [
          {
            k: "placa",
            label: "Placa (todas las caras)",
            valor: placaM2,
            unidad: "m²",
            m: true,
          },
          {
            k: "mont",
            label: "Montantes",
            valor: nMont,
            unidad: "un",
            m: true,
          },
          { k: "sol", label: "Soleras", valor: mlSol, unidad: "ml", m: true },
          {
            k: "torn",
            label: "Tornillos",
            valor: placaM2 * i.tornM2,
            unidad: "un",
            m: true,
          },
        ],
        pasos: [],
      };
    },
  },
  areaCalc({
    id: "rev_ext",
    cap: "38",
    nombre: "Revestimiento exterior",
    sub: "EIFS / estuco",
    icon: "brush",
    cat: REV_EXT,
    merma: 8,
  }),
  areaCalc({
    id: "rev_int",
    cap: "39",
    nombre: "Revestimiento interior",
    sub: "Cerámica / pintura",
    icon: "tiles",
    cat: REV_INT,
    merma: 10,
  }),
  areaCalc({
    id: "pisos",
    cap: "40",
    nombre: "Pisos",
    sub: "Porcelanato / flotante",
    icon: "floor",
    cat: PISOS,
    merma: 10,
    guarda: true,
  }),
  {
    id: "puertas",
    cap: "43",
    nombre: "Puertas",
    sub: "Hoja y marco",
    unidad: "un",
    merma: 0,
    icon: "door",
    entero: true,
    campos: [
      ...G(
        "Puerta",
        T("mark", "Designación", "P1 abatible"),
        S(
          "marco",
          "Material de marco",
          ["Madera", "Metálico", "PVC", "Aluminio"].map((x) => ({
            v: x,
            l: x,
          })),
          "Madera",
        ),
        N("ancho", "Ancho de vano", "m", 0.8, { gt: 0 }),
        N("alto", "Alto de vano", "m", 2.1, { gt: 0 }),
        N("cant", "Cantidad", "un", 5, { gt: 0, entero: true }),
      ),
      ...G(
        "Herrajes",
        N("bis", "Bisagras por hoja", "un", 3, { ge: 0, entero: true }),
        N("cer", "Cerraduras por hoja", "un", 1, { ge: 0, entero: true }),
      ),
      MERMA(0),
    ],
    calc(i: CivilCalcInputs) {
      const per = 2 * i.alto + i.ancho;
      return {
        neto: i.cant,
        avisos: [],
        extras: [
          {
            k: "m2",
            label: "Superficie de vanos",
            valor: i.ancho * i.alto * i.cant,
            unidad: "m²",
          },
          { k: "marco", label: "Marco", valor: per * i.cant, unidad: "ml" },
          {
            k: "tj",
            label: "Tapajuntas (2 caras)",
            valor: 2 * per * i.cant,
            unidad: "ml",
            m: true,
          },
          { k: "bis", label: "Bisagras", valor: i.bis * i.cant, unidad: "un" },
          {
            k: "cer",
            label: "Cerraduras",
            valor: i.cer * i.cant,
            unidad: "un",
          },
        ],
        pasos: [],
      };
    },
  },
  {
    id: "ventanas",
    cap: "45",
    nombre: "Ventanas",
    sub: "Marco y vidrio",
    unidad: "un",
    merma: 0,
    icon: "window",
    entero: true,
    campos: [
      ...G(
        "Ventana",
        T("mark", "Designación", "V1 corredera"),
        S(
          "marco",
          "Material de marco",
          ["PVC", "Aluminio", "Madera", "Metálico"].map((x) => ({
            v: x,
            l: x,
          })),
          "PVC",
        ),
        N("ancho", "Ancho de vano", "m", 1.5, { gt: 0 }),
        N("alto", "Alto de vano", "m", 1.2, { gt: 0 }),
        N("cant", "Cantidad", "un", 6, { gt: 0, entero: true }),
      ),
      ...G(
        "Vidrio",
        N("perfil", "Descuento de perfil por lado", "m", 0.04, { ge: 0 }),
      ),
      MERMA(0),
    ],
    calc(i: CivilCalcInputs) {
      const vw = Math.max(0, i.ancho - 2 * i.perfil),
        vh = Math.max(0, i.alto - 2 * i.perfil),
        per = 2 * (i.ancho + i.alto) * i.cant;
      return {
        neto: i.cant,
        avisos: [],
        extras: [
          {
            k: "m2",
            label: "Superficie de vanos",
            valor: i.ancho * i.alto * i.cant,
            unidad: "m²",
          },
          {
            k: "vid",
            label: "Vidrio",
            valor: vw * vh * i.cant,
            unidad: "m²",
            m: true,
          },
          { k: "per", label: "Perímetro de marco", valor: per, unidad: "ml" },
        ],
        pasos: [],
      };
    },
  },
];

export const getCalc = (id: string) => CALCULADORAS.find((c) => c.id === id);

export function visible(f: CivilCampo, inp: Record<string, unknown>) {
  if (!f.si) return true;
  return Object.keys(f.si).every((k) => {
    const w = f.si![k];
    return Array.isArray(w)
      ? w.includes(inp[k] as string | number | boolean)
      : inp[k] === w;
  });
}

export function defaults(id: string): Record<string, unknown> {
  const c = getCalc(id),
    out: Record<string, unknown> = {};
  if (!c) return out;
  c.campos.forEach((f) => {
    out[f.k] = f.tipo === "vanos" ? [] : f.tipo === "consumos" ? {} : f.def;
  });
  return out;
}

function coerce(
  c: CivilCalculadora,
  raw: Record<string, unknown> | null | undefined,
): CivilCalcInputs {
  const inp: Record<string, unknown> = {};
  c.campos.forEach((f) => {
    let v: unknown = raw && raw[f.k] !== undefined ? raw[f.k] : f.def;
    if (f.tipo === "num")
      v =
        v === "" || v === null || v === undefined
          ? f.opcional
            ? null
            : NaN
          : Number(v);
    else if (f.tipo === "sel") {
      const o = (f.opciones || []).find((x) => String(x.v) === String(v));
      v = o ? o.v : f.def;
    } else if (f.tipo === "chk") v = !!v;
    else if (f.tipo === "txt") v = v == null ? "" : String(v);
    else if (f.tipo === "vanos")
      v = Array.isArray(v)
        ? v.map((item) => {
            const x = (item && typeof item === "object"
              ? item
              : {}) as Record<string, unknown>;
            return {
              nombre: String(x.nombre || ""),
              ancho: num(x.ancho),
              alto: num(x.alto),
              cant: x.cant === "" || x.cant == null ? 1 : num(x.cant),
            };
          })
        : [];
    else if (f.tipo === "consumos") v = v && typeof v === "object" ? v : {};
    inp[f.k] = v;
  });
  return inp as CivilCalcInputs;
}

function validar(
  c: CivilCalculadora,
  inp: CivilCalcInputs,
): Record<string, string> {
  const err: Record<string, string> = {};
  c.campos.forEach((f) => {
    if (!visible(f, inp)) return;
    const v = inp[f.k];
    if (f.tipo === "num") {
      if (v === null && f.opcional) return;
      if (typeof v !== "number" || !Number.isFinite(v)) {
        err[f.k] = "Ingrese un número.";
        return;
      }
      if (f.gt !== undefined && !(v > f.gt))
        err[f.k] = `Debe ser mayor que ${fmtNum(f.gt)}.`;
      else if (f.ge !== undefined && v < f.ge)
        err[f.k] = `Debe ser ≥ ${fmtNum(f.ge)}.`;
      else if (f.max !== undefined && v > f.max)
        err[f.k] = `Debe ser ≤ ${fmtNum(f.max)}.`;
      else if (f.entero && Math.abs(v - Math.round(v)) > EPS)
        err[f.k] = "Debe ser un número entero.";
    } else if (f.tipo === "vanos" && Array.isArray(v)) {
      (v as CivilVano[]).forEach((x, n: number) => {
        if (!(x.ancho > 0) || !(x.alto > 0) || !(x.cant >= 1))
          err[f.k] =
            `Vano ${n + 1}: ancho, alto y cantidad deben ser positivos.`;
      });
    }
  });
  return err;
}

export type CivilComputeResult =
  | { ok: false; errores: Record<string, string> }
  | {
      ok: true;
      version: string;
      tipo: string;
      neto: number;
      bruto: number;
      unidad: string;
      mermaPct: number;
      extras: CivilExtraComputed[];
      pasos: string[];
      avisos: string[];
      errores: Record<string, string>;
    };

export function compute(
  id: string,
  raw: Record<string, unknown>,
): CivilComputeResult {
  const c = getCalc(id);
  if (!c)
    return { ok: false, errores: { _: "Calculadora inexistente: " + id } };
  const inp = coerce(c, raw),
    errores = validar(c, inp);
  if (Object.keys(errores).length) return { ok: false, errores };
  const r = c.calc(inp);
  if (r.error) return { ok: false, errores: r.error };
  const entero = (u: string) => u === "un";
  const rnd = (v: number, u: string) => (entero(u) ? ceilE(v) : v);
  const mp = inp.merma || 0;
  const neto = rnd(r.neto, c.unidad),
    bruto = rnd(r.neto * pct(mp), c.unidad);
  const extras = (r.extras || []).map((e) => {
    const o: CivilExtraComputed = {
      k: e.k,
      label: e.label,
      unidad: e.unidad,
      valor: rnd(e.valor, e.unidad),
      dec: e.dec,
    };
    if (e.m) {
      const p = e.mp != null ? e.mp : mp;
      o.valorMerma = rnd(e.valor * pct(p), e.unidad);
      o.mermaPct = p;
    }
    return o;
  });
  return {
    ok: true,
    version: VERSION,
    tipo: id,
    neto,
    bruto,
    unidad: c.unidad,
    mermaPct: mp,
    extras,
    pasos: r.pasos || [],
    avisos: r.avisos || [],
    errores: {},
  };
}
import { formatCLP as formatCLPCanonical } from "@/lib/formato";
