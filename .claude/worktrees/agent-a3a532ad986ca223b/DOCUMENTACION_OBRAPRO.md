# DOCUMENTACION OBRAPRO

## [TARGET_01: ÁRBOL DE DIRECTORIOS (FILE TREE)]
- **src/app/**: Contiene las rutas, páginas principales y el layout de la aplicación (Next.js App Router).
- **src/components/**: Alberga los componentes de la interfaz de usuario.
  - **engineering/**: Componentes específicos de cada especialidad (`electrico`, `sanitario`, `gas`, `habitabilidad`, `presupuesto`).
  - **ui/**: Componentes visuales genéricos y reutilizables (`EnterpriseDataGrid`, `InfoTooltip`, `Skeleton`, `ThemeToggle`, etc.).
  - **Sidebar.tsx**: Componente estructural global que permite la navegación principal.
- **src/lib/data/**: Diccionarios y bases de datos estáticas que contienen catálogos de materiales, artefactos, normativas y factores de conversión (ej. `electricData.ts`, `sanitaryData.ts`, `thermalData.ts`).
- **src/lib/engines/**: Motores de cálculo de ingeniería y auditoría normativa (ej. `electric.ts`, `hydraulic.ts`, `sewer.ts`). Procesan la lógica matemática determinista y la validación reglamentaria.
- **src/contexts/**, **src/types/**, **src/styles/**, **src/data/**: Proveedores de contexto de React, definiciones de tipos TypeScript, configuración de estilos CSS e información base adicional (como `mallaInacap.ts`).

## [TARGET_02: DICCIONARIO DE MÓDULOS (ESPECIALIDADES ACTIVAS)]
- **Sanitario**
  - **Base de datos**: `sanitaryData.ts` (Artefactos, tuberías, medidores JMAP, diámetros AP).
  - **Motor Matemático**: `hydraulic.ts` (Redes de Agua Potable, Hazen-Williams) y `sewer.ts` (Redes de Alcantarillado y Fosas Sépticas, interpolación de absorción).
  - **Normativas**: RIDDA (Anexo N°3), NCh 2485, NCh 2702.
- **Eléctrico**
  - **Base de datos**: `electricData.ts` (Conductores, canalizaciones, factores de temperatura y agrupamiento).
  - **Motor Matemático**: `electric.ts` (Caída de tensión, ampacidad corregida, ocupación de ductos, regla de oro SEC, desequilibrio de fases).
  - **Normativas**: RIC N°01 al N°19 (SEC Chile 2021).
- **Gas**
  - **Base de datos**: `gasData.ts` (Diámetros de cañerías, calidades de cobre).
  - **Motor Matemático**: `gas.ts` (Fórmula de Renouard Simplificada para Baja Presión, cálculo de caudal másico, tasa de vaporización de cilindros/tanques).
  - **Normativas**: Decreto Supremo N° 66 SEC.
- **Térmico / Habitabilidad**
  - **Base de datos**: `thermalData.ts` (Exigencias térmicas por zona, resistencias superficiales, conductividades térmicas).
  - **Motor Matemático**: `thermal.ts` (Resistencia y Transmitancia U en elementos homogéneos y heterogéneos, factor Upvm ponderado para ventanas).
  - **Normativas**: NCh 853, OGUC Art. 4.1.10, Planes de Descontaminación Atmosférica (PDA), Res. Exenta N°1636 MINVU.
- **Presupuesto / APU**
  - **Base de datos**: `apuData.ts` (Capítulos y subcapítulos estructurados).
  - **Motor Matemático**: `apuEngine.ts` (Cálculo de subtotales, cierre financiero, IVA, costo directo, gastos generales, utilidades e imprevistos).
  - **Normativas**: NCh 1156 (Estructuración de presupuestos de construcción).

## [TARGET_03: MAPA DE INTERFAZ Y COMPONENTES (UI/UX)]
- **`<Sidebar />`**: (En `src/components/Sidebar.tsx`) Componente estructural global. Vive en el layout principal y permite la navegación constante del usuario entre los distintos módulos.
- **`<EnterpriseDataGrid />`**: (En `src/components/ui/EnterpriseDataGrid.tsx`) Grilla de datos empresarial reutilizable. Se emplea en vistas de presupuestos y gestión de datos complejos para mostrar listados estructurados.
- **`<CuadroCargasSEC />`**: (En `src/components/engineering/electrico/`) Principal vista del módulo eléctrico. El usuario interactúa definiendo circuitos, potencias y longitudes, y la UI reporta el cumplimiento según normativa SEC.
- **`<CalculadoraSanitaria />`**: (En `src/components/engineering/sanitario/`) Interfaz de cálculo para ingresar artefactos, UEH y tramos, validando normativas hidráulicas e iteraciones de alcantarillado.
- **`<CalculadoraGas />`**: (En `src/components/engineering/gas/`) Panel interactivo donde se especifican potencias y tramos para dimensionar diámetros de cobre y número de recipientes.
- **`<SimuladorTermico />`**: (En `src/components/engineering/habitabilidad/`) Herramienta visual para construir la estratigrafía de muros y techumbres capa por capa, arrojando el valor U y validando en tiempo real contra los límites zonales.
- **`<APUEditor />`, `<BudgetTemplates />`, `<CubicacionSheet />`**: (En `src/components/engineering/presupuesto/`) Componentes orientados a la gestión de costos, que permiten editar precios unitarios, armar plantillas de presupuesto y planillas de cubicación.

## [TARGET_04: FLUJO DE DATOS Y ESTADO DE VINCULACIÓN]
**Ciclo de vida del dato:**
1. **Ingreso (UI):** El usuario introduce variables geométricas, operativas o potencias en los componentes visuales interactivos (ej. `<CalculadoraGas />` o `<SimuladorTermico />`).
2. **Procesamiento (Engine):** La UI ensambla el payload de entrada (ej. `GasInput`, `ThermalAuditInput`, `RICCircuit`) y lo inyecta en el método estático `.audit()` u homólogos (como `.auditCircuit`, `.auditNetwork`) del motor correspondiente ubicado en `src/lib/engines/`.
3. **Auditoría Normativa:** El motor cruza los datos con los catálogos en `src/lib/data/`, aplica modelos matemáticos deterministas (Renouard, Hazen-Williams, Regla de Oro SEC, resistividad térmica) y evalúa el cumplimiento normativo estricto.
4. **Respuesta y Alertas:** El motor devuelve un objeto de resultado que contiene booleanos (ej. `isValid`), un arreglo de advertencias (`warnings`) y métricas físicas computadas. La UI renderiza este estado de inmediato, activando un feedback visual directo mediante indicadores en Verde (cumple) o Rojo (no cumple, listando explícitamente los motivos y recomendaciones).

**Estado de vinculación actual (Especialidades vs Presupuesto):**
En el estado actual de la arquitectura, los módulos de las especialidades operan como silos funcionales autónomos. Emiten validaciones técnicas, dimensionan conductos y detectan anomalías reglamentarias, pero **NO existe** una transferencia automatizada de esos diseños validados hacia las herramientas de costeo. 
**Diagnóstico estructural:** Es un requisito crítico crear el puente de extracción de materiales (**BOM - Bill of Materials**). Este servicio deberá recuperar los resultados computados de los motores de ingeniería (ej. metros de cañería de un diámetro específico, cilindros, disyuntores sugeridos, área de aislante) e inyectarlos automáticamente en el `<CubicacionSheet />` y el motor `apuEngine.ts`, logrando finalmente unificar el diseño regulatorio con el cierre financiero del proyecto.
