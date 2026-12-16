import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { toast } from "sonner";

export interface ApuResource {
  id: string;
  d: string; // descripcion
  u: string; // unidad
  r: number; // rendimiento
  p: number; // precio (o jornal para MO)
}

export interface PptoRow {
  id: string;
  t: "C" | "S" | "P"; // Capitulo, Subcapitulo, Partida
  c: string; // Codigo
  d: string; // Descripcion
  u: string; // Unidad
  q: number; // Cantidad
  p: number; // Precio Unitario
}

export interface GgItem {
  id: string;
  d: string;
  m: number;
}

export interface EpRow {
  id: string;
  c: string; // Codigo partida
  d: string; // Descripcion
  u: string;
  q: number; // Contratado
  av: number; // Avance
  p: number; // PU
}

export interface CtrlRecurso {
  id: string;
  name: string;
  und: string;
  rend: number;
  punit: number;
  codPartida: string;
  gastado: number;
}

export interface ApuPptoState {
  // 0. Metadata
  obra: string;
  dir: string;
  comuna: string;
  mandante: string;
  empresa: string;
  cod: string;
  fecha: string;
  empresaDir: string;
  empresaFono: string;
  empresaEmail: string;
  respNombre: string;

  // 1. APU
  apuCod: string;
  apuDesc: string;
  apuUnd: string;
  apuLeyes: number;
  apuPerd: number;
  apuAjuste: number;
  apuAjusteNota: string;

  mat: ApuResource[];
  eq: ApuResource[];
  mo: ApuResource[];
  va: ApuResource[];

  apuCD: number;
  apuSubMat: number;
  apuSubEq: number;
  apuSubMo: number;
  apuSubVar: number;
  apuLeyesM: number;

  // 2. Presupuesto
  rows: PptoRow[];
  pptoCD: number;

  // 3. Costos
  ggPct: number;
  utilPct: number;
  ivaPct: number;
  ggMode: "pct" | "det";
  ggItems: GgItem[];
  cDirecto: number;
  cGg: number;
  cUtil: number;
  cNeto: number;
  cTotal: number;

  // 4. E.Pago
  epNum: string;
  epPeriodo: string;
  epRet: number;
  ep: EpRow[];
  epVal: number;
  epLiq: number;
  epRetM: number;

  // 5. Control
  ctrlAjuste: number;
  recursos: CtrlRecurso[];

  // Acciones (setters genéricos y métodos de negocio)
  setField: (field: string, value: unknown) => void;

  addApuResource: (type: "mat" | "eq" | "mo" | "va") => void;
  updateApuResource: (
    type: "mat" | "eq" | "mo" | "va",
    id: string,
    field: keyof ApuResource,
    value: string | number,
  ) => void;
  removeApuResource: (type: "mat" | "eq" | "mo" | "va", id: string) => void;

  addPptoRow: (type: "C" | "S" | "P") => void;
  updatePptoRow: (id: string, field: keyof PptoRow, value: unknown) => void;
  removePptoRow: (id: string) => void;

  addGgItem: () => void;
  updateGgItem: (id: string, field: keyof GgItem, value: unknown) => void;
  removeGgItem: (id: string) => void;

  syncEpFromPpto: () => void;
  updateEpRow: (id: string, avance: number) => void;
  updateCtrlRecurso: (id: string, gastado: number) => void;

  loadDemoData: () => void;
  applyApuToPpto: () => void;

  calcAll: () => void;
}

const generateId = () => Math.random().toString(36).substring(2, 9);

export const useApuPptoStore = create<ApuPptoState>()(
  persist(
    (set, get) => ({
      // Init state
      obra: "",
      dir: "",
      comuna: "",
      mandante: "",
      empresa: "OBRA PRO",
      cod: "",
      fecha: "",
      empresaDir: "",
      empresaFono: "",
      empresaEmail: "",
      respNombre: "",

      apuCod: "",
      apuDesc: "",
      apuUnd: "UN",
      apuLeyes: 45,
      apuPerd: 5,
      apuAjuste: 1.08,
      apuAjusteNota: "Merma",
      mat: [],
      eq: [],
      mo: [],
      va: [],
      apuCD: 0,
      apuSubMat: 0,
      apuSubEq: 0,
      apuSubMo: 0,
      apuSubVar: 0,
      apuLeyesM: 0,

      rows: [],
      pptoCD: 0,

      ggPct: 12.2,
      utilPct: 12,
      ivaPct: 19,
      ggMode: "pct",
      ggItems: [],
      cDirecto: 0,
      cGg: 0,
      cUtil: 0,
      cNeto: 0,
      cTotal: 0,

      epNum: "EP-01",
      epPeriodo: "Actual",
      epRet: 5,
      ep: [],
      epVal: 0,
      epLiq: 0,
      epRetM: 0,

      ctrlAjuste: 1.08,
      recursos: [],

      // Acciones
      setField: (field, value) => {
        set((state) => ({ ...state, [field]: value }));
        get().calcAll();
      },

      addApuResource: (type) => {
        set((state) => {
          const list = [...state[type]];
          list.push({
            id: generateId(),
            d: "",
            u: type === "mo" ? "HH" : "UN",
            r: 0,
            p: 0,
          });
          return { [type]: list };
        });
        get().calcAll();
      },
      updateApuResource: (type, id, field, value) => {
        set((state) => ({
          [type]: state[type].map((r: ApuResource) =>
            r.id === id ? { ...r, [field]: value } : r,
          ),
        }));
        get().calcAll();
      },
      removeApuResource: (type, id) => {
        set((state) => ({
          [type]: state[type].filter((r: ApuResource) => r.id !== id),
        }));
        get().calcAll();
      },

      addPptoRow: (type) => {
        set((state) => {
          const newItem: PptoRow = {
            id: generateId(),
            t: type,
            c: "",
            d:
              type === "C"
                ? "NUEVA SECCIÓN"
                : type === "S"
                  ? "Nueva subsección"
                  : "",
            u: type === "P" ? "UN" : "",
            q: 0,
            p: 0,
          };
          return { rows: [...state.rows, newItem] };
        });
        get().calcAll();
      },
      updatePptoRow: (id, field, value) => {
        set((state) => ({
          rows: state.rows.map((r: PptoRow) =>
            r.id === id ? { ...r, [field]: value } : r,
          ),
        }));
        get().calcAll();
      },
      removePptoRow: (id) => {
        set((state) => ({
          rows: state.rows.filter((r: PptoRow) => r.id !== id),
        }));
        get().calcAll();
      },

      addGgItem: () => {
        set((state) => ({
          ggItems: [...state.ggItems, { id: generateId(), d: "", m: 0 }],
        }));
        get().calcAll();
      },
      updateGgItem: (id, field, value) => {
        set((state) => ({
          ggItems: state.ggItems.map((r: GgItem) =>
            r.id === id ? { ...r, [field]: value } : r,
          ),
        }));
        get().calcAll();
      },
      removeGgItem: (id) => {
        set((state) => ({
          ggItems: state.ggItems.filter((r: GgItem) => r.id !== id),
        }));
        get().calcAll();
      },

      syncEpFromPpto: () => {
        set((state) => {
          const avancesPrevios = state.ep.reduce(
            (acc, r) => ({ ...acc, [r.c]: r.av }),
            {} as Record<string, number>,
          );
          const newEp: EpRow[] = state.rows
            .filter((r) => r.t === "P")
            .map((r) => ({
              id: generateId(),
              c: r.c,
              d: r.d,
              u: r.u,
              q: r.q,
              av: avancesPrevios[r.c] || 0,
              p: r.p,
            }));
          return { ep: newEp };
        });
        get().calcAll();
      },
      updateEpRow: (id, avance) => {
        set((state) => ({
          ep: state.ep.map((r: EpRow) =>
            r.id === id ? { ...r, av: avance } : r,
          ),
        }));
        get().calcAll();
      },

      updateCtrlRecurso: (id, gastado) => {
        set((state) => ({
          recursos: state.recursos.map((r: CtrlRecurso) =>
            r.id === id ? { ...r, gastado } : r,
          ),
        }));
      },

      applyApuToPpto: () => {
        get().calcAll();
        const state = get();
        const cod = state.apuCod.trim();
        const pu = Math.round(state.apuCD);

        if (!cod || !pu) {
          toast.error("Genere un APU válido primero (CD = $0)");
          return;
        }

        let found = false;
        const newRows = state.rows.map((r) => {
          if (r.t === "P" && r.c === cod) {
            found = true;
            return { ...r, p: pu };
          }
          return r;
        });

        if (!found) {
          newRows.push({
            id: generateId(),
            t: "P",
            c: cod,
            d: state.apuDesc || "Partida APU",
            u: state.apuUnd || "GL",
            q: 1,
            p: pu,
          });
        }

        set({ rows: newRows });
        get().calcAll();
        get().syncEpFromPpto();
        toast.success(`PU ${formatCLPCanonical(pu)} aplicado a partida ${cod}`);
      },

      loadDemoData: () => {
        set({
          obra: "EDIFICIO CAMPUS SALUD, INGENIERÍA Y ARTES ULAGOS, PUERTO MONTT",
          dir: "Km 6 Camino Chinquihue",
          comuna: "Puerto Montt — Región de Los Lagos",
          mandante: "Universidad de Los Lagos",
          empresa: "OBRA PRO Spa",
          cod: "ULAGOS-CAMPUS-ETG",
          apuCod: "2.1.5.3.-",
          apuDesc: "Moldaje de muros",
          apuUnd: "M2",
          mat: [
            {
              id: generateId(),
              d: "Terciado moldaje 12 mm 1,22x2,44",
              u: "Pl",
              r: 0.42045455,
              p: 18100,
            },
            {
              id: generateId(),
              d: "Pino bruto 2x2x3.20",
              u: "Pz",
              r: 1.89772727,
              p: 2050,
            },
            {
              id: generateId(),
              d: "Pino bruto 2x3x3.20",
              u: "Pz",
              r: 0.90909091,
              p: 2450,
            },
            {
              id: generateId(),
              d: 'Clavo corriente 4"',
              u: "Kg",
              r: 0.09090909,
              p: 2050,
            },
          ],
          eq: [
            {
              id: generateId(),
              d: "Transporte menor (flete)",
              u: "C/U",
              r: 0.03409091,
              p: 10000,
            },
            {
              id: generateId(),
              d: "Sierra circular",
              u: "Día",
              r: 0.05681818,
              p: 3500,
            },
          ],
          mo: [
            {
              id: generateId(),
              d: "Carpintero",
              u: "Días",
              r: 0.15909091,
              p: 27300,
            },
            {
              id: generateId(),
              d: "Ayudante de carpintero",
              u: "Días",
              r: 0.18181818,
              p: 23200,
            },
            {
              id: generateId(),
              d: "Jornalero",
              u: "Días",
              r: 0.18181818,
              p: 18600,
            },
          ],
          va: [
            {
              id: generateId(),
              d: "Desgaste de herramientas",
              u: "C/U",
              r: 0.01136364,
              p: 15000,
            },
          ],
          rows: [
            {
              id: generateId(),
              t: "C",
              c: "1.",
              d: "GASTOS ADICIONALES",
              u: "",
              q: 0,
              p: 0,
            },
            {
              id: generateId(),
              t: "P",
              c: "1.0.-",
              d: "Preliminares / faenas",
              u: "GL",
              q: 1,
              p: 0,
            },
            {
              id: generateId(),
              t: "C",
              c: "2.",
              d: "OBRAS DE CONSTRUCCIÓN",
              u: "",
              q: 0,
              p: 0,
            },
            {
              id: generateId(),
              t: "S",
              c: "2.1.",
              d: "Obra gruesa",
              u: "",
              q: 0,
              p: 0,
            },
            {
              id: generateId(),
              t: "P",
              c: "2.1.3.2.-",
              d: "Hormigón de muros H25",
              u: "M3",
              q: 1322.92,
              p: 172713,
            },
            {
              id: generateId(),
              t: "P",
              c: "2.1.4.2.-",
              d: "Enfierradura de muros",
              u: "KG",
              q: 178329.31,
              p: 2588,
            },
            {
              id: generateId(),
              t: "P",
              c: "2.1.5.3.-",
              d: "Moldaje de muros",
              u: "M2",
              q: 12631.61,
              p: 28192,
            },
            {
              id: generateId(),
              t: "P",
              c: "2.2.3.3.-",
              d: "RPV Piso vinílico",
              u: "M2",
              q: 4666,
              p: 33050,
            },
          ],
          recursos: [
            {
              id: generateId(),
              name: "Hormigón H25",
              und: "M3",
              rend: 1,
              punit: 172713,
              codPartida: "2.1.3.2.-",
              gastado: 0,
            },
            {
              id: generateId(),
              name: "Enfierradura muros",
              und: "KG",
              rend: 1,
              punit: 2588,
              codPartida: "2.1.4.2.-",
              gastado: 0,
            },
            {
              id: generateId(),
              name: "Moldaje de muros",
              und: "M2",
              rend: 1,
              punit: 28192,
              codPartida: "2.1.5.3.-",
              gastado: 0,
            },
            {
              id: generateId(),
              name: "Piso vinílico RPV",
              und: "M2",
              rend: 1,
              punit: 33050,
              codPartida: "2.2.3.3.-",
              gastado: 0,
            },
          ],
        });
        get().calcAll();
        get().syncEpFromPpto();
      },

      calcAll: () => {
        set((state) => {
          // 1. Calc APU
          let subMat = 0;
          state.mat.forEach((r) => (subMat += r.r * r.p));
          let subEq = 0;
          state.eq.forEach((r) => (subEq += r.r * r.p));
          let subMo = 0;
          state.mo.forEach((r) => (subMo += r.r * r.p)); // p es jornal aqui
          let subVar = 0;
          state.va.forEach((r) => (subVar += r.r * r.p));

          const perd = subMat * (state.apuPerd / 100);
          const matAdj = (subMat + perd) * state.apuAjuste;

          const leyes = subMo * (state.apuLeyes / 100);
          const totMo = (subMo + leyes) * state.apuAjuste;

          const eqAdj = subEq * state.apuAjuste;
          const varAdj = subVar * state.apuAjuste;

          const apuCD = matAdj + eqAdj + totMo + varAdj;

          // Si hay codigo APU, actualizarlo en el presupuesto
          let newRows = [...state.rows];
          if (state.apuCod) {
            newRows = newRows.map((r) =>
              r.t === "P" && r.c.trim() === state.apuCod.trim()
                ? { ...r, p: Math.round(apuCD) }
                : r,
            );
          }

          // 2. Calc Presupuesto
          let cd = 0;
          newRows.forEach((r) => {
            if (r.t === "P") cd += r.q * r.p;
          });

          // 3. Calc Costos
          let ggDet = 0;
          state.ggItems.forEach((r) => (ggDet += r.m));

          const montoGg =
            state.ggMode === "det" && ggDet > 0
              ? ggDet
              : cd * (state.ggPct / 100);
          const montoUtil = cd * (state.utilPct / 100);
          const neto = cd + montoGg + montoUtil;
          const montoIva = neto * (state.ivaPct / 100);
          const total = neto + montoIva;

          // 4. Calc E.Pago
          let val = 0;
          state.ep.forEach((r) => (val += r.av * r.p));
          const ret = val * (state.epRet / 100);
          const liq = val - ret;

          return {
            apuSubMat: matAdj,
            apuSubEq: eqAdj,
            apuSubMo: totMo,
            apuSubVar: varAdj,
            apuLeyesM: leyes,
            apuCD: apuCD,

            rows: newRows,
            pptoCD: cd,

            cDirecto: cd,
            cGg: montoGg,
            cUtil: montoUtil,
            cNeto: neto,
            cTotal: total,

            epVal: val,
            epRetM: ret,
            epLiq: liq,
          };
        });
      },
    }),
    {
      name: "obrapro-apu-ppto-storage",
    },
  ),
);
