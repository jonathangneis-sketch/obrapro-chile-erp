# Inventario de Módulos — Estudios MVP

Este documento contiene un desglose detallado de todos los motores de cálculo, servicios y componentes clave del sistema, incluyendo su propósito, API de integración, dependencias y estado de salud técnico.

---

## ⚙️ Motores de Ingeniería (`src/lib/engines/`)

### 1. `ElectricalEngine` (Motor Eléctrico RIC SEC)
*   **Propósito**: Evalúa la viabilidad técnica y normativa de alimentadores y circuitos de distribución eléctrica. Valida caídas de tensión y sugiere protecciones de acuerdo a las especificaciones de la SEC (Pliego N°03 y N°15).
*   **Estado**: ✅ **Operativo**
*   **API**:
    *   **Método Estático**: `audit(params: RICParameter): RICAuditResult`
    *   **Entrada (`RICParameter`)**:
        ```typescript
        interface RICParameter {
          id: string;
          name: string;
          powerWatts: number;
          lengthMeters: number;
          sectionMm2: number;
          phases: 1 | 3;
          type: 'GENERAL' | 'IRVE' | 'INDUSTRIAL' | 'EMERGENCIA';
          location: 'INTERIOR' | 'EXTERIOR' | 'BNUP';
          installationMethod: string;
        }
        ```
    *   **Salida (`RICAuditResult`)**:
        ```typescript
        interface RICAuditResult {
          isValid: boolean;
          voltageDropPercent: number;
          currentIn: number;
          suggestedBreaker: number;
          ipRating: string;
          ikRating: string;
          warnings: string[];
          normativeReference: string;
          groundingScheme: 'TN-S' | 'TT' | 'IT';
        }
        ```
*   **Dependencias**: Ninguna (Cálculos deterministas puros basados en la física).

---

### 2. `HydraulicEngine` (Motor Hidráulico RIDDA)
*   **Propósito**: Calcula consumos de agua potable mediante conversión de Unidades de Consumo Físico (U.C.F.) a Gastos Máximos Probables (QMP) y evalúa pérdidas de carga en tramos domiciliarios.
*   **Estado**: ✅ **Operativo**
*   **API**:
    *   **Método Estático**: `audit(input: HydraulicInput): HydraulicResult`
    *   **Entrada (`HydraulicInput`)**:
        ```typescript
        interface HydraulicInput {
          unidadesConsumo: number;
          longitudTramo: number;
          material: 'Cobre' | 'PPR' | 'PEX' | 'PVC';
        }
        ```
    *   **Salida (`HydraulicResult`)**:
        ```typescript
        interface HydraulicResult {
          qmp: number;
          qinst: number;
          diametroSugeridoMm: number;
          perdidaCargaEstimada: number;
          isValid: boolean;
          warnings: string[];
          normativeReference: string;
        }
        ```
*   **Dependencias**: Ninguna.

---

### 3. `ThermalEngine` (Motor Térmico OGUC)
*   **Propósito**: Evalúa la transmitancia térmica total ($U$) de un elemento constructivo y verifica si cumple con las exigencias del MINVU para techumbres o muros según las zonas climáticas de la Ordenanza General de Urbanismo y Construcciones (OGUC).
*   **Estado**: ⚠️ **Advertencia menor** (Utiliza una directiva `@ts-ignore` en su interior por indexación del mapa de límites).
*   **API**:
    *   **Método Estático**: `audit(input: ThermalAuditInput): ThermalResult`
    *   **Entrada (`ThermalAuditInput`)**:
        ```typescript
        interface ThermalAuditInput {
          layers: MaterialLayer[];
          thermalZone: number;
          orientation: 'N' | 'S' | 'E' | 'O';
        }
        ```
    *   **Salida (`ThermalResult`)**:
        ```typescript
        interface ThermalResult {
          totalResistanceR: number;
          transmitanciaU: number;
          uLimit: number;
          isCompliant: boolean;
          warnings: string[];
          normativeReference: string;
        }
        ```
*   **Dependencias**: Ninguna.

---

### 4. `ProjectEngine` (Inicialización de Activos)
*   **Propósito**: Configura nuevos activos técnicos del portafolio aplicando el estándar ISO 19650 e inyectando UUIDs únicos deterministas de auditoría.
*   **Estado**: ✅ **Operativo** (Requiere librería `uuid` instalada).
*   **API**:
    *   **Método Estático**: `create(title: string, category: ProjectCategory, description: string): EngineeringProject`
*   **Dependencias**: `uuid` (externa).

---

## 🏛️ Servicios y Proxies (`src/lib/services/` & `src/lib/ai/`)

### 1. `PDFService` (Generador de Informes Técnicos)
*   **Propósito**: Exporta memorias técnicas oficiales y presupuestos detallados a formato PDF bajo los estándares visuales de la plataforma (colores Navy y Red institucional) e incluye marca de agua dinámica y código hash de seguridad determinista.
*   **Estado**: ✅ **Operativo**
*   **API**:
    *   `generateTechnicalMemoPDF(data: any, projectTitle: string): Promise<void>`
    *   `generateBudgetPDF(presupuesto: Presupuesto, title: string): Promise<void>`
    *   `exportToExcel(data: any[], filename: string): void`
*   **Dependencias**: `jspdf` (externo), `jspdf-autotable` (externo), `xlsx` (externo).

---

### 2. `RAGEngine` / AI Endpoints
*   **Propósito**: Realiza búsquedas vectoriales inyectando el descriptor del programa académico Inacap y los apuntes de estudio para enriquecer la respuesta académica dada por el tutor.
*   **Estado**: ✅ **Operativo** (Requiere credenciales `.env.local` configuradas).
*   **Dependencias**: Vercel AI SDK, Google Gemini.

---

## 🎨 Componentes Críticos y Editores (`src/components/`)

### 1. `APUEditor` & `AgenteAPUEditor` (Editor APU)
*   **Propósito**: Permite a los usuarios realizar e inyectar Análisis de Precios Unitarios directos a partir del catálogo MINVU 2024.
*   **Estado**: ❌ **Roto (Error de Tipos)**
*   **Detalle**: Los archivos están duplicados en `src/components/presupuesto/` y `src/components/engineering/presupuesto/`. Ambos presentan errores TS al intentar asignar propiedades `id` y `total` sobre el tipo estricto `APUItem`.

---

### 2. `CubicacionSheet` (Planilla de Cubicaciones)
*   **Propósito**: Multiplica y dimensiona tramos midiendo largos, anchos y altos para determinar cantidades globales de materiales en obra.
*   **Estado**: ❌ **Roto (Error de Tipos)**
*   **Detalle**: Duplicado en ambas carpetas del presupuesto. Presenta incompatibilidades de tipo TypeScript por campos `id` y `descripcion` no especificados en `CubicacionItem`.

---

### 3. `CuadroCargasSEC` (Visor SEC)
*   **Propósito**: Muestra la planilla de cargas y simula la telemetría del alimentador.
*   **Estado**:
    *   `src/components/electricidad/CuadroCargasSEC.tsx`: ❌ **Roto (Inactivo/Obsoleto)**
    *   `src/components/engineering/electrico/CuadroCargasSEC.tsx`: ✅ **Operativo**
*   **Detalle**: El componente alojado en la carpeta `electricidad/` está desactualizado e importa métodos del motor de cálculo que ya no están expuestos. El archivo de la carpeta `engineering/electrico/` es el de producción y funciona correctamente.
