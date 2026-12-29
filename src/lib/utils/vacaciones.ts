import { addDays, isSaturday, isSunday, format } from 'date-fns';

// Feriados fijos para 2026/2027 en Chile (ejemplo) - Idealmente esto vendría de una BD o API como feriados.cl
const CHILEAN_HOLIDAYS_2026 = [
  "2026-01-01", // Año Nuevo
  "2026-04-03", // Viernes Santo
  "2026-04-04", // Sábado Santo
  "2026-05-01", // Día Nacional del Trabajo
  "2026-05-21", // Día de las Glorias Navales
  "2026-06-21", // Día Nacional de los Pueblos Indígenas
  "2026-06-29", // San Pedro y San Pablo
  "2026-07-16", // Día de la Virgen del Carmen
  "2026-08-15", // Asunción de la Virgen
  "2026-09-18", // Independencia Nacional
  "2026-09-19", // Día de las Glorias del Ejército
  "2026-10-12", // Encuentro de Dos Mundos
  "2026-10-31", // Día de las Iglesias Evangélicas
  "2026-11-01", // Día de Todos los Santos
  "2026-12-08", // Inmaculada Concepción
  "2026-12-25"  // Navidad
];

// Feriados nacionales 2027 (calendario oficial; los regionales de Arica y
// Chillán no se incluyen). Con los traslados a lunes de la Ley 19.668.
// 21-jun: Pueblos Indígenas (Ley 21.357). 17-sep: viernes previo a Fiestas
// Patrias en fin de semana (Ley 20.983). Cotejado el 29-dic-2026 con
// feriadoschilenos.cl y 24horas.cl; el texto en BCN no se pudo abrir.
const CHILEAN_HOLIDAYS_2027 = [
  "2027-01-01", "2027-03-26", "2027-03-27", "2027-05-01", "2027-05-21",
  "2027-06-21", "2027-06-28", "2027-07-16", "2027-08-15", "2027-09-17", "2027-09-18",
  "2027-09-19", "2027-10-11", "2027-10-31", "2027-11-01", "2027-12-08",
  "2027-12-25",
];

/** Feriados nacionales conocidos (2026 y 2027), sin consultar la base. */
export const FERIADOS_NACIONALES: readonly string[] = [...CHILEAN_HOLIDAYS_2026, ...CHILEAN_HOLIDAYS_2027];

const FERIADOS_SET = new Set(FERIADOS_NACIONALES);

/**
 * ¿La fecha (día de calendario local) es feriado nacional conocido? Para el
 * callback `esFestivo` de los cálculos de feriado (finiquitos). Fuera de los
 * años cargados devuelve false: el resultado queda como piso, no inflado.
 */
export function esFeriadoNacional(fecha: Date): boolean {
  const iso = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`;
  return FERIADOS_SET.has(iso);
}

export const getFeriados = async (db?: FirebaseFirestore.Firestore) => {
  // Podríamos cargar de db.collection('config').doc('feriados')
  // Por ahora devolvemos la constante harcodeada para máxima velocidad.
  void db;
  return [...FERIADOS_NACIONALES];
};

/**
 * Calcula los días hábiles reales a descontar entre dos fechas según legislación chilena.
 * Ignora sábados, domingos y feriados.
 * @param startDate Fecha de inicio elegida por el trabajador
 * @param endDate Fecha de término (inclusive)
 * @param holidays Array de strings con fechas de feriados en formato 'YYYY-MM-DD'
 */
export const calculateChileanVacationDays = (
  startDate: Date, 
  endDate: Date, 
  holidays: string[]
): number => {
  let activeDate = new Date(startDate);
  const targetDate = new Date(endDate);
  let businessDaysCount = 0;

  const holidaySet = new Set(holidays);

  while (activeDate <= targetDate) {
    const formattedDate = format(activeDate, 'yyyy-MM-dd');
    
    // "Viveza Criolla": No descontar sábado, domingo ni feriados chilenos
    const isWeekend = isSaturday(activeDate) || isSunday(activeDate);
    const isHoliday = holidaySet.has(formattedDate);

    if (!isWeekend && !isHoliday) {
      businessDaysCount++;
    }

    activeDate = addDays(activeDate, 1);
  }

  return businessDaysCount;
};

/**
 * Si la fecha cae en fin de semana o feriado, la empuja al siguiente día hábil.
 */
export const pushToNextBusinessDay = (date: Date, holidays: string[]): Date => {
  let activeDate = new Date(date);
  const holidaySet = new Set(holidays);

  while (true) {
    const formattedDate = format(activeDate, 'yyyy-MM-dd');
    const isWeekend = isSaturday(activeDate) || isSunday(activeDate);
    const isHoliday = holidaySet.has(formattedDate);

    if (!isWeekend && !isHoliday) {
      break;
    }
    activeDate = addDays(activeDate, 1);
  }

  return activeDate;
};
