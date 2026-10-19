# 10 · PARIDAD DE FUNCIONALIDAD

### Material de marketing «El Gimnasio de Ingenieros» (Ing. Alejandro Barnett) vs. código de ObraPro Chile

**Fecha de verificación:** 19-10-2026
**Alcance:** `C:\Estudios MVP` — Next.js 16 App Router, React 19, TypeScript, Tailwind v4, Firebase (Auth + Firestore + Admin), Vercel.
**Método:** lectura de código fuente + ejecución de la suite de tests. Cada afirmación va etiquetada `[CÓDIGO: ruta:línea]`, `[DOC]` o `[NO EXISTE]`.

> **Convención de etiquetas**
> `[CÓDIGO: ruta:línea]` = verificado leyendo el archivo en esa línea.
> `[NO EXISTE]` = se buscó exhaustivamente (grep con múltiples patrones, variantes con/sin tilde, singular/plural) y no hay coincidencia.
> `[MAQUETA]` = la UI existe pero el motor está vacío, es un stub, o lee datos hardcodeados.

---

## 0. RESUMEN EJECUTIVO

De los 11 puntos del material de marketing, en código existen **3 completos**, **2 parciales**, **1 con ruta sin el motor prometido**, **1 con el concepto distinto** y **1 inexistente**. Los 5 asistentes de IA —el bloque másrianamente afirmado por el marketing— **existen y funcionan de verdad**: motor determinista propio, cliente Gemini real, persistencia en Firestore y **1137 tests pasando en 52 archivos**.

El problema no es la IA. El problema son las **5 apps de "operación de obra"** y la **matriz de cargos**: 3 de ellas no existen o existen con otro alcance, y ninguna está respaldada por el motor que el texto anuncia.

---

## 1. PARTE DIARIO DESDE EL CELULAR

### Veredicto: **EXISTE PARCIAL** — la UI y la persistencia son reales; el PDF, la foto comprimida, la geolocalización y el QR no están en este módulo.

### Lo que sí existe y funciona

| Elemento                                                                                    | Evidencia                                                                                                |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Ruta y UI de 3 pestañas (Clima & Notas / Asistencia / Avance Físico)                        | `[CÓDIGO: src/app/dashboard/proyectos/[id]/ejecucion/parte-diario/page.tsx:166-170]`                     |
| Store Zustand con EstadoAsistencia, PartidaAvance, CondicionClima, FotoReporte, NovedadItem | `[CÓDIGO: .../parte-diario/store.ts:1-134]`                                                              |
| **Persistencia real a Firestore**                                                           | `[CÓDIGO: src/lib/services/parteDiarioService.ts:52-120]` → `proyectos/{id}/partes_diarios/{YYYY-MM-DD}` |
| Consolidación de avance físico con `increment` sobre `cantidadEjecutada`                    | `[CÓDIGO: src/lib/services/parteDiarioService.ts:98-116]`                                                |
| Escritura atómica offline-first (`writeBatch`)                                              | `[CÓDIGO: src/lib/services/parteDiarioService.ts:63, 119]`                                               |
| Avance del día con m² de m² y %                                                             | `[CÓDIGO: .../parte-diario/components/AvanceTab.tsx:199-200]` → `Acumulado: {X} {unidad} / {Y} {unidad}` |
| Incidencias (novedades)                                                                     | `[CÓDIGO: .../parte-diario/components/ClimaTab.tsx:155-167]`                                             |
| Cámara del móvil                                                                            | `[CÓDIGO: .../parte-diario/components/ClimaTab.tsx:368-369]` → `accept="image/*" capture="environment"`  |

### Lo que NO existe o está stub

| Promesa                | Realidad                                                                                                                                           | Evidencia                                                                                                                                                                                                                                                                                                                                 |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **«PDF de 1 página»**  | **NO EXISTE.** No hay ningún generador de PDF del parte diario. `src/lib/pdf/documentos/` contiene solo 6 documentos y ninguno es de parte diario. | `[CÓDIGO: src/lib/pdf/documentos/]` → `ActaReunionPdf.tsx`, `CertificadosRrhhPdf.tsx`, `LookaheadPdf.tsx`, `ReporteSemanalPdf.tsx`, `ReporteTablaPdf.tsx`, `RevisionContratoPdf.tsx` · grep `pdf\|PDF` en todo `ejecucion/` → 0 resultados                                                                                                |
| **«Foto comprimida»**  | **NO EXISTE en este módulo.** Las fotos se guardan como data-URL base64 crudas en Firestore.                                                       | `[CÓDIGO: .../parte-diario/page.tsx:131]` → `fotosUrls: fotos.map((f) => f.preview), // En versión prod subir a Storage real`                                                                                                                                                                                                             |
| compresión             | El uploader existe pero **nadie lo llama**.                                                                                                        | `[CÓDIGO: src/lib/services/storageService.ts:12-35]` (`uploadParteDiarioFoto` → `compressImageForUpload`) vs. `[CÓDIGO: .../parte-diario/components/ClimaTab.tsx:141-151]` que usa `FileReader.readAsDataURL` sin comprimir. Grep `uploadParteDiarioFoto` en todo `src/` → **1 sola coincidencia: su propia definición = CÓDIGO MUERTO.** |
| **«geolocalización»**  | **NO EXISTE en el parte diario.** Solo hay geolocalización para consultar clima, con **fallback hardcodeado a Santiago**.                          | `[CÓDIGO: .../parte-diario/components/ClimaTab.tsx:170-172]` → `// Si no hay coordenadas reales, para la demo pasamos las de Santiago` / `const lat = coords?.lat ?? -33.4489` / `const lng = coords?.lng ?? -70.6693`                                                                                                                    |
| **«QR de asistencia»** | **EXISTE, pero es de RRHH, no del parte diario.** No hay integración entre ambos módulos.                                                          | `[CÓDIGO: src/app/marca-asistencia/[token]/page.tsx]` (34 KB, geocerca real en `:251-265`, offline queue en `:181-187`, validación server-side en `:211`) · `[CÓDIGO: src/app/api/asistencia/qr/[token]/route.ts]` · `[CÓDIGO: src/app/api/asistencia/marcar/route.ts]` (12 KB)                                                           |

### Bugs / MAQUETAS detectados dentro de la parte diario

1. **`[MAQUETA]` Todo trabajador nace "presente".** `[CÓDIGO: .../parte-diario/page.tsx:73]` → `estado: "presente", // default presente para hacer más rápido el ingreso`. La asistencia de la obra se precarga al 100 % presente y depende de que el residente lo corrija a mano.

2. **`[MAQUETA]` El acumulado físico se rellena con el COSTO.** Este es el defecto más grave del módulo:
   `[CÓDIGO: .../parte-diario/page.tsx:85]` → `cantidadAcumulada: p.costoIncurridoTotal || 0, // temporal, asumiendo incurrido físico`.
   El % de avance que ve el usuario en `AvanceTab.tsx:131` se calcula sobre ese valor: `((p.cantidadAcumulada + p.cantidadHoy) / p.cantidadTotal) * 100`. Es decir: **la barra de avance de una partida mezcla pesos con m²/und.**

3. **`[MAQUETA]` Especialidad fija.** `[CÓDIGO: .../parte-diario/page.tsx:87]` → `especialidad: "General", // TODO: extraer del código o categoría`.

4. **`[MAQUETA]` Sin equipos ni maquinaria.** El parte diario solo trae `TrabajadorParteDiario{ id, nombre, cargo, rut, estado }` `[CÓDIGO: .../parte-diario/store.ts:10-16]`. El cargo cae a `"Sin Cargo"` si no hay `cargoId` `[CÓDIGO: page.tsx:72]`. El marketing promete «personal **y equipos**».

5. **Sin tests.** No existe ningún `*.test.*` para `parteDiarioService.ts`, el `store.ts` ni los componentes. (Contraste: los asistentes tienen 1137 tests.)

---

## 2. PANEL FOTOGRÁFICO

### Veredicto: **NO EXISTE**

No hay ruta, ni componente, ni servicio, ni dominio. Se buscó con: `panel fotográfico`, `panel-foto`, `FotoPanel`, `panelFoto`, `fotosSemana`, `registro fotográfico`, `registroFotografico`, `galeria`, `bitacora fotograf`, `registro de fotos`.

| Promesa                                                      | Realidad                                                                                                            |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| App «Subes las fotos de la semana y te arma el panel en PDF» | `[NO EXISTE]`                                                                                                       |
| Semana 42 / contador «4 DE 18 FOTOS»                         | `[NO EXISTE]`                                                                                                       |
| Botón «Agregar fotos»                                        | `[NO EXISTE]`                                                                                                       |
| Botón «Exportar PDF» del panel                               | `[NO EXISTE]` — el único PDF de la app que contiene fotos es el Reporte Semanal, y solo como enlaces, no como panel |

**Lo más cercano que existe:** una sección de texto con enlaces dentro del Reporte del Domingo.
`[CÓDIGO: src/components/asistentes/reporte-semanal/VistaReporte.tsx:202-208]` → encabezado «Fotos de la semana», y si no hay: `Sin fotos — No se subieron fotos en los partes diarios de la semana.` Contadas, no mostradas como panel: `[CÓDIGO: src/lib/domain/asistentes/reporteSemanal/tipos.ts:149-153]` → hasta 12 enlaces `https://`.

**Consecuencia en cascada:** como las fotos del parte diario nunca se subegan a Storage (ver §1), el reporte semanal tampoco puede enlazarlas. El pipeline de fotografías está roto en su origen.

**Nota relacionada:** `/dashboard/proyectos/[id]/documentacion` es explícitamente un hueco declarado — `[CÓDIGO: src/app/dashboard/proyectos/[id]/documentacion/page.tsx:17-23]` → _"El repositorio de planos, especificaciones y certificados del proyecto todavía no está construido — no se listan archivos de ejemplo que no existen."_

---

## 3. CALCULADORA DE METRADOS (distribución de estribos)

### Veredicto: **EXISTE LA RUTA, NO EL MOTOR DE LA NOTACIÓN**

### El punto crítico, exacto y sin ambigüedad

> **NO EXISTE ningún parser de la notación `1@.05, 8@.10, rto@.25`.**

Búsquedas ejecutadas sobre todo `src/` (sin resultados): `rto@`, `distribucion de estribos`, `distribución de estribos`, `parsearDistribucion`, `parseDistribucion`, `split("@")`, `split('@')`, regex `\d@\.\d`, `resto`, `rto`. Lo único que aparece con «distribución» es `distribucionDias` / `distribucionJornada` de RRHH (jornada laboral), que es otra cosa.

**Lo que sí hay es un modo de espaciado UNIFORME**, no una notación de plano:

| Aspecto                                                                     | Evidencia                                                                                                                                                  |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Modo «Estribos»                                                             | `[CÓDIGO: src/lib/cubicaciones/CivilEngine.ts:471]` → `{ v: "estribos", l: "Estribos" }`                                                                   |
| Campos: N° elementos, Largo, Ancho, Alto, Ø estribo, **Sep. estribos (cm)** | `[CÓDIGO: src/lib/cubicaciones/CivilEngine.ts:514-531]`                                                                                                    |
| El cálculo solo usa `nBarras(largo, separación)` → división uniforme        | `[CÓDIGO: src/lib/cubicaciones/CivilEngine.ts:590]` → `porElem = nBarras(i.lElem, i.sepE / 100)`                                                           |
| Lo que devuelve                                                             | **Solo kg de acero + ml.** `[CÓDIGO: src/lib/cubicaciones/CivilEngine.ts:592-603]` → `neto: kg`, extras: `{ k: "ml", label: "Largo total", unidad: "ml" }` |

Consecuencias verificables frente al marketing:

| Promesa                                                     | ¿Existe?                                                                                                                                      |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Parsear `1@.05, 8@.10, rto@.25`                             | **NO.** No hay parser, ni siquiera parcial.                                                                                                   |
| «cuenta» los estribos por tramos (zona concentrada / resto) | **NO.** Un único `nBarras(largo, sep)`.                                                                                                       |
| «dibuja el esquema»                                         | **NO EXISTE.** No hay render ni SVG/Mermaid/canvas de una viga.                                                                               |
| Devuelve **m³ concreto**                                    | **NO.** El único motor de m³ es `id: "hormigon"` `[CÓDIGO: CivilEngine.ts:414-455]`, que calcula `largo × ancho × alto × cant`, sin armadura. |
| Devuelve **m² encofrado**                                   | **NO EXISTE.** Grep `encofrado` en `CivilEngine.ts` → 0 resultados.                                                                           |
| Devuelve **kg acero**                                       | **SÍ**, pero solo eso.                                                                                                                        |
| «84 estribos por viga · contados solos»                     | **NO.**                                                                                                                                       |

### Lo que sí es real en cubicación (para no sobre-declarar)

- `/dashboard/proyectos/[id]/cubicacion` — 15.728 bytes, cubicación paramétrica con `CivilCalculator`, merma y guardado en `cubicacionRepo`. `[CÓDIGO: src/app/dashboard/proyectos/[id]/cubicacion/page.tsx:31-33, 133]`
- `/dashboard/proyectos/cubicaciones` — hub de proyectos con filtro por fase. `[CÓDIGO: src/app/dashboard/proyectos/cubicaciones/page.tsx:22-54]`
- `src/lib/engines/cubicacionEngine.ts` (43 KB) — motor con `KG_POR_ML_ACERO` por diámetro Ø6–Ø32 `[CÓDIGO: cubicacionEngine.ts:322-332]`.
- `src/lib/engines/buscadorVarillas.ts:99` usa `diametroEstriboMm` **solo para calcular el setback mínimo** (NCh 430), no para contar estribos.

### Hallazgo lateral relevante (la premisa de la tarea era incorrecta en un punto)

Las **tres ingenierías especializadas SÍ son módulos reales montados en rutas reales**, no maquetas. Esto contradice la sospecha inicial de la tarea y conviene dejarlo por escrito:

- Gas: `[CÓDIGO: src/app/dashboard/proyectos/[id]/ingenieria/gas/page.tsx:14, 32]` monta `MemoriaGas` (motor Renouard, DS N°66), con API `[CÓDIGO: src/app/api/memorias/gas/route.ts]` y banner «Módulo en fase de validación técnica».
- Sanitario: `[CÓDIGO: .../ingenieria/sanitario/page.tsx:14, 18]` monta `MemoriaSanitaria` (`calcularQMP`, RIDAA / NCh 2485), API `[CÓDIGO: src/app/api/memorias/sanitario/route.ts]`.
- Térmico: `[CÓDIGO: .../ingenieria/termico/page.tsx:14, 32]` monta `MemoriaTermica` (envolvente CEV, U por elemento, NCh 853 / OGUC), API `[CÓDIGO: src/app/api/memorias/termico/route.ts]`.

---

## 4. TABLERO DE RESTRICCIONES

### Veredicto: **EXISTE Y FUNCIONA** — pero es una vista del asistente 01 (Lookahead), no una app independiente, y los estados no son los del marketing.

| Elemento                                                      | Realidad                                                          | Evidencia                                                                                                                                                                                                                                               |
| ------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Motor determinista propio                                     | **REAL.** 837 líneas                                              | `[CÓDIGO: src/lib/domain/asistentes/lookahead/lookaheadEngine.ts:211]` → `calcularLookahead()`                                                                                                                                                          |
| Cruce de fuentes de datos reales                              | **REAL.** 9 fuentes leídas en paralelo con degradación por fuente | `[CÓDIGO: src/lib/services/asistentes/lookaheadService.ts:147-157]`                                                                                                                                                                                     |
| "Qué actividad no puede arrancar"                             | **REAL.**                                                         | `[CÓDIGO: src/lib/domain/asistentes/lookahead/lookaheadEngine.ts:837]` → `restriccionesAbiertas()`                                                                                                                                                      |
| "quién la tiene que liberar"                                  | **REAL.**                                                         | `[CÓDIGO: src/components/asistentes/lookahead/ActividadCard.tsx:58-61]` → `Quién la libera:` / `{r.responsable ?? "no está registrado en los datos de origen"}`                                                                                         |
| "HASTA" (fecha de liberación)                                 | **REAL.**                                                         | `[CÓDIGO: ActividadCard.tsx:64-66]`                                                                                                                                                                                                                     |
| Columnas ACTIVIDAD / RESTRICCIÓN / LA LIBERA / HASTA / ESTADO | **REAL, en el Excel exportable** (no en la vista web)             | `[CÓDIGO: src/lib/export/lookaheadExcel.ts:73-84]` → columnas `Actividad`, `Estado`, `Tipo de restricción`, `Restricción`, `Quién la libera`, `Fecha de liberación`, `¿Llega a tiempo?` · hoja «Restricciones» en `[CÓDIGO: lookaheadExcel.ts:230-235]` |
| Exportación                                                   | **REAL**: PDF + XLSX                                              | `[CÓDIGO: src/components/asistentes/lookahead/AccionesExportar.tsx:42-74]` · `[CÓDIGO: src/lib/pdf/documentos/LookaheadPdf.tsx]` (11 KB, con test `LookaheadPdf.test.tsx`)                                                                              |
| Persistencia (snapshots)                                      | **REAL.**                                                         | `[CÓDIGO: lookaheadService.ts:56]` → `asistente_lookahead`; escritura en `[CÓDIGO: lookaheadService.ts:306-320]`                                                                                                                                        |

### Desviaciones frente al marketing

| Promesa                                                      | Realidad                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Estados **bloqueada / en gestión / liberada**                | Los estados reales son **`lista` / `con_restriccion` / `bloqueada`**. No existe "en gestión" ni "liberada" como estado de actividad. `[CÓDIGO: src/components/asistentes/lookahead/estilos.ts:42]` → `ORDEN_ESTADO = { bloqueada: 0, con_restriccion: 1, lista: 2 }`                                                                      |
| Alerta «El lunes no arranca el vaciado de losa del Bloque B» | No existe una alerta con ese formato. Lo más próximo y **mejor construido**: `Inicio ya vencido` y `Atrasada N día(s)` `[CÓDIGO: ActividadCard.tsx:115-120]`, y el chip `En riesgo de no llegar` con el reloj `[CÓDIGO: ActividadCard.tsx:48-52]`.                                                                                        |
| «cruza … Planos y RFI»                                       | **Parcial.** La fuente se llama `planos_rfi` pero **solo lee RDIs**; los planos no se cruzan. `[CÓDIGO: lookaheadService.ts:203-212]` → detalle: `${consultas.datos.length} RDI registradas (...)`                                                                                                                                        |
| «cuadrillas»                                                 | **Proxy, no cuadrillas.** Se deriva de tarjetas del Plan semanal. `[CÓDIGO: lookaheadService.ts:213-224]` → detalle: `${tarjetas.length} tarjetas del Plan semanal vinculadas a actividades.`                                                                                                                                             |
| Los 6 cruces del marketing                                   | El propio código declara su límite en el encabezado del servicio: _"Qué NO existe como dato estructurado (y por lo tanto el asistente no puede cruzar): equipos/maquinaria por actividad, dotación por actividad, vínculo RDI↔actividad (solo si el registro lo trae), vínculo permiso↔actividad"_. `[CÓDIGO: lookaheadService.ts:12-17]` |

**Vale la pena(\[DOC\]):** esta honestidad es una ventaja. La UI expone `No se pudo verificar con: {fuentes}` por actividad `[CÓDIGO: ActividadCard.tsx:195-199]` y la hoja Excel incluye la nota _"«Lista» significa que no hay restricciones registradas en los datos cargados; las fuentes sin datos no pudieron verificarse."_ `[CÓDIGO: lookaheadExcel.ts:190]`.

---

## 5. CONTROL DE VALORIZACIÓN

### Veredicto: **EXISTE PARCIAL — y el marketing apunta a un concepto que el producto no implementa.** La ruta que el marketing señalaría es de otro dominio.

### El error de ruteo

`/dashboard/abastecimiento/valorizado` **no es control de valorización de obra.** Es **valorización de inventario de bodega**:
`[CÓDIGO: src/app/dashboard/abastecimiento/valorizado/page.tsx:193]` → _"Valor en pesos del material que hay físicamente en la bodega del proyecto activo, calculado con costo promedio ponderado móvil."_
KPIs: Valor Total Inventario, Ítems con Stock, Ítems Bajo Mínimo, Ítems con Costo Estimado `[CÓDIGO: valorizado/page.tsx:219-244]`. Sin desvíos, sin alertas de contrato, sin detracción.

### El motor real: Estado de Pago (EDP)

`[CÓDIGO: src/lib/services/edpService.ts:28-118]` → `generarBorradorEDP()` calcula por partida `cantidadEjecutada - cantidadFacturadaHist` × precio, y agrega:

- `montoTotalBruto` (`edpService.ts:54, 101`)
- `montoIvaCobrado = montoTotalBruto * IVA_TASA` (`edpService.ts:86`)
- `montoRetencionGarantia = montoTotalBruto * (porcentajeRetencion / 100)` (`edpService.ts:88-90`)
- `montoLiquidoAPagar` (`edpService.ts:91`)

Retención de garantía por defecto **10 %**, no 4 % `[CÓDIGO: src/app/dashboard/proyectos/[id]/finanzas/edp/crear/page.tsx:47]`.
La vista lista es real (se retiró la maqueta `MOCK_EDP`) `[CÓDIGO: .../finanzas/edp/page.tsx:4-11]` → `EstadosPagoView` (1082 líneas).
Tests: `[CÓDIGO: src/__tests__/edpUnificado.test.ts]`.

### Lo prometido que NO existe

| Promesa                                               | Veredicto                                                                                   | Evidencia                                                                                                                                                                          |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **«Detracción 4%»**                                   | **NO EXISTE.**                                                                              | Grep `detracci` / `Detracci` en todo `src/` → **0 resultados.** El único withhold similar es _retención de garantía_ (10 % por defecto), que es otra figura legal.                 |
| **«Neto que entra a tu cuenta»**                      | **NO EXISTE.**                                                                              | Grep `Neto que entra` → 0 resultados. Lo más próximo: `montoLiquidoAPagar` (neto − retención garantía), que **no incluye detracción**.                                             |
| **Alerta de sobre-consumo vs contrato**               | **NO EXISTE.** No hay detección de sobre-consumo por partida contra el contrato.            | Grep `sobre-consumo                                                                                                                                                                | sobreconsumo` → 0 resultados |
| **Alerta de partidas sin metrar**                     | **NO EXISTE.**                                                                              | Grep `partidas sin metrar                                                                                                                                                          | sin metrar` → 0 resultados   |
| **Alerta de retrocesos de acumulado**                 | **NO EXISTE.** No hay detección de que el acumulado de una partida retroceda entre semanas. | Grep `retroceso` → 1 solo resultado, y es un comentario no relacionado: `[CÓDIGO: src/lib/services/indicadoresEconomicosService.ts:119]` _"con el mismo retroceso de resiliencia"_ |
| **Alerta de atraso real vs programado** (por partida) | **PARCIAL, a nivel de obra, no de valorización**                                            | Ver abajo                                                                                                                                                                          |

### Lo más cercano: el motor de alertas de la ficha de obra

`[CÓDIGO: src/lib/domain/proyectos/fichaObra.ts:143-260]` → `alertasDeObra()`, con umbrales reales y tests `[CÓDIGO: src/lib/domain/proyectos/fichaObra.test.ts:76-81]`. Alertas que sí produce:

| Alerta                                            | Umbral                                      | Línea                  |
| ------------------------------------------------- | ------------------------------------------- | ---------------------- |
| `sobrecosto` — «Sobre presupuesto: X% usado»      | `costoPct > 100`                            | `fichaObra.ts:167-174` |
| `costo-adelantado` — «Costo adelantado al avance» | `costoPct - avancePct >= 10`                | `fichaObra.ts:175-187` |
| `atraso` — «Avance atrasado N puntos»             | `plazoPct - avancePct >= 10` (crítico ≥ 20) | `fichaObra.ts:189-200` |
| `plazo` — «Plazo vencido hace N días»             | `diasRestantes < 0`                         | `fichaObra.ts:156-165` |
| `rrhh`, `ncr`, `rdi`, `oc`, `asistencia`, `parte` | various                                     | `fichaObra.ts:146-256` |

**Diferencia clave:** son alertas de **obra** (avance vs plazo vs costo), **no de valorización** (avance vs contrato por partida, sin metrados, retrocesos). No hay «Total valorización» como KPI con alerta.

---

## 6–10. LOS 5 ASISTENTES DE IA

### Veredicto global: **EXISTEN Y FUNCIONAN (5/5)** — con desviaciones de copy en 2 de ellos.

### Evidencia de fondo, común a los cinco

| Afirmación                                     | Veredicto                                                                                     | Evidencia                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **¿Llaman a Gemini de verdad?**                | **SÍ.** Cliente real, no stub.                                                                | `[CÓDIGO: src/lib/ai/asistentes/gemini.ts:70-100]` → `new GoogleGenerativeAI(process.env.GEMINI_API_KEY)` + `getGenerativeModel` + `generateContent`                                                                                                                                                                      |
| Modelo                                         | `gemini-2.5-flash` (o `GEMINI_MODEL`)                                                         | `[CÓDIGO: gemini.ts:30, 35-37]`                                                                                                                                                                                                                                                                                           |
| Salida estructurada + validación en código     | `responseSchema` de Gemini + `zod` + 1 reintento devolviendo el error de validación al modelo | `[CÓDIGO: gemini.ts:85-89, 104-120]`                                                                                                                                                                                                                                                                                      |
| Fallo cerrado honesto sin API key              | `ErrorAsistente("ia_no_configurada")` — nunca menciona el proveedor al usuario                | `[CÓDIGO: gemini.ts:71-78]`                                                                                                                                                                                                                                                                                               |
| **¿Tienen tests?**                             | **SÍ, y pasan.**                                                                              | `npx vitest run src/lib/services/asistentes src/lib/domain/asistentes src/lib/ai/asistentes` → **52 archivos / 1137 tests, 0 fallos** (32,71 s)                                                                                                                                                                           |
| **¿El resultado se persiste o se pierde?**     | **SE PERSISTE** en las 5 colecciones propias.                                                 | `asistente_lookahead` `[lookaheadService.ts:56]` · `asistente_reportes/{yyyy-Www}` `[reporteSemanal/documento.ts:20]` · `asistente_reuniones/{id}` `[ReunionesAdminRepository.ts:27]` · `asistente_contratos` `[contratosRepository.ts:28]` · `asistente_expediente_{docs,chats,cache}` `[expedienteRepository.ts:65-67]` |
| **¿Alguno devuelve datos hardcodeados?**       | **NO.** Búsqueda de `MOCK                                                                     | mockData                                                                                                                                                                                                                                                                                                                  | dummy | fixture | HARDCODED`en`src/components/asistentes/`→ los únicos hits son`vi.mock`dentro de archivos`**tests**`, y arrays de configuración de UI (etiquetas de pestañas, opciones de filtro). | `[CÓDIGO: src/components/asistentes/**]` |
| El producto nunca dice el nombre del proveedor | Regla explícita                                                                               | `[CÓDIGO: gemini.ts:10]` → _"el proveedor jamás se nombra en mensajes al usuario (CLAUDE.md)"_                                                                                                                                                                                                                            |

### 6 · Planner de Lookahead — EXISTE Y FUNCIONA (copy: «Exporta P6 o Project» es FALSO)

- **Motor determinista:** `[CÓDIGO: src/lib/domain/asistentes/lookahead/lookaheadEngine.ts:211]`, 837 líneas, versionado (`VERSION_MOTOR_LOOKAHEAD = 1`) `[tipos.ts:13]`.
- **Rutas API:** `[CÓDIGO: src/app/api/asistentes/lookahead/route.ts:37, 63]` (`GET` sin cuota / `POST` con resumen IA) + `snapshot/route.ts` + `tarjetas/route.ts`.
- **La IA redacta, NUNCA calcula:** `[CÓDIGO: lookaheadService.ts:5-8]` → _"redacta el resumen opcional con IA (que NUNCA calcula: recibe el resultado ya calculado)"_, y hay validación de cifras no respaldadas `cifrasNoRespaldadas` `[CÓDIGO: lookaheadService.ts:36]`.
- **Tests:** `lookaheadService.test.ts` (22), `armarReporte.test.ts`, `curvaS.test.ts`, `importacionExcel.test.ts`, `tarjetasYResumen.test.ts` (15), `fechas.test.ts` (12), `restriccionesLookahead.test.ts` (3), `render.test.tsx`.

> ⚠ **Desviación de marketing:** «Exporta P6 o Project» → **FALSO**. Exporta **PDF + XLSX** `[CÓDIGO: AccionesExportar.tsx:42-74]`. Lo que hace con P6/MS Project es **importar** un `.xlsx` que el usuario exportó desde allá `[CÓDIGO: ImportadorCronograma.tsx:37, 144]`. No hay escritor `.mpp` ni `.xml` de MS Project en el repo.

### 7 · Secretario de Reuniones — EXISTE Y FUNCIONA

- **PPC real en código** (cumple ÷ planificadas), no cálculo del modelo: `[CÓDIGO: src/lib/domain/asistentes/reuniones/ppc.ts:4-5, 76-82]` → `planificadas = enSemana.length; cumplidas = ...; ppc = Math.round((cumplidas / planificadas) * 1000) / 10`. Si no hay tarjetas planificadas devuelve `null` (ni 0 % ni 100 %) `[ppc.ts:17, 82]`.
- Las causas que envía el cliente se validan contra las tarjetas realmente incumplidas por el servidor `[CÓDIGO: ppc.ts:117-126]`.
- Cita verificada contra la transcripción: `CitaBadge.tsx` + `TabActa.tsx` (26 KB).
- Persistencia: `[CÓDIGO: src/lib/repositories/asistentes/ReunionesAdminRepository.ts:27-27]`.
- Rutas: 12 endpoints (transcripción, acta/generar, agenda, compromisos, correo/enviar, ppc, pdf, estado).
- **Tests:** `reunionesService.test.ts` (33), `reunionesRutas.test.ts` (23), `transcripcion.test.ts` (27), `acta.test.ts` (21), `ppc.test.ts` (16), `agenda.test.ts` (11), `correo.test.ts` (12), `plazos.test.ts` (15), `compromisos.test.ts` (14).
- **Limitación declarada:** el propio producto dice que **no transcribe audio** `[CÓDIGO: src/app/dashboard/proyectos/[id]/asistentes/reuniones/page.tsx:24]` → _"Trabaja con texto (.txt, .vtt, .srt, .docx o pegado); no transcribe audio."_ El marketing dice «Con esta transcripción…», lo cual es compatible, pero conviene no prometer grabación→acta.

### 8 · Reporte del Domingo — EXISTE Y FUNCIONA (es el más completo de los cinco)

- **Curva S, SPI semanal y acumulado, PPC, partidas atrasadas, fotos, incidencias, metrados** — todo calculado en código.
  `[CÓDIGO: src/lib/domain/asistentes/reporteSemanal/armarReporte.ts:231-283]` · `[CÓDIGO: src/components/asistentes/reporte-semanal/VistaReporte.tsx:179-208]` · `[CÓDIGO: src/lib/domain/asistentes/reporteSemanal/presentacion.ts:64]`
- **Automatizado con Vercel Cron**, domingo 22:00 UTC: `[CÓDIGO: src/app/api/cron/reporte-semanal/route.ts:4-5, 22, 56]`.
- Persistencia + envío por correo: `[CÓDIGO: src/app/api/asistentes/reporte-semanal/{enviar,configuracion,pdf}/route.ts]` · `[CÓDIGO: src/lib/services/email/reporteSemanal.ts]`.
- PDF: `[CÓDIGO: src/lib/pdf/documentos/ReporteSemanalPdf.tsx]` (12 KB) + test `[ReporteSemanalPdf.test.tsx:40]`.
- **Tests:** `reporteSemanalService.test.ts` (30 KB), `ReporteSemanalAdminRepository.test.ts` (18 KB), `armarReporte.test.ts` (27), `curvaS.test.ts` (20), `resumen.test.ts` (34), `documento.test.ts` (21), `semana.test.ts` (29), `partidasAtrasadas.test.ts` (10), `graficoCurva.test.ts` (13), `rutas.test.ts` (26 KB).

> ⚠ **Desviación de marketing:** el texto dice «**Claude** compara programado vs real». En código **no hay Claude en ningún asistente**; los cinco usan Gemini. (También `/api/copiloto/route.ts:516` y `/api/ai/route.ts:113` usan `GEMINI_API_KEY`.)

### 9 · Revisor de Contratos — EXISTE Y FUNCIONA

- **«Si algo no está en el documento, dime que no está»** → implementado como panel explícito: `[CÓDIGO: src/components/asistentes/contratos/PanelNoEncontrado.tsx]`.
- Cada cita se verifica contra el texto de la página original, y hay visor de página con enlace a la fuente: `[CÓDIGO: CitaContrato.tsx]`, `[CÓDIGO: VisorPaginaContrato.tsx]`.
- Conflictos entre documentos: `[CÓDIGO: src/components/asistentes/contratos/PanelConflictos.tsx]`.
- Impacto de multas: `[CÓDIGO: PanelImpacto.tsx]`.
- Prompt versionado +_numbers_ verificados en código: `[CÓDIGO: src/lib/services/asistentes/revisorContratosPrompt.ts]`, `[CÓDIGO: src/lib/domain/asistentes/contratos/numeros.test.ts]` (24 tests).
- Persistencia: `[CÓDIGO: src/lib/repositories/asistentes/contratosRepository.ts:28, 92-197]` (revisiones + páginas + subcolección `resultado/base`).
- PDF: `[CÓDIGO: src/lib/pdf/documentos/RevisionContratoPdf.tsx]` (21 KB) + test.
- **Tests:** `revisorContratosService.test.ts` (**44**), `rutas.test.ts` (19 KB), `utilidades.test.ts` (35), `presentacion.test.ts` (20), `numeros.test.ts` (24).

### 10 · Cerebro del Expediente — EXISTE Y FUNCIONA

- **Búsqueda híbrida real:** BM25 + expansión de sinónimos por IA + presupuesto de páginas + verificación de **todas** las citas: `[CÓDIGO: src/lib/services/asistentes/expedienteService.ts:8-13]`.
- **«Sin coincidencias léxicas NO se llama al modelo»** → se responde «no encontré»: `[CÓDIGO: expedienteService.ts:13]`.
- Persistencia de 3 piezas: documentos + páginas, historial de chat por usuario, y caché por hash+consulta con vigencia: `[CÓDIGO: src/lib/repositories/asistentes/expedienteRepository.ts:65-67, 180-190]`.
- Archivos originales en Firebase Storage: `[CÓDIGO: expedienteRepository.ts:69-70, 151-163]`.
- Visor de la página citada: `[CÓDIGO: src/components/asistentes/expediente/VisorPagina.tsx]`.
- Cuota por consumo: `[CÓDIGO: src/lib/ai/asistentes/cuota.ts]` (12 KB) + `[CÓDIGO: src/app/api/asistentes/cuota/route.ts]`.
- **Tests:** `expedienteService.test.ts` (**40**), `respuesta.test.ts` (16), `limites.test.ts` (19), `versionado.test.ts` (21), `contexto.test.ts` (14), `sospechas.test.ts` (15), `rutas.test.ts` (16 KB), más `cache.test.ts`, `chat.test.ts`, `expansion.test.ts`, `presentacion.test.ts`.
- **Limitación declarada:** PDF escaneado sin capa de texto se detecta y se rechaza `[CÓDIGO: expedienteService.ts:22]` (`detectarEscaneado`).

> ⚠ El marketing dice «Claude busca en todo a la vez». El producto real usa Gemini, y la búsqueda es **híbrida (código BM25 primero, IA para expandir sinónimos y redactar)**, no «busca en todo a la vez» por sí sola.

---

## 11. MATRIZ DE CARGOS POR ROL

### Veredicto: **EXISTE RBAC REAL — NO EXISTE LA MATRIZ DE CARGOS DEL MARKETING**

### ¿Hay RBAC por cargo? **SÍ, y es serio.**

**Dos capas de rol**, con techo de privilegio:

| Capa                                             | Valores                       | Ubicación                                  |
| ------------------------------------------------ | ----------------------------- | ------------------------------------------ |
| **Tenancy** (la que aplican las Firestore Rules) | `owner` / `editor` / `lector` | `[CÓDIGO: src/lib/auth/rolesOrg.ts:25]`    |
| **Aplicación** (la que controla la UI)           | 11 valores `RolObrasPro`      | `[CÓDIGO: src/lib/auth/rolesOrg.ts:28-40]` |

El techo se aplica de verdad: un `editor` **jamás** obtiene `SUPER_ADMIN` `[CÓDIGO: rolesOrg.ts:53-65, 100-112]`, y el archivo documenta explícitamente el bug que corrigió (`/api/org/join` estampaba `rolAplicacion: "editor"`, que no es un `RolObrasPro`) `[CÓDIGO: rolesOrg.ts:16-17]`.

Mapa de permisos vigente (12 módulos × 11 roles): `[CÓDIGO: src/lib/domain/rbac/permissions.ts:28-61]`, consumido por `usePermissions().canAccess()` y derivado —nunca reescrito a mano— por la pantalla de matriz `[CÓDIGO: src/app/dashboard/configuracion/roles-rbac/page.tsx:216-220]`.

Tests: `[CÓDIGO: src/lib/domain/rbac/permissions.test.ts]`, `[CÓDIGO: src/__tests__/rolesOrg.test.ts]`, `[CÓDIGO: src/__tests__/firestore.rules.test.ts:700]`.

### ¿La segmentación por rol del marketing? **NO EXISTE**

| Rol del marketing   | ¿Existe en el código?                                                                                                                                                                                                                           |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **RESIDENTE**       | **NO EXISTE.** Ningún `RolObrasPro`. El más cercano es `JEFE_TERRENO` (`"Jefe de Terreno"`), que es un rol de empresa, no un cargo de obra.                                                                                                     |
| **SUPERVISOR**      | **NO EXISTE.** El nombre aparece solo como `UserRole` **muerto** en `src/lib/theme.ts:123`, dentro de un bloque que el propio archivo declara código muerto `[CÓDIGO: src/lib/theme.ts:110-120]`.                                               |
| **PLANNER**         | **NO EXISTE.**                                                                                                                                                                                                                                  |
| **OFICINA TÉCNICA** | **NO EXISTE en el RBAC vigente.** Aparece solo como `oficina_tecnica` en el `UserRole` muerto `[CÓDIGO: src/lib/theme.ts:125]` y como etiqueta en un PDF de contrato `[CÓDIGO: src/lib/services/pdf/generators/ContratoPdfDocument.tsx:92-94]`. |
| **GERENTE**         | **PARCIAL.** Existe `GERENTE_PROYECTO` `[CÓDIGO: rolesOrg.ts:31, 192]`.                                                                                                                                                                         |

**Rol real más cercano por concepto:** `ITO` — _"Revisa la obra y su documentación. Nunca escribe."_ `[CÓDIGO: src/app/dashboard/configuracion/roles-rbac/page.tsx:133-138]`. Es el **único** «qué NUNCA delega» que existe en el producto, y está escrito como descripción, no como matriz.

### ¿La landing muestra la matriz de cargos? **NO.**

`[CÓDIGO: src/app/page-client.tsx:26-52]` — las 12 secciones de la landing son: `Hero`, `Cobertura`, `FlujoObra`, `Normativa`, `WorkerPortal`, `Pricing`, `Exportaciones`, `Security`, `AccesoAnticipado`, `FAQ`, `FinalCTA`, `Footer`, `DemoHost`. **Ninguna es una matriz de cargos.**
Grep `matriz de cargos|matrizDeCargos|para cada cargo|NUNCA delega|nunca delega` en todo `src/` → **0 resultados**.

### La estructura narrativa del marketing («qué hace / qué le duele / qué hace Claude por él / qué NUNCA delega») no existe en ninguna forma

Lo que hay es `/dashboard/configuracion/roles-rbac/page.tsx`: una matriz **rol × módulo** de lectura/escritura, declarada explícitamente como **referencia, no administración** `[CÓDIGO: roles-rbac/page.tsx:4, 244-249]`.

> **Dato de riesgo dentro de la propia pantalla:** la matriz afirma que _«Cliente y Subcontratista no tienen ningún módulo habilitado: el portal externo todavía no existe»_ `[CÓDIGO: roles-rbac/page.tsx:546-548]`. Pero el portal externo **sí existe**: 25 rutas bajo `src/app/portal/` y 30 endpoints bajo `src/app/api/portal/` (incluyendo `/api/portal/verificar/[id]` con sus tests). **La pantalla está desactualizada respecto del código.** Es una afirmación falsa dentro del producto.

---

## 12. HALLAZGOS TRANSVERSALES

### 12.1 Lo que el marketing nombra «Claude» y el código no tiene

| Marketing                                                 | Código                              |
| --------------------------------------------------------- | ----------------------------------- |
| «Claude compara programado vs real» (Reporte del Domingo) | `gemini-2.5-flash` `[gemini.ts:30]` |
| «Claude busca en todo a la vez» (Cerebro del Expediente)  | `gemini-2.5-flash` `[gemini.ts:30]` |

`GEMINI_API_KEY` es la única clave de modelo referenciada en el repo `[grep: gemini.ts:71, licitacionBasesAiService.ts:178, /api/gemini/chat/route.ts:42, /api/ai/route.ts:18, /api/copiloto/route.ts:516]`. **No hay ninguna integración de Claude/Anthropic.**

### 12.2 `/api/portal/verificar/[id]` — no pertenece a este alcance

Se verificó porque estaba en la lista de la tarea. Es **verificación pública de documentos de RRHH** (liquidaciones y contratos de trabajo), sin sesión, por código de un solo uso: `[CÓDIGO: src/app/portal/verificar/[id]/page.tsx:3-13, 25-38]` · `[CÓDIGO: src/app/api/portal/verificar/[id]/route.ts]` (8.244 B) · tests `[CÓDIGO: src/app/api/portal/verificar/[id]/__tests__/route.test.ts]` (8.408 B). **Real y bien construido, pero sin relación con ninguna de las 5 apps de obra ni con los asistentes.**

### 12.3 Problema sistémico detectado: motor huérfano

Se encontraron al menos **3 servicios implementados y nunca cableados**, todos con el patrón «la página era una maqueta, ahora monta la herramienta real»:

| Servicio                                                          | Estado                                                                            |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `uploadParteDiarioFoto` `[src/lib/services/storageService.ts:12]` | **Código muerto.** Único uso de `compressImageForUpload` en obra. Nadie lo llama. |
| Lacompression de imágenes del parte diario                        | **No conectada.** Se guarda base64 crudo.                                         |
| La matriz RBAC vs. el portal de trabajadores                      | **Desincronizada** (§11).                                                         |

Esto sugiere un patrón de deuda: **la lógica se construye y se cablea en fases distintas, y no hay un check que detecte funciones exportadas sin ningún call-site.** Un `knip`/`ts-prune` en CI lo habría atrapado.

---

## 13. TABLA DE VEREDICTOS

| #   | Ítem de marketing                                              | Veredicto                                                                                                                                                                                                                                                                      | Confianza |
| --- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------- |
| 1   | **Parte diario desde el celular**                              | 🟡 **EXISTE PARCIAL** — UI + Firestore reales. **NO**: PDF, foto comprimida, geolocalización, QR (el QR es de RRHH), equipos. **Maquetas**: estado presente hardcodeado, acumulado físico filled con costo, especialidad "General". Sin tests.                                 | Alta      |
| 2   | **Panel fotográfico**                                          | 🔴 **NO EXISTE** — sin ruta, componente, servicio ni dominio.                                                                                                                                                                                                                  | Muy alta  |
| 3   | **Calculadora de metrados (estribos)**                         | 🟠 **EXISTE LA RUTA, NO EL MOTOR** — **cero** parser de `1@.05, 8@.10, rto@.25`. Solo espaciado uniforme; devuelve solo kg, no m³/m²/kg, no dibuja esquema.                                                                                                                    | Muy alta  |
| 4   | **Tablero de restricciones**                                   | 🟢 **EXISTE Y FUNCIONA** — motor determinista de 837 líneas + PDF + Excel con las columnas correctas. Estados reales difieren de los anunciados; «cuadrillas» y «planos» son proxies.                                                                                          | Alta      |
| 5   | **Control de valorización**                                    | 🟡 **EXISTE PARCIAL / OTRO CONCEPTO** — EDP real (bruto + IVA + retención garantía 10 %), pero **NO**: detracción 4 %, «neto que entra a tu cuenta», sobre-consumo vs contrato, partidas sin metrar, retrocesos de acumulado. Hay alertas a nivel de obra, no de valorización. | Alta      |
| 6   | **Asistente: Planner de Lookahead**                            | 🟢 **EXISTE Y FUNCIONA** — pero «Exporta P6 o Project» es **falso** (exporta PDF/XLSX; P6 solo se importa).                                                                                                                                                                    | Alta      |
| 7   | **Asistente: Secretario de Reuniones**                         | 🟢 **EXISTE Y FUNCIONA** — PPC en código. No transcribe audio (el producto lo dice).                                                                                                                                                                                           | Alta      |
| 8   | **Asistente: Reporte del Domingo**                             | 🟢 **EXISTE Y FUNCIONA** — completo, con Vercel Cron. Usa Gemini, no Claude.                                                                                                                                                                                                   | Alta      |
| 9   | **Asistente: Revisor de Contratos**                            | 🟢 **EXISTE Y FUNCIONA** — 44 tests, citas verificadas, panel «no encontrado».                                                                                                                                                                                                 | Alta      |
| 10  | **Asistente: Cerebro del Expediente**                          | 🟢 **EXISTE Y FUNCIONA** — BM25 + expansión + verificación de citas, 40 tests.                                                                                                                                                                                                 | Alta      |
| 11  | **Matriz de cargos (residente/supervisor/planner/OT/gerente)** | 🔴 **NO EXISTE** la matriz del marketing. **SÍ** hay RBAC real de 11 roles de empresa. 3 de los 5 cargos no existen; `oficina_tecnica` solo en código muerto; la landing no muestra ninguna matriz por cargo.                                                                  | Muy alta  |

### Números de la evidencia

- **Tests de asistentes:** 52 archivos / **1137 tests, 0 fallos**.
- **Tests de parte diario:** **0**.
- **Módulos realmente montados de los 3 que se sospechaban maqueta (gas/sanitario/térmico):** 3/3, con API y avisos de validación.

---

## 14. RIESGO REPUTACIONAL DIRECTO

Lo que el marketing promete y **no existe en código**, ordenado por gravedad:

| #   | Promesa                                                                                                                                          | Gravedad      | Por qué                                                                                                                                                                                                                                           |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **App «Panel fotográfico»** completa (contador, botón agregar, exportar PDF)                                                                     | 🔴 **Máxima** | Es una _app inteira_ del top-5, con UI descrita al detalle. No hay ni una línea de código. Cualquier prospecto que la pida recibe un 404.                                                                                                         |
| 2   | **Calculadora de estribos por notación de plano** (`1@.05, 8@.10, rto@.25` → m³/m²/kg + esquema)                                                 | 🔴 **Máxima** | Es la demo técnica más concreta del material («84 estribos, contados solos»). Existe un módulo llamado «estribos» que hace algo _distinto y más pobre_. Riesgo máximo de decepción y de lectura como engaño: el nombre coincide, la capacidad no. |
| 3   | **«Detracción 4%» y «Neto que entra a tu cuenta»**                                                                                               | 🔴 **Máxima** | Son cifras que un constructor adjudicaría. El código tiene retención de garantía al 10 % y ningún concepto de detracción. Afirmar una tasa legal que el producto no calcula es la clase de error que un mandante detecta en la primera factura.   |
| 4   | **4 alertas de desviación de valorización** (sobre-consumo vs contrato, partidas sin metrar, retrocesos de acumulado, atraso real vs programado) | 🟠 **Alta**   | Ninguna existe. Hay un motor de alertas de obra que es **otro** y funciona. Mezclar ambos en el discurso es engañoso aunque el motor de obra sea real.                                                                                            |
| 5   | **PDF de 1 página del parte diario**                                                                                                             | 🟠 **Alta**   | El flujo «llenas 4 datos y te devuelve el parte listo para enviar al residente» se rompe al final: el dato se guarda, el documento no se genera.                                                                                                  |
| 6   | **«Exporta P6 o Project»**                                                                                                                       | 🟠 **Alta**   | Invierte la dirección real: ObraPro **importa** de P6/MS Project (xlsx); no exporta a ellos. Un planner que intente el flujo completo se traba en el último clic.                                                                                 |
| 7   | **Matriz de cargos** (RESIDENTE, SUPERVISOR, PLANNER, OFICINA TÉCNICA, GERENTE) con «qué NUNCA delega»                                           | 🟠 **Alta**   | Es el eje del posicionamiento por rol. El producto segmenta por **área de empresa** (bodeguero, contador, RRHH), no por cargo de obra. Y la landing no lo muestra.                                                                                |
| 8   | **Matriz de cargos en la landing**                                                                                                               | 🟡 **Media**  | No es un bug, es una pieza de contenido faltante: fácil de construir reutilizando `PERMISSIONS`.                                                                                                                                                  |
| 9   | **Geolocalización y foto comprimida en el parte diario**                                                                                         | 🟡 **Media**  | El texto las da por existentes. El geocerca solo existe en el QR de RRHH; las fotos se guardan en base64 sin comprimir, contra un documento de Firestore de 1 MiB.                                                                                |
| 10  | **«Claude»** en los 5 asistentes                                                                                                                 | 🟡 **Media**  | Tecnicamente menor (es un modelo de IA de calidad equivalente o superior), pero es una afirmación verificable y falsa. Un técnico que abra DevTools lo ve. El propio código prohíbe nombrar al proveedor al usuario.                              |
| 11  | **«cuadrillas» y «planos» en el cruce del lookahead**                                                                                            | 🟡 **Media**  | Se cruza Plan-semanal (proxy de cuadrillas) y RDIs (etiquetado como `planos_rfi`). La UI lo admite por actividad (`No se pudo verificar con: …`) pero la tarjeta de marketing no.                                                                 |

### Recomendación mínima de mitigación

1. **O bien se construyen** las 3 apps faltantes (panel fotográfico, parser de estribos, detracción + alertas de valorización) — son la brecha de mayor impacto comercial.
2. **O bien se reescribe el material** para que describa lo que existe. El producto es **materialmente mejor** que el discurso en 5 de los 11 puntos (5 asistentes reales con 1137 tests, motor determinista de restricciones, PPC en código, reporte del domingo automatizado, RBAC de dos capas). Decir menos y mejor es la jugada de menor riesgo y mayor credibilidad.

> **Dato de apoyo para la decisión:** el propio repo ya practica la honestidad en otros lugares — p.ej. la ficha de obra dice _"no se listan archivos de ejemplo que no existen"_ `[CÓDIGO: src/app/dashboard/proyectos/[id]/documentacion/page.tsx:20]` y el catálogo de asistentes declara _"sin prometer lo que no está construido"_ `[CÓDIGO: src/config/asistentes.ts:7-11]`. El estándar interno ya existe; el material de marketing está por debajo de él.

---

## ANEXO · Reproducibilidad

```powershell
# Suite de los asistentes (resultado: 52 files / 1137 tests, 0 fallos)
npx vitest run src/lib/services/asistentes src/lib/domain/asistentes src/lib/ai/asistentes

# Búsquedas de ausencia ejecutadas (todas → 0 resultados salvo indicación)
Select-String -Path (gci src -Recurse -Include *.ts,*.tsx) -Pattern 'rto@|split\("@"\)|\d@\.\d'
Select-String -Path (gci src -Recurse -Include *.ts,*.tsx) -Pattern 'detracci|Detracci'
Select-String -Path (gci src -Recurse -Include *.ts,*.tsx) -Pattern 'sobre-consumo|sobreconsumo|retroceso|partidas sin metrar'
Select-String -Path (gci src -Recurse -Include *.ts,*.tsx) -Pattern 'matriz de cargos|NUNCA delega|nunca delega'
Select-String -Path (gci src -Recurse -Include *.ts,*.tsx) -Pattern 'panel fotográfico|panel-foto|FotoPanel|registro fotográfico|galeria'
# → ÚNICA coincidencia: uploadParteDiarioFoto (su propia definición) = código muerto
Select-String -Path (gci src -Recurse -Include *.ts,*.tsx) -Pattern 'uploadParteDiarioFoto'
```

**Limitación declarada de esta auditoría:** verificación estática + suite de tests. No se ejecutó la app contra Firestore real ni se invocó Gemini con una `GEMINI_API_KEY` real, por lo que no se afirma que las llamadas al proveedor funcionen en producción — solo que el código de cliente es real y no un stub, y que su ruta de error está cubierta por tests (`gemini.test.ts:213-221` prueba el caso sin `GEMINI_API_KEY`).
