// Script SQL de Migración (PostgreSQL / Supabase)
/*
-- Tabla Perfil de la Empresa (Dueña del ERP)
CREATE TABLE empresas_perfil (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rut_empresa VARCHAR(12) UNIQUE NOT NULL,
    razon_social VARCHAR(255) NOT NULL,
    patrimonio_neto NUMERIC(15, 2) NOT NULL,
    f30_vencimiento DATE NOT NULL,
    f30_1_vencimiento DATE NOT NULL,
    patente_vencimiento DATE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de Oportunidades (Mercado Público / MOP / Municipalidades)
CREATE TYPE estado_kanban AS ENUM ('prospecto', 'estudio_tecnico', 'aprobado_costeado', 'cargado_enviado', 'adjudicado', 'perdido');
CREATE TYPE tipo_licitacion AS ENUM ('L1', 'LE', 'LP', 'LR');

CREATE TABLE oportunidades_mop (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_mercado_publico VARCHAR(50) UNIQUE NOT NULL, -- Ej: 1055-3-L126
    nombre_proyecto VARCHAR(255) NOT NULL,
    entidad_compradora VARCHAR(155) NOT NULL,
    tipo tipo_licitacion NOT NULL,
    presupuesto_oficial NUMERIC(15, 2) NOT NULL,
    fecha_cierre_electronico TIMESTAMP WITH TIME ZONE NOT NULL,
    fecha_apertura_tecnica TIMESTAMP WITH TIME ZONE NOT NULL,
    estado estado_kanban DEFAULT 'prospecto' NOT NULL,
    match_score INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Tabla Crítica: Tracking de Garantías de Seriedad de la Oferta
CREATE TYPE tipo_garantias AS ENUM ('boleta_bancaria', 'poliza_seguro_electronica', 'vale_vista');
CREATE TYPE estado_garantias AS ENUM ('solicitada', 'emitida', 'presentada', 'en_devolucion', 'devuelta_al_banco');

CREATE TABLE garantias_seriedad (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    oportunidad_id UUID REFERENCES oportunidades_mop(id) ON DELETE CASCADE,
    institución_emisora VARCHAR(100) NOT NULL, -- Ej: Sura, Aserta, Banco de Chile
    tipo tipo_garantias NOT NULL,
    monto_asegurado NUMERIC(15, 2) NOT NULL,
    glosa_exigida TEXT NOT NULL, -- Aquí se valida la coma y el punto legal
    fecha_vencimiento_garantias DATE NOT NULL,
    codigo_verificacion_digital VARCHAR(100), -- Para pólizas SVS/CMF electrónicas
    estado estado_garantias DEFAULT 'solicitada' NOT NULL
);
*/

// Typescript Interfaces
export interface EmpresaPerfil {
  id: string;
  rutEmpresa: string;
  razonSocial: string;
  patrimonioNeto: number;
  f30Vencimiento: Date;
  f30_1Vencimiento: Date;
  patenteVencimiento: Date;
  updatedAt: Date;
}

export type EstadoKanban = 'prospecto' | 'estudio_tecnico' | 'aprobado_costeado' | 'cargado_enviado' | 'adjudicado' | 'perdido';
export type TipoLicitacion = 'L1' | 'LE' | 'LP' | 'LR';

export interface OportunidadMop {
  id: string;
  idMercadoPublico: string;
  nombreProyecto: string;
  entidadCompradora: string;
  tipo: TipoLicitacion;
  presupuestoOficial: number;
  fechaCierreElectronico: Date;
  fechaAperturaTecnica: Date;
  estado: EstadoKanban;
  matchScore: number;
  createdAt: Date;
}

export type TipoGarantias = 'boleta_bancaria' | 'poliza_seguro_electronica' | 'vale_vista';
export type EstadoGarantias = 'solicitada' | 'emitida' | 'presentada' | 'en_devolucion' | 'devuelta_al_banco';

export interface GarantiaSeriedad {
  id: string;
  oportunidadId: string;
  institucionEmisora: string;
  tipo: TipoGarantias;
  montoAsegurado: number;
  glosaExigida: string;
  fechaVencimientoGarantias: Date;
  codigoVerificacionDigital?: string;
  estado: EstadoGarantias;
}
