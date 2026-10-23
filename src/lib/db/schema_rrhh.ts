// Script SQL de Migración para RRHH (PostgreSQL / Supabase)
/*
-- 1. Empleados
CREATE TABLE rrhh_empleados (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rut VARCHAR(12) UNIQUE NOT NULL,
    nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    afp_id UUID NOT NULL,
    salud_id UUID NOT NULL,
    previred_id VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Contratos (Historial y Activos)
CREATE TYPE tipo_gratificacion AS ENUM ('art_47_30_utilidades', 'art_50_25_con_tope');
CREATE TYPE tipo_contrato AS ENUM ('indefinido', 'plazo_fijo', 'obra_faena');

CREATE TABLE rrhh_contratos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    empleado_id UUID REFERENCES rrhh_empleados(id) ON DELETE CASCADE,
    sueldo_base NUMERIC(15, 2) NOT NULL,
    tipo_contrato tipo_contrato NOT NULL,
    tipo_gratificacion tipo_gratificacion DEFAULT 'art_50_25_con_tope',
    fecha_inicio DATE NOT NULL,
    fecha_termino DATE,
    jornada_semanal_horas INTEGER NOT NULL DEFAULT CASE
        WHEN CURRENT_DATE < DATE '2024-04-26' THEN 45
        WHEN CURRENT_DATE < DATE '2026-04-26' THEN 44
        WHEN CURRENT_DATE < DATE '2028-04-26' THEN 42
        ELSE 40
    END, -- Calendario gradual de jornada máxima, Ley 21.561
    trabajo_pesado BOOLEAN DEFAULT false,
    porcentaje_trabajo_pesado NUMERIC(5, 2) DEFAULT 0.00, -- Ej: 2.00 o 4.00
    centro_costo_id UUID, -- Cruce con el Proyecto de ObraPro
    estado VARCHAR(20) DEFAULT 'activo'
);

-- 3. Liquidaciones de Sueldo (Cabecera Mensual)
CREATE TABLE rrhh_liquidaciones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    periodo VARCHAR(7) NOT NULL, -- Formato: "2026-08"
    empleado_id UUID REFERENCES rrhh_empleados(id), -- Vinculado al empleado por si tuvo >1 contrato
    total_dias_trabajados INTEGER NOT NULL,
    total_haberes_imponibles NUMERIC(15, 2) DEFAULT 0,
    total_haberes_no_imponibles NUMERIC(15, 2) DEFAULT 0,
    total_descuentos_legales NUMERIC(15, 2) DEFAULT 0,
    impuesto_unico_retenido NUMERIC(15, 2) DEFAULT 0,
    alcance_liquido NUMERIC(15, 2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Para permitir múltiples contratos en un mismo mes y liquidación
CREATE TABLE rrhh_liquidacion_contratos (
    liquidacion_id UUID REFERENCES rrhh_liquidaciones(id),
    contrato_id UUID REFERENCES rrhh_contratos(id),
    PRIMARY KEY (liquidacion_id, contrato_id)
);

-- 4. Detalle Haberes (Sueldo, Horas Extras, Bonos, Tratos)
CREATE TABLE rrhh_detalle_haberes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    liquidacion_id UUID REFERENCES rrhh_liquidaciones(id) ON DELETE CASCADE,
    concepto VARCHAR(150) NOT NULL,
    monto NUMERIC(15, 2) NOT NULL,
    es_imponible BOOLEAN NOT NULL
);

-- 5. Detalle Descuentos (AFP, Salud, AFC, Impuestos, Adelantos)
CREATE TABLE rrhh_detalle_descuentos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    liquidacion_id UUID REFERENCES rrhh_liquidaciones(id) ON DELETE CASCADE,
    concepto VARCHAR(150) NOT NULL,
    monto_pesos NUMERIC(15, 2) NOT NULL,
    monto_uf NUMERIC(15, 2) -- Opcional, para planes de Isapre pactados en UF
);
*/

// TS Interfaces para uso en Frontend y Backend
export interface Empleado {
  id: string;
  rut: string;
  nombres: string;
  apellidos: string;
  afpId: string;
  saludId: string;
}

export interface Contrato {
  id: string;
  empleadoId: string;
  sueldoBase: number;
  tipoContrato: "indefinido" | "plazo_fijo" | "obra_faena";
  tipoGratificacion: "art_47_30_utilidades" | "art_50_25_con_tope";
  fechaInicio: Date;
  fechaTermino?: Date;
  jornadaSemanalHoras: number;
  trabajoPesado: boolean;
  porcentajeTrabajoPesado: number;
}
