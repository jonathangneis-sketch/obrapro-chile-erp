"use server";

import { RemuneracionesEngine, ParametrosMensuales, InputLiquidacion } from "@/lib/engines/RemuneracionesEngine";
import { PreviredParser } from "@/lib/engines/PreviredParser";

// Parámetros quemados (Mock) para 2026. Idealmente vendrían de una DB (Tabla Parametros)
const PARAMETROS_2026: ParametrosMensuales = {
  uf: 38500, // UF aprox 2026
  utm: 66000,
  imm: 500000,
  topePrevisionalUF: 85.7,
  topeAfcUF: 128.5,
};

// Utilidad: Validar RUT Chileno Módulo 11
function validarRut(rutCompleto: string): boolean {
  if (!/^[0-9]+-[0-9kK]{1}$/.test(rutCompleto)) return false;
  const [numero, dv] = rutCompleto.split('-');
  let M = 0, S = 1, T = parseInt(numero, 10);
  for (; T; T = Math.floor(T / 10)) S = (S + T % 10 * (9 - M++ % 6)) % 11;
  const dvCalculado = S ? (S - 1).toString() : 'K';
  return dvCalculado === dv.toUpperCase();
}

export async function crearTrabajador(data: any) {
  // 1. Validar RUT
  if (!validarRut(data.rut)) {
    return { success: false, error: "RUT Inválido. Rechazo Previred inminente." };
  }

  // 2. Validar Isapre
  if (data.saludTipo === 'isapre' && (!data.saludMontoUF || data.saludMontoUF <= 0)) {
    return { success: false, error: "Debe ingresar el valor del plan Isapre en UF." };
  }

  // Simular inserción en rrhh_empleados y rrhh_contratos
  console.log("Insertando en Supabase...", data);
  
  return { 
    success: true, 
    message: `Trabajador ${data.nombres} registrado exitosamente. Contrato generado con jornada de ${data.jornada} hrs.` 
  };
}

export async function simularLiquidacion(empleadoId: string) {
  // Simular consulta a Base de Datos (rrhh_empleados y rrhh_contratos)
  // Cruzando con Partes Diarios para Tratos y Asistencia
  
  // MOCK de un trabajador sacado de la base de datos
  const mockTrabajadorDB = {
    id: empleadoId,
    rut: "18.234.567-K",
    nombres: "Carlos",
    apellidos: "Soto",
    contrato: {
      id: "c-123",
      sueldoBase: 900000,
      tipoContrato: "indefinido" as const,
      jornadaSemanalHoras: 42, // Ley 40 Horas (2026)
      trabajoPesado: true,
      porcentajeTrabajoPesado: 2,
    },
    // Tratos ganados en el mes (desde la faena)
    tratosTerreno: 250000,
    diasAsistidos: 30,
    horasExtras: 12,
    afpTasa: 11.44, // AFP Modelo
    planIsapreUF: 0 // Usa Fonasa si es 0
  };

  const engine = new RemuneracionesEngine(PARAMETROS_2026);

  const input: InputLiquidacion = {
    contrato: {
      id: mockTrabajadorDB.contrato.id,
      empleadoId: mockTrabajadorDB.id,
      sueldoBase: mockTrabajadorDB.contrato.sueldoBase,
      tipoContrato: mockTrabajadorDB.contrato.tipoContrato,
      tipoGratificacion: 'art_50_25_con_tope',
      fechaInicio: new Date(),
      jornadaSemanalHoras: mockTrabajadorDB.contrato.jornadaSemanalHoras,
      trabajoPesado: mockTrabajadorDB.contrato.trabajoPesado,
      porcentajeTrabajoPesado: mockTrabajadorDB.contrato.porcentajeTrabajoPesado
    },
    diasTrabajados: mockTrabajadorDB.diasAsistidos,
    horasExtras: mockTrabajadorDB.horasExtras,
    tratosTerreno: mockTrabajadorDB.tratosTerreno,
    bonosImponibles: 0,
    bonosNoImponibles: 50000, // Colación y Movilización
    tasaAfp: mockTrabajadorDB.afpTasa,
    planIsapreUF: mockTrabajadorDB.planIsapreUF
  };

  const liquidacion = engine.calcularLiquidacion(input);

  return {
    success: true,
    data: {
      trabajador: mockTrabajadorDB,
      liquidacion
    }
  };
}

export async function importarNominaPrevired(fileContent: string) {
  // 1. Parsear archivo con el motor
  const parseados = PreviredParser.parse(fileContent);
  
  if (parseados.length === 0) {
    return { success: false, error: "El archivo está vacío o tiene un formato no soportado." };
  }

  // 2. Transacción de Upsert (Simulación BD)
  let insertados = 0;
  const actualizados = 0;
  let errores = 0;

  for (const t of parseados) {
    if (!t.valido) {
      errores++;
      continue;
    }
    // Lógica Upsert: si el RUT existe, actualiza su sueldo y afp. Si no, lo crea.
    // await db.rrhh_empleados.upsert(...)
    insertados++; // Asumimos que todos son nuevos en esta demo
  }

  return {
    success: true,
    data: {
      totalLeidos: parseados.length,
      insertados,
      actualizados,
      errores
    },
    message: `Nómina importada: ${insertados} trabajadores dados de alta.`
  };
}
