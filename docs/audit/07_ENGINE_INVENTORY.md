# 07 ENGINE INVENTORY

OBRAPro cuenta con una extensa carpeta de "Motores" (`src/lib/engines`). A diferencia de los Servicios (que leen y escriben en BD), los Engines representan lógica pura, algoritmos, y matemáticas aisladas.

## 1. Motores Core ERP
- `apuEngine.ts` / `CalculationEngine.ts`: **Propósito:** Calcula rendimientos, precios totales y cierre NCh 1156 para presupuestos de obra.
- `CostControlEngine.ts` / `ProfitabilityEngine.ts`: **Propósito:** Control de márgenes, alertas de desviación de presupuestos y proyecciones.
- `motor-gantt.ts`: **Propósito:** Cálculo de ruta crítica (CPM), holguras y programación rítmica de tareas.
- `ReconciliationEngine.ts`: **Propósito:** Posible cruce de datos financieros (facturas vs pagos).

## 2. Motores de Ingeniería (Cálculo Físico)
OBRAPro destaca por tener motores de ingeniería duros (BOM) que lo separan de un ERP genérico:
- `cubicacionEngine.ts` / `cubicacion.ts`: Motor de cubicación a partir de modelos geométricos o manuales.
- `electric.ts` / `sanitary.ts` / `gas.ts` / `hydraulic.ts`: Motores de diseño y cálculo de especialidades de construcción.
- `motor-nch433-2026.ts` / `structural.ts`: Motores de cálculo estructural y sísmico chileno.

## 3. Evaluación Arquitectónica
- **[CONFIRMADO] Aislamiento Correcto:** Estos motores NO tocan la base de datos. Reciben inputs crudos (arrays de interfaces) y devuelven outputs (objetos calculados). Esto hace que sean altamente testeables mediante Unit Tests puros.
