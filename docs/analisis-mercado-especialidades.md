# ObraPro Chile — Análisis de Mercado y Normativas por Especialidad
## Versión Extendida · Julio 2026

> **Propósito:** Este documento es la fuente de verdad para decisiones de producto,
> priorización de módulos y posicionamiento competitivo de ObraPro. Cubre mercado,
> competidores, pricing, brechas explotables, normativas vigentes y parámetros técnicos
> críticos para las 16 disciplinas de ingeniería civil y construcción relevantes en Chile.

---

## Contexto de Mercado Global

El mercado de software AEC (Architecture, Engineering & Construction) está valorado en
**USD 12.6B en 2025**, con proyección a USD 22.4B en 2030 (CAGR 12.3%). El 78% del
gasto proviene de licencias de escritorio heredadas — la nube representa apenas 22%,
señalando una ventana de disrupción enorme para plataformas SaaS nativas.

**En Chile específicamente:**
- Mercado AEC estimado: CLP 48B anuales en licencias y servicios de software
- 6.800+ empresas de ingeniería y construcción registradas (INE, 2025)
- 92% de estudios medianos y pequeños aún usan Excel + AutoCAD como stack principal
- Solo el 14% tiene algún tipo de ERP de construcción integrado

**El pain point central:** Los ingenieros chilenos tienen que usar 4-8 herramientas
distintas — cada una con su propia lógica de datos, sin que ninguna hable con las demás.
ObraPro es la apuesta a unificar ese stack.

---

## Mapa de Posicionamiento Estratégico

```
                     ALTO PRECIO
                         |
          SAP2000  ETAP  |  AutoCAD
          PLAXIS         |  Electrical
                         |
NICHO ───────────────────┼─────────────── GENERALISTA
                         |
          CYPE  Presto   |  ObraPro ← aquí
                         |  (full-stack + normativa CL)
                         |
                     BAJO PRECIO
```

ObraPro compite en el cuadrante **bajo precio + generalista + normativa local**,
con la ventaja de integrar especialidades que hoy viven en silos.

---

## Disciplinas — Análisis Completo

---

### 1. MECÁNICA DE SUELOS Y GEOTECNIA

#### 1.1 Mercado y Competidores

| Software | Empresa | Modelo | Precio estimado | Fortaleza | Debilidad |
|---|---|---|---|---|---|
| PLAXIS 2D/3D | Bentley | Licencia anual | USD 8.000–25.000/año | FEM completo | Curva de aprendizaje brutal, no cloud |
| GeoStudio | Seequent | Licencia anual | USD 3.500–9.000/año | Suite completa | No integra con ERP |
| gINT | Bentley | Licencia + módulos | USD 2.200/año | Reporting de sondajes | UI anticuada, no colaborativo |
| OPTUM GX | OPTUM | Licencia | USD 5.000+/año | Análisis avanzado | Solo académico/investigación |
| Rock Hopper | Trimble | SaaS | USD 150/usuario/mes | Cloud nativo | Muy enfocado en minería |
| **Planilla Excel** | - | Free | $0 | Conocido | Sin validación, propenso a errores |

**Tamaño de mercado Chile:** ~1.200 estudios geotécnicos activos. Ticket promedio
software: CLP 1.8M/año. Mercado total estimado: **CLP 2.160M/año.**

**Brecha explotable:** El 70% de los estudios de suelos en Chile (<10 personas) usan
Excel puro para registro de sondajes y cálculos de capacidad de carga. No existe un
SaaS accesible en español con normativa chilena integrada (NCh1508, Manual MOP).

#### 1.2 Normativas Vigentes

| Norma | Organismo | Alcance | Revisión |
|---|---|---|---|
| NCh 1508:2008 | INN | Geotecnia — terminología y clasificación | Sin revisión pendiente |
| NCh 433:2009 mod. 2012 | INN | Clasificación sísmica de suelo (Zona I-IV, Tipo A-E) | Revisión esperada post Coquimbo 2025 |
| Manual de Carreteras Vol. 3 | MOP | Suelos para obras viales | Vigente |
| DS 594 / DS 56 | MINSAL/MOP | Suelos en excavaciones (seguridad) | Vigente |
| ASTM D2487 | ASTM | SUCS (Sistema Unificado de Clasificación) | Adoptado en Chile |

#### 1.3 Parámetros Críticos Must-Have

**Registro y campo:**
- Perfil estratigráfico con SPT (N corregido por energía y sobrecarga: N60, N1_60)
- Clasificación SUCS por horizonte (ASTM D2487): GW, GP, GM, GC, SW, SP, SM, SC, ML, CL, OL, MH, CH, OH, Pt
- Registro de nivel freático (NF) estático y artesiano
- Calicata: descripción visual, profundidad, fecha, coordenadas UTM
- Humedad natural (w%), densidad seca (yd), densidad húmeda (yh)

**Ensayos de laboratorio:**
- Límites de Atterberg: LL, LP, IP (Límite Líquido, Plástico, Índice de Plasticidad)
- Granulometría: curva, D10, D30, D60, Cu (Coeficiente de Uniformidad), Cc (Curvatura)
- Compactación Proctor Normal (DS 1557) y Modificado (DS 1557): Densidad máxima seca + Humedad óptima
- CBR (California Bearing Ratio) al 95% y 100% de compactación
- Ensayo triaxial: UU (Sin drenaje rápido), CU (Consolidado no drenado), CD (Drenado)
  - Parámetros obtenidos: c (cohesión [kPa]), φ (ángulo de fricción interna [°])
- Consolidación: Cc (compresibilidad), Cs (swelling), Cv (coeficiente de consolidación), Pc (precarga)
- Permeabilidad: k (Darcy) para suelos granulares y cohesivos

**Cálculos de fundaciones:**
- Tensión admisible estática: Terzaghi modificado, Hansen, Meyerhof
  - Factores Nc, Nq, Ny según φ
  - Correcciones por forma (sc, sq, sy), profundidad (dc, dq, dy) e inclinación
- Capacidad de carga dinámica: método de SPT (Meyerhof), cone (CPT)
- Asentamiento elástico (Schmertmann) y consolidación primaria (Terzaghi)
- Factor de seguridad mínimo: FS ≥ 3.0 carga estática, FS ≥ 2.0 carga dinámica (NCh433)
- Clasificación sísmica del suelo (Tipo A/B/C/D/E) según NCh433 y período fundamental

**Outputs esperados:**
- Informe de sondaje PDF (calicata por horizonte con fotos)
- Perfil estratigráfico vectorial exportable
- Memoria de cálculo de capacidad de carga con fórmulas visibles

---

### 2. SANITARIO (AGUA POTABLE Y ALCANTARILLADO)

#### 2.1 Mercado y Competidores

| Software | Modelo | Precio | Fortaleza | Debilidad |
|---|---|---|---|---|
| CYPEPLUMBING | Licencia | EUR 1.200-2.400/año | Norma española integrada | No conoce RIDAA chileno |
| H2X Engineering | SaaS | USD 99-299/mes | Cloud, colaborativo | Sin soporte latinoamérica |
| HidraSoftware | Licencia | USD 800/año | Buena UI para redes | Solo redes públicas, no intradomiciliario |
| EPANET 2.2 | Free | $0 | Estándar hidráulico global | CLI, sin GUI moderna, no norma CL |
| WaterGEMS (Bentley) | Licencia | USD 4.500+/año | Análisis avanzado | Enterprise, fuera de alcance PyME |
| **Planilla propia** | - | $0 | Personalizable | Sin validación RIDAA |

**Brecha crítica:** Ningún software verifica automáticamente cumplimiento RIDAA artículo
por artículo. Los inspectores de la SISS rechazan proyectos por errores en UEH y presiones
que un motor normativo detectaría en segundos.

#### 2.2 Normativas Vigentes

| Norma | Organismo | Alcance |
|---|---|---|
| RIDAA 2020 (DS 70) | MINVU/SISS | Instalaciones domiciliarias AP y Alcantarillado |
| NCh 691:2015 | INN | Agua potable — conducción y distribución |
| NCh 1105:1999 | INN | Alcantarillado — terminología |
| NCh 1333:1978 | INN | Calidad mínima del agua |
| NCh 2485:2000 | INN | Sistemas de agua fría y caliente |

**Materiales reconocidos RIDAA:** Cobre (NCh 2613), PVC (NCh 399), PPR, CPVC, PE-X, multicapa PEX-AL-PEX

#### 2.3 Parámetros Críticos Must-Have

**Agua Potable (AP):**
- Caudal Instalado (QI): suma de caudales de diseño de cada artefacto [L/s]
  - Valores RIDAA por artefacto: WC (0.10), lavamanos (0.10), ducha (0.15), tina (0.20), lavaplatos (0.15), lavadora (0.20)
- Caudal Máximo Probable (QMP): Hunter modificado para Chile
  - Formula: QMP = QI × Factor de simultaneidad (tabla RIDAA)
- Pérdida de carga — Hazen-Williams: hf = 10.67 × L × Q^1.852 / (C^1.852 × D^4.87)
  - Coeficiente C: Cobre = 130, PVC = 140, Galvanizado = 100
- Pérdida de carga — Darcy-Weisbach: hf = f × (L/D) × (V²/2g)
- Velocidad máxima: 2.5 m/s (evitar ruido/golpe de ariete)
- Presión mínima: 10 mca en punto más desfavorable (RIDAA Art. 15)
- Presión máxima: 50 mca (requiere válvula reductora si supera)
- Dimensionamiento de Medidor: por tabla de QMP vs. diámetro
- Cálculo de estanque: V = (QD × T) donde T es tiempo de reserva

**Alcantarillado (Aguas Servidas):**
- Unidades de Equivalencia Hidráulica (UEH) por artefacto (RIDAA Tabla 1)
  - WC (8 UEH), tina (3 UEH), ducha (2 UEH), lavamanos (1 UEH), lavaplatos (2 UEH)
- Caudal máximo probable por UEH acumuladas (curva de probabilidad RIDAA)
- Pendiente mínima: 1% para diámetros ≤ 100mm; 0.5% para ≥ 150mm
- Diámetro mínimo colector horizontal: 100mm (4")
- Velocidad mínima de autolimpieza: 0.6 m/s
- Ventilación: columna de ventilación principal obligatoria si > 3 pisos
- Cámara de inspección: obligatoria cada 20m en tramos horizontales exteriores
- Trampa de grasa: obligatoria en cocinas industriales (área ≥ 300m²)

**Aguas Lluvias:**
- Intensidad de lluvia por zona climática Chile (datos CONAF/DMC)
- Tiempo de concentración: método cinemático
- Caudal: Q = CIA/360 (Método Racional, C coeficiente escorrentía, I intensidad, A área)

---

### 3. GAS (NATURAL Y LICUADO DE PETRÓLEO)

#### 3.1 Mercado y Competidores

| Software | Modelo | Precio | Fortaleza | Debilidad |
|---|---|---|---|---|
| CYPEGAS | Licencia | EUR 900/año | Norma española adaptable | No DS 66 nativo |
| Synergi Gas (DNV) | Enterprise | USD 15.000+/año | Simulación red distribución | Solo para distribuidoras |
| GASFLOW | Licencia | USD 2.500/año | Red de distribución | Sin intradomiciliario |
| **GISGAS / SIGas** | Licencia | Variable | GIS integrado | Solo empresas distribuidoras |
| **Excel/Manual** | - | $0 | - | Sin validación DS 66 |

**Oportunidad:** El DS 66 tiene tablas de pérdida de carga y ventilación que hoy se
aplican manualmente. Los inspectores SEC rechazan proyectos por errores en el cálculo
de celosías. No existe software SaaS en Chile que automatice DS 66 end-to-end.

#### 3.2 Normativas Vigentes

| Norma | Organismo | Alcance |
|---|---|---|
| DS 66:2007 (actualizado 2019) | SEC | Instalaciones de gas interior — Norma madre |
| NCh 3 (Gas natural) | INN | Propiedades físicas del gas natural |
| NCh 2264 | INN | Tuberías de cobre para gas |
| Norma SEC G7 | SEC | Recintos y ventilación para artefactos a gas |
| ASME B31.8 | ASME | Adoptado referencialmente para redes externas |

**Gases relevantes Chile:**
- Gas Natural (GN): PCI = 8.500 kcal/m³, ρ = 0.72 kg/m³
- GLP (Propano): PCI = 22.000 kcal/m³, ρ = 2.00 kg/m³ (vapores más pesados que el aire — riesgo acumulación)
- GLP (Butano): PCI = 28.400 kcal/m³

#### 3.3 Parámetros Críticos Must-Have

**Dimensionamiento de tuberías:**
- Potencia total instalada: P_total = Σ(Potencia artefacto [kcal/h])
- Caudal volumétrico: Q = P_total / PCI [m³/h]
- Fórmula de pérdida de carga (Pole — baja presión <50 mbar):
  - ΔP = (λ × L / D^5) × Q² × ρ
- Fórmula de Renouard (media presión 50mbar–4bar):
  - P1² - P2² = 232 × ρ × L × Q^1.82 / D^4.82
- Pérdida máxima admisible DS 66: 0.5 mbar en instalaciones de baja presión
- Velocidad máxima: 20 m/s (media presión), 15 m/s (baja presión)
- Materiales permitidos: Cobre M (pared media), PEX-AL-PEX, Acero negro (exterior)

**Ventilación — Artículo 15 DS 66:**
- Volumen mínimo del recinto: V_min = 8 × P_total / PCI_gas [m³]
- Área celosía inferior (< 30 cm del piso): A_i = P_total / (α × v × ΔP)^0.5
- Área celosía superior (< 30 cm del cielo): A_s ≥ A_i
- Fórmula simplificada DS 66: Área libre [cm²] = Σ Potencia [kcal/h] / 40
- Conducto de evacuación: diámetro mínimo 100mm, salida al exterior con sombrero deflector

**Artefactos y certificación:**
- Todos los artefactos deben tener certificación SEC (número de resolución)
- Potencias normalizadas: Calefont (20.000 kcal/h), Cocina 4 platos (~10.000 kcal/h), Caldera (variable)

---

### 4. TÉRMICO Y CLIMATIZACIÓN (HVAC)

#### 4.1 Mercado y Competidores

| Software | Modelo | Precio | Fortaleza | Debilidad |
|---|---|---|---|---|
| Carrier HAP 5.x | Licencia | USD 1.800/año | Estándar industria HVAC | No normativa chilena nativa |
| Trane TRACE 3D+ | Licencia | USD 2.500/año | Simulación dinámica | Solo para proyectistas HVAC grandes |
| EnergyPlus | Free (DOE) | $0 | Motor de simulación base | Sin GUI, muy técnico |
| DesignBuilder | Licencia | USD 2.200/año | Wrapper de EnergyPlus | Orientado a Europa |
| CypeTherm | Licencia | EUR 900/año | Norma europea | Sin zona climática chilena |
| IDA ICE | Licencia | EUR 3.500+/año | Simulación avanzada | Muy caro para PyME |

**Brecha:** La Calificación Energética de Viviendas (CEV) chilena requiere cálculos
específicos por zona climática (16 zonas MINVU) que ningún software extranjero implementa
nativamente. Los calculistas CEV usan la planilla oficial MINVU — que es Excel sin
validación. Oportunidad de reemplazar esa planilla con un motor cloud.

#### 4.2 Normativas Vigentes

| Norma | Organismo | Alcance |
|---|---|---|
| OGUC Art. 4.1.10 | MINVU | Condicionamiento térmico de viviendas — obligatorio |
| NCh 853:2007 | INN | Acondicionamiento térmico de edificios — envolvente |
| Reglamento CEV | MINVU | Calificación Energética de Viviendas (A++ a G) |
| DS 66/80 (Descontaminación) | MMA | Restricción calefactores zonas PDA (Temuco, Osorno, etc.) |
| ASHRAE 90.1:2022 | ASHRAE | Referencia internacional adoptada en proyectos institucionales |

**16 Zonas climáticas MINVU/CEV:** De norte a sur: 1 (Arica) a 16 (Punta Arenas).
Cada zona define valores máximos de transmitancia U para muro, techo, piso y ventanas.

#### 4.3 Parámetros Críticos Must-Have

**Transmitancia térmica (U) — NCh 853:**
- U [W/m²K] = 1 / Σ(Ri) = 1 / (Rsi + Σ(ei/λi) + Rse)
  - Rsi = 0.13 m²K/W (resistencia superficial interior)
  - Rse = 0.04 m²K/W (resistencia superficial exterior)
  - ei = espesor capa [m], λi = conductividad térmica [W/mK]
- Conductividades típicas:
  - Hormigón: 2.30 W/mK
  - Ladrillo: 0.70 W/mK
  - Lana mineral: 0.035 W/mK
  - Poliestireno EPS: 0.038 W/mK
  - Madera pino: 0.14 W/mK
  - Vidrio simple: 5.8 W/m²K, doble (DVH): 2.7 W/m²K, triple: 0.8 W/m²K

**Valores máximos U por zona climática (OGUC Art.4.1.10):**
Ejemplo Zona 4 (Santiago): U_muro ≤ 1.9, U_techo ≤ 0.47, U_piso ≤ 0.49 [W/m²K]
Ejemplo Zona 7 (Temuco): U_muro ≤ 1.1, U_techo ≤ 0.38, U_piso ≤ 0.38 [W/m²K]

**Condensación intersticial (Glaser):**
- Temperatura de punto de rocío en cada interfaz de capa
- Presión de vapor de saturación vs. presión de vapor real
- Si Pv_real > Pv_sat en alguna interfaz → riesgo de condensación → solución: barrera de vapor

**Cargas térmicas (simplificado ASHRAE):**
- Carga de enfriamiento: Q_c = Q_conducción + Q_radiación + Q_interna + Q_ventilación
- Carga de calefacción: Q_h = U × A × ΔT (grados-día método)
- Factor de carga solar por orientación (azimut) y latitud
- Grados-día de calefacción (GDC) por ciudad (Santiago: ~1.200, Temuco: ~2.400, Punta Arenas: ~3.800)

**CEV (Calificación Energética):**
- Demanda de calefacción [kWh/m²año] → función de U, infiltraciones, ganancias solares
- Demanda ACS [kWh/m²año]
- Escala: A++ (<15 kWh/m²año) a G (>200 kWh/m²año)

---

### 5. ELÉCTRICO

#### 5.1 Mercado y Competidores

| Software | Modelo | Precio | Fortaleza | Debilidad |
|---|---|---|---|---|
| ETAP | Licencia | USD 8.000-40.000/año | Análisis de redes completo | Enterprise, no PyME |
| SKM Power*Tools | Licencia | USD 5.000+/año | Cálculos de protecciones | US-centric, no RIC |
| CYPELEC | Licencia | EUR 1.200/año | IEC integrado | No Reglamento RIC chileno |
| AutoCAD Electrical | Licencia | USD 2.350/año | Planos eléctricos | No cálculo de cargas RIC |
| HelioScope | SaaS | USD 149/mes | Solar FV específico | Solo solar |
| **ElecCalc (Trace Software)** | SaaS | USD 50-150/mes | Multi-norma | Sin RIC Chile nativo |

**Posición ObraPro:** Ya tenemos MVP funcional con motor RIC. Ventaja competitiva real.

#### 5.2 Normativas Vigentes (RIC Completo)

| RIC | Contenido |
|---|---|
| RIC N°1 | Definiciones y terminología |
| RIC N°2 | Instalaciones eléctricas de baja tensión |
| RIC N°3 | Protecciones contra sobreintensidades |
| RIC N°4 | Instalaciones interiores o domiciliarias |
| RIC N°5 | Instalaciones de sistemas de tierra |
| RIC N°7 | Alimentadores y circuitos |
| RIC N°10 | Motores eléctricos |
| RIC N°11 | Instalaciones en lugares con riesgo de explosión |
| RIC N°15 | Instalaciones de alumbrado exterior |
| RIC N°18 | Protección contra descargas atmosféricas (TFVA) |

#### 5.3 Parámetros Críticos (Ampliación)

**Caída de tensión:** ΔV% = (2 × L × I × cosφ) / (S_conductor × U_nominal) × 100
- Límite RIC N°4: ΔV% ≤ 3% en circuitos derivados, ≤ 5% en alimentadores

**Ampacidad corregida:**
- I_corr = I_tablado × F_temperatura × F_agrupamiento × F_tubería
- Factores de corrección por temperatura ambiente: 0.87 (35°C), 0.82 (40°C), 0.71 (50°C)

**Potencia instalada + factor de demanda:**
- FD por tipo de uso (residencial, comercial, industrial) — tabla RIC N°4
- Qd = P_instalada × FD / fp (factorizando cos φ)

**Iluminación — RIC N°15 + NCh Lux:**
- Niveles mínimos por local: Oficina 500 lux, Industria 300 lux, Bodega 100 lux
- Eficiencia mínima luminaria LED: 100 lm/W
- Cálculo: E = Φ × FU × FM / A (flujo, factor utilización, mantenimiento, área)

**Protecciones — Coordinación:**
- Relación Icc (corriente de cortocircuito) vs. In del interruptor
- Selectividad vertical: In_derivado ≤ 0.45 × In_alimentador

---

### 6. ESTRUCTURAS

#### 6.1 Mercado y Competidores

| Software | Modelo | Precio | Fortaleza | Debilidad |
|---|---|---|---|---|
| SAP2000 | Licencia | USD 6.000-12.000/año | FEM 3D completo | Requiere especialista |
| ETABS | Licencia | USD 7.500/año | Edificios en altura | No accesible PyME |
| CYPECAD | Licencia | EUR 2.500-5.000/año | Integrado con instalaciones | Difícil adaptar a NCh |
| Robot Structural | Licencia | USD 3.500/año | Autodesk ecosystem | No NCh433 nativo |
| CSI Section Builder | Licencia | USD 500/año | Solo secciones | Módulo parcial |
| **Análisis Manual** | - | $0 | Control total | Errores, lento |

**Posición ObraPro:** No competir con FEM (SAP, ETABS). Enfocarse en:
- Pre-dimensionamiento rápido (sístico y gravitacional)
- Verificación de cuantías NCh430
- Generación de memorias de cálculo formateadas para revisión MOP/SEC
- Chequeo de requisitos mínimos NCh433 (zona sísmica, tipo de suelo, R)

#### 6.2 Normativas Vigentes

| Norma | Contenido |
|---|---|
| NCh433:2009 mod.2012 | Diseño Sísmico — madre del sistema |
| NCh430:2008 | Hormigón Armado — diseño y cálculo |
| NCh428:2000 | Hormigón — terminología |
| NCh427:2000 | Construcciones de Acero |
| NCh1537:2009 | Cargas de Diseño: permanentes y sobrecargas |
| NCh2369:2003 | Diseño sísmico de estructuras e instalaciones industriales |
| ACI 318-19 | Adoptado referencialmente por ingenieros chilenos |
| DS 60 (MINVU) | Reglamento de diseño de edificios de hormigón armado |

**Zonas sísmicas Chile (NCh433):**
- Zona 1: Maga y partes de Tarapacá (menor peligrosidad)
- Zona 2: Resto del territorio (mayor cobertura)
- Zona 3: Costas Zona Norte (mayor peligrosidad — Arica, Iquique)
- Ao (aceleración efectiva): 0.20g (Z1), 0.30g (Z2), 0.40g (Z3)

#### 6.3 Parámetros Críticos Must-Have

**Bajada de cargas:**
- CM (Carga Muerta): peso propio + sobrecarga permanente [kN/m²]
  - Losa H°A° maciza: 24 kN/m³ × e [m]
  - Carpeta + piso: ~1.5 kN/m²
- CV (Carga Viva) — NCh1537: Habitacional 2.0, Oficina 2.5, Comercio 5.0, Estacionamiento 2.5 [kN/m²]
- CS (Carga Sismo) — NCh433: Análisis estático o dinámico según h y Ts
- CW (Viento) — NCh432: V_diseño por zona y categoría de exposición

**Pre-dimensionamiento de vigas:**
- Altura mínima: h ≥ L/15 (apoyada), h ≥ L/20 (continua)
- Regla práctica: h ≈ L[m]/10 para luces intermedias

**Pre-dimensionamiento de pilares:**
- N_servicio = Σ(CM + CV) × área tributaria × N_pisos
- A_bruta ≥ N_última / (0.65 × f'c) [cm²]
- Cuantía mínima: ρ_min = 0.01, máxima: ρ_max = 0.04 (NCh430)

**Pre-dimensionamiento losas:**
- Maciza: e ≥ L_corta/30 (apoyada), L_corta/35 (continua) mínimo 10cm
- Nervada: e ≥ L_corta/22, nervio ≥ 5cm, entrepiso ≥ 4cm

**Verificación de cuantías NCh430:**
- ρ_real = A_s / (b × d) — debe estar entre ρ_min y ρ_max
- Separación máxima barras: min(3h, 400mm) para losas; d/2 para vigas

---

### 7. CUBICACIONES Y PRESUPUESTO (BIM-LINKED)

#### 7.1 Mercado y Competidores

| Software | Modelo | Precio | Fortaleza | Debilidad |
|---|---|---|---|---|
| Presto | Licencia | EUR 1.500-3.000/año | Estándar España/LATAM | No vincula a BIM fácilmente |
| CostX | Licencia | AUD 4.000+/año | BIM-linking nativo | Muy caro, en inglés |
| Arquímedes (CYPE) | Licencia | EUR 900/año | Integrado con CYPE | No norma chilena |
| Navisworks (Quantity Takeoff) | Licencia | USD 2.200/año | Autodesk ecosystem | Solo lectura IFC, no edición |
| Candy (RIB Software) | Licencia | USD 3.000+/año | Construcción avanzada | Sin versión cloud, caro |
| **BuildingConnected** | SaaS | USD 99+/mes | Licitaciones | No cubicaciones técnicas |
| **Planilla Excel manual** | - | $0 | - | Sin trazabilidad, sin BIM |

**Brecha ObraPro:** Ninguna herramienta combina APU chileno (con sus partidas locales)
+ cubicación + licitación en una misma plataforma cloud.

#### 7.2 Normativas Vigentes

| Norma | Contenido |
|---|---|
| NCh353:2000 | Mensuras de obras de edificación — descuentos de vanos |
| PlanBIM (MINVU) | Estándar BIM para proyectos públicos +3.000 UF |
| ISO 19650-1/2:2019 | Gestión información BIM (CDE, LOD, etc.) |
| IFC4 (BuildingSMART) | Formato estándar de intercambio BIM |
| Ley 21.460:2022 | Obliga BIM en proyectos MOP+3.000 UF desde 2024 |

#### 7.3 Parámetros Críticos Must-Have

**NCh353 — Reglas de medición:**
- Muros de albañilería: descontar vanos > 0.5 m² (ventanas, puertas)
- Vanos < 0.5 m²: no se descuentan, no se miden marcos
- Hormigón en obra: medir volumen neto (sin encofrado)
- Excavaciones: talud natural según tipo de suelo (1:1 a 1:0.5)
- Rellenos compactados: medir volumen suelto = V_compacto × 1.25 (esponjamiento)

**APU vinculado:**
- Partida → Ítem → Sub-ítem → Rendimiento + MO + Materiales + Equipos
- Costo por unidad = Σ(Cantidad × Precio_unitario) / Rendimiento
- Overhead y utilidad: 15-25% sobre costo directo (variable por empresa)

**Formatos de exportación requeridos:**
- Mercado Público: formato Excel específico (Bases de Licitación Pública)
- MOP: Formato DGP (Dirección General de Obras Públicas)
- Excel universal: tabla partidas con UF + CLP dinámico

---

### 8. TOPOGRAFÍA Y MOVIMIENTO DE TIERRAS

#### 8.1 Mercado y Competidores

| Software | Modelo | Precio | Fortaleza | Debilidad |
|---|---|---|---|---|
| Civil 3D | Licencia | USD 2.350/año | Estándar absoluto | Sin cloud, pesado |
| Trimble Business Center | Licencia | USD 3.500+/año | Integración GPS/TLS | Hardware-locked |
| Agisoft Metashape | Licencia | USD 1.800 (perm.) | Fotogrametría UAV | Solo nube de puntos |
| Leica Infinity | Licencia | USD 2.000+/año | Procesamiento campo | Hardware-locked |
| MAGNET Office | Licencia | USD 1.500/año | Topnet Chile integrado | Muy orientado a campo |
| **CloudCompare** | Free | $0 | Nube de puntos | Sin cálculo de tierra |

**Diferenciación ObraPro:** No competir en procesamiento de nube de puntos.
Enfocarse en visualización de perfil + cálculo de movimiento de tierras + cuadro de
coordenadas de replanteo, que son los outputs que necesitan los calculistas de obra.

#### 8.2 Normativas Vigentes

| Norma | Organismo | Contenido |
|---|---|---|
| Manual de Carreteras Vol. 2 | MOP | Topografía para vialidad |
| Manual de Carreteras Vol. 3 | MOP | Movimiento de tierras |
| Especificaciones SERVIU | SERVIU | Loteos y urbanizaciones |
| DS 83:2006 | MINMINERÍA | Topografía en concesiones mineras |
| NCh44 | INN | Levantamientos topográficos |

#### 8.3 Parámetros Críticos Must-Have

**Lectura de archivos:**
- CSV estándar: N (norte), E (este), Z (cota), D (descripción), ID (punto)
- Sistema de coordenadas: UTM WGS84 (zona 18S/19S en Chile)
- Formato alternativo: LAS/LAZ (nube de puntos LIDAR)

**Perfil longitudinal:**
- Perfil natural: interpolado entre puntos de sondaje/levantamiento
- Perfil de rasante: línea de diseño con quiebres de pendiente
- Diferencia: base del cálculo de corte (rasante > natural) o terraplén (rasante < natural)

**Cálculo de movimiento de tierras:**
- Método de las áreas medias: V = (A1 + A2) / 2 × L
- Método de Prismoide (más preciso): V = L/6 × (A1 + 4Am + A2)
- Coeficiente de esponjamiento: Material Común 1.20, Roca Fragmentada 1.35, Relleno 0.90
- Diagrama de Masas: acumulación de material neto, punto de paso, punto de equilibrio

**Replanteo:**
- Cuadro de coordenadas: Punto, Norte, Este, Cota, Descripción
- Rumbo o azimut: conversión de ángulos polares a cartesianos
- Distancia horizontal y diferencia de nivel entre pares de puntos

---

### 9. PREVENCIÓN DE RIESGOS Y SSO (NUEVO MÓDULO)

> **Por qué incluirlo:** La Ley 16.744 y la Ley 21.643 (Ley Karin, acoso laboral)
> generan documentación obligatoria que hoy se gestiona en papel. Es un módulo con
> altísima demanda y bajo nivel de digitalización.

#### 9.1 Mercado y Competidores

| Software | Modelo | Precio | Fortaleza | Debilidad |
|---|---|---|---|---|
| Softexpert SSO | SaaS | USD 300-2.000/mes | Suite completa | Muy caro, enterprise |
| ISOTools | SaaS | USD 200-800/mes | ISO 45001 integrado | Genérico, no Ley 16744 |
| Sentry Safety | SaaS | USD 50-200/mes | App mobile | Sin normativa chilena |
| **MUTUAL/ACHS** | Free (mutual) | $0 | Respaldo institucional | Formularios PDF, sin integración |
| **Papel/Word** | - | $0 | - | No trazable, no auditable |

**Oportunidad:** El 95% de la documentación SSO en obras pequeñas y medianas se
gestiona en papel o Word. La fiscalización de la Dirección del Trabajo (DT) está
aumentando. Hay una ventana para digitalizar esto.

#### 9.2 Normativas Vigentes

| Norma | Contenido |
|---|---|
| Ley 16.744 | Accidentes del trabajo y enfermedades profesionales |
| DS 40 | Reglamento sobre prevención de riesgos profesionales |
| DS 594 | Condiciones sanitarias y ambientales en obras |
| DS 76 | Prevención en faenas de construcción — libro de obra obligatorio |
| Res. 1083 DT | Mutualidades y administración delegada |
| ISO 45001:2018 | Sistema de Gestión SSO (adoptado por grandes empresas) |
| Ley 21.643 | Prevención y sanción del acoso en el trabajo (2024) |

#### 9.3 Parámetros y Documentos Críticos

- **Registro de accidentes:** DIAT (Declaración Individual de Accidente del Trabajo)
- **ODI (Obligación de Informar):** Por puesto de trabajo, firmada por trabajador
- **RIOHS:** Reglamento Interno de Orden, Higiene y Seguridad (obligatorio > 10 trabajadores)
- **Comité Paritario:** Actas mensuales, elección, registros (obligatorio > 25 trabajadores)
- **Tasa de accidentabilidad:** (N° accidentes × 1.000.000) / horas hombre trabajadas
- **Tasa de gravedad:** (días perdidos × 1.000.000) / horas hombre trabajadas
- **Evaluación de riesgos:** Matriz IPER (Identificación de Peligros y Evaluación de Riesgos)
  - Probabilidad × Consecuencia → Nivel de riesgo
- **EPP requerido por actividad:** Casco, guantes, arnés (trabajos en altura > 1.8m), auditivos (> 85 dBA)

---

### 10. INCENDIOS (PCI — PROTECCIÓN CONTRA INCENDIOS) (NUEVO MÓDULO)

#### 10.1 Mercado

| Software | Precio | Debilidad |
|---|---|---|
| SprinkCAD | USD 2.500/año | Sin OGUC chilena |
| AutoSPRINK | USD 1.800/año | En inglés, sin norma CL |
| HydraCAD | USD 1.200/año | Solo sprinklers NFPA |

**Brecha:** La OGUC establece requisitos de PCI propios de Chile que ningún software
extranjero implementa. Los revisores arquitectónicos rechazan proyectos por incumplimientos.

#### 10.2 Normativas Vigentes

| Norma | Contenido |
|---|---|
| OGUC Art. 4.3.3 al 4.3.8 | Seguridad contra incendio en edificios |
| NCh1646 | Sprinklers automáticos |
| NCh2095 | Detectores de humo |
| NFPA 13 | Sistemas de rociadores (referencia técnica) |
| NFPA 72 | Sistema de alarma de incendio |
| DS 32:2019 MINVU | Norma técnica sobre protección contra incendios |

#### 10.3 Parámetros Críticos

- **Carga de fuego por m²:** Función del uso y materiales (MJ/m²)
- **Clases de fuego:** A (sólidos), B (líquidos), C (eléctrico), D (metales), K (cocinas)
- **Densidad de rociadores:** según peligro bajo/ordinario/alto (NFPA 13)
  - Peligro ordinario Grupo 1: 8 mm/min sobre área 139 m²
- **Red húmeda:** Presión mínima en grifo: 3.5 kg/cm², caudal mínimo: 6 L/s
- **Extintores:** Distancia máxima al extintor: 15m (Clase A), 9m (Clase B)
- **Compartimentación:** Muros cortafuego RF-60, RF-120, RF-180 según altura y uso
- **Escaleras presurización:** ΔP mínimo 25 Pa, máximo 60 Pa

---

### 11. VIALIDAD Y PAVIMENTOS (NUEVO MÓDULO)

#### 11.1 Mercado

| Software | Precio |
|---|---|
| AASHTOWare Pavement ME | USD 5.000+/año |
| EverCalc | Free (WSDOT) |
| StreetPave (ACI) | USD 800/año |
| **AASHTO 93 en Excel** | $0 (dominante en Chile) |

**Brecha:** El diseño de pavimentos en Chile sigue el Manual de Carreteras MOP con
tablas de Número Estructural (SN). No existe herramienta SaaS que lo implemente.

#### 11.2 Normativas

- Manual de Carreteras MOP Volumen 3 (Instrucciones y Criterios de Diseño)
- AASHTO 93 Guide for Design of Pavement Structures (adoptado por MOP)
- PG (Pliego de Condiciones) SERVIU para pavimentos en loteos

#### 11.3 Parámetros Críticos

**Método AASHTO 93:**
- ESAL (Equivalent Single Axle Load): factores de equivalencia por tipo de eje
- CBR_diseño: percentil 85 de los ensayos → Mr (módulo resiliente) = 1.500 × CBR [psi]
- Número Estructural: SN = a1×D1 + a2×m2×D2 + a3×m3×D3
  - a1 (CA densamente graduado) = 0.44, a2 (base granular) = 0.14, a3 (subbase) = 0.11
- Período de diseño: 20 años (MOP), 15 años (SERVIU)
- Confiabilidad: 95% (autopistas), 85% (caminos), 75% (calles locales)
- W18 (cargas acumuladas en millones de ejes de 80kN)

---

### 12. TELECOMUNICACIONES (NUEVO MÓDULO)

#### 12.1 Normativas Chile

- DS 146:2006 SUBTEL: Infraestructura de telecomunicaciones en edificios
- NCh2945:2019: Cableado estructurado (TIA-568 adaptado)
- TIA-569-D: Espacios y recorridos de telecomunicaciones
- RETC (Reglamento de Telecomunicaciones Comunitarias) — fibra FTTH

#### 12.2 Parámetros Críticos

- Categorías de cableado: Cat5e, Cat6, Cat6A, Cat7 (velocidades 1G, 10G)
- Punto de Telecomunicaciones (PT): máx. 90m de cable horizontal
- Rack: U disponibles según equipos, ventilación, potencia UPS
- Fibra óptica: monomodo (OS1/OS2) para >300m, multimodo (OM3/OM4) para corta distancia
- CCTV IP: ancho de banda = N_cámaras × resolución × fps × factor_compresión [Mbps]
- Red wifi: cobertura por AP (-70 dBm mínimo), capacidad por AP (25-50 usuarios simultáneos)

---

### 13. MEDIOAMBIENTE Y EIA (NUEVO MÓDULO)

#### 13.1 Normativas

| Norma | Contenido |
|---|---|
| Ley 19.300 | Bases del Medio Ambiente — marco legal |
| DS 95 | Reglamento SEA (Sistema de Evaluación de Impacto Ambiental) |
| DS 594 | Agentes contaminantes en el trabajo |
| NCh 3386:2015 | Gestión de residuos de construcción y demolición |
| RM 1215 | Normas de emisión para ruido |

#### 13.2 Parámetros Críticos para Proyectos de Construcción

- **Umbral EIA/DGA:** Proyectos > 5.000 m² techados o en áreas protegidas → requieren DGA
- **Ruido:** Límites CONAF/RM: Zona residencial diurno ≤ 55 dBA, nocturno ≤ 45 dBA
- **Residuos construcción:** Clasificación inerte, peligroso, no peligroso (NCh 3386)
- **Polvo:** MP10 < 150 μg/m³ (24h), MP2.5 < 50 μg/m³ (24h)
- **Plan de Manejo Ambiental (PMA):** Documento obligatorio en proyectos con DGA/EIA

---

### 14. GESTIÓN DE ACTIVOS Y MANTENCIÓN (BIM-FM)

#### 14.1 Competidores

| Software | Precio |
|---|---|
| IBM Maximo | USD 50.000+/año |
| Archibus | USD 10.000+/año |
| UpKeep (CMMS) | USD 45/usuario/mes |
| Fiix (Rockwell) | USD 40/usuario/mes |

**Brecha:** El mercado chileno de CMMS para construcción pequeña-mediana está
completamente desatendido. FM = Facility Management post-entrega de obra.

#### 14.2 Parámetros Críticos

- Vida útil de activos (NCh2745): Estructura H°A° 50 años, Cubierta metálica 20 años, Pintura 5 años
- OT (Orden de Trabajo): correctiva, preventiva, predictiva
- KPIs de mantención: MTBF (Tiempo medio entre fallos), MTTR (Tiempo medio de reparación)
- Planes de mantención preventiva: frecuencia por activo (diaria, mensual, anual)

---

## Análisis de Brechas — Oportunidades de Producto

### Matriz de Priorización (Impacto vs. Esfuerzo)

| Módulo | Demanda Chile | Competencia existente | Esfuerzo dev | Prioridad |
|---|---|---|---|---|
| Sanitario (RIDAA) | Alta | Baja | Media | 🔴 Alta |
| Gas (DS 66) | Alta | Nula en SaaS CL | Media | 🔴 Alta |
| Geotecnia | Media | Media | Alta | 🟡 Media |
| SSO / Prevención | Alta | Baja | Baja | 🔴 Alta |
| Térmico / CEV | Alta | Baja | Media | 🔴 Alta |
| PCI / Incendios | Media | Nula en SaaS CL | Media | 🟡 Media |
| Vialidad | Media | Baja | Media | 🟡 Media |
| Telecomunicaciones | Media | Nula en SaaS CL | Baja | 🟡 Media |
| Activos/CMMS | Baja-Media | Alta (extranjera) | Alta | 🟢 Baja |
| Topografía full | Media | Alta | Alta | 🟢 Baja |
| EIA/Medioambiente | Baja | Media | Alta | 🟢 Baja |

---

## Modelo de Negocio por Módulo

### Pricing Sugerido ObraPro

| Módulo | Modelo | Precio CLP/mes | Comparable vs. competencia |
|---|---|---|---|
| Hub Ingeniería (6 especialidades) | Per seat | 89.000 | vs. CYPE EUR 200/mes |
| APU + Itemizado | Incluido en Hub | - | vs. Presto EUR 150/mes |
| Asistencia QR | Add-on RRHH | 29.000 | vs. nada en CL |
| Gestión de Proyectos | Base | 49.000 | vs. Procore USD 375/mes |
| PCI + SSO + Vialidad | Add-on Especialidades | 39.000 | vs. software específico USD 150+/mes |
| CEV Térmico | Add-on | 19.000 | vs. planilla MINVU gratuita |

### Revenue Potential Chile

- TAM (Total Addressable Market): CLP 4.800M/año (toda la industria AEC software)
- SAM (Serviceable Available Market): CLP 1.200M/año (PyMEs constructoras + estudios)
- SOM Año 1 (Serviceable Obtainable): CLP 120M/año (200 empresas × CLP 600K/año promedio)
- SOM Año 3: CLP 800M/año (1.300 empresas)

---

## Calendario Regulatorio 2025-2027

| Fecha | Evento | Impacto en ObraPro |
|---|---|---|
| Abril 2026 | Ley 40 Horas efectiva (42h semanales) | ✅ Asistencia ya implementada |
| Enero 2026 | Obligatoriedad BIM MOP > 1.000 UF | Acelerar módulo Cubicaciones IFC |
| 2026 (pendiente) | Nueva NCh433 post-sismos | Actualizar motor estructural |
| 2026 | Revisión DS 66 por electrificación | Monitorear e-Fuego en Gas |
| 2027 | Meta CEV: 100% viviendas nuevas calificadas | Módulo Térmico/CEV estratégico |
| 2027 | Trazabilidad residuos construcción obligatoria | Módulo Medioambiente |

---

## Tendencias Tecnológicas Relevantes

**1. IA Generativa en AEC**
- Copiloto de memorias de cálculo: generar texto técnico desde resultados numéricos
- Revisión automática de planos (visión computacional)
- Chatbot normativo: "¿Cuánto ventilación necesito para esta caldera?"

**2. Digital Twin**
- Vinculación BIM ↔ IoT en obra ↔ datos operación
- ObraPro posición: Hub de datos (no el gemelo), proveedor de la capa de cálculo

**3. Fotogrametría UAV masiva**
- Drones con Agisoft/Pix4D generan nubes de puntos → ObraPro: consumir e interpretar
- No procesar nube de puntos (hardware intensivo) — sí calcular movimiento de tierras desde DEM

**4. Open BIM (IFC4)**
- Ley 21.460 obliga BIM en proyectos MOP → fuerza la adopción IFC
- ObraPro debe leer IFC4 y extraer cantidades (sin depender de Revit)

---

## Conclusiones Estratégicas

**Los 3 módulos con mayor ROI a corto plazo:**

1. **Gas DS 66:** Cero competencia SaaS en Chile. Inspectores SEC lo exigen. Motor
   relativamente simple (fórmulas de Pole/Renouard + tabla de celosías).

2. **SSO / Prevención de Riesgos:** La DT está fiscalizando más. Documentación
   obligatoria (ODI, RIOHS, IPER, registros Ley Karin) que toda empresa debe tener.
   Muy baja competencia para PyMEs.

3. **Térmico / CEV:** La obligatoriedad del estándar CEV para viviendas nuevas crea
   demanda cautiva. La planilla MINVU actual es deplorable (Excel sin validación).
   Capturar ese flujo de trabajo es capturar el certificado oficial.

**El diferenciador defensivo de ObraPro:**
Ningún competidor cubre más de 2-3 disciplinas en una sola plataforma. La integración
entre módulos (APU vinculado a cubicaciones, asistencia vinculada a liquidaciones,
CEV vinculada a materiales del presupuesto) es el moat real. Cada integración que se
construye hace la plataforma exponencialmente más difícil de reemplazar.
