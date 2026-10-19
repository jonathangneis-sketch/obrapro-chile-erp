# 01 — INVENTARIO VERIFICADO DE PRODUCTO

**ObraPro Chile** · Análisis competitivo · Fecha de corte: **2026-10-18**
**Rol:** Analista de Inventario de Producto (base de hechos)
**Regla:** cada afirmación lleva etiqueta `[CÓDIGO: ruta:línea]`, `[DOC: archivo]` o `[HIPÓTESIS]`.
**Método:** lectura de código. Ninguna afirmación de documentación fue aceptada sin comprobación.

> **Advertencia sobre `docs/archivo/PLAN_COMPETITIVO_OBRAPRO.md`:**
> Este informe contiene dos correcciones materiales a ese documento. Ver §9.

---

## 1. RESUMEN EJECUTIVO

ObraPro no es una maqueta. Es un ERP de ~276.000 líneas con **3.338 tests unitarios, 100% en verde verificado en esta auditoría** (`257 passed / 3338 passed`, ejecutado en 89 s), 173 páginas y 154 endpoints API. El diseño técnico es inusualmente maduro para su tamaño.

**Los hallazgos más importantes (y las sorpresas):**

1. **DTE/SII SÍ EXISTE Y ES REAL.** El documento decía _"No hay integración DTE/SII productiva"_ y lo marcaba 🔴 bloqueante. Hoy hay 15 archivos en `src/lib/services/sii/`, XML DTE real (`dteXml.ts`, 16,6 KB), orquestador idempotente (`emisionDte.ts`, 22,9 KB), integración con proveedor certificado OpenFactura (`openfactura.ts`, 22,7 KB), credenciales cifradas por organización, **5 archivos de tests** y 5 rutas API. El simulador de pruebas **lanza excepción si se construye en producción** `[CÓDIGO: src/lib/services/sii/proveedores/simulado.ts:50-52]`. → **La afirmación del doc está VENCIDA.**

2. **LA IA NO ES HUMO — pero es otra IA.** El RAG normativo _sí_ era humo (devolvía 2 fuentes hardcodeadas y `confidence: 0.92` fija) y fue **eliminado honestamente** `[CÓDIGO: src/lib/ai/rag-engine.ts:31-61]`. Pero existe una capa de IA de obra **real y bien probada**: 5 asistentes documentales (expedientes, revisor de contratos, reuniones, lookahead, reporte semanal), 33 rutas API, cliente Gemini con salida estructurada + validación zod + un reintento + temperatura ≤ 0,2 + timeout 60 s `[CÓDIGO: src/lib/ai/asistentes/gemini.ts:1-13, 30-32]`, y **9 archivos de tests** que nunca tocan la red gracias a un cliente inyectable `[CÓDIGO: src/lib/ai/asistentes/gemini.ts:63-68]`. → **La afirmación del doc es PARCIALMENTE FALSA. La conclusión comercial ("no vender IA") sigue siendo válida porque lo que hay es asistencia documental, no auditoría normativa predictiva.**

3. **Existe un "meta-test" de higiene arquitectónica sin paralelo en productos de este tamaño.** `src/__tests__/cableado.test.ts` rompe el build si alguien reintroduce `@ts-nocheck`, si una ruta API importa el SDK cliente de Firebase, si una ruta lee `organizationId` del body en vez del token, si una función de notificación queda sin llamador, o si la facturación electrónica vuelve a simular la firma del SII. **Es el activo de ingeniería más defendible del repo.**

4. **El hueco de calidad n.º 1: 44 de 45 repositorios no tienen un solo test.** La lógica de negocio en `lib/domain` está muy probada (`domain/hr`: 33 archivos de código y 34 de test, ~1:1, forzado por un test; `domain/asistentes`: 59/35; `domain/abastecimiento`: 7/7). La capa de persistencia Firestore **no está probada**. Ese es el límite real de la cobertura.

5. **Duplicación estructural activa: dos paralelos de motores.** `lib/engines/` (legado, 39 archivos) convive con `lib/domain/` (nuevo). Sanitario, eléctrico, gas, térmico, topografía, cubicación y reglas RIC existen **por duplicado** (`lib/engines/cubicacion.ts` 842 LOC frente a `cubicacionEngine.ts` 1.111 LOC). **10 motores legados están huérfanos sin un solo importador**, y el propio código lo admite `[CÓDIGO: src/app/actions/rrhh.ts:36-39]`.

6. **Sorpresa de honestidad sin precedente:** el motor sísmico `motor-nch433-2026.ts` advierte en su cabecera que **el sufijo "2026" de su nombre NO significa que implemente NCh433:2026** (esa revisión aún no está oficializada por decreto MINVU) y que es una herramienta de prediseño, no un cálculo estructural definitivo `[CÓDIGO: src/lib/engines/motor-nch433-2026.ts:6-28]`.

**Puntuación de madurez honesta:** PRODUCCIÓN en el núcleo (RRHH, finanzas, abastecimiento, portal, asistentes, DTE); PARCIAL en ingeniería/cálculo (motores reales y probados, pero sin validación por tercero contra norma oficial); MAQUETA en Catálogo Maestro y en el módulo Academia; ROTA/DEUDA en `AcademyEngine` y en las Cloud Functions de `functions/`.

---

## 2. SUPERFICIE REAL DEL PRODUCTO

### 2.1 Volumen global `[CÓDIGO: medición sobre src/]`

| Métrica                            | Valor                                          |
| ---------------------------------- | ---------------------------------------------- |
| Archivos de código (sin tests)     | **1.354**                                      |
| LOC de código (sin tests)          | **276.301**                                    |
| Archivos de test                   | **257**                                        |
| LOC de test                        | **41.019**                                     |
| **Tests declarados (`it`/`test`)** | **3.338**                                      |
| **Tests ejecutados — VERDE**       | **3.338 / 3.338 (100 %)**                      |
| Razón LOC test / LOC src           | **0,148**                                      |
| Rutas de página (`page.tsx`)       | **173** (169 bajo `dashboard`, 15 en `portal`) |
| Endpoints API (`route.ts`)         | **154**                                        |
| Specs E2E (Playwright)             | **19**                                         |

> `[CÓDIGO: salida de `npx vitest run` ejecutado en esta auditoría → "Test Files 257 passed (257) / Tests 3338 passed (3338) / Duration 89.27s"]`

### 2.2 LOC por módulo `[CÓDIGO: src/app/dashboard/**]`

| Módulo                |    LOC | Archivos | Lectura                                         |
| --------------------- | -----: | -------: | ----------------------------------------------- |
| proyectos             | 14.544 |       67 | el más grande y el más profundo (35 sub-rutas)  |
| rrhh                  | 10.605 |       26 | el más denso en dominio legal chileno           |
| abastecimiento        |  9.883 |       14 | SCM completo (OC, bodega, guías, subcontratos)  |
| finanzas              |  5.112 |       11 | cxC, cxP, tesorería, libros, F29                |
| configuracion         |  3.119 |        8 | usuarios, RBAC, catálogos, integraciones        |
| activos               |  2.956 |        7 | inventario, maquinaria, mantenciones, traslados |
| empresa               |  2.881 |        8 | perfil, sucursales, directorio, documentos      |
| portal                |  2.775 |       16 | portal del trabajador (15 páginas)              |
| licitaciones-estudios |  1.643 |        1 | monolito de un solo archivo                     |
| crm                   |  1.599 |        8 | clientes, embudo, pipeline, propuestas          |
| billing               |    821 |        3 | Stripe + Flow                                   |
| apu                   |    693 |        3 | APU y maestro de recursos                       |
| reportes              |    397 |        3 | panel de indicadores                            |

### 2.3 LOC por capa `[CÓDIGO: src/]`

| Capa           |     LOC | Archivos | % del total |
| -------------- | ------: | -------: | ----------: |
| `lib/`         | 117.044 |      594 |        42 % |
| `components/`  |  60.554 |      276 |        22 % |
| `app/` (rutas) | ~78.000 |     ~430 |        28 % |
| `hooks/`       |   7.700 |       52 |         3 % |
| `types/`       |   4.029 |       33 |       1,5 % |

**Lectura:** la proporción `lib` 42 % / `app` 28 % es la de una aplicación con lógica de dominio real, no de un CRUD sobre Firestore `[HIPÓTESIS]`.

---

## 3. TABLA DE MADUREZ POR MÓDULO

Escala: **PRODUCCIÓN** = UI + lógica + persistencia + tests · **PARCIAL** = UI con TODO/stub/mock · **MAQUETA** = UI sin backend · **ROTA/DEUDA** = bugs o TODOs conocidos.

| #   | Módulo                                | Madurez                                             | Evidencia verificada                                                                                                                                                                                                                                                                                 | Riesgo                                                                                                                           |
| --- | ------------------------------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **RRHH / Payroll**                    | 🟢 **PRODUCCIÓN**                                   | `lib/domain/hr` con 33 archivos de código y **34 de test**; `cableado.test.ts:192-220` **obliga por test** a que cada módulo del dominio HR tenga su archivo de tests                                                                                                                                | Finiquitos Ley 21122 con 2 test files; liquidación verificada. El dominio legal HR es lo más fuerte del producto                 |
| 2   | **Portal del Trabajador**             | 🟢 **PRODUCCIÓN**                                   | 15 páginas + **31 rutas API** (`api/portal`), 7 test files en `lib/portal/documentos`, **26 test files** en `app/api/portal`                                                                                                                                                                         | Firma de documentos, liquidaciones y finiquitos con PDF server-side                                                              |
| 3   | **Finanzas / Contabilidad**           | 🟢 **PRODUCCIÓN**                                   | `FinanzasRepository.ts` (21.105 B); `lib/domain/finanzas` 1.562 LOC / **6 test files**; EDP conectado a cxC vía `edpToCxc()` `[CÓDIGO: components/finanzas/EstadosPagoView.tsx:9-11, 384]`                                                                                                           | El puente EDP → cuenta por cobrar fue un bug real corregido en jul-2026 `[CÓDIGO: lib/repositories/FinanzasRepository.ts:96-98]` |
| 4   | **Facturación electrónica (DTE/SII)** | 🟢 **PRODUCCIÓN**                                   | 15 archivos en `lib/services/sii/`, **5 test files**, 5 rutas API (`sii-dte`, `/estado`, `/pdf`, `proveedor-dte`, `/probar`)                                                                                                                                                                         | **Cambia el diagnóstico comercial del doc.** Requiere que cada cliente conecte su propia API key de OpenFactura                  |
| 5   | **Asistentes de obra (IA)**           | 🟢 **PRODUCCIÓN** (técnica)                         | `lib/ai/asistentes`: 8 módulos / **9 test files**; `lib/domain/asistentes` 15.972 LOC / **35 test files**; 33 rutas API                                                                                                                                                                              | No es IA predictiva: es procesamiento documental con LLM. **Verificar si hay clientes reales usándolo** `[HIPÓTESIS]`            |
| 6   | **Abastecimiento / SCM**              | 🟢 **PRODUCCIÓN**                                   | `lib/domain/abastecimiento` 3.067 LOC / **7 test files** (=1:1); repositorio de 14.532 B; 3-way match de OC con test (`recepcionOC3WayMatch.test.ts`)                                                                                                                                                |                                                                                                                                  |
| 7   | **Proyectos / Obra**                  | 🟢 **PRODUCCIÓN**                                   | 67 archivos, 35 sub-rutas; `lib/domain/proyectos` 807 LOC / 2 test files                                                                                                                                                                                                                             | La carpeta más grande, con sub-módulos aún delgados                                                                              |
| 8   | **Configuración / RBAC**              | 🟢 **PRODUCCIÓN**                                   | `lib/domain/rbac` con test; página `roles-rbac`; invitaciones con `orgInvitations.test.ts` (361 LOC)                                                                                                                                                                                                 |                                                                                                                                  |
| 9   | **Activos**                           | 🟡 **PARCIAL**                                      | `ActivosRepository.ts` (7.478 B) real, pero **0 tests**; rutas `mantenciones` (973 LOC) y `mantenimiento` duplicadas                                                                                                                                                                                 | Duplicación de ruta sin limpiar                                                                                                  |
| 10  | **CRM**                               | 🟡 **PARCIAL**                                      | `CRMRepo.ts` (6.182 B) real, 8 páginas; pero `lib/domain/crm` = **67 LOC, 0 tests**                                                                                                                                                                                                                  | El pipeline comercial existe, no está probado                                                                                    |
| 11  | **Licitaciones / Mercado Público**    | 🟡 **PARCIAL**                                      | Cron activo en `vercel.json`; `mercadoPublicoService.ts` con `MERCADO_PUBLICO_TICKET`; pero **1 solo archivo de 1.643 LOC** para toda la UI                                                                                                                                                          | Monolito sin tests de dominio                                                                                                    |
| 12  | **Empresa / Sucursales**              | 🟡 **PARCIAL**                                      | 8 archivos, repositorio real; `lib/domain/legal` con 2 test files                                                                                                                                                                                                                                    |                                                                                                                                  |
| 13  | **Catálogo Maestro**                  | 🟠 **MAQUETA / RÍSPIDA**                            | `catalogo/page.tsx` son 301 LOC y delegan en `ResourceTable`/`ResourceModal` vía `/api/resources` (167 LOC, 2 rutas); **el seed pesa 252 KB / 10.182 LOC** `[CÓDIGO: src/lib/data/catalogo-maestro-seed.ts]`                                                                                         | La UI es delgada; la "base de datos" es un archivo estático gigante                                                              |
| 14  | **APU**                               | 🟡 **PARCIAL**                                      | `apuEngine.ts` (516 LOC) **con test** (`apuEngine.test.ts`, 223 LOC) y `costoManoObra.test.ts`; pero `APURepository` y `APUAdminRepository` sin test; `apuAuditor.ts` sin test                                                                                                                       | Motor probado, perímetro sin probar                                                                                              |
| 15  | **Ingeniería / Cálculo**              | 🟡 **PARCIAL** (el más importante de todos, ver §5) | Motores reales y probados (§5), UI conectada, pero **sin validación por tercero contra norma oficial** `[HIPÓTESIS]`                                                                                                                                                                                 | El activo defendible y, a la vez, el mayor pasivo de responsabilidad técnica                                                     |
| 16  | **IA (módulo `dashboard/ia`)**        | ⚪ **RETIRADO (honesto)**                           | `redirect("/dashboard/reportes/dashboard")` con el comentario _"lo que existía eran maquetas"_ `[CÓDIGO: src/app/dashboard/ia/page.tsx:3-6]`                                                                                                                                                         | Decisión correcta, pero la ruta sigue existiendo y aparenta ser un módulo                                                        |
| 17  | **Academia / Malla**                  | 🔴 **MAQUETA**                                      | `AcademyEngine.canTakeCourse()` **devuelve `true` siempre**, con el comentario "Prerequisites not implemented" `[CÓDIGO: src/lib/engines/academy.ts:61-63]`; `totalCredits: approved * 6` asumido `[CÓDIGO: academy.ts:46]`; **0 tests**; `api/academia/rag` apoyado en un RAGEngine no implementado | Un ERP con una maqueta universitaria adjunta                                                                                     |
| 18  | **Billing**                           | 🟡 **PARCIAL**                                      | Stripe **y** Flow conviven (`app/api/billing/*` más `flowService.ts`); `types/billing.ts:156` documenta que el vencimiento **se cobra todo el día 1**                                                                                                                                                | Dos pasarelas sin decidir cuál es la vigente                                                                                     |

### 3.1 Rutas duplicadas o de redirección (deuda de navegación)

| Ruta                                       | LOC | Qué hace                                                                                         |
| ------------------------------------------ | --: | ------------------------------------------------------------------------------------------------ |
| `dashboard/licitacion/page.tsx`            |   6 | → `licitaciones-estudios`                                                                        |
| `dashboard/ia/page.tsx`                    |   8 | → `reportes/dashboard`                                                                           |
| `(finanzas)/facturas/page.tsx`             |  11 | → `finanzas/facturacion` (la ruta legada era **pública y escribía con `organizationId` falsos**) |
| `dashboard/activos/mantenimiento/page.tsx` |   5 | → `activos/mantenciones`                                                                         |
| `dashboard/presupuestos/page.tsx`          |  10 | → `EstudioEjecucionModule`                                                                       |

---

## 4. INVENTARIO DE STUBS, MOCKS Y CÓDIGO HONESTAMENTE RETIRADO

### 4.1 Endpoints que devuelven 501 deliberadamente

| Archivo                                          | Estado                                                                                                                                                                                                           |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/api/ia/sugerir-partidas/route.ts:12-13` | **501** — retirado en sep-2026. El comentario dice que armaba _"una lista fija (con cantidades inventadas)"_ sobre el catálogo y usaba una organización por defecto `demo-org-123`. _"Ninguna pantalla lo usa."_ |
| `src/app/api/email/enviar/route.ts:12-13`        | **501** — _"no se envió ningún correo"_                                                                                                                                                                          |
| `src/app/api/rrhh/notificar/route.ts:9`          | Corregido: antes devolvía **200 OK sin enviar nada**; ahora 501 honesto y luego implementado                                                                                                                     |

### 4.2 Motores deliberadamente vacíos

| Archivo                                    | Qué hace en realidad                                                                                                                                                                                          |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/ai/rag-engine.ts:46-62`           | Devuelve `implemented: false`, `confidence: 0`, `sources: []`. Documenta que antes fabricaba `confidence: 0.92` y un `complianceStatus: "VALIDADO"` falso `[CÓDIGO: rag-engine.ts:31-44]`                     |
| `src/lib/engines/academy.ts:54-64`         | `canTakeCourse()` devuelve `true` siempre. **Sin tests.**                                                                                                                                                     |
| `src/lib/core/audit/AuditService.ts:14-27` | `logEvent()` = `console.log`; `getEventsByAggregate()` = `return []`. **Dos TODOs reales.** (Existe `AuditLogRepository.ts` de 8.805 B que sí es el camino real.)                                             |
| `functions/src/index.ts:42, 63`            | Cloud Functions `payrollWorker` y `lreWorker`: literalmente _"Aquí iría la lógica"_, solo escriben un log. `alertWorker` sí llama lógica real.                                                                |
| `src/workers/invoiceProcessor.advanced.ts` | Segunda implementación del pipeline **sin llamadores** que _"simulaba firmar y enviar al SII y devolvía éxito"_. Reemplazada por un stub que lanza excepción `[CÓDIGO: src/__tests__/cableado.test.ts:93-98]` |

### 4.3 Mocks y datos demo que sí quedan

| Ubicación                                                  | Tipo                                                               | ¿Riesgo comercial?                                                                        |
| ---------------------------------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `src/app/dashboard/proyectos/gantt-demo/page.tsx:10, 57`   | `MOCK_INICIAL: Tarea[]` — 5 tareas eléctricas fijas                | **Sí**: ruta accesible, la palabra "demo" es visible en la URL                            |
| `src/scripts/seed-demo.ts`                                 | 1.253 LOC · `ORG_ID = "demo-org-001"`                              | No (script de desarrollo)                                                                 |
| `src/lib/services/sii/proveedores/simulado.ts`             | Proveedor DTE falso                                                | **No** — no está registrado en la fábrica y **lanza en producción** `[simulado.ts:50-52]` |
| `src/lib/data/catalogo-maestro-seed.ts`                    | 10.182 LOC de catálogo estático                                    | **Sí**: el "Catálogo Maestro" es un archivo, no un servicio                               |
| `src/lib/data/apuBiblioteca2026.ts`                        | 3.447 LOC de biblioteca APU estática                               | **Sí**: implica "precios 2026" hardcodeados                                               |
| `dashboard/configuracion/integraciones/page.tsx:1039-1049` | Estado `coming_soon` → _"En desarrollo — disponible próximamente"_ | **No**: está etiquetado, no oculto                                                        |

### 4.4 Motores huérfanos (código muerto en `lib/engines`, sin ningún importador)

`academy`, `bc3Engine`, `buscadorVarillas`, `linalg`, `motor-interpolacion-lineal`, `PreviredParser`, `project`, `RemuneracionesEngine`, `ResourceMaster`, `ricRules` (la versión viva es `lib/electrico/ricRules`).

El propio código lo admite `[CÓDIGO: src/app/actions/rrhh.ts:36-39]`:

> _"`PreviredParser` sirve y está probado; lo que nunca se escribió es la [integración]. Con esto `RemuneracionesEngine.ts` queda también sin ninguna vía de acceso."_

### 4.5 Historial verificado de honestidad (lo que el meta-test ya atrapó)

| Defecto                                                                                                                          | Corrección                                              | Test que lo blinda         |
| -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | -------------------------- |
| `invoiceProcessor` firmaba `<mock>Signed XML</mock>` y devolvía `trackId: "12345"`, imprimiendo "✅ FACTURA PROCESADA Y FIRMADA" | Firma y envío reales conectados                         | `cableado.test.ts:242-253` |
| `getTenantSecret` devolvía `"MOCK_SECRET"` ante **cualquier** fallo                                                              | Secret Manager real                                     | `cableado.test.ts:250-252` |
| `/api/v1/finance/invoices` **ignoraba el token** y usaba `organizationId: 'empresa-mock'`                                        | `verificarSesionStaff` + tenant desde el token          | `cableado.test.ts:139-145` |
| El RAG devolvía una validación normativa aprobada 100 % fabricada                                                                | `implemented: false`                                    | —                          |
| `notificarVacacionesAprobadas` escrita y jamás llamada                                                                           | Conectada; hay un test que falla si queda otra huérfana | `cableado.test.ts:179-189` |
| `invoiceProcessor.advanced.ts`, sin llamadores, simulando el SII                                                                 | Reemplazado por un stub                                 | `cableado.test.ts:93-98`   |
| DTE "simulado" con TED y PDF falsos                                                                                              | Delegado a proveedor certificado                        | `dteProvider.ts:10-14`     |

---

## 5. MOTORES DE CÁLCULO REALES — el activo defendible

### 5.1 Inventario con conteo de tests

| Motor                            | Ubicación                                                                                                      |     LOC |                                                                                                                            Tests | Norma chilena                                        | Validado contra norma oficial                                          |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------: | -------------------------------------------------------------------------------------------------------------------------------: | ---------------------------------------------------- | ---------------------------------------------------------------------- |
| **Eléctrico / RIC SEC**          | `lib/engines/electric.ts`                                                                                      |   1.098 | **6 archivos** (`electric`, `electrico-ricRules`, `electrico-validators`, `electricUnified`, `secPlanillaElectrica`, `cableado`) | RIC N.º 03, 04, 06 y 13 · 19 Pliegos                 | ⚠ No verificable en código `[HIPÓTESIS]`                               |
| **Cubicaciones**                 | `cubicacionEngine.ts` (1.111) + `cubicacion.ts` (842) + `lib/cubicaciones/CivilEngine.ts` (1.092)              |   3.045 |                                                                                                                            **2** | Metro-cubicación                                     | ⚠ No                                                                   |
| **Sanitario / RIDAA**            | `sanitary.ts` (280) + `sewer.ts` (468) + `hydraulic.ts` (616) + `lib/domain/sanitary/validators.ts` (14.167 B) |  ~1.364 |                                                                                                                            **6** | RIDAA                                                | ⚠ No                                                                   |
| **Térmico / OGUC**               | `thermal.ts` (223) + `condensation.ts` (358) + `cev.ts` (361) + `lib/domain/thermal/validators.ts` (548 LOC)   |  ~1.490 |                                                                                         **3** (`thermal`, `condensation`, `cev`) | OGUC + NCh 853 + zona climática                      | ⚠ No                                                                   |
| **Gas**                          | `gas.ts` (360) + `lib/domain/gas/validators.ts` (623 LOC)                                                      |    ~983 |                                                                                                                            **1** | DS N.º 66 (Σ Q·F)                                    | ⚠ No — con un bug de suma de ΔP ya corregido (`gas/validators.ts:284`) |
| **Estructural / Sísmico**        | `motor-nch433-2026.ts` (308) + `structural.ts` (299) + `analisisMatricial.ts` (560)                            |   1.167 |                                                                                  **4** (`motor-nch433-2026` con 449 LOC de test) | NCh433.Of1996 Mod.2009 (DS61/2011)                   | ⚠ No                                                                   |
| **Mecánica de suelos**           | `soilMechanics.ts` (416)                                                                                       |     416 |                                                                                                                            **1** | —                                                    | ⚠ No                                                                   |
| **APU**                          | `apuEngine.ts` (516)                                                                                           |     516 |                                                                                             **2** (`apuEngine`, `costoManoObra`) | Costos de mano de obra                               | ⚠ No                                                                   |
| **Topografía**                   | `topografiaEngine.ts` (104)                                                                                    |     104 |                                                                                                                            **0** | —                                                    | ⚠ No                                                                   |
| **EDP / Estado de pago**         | `lib/services/edpService.ts` + `lib/domain/finanzas/edpToCxc.ts`                                               |    ~250 |                                                                                          **2** (`edpAprobacion`, `edpUnificado`) | Retención, bloqueo F30-1                             | ⚠ No                                                                   |
| **F29**                          | `lib/domain/economia/f29Calculator.ts`                                                                         |    ~100 |                                                                                                                          **0** ⚠ | F29 SII                                              | ⚠ **Y la UI tiene 569 LOC**                                            |
| **Liquidación / remuneraciones** | `lib/domain/hr/` (33 archivos)                                                                                 | ~11.145 |                                                                                                                  **34 archivos** | Leyes 21122 y 21718, Ley Karín, feriados progresivos | ⚠ No                                                                   |
| **Previred / Mutual**            | `lib/domain/hr/previredIndicadores.ts` (538 LOC) + `PreviredParser` (huérfano)                                 |     538 |                                                                                                                            **3** | AFP, FONASA, Mutuales                                | ⚠ No                                                                   |
| **Finiquitos**                   | `lib/domain/hr/finiquitoCalculos.ts` (18.289 B)                                                                |    ~500 |                                                                                      **2** (incluye `finiquitoLey21122.test.ts`) | **Ley 21122**                                        | ⚠ No                                                                   |
| **Asistencia**                   | `AsistenciaRepository.ts` (19.649 B) + `motor-gantt.ts`                                                        |    ~700 |                                   **6** (`conciliacionJornada`, `asistenciaDiariaCanonica`, `alertasVencimiento`, `qrMatrix`, …) | —                                                    | ⚠ No                                                                   |
| **BC3 / FIEBDC**                 | `bc3Engine.ts` (437)                                                                                           |     437 |                                                                                                                            **1** | AACE BC3                                             | ⚠ No                                                                   |
| **Gantt / planificación**        | `motor-gantt.ts` (246)                                                                                         |     246 |                                                                                                                            **1** | —                                                    | ⚠ No                                                                   |
| **Flujo caja / rentabilidad**    | `CashFlowEngine` (39), `CostControlEngine` (56), `ProfitabilityEngine` (52), `ReconciliationEngine` (74)       |     221 |                                                                                                                          **0** ⚠ | —                                                    | —                                                                      |

### 5.2 El hallazgo más importante sobre los motores

`[CÓDIGO: src/lib/engines/motor-nch433-2026.ts:6-28]` El motor advierte explícitamente:

> _"ADVERTENCIA DE NOMENCLATURA: el sufijo '2026' en el nombre de este archivo/clase NO significa que implemente la revisión NCh433:2026 publicada por el INN. Esa revisión… aún no ha sido oficializada por decreto supremo MINVU… Este motor implementa la norma VIGENTE HOY: NCh433.Of1996 Mod.2009."_

y añade: _"el período fundamental T\* es una estimación empírica simplificada… este motor es una herramienta de prediseño, no reemplaza el cálculo estructural definitivo con modelo 3D."_

Esto es una divulgación de responsabilidad de primer nivel **y también un riesgo comercial latente**: el nombre del archivo vende una norma que el propio archivo declara no implementar `[HIPÓTESIS]`. Un cliente estructural podría leer el nombre y creerse cubierto.

### 5.3 Duplicación de motores (deuda estructural)

| Concepto   | Ruta A (legada)                               | Ruta B (viva)                                                             |
| ---------- | --------------------------------------------- | ------------------------------------------------------------------------- |
| Cubicación | `lib/engines/cubicacion.ts` (842)             | `cubicacionEngine.ts` (1.111) + `lib/cubicaciones/CivilEngine.ts` (1.092) |
| Reglas RIC | `lib/engines/ricRules.ts` (173, **huérfano**) | `lib/electrico/ricRules.ts` (6.077 B)                                     |
| Sanitario  | `lib/engines/sanitary.ts`                     | `lib/domain/sanitary/validators.ts`                                       |
| Eléctrico  | `lib/engines/electric.ts` (1.098)             | `lib/domain/electric/` (1.077)                                            |
| Gas        | `lib/engines/gas.ts`                          | `lib/domain/gas/validators.ts`                                            |
| Térmico    | `lib/engines/thermal.ts`                      | `lib/domain/thermal/validators.ts`                                        |

**Veredicto:** existen ~6.000 LOC de motores duplicados, con riesgo de divergencia silenciosa entre la ruta que usa la UI y la que está testeada `[HIPÓTESIS]`.

---

## 6. CALIDAD DE INGENIERÍA

### 6.1 Pruebas

| Métrica                                  | Valor                                                                                      |
| ---------------------------------------- | ------------------------------------------------------------------------------------------ |
| Tests unitarios                          | **3.338 — 100 % verdes (verificado en esta auditoría)**                                    |
| Archivos de test                         | 257                                                                                        |
| LOC de test                              | 41.019                                                                                     |
| Cobertura de `lib/domain/hr`             | 33 archivos de código / 34 de test (**1:1, forzado por un test**)                          |
| Cobertura de `lib/domain/asistentes`     | 59 / 35                                                                                    |
| Cobertura de `lib/domain/abastecimiento` | 7 / 7 (**1:1**)                                                                            |
| **Cobertura de `lib/repositories/`**     | **45 repositorios / 1 con test — 44 SIN TEST** 🔴                                          |
| Tests E2E (Playwright)                   | 19 specs en `e2e/`                                                                         |
| Tests de reglas Firestore                | `src/__tests__/firestore.rules.test.ts` = **1.191 LOC** con `@firebase/rules-unit-testing` |

### 6.2 La pieza más diferenciada del repo: `cableado.test.ts`

`src/__tests__/cableado.test.ts` (260 LOC) implementa **arquitectura como prueba**:

1. `describe("no se apaga el compilador")` — falla si alguien añade `@ts-nocheck`; la lista de excepciones **no puede crecer** [líneas 99-113].
2. `describe("el servidor no usa el SDK de cliente de Firebase")` — porque el SDK cliente en una ruta serverless _"responde 200 y no pasa nada"_; ya causó dos incidentes de pérdida silenciosa de datos [líneas 116-131].
3. `describe("la organización sale del token, nunca del cliente")` — ninguna ruta API puede leer `organizationId` del body o de la query [líneas 133-146].
4. `describe("toda notificación tiene quien la dispare")` — falla si una función `notificar*` queda huérfana [líneas 148-190].
5. `describe("toda regla de negocio de RRHH tiene red")` — cada módulo de `lib/domain/hr` debe tener test [líneas 192-221].
6. `describe("la facturación electrónica no simula")` — falla si vuelve el `<mock>`, el `trackId` fijo o el HMAC sin verificar [líneas 223-259].

`[HIPÓTESIS]` Es la evidencia más fuerte de que el equipo tiene **disciplina de ingeniería** y no solo volumen de código. Es un argumento comercial diferenciador y verificable.

### 6.3 Observabilidad

| Componente               | Estado           | Evidencia                                                                                                                                                               |
| ------------------------ | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sentry (cliente)         | ✅ Configurado   | `src/instrumentation-client.ts`: `tracesSampleRate` 0,1 en producción, replay 5 %, `ignoreErrors` de Firebase y **`beforeSend` borra `user.email` y `user.ip_address`** |
| Sentry (servidor/edge)   | ✅ Configurado   | `src/instrumentation.ts` + `sentry.server.config.ts` + `sentry.edge.config.ts`; `onRequestError` capturado                                                              |
| Logging propio           | ⚠ Frágil         | `lib/infrastructure/logger.ts` (7 LOC) frente a **702 `console.*`** en `src/`                                                                                           |
| Health / readiness check | ❌ No encontrado | —                                                                                                                                                                       |
| Métricas de negocio      | ❌ No encontrado | —                                                                                                                                                                       |

⚠ **Inconsistencia:** `instrumentation-client.ts:28` declara `release: "obrapro-chile@1.0.0"` mientras `package.json` dice `0.26.0` — los releases de Sentry no se están separando `[CÓDIGO: src/instrumentation-client.ts:28 frente a package.json:3]`.

### 6.4 Estados de carga, vacío y error

| Métrica                           |                      Valor | Lectura                          |
| --------------------------------- | -------------------------: | -------------------------------- |
| `loading.tsx`                     |       **3** en 173 páginas | 🔴 Muy bajo                      |
| `error.tsx`                       |                      **2** | 🔴                               |
| `not-found.tsx`                   |                          1 | —                                |
| `<Suspense>`                      |                 **7** usos | 🔠 Casi ninguno                  |
| Componente `EmptyState` unificado |                      **0** | 🔴                               |
| `aria-label`                      | 202 en 476 archivos `.tsx` | 🟡 Presente, pero no sistemático |

**Veredicto:** la aplicación es una SPA client-heavy con `useState`/`useEffect` por todas partes; **prácticamente no hay streaming ni skeletons**. Para un ERP donde las consultas Firestore son lentas, esto es una brecha de percepción de calidad visible para el usuario final `[HIPÓTESIS]`.

### 6.5 Accesibilidad

202 `aria-label`, roles ARIA en el login (`role="tablist"`, `aria-labelledby`) y en componentes densos (TabPpc, DataGridOC, SelectorPartida). **No hay auditoría WCAG, ni navegación por teclado declarada, ni tests de accesibilidad.** Para un producto que toca información laboral y remuneraciones de trabajadores, esto es un riesgo de cumplimiento y reputacional `[HIPÓTESIS]`.

---

## 7. ESTADO DE INFRAESTRUCTURA PRODUCTIVA

| Pregunta                              | Respuesta verificada                                                              | Evidencia                                                                                                                                                                                                                 |
| ------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **¿DTE/SII real?**                    | **Sí, vía proveedor certificado externo**                                         | `lib/services/sii/dteProvider.ts:1-18` — _"ObraPro no firma, no timbra ni envía al SII: delega en un proveedor que sí está certificado (hoy OpenFactura/Haulmer)"_                                                        |
| ¿El cliente debe configurar algo?     | **Sí** — API key propia por organización, cifrada, leída solo en servidor         | `dteProvider.ts:6-8`; `proveedores/credenciales.ts:59` (`INTEGRACIONES_SECRET_KEY`)                                                                                                                                       |
| Sin proveedor configurado             | **409 honesto** (ni 501 ni éxito falso)                                           | `errorHttp.ts:28`; `api/integraciones/sii-dte/route.ts:17`                                                                                                                                                                |
| **¿Rate limiting distribuido?**       | **Sí, con Upstash y fallback en memoria**                                         | `infrastructure/rateLimiterFactory.ts:19-35` (prioriza `UPSTASH_REDIS_REST_URL/TOKEN`, luego `KV_REST_API_*`); `infrastructure/upstashRateLimiter.ts` (ventana fija vía REST); `security/rateLimitRedis.ts` para el proxy |
| Fallo de Redis                        | **fail-open documentado** — _"permitir la request para no bloquear el servicio"_  | `upstashRateLimiter.ts:65-66`                                                                                                                                                                                             |
| ¿Triple implementación de rate limit? | ⚠ **Sí**: `rateLimiterFactory` + `rateLimitRedis` + `Map` propia en `proxy.ts:26` | Tres caminos de limitación                                                                                                                                                                                                |
| **¿Firebase dev o prod?**             | Un solo proyecto; `NEXT_PUBLIC_FIREBASE_*` decide por entorno                     | `.firebaserc` → `"default": "estudios-mvp"`; `lib/firebase.ts:14` bifurca por `NODE_ENV`                                                                                                                                  |
| **¿Secret Manager?**                  | **Sí, per-tenant**                                                                | `workers/invoiceProcessor.ts:81` → `projects/${GCP_PROJECT_ID}/secrets/${tenantId}-${name}/versions/latest`                                                                                                               |
| **¿Firestore rules?**                 | **Sí: 956 líneas, 101 reglas `allow`**, con 1.191 LOC de tests                    | `firestore.rules`                                                                                                                                                                                                         |
| Storage rules                         | 157 líneas                                                                        | `storage.rules`                                                                                                                                                                                                           |
| **¿Cron?**                            | **4 crons en Vercel**, todos con `CRON_SECRET`                                    | `vercel.json`; `api/cron/*` (vencimientos-rrhh L-V 11:00, mercado-público 14:00, indicadores 12:00, reporte-semanal dom 22:00)                                                                                            |
| Background jobs                       | `@google-cloud/tasks` + cola de Cloud Tasks                                       | `lib/cloudTasks/queueClient.ts`; `lib/infrastructure/backgroundWorker.ts`                                                                                                                                                 |
| Pagos                                 | **Stripe y Flow conviven sin decisión**                                           | `app/api/billing/*` (Stripe); `lib/services/flowService.ts`; `types/billing.ts:156`                                                                                                                                       |
| Correo                                | Resend                                                                            | `lib/services/email/*` (5 servicios, todos vigilados por `cableado.test.ts`)                                                                                                                                              |
| Geo / clima                           | OpenWeather + geocode + Leaflet                                                   | `api/integraciones/openweather`; `api/geocode`                                                                                                                                                                            |
| PWA                                   | `@ducanh2912/next-pwa` declarado                                                  | `package.json`                                                                                                                                                                                                            |
| **Health check / sonda de uptime**    | ❌ No encontrado                                                                  | —                                                                                                                                                                                                                         |

### 7.1 Abandono confirmado de Cloud Functions

`functions/src/index.ts` (76 LOC) contiene **3 schedulers, 2 de ellos stubs**, y **ninguna referencia desde el código de la aplicación**. El pipeline real de facturación va por Cloud Tasks desde Vercel. `functions/` es código muerto y genera confusión en un due diligence técnico `[HIPÓTESIS]`.

---

## 8. DEUDA TÉCNICA CUANTIFICADA

### 8.1 Tamaño de archivos

| Umbral        | Archivos |  % del LOC |
| ------------- | -------: | ---------: |
| **> 500 LOC** |  **114** | **38,1 %** |
| > 800 LOC     |       44 |          — |
| > 1.200 LOC   |       13 |          — |

**Los 10 archivos más grandes:**

|    LOC | Archivo                                              | Comentario                               |
| -----: | ---------------------------------------------------- | ---------------------------------------- |
| 10.182 | `lib/data/catalogo-maestro-seed.ts`                  | Datos estáticos, 252 KB                  |
|  3.447 | `lib/data/apuBiblioteca2026.ts`                      | Precios estáticos, 94 KB                 |
|  1.996 | `app/dashboard/abastecimiento/cotizaciones/page.tsx` | Página monolito                          |
|  1.933 | `components/rrhh/asistencia/TabReporteGlobal.tsx`    |                                          |
|  1.879 | `components/engineering/gas/MemoriaGas.tsx`          |                                          |
|  1.654 | `app/dashboard/rrhh/liquidaciones/page.tsx`          |                                          |
|  1.650 | `components/engineering/thermal/MemoriaTermica.tsx`  |                                          |
|  1.643 | `app/dashboard/licitaciones-estudios/page.tsx`       | toda la UI de licitaciones en un archivo |
|  1.499 | `app/dashboard/abastecimiento/solicitudes/page.tsx`  |                                          |
|  1.291 | `components/dashboard/PanelPresupuestoMaestro.tsx`   |                                          |

### 8.2 Salidas de emergencia

| Patrón             |                                                       Cantidad | Lectura                                      |
| ------------------ | -------------------------------------------------------------: | -------------------------------------------- |
| `@ts-ignore`       |                                                          **0** | ✅ Excepcional                               |
| `@ts-expect-error` |                                                          **0** | ✅ Excepcional                               |
| `@ts-nocheck`      | **1** (heredado, en script de migración, blindado por un test) | ✅ Controlado                                |
| `: any`            |                                                            178 | 🟡 (eslint lo marca como `warn`, no `error`) |
| `eslint-disable`   |                                                             54 | 🟡                                           |
| `catch {}` vacío   |                                                              6 | 🟡                                           |

**Reglas activas de eslint** `[CÓDIGO: eslint.config.mjs:26-59]`: `no-explicit-any: warn`, `no-unused-vars: warn`, `prefer-const: warn`, más un **guardián de diseño propio que prohíbe colores estáticos de Tailwind** (`bg-white`, `text-black`, `bg-gray-N`…) y hex hardcodeado en arbitrary values.

⚠ **Todas las reglas están en `warn`, ninguna en `error`** `[CÓDIGO: eslint.config.mjs:27-59]`. El propio config lo admite: _"Nivel 'warn' para no romper el build con la deuda existente; sube a 'error' cuando el conteo llegue a 0"_ `[eslint.config.mjs:37-39]`.

### 8.3 Duplicación

| Tipo                                   | Evidencia                                                | Estimación |
| -------------------------------------- | -------------------------------------------------------- | ---------- |
| Motores duplicados legado/nuevo        | §5.3 — 6 pares                                           | ~6.000 LOC |
| Rutas duplicadas por redirección       | 5 rutas                                                  | —          |
| Triple implementación de rate limiting | `rateLimiterFactory` + `rateLimitRedis` + `proxy.ts:26`  | ~150 LOC   |
| Doble pasarela de pago (Stripe + Flow) | `app/api/billing/*` + `flowService.ts`                   | —          |
| Tres inicializadores de Firebase       | `firebase.ts` / `firebaseAdmin.ts` / `firebasePortal.ts` | —          |

### 8.4 TODO/FIXME reales (filtrados del ruido de "TODOS" = "todos")

| Ubicación                                                               | TODO                                                                                    |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `src/lib/core/audit/AuditService.ts:14, 25`                             | Log y consulta de auditoría a Firestore sin implementar                                 |
| `src/app/actions/bodegaActions.ts:414`                                  | _"TODO EN UNA TRANSACCIÓN (auditoría 2026-10)"_ — el movimiento de bodega no es atómico |
| `src/app/dashboard/proyectos/[id]/ejecucion/expediente-dom/page.tsx:82` | _"TODO: número de expediente municipal real — aún no hay input"_                        |
| `src/app/dashboard/proyectos/[id]/ejecucion/parte-diario/page.tsx:87`   | _"TODO: extraer del código o categoría"_ (la especialidad queda fija en "General")      |
| `src/lib/engines/academy.ts:62`                                         | Prerrequisitos no implementados                                                         |
| `src/lib/ai/rag-engine.ts:50`                                           | Motor RAG no implementado                                                               |

**Total: 6 TODO reales en 276.301 LOC.** Es una base de código sustancialmente limpia en ese sentido `[HIPÓTESIS]`.

---

## 9. CORRECCIONES A `docs/archivo/PLAN_COMPETITIVO_OBRAPRO.md`

| Afirmación del documento                                                                     | Estado verificado hoy                                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **"La IA era humo"** (líneas 27-29)                                                          | 🟡 **MITAD VERDADERA.** El RAG normativo y el "Auditor IA" **eran humo y ya no existen** (`rag-engine.ts` devuelve `implemented:false`; `/dashboard/ia` fue retirado). **Pero** hay una capa de IA de obra real y probada: 5 asistentes documentales, 33 rutas API, salida estructurada validada con zod, 9 test files de IA + 35 de dominio. **Lo que existe NO es "IA predictiva de cumplimiento"; es procesamiento documental asistido.** |
| **"No hay integración DTE/SII productiva"** (línea 30, marcada 🔴 bloqueante)                | 🔴 **FALSO HOY.** Integración real con proveedor certificado (OpenFactura), XML DTE real, credenciales cifradas por tenant, Secret Manager per-tenant, idempotencia, 5 archivos de tests, 5 rutas API y tests que **rompen el build** si la facturación vuelve a simular. **Es la corrección más importante de este informe.**                                                                                                               |
| **"No prometer IA"** (líneas 120-121)                                                        | ✅ **Sigue vigente comercialmente**, por razones distintas: lo que existe es asistencia documental, no IA normativa.                                                                                                                                                                                                                                                                                                                         |
| **"No dejar entrar clientes reales a cobrar/facturar hasta cerrar DTE + infra"** (línea 122) | 🟡 **Parcialmente resuelto.** El código está; falta confirmar que un cliente real complete el alta de proveedor y que el flujo de Cloud Tasks esté desplegado con `INVOICE_WORKER_URL` real (hoy el valor por defecto es un placeholder: `https://REGION-PROJECT.cloudfunctions.net/invoiceWorker`) `[CÓDIGO: src/app/api/v1/finance/invoices/route.ts:63]`.                                                                                 |
| **"Construir un emisor DTE desde cero toma meses"** (líneas 141-142)                         | ✅ **La estrategia fue correcta**: delegaron en un proveedor en vez de construir.                                                                                                                                                                                                                                                                                                                                                            |
| Línea 53: _"Fuertes en: contabilidad, DTE/SII certificado, remuneraciones, estados de pago"_ | ✅ **CONFIRMADO por código.** Es la descripción más precisa del producto que existe hoy.                                                                                                                                                                                                                                                                                                                                                     |

---

## 10. RANKING

### Los 10 módulos MÁS FUERTES

| #   | Módulo                              | Por qué                                                                                                                                                               |
| --- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **RRHH / Payroll**                  | 11.145 LOC de dominio legal chileno, 34 archivos de test (1:1 forzado por test), Ley 21122, Ley Karín, feriados progresivos, Previred/Mutual                          |
| 2   | **Portal del Trabajador**           | 15 páginas + 31 rutas API, firma electrónica de documentos, liquidaciones y finiquitos con PDF server-side, 26 test files en rutas                                    |
| 3   | **Facturación electrónica DTE/SII** | Proveedor certificado real, idempotente, cifrado, con Secret Manager y tests anti-simulación                                                                          |
| 4   | **Asistentes de obra (IA)**         | Único punto donde la IA es técnica y no de marketing: zod + salida estructurada + reintento + cliente inyectable + 44 test files                                      |
| 5   | **Finanzas / Contabilidad**         | cxC, cxP, tesorería, libros, notas, flujo de caja, impuestos; repositorio de 21 KB y 6 test files de dominio                                                          |
| 6   | **Abastecimiento / SCM**            | OC, 3-way match, bodega, guías, valorizado, subcontratos; 7 de 7 archivos con test                                                                                    |
| 7   | **Ingeniería eléctrica (RIC SEC)**  | 6 archivos de test, 3 memorias (cargas, alimentadores, puesta a tierra), licencias A a D, `auditTablero` con citas normativas                                         |
| 8   | **Estados de Pago / EDP**           | Conectado de punta a punta: parte diario → EDP → aprobación → cxC, con retención y bloqueo F30-1                                                                      |
| 9   | **Asistencia**                      | QR y métodos de marcaje, geolocalización, conciliación de jornada, `motor-gantt`, 6 test files                                                                        |
| 10  | **Infraestructura de seguridad**    | Middleware con rate limiting Upstash, detección de bots, headers de seguridad y JWT; reglas Firestore de 956 líneas con 1.191 LOC de tests; Sentry con PII scrubbeado |

### Los 5 módulos MÁS DÉBILES

| #   | Módulo                      | Por qué                                                                                                                                                                                                                      |
| --- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Academia / Malla**        | `canTakeCourse()` devuelve `true` siempre; `totalCredits` asumido; 0 tests; `api/academia/rag` sin implementar. Un ERP con una maqueta universitaria adjunta                                                                 |
| 2   | **Cubicaciones**            | Tres implementaciones coexisten (3.045 LOC) con solo 2 test files y sin normalización clara de cuál manda                                                                                                                    |
| 3   | **F29 / Tributario**        | `f29Calculator.ts` (~100 LOC) con **0 tests**, mientras la UI `F29ConsolidadoView` tiene 569 LOC. Es el peor ratio UI/lógica sin cobertura del repo, en un módulo con impacto fiscal                                         |
| 4   | **Activos**                 | Repositorio real pero 0 tests, y con ruta duplicada (`mantenciones` y `mantenimiento`)                                                                                                                                       |
| 5   | **Licitaciones / Estudios** | 1.643 LOC en un solo `.tsx`, `LicitacionRepo` de 1.705 B sin test, `lib/domain/licitaciones` = 41 LOC con 0 tests. Depende de un ticket externo (`MERCADO_PUBLICO_TICKET`) cuyo estado no se puede verificar desde el código |

---

## 11. LO QUE OBRAPRO REALMENTE ES HOY

1. **Es un ERP de RRHH y finanzas lanzado en Chile, no un ERP de construcción** — la densidad de dominio legal, portal y tesorería supera por más de 2:1 a la de ingeniería.
2. **Su ventaja real no son los cálculos: es la honestidad fabricable de su código** — hay tests de arquitectura que impiden facturar sin emitir, y eso no se compra.
3. **La facturación DTE/SII ya existe vía proveedor certificado** (el doc que la marca como bloqueante está vencido), pero depende de que cada cliente clave su propio proveedor.
4. **La "IA" que tiene es de asistente documental, no predictiva ni normativa** — el RAG se retiró en vez de dejar de ser humo.
5. **El riesgo n.º 1 no es técnico sino de cobertura: 44 de 45 repositorios no tienen un solo test**, y esa capa de persistencia es la que sostiene toda la interfaz.

---

## ANEXO A · METODOLOGÍA Y REPRODUCIBILIDAD

Todas las cifras se obtuvieron con:

- Enumeración recursiva de `src/**/*.ts(x)` vía `[System.IO.Directory]::GetFiles(..., "AllDirectories")`, lo que evita el bug de PowerShell con los corchetes de las rutas dinámicas `[id]`.
- Conteo de LOC con `[System.IO.File]::ReadAllLines($f).Count`.
- Conteo de casos de test con la expresión regular `\b(it|test)\s*\(` sobre archivos `*.test.ts(x)`.
- **Ejecución real de la suite:** `npx vitest run --reporter=dot` → `Test Files 257 passed (257) / Tests 3338 passed (3338) / Duration 89.27s`.
- Búsquedas de stubs por grep sobre los patrones `no implementado|TODO|FIXME|MOCK_|mockData|hardcoded|placeholder|501|coming soon|@ts-nocheck|@ts-ignore|@ts-expect-error`.
- Detección de código huérfano: para cada motor de `lib/engines` se buscó en los 1.611 archivos de `src/` cualquier import de `engines/<nombre>`.

**Limitaciones declaradas de este informe:**

- No se ejecutó `npm run build`; el estado de compilación en producción **no está verificado**.
- No se ejecutó `npm run test:e2e` (Playwright, 19 specs): requiere navegador y servidor.
- No se accedió a Firebase, Vercel ni a APIs externas. El estado **real de despliegue** (si el proyecto `estudios-mvp` tiene datos, si los crons corren, si hay clientes reales) es **desconocido desde el código** `[HIPÓTESIS]`.
- La cobertura de líneas por módulo no se midió (no se generó `coverage/`). El análisis de cobertura es **estructural** (archivos de test por módulo), no porcentual.
- La clasificación de madurez de cada módulo se basa en el cableado visible desde el código (imports a repositorios, servicios, hooks y dominio). No se validó en ejecución si esas pantallas responden datos con una organización sembrada.
