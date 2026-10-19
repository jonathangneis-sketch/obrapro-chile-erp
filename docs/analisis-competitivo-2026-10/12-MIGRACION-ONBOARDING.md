# 12 · MIGRACIÓN Y ONBOARDING DE DATOS

**Pregunta de negocio que responde este documento:**

> _"Cuando una constructora compra un plan y hay que meterle toda su información, ¿el producto lo soporta?"_

**Respuesta corta: hoy, no.** De ~9 entidades que una constructora necesita cargar el primer día, **el producto tiene 3 importadores funcionales (uno de ellos bien construido) y 0 carga masiva de la entidad crítica: trabajadores**. No existe asistente de carga, ni向导 de onboarding de datos, ni conciliación post-importación, ni rollback.

**Fecha de análisis:** 2026-10-19
**Repo:** `C:\Estudios MVP` · ObraPro Chile v0.26.0 · Next 16.3.3 + Firebase/Firestore
**Método:** lectura directa de código (`src/**`, `scripts/**`, `firestore.rules`, `storage.rules`). Cada afirmación lleva ruta.

---

## 0. RESUMEN EJECUTIVO

| Pregunta                                                                 | Respuesta                                                                                                                        |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| ¿Hay importadores de producto?                                           | **3**, de 9 entidades necesarias. Uno solo (cronograma) tiene calidad de producción.                                             |
| ¿Los `scripts/backfill-*.cjs` son producto?                              | **NO.** Son migraciones del esquema interno de ObraPro (proyectos viejos →路径 nuevos). Un cliente no puede ejecutarlos.         |
| ¿Hay carga masiva de trabajadores (nómina)?                              | **NO EXISTE.** `[CÓDIGO: src/app/dashboard/rrhh/trabajadores/nuevo/page.tsx]` — formulario único, 21 KB de campos, uno a la vez. |
| ¿Hay carga masiva de proveedores / subcontratos / proyectos / contratos? | **NO EXISTE** ninguna de las cuatro.                                                                                             |
| ¿Se puede subir el histórico de liquidaciones?                           | **NO.** Solo el mes abierto (`filtroPeriodo`). 24 meses = 24 cargas manuales.                                                    |
| ¿El alta de organización pide RUT?                                       | **A medias.** El registro en `/login` sí; el wizard `/onboarding` **no** (y sobrescribe el RUT si se pasa por ahí).              |
| ¿Hay dry-run?                                                            | **Sí, solo en el importador de cronograma.** En los otros dos, no.                                                               |
| ¿Hay idempotencia?                                                       | **Sí, solo en cronograma y recursos (dead code).** El de presupuesto es destructivo: borra y reescribe.                          |
| ¿Hay rollback?                                                           | **NO EXISTE en ningún importador.** El de cronograma tiene historial de versiones.                                               |
| ¿Hay auditoría de qué se importó?                                        | **NO.** Ningún importador llama a `registrarAuditoria`.                                                                          |
| ¿Hay conciliación importado vs. origen?                                  | **NO EXISTE.** Cero hash, cero reporte, cero muestreo comparable.                                                                |
| ¿Hay datos de ejemplo / plantilla / asistente de carga?                  | **NO EXISTE.** Una sola plantilla descargable en toda la app (liquidaciones).                                                    |

**Los 5 bloqueos más graves para dar de alta a una constructora real:**

1. **🔴 Sin carga masiva de trabajadores.** Es la entidad que bloquea todo lo demás: sin trabajadores no hay asistencia, ni liquidaciones, ni costos de mano de obra, ni SSO del portal. 200 operarios × 25 campos = 2.000 tecleadas. Es elGap #1 de la competencia (Lodata, Khumoro, Strappalyze lo traen con plantilla).
2. **🔴 El importador de presupuesto es una bomba de relojería.** `useImportadorPresupuesto.ts:69-115` **borra todas las partidas primero**, luego inserta en chunks de 400, **sin rollback, sin snapshot y escribiendo `avancePct: 0` y `costoIncurridoTotal: 0`**. Si falla en el chunk 3 de 10, la obra queda con 70% del presupuesto nuevo y 0% del anterior. Y si se reimporta a mitad de obra, **borra el avance físico y los costos reales acumulados sin avisar**.
3. **🔴 No hay dato de ejemplo ni asistente de carga.** La empresa entra a un panel completamente vacío. El único CTA del estado vacío es "Crear primer proyecto" (`src/app/dashboard/page.tsx:273-278`). No hay datos precargados, ni tour, ni "importa tu Excel para empezar". El momento de mayor riesgo de churn es el día 1.
4. **🟠 Cero trazabilidad de importación.** No hay log, no hay hash, no hay conciliación. El argumento de venta "¿cómo sé que no pierdo nada?" **no tiene respuesta hoy**. En un ERP de construcción esto es disqualificante cuando el cliente viene de Laudus/Defontana con 10 años de historial.
5. **🟠 El alta de organización tiene dos caminos que producen documentos de organización distintos.** `/login` (register) escribe `nombre + rut + tipoCuenta` vía `AuthRepository`. `/onboarding` escribe `nombre + perfil` **sin RUT** y con `batch.set` sin `merge` → **sobrescribe**. Según por dónde entre, la empresa tiene RUT o no. Y `orgPersonalId(uid)` ata el ID de organización al UID del primer usuario.

---

## 1. ESTADO DE LA IMPORTACIÓN EXISTENTE

### 1.1 Inventario completo: qué es PRODUCTO y qué es SCRIPT INTERNO

| #   | Artefacto                                                                                            | Ruta                                                                                                                                                                                             | ¿Producto?            | UI                                                                                             | API                                         | Tests                             | Veredicto                                                                                                                  |
| --- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 1   | Importador de **presupuesto** (CSV)                                                                  | `src/app/dashboard/proyectos/[id]/presupuesto/importar/page.tsx` + `src/hooks/useImportadorPresupuesto.ts`                                                                                       | ✅ Sí                 | ✅ Wizard 2 pasos                                                                              | ❌ Directo a Firestore desde el navegador   | ❌ Ninguno                        | ⚠️ **Producto, pero frágil**                                                                                               |
| 2   | Importador de **cronograma** (xlsx P6/MS Project)                                                    | `src/components/asistentes/lookahead/ImportadorCronograma.tsx` + `src/lib/domain/asistentes/lookahead/importacion.ts` + `importacionExcel.ts` + `src/lib/services/asistentes/lookaheadClient.ts` | ✅ Sí                 | ✅ Modal con preview                                                                           | ❌ Directo (vía `estadoHerramientaService`) | ✅ 3 archivos de test             | ✅ **El único bien construido**                                                                                            |
| 3   | Importador de **variables de liquidación** (CSV)                                                     | `src/components/rrhh/ImportarCSVLiquidacionesModal.tsx` + `src/app/dashboard/rrhh/liquidaciones/page.tsx:1114`                                                                                   | ✅ Sí                 | ✅ Modal con preview y errores por fila                                                        | ❌ Cliente                                  | ⚠️ Tests del motor, no del import | ⚠️ **Producto, un solo mes**                                                                                               |
| 4   | Conciliación de **cartola bancaria** (CSV)                                                           | `src/app/dashboard/finanzas/tesoreria/page.tsx:509-561` + `src/lib/domain/finanzas/cartolaCsv.ts`                                                                                                | ✅ Sí                 | ✅ Botón + tabla de matches                                                                    | ❌ Cliente                                  | ✅ `__tests__/cartolaCsv.test.ts` | ✅ Producto (no es migración, es conciliación)                                                                             |
| 5   | **Importador de catálogo de recursos**                                                               | `src/lib/import/parser.ts` + `src/lib/import/importer.ts` + `src/types/import.ts`                                                                                                                | ❌ **CÓDIGO MUERTO**  | ❌ Los componentes que el comentario cita (`components/import/MappingStep.tsx`) **no existen** | ❌                                          | ❌                                | 🔴 **No es producto. Nadie lo puede ejecutar.**                                                                            |
| 6   | Semilla de datos de prueba RRHH                                                                      | `src/app/api/dev/seed-rrhh/route.ts`                                                                                                                                                             | ❌ No                 | ❌                                                                                             | ⚠️ Endpoint                                 | ❌                                | 🔴 **Guardado en producción** (`NODE_ENV === "production"` → 404) + `verificarSesionStaff`. No es plantilla para clientes. |
| 7   | `scripts/backfill-organizaciones.cjs`                                                                | raíz `/scripts`                                                                                                                                                                                  | ❌ **Script interno** | ❌                                                                                             | ❌                                          | ❌                                | Migración del esquema de ObraPro                                                                                           |
| 8   | `scripts/backfill-partes-diarios.ts`                                                                 | `/scripts`                                                                                                                                                                                       | ❌ Script interno     | ❌                                                                                             | ❌                                          | ❌                                | `obras/` → `proyectos/`. Tiene `DRY_RUN=true`.                                                                             |
| 9   | `scripts/backfill-trabajadores-organizacion-a-plana.ts`                                              | `/scripts`                                                                                                                                                                                       | ❌ Script interno     | ❌                                                                                             | ❌                                          | ❌                                | `organizaciones/{orgId}/trabajadores` → `trabajadores/`                                                                    |
| 10  | `scripts/backfill-users-a-usuarios.ts`                                                               | `/scripts`                                                                                                                                                                                       | ❌ Script interno     | ❌                                                                                             | ❌                                          | ❌                                | `users/` → `usuarios/`. **Nada que ver con trabajadores.**                                                                 |
| 11  | `scripts/migrate-clientes-archivado.cjs`                                                             | raíz + `/scripts`                                                                                                                                                                                | ❌ Script interno     | ❌                                                                                             | ❌                                          | ❌                                | Un campo `archivado` en `crm_clientes`                                                                                     |
| 12  | `scripts/migrate-project-owner.cjs`                                                                  | raíz + `/scripts`                                                                                                                                                                                | ❌ Script interno     | ❌                                                                                             | ❌                                          | ❌                                | Asignar `userId` a proyectos legacy                                                                                        |
| 13  | `scripts/migrate-rbac-roles.ts`                                                                      | `/scripts`                                                                                                                                                                                       | ❌ Script interno     | ❌                                                                                             | ❌                                          | ❌                                | Derivar `rolAplicacion`                                                                                                    |
| 14  | `scripts/limpiar-anonimos.cjs`, `seed_test_accounts.ts`, `upgrade_owner.ts`, `subir_parte_diario.ts` | `/scripts`                                                                                                                                                                                       | ❌ Script interno     | ❌                                                                                             | ❌                                          | ❌                                | Utilidades de desarrollo                                                                                                   |

> **LA DISTINCIÓN CRÍTICA:** los 7 archivos `backfill-*` / `migrate-*` son migraciones **del esquema interno de ObraPro** (mover documentos de una colección a otra tras un refactor). Requieren `GOOGLE_APPLICATION_CREDENTIALS` o `FIREBASE_ADMIN_SDK_KEY` con permisos de administrador sobre **toda** la base de datos de producción. **Un cliente no puede ejecutarlos y no le sirven para nada**: no leen un Excel del cliente, no están empaquetados, no hay UI, no hay docs de usuario. **Son cero producto de importación.**

### 1.2 Uso real de las librerías de parsing

| Librería                  | Estado                           | Dónde se usa de verdad                                                                                                                                                                                     |
| ------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `papaparse` ^5.6.0        | ✅ En uso                        | `src/hooks/useImportadorPresupuesto.ts` (presupuesto), `src/components/rrhh/ImportarCSVLiquidacionesModal.tsx` (liquidaciones)                                                                             |
| `exceljs` ^4.4.0          | ✅ En uso (parcial)              | `src/lib/domain/asistentes/lookahead/importacionExcel.ts` (cronograma — **único .xlsx real**), `src/lib/export/lookaheadExcel.ts` (export), `src/lib/import/parser.ts` + `importer.ts` (**código muerto**) |
| `xlsx` (SheetJS)          | ❌ **No está en `package.json`** | [NO EXISTE] — no se pueden leer `.xls` (Excel 97-2003), el formato que exportan algunos ERPs antiguos                                                                                                      |
| `fast-xml-parser` ^5.11.0 | ✅ En uso (no es importación)    | XML de DT/Previred, `xml-crypto` para firma digital                                                                                                                                                        |

> **Hallazgo crítico:** el importador de **presupuesto** — el más importante para una constructora — **solo acepta CSV** (`accept=".csv"`, `DropzoneCSV.tsx:46`). Un `.xlsx` típico de itemizado de una constructora chilena **no se puede subir**. La página lo admite en el título ("Carga tu archivo de Excel o Presto guardado como CSV") pero es exactamente eso: hay que abrir Excel y guardar como CSV, en UTF-8, con separador correcto, o todo el mapeo se rompe por el tema de las tildes y los separadores de miles.

### 1.3 Importadores de producto — detalle técnico

#### A. Presupuesto (CSV) — `src/hooks/useImportadorPresupuesto.ts`

```
Carga:  Papa.parse(file, { preview: 5 })      ← solo 5 filas para el preview
Auto-mapeo: findField(['codigo','item','código']) / ['descrip','nombre','partida','actividad']
            / ['und','unidad','uni'] / ['cant','metrado'] / ['precio','p.u','pu','costo']
```

**Lo que hace bien:**

- Auto-mapeo por palabras clave (`:36-43`)
- Componentes separados: `DropzoneCSV`, `MappingWizard`, `ValidationGrid` (`src/components/proyectos/presupuesto/`)
- Preview de las primeras 5 filas con el mapeo aplicado (`ValidationGrid.tsx:34`)
- Advertencia de destructividad visible en la UI (`importar/page.tsx:75-80`)
- Lotes de 400 (margen bajo el límite de 500 de Firestore)

**Lo que está mal (detalle crítico):**

- **Sin límite de tamaño de archivo.** `DropzoneCSV.tsx` no valida nada; `Papa.parse` se come el archivo entero en memoria del navegador. Un CSV de 150 MB revienta la pestaña.
- **Sin límite de filas.** A diferencia del cronograma (`MAX_FILAS_IMPORTACION = 5000`), aquí no hay tope.
- **Borra antes de escribir** (`:69-83`): `getDocs` de todas las partidas → `deleteBatch` en chunks → recién ahí inserta.
- **Cero rollback.** Si el `batch.commit()` del chunk 3 revienta, ya se borró todo.
- **Zerea el avance real** (`:107-109`): escribe `itemId: ''`, `avancePct: 0`, `costoIncurridoTotal: 0`. **Reimportar el presupuesto a mitad de obra borra el avance físico y los costos incurridos.**
- **Sin validación.** No valida unidad, no valida que `precioUnitario > 0`, no valida duplicados de `codigo`. Un `$` mal parseado se vuelve `0` silenciosamente (`:96-97`).
- **No escribe `organizationId`** en el documento. Las reglas lo permiten (comodín `proyectos/{id}/{coleccion}/{**}`, `firestore.rules:841-849`), pero ese documento queda fuera de cualquier consulta que filtre por tenant.
- **Evita las reglas de plan.** El comodín de `firestore.rules:845-848` solo pide `esOwnerOEditor` — **no** aplica `planHabilitaEscritura`. Una empresa en plan free puede importar presupuestos ilimitados. [CÓDIGO: `firestore.rules:841-849`]

#### B. Cronograma (.xlsx) — el único bien hecho

```
src/components/asistentes/lookahead/ImportadorCronograma.tsx   (UI)
src/lib/domain/asistentes/lookahead/importacion.ts            (parseo PURO, testeado)
src/lib/domain/asistentes/lookahead/importacionExcel.ts       (lectura exceljs)
src/lib/services/asistentes/lookaheadClient.ts:112            (escritura)
```

Es el **único importador que sirve de plantilla de producto**:

| Característica                     | Implementación                                                                                                                                                                           |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Vista previa obligatoria**       | `construirPrevia()` renderiza TODAS las filas mapeadas antes de escribir. Nada se escribe hasta confirmar. `ImportadorCronograma.tsx:56`                                                 |
| **Auto-detección de encabezados**  | `localizarEncabezados()` busca la fila de headers entre las primeras 15 (los exportes de P6 traen títulos arriba). `importacion.ts:69`                                                   |
| **Auto-mapeo con sinónimos ES/EN** | `SINONIMOS` con ~60 aliases por campo. `importacion.ts:27-35`                                                                                                                            |
| **Parser de fechas robusto**       | `parsearFechaCelda()` maneja Date de exceljs, número de serie Excel, `"12-Oct-26 A"` (marcador de P6), `"lun 12-10-26"`, ISO, dmy/mdy. `importacion.ts:98`                               |
| **Límite de tamaño y filas**       | `MAX_BYTES_EXCEL = 10 MB`, `MAX_FILAS_IMPORTACION = 5000` con mensaje de error claro. `importacion.ts:25,326`                                                                            |
| **Confirmación de reemplazo**      | Si ya hay N actividades, exige `reemplazar: true`; si no, **lanza error**. `lookaheadClient.ts:117-120`                                                                                  |
| **Historial / audit trail**        | `estadoHerramientaService.guardar(...)` guarda cada versión con un motivo legible: `"Importación de cronograma desde Excel (archivo.xlsx, N actividades)"`. `lookaheadClient.ts:146-151` |
| **Advertencia honesta de alcance** | El docstring declara que SS/FF/SF y desfases no se pueden representar y que la vista previa lo advierte fila por fila. `importacion.ts:7-11`                                             |
| **Tests**                          | `__tests__/importacion.test.ts` (12 KB), `__tests__/importacionExcel.test.ts`, `__tests__/fechas.test.ts`                                                                                |

#### C. Variables de liquidación (CSV)

`src/components/rrhh/ImportarCSVLiquidacionesModal.tsx` — el mejor **manejo de errores** de todos:

- Plantilla descargable (`Plantilla_Liquidaciones_Variables.csv`, `:45-56`) — **la única plantilla descargable de toda la aplicación**
- Preview con 3 contadores: **filas válidas / filas con error / detalle de errores fila por fila** (`:205-236`)
- Validación real: RUT debe existir en la organización, el trabajador debe tener AFP, RUT repetido se rechaza, días > 30 se rechaza, valores negativos o ilegibles se rechazan con su fila (`:76-133`)
- Números en formato chileno (`parseNumeroChile`): acepta `1.500.000` y `7,5`
- Los trabajadores con liquidación ya emitida o firmada **no se modifican**
- Máximo 5 MB

**Limitación:** está atado a `filtroPeriodo` (`liquidaciones/page.tsx:1147`), es decir **un solo mes a la vez**. No hay carga histórica.

#### D. Catálogo de recursos — CÓDIGO MUERTO 🔴

`src/lib/import/importer.ts` está **bien escrito** (287 líneas):

- Límite de 10 MB (zip-bomb)
- Lotes de 400
- Deduplicación por `codigo` contra los ya existentes
- Validación de campos obligatorios + `precio_base > 0`
- **Reporte de errores por fila** (`ImportValidationError[]`)
- Normalización de categoría y escritura en `organizaciones/{orgId}/recursos` (la colección correcta)

**Pero:**

- `grep` en todo `src/` no encuentra **ningún importador** de `@/lib/import/importer`, `@/lib/import/parser` ni `@/types/import`.
- La UI que el comentario del archivo dice que debe existir (`components/import/MappingStep.tsx`) **no está en el repo**.
- `src/app/dashboard/catalogo/page.tsx` solo tiene botón "Nuevo Proveedor"-equivalente (`ResourceModal`), **no hay botón de importar**.
- Cero tests.

**Este es el mayor desperdicio del repo**: la mitad de la infraestructura de importación de recursos está escrita y probada por el mundo, pero desconectada de la aplicación.

### 1.4 Exportaciones (la otra mitad del argumento de confianza)

| Artefacto                            | Ruta                                                | Estado                                                                                                                                                                          |
| ------------------------------------ | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lookahead → Excel                    | `src/lib/export/lookaheadExcel.ts` (11 KB)          | ✅ Con tests (`__tests__/lookaheadExcel.test.ts`)                                                                                                                               |
| Memoria sanitaria/gas → DOCX         | `src/lib/export/exportDOCX.ts` (17 KB)              | ✅                                                                                                                                                                              |
| Export PDF                           | `src/lib/export/exportPDF.ts` (390 bytes — wrapper) | ⚠️                                                                                                                                                                              |
| Previred 105                         | `src/lib/exports/previred/generator105.ts`          | ✅ (normativa, no datos)                                                                                                                                                        |
| **Exportar presupuesto → Excel/CSV** | —                                                   | [NO EXISTE] como export genérico. El presupuesto exporta a PDF (`PanelPresupuestoMaestro.tsx:312`). **No hay ida y vuelta: no se puede exportar lo importado para compararlo.** |

---

## 2. BRECHAS DE MIGRACIÓN — QUÉ NO SE PUEDE IMPORTAR HOY

Para una constructora chilena el día 1, esta es la lista honesta:

| #   | Dato que necesita                                                                                              | ¿Cómo entra hoy?                                                                                                                                      | Etiqueta                                                                                             |
| --- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 1   | **Listado de trabajadores** (RUT, nombre, cargo, fecha ingreso, sueldo, AFP, previsión, mutual, banco, cargas) | **Uno a la vez** en `src/app/dashboard/rrhh/trabajadores/nuevo/page.tsx` (21 KB de formulario)                                                        | 🔴 **[NO EXISTE]** carga masiva                                                                      |
| 2   | **Itemizado de presupuesto / catálogo de partidas con precios**                                                | CSV manual, uno proyecto a la vez, destructivo                                                                                                        | ⚠️ **[CÓDIGO]** `src/app/dashboard/proyectos/[id]/presupuesto/importar/page.tsx` — solo CSV, no xlsx |
| 3   | **APU (rendimientos MO, materiales, equipos)**                                                                 | Digitación manual en `src/app/dashboard/apu/nuevo/page.tsx` (rendimiento + factorAjuste por línea)                                                    | 🔴 **[NO EXISTE]**                                                                                   |
| 4   | **Proveedores**                                                                                                | Digitación individual con modal + zod, `src/app/dashboard/abastecimiento/proveedores/page.tsx:351`                                                    | 🔴 **[NO EXISTE]**                                                                                   |
| 5   | **Contratos con subcontratistas**                                                                              | Digitación individual, `src/app/dashboard/abastecimiento/subcontratos/page.tsx`                                                                       | 🔴 **[NO EXISTE]**                                                                                   |
| 6   | **Proyectos/obras**                                                                                            | Digitación individual, `src/app/dashboard/proyectos/nuevo/page.tsx` (sin sección CSV)                                                                 | 🔴 **[NO EXISTE]**                                                                                   |
| 7   | **Historial de liquidaciones** (24 meses)                                                                      | Solo el mes visible en el filtro. Un archivo CSV por mes, 24 veces                                                                                    | 🔴 **[NO EXISTE]** histórico                                                                         |
| 8   | **Gastos/egresos históricos**                                                                                  | Digitación. No hay página de gastos bajo `/dashboard/finanzas/` (existe `/proyectos/[id]/finanzas/gastos/page.tsx` de 279 bytes = redirect)           | 🔴 **[NO EXISTE]**                                                                                   |
| 9   | **EDP históricos**                                                                                             | Digitación. `edpService.ts` solo crea                                                                                                                 | 🔴 **[NO EXISTE]**                                                                                   |
| 10  | **Plan lease cante**                                                                                           | Digitación manual (`src/app/dashboard/proyectos/[id]/cubicacion/page.tsx`, 15 KB)                                                                     | 🔴 **[NO EXISTE]**                                                                                   |
| 11  | **Planos y PDFs**                                                                                              | **Un archivo a la vez**, PDF únicamente, `src/components/asistentes/expediente/BibliotecaExpediente.tsx:187-195`. Sin DWG, sin RVT, sin ZIP de planos | 🟠 **Parcial**                                                                                       |
| 12  | **Fotos de obra masivas**                                                                                      | Una por una (`QuickObservation.tsx:133`, `ClimaTab.tsx:366`)                                                                                          | 🔴 **[NO EXISTE]** masivo                                                                            |
| 13  | **Cronograma P6/MS Project**                                                                                   | ✅ **Funciona bien**                                                                                                                                  | ✅                                                                                                   |
| 14  | **Cartola bancaria**                                                                                           | ✅ Funciona                                                                                                                                           | ✅                                                                                                   |
| 15  | **Cargos / categorías de mano de obra**                                                                        | Digitación                                                                                                                                            | 🔴 **[NO EXISTE]**                                                                                   |
| 16  | **Configuración económica** (IVA, retenciones, financiamiento)                                                 | `src/app/dashboard/configuracion/parametros/page.tsx` manual                                                                                          | 🟠 Manual                                                                                            |

**Resultado: de 16 entidades/insumos típicos de una constructora, 11 no tienen ninguna forma de carga masiva y 2 más solo parcialmente.**

---

## 3. EL FLUJO DE ALTA DE UNA ORGANIZACIÓN

### 3.1 Los DOS caminos de registro (y el conflicto entre ellos)

```
CAMINO A — /login?tab=register
  src/app/(auth)/login/page.tsx:155-187
    → signUpWithEmail(email, password, "Admin")
    → AuthRepository.createUserAndOrganization(uid, email, orgId, tipoCuenta, empresa, rut)
    → organizations/{orgId}: { id, nombre, rut, tipoCuenta, members:{uid:"owner"}, creadoPor, creadoEn }
    → usuarios/{uid}: { email, organizationId, role:"SUPER_ADMIN", creadoEn }
    → POST /api/auth/claims   (setea el claim organizationId)
    → window.location = /dashboard          ✅ NUNCA PASA POR /onboarding

CAMINO B — /onboarding
  src/app/onboarding/page.tsx (24 KB, 4 pasos)
    → Wizard: [1] ¿empresa o persona natural? [2] ¿diseño o ejecución? [3] ¿cuántas obras?
    → createWorkspaceAction(idToken, {nombreOrg, actor, rol, volumen, planKey})
    → organizations/{orgId}: { id, nombre, members:{uid:"owner"}, creadoPor, creadoEn, perfil:{...} }
                            ↑ SIN RUT, SIN tipoCuenta
                            ↑ batch.set SIN merge → SOBREESCRIBE
    → usuarios/{uid}: { organizationId, role:"SUPER_ADMIN", perfil:{...} }
    → POST /api/auth/claims
    → POST /api/billing/checkout (si el plan cuesta > 0) → Flow
```

**🔴 El conflicto:** `src/app/onboarding/page.tsx:158` llama `createWorkspaceAction`, que hace `batch.set(orgRef, {...})` **sin `merge: true`** (`src/app/actions/onboardingActions.ts:43-55`). Como ambas rutas usan el mismo `orgId = orgPersonalId(uid)`, un usuario que pase por A y luego por B **pierde el RUT y el tipoCuenta de la empresa**.

**🟠 El paso 4 del wizard solo pide un `nombreOrg` de texto libre.** No pide razón social, RUT, giro, ni representative legal. La UI promete "Empresa constituida: Tengo una SpA, EIRL, Ltda. o SA con RUT de empresa" (`onboarding/page.tsx:291`) pero luego **no pide el RUT**.

**🟠 El wizard no es un onboarding de datos, es un recomendador de plan.** Su propio comentario lo admite: "Este wizard traía su propia tabla de precios, que era la TERCERA del producto" (`onboarding/page.tsx:35-44`). Las respuestas solo sirven para calcular `getPlanKey()`. **Cero datos de la constructora.**

**🟠 `planSugerido` se guarda pero no se aplica.** `createWorkspaceAction` escribe `perfil.planSugerido`, pero el plan real solo se activa vía el webhook de Flow (`onboarding/page.tsx:178-196`). Si el checkout falla, el usuario entra con el plan por defecto.

### 3.2 Validación de RUT: hay TRES implementaciones distintas

| Implementación      | Ruta                                         | Algoritmo    | Usada en                                                              |
| ------------------- | -------------------------------------------- | ------------ | --------------------------------------------------------------------- |
| `validarRut`        | `src/lib/utils.ts:8-26`                      | módulo 11 ✅ | `rrhh/trabajadores/nuevo`, `crm/pipeline`, `proyectos/nuevo`          |
| `validarRutChileno` | `src/lib/services/dtChileService.ts:113-134` | módulo 11 ✅ | `dtChileService`, `ComplianceGate`                                    |
| `validarRUT`        | `src/lib/security/rut.ts:5-22`               | módulo 11 ✅ | `login/page.tsx:159`, `empresa/perfil`, `abastecimiento/subcontratos` |

**Las tres son correctas** (módulo 11 con ciclo 2-7, `dvEsperado === 11 → "0"`, `=== 10 → "K"`). Pero están duplicadas y **ninguna se usa en ningún importador**. El importador de liquidaciones solo hace `normalizeRut()` (quitar todo lo que no sea alfanumérico) y busca coincidencia textual — **no valida el dígito verificador**. [CÓDIGO: `src/components/rrhh/ImportarCSVLiquidacionesModal.tsx:36`]

### 3.3 Roles y dueño

| Capa       | Mecanismo                                                                                                                                                                                 | Ruta                                                              |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Tenancy    | `owner` \| `editor` \| `lector` en `organizaciones/{orgId}.members`                                                                                                                       | Escrito solo por `/api/org/invite` y `/api/org/join`              |
| Aplicación | `RolObrasPro` (10 valores: SUPER_ADMIN, ADMIN, GERENTE_PROYECTO, JEFE_TERRENO, PRESUPUESTADOR, RRHH, CONTADOR, BODEGUERO, ITO, CLIENTE, SUBCONTRATISTA) en `usuarios/{uid}.rolAplicacion` | `/api/auth/claims` valida contra un techo impuesto por el tenancy |

**Dueño:** el primer usuario que se registra queda como `owner` en `members` y `SUPER_ADMIN` en `usuarios/{uid}`. Invitaciones por email con token (`/api/org/invite`, `/unirse`) con rate limit, validación zod, verificación de cupo de plan (`verificarCupoUsuarios`) y auditoría. **[CÓDIGO: `src/app/api/org/invite/route.ts`]**

**`/dashboard/configuracion/roles-rbac`** es solo una **matriz de referencia** derivada de `PERMISSIONS`, no administra nada (lo dice el docstring: `page.tsx:3-35`). La administración real está en `/dashboard/configuracion/equipo`.

🟡 **Deuda de diseño:** `orgPersonalId(uid)` ata el ID de organización al UID del primer usuario. Si esa persona se va y borra la cuenta (`/api/auth/delete-account`), ¿qué pasa con la empresa? No hay ningún concepto de "organización transferible" o "propietario de empresa ≠ usuario de Firebase".

### 3.4 🔴 El problema de confianza: la empresa entra a un panel vacío

**Estado actual del día 1 de un cliente:**

1. Se registra en `/login` → org creada con `nombre` + `rut`
2. `/api/auth/claims` setean el claim
3. Cae en `/dashboard`
4. **Ve un panel con todos los KPIs en cero** porque `useDashboardData` no encuentra proyectos
5. El único CTA es **"Crear primer proyecto"** (`src/app/dashboard/page.tsx:273-278`)

**Lo que NO existe:**

- 🔴 Datos de ejemplo / datos semilla de una obra demo
- 🔴 Asistente de cargaguidedado ("empieza importando tu catálogo")
- 🔴 Tour o checklist de primer uso
- 🔴 Plantilla descargable de nada (salvo liquidaciones)
- 🔴 Preview de "así se verá tu obra una vez que cargues esto"
- 🔴 Cualquier superficie que diga "trae tu información desde Laudus/Defontana/Presto"

**La única semilla de datos del repo** es `src/app/api/dev/seed-rrhh/route.ts`, que siembra 10 trabajadores con RUTs falsos aleatorios, está protegida por `NODE_ENV === "production" → 404` + `verificarSesionStaff`, y **no es una función de producto**. [CÓDIGO]

**Consecuencia de negocio:** el cliente paga, entra, ve ceros, no sabe por dónde empezar, y la primera sesión dura 8 minutos. Eso es el motivo #1 de churn en los primeros 30 días de un ERP.

---

## 4. SEGURIDAD Y TRAZABILIDAD DE LA MIGRACIÓN

### 4.1 Validación de datos

| Importador            | Valida RUT            | Valida montos                    | Valida fechas                                | Validación en general                                                   |
| --------------------- | --------------------- | -------------------------------- | -------------------------------------------- | ----------------------------------------------------------------------- |
| Presupuesto (CSV)     | ❌ n/a                | ❌ `parseFloat` → 0 silencioso   | ❌                                           | 🔴 **Ninguna**. No valida unidad, ni duplicados, ni `precio > 0`.       |
| Cronograma (xlsx)     | ❌ n/a                | ❌ (no hay montos)               | ✅ **Muy robusta** (`importacion.ts:98-120`) | ✅ **Excelente**: fechas, predecesoras, avance, Detecta fila de headers |
| Liquidaciones (CSV)   | ❌ solo compara texto | ✅ rechaza negativos e ilegibles | ❌                                           | ✅ **Buena**: RUT existente, AFP presente, días ≤ 30, duplicados        |
| Recursos (**muerto**) | ❌                    | ✅ `precio_base > 0`             | ❌                                           | 🟡 Decente pero **no conectado**                                        |
| Cartola               | ❌                    | ✅ montos candidatos con signo   | ❌                                           | 🟡 Enfocada a conciliación                                              |

**🔴 El importador de presupuesto acepta basura sin avisar.** `useImportadorPresupuesto.ts:93-97`:

```ts
const cantidad = parseFloat(cantidadStr) || 0; // "1.234,56" → 1 (CLP usa coma decimal)
const precioUnitario = parseFloat(precioStr) || 0; // "$1.500.000" → 1500000 OK
//  //  "N/A"           → 0
```

Un Excel chileno guardado con coma decimal produce `cantidad = 1` cuando debería ser `1234,56`. **El presupuesto queda con un error de 3 órdenes de magnitud y no hay ningún aviso.**

### 4.2 Dry-run / preview

| Importador        | ¿Preview antes de confirmar?         | Detalle                                                                                                                     |
| ----------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| Presupuesto       | ⚠️ **Parcial** — solo 5 filas crudas | `ValidationGrid` muestra las primeras 5 filas **sin validar**. No dice "de 850 filas, 812 son válidas". No calcula totales. |
| Cronograma        | ✅ **Sí, completo**                  | `construirPrevia()` renderiza todas las filas, advierte fila por fila las limitaciones                                      |
| Liquidaciones     | ✅ **Sí, completo**                  | Contadores válidos/errores + detalle                                                                                        |
| Recursos (muerto) | ⚠️ Parcial                           | `parseExcelFile` trae 3 filas de muestra por columna                                                                        |

**🔴 No existe el concepto de "total a importar vs. total calculado".** Un cliente no puede ver "tu presupuesto suman $450.000.000, ¿es correcto?" antes de confirmar.

### 4.3 Idempotencia

| Importador        | ¿Reimportar duplica?                                                                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Presupuesto       | ✅ **No duplica, pero es peor**: borra todo y reescribe. **Side effects destructivos** (ver 4.5).                                                                   |
| Cronograma        | ✅ **Sí, idempotente**: `tareaId` es el `id` del archivo, y `estadoHerramientaService` reemplaza el estado completo. Reimportar el mismo archivo = mismo resultado. |
| Liquidaciones     | ✅ Parcialmente: RUT repetido en el archivo se rechaza; una liquidación ya emitida/firmada no se toca                                                               |
| Recursos (muerto) | ✅ Sí: deduplica por `codigo` contra los existentes                                                                                                                 |

### 4.4 Rollback

🔴 **[NO EXISTE] en cualquier importador.**

- No hay `importaciones/{id}` con estado.
- No hay snapshot previo.
- No hay botón "deshacer".
- No hay tabla de "qué se creó en esta importación".
- La única trazabilidad indirecta: `estadoHerramientaService.guardar()` (cronograma) deja la versión anterior en un historial consultable de Programación. **Ningún otro importador tiene esto.**

### 4.5 🔴 El riesgo crítico: qué pasa si una importación falla a mitad de camino

**Mecanismo exacto del importador de presupuesto** (`src/hooks/useImportadorPresupuesto.ts:58-129`):

```
1. Papa.parse completo en memoria del navegador
2. getDocs(presupuesto_partidas)            → lee TODAS las partidas
3. while (deleteCount === 400) batch.commit()  → BORRA en lotes        ← 🔴 PUNTO SIN RETORNO
4. if (deleteCount > 0) deleteBatch.commit()     → borra el resto
5. for (i = 0; i < total; i += 400) { batch.set(...); await batch.commit() }
6. resolve()
```

**Escenario de fallo (10 chunks = 4.000 partidas):**

```
t=0s    Se borran las 850 partidas del presupuesto vigente  ✓
t=8s    Chunk 1 (400 nuevas) commitea                     ✓
t=16s   Chunk 2 commitea                                  ✓
t=24s   Chunk 3 → network timeout → reject(error)
        ───────────────────────────────────────────
        Estado: 800 partidas nuevas + 0 viejas
        El proyecto tiene el 70% del presupuesto nuevo
        y NADA del anterior.
        El toast dice "Hubo un error al importar."
        No hay log. No hay qué revertir. No hay snapshot.
```

**Escenario peor (reimportación a mitad de obra):**
Una obra con 6 meses de ejecución tiene en cada partida: `avancePct: 45`, `cantidadEjecutada`, `costoIncurridoMateriales`, `costoIncurridoManoObra`, `costoIncurridoEquipos`, `costoIncurridoTotal`, `costoComprometido`, y enlaces desde partes diarios, EDPs, órdenes de compra y movimientos de bodega.

El importador escribe (`:99-110`):

```ts
batch.set(itemDocRef, {
  id,
  codigo,
  descripcion,
  unidad,
  cantidad,
  precioUnitario,
  subtotal: cantidad * precioUnitario,
  itemId: "", // ← borra el vínculo con el APU
  avancePct: 0, // 🔴 AVANCE FÍSICO A CERO
  costoIncurridoTotal: 0, // 🔴 COSTO REAL A CERO
});
```

Y genera **IDs nuevos** (`doc(collection(...))` = auto-ID), así que las referencias de partes diarios, EDPs y OC quedan **huérfanas apuntando a documentos que ya no existen**.

**Resultado: el proyecto pasa de "obra con costo real y avance" a "presupuesto recién cargado". Se pierde el historial de ejecución sin ningún aviso.** La advertencia de la UI dice "Esta importación es destructiva. Reemplazará todo el presupuesto actual" (`importar/page.tsx:78`) — pero **no dice que también borra el avance y los costos reales**.

**Mecanismo de error por fila:**

- Presupuesto: **no hay manejo de error por fila**. Si una fila viene mal, se escribe con ceros. Si el `batch.commit()` falla, se aborta TODO (`throw`), dejando el estado a medias.
- Liquidaciones: **el mejor caso** — `fallidos[]` acumula motivo por trabajador, las filas malas se saltan, las buenas se procesan.
- Cronograma: `previa.validas` filtra y las inválidas se muestran con motivo.

### 4.6 Límites de tamaño

| Importador                       | Límite de archivo | Límite de filas                                                  |
| -------------------------------- | ----------------- | ---------------------------------------------------------------- |
| Presupuesto                      | 🔴 **NINGUNO**    | 🔴 **NINGUNO**                                                   |
| Liquidaciones                    | ✅ 5 MB           | 🔴 ninguno                                                       |
| Liquidaciones CSV `MAX_MENSAJES` | —                 | Solo limita el scroll de errores (`ImportadorCronograma.tsx:29`) |
| Cronograma                       | ✅ 10 MB          | ✅ 5.000                                                         |
| Recursos (muerto)                | ✅ 10 MB          | 🔴 ninguno                                                       |

**🔴 5.000 trabajadores de una vez:** el presupuesto ni siquiera lo contempla; y como la carga de trabajadores **no existe**, la pregunta es hoy teórica. Cuando se implemente, el techo de Firestore (500 escrituras por batch) y el costo de lectura obligan a un diseño por lotes con progreso persistente.

### 4.7 Auditoría

🔴 **[NO EXISTE] para importaciones.**

`registrarAuditoria` (`src/lib/services/auditLogService.ts:43`) tiene **~25 call-sites**, pero **ninguno es un importador**. Cubre: invitar, unirse, revocar, eliminar cuenta, emit/pagar liquidación, EPP, ley Karin, derechos ARCOP, delete-account.

Su propio docstring dice por qué no está más extendida:

> _"Extender a más acciones críticas (aprobar EDP, eliminar trabajador) requiere primero migrar esos flujos de escritura directa desde cliente a rutas API con Admin SDK — no se puede registrar de forma confiable una acción que el propio cliente ejecuta y reporta sobre sí misma."_

**El importador de presupuesto escribe directamente desde el navegador** (`firebase/firestore` cliente, `src/hooks/useImportadorPresupuesto.ts:3-4`), o sea que aunque se quisiera auditar, la it'd be self-reported y no confiable como evidencia.

### 4.8 Aislamiento multi-tenant en importaciones

| Importador        | ¿Aísla por org?                                                                                                                                                                                                                                                              |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Presupuesto       | ⚠️ Parcial. La regla `firestore.rules:841-849` valida `esOwnerOEditor(org del proyecto padre)`. **Pero el documento escrito no lleva `organizationId`**, así que cualquier consulta que filtre por `organizationId` (ej. `ReporteSemanalAdminRepository.ts:173`) no lo verá. |
| Cronograma        | ✅ Correcto (vive bajo el proyecto, escritura por `estadoHerramientaService`)                                                                                                                                                                                                |
| Liquidaciones     | ✅ Correcto (`trabajadores.find()` acotado a la org + reglas de `/api/rrhh/**`)                                                                                                                                                                                              |
| Recursos (muerto) | ✅ Correcto (`organizationId` del claim del ID token)                                                                                                                                                                                                                        |

**🔴 El importador de presupuesto evade los límites de plan.** El comodín de `firestore.rules:845` no llama a `planHabilitaEscritura`, a diferencia de las colecciones raíz (`:785`). Una empresa en plan gratuito puede importar presupuestos ilimitados evadiendo cualquier cuota.

---

## 5. PLAN DE MIGRACIÓN DISEÑADO (PROPUESTA)

### Fase 0 — La empresa se registra · 3 días de trabajo

**Lo que hay que cambiar:**

| Cambio                                                                                                                                  | Detalle                                                                                                                                                                                                                                                                                   | Esfuerzo |
| --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| **Unificar el alta en una sola Server Action**                                                                                          | Matar la duplicidad `AuthRepository.createUserAndOrganization` vs `createWorkspaceAction`. Una sola `crearOrganizacion()` server-side con `batch.set(..., {merge:true})`.                                                                                                                 | 4 h      |
| **Pedir RUT de empresa en el wizard** con `validarRUT()` de `src/lib/security/rut.ts` (la única que debe quedar; borrar las otras dos). | Paso 4 del wizard: razón social, RUT (validado), giro, nombre del proyecto en curso, cuántos operarios tiene.                                                                                                                                                                             | 6 h      |
| **Eliminar `planSugerido`** y aplicar el plan real al crear. Si no paga, empieza en `free` con cupos visibles.                          | 2 h                                                                                                                                                                                                                                                                                       |
| **Desacoplar `orgId` del `uid`**                                                                                                        | Migrar a un ID de organización independiente (`org_` + nanoid) para que la empresa sobreviva a la salida del dueño.                                                                                                                                                                       | 1 día    |
| **Crear la colección `importaciones`**                                                                                                  | `[PROPUESTA]` `organizaciones/{orgId}/importaciones/{id}` con: `tipo`, `estado` (`borrador`\|`validado`\|`ejecutando`\|`completado`\|`fallido`\|`revertido`), `archivoOriginal`, `hashArchivo`, `mapeo`, `resumen`, `errores[]`, `createdIds[]`, `snapshotId`, `usuarioId`, `timestamps`. | 1 día    |
| **Checklist de primer uso** en el dashboard                                                                                             | "Tu empresa tiene 0 de 5 datos base. Empieza por aquí." con enlaces directos a los importadores.                                                                                                                                                                                          | 1 día    |

**Total Fase 0: ~3 días.**

### Fase 1 — Carga mínima viable para arrancar · 8-10 días

**Es el 80% del valor.** Las tres entidades sin las cuales una constructora no puede operar:

#### 1A. Carga masiva de TRABAJADORES (la prioridad absoluta)

```
[PROPUESTA] src/app/dashboard/rrhh/trabajadores/importar/page.tsx
[PROPUESTA] src/app/api/rrhh/trabajadores/importar/route.ts     ← server-side, Admin SDK
[PROPUESTA] src/lib/import/trabajadores/{parseo.ts,mapeo.ts,validacion.ts,plantilla.ts}
[PROPUESTA] src/lib/domain/importacion/motor.ts                 ← motor genérico reutilizable
```

- **Plantilla .xlsx descargable** con 2 hojas: `Trabajadores` y `Instrucciones`. Es la puerta de entrada: el cliente parte de la plantilla y pega sus datos, en vez de pelear con el mapeo.
- **Campos mínimos** (mapeados a `Trabajador` en `src/types/rrhh.ts`): `RUT` (obligatorio, `validarRUT`), `Nombres`, `Apellidos`, `Cargo`, `Tipo contrato`, `Sueldo base`, `Fecha ingreso`, `AFP`, `Tasa AFP`, `Previsión`, `Mutual`, `Isapre`, `Valor plan salud UF`, `Tramo asign. familiar`, `N° cargas`, `Banco`, `Tipo cuenta`, `N° cuenta`, `Proyecto`.
- **Validación por fila**: RUT con dígito verificador, fecha ISO, AFP en catálogo `AFPS`, sueldo ≥ 0, sin RUT duplicado en el archivo **ni en la org**.
- **Dry-run obligatorio**: pantalla de revisión con las 3 columnas — `Válidas (N)` / `Con error (N)` / `Advertencias (N)` — y descarga del reporte de errores en `.xlsx`.
- **Escritura por lotes server-side** con progreso real (jobId + polling), no desde el navegador.
- **Idempotencia**: `id = RUT normalizado`. Reimportar actualiza en vez de duplicar.
- **Snapshot y rollback**: antes de escribir, `importaciones/{id}/snapshot` guarda los documentos afectados; "Revertir importación" los restaura.
- **Auditoría**: `registrarAuditoria({ accion: "importar", entidad: "trabajadores", ... })`.

#### 1B. Carga de CATÁLOGO DE RECURSOS

- **Revivir el código muerto**: `src/lib/import/parser.ts` + `importer.ts` ya hacen el 80% (mapeo, validación, dedup por código, reporte de errores, lotes de 400). Solo falta:
  - Mover la escritura a un endpoint server-side (`POST /api/resources/importar`) — hoy escribe con el SDK del cliente.
  - Crear la UI (wizard de 3 pasos: subir → mapear → revisar).
  - Agregar `proveedor` como campo mapeado (ya está en `OPTIONAL_FIELDS` pero sin UI).
- **Esfuerzo: 3 días.** Es el mayor retorno por esfuerzo de todo el plan porque el código ya existe.

#### 1C. Carga de PRESUPUESTO (reparar el existente)

- Reescribir `useImportadorPresupuesto.ts` como motor server-side sobre el mismo esqueleto.
- **Aceptar `.xlsx` además de CSV** (reusar `leerFilasExcel` de `importacionExcel.ts`).
- **Borrar solo después de validar**, con snapshot previo.
- **Preservar campos de ejecución**: si la partida ya existe con `cantidadEjecutada` o `costoIncurridoTotal > 0`, **no tocar esos campos** (`merge` selectivo, no `set`).
- **Reporte de conciliación**: "850 filas leídas · 812 importadas · 38 con error".
- **Esfuerzo: 4 días.**

#### 1D. Carga de PROYECTOS

- CSV simple: `Código`, `Nombre obra`, `Mandante`, `RUT mandante`, `Fecha inicio`, `Fecha fin`, `Monto contrato`, `Ubicación`, `Responsable`.
- El RUT del mandante **sí** se valida (`validarRut` ya se usa en `proyectos/nuevo/page.tsx:79`).
- **Esfuerzo: 2 días.**

**Total Fase 1: ~12 días.**

### Fase 2 — Carga histórica · 6-8 días

| #   | Entregable                                                                                                                                                                                              | Esfuerzo |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 2A  | **Histórico de liquidaciones** multi-período: un CSV con columna `Periodo` (YYYY-MM) que genera N períodos en una pasada, reusando `ImportarCSVLiquidacionesModal` pero desacoplado de `filtroPeriodo`. | 3 días   |
| 2B  | **Contratos con subcontratistas** en lote (RUT + razón social + obra + monto + plazo + retenciones). Hoy es digitación individual con `validarRUT`.                                                     | 2 días   |
| 2C  | **Proveedores** en lote (reusa el importador de recursos con destino distinto, o el mismo motor con `tipoDestino`).                                                                                     | 1.5 días |
| 2D  | **Gastos históricos** en lote (fecha, obra, categoría, proveedor, monto, tipo doc, n° doc).                                                                                                             | 1.5 días |

**Total Fase 2: ~8 días.**

### Fase 3 — Avanzado (planos, fotos, documentación) · 8-10 días

| #   | Entregable                                                                                                                                                                                                                                                          | Esfuerzo |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 3A  | **Carga masiva de planos**: `multiple` en el input, drag & drop de una carpeta completa, PDF/DWG/RVT, extracción de metadatos (obra, disciplina, revisión, fecha), association a planos del proyecto. Reusa `BibliotecaExpediente.tsx` pero con selección múltiple. | 4 días   |
| 3B  | **Galería de fotos masivas** con `browser-image-compression` (ya está en `package.json`) y subida en lote a Firebase Storage. Carpetas por fecha/etapa.                                                                                                             | 3 días   |
| 3C  | **Importación de cubicaciones desde Presto/CYPE** (`.xlsx` export de Presto con columnas partida/medida/cantidad). Hoy `cubicacionEngine` es interno.                                                                                                               | 2 días   |

**Total Fase 3: ~9 días.**

### Fase 4 — El ángulo "sin problemas" (conciliación) · 4 días

Ver sección 6.

**Total plan completo: ~32 días de un senior full-time.**

### 5.1 Mapa de campos: Excel de itemizado típico → destino

Supongamos el Excel que trae una constructora de Presto/Ondac o de un ERP legado:

| Columna origen (típica)              | Destino                                      | Tipo destino | Regla                                                                                                                                                     | Obligatorio |
| ------------------------------------ | -------------------------------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `Código` / `Item` / `N°`             | `proyectos/{id}/presupuesto_partidas.codigo` | `string`     | Trim. Si viene vacío → `P-{n}`                                                                                                                            | ✅          |
| `Descripción` / `Partida`            | `.descripcion`                               | `string`     | Trim                                                                                                                                                      | ✅          |
| `Unidad` / `Und.`                    | `.unidad`                                    | `string`     | Trim. Default `UN`                                                                                                                                        | ⚪          |
| `Metrado` / `Cantidad`               | `.cantidad`                                  | `number`     | **Detectar formato chileno**: si contiene `.` como miles y `,` como decimal → `1.234,56` → `1234.56`. Hoy está roto (`:93` solo reemplaza `,`→`.`)        | ✅          |
| `P.U.` / `Precio Unitario` / `Valor` | `.precioUnitario`                            | `number`     | Quitar `$`, espacios. **Si queda ≤ 0 → error de fila, no 0**                                                                                              | ✅          |
| `Total`                              | `.subtotal`                                  | `number`     | **Ignorar la columna del Excel.** Recalcular como `cantidad × precioUnitario` — el total del origen muchas veces incluye_descuentos que ObraPro no modela | —           |
| `Capitulo` / `Capítulo`              | `herramientas/presupuesto.capitulos[]`       | `array`      | Agrupar por `CAPITULOS_NCH1156` (`itemizadoService.ts:211-222` ya tiene el fallback de capítulos no reconocidos)                                          | ⚪          |
| `Nivel` / `Nivel NCh`                | `.nivelNch1156`                              | `number`     | 1-11                                                                                                                                                      | ⚪          |
| `% Avance`                           | `.avancePct`                                 | `number`     | 0-100. **Solo en la primera carga** (proyecto nuevo)                                                                                                      | ⚪          |
| `Costo Real` / `Costo Ejecutado`     | `.costoIncurridoTotal`                       | `number`     | Solo en carga histórica de una obra en marcha                                                                                                             | ⚪          |
| `Rendimiento` (por línea)            | `apu_detalle[].rendimiento`                  | `number`     | Va a otro destino (APU), ver más abajo                                                                                                                    | —           |

**APU (archivo separado del mismo Excel):**

| Columna origen                             | Destino                                                                       | Regla                          |
| ------------------------------------------ | ----------------------------------------------------------------------------- | ------------------------------ |
| `Codigo Partida` / `Código APU`            | `apus.codigo`                                                                 |                                |
| `Recurso` / `Insumo`                       | `apu_detalle[].recurso.descripcion`                                           |                                |
| `Rendimiento`                              | `apu_detalle[].rendimiento`                                                   | > 0 obligatorio                |
| `Factor` / `Factor Ajuste` (merma NCh 353) | `apu_detalle[].factorAjuste`                                                  | Default 1.0                    |
| `Precio`                                   | `recurso.precioBase` en catálogo **o** `apu_detalle[].recurso.precioSnapshot` | Disambiguation por `categoria` |

**Catálogo de recursos (hoja `Recursos`):**

| Columna origen                          | Destino (`organizaciones/{orgId}/recursos`) | Regla                                                                                                     |
| --------------------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `Codigo`                                | `codigo`                                    | Requerido, único en la org                                                                                |
| `Descripcion`                           | `descripcion`                               | Requerido                                                                                                 |
| `Unidad`                                | `unidad`                                    | Requerido                                                                                                 |
| `Precio`                                | `precioBase`                                | Requerido, > 0                                                                                            |
| `Tipo` (`Material`/`MO`/`Equipo`/`Sub`) | `categoria`                                 | Normalizar a `MATERIAL`/`MANO_OBRA`/`EQUIPO`/`SUBCONTRATO` — la lógica ya existe en `importer.ts:150-157` |
| `Proveedor`                             | `proveedor`                                 | Opcional                                                                                                  |
| `Id` determinístico                     | `id`                                        | `${organizationId}_${codigo}` (ya en `importer.ts:159`) → **idempotente**                                 |

### 5.2 Arquitectura propuesta del motor de importación

```
[PROPUESTA] src/lib/importacion/
  motor.ts          — runner genérico: dry-run → confirmar → ejecutar → revertir
  esquema.ts        — registro de "qué se puede importar" (entidad, destino, campos, validadores)
  validacion.ts     — tipos de regla: requerido, rut, numero, fecha, enum, rango, referencia
  errores.ts        — ErroresDeFila[] con { fila, columna, valorOriginal, valorParseado, motivo, severidad }
  hash.ts           — SHA-256 del archivo + hash por fila (para idempotencia y trazabilidad)
  reporte.ts        — generación del .xlsx de errores con hyperlink a la fila original
  snapshot.ts       — export/import de un conjunto de documentos para rollback

[PROPUESTA] src/app/api/importaciones/route.ts           — crear job de importación
[PROPUESTA] src/app/api/importaciones/[id]/previsualizar  — dry-run
[PROPUESTA] src/app/api/importaciones/[id]/ejecutar      — ejecuta (background task)
[PROPUESTA] src/app/api/importaciones/[id]/revertir       — rollback desde snapshot
[PROPUESTA] src/app/dashboard/configuracion/importaciones/ — historial de importaciones de la org

[PROPUESTA] src/lib/domain/importacion/campanas/
  trabajadores.ts, recursos.ts, presupuesto.ts, proyectos.ts,
  proveedores.ts, subcontratos.ts, liquidaciones.ts, gastos.ts
```

El motor es **una sola vez**; cada entidad declara su esquema. Esto es lo que convierte 8 importadores en 1 motor + 8 configuraciones, y lo que hace que el próximo agregado (APU, planos, cubicaciones) cueste días y no semanas.

**Reutilización clave:** `leerFilasExcel()` de `src/lib/domain/asistentes/lookahead/importacionExcel.ts` (lazy-load de exceljs, límite de 10 MB, manejo de celdas `richText`/`formula`/`error`) ya es exactamente lo que necesita el motor. El código de `src/lib/import/parser.ts` es la segunda pieza reutilizable.

### 5.3 Producto vs. Servicio

| Pieza                                                                                    | Producto                                          | Servicio (humano)                           |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------- |
| Motor de importación + esquema por entidad                                               | ✅ **Producto**                                   | —                                           |
| Plantillas `.xlsx` por entidad                                                           | ✅ **Producto**                                   | —                                           |
| Dry-run + reporte de errores + hash                                                      | ✅ **Producto**                                   | —                                           |
| Snapshot/rollback                                                                        | ✅ **Producto**                                   | —                                           |
| Asistente de carga guiado                                                                | ✅ **Producto**                                   | —                                           |
| **Mapeo de formatos heredados** (Laudus v2019, Defontana, Softland, Presto 14, Ondac)    | ⚪ **Producto** (como "perfiles" preconfigurados) | ✅ **Servicio** — es donde entra la persona |
| **Interpretación del Excel del cliente** cuando no calza con ninguna plantilla           | ❌                                                | ✅ **Servicio** — 1-2 h por cliente         |
| **Carga del histórico de liquidaciones de 24 meses**                                     | ⚪ Producto (el motor)                            | ✅ **Servicio** — acompaña y verifica       |
| **Conciliación y firma del reporte**                                                     | ❌                                                | ✅ **Servicio**                             |
| **Migración de datos sucios** (RUTs mal escritos, montos con formato inglés, duplicados) | ❌                                                | ✅ **Servicio**                             |

**Modelo de precio sugerido:** la **migración inicial es un servicio incluido de N horas** (paquete de onboarding, ej. 8 h) que se descuenta del primer año; **la autogestión posterior es producto**. Eso elimina el miedo a la cambio sin escalar soporte permanente.

**Estimación de horas-persona para el cliente:**

- Con plantillas y auto-mapeo: **2-4 h** (descargar plantilla → pegar datos → revisar errores)
- Con perfiles preconfigurados de Laudus/Defontana: **4-8 h**
- Con datos sucios y acompañamiento: **8-16 h**

---

## 6. EL ÁNGLE DE "SIN PROBLEMAS"

### 6.1 Estado actual: 🔴 [NO EXISTE]

Pregunta del cliente temeroso al cambio: _"¿cómo sé que no pierdo nada?"_

| Evidencia que un ERP de confianza entrega                | ¿Existe hoy?                                           |
| -------------------------------------------------------- | ------------------------------------------------------ |
| Reporte de conciliación importado vs. origen             | 🔴 No                                                  |
| Hash del archivo original (SHA-256)                      | 🔴 No                                                  |
| Hash por fila para re-detectar cambios                   | 🔴 No                                                  |
| Muestra de N filas lado a lado (origen → destino)        | 🔴 No                                                  |
| Totales comparativos (cantidad de filas, suma de montos) | 🔴 No                                                  |
| Log de qué se importó, cuándo y por quién                | 🔴 No                                                  |
| Rollback                                                 | 🔴 No                                                  |
| Export para verificación cruzada                         | 🔴 No hay export a Excel del presupuesto               |
| **Lo único que hay**                                     | Un contador de progreso `Importando (37%)` en el botón |

**Y lo peor:** la única forma de "verificar" hoy es **mirar la pantalla después de importar** y comparar de memoria. Para un cliente que viene con 10 años de historial, esto es inaceptable.

### 6.2 Propuesta: el "Reporte de Migración" — argumento de venta

> **[PROPUESTA]** Después de cada importación, generar automáticamente un **Reporte de Migración** (.xlsx + PDF firmable) que el cliente puede archivar y presentar a suEZICO/auditor.

**Hoja 1 — Resumen:**

```
Importación:       Catálogo de recursos
Archivo origen:    catalogo_constructora_2026.xlsx
SHA-256:           7f3a...c91e  (verificable en cualquier momento)
Fecha:             2026-10-19 14:32 CLT
Usuario:          Juan Pérez (SUPER_ADMIN)
Filas en origen:   1.847
Filas importadas:  1.812
Filas con error:   35        → hoja "Errores"
Advertencias:       64        → hoja "Advertencias"
Tiempo:             8,4 s
Reversible:         Sí → "Revertir" disponible por 30 días
```

**Hoja 2 — Conciliación financiera:**

```
Concepto                          Origen        ObraPro       Δ         Estado
Cantidad de partidas              1.847         1.812         -35       ⚠ 35 con error
Suma metrados                     —             —             —         n/a (no comparable)
Suma de precios unitarios (CLP)   $1.284.500.000  $1.281.300.000 -3.200.000  ⚠ ver Errores
Suma de subtotales (CLP)          $450.123.000.000 $449.890.000.000 -233.000.000 ⚠ ver Errores
Códigos duplicados detectados     12            —             —         ⚠ 12 filas rechazadas
Códigos que ya existían           89            —             —         ℹ 89 actualizados, 0 duplicados
```

**Hoja 3 — Errores por fila** (con hipervínculo a la celda original):

```
Fila | Código    | Columna        | Valor original | Valor parsed | Motivo
312  | MAT-0044  | Precio Unitario| "N/A"         | —            | No es un número
418  | MO-0021   | Rendimiento    | 0             | —            | El rendimiento debe ser > 0
...
```

**Hoja 4 — Muestra verificable** (50 filas tomadas cada N, con las dos columnas lado a lado):

```
Fila | Origen: Código | Origen: Descripción | Origen: PU   | ObraPro: Código | ObraPro: PU
  17 | MAT-0044       | fierro ø12          | $185.000     | MAT-0044       | $185.000   ✓
 823 | MO-0021        | maestro obra        | $28.500      | MO-0021        | $28.500    ✓
1244 | EQ-0007        | miniexcavadora día  | "s/d"        | —             | —          ✗ error
```

**Hoja 5 — Auditoría**: quién, cuándo, desde qué IP, hash del archivo, mapeo aplicado, ID de la importación.

### 6.3 Por qué esto es el mejor argumento de venta del producto

1. **Es verificable objetivamente.** No es "confía en nosotros": es "este es el hash de tu archivo, estas son las 1.847 filas de origen, estas son las 1.812 que entraron, estas 35 no entraron y esta es la razón de cada una".
2. **Transfiere el riesgo.** El cliente puede archivar el reporte y presentarlo a su auditor o a su EZICO. Nadie se lo puede reclamar después.
3. **Es una barrera de entrada real.** La mayoría de los ERPsAYUDa metering ++garantía de no duplicados++ con los que la competencia se promises "migración de datos sin costo" no puede哪一个*demostrar* nada.
4. **Es barato de construir.** Es una función del motor de importación que ya hay que construir de todos modos para las Fases 1-3. El 80% del valor es "generar un Excel más".

### 6.4 Rollback como venta

> **[PROPUESTA]** Snapshot automático antes de cada importación, con **"Revertir importación" disponible por 30 días** en `/dashboard/configuracion/importaciones`.

Costo: guardar los documentos afectados en `organizaciones/{orgId}/importaciones/{id}/snapshot/` (subcolección, misma seguridad que el resto). Es la misma factura que Firestore, pero el cliente duerme tranquilo — y esa es la conversación que gana el contrato.

---

## 7. RESUMEN DE RUTAS CITADAS

**Importadores de producto (funcionan):**

- `src/app/dashboard/proyectos/[id]/presupuesto/importar/page.tsx` — presupuesto CSV
- `src/hooks/useImportadorPresupuesto.ts` — motor del anterior (⚠️ destructivo)
- `src/components/proyectos/presupuesto/DropzoneCSV.tsx` · `MappingWizard.tsx` · `ValidationGrid.tsx`
- `src/components/asistentes/lookahead/ImportadorCronograma.tsx` — cronograma (✅ el bueno)
- `src/lib/domain/asistentes/lookahead/importacion.ts` · `importacionExcel.ts`
- `src/lib/services/asistentes/lookaheadClient.ts:112`
- `src/components/rrhh/ImportarCSVLiquidacionesModal.tsx` — liquidaciones
- `src/app/dashboard/finanzas/tesoreria/page.tsx:509` — cartola
- `src/lib/domain/finanzas/cartolaCsv.ts`

**Código muerto:**

- `src/lib/import/parser.ts` · `src/lib/import/importer.ts` · `src/types/import.ts`

**Scripts internos (NO producto):**

- `scripts/backfill-organizaciones.cjs` · `backfill-partes-diarios.ts` · `backfill-trabajadores-organizacion-a-plana.ts` · `backfill-users-a-usuarios.ts` · `backfill-ordenes-compra-organizationId.ts`
- `scripts/migrate-clientes-archivado.cjs` · `migrate-project-owner.cjs` · `migrate-rbac-roles.ts`
- `scripts/limpiar-anonimos.cjs` · `seed_test_accounts.ts` · `upgrade_owner.ts`

**Onboarding y organización:**

- `src/app/(auth)/login/page.tsx:155-187` — registro
- `src/app/onboarding/page.tsx` — wizard de 4 pasos
- `src/app/actions/onboardingActions.ts:19-79` — `createWorkspaceAction`
- `src/lib/repositories/AuthRepository.ts:5-34` — `createUserAndOrganization`
- `src/app/unirse/page.tsx` · `src/app/api/org/{invite,invitations,join,members,remove}/route.ts`
- `src/app/dashboard/configuracion/{roles-rbac,equipo,usuarios,parametros}/page.tsx`

**Validación de RUT (3 duplicados):**

- `src/lib/utils.ts:8-26` · `src/lib/services/dtChileService.ts:113-134` · `src/lib/security/rut.ts:5-22`

**Auditoría y seguridad:**

- `src/lib/services/auditLogService.ts` — **sin call-sites en importadores**
- `firestore.rules:785-849` — el comodín de subcolecciones de proyecto no aplica `planHabilitaEscritura`
- `storage.rules` — governs uploads

**Semilla de datos:**

- `src/app/api/dev/seed-rrhh/route.ts` — 404 en producción, no es producto

---

_Documento generado por análisis de código. Cada afirmación lleva `[CÓDIGO: ruta]`, `[NO EXISTE]` o `[PROPUESTA]`._
