-- ============================================================================
-- SUPABASE MIGRATION 001 — MATERIALES DE CONSTRUCCIÓN CHILENA
-- Estudios MVP — Módulos de Especialidades
-- Creado: 2026-05-30
-- ============================================================================

-- ── ELÉCTRICO: Conductores RIC N°04 ──────────────────────────────────────────

CREATE TABLE IF NOT EXISTS conductores_electricos (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seccion_mm2     NUMERIC(6,2)  NOT NULL,
  capacidad_amp   NUMERIC(6,2)  NOT NULL,
  material        VARCHAR(20)   NOT NULL CHECK (material IN ('Cobre', 'Aluminio')),
  tipo            VARCHAR(20)   NOT NULL CHECK (tipo IN ('EVA/NYA', 'RZ1-K', 'H07Z1-K')),
  diam_ext_mm     NUMERIC(5,2),
  es_libre_halogenos BOOLEAN    NOT NULL DEFAULT FALSE,
  activo          BOOLEAN       NOT NULL DEFAULT TRUE,
  CONSTRAINT uq_conductor UNIQUE (seccion_mm2, material, tipo)
);

COMMENT ON TABLE conductores_electricos IS 'Tabla de ampacidad de conductores según RIC N°04 SEC Chile';

INSERT INTO conductores_electricos (seccion_mm2, capacidad_amp, material, tipo, diam_ext_mm, es_libre_halogenos) VALUES
  (1.5,  15, 'Cobre', 'EVA/NYA',  3.0, FALSE),
  (2.5,  20, 'Cobre', 'EVA/NYA',  3.6, FALSE),
  (4.0,  27, 'Cobre', 'EVA/NYA',  4.2, FALSE),
  (6.0,  36, 'Cobre', 'EVA/NYA',  4.8, FALSE),
  (10.0, 50, 'Cobre', 'EVA/NYA',  6.0, FALSE),
  (16.0, 66, 'Cobre', 'EVA/NYA',  7.2, FALSE),
  (25.0, 87, 'Cobre', 'EVA/NYA',  9.0, FALSE),
  -- RZ1-K (libre halógenos)
  (1.5,  15, 'Cobre', 'RZ1-K',    3.2, TRUE),
  (2.5,  20, 'Cobre', 'RZ1-K',    3.8, TRUE),
  (4.0,  27, 'Cobre', 'RZ1-K',    4.4, TRUE),
  (6.0,  36, 'Cobre', 'RZ1-K',    5.0, TRUE),
  (10.0, 50, 'Cobre', 'RZ1-K',    6.2, TRUE),
  (16.0, 66, 'Cobre', 'RZ1-K',    7.4, TRUE),
  (25.0, 87, 'Cobre', 'RZ1-K',    9.2, TRUE),
  -- H07Z1-K (libre halógenos)
  (1.5,  15, 'Cobre', 'H07Z1-K',  3.1, TRUE),
  (2.5,  20, 'Cobre', 'H07Z1-K',  3.7, TRUE),
  (4.0,  27, 'Cobre', 'H07Z1-K',  4.3, TRUE),
  (6.0,  36, 'Cobre', 'H07Z1-K',  4.9, TRUE),
  (10.0, 50, 'Cobre', 'H07Z1-K',  6.1, TRUE),
  (16.0, 66, 'Cobre', 'H07Z1-K',  7.3, TRUE),
  (25.0, 87, 'Cobre', 'H07Z1-K',  9.1, TRUE)
ON CONFLICT (seccion_mm2, material, tipo) DO NOTHING;

-- ── SANITARIO: Artefactos y Tuberías ─────────────────────────────────────────

CREATE TABLE IF NOT EXISTS artefactos_sanitarios (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre      VARCHAR(100)  NOT NULL,
  qi_lmin     NUMERIC(5,2)  NOT NULL,   -- Gasto de instalación (L/min)
  ueh         SMALLINT      NOT NULL,   -- Unidades Equivalencia Hidráulica
  clase_ridda SMALLINT      NOT NULL DEFAULT 1,
  CONSTRAINT uq_artefacto UNIQUE (nombre)
);

COMMENT ON TABLE artefactos_sanitarios IS 'Gastos de instalación según RIDDA Anexo 1 / NCh 2485';

INSERT INTO artefactos_sanitarios (nombre, qi_lmin, ueh, clase_ridda) VALUES
  ('Inodoro (WC)',      10, 3, 1),
  ('Lavatorio',          8, 1, 1),
  ('Ducha',             10, 2, 1),
  ('Tina de Baño',      15, 3, 1),
  ('Lavaplatos',        12, 3, 1),
  ('Lavadero',          15, 3, 1),
  ('Urinario',          10, 3, 1),
  ('Bidet',              6, 1, 1),
  ('Lavacopas',          8, 2, 1),
  ('Llave de Jardín 1/2"', 15, 3, 1),
  ('Llave de Jardín 3/4"', 25, 4, 1)
ON CONFLICT (nombre) DO NOTHING;

CREATE TABLE IF NOT EXISTS tuberias_sanitarias (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material            VARCHAR(30)   NOT NULL,
  diametro_nominal    VARCHAR(20)   NOT NULL,
  diametro_interior_mm NUMERIC(6,2) NOT NULL,
  coef_hazen          SMALLINT      NOT NULL DEFAULT 140,
  presion_max_bar     NUMERIC(4,2),
  activo              BOOLEAN       NOT NULL DEFAULT TRUE,
  CONSTRAINT uq_tuberia UNIQUE (material, diametro_nominal)
);

INSERT INTO tuberias_sanitarias (material, diametro_nominal, diametro_interior_mm, coef_hazen, presion_max_bar) VALUES
  ('Cobre Tipo L', '1/2"',    13.84, 140, 16),
  ('Cobre Tipo L', '3/4"',    19.94, 140, 16),
  ('Cobre Tipo L', '1"',      26.04, 140, 16),
  ('Cobre Tipo L', '1-1/4"',  32.13, 140, 16),
  ('Cobre Tipo L', '1-1/2"',  38.22, 140, 16),
  ('Cobre Tipo L', '2"',      50.42, 140, 16),
  ('PPR PN16',     '20mm',    13.20, 150, 16),
  ('PPR PN16',     '25mm',    16.60, 150, 16),
  ('PPR PN16',     '32mm',    21.20, 150, 16),
  ('PPR PN16',     '40mm',    26.60, 150, 16),
  ('PPR PN16',     '50mm',    33.30, 150, 16),
  ('PEX',          '16mm',    10.60, 150, 10),
  ('PEX',          '20mm',    13.40, 150, 10),
  ('PEX',          '25mm',    17.00, 150, 10),
  ('PVC',          '1/2"',    14.80, 150, 10),
  ('PVC',          '3/4"',    20.40, 150, 10),
  ('PVC',          '1"',      26.60, 150, 10)
ON CONFLICT (material, diametro_nominal) DO NOTHING;

-- ── GAS: Tuberías y Artefactos ────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS tuberias_gas (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material        VARCHAR(30)   NOT NULL,
  nominal         VARCHAR(20)   NOT NULL,
  exterior_mm     NUMERIC(6,2)  NOT NULL,
  interior_mm     NUMERIC(6,2)  NOT NULL,
  uso_subterraneo BOOLEAN       NOT NULL DEFAULT FALSE,
  activo          BOOLEAN       NOT NULL DEFAULT TRUE,
  CONSTRAINT uq_tuberia_gas UNIQUE (material, nominal)
);

INSERT INTO tuberias_gas (material, nominal, exterior_mm, interior_mm, uso_subterraneo) VALUES
  ('Cobre Tipo L', '3/8"',  12.70, 11.18, FALSE),
  ('Cobre Tipo L', '1/2"',  15.88, 13.84, FALSE),
  ('Cobre Tipo L', '3/4"',  22.22, 19.94, FALSE),
  ('Cobre Tipo L', '1"',    28.58, 26.04, FALSE),
  ('Cobre Tipo L', '1-1/4"',34.92, 32.13, FALSE),
  ('Cobre Tipo L', '1-1/2"',41.28, 38.22, FALSE),
  ('Cobre Tipo L', '2"',    53.98, 50.42, FALSE),
  ('Acero Sch 40', '1/2"',  21.30, 15.80, FALSE),
  ('Acero Sch 40', '3/4"',  26.70, 20.93, FALSE),
  ('Acero Sch 40', '1"',    33.40, 26.64, FALSE),
  ('PE SDR 11',    '20mm',  20.00, 16.00, TRUE),
  ('PE SDR 11',    '25mm',  25.00, 20.40, TRUE),
  ('PE SDR 11',    '32mm',  32.00, 26.20, TRUE)
ON CONFLICT (material, nominal) DO NOTHING;

CREATE TABLE IF NOT EXISTS artefactos_gas (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre      VARCHAR(100)  NOT NULL,
  potencia_kw NUMERIC(6,2)  NOT NULL,
  tipo_local  VARCHAR(20)   NOT NULL CHECK (tipo_local IN ('A', 'B', 'C')), -- DS 66 Art. 70
  activo      BOOLEAN       NOT NULL DEFAULT TRUE,
  CONSTRAINT uq_artefacto_gas UNIQUE (nombre)
);

INSERT INTO artefactos_gas (nombre, potencia_kw, tipo_local) VALUES
  ('Cocina 4 Platos',     10.0, 'A'),
  ('Calefón 11 L/min',    20.0, 'B'),
  ('Calefón 14 L/min',    28.0, 'B'),
  ('Caldera Mural 24kW',  24.0, 'B'),
  ('Calefactor Ambiente',  4.0, 'A'),
  ('Secadora Gas',         7.0, 'A'),
  ('Horno Gas',            5.0, 'A'),
  ('Termo Gas 200L',       6.0, 'B')
ON CONFLICT (nombre) DO NOTHING;

-- ── TÉRMICO: Materiales y Zonas ───────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS materiales_termicos (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre      VARCHAR(100)  NOT NULL,
  lambda      NUMERIC(6,4)  NOT NULL,  -- conductividad térmica W/(mK)
  mu          NUMERIC(8,1)  NOT NULL,  -- resistencia difusión vapor
  categoria   VARCHAR(30),             -- Ej: 'Aislante', 'Estructura', 'Revestimiento'
  activo      BOOLEAN       NOT NULL DEFAULT TRUE,
  CONSTRAINT uq_material_termico UNIQUE (nombre)
);

INSERT INTO materiales_termicos (nombre, lambda, mu, categoria) VALUES
  ('Hormigón Armado',          1.63,  80.0,   'Estructura'),
  ('Mortero de Cemento',       1.40,  25.0,   'Revestimiento'),
  ('Ladrillo Cerámico',        0.70,  10.0,   'Estructura'),
  ('Bloque Hormigón',          0.99,  10.0,   'Estructura'),
  ('EPS (Poliestireno exp.)',   0.04,  60.0,   'Aislante'),
  ('XPS (Poliestireno ext.)',   0.03, 150.0,   'Aislante'),
  ('Lana de Vidrio',           0.04,   1.0,   'Aislante'),
  ('Lana de Roca',             0.04,   1.0,   'Aislante'),
  ('Poliuretano (PUR)',        0.025,  60.0,   'Aislante'),
  ('Volcanita / Yeso',         0.24,   8.0,   'Revestimiento'),
  ('OSB / Madera Tablero',     0.13, 200.0,   'Estructura'),
  ('Madera Pino Radiata',      0.12,  50.0,   'Estructura'),
  ('Estuco Exterior',          1.00,  25.0,   'Revestimiento'),
  ('Cámara de Aire 20mm',      0.18,   1.0,   'Especial'),
  ('Pizarreño Fibrocemento',   0.35,  30.0,   'Cubierta'),
  ('Barrera de Vapor PE',      0.50, 50000.0, 'Especial')
ON CONFLICT (nombre) DO NOTHING;

CREATE TABLE IF NOT EXISTS zonas_termicas_comunas (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  comuna          VARCHAR(100)  NOT NULL,
  region          VARCHAR(100),
  zona_oguc       SMALLINT      NOT NULL CHECK (zona_oguc BETWEEN 1 AND 7),
  zona_pda        CHAR(1)       CHECK (zona_pda IN ('A','B','C','D','E','F','G','H','I')),
  temp_ext_diseno SMALLINT,     -- °C para condensación
  CONSTRAINT uq_zona_comuna UNIQUE (comuna)
);

INSERT INTO zonas_termicas_comunas (comuna, region, zona_oguc, zona_pda, temp_ext_diseno) VALUES
  ('Arica',         'Arica y Parinacota', 1, 'A', 12),
  ('Iquique',       'Tarapacá',           1, 'A', 12),
  ('Antofagasta',   'Antofagasta',        1, 'A', 12),
  ('La Serena',     'Coquimbo',           2, 'C',  6),
  ('Copiapó',       'Atacama',            2, 'B',  6),
  ('Calama',        'Antofagasta',        2, 'B',  6),
  ('Valparaíso',    'Valparaíso',         3, 'D',  4),
  ('Santiago',      'Metropolitana',      3, 'D',  4),
  ('Providencia',   'Metropolitana',      3, 'D',  4),
  ('Las Condes',    'Metropolitana',      3, 'D',  4),
  ('Rancagua',      'O''Higgins',         4, 'E',  1),
  ('Curicó',        'Maule',              4, 'E',  1),
  ('Talca',         'Maule',              4, 'E',  1),
  ('Concepción',    'Biobío',             5, 'F', -2),
  ('Temuco',        'Araucanía',          5, 'F', -2),
  ('Chillán',       'Ñuble',              5, 'E', -2),
  ('Valdivia',      'Los Ríos',           6, 'G', -5),
  ('Osorno',        'Los Lagos',          6, 'G', -5),
  ('Puerto Montt',  'Los Lagos',          6, 'G', -5),
  ('Coyhaique',     'Aysén',              7, 'H',-10),
  ('Punta Arenas',  'Magallanes',         7, 'I',-10)
ON CONFLICT (comuna) DO NOTHING;

-- ── RLS: Lectura pública ──────────────────────────────────────────────────────

ALTER TABLE conductores_electricos     ENABLE ROW LEVEL SECURITY;
ALTER TABLE artefactos_sanitarios      ENABLE ROW LEVEL SECURITY;
ALTER TABLE tuberias_sanitarias        ENABLE ROW LEVEL SECURITY;
ALTER TABLE tuberias_gas               ENABLE ROW LEVEL SECURITY;
ALTER TABLE artefactos_gas             ENABLE ROW LEVEL SECURITY;
ALTER TABLE materiales_termicos        ENABLE ROW LEVEL SECURITY;
ALTER TABLE zonas_termicas_comunas     ENABLE ROW LEVEL SECURITY;

-- Política de solo lectura anónima (datos de referencia normativa)
CREATE POLICY "read_public" ON conductores_electricos FOR SELECT USING (TRUE);
CREATE POLICY "read_public" ON artefactos_sanitarios  FOR SELECT USING (TRUE);
CREATE POLICY "read_public" ON tuberias_sanitarias    FOR SELECT USING (TRUE);
CREATE POLICY "read_public" ON tuberias_gas           FOR SELECT USING (TRUE);
CREATE POLICY "read_public" ON artefactos_gas         FOR SELECT USING (TRUE);
CREATE POLICY "read_public" ON materiales_termicos    FOR SELECT USING (TRUE);
CREATE POLICY "read_public" ON zonas_termicas_comunas FOR SELECT USING (TRUE);

-- ── Índices de rendimiento ────────────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_conductores_seccion  ON conductores_electricos (seccion_mm2);
CREATE INDEX IF NOT EXISTS idx_conductores_tipo     ON conductores_electricos (tipo);
CREATE INDEX IF NOT EXISTS idx_tuberias_material    ON tuberias_sanitarias (material);
CREATE INDEX IF NOT EXISTS idx_tuberias_gas_mat     ON tuberias_gas (material);
CREATE INDEX IF NOT EXISTS idx_materiales_cat       ON materiales_termicos (categoria);
CREATE INDEX IF NOT EXISTS idx_zonas_oguc           ON zonas_termicas_comunas (zona_oguc);
