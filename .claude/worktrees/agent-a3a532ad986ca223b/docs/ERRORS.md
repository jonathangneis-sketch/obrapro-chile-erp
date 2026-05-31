# Registro de Errores y Diagnóstico — Estudios MVP

Este informe contiene los resultados del análisis estático del proyecto. Los problemas se presentan en orden de severidad: **Bloqueantes de Compilación (Severidad Alta)**, **Advertencias de Desarrollo (Severidad Media)** y **Detalles Menores/Lints (Severidad Baja)**.

---

## 🚨 SEVERIDAD ALTA: Bloqueantes de Compilación (Compile Blockers)

Estos errores impiden que el comando `npm run build` finalice con éxito o que TypeScript compile correctamente el código fuente.

### 1. Error de Tipo en APUEditor y AgenteAPUEditor
*   **Archivos**:
    *   [APUEditor.tsx:L21-29](file:///c:/Users/jonat/OneDrive/Desktop/Estudios%20MVP/src/components/engineering/presupuesto/APUEditor.tsx#L21-L29)
    *   [AgenteAPUEditor.tsx:L21-29](file:///c:/Users/jonat/OneDrive/Desktop/Estudios%20MVP/src/components/presupuesto/AgenteAPUEditor.tsx#L21-L29)
*   **Descripción**: El estado `items` se declara como tipo `APUItem[]`. Sin embargo, la función `addItem()` intenta inyectar un objeto literal que contiene propiedades inexistentes en la interfaz `APUItem` (`id`, `tipo` y `total`), mientras que omite campos requeridos por la misma (`resourceId`, `rendimiento` y `perdida`). Esto provoca el error `TS2322: Type ... is not assignable to type 'APUItem'`.
*   **Propuesta de Corrección**: Modificar la definición de `APUItem` en [presupuestos.ts](file:///c:/Users/jonat/OneDrive/Desktop/Estudios%20MVP/src/types/presupuestos.ts) para incluir estos campos opcionales, o definir una interfaz de extensión UI exclusiva para el editor:
    ```typescript
    export interface APUItemUI extends APUItem {
      id?: string;
      tipo?: string;
      total?: number;
    }
    ```

### 2. Error de Tipo en CubicacionSheet (Ambas Versiones)
*   **Archivos**:
    *   [CubicacionSheet.tsx:L21-30](file:///c:/Users/jonat/OneDrive/Desktop/Estudios%20MVP/src/components/engineering/presupuesto/CubicacionSheet.tsx#L21-L30)
    *   [CubicacionSheet.tsx:L21-30](file:///c:/Users/jonat/OneDrive/Desktop/Estudios%20MVP/src/components/presupuesto/CubicacionSheet.tsx#L21-L30)
*   **Descripción**: La interfaz `CubicacionItem` en [presupuestos.ts](file:///c:/Users/jonat/OneDrive/Desktop/Estudios%20MVP/src/types/presupuestos.ts) no incluye las propiedades `id` ni `descripcion`. El componente intenta instanciar y leer estas propiedades dentro del estado tipado, levantando el error `TS2353: Object literal may only specify known properties` y `TS2339: Property 'id'/'descripcion' does not exist on type 'CubicacionItem'`.
*   **Propuesta de Corrección**: Añadir los campos a la firma de la interfaz `CubicacionItem` en `src/types/presupuestos.ts`:
    ```typescript
    export interface CubicacionItem {
      id?: string;
      descripcion?: string;
      eje?: string;
      tramo?: string;
      largo?: number;
      ancho?: number;
      alto?: number;
      cantidad: number;
      total: number;
    }
    ```

### 3. Error en Herramientas de IA y Llamadas a Motores
*   **Archivo**: [engineering.ts:L16-26](file:///c:/Users/jonat/OneDrive/Desktop/Estudios%20MVP/src/lib/ai/tools/engineering.ts#L16-L26)
*   **Descripción**: El argumento desestructurado en `execute` no tiene tipos explícitos (`watts`, `distancia`, etc.), lo que causa un error de compilación en modo estricto. Adicionalmente, el código invoca `electric.calcularCaidaTension` e intenta importar `RIC_CONSTANTS`, miembros que no existen en el módulo [electric.ts](file:///c:/Users/jonat/OneDrive/Desktop/Estudios%20MVP/src/lib/engines/electric.ts) ya que la lógica está expuesta de forma estática en la clase `ElectricalEngine`.
*   **Propuesta de Corrección**: Modificar el callback `execute` para tipar las entradas de forma explícita y realizar la llamada utilizando el método estático de la clase:
    ```typescript
    execute: async ({ watts, distancia, seccion, fases }: { watts: number, distancia: number, seccion: number, fases: "1" | "3" }) => {
      const result = ElectricalEngine.audit({ 
        id: "IA-CALC", 
        name: "Cálculo IA", 
        powerWatts: watts, 
        lengthMeters: distancia, 
        sectionMm2: seccion, 
        phases: parseInt(fases) as 1 | 3,
        type: 'GENERAL',
        location: 'INTERIOR',
        installationMethod: 'A1'
      });
      return result;
    }
    ```

### 4. Parámetros Inválidos en Zod Records
*   **Archivos**:
    *   [schemas.ts:L56](file:///c:/Users/jonat/OneDrive/Desktop/Estudios%20MVP/src/lib/shared/schemas.ts#L56)
    *   [bim.ts:L80](file:///c:/Users/jonat/OneDrive/Desktop/Estudios%20MVP/src/types/bim.ts#L80)
*   **Descripción**: Se utiliza `z.record(z.any())` pasando únicamente un esquema. En la versión actual de la dependencia Zod, la firma requiere la clave y el valor, provocando el error `Expected 2-3 arguments, but got 1`.
*   **Propuesta de Corrección**: Reemplazar por `z.record(z.string(), z.any())`.

### 5. Configuración Inválida en Next PWA
*   **Archivo**: [next.config.ts:L9](file:///c:/Users/jonat/OneDrive/Desktop/Estudios%20MVP/next.config.ts#L9)
*   **Descripción**: La propiedad `swMinify` está declarada en el objeto de configuración inicial de `@ducanh2912/next-pwa`, pero no existe en los tipos actuales de la firma `PluginOptions`.
*   **Propuesta de Corrección**: Eliminar la línea `swMinify: true` o realizar un cast a `any` si la propiedad es interpretada internamente en tiempo de ejecución.

### 6. Parámetros Inválidos en la Vista de Malla Académica (CourseTutor)
*   **Archivo**: [page.tsx:L336](file:///c:/Users/jonat/OneDrive/Desktop/Estudios%20MVP/src/app/dashboard/estudio/page.tsx#L336)
*   **Descripción**: Se renderiza el componente `<CourseTutor>` enviándole el prop `className`. Sin embargo, `CourseTutorProps` en [CourseTutor.tsx](file:///c:/Users/jonat/OneDrive/Desktop/Estudios%20MVP/src/components/kernel/CourseTutor.tsx) solo declara las firmas `courseName` y `onClose`.
*   **Propuesta de Corrección**: Añadir la propiedad opcional a la firma del componente o quitar el prop excedente del llamado.

---

## ⚠️ SEVERIDAD MEDIA: Advertencias y Archivos Duplicados

Estas anomalías no detienen la compilación, pero deterioran el rendimiento del bundle y la mantenibilidad del software.

### 1. Módulos Incompletos y Duplicidades
*   **Archivos**:
    *   [CuadroCargasSEC.tsx](file:///c:/Users/jonat/OneDrive/Desktop/Estudios%20MVP/src/components/electricidad/CuadroCargasSEC.tsx)
*   **Descripción**: Este componente contiene importaciones rotas de la biblioteca eléctrica y es un duplicado inactivo del visor unificado ubicado en `src/components/engineering/electrico/CuadroCargasSEC.tsx`.
*   **Propuesta de Corrección**: Descartar el archivo inactivo.

### 2. Copias Idénticas de Componentes en Múltiples Directorios
*   **Directorios**:
    *   `src/components/dashboard/` vs `src/components/engineering/` (AuditLogViewer, BIMViewer)
    *   `src/components/presupuesto/` vs `src/components/engineering/presupuesto/` (BudgetTemplates, CubicacionSheet)
*   **Descripción**: Consumen recursos en el mapa de ruteo y causan confusión sobre cuál componente es el de producción.
*   **Propuesta de Corrección**: Unificar las dependencias redirigiendo los imports únicamente a la rama `src/components/engineering/`.

---

## ℹ️ SEVERIDAD BAJA: Lints y Variables Sin Uso

*   **Archivo**: [page.tsx:L54](file:///c:/Users/jonat/OneDrive/Desktop/Estudios%20MVP/src/app/dashboard/estudio/%5Basignatura%5D/page.tsx#L54)
*   **Descripción**: La variable `error` está definida en un hook o catching block de Firebase, pero jamás se utiliza.
*   **Propuesta de Corrección**: Eliminar la declaración o registrarla en consola (`console.error(error)`).
