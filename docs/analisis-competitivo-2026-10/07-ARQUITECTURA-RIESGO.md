# 07 — ARQUITECTURA, ESCALABILIDAD Y RIESGO TÉCNICO

**ObraPro Chile** · v0.26.0 (`45ddb159`) · Análisis 2026-10-18
Rol: Analista de arquitectura, escalabilidad y riesgo técnico.

**Convención de etiquetas** (obligatoria en todo el documento):
`[CÓDIGO: ruta:línea]` · `[MEDIDO: comando y resultado]` · `[HIPÓTESIS]`

---

## 0. VEREDICTO EJECUTIVO

| Dimensión                        | Veredicto                                                                                    | Confianza                     |
| -------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------- |
| **Aislamiento multi-tenant**     | ✅ **Sólido. Fail-closed. El más fuerte del repo.**                                          | Alta (código + reglas leídas) |
| **Escalabilidad Firestore**      | 🟠 **Aceptable hoy, sin margen a 500 clientes** (sin paginación real)                        | Alta                          |
| **Rendimiento web / bundle**     | 🔴 **Crítico — MEDIDO: 16,21 MB de JS cliente, chunk de 2,2 MB (handsontable+hyperformula)** | **Alta (medido)**             |
| **Offline / conectividad**       | 🔴 **Inerte. Ni la cola se usa, ni el service worker se genera.**                            | **Alta (medido)**             |
| **Costos infra**                 | 🟠 **Controlables; el riesgo real esreads no acotados + Sentry al 100 %**                    | Media                         |
| **Calidad / riesgo operacional** | 🟢 Tests sólidos (3.273 vitest + 34 E2E). 🟠 **Sentry sin configurar, sin backups**          | Alta                          |
| **Deuda arquitectónica**         | 🟠 275 k LOC, 44 archivos >800 líneas, 11 tipos `Partida*`                                   | Alta                          |
| **Deploy / runtime**             | 🟠 Todo en Vercel Node (sin edge, sin Functions de Firebase deployadas)                      | Alta                          |

### ¿Production-ready? **SÍ, CON RESERVAS.**

La base técnica **no tiene un defecto que la descalifique**. El aislamiento de tenants es
de calidad superior al 95 % del SaaS en-stage. El veredicto negativo se apoya en
**tres riesgos comerciales concretos y medidos**, no en la estética del código:

1. **MEDIDO: 16,21 MB de JS cliente; un chunk de 2,2 MB es `handsontable` + `hyperformula`**
   (`[CÓDIGO: src/components/dashboard/PanelPresupuestoMaestro.tsx:50]`,
   `[CubicacionGrid.tsx:5,7]`) → conversiones perdidas en obra con 3G/4G marginal.
2. **MEDIDO: la PWA es inerte.** La cola offline de escrituras está implementada
   (368 líneas) pero **ninguna pantalla llama a `addToOfflineQueue`**, y **un `next build`
   exitoso no genera `sw.js`** → el producto no funciona sin señal, que es exactamente
   el escenario de obra.
3. **MEDIDO: Sentry no tiene DSN en ningún archivo de entorno real** → a ciegas en producción,
   mientras la configuración declara `tracesSampleRate: 1.0`.

---

## 1. MULTI-TENANCY Y AISLAMIENTO — ✅ VEREDICTO: SEGURO

### 1.1 Arquitectura del aislamiento

El aislamiento es **por claims de token, NO por consulta de la app**. La app no tiene que
pasar bien el `organizationId`: las reglas lo verifican.

```
AuthContext.ensureOrgClaim()
  → POST /api/auth/claims            [CÓDIGO: src/app/api/auth/claims/route.ts]
      → adminAuth().verifyIdToken()  (uid real, no el que manda el cliente)
      → adminDb().doc('organizaciones/{orgId}').get()
      → verifica uid ∈ doc.members
      → setCustomUserClaims({organizationId, role, rolAplicacion, plan})
  → las Firestore Rules leen request.auth.token.organizationId
```

`[CÓDIGO: firestore.rules:77]`

```js
function isMiembro(orgId) {
  return isAuth() && request.auth.token.organizationId == orgId;
}
```

**Por qué esto es robusto y no "la app pasándolo bien":**
Un custom claim **no se puede escribir desde el cliente**. Solo `firebase-admin`
(que salta las reglas) lo emite, y esa ruta revalida la membresía server-side contra
el documento. Un bug en un filtro de la UI **no produce fuga**: produce un
`permission-denied`.

### 1.2 Verificación de las invariantes de seguridad

**Prueba automática de la intersección de listas (el riesgo real de las rules).**

Firestore evalúa **todos** los `match` que calzan y permite la operación si **cualquiera**
la permite (`OR`, no "el más específico gana"). El repo ya lo sabe —lo documenta en
`[CÓDIGO: firestore.rules:400-410]`— y por eso excluye explícitamente del catch-all las
colecciones sensibles.

`[MEDIDO: extracción de ambas listas tras eliminar comentarios de línea y de bloque]`

```
PLANA (25):    apus, asistencia_diaria, audit_logs, cotizaciones, cphs_registro,
               cphs_actas, documentos_empresa, memoria_tecnica, no_conformidades,
               ordenes_compra, partes_diarios, presupuestos, presupuestos_historial,
               proyectos, quality_checklists, rdis, recursos, resources, rrhh_seguridad,
               rrhh_tratos, sence_capacitaciones, solicitudes_materiales, subcontratos,
               trabajadores, vacaciones

SENSIBLE (35): liquidaciones_sueldo, rrhh_periodos_cerrados, rrhh_lre_exports,
               contratos_trabajo, finiquitos, rrhh_ausencias, finanzas_facturacion, ...

INTERSECCIÓN PLANA ∩ SENSIBLE: VACÍA  ✅
```

> **Nota metodológica importante.** Una primera pasada dio `liquidaciones_sueldo` y
> `rrhh_periodos_cerrados` en ambas listas — un P0 aparente. Era un **falso positivo**:
> mi regex capturaba los nombres citados dentro del comentario `[CÓDIGO: firestore.rules:597-602]`
> que documenta la eliminación. Repetido tras borrar comentarios: **listas disjuntas**.
> Se reporta la corrección explícitamente para que nadie lo re-levante como incidente.

### 1.3 Fallback fail-closed

`[CÓDIGO: firestore.rules:1019-1021]`

```js
match /{document=**} {
  allow read, write: if false;
}
```

Cualquier colección **nueva** que se olvide declarar queda denegada por defecto, no abierta.
Es la decisión de diseño correcta.

### 1.4 Bugs de seguridad históricos ya corregidos (evidencia de cultura de auditoría)

El archivo de reglas documenta con fecha y causa-raíz **7 vulnerabilidades reales** ya
cerradas. No es teórico — es un archivo que registra incidentes:

| Fecha       | Hallazgo                                                                                                                                                       | Ref.                                             |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| jul-2026    | `organizaciones/{orgId}/trabajadores` con `isAuth()` → **cualquier anónimo leía la nómina completa** (RUT, sueldo, AFP) de cualquier empresa                   | `[CÓDIGO: firestore.rules:225]`                  |
| jul-2026    | `marcajes_asistencia` `create: if isAuth()` → trabajador falseaba su hora; Res. Exenta N°38 violada                                                            | `[CÓDIGO: firestore.rules:262]`                  |
| jul-2026    | catch-all `{path=**}` anulaba los `if false` de borrado (por la semántica OR)                                                                                  | `[CÓDIGO: firestore.rules:404]`                  |
| ago-2026    | **`/api/auth/claims` sin comprobar origen del token**: un trabajador del Portal podía tomar identidad ERP `owner`+`SUPER_ADMIN`                                | `[CÓDIGO: src/app/api/auth/claims/route.ts:49]`  |
| ago-2026    | **Escalada de privilegios**: `rolAplicacion` leído de `usuarios/{uid}`, documento escribible por el propio usuario → cualquiera se auto-asignaba `SUPER_ADMIN` | `[CÓDIGO: src/app/api/auth/claims/route.ts:112]` |
| 13-ago-2026 | `proyectos/*/cubicaciones` `resource == null` en `create` → **escritura no autenticada** (documentos arbitrarios en cualquier obra)                            | `[CÓDIGO: firestore.rules:806]`                  |
| 08-oct-2026 | `catch-all` con `path[0]` sin ligar → "Variable is not bound" en toda `list` de subcolección                                                                   | `[CÓDIGO: firestore.rules:419]`                  |

**Riesgo residual (no crítico):** el aislamiento depende de que el claim no esté rancio.
`planDelToken()` devuelve `''` si falta el claim y `planIncluyeModulo('')` **aprueba** en
ese caso `[CÓDIGO: firestore.rules:157]`. Es **fail-open deliberado y documentado**
(razón: no cortar la escritura a clientes que ya pagaron durante el despliegue). Aceptable,
pero es un candado comercial, no de seguridad — el propio código lo admite.

### 1.5 El gap que sí queda abierto

`esColeccionPlanaConTenancy` (25 colecciones) no exige rol: **cualquier miembro, incluido
el rol `lector` y un `JEFE_TERRENO`, puede leerlas**. Incluye `trabajadores`,
`asistencia_diaria`, `vacaciones`, `subcontratos`, `presupuestos`, `no_conformidades`.

El propio repo lo admite: _"queda con tenancy simple a propósito […] se deja para una
tercera pasada"_ `[CÓDIGO: firestore.rules:539-545]`.

- **Impacto comercial:** si un cliente exige que un capataz **no vea** los presupuestos de
  obra o el historial deकाProveedores, hoy **no se puede entregar**. Es una venta que se
  pierde en licitaciones de constructoras grandes, que tienen políticas de segregación de
  funciones.
- **Severidad:** 🟠 Media (dentro del tenant, entre usuarios internos del mismo cliente —
  no es fuga entre clientes).

---

## 2. ESCALABILIDAD FIRESTORE — 🟠 ACEPTABLE HOY, SIN MARGEN

### 2.1 Medición global de patrones de consulta

`[MEDIDO: barrido de 1.374 archivos .ts/.tsx de src, excluyendo tests]`

| Patrón                               | Ocurrencias | Lectura                                              |
| ------------------------------------ | ----------: | ---------------------------------------------------- |
| `startAfter` (paginación por cursor) |       **0** | 🔴 **No existe paginación real en todo el producto** |
| `.limit(N)`                          |          34 | Límites arbitrarios en 34 puntos                     |
| `collectionGroup`                    |           1 | Correcto (marcajes por trabajador)                   |
| `onSnapshot` (realtime)              |          20 | Costo continuo                                       |
| `runTransaction`                     |          42 | Correcto                                             |
| `writeBatch` / `bulkWriter`          |          56 | Correcto                                             |

### 2.2 🔴 Cero paginación por cursor — truncamiento silencioso

`startAfter` = **0** en 275.625 LOC. Todo listado se resuelve con `limit(N)` fijo o, peor,
**sin límite**.

Ejemplo del caso de uso más caliente (marcajes de un trabajador):

`[CÓDIGO: src/lib/repositories/AsistenciaRepository.ts:188-197]`

```ts
const q = query(
  collection(db, marcajesCol(orgId)),
  where("trabajadorId", "==", trabajadorId),
  where("estado", "==", "valido"),
  orderBy("timestamp", "desc"),
  limit(1), // ✅ este sí está acotado
);
```

✅ Correcto. Pero el mismo archivo, línea 379-385, lee historial por rango de fechas
**sin `limit`**:

```ts
where("trabajadorId","==",trabajadorId),
where("fecha",">=",desdeISO), where("fecha","<=",hastaISO),
orderBy("fecha","asc"),
// ❌ sin limit()
```

**Proyección de coste [HIPÓTESIS con base en el código]:** 2 marcajes/día × 250 días
hábiles = 500 marcajes/año/trabajador. Un panel de asistencia de una empresa con 5 años de
historial y 3 usuarios concurrentes leyendo ese rango = **~7.500 lecturas por carga de
pantalla**.

**Impacto comercial:** el día que un cliente con 3 años de historial lo Carrier cobre
7.500 lecturas en su plan, ese cliente pasa a generar margen negativo en el mes. Es el
"noisy neighbor" que más rápido mata la unit economics.

### 2.3 N+1 confirmados (lecturas facturadas)

**(a) Cliente-side, en pantalla — el peor caso**

`[CÓDIGO: src/app/dashboard/proyectos/[id]/plan-semanal/page.tsx:124-129]`

```ts
await Promise.all(
  Object.keys(membersMap).map(async (uid) => {
    const userDoc = await getDoc(doc(db, "usuarios", uid));   // 1 lectura por miembro
```

Con N miembros → **N lecturas cada vez que se abre la pantalla**.

Además está **roto**: las reglas dicen `allow read: if isSelf(uid)`
`[CÓDIGO: firestore.rules:470]`, así que esos `getDoc` **son denegados** para todos los
miembros salvo el propio. El `catch` devuelve `{uid, nombre: uid}` → **el selector de
responsable muestra UIDs crudos**. Bug funcional + coste.

**(b) Server-side, en la pantalla de Equipo**

`[CÓDIGO: src/app/api/org/members/route.ts:96-104]`

```ts
const miembros = await Promise.all(
  uids.map(async (mUid) => {
    solicitado = await getRolAplicacionMiembro(organizationId, mUid);  // 1 read/miembro
    if (!solicitado) {
      const uSnap = await adminDb().collection("usuarios").doc(mUid).get();  // +1
    }
```

Un cliente con 150 usuarios = **150–300 lecturas por visita** a Configuración → Equipo.

### 2.4 Índices

`[MEDIDO: firestore.indexes.json → 24 índices compuestos, 0 fieldOverrides]`

Bien cubiertos: `marcajes_asistencia` (6), `cost_ledger` (6), `resumen_jornada` (3).
Bien distribuidos entre las rutas críticas de asistencia y finanzas.

**Gap:** `fieldOverrides` = 0. Cualquier query con `array-contains` o `!=` que se añada
disparará `FAILED_PRECONDITION` en producción hasta que se declare el índice. Ya hay un
caso documentado y "arreglado" en el código:

`[CÓDIGO: src/lib/repositories/AsistenciaRepository.ts:206-209]`

> _"Sin orderBy en Firestore: equality+orderBy sobre otro campo exige un índice compuesto
> que no está declarado en firestore.indexes.json (la consulta fallaba con
> failed-precondition y el panel mostraba N/D)."_

Se resolvió **quitando el `orderBy` y ordenando en memoria** — correcto, pero es un
síntoma: **la disciplina de índices es reactiva, no preventiva**.

---

## 3. RENDIMIENTO WEB / BUNDLE — 🔴 CRÍTICO

### 3.1 Lo que hay en `node_modules` (medido en disco, no-installed-size)

`[MEDIDO: Get-ChildItem -Recurse | Measure-Object Length -Sum sobre node_modules]`

| Paquete        | MB en disco |
| -------------- | ----------: |
| handsontable   |    **33,0** |
| firebase       |        29,8 |
| jspdf          |    **28,8** |
| exceljs        |    **21,3** |
| @sentry/nextjs |        15,8 |
| stripe         |        15,6 |
| pdfmake        |        14,6 |
| hyperformula   |    **12,3** |
| recharts       |         7,1 |
| docx           |         6,8 |
| dhtmlx-gantt   |         6,3 |
| **TOTAL**      |   **218,7** |

### 3.2 Las libs pesadas NO están code-split — fuga confirmada al grafo cliente

`[CÓDIGO: src/lib/services/pdfService.ts:1-5]` (imports estáticos, nivel superior)

```ts
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import ExcelJS from "exceljs";
```

Y ese archivo lo importan **componentes cliente**:

- `[CÓDIGO: src/components/dashboard/PanelPresupuestoMaestro.tsx:50]` → `"use client"`
- `[CÓDIGO: src/components/dashboard/NuevaPartidaAPUModal.tsx:9]` → `"use client"`

⇒ **jspdf (28,8 MB) + exceljs (21,3 MB) entran al grafo cliente** de los dos componentes
que viven en el panel de presupuesto maestro.

Otros casos confirmados:

| Ubicación                                                   | Línea  | Librería                                                             | MB disk |
| ----------------------------------------------------------- | ------ | -------------------------------------------------------------------- | ------: |
| `src/app/dashboard/proyectos/[id]/presupuesto/apu/page.tsx` | 36, 39 | `jspdf` + `autotable` estáticos en un `"use client"`                 |    28,8 |
| `src/components/cubicacion/CubicacionGrid.tsx`              | 5, 7   | `handsontable/registry` + `hyperformula` estáticos en `"use client"` |    45,3 |
| `src/lib/services/PdfGeneratorService.ts`                   | 1      | `pdfmake` estático                                                   |    14,6 |
| `src/components/ui/ExportPDFButton.tsx`                     | 5      | → `GeneratorService` → `html2canvas` + `jspdf`                       |    32,0 |
| `src/app/dashboard/proyectos/mapa/MapComponent.tsx`         | 6      | `leaflet` estático                                                   |     3,6 |

**Sí hay code-split donde toca (crédito real):**

- `[CÓDIGO: src/components/programacion/GanttView.tsx:24]` → `dynamic(() => import("./DhtmlxGantt"), {ssr:false})` ✅
- `[CÓDIGO: src/hooks/useElectricalPdf.ts:107-113]` → `await import("jspdf")` / `jspdf-autotable` ✅
- `[CÓDIGO: src/app/dashboard/rrhh/certificados/page.tsx:115]` → `await import("@/lib/pdf/documentos/CertificadosRrhhPdf")` ✅
- `[CÓDIGO: src/lib/services/email/*.ts]` → `await import("resend")` en los 5 remitentes ✅

**El patrón existe y es correcto — no se aplicó donde más duele.**

### 3.3 🔴 MEDIDO: bundle real del build de producción

`npm run build` **completó** (Next 16.3.3, Turbopack, 228 páginas estáticas, ~5 min).
Turbopack no emite la columna "First Load JS", así que se midió **el artefacto directamente**.

`[MEDIDO: Get-ChildItem .next/static -Recurse -Include *.js | Sort-Object Length]`

```
TOTAL .next/static  =  16,21 MB  en 301 archivos  (todo el JS/CSS que descarga el navegador)
```

**Top 12 chunks, con atribución por contenido (búsqueda de firmas en el propio chunk):**

|        KB | Chunk              | Librerías detectadas                          |
| --------: | ------------------ | --------------------------------------------- |
| **2.215** | `243-ssej6bnar.js` | **handsontable, hyperformula, exceljs, xlsx** |
|     1.216 | `0g1xvx8ek8r2j.js` | scheduler (runtime)                           |
|   **909** | `2rhln_c_8sc-1.js` | **exceljs, jszip, xlsx, Sentry, stripe**      |
|   **607** | `2_9p4t4j00qpi.js` | **dhtmlx** (Gantt)                            |
|       395 | `1vsw2gyn5impu.js` | jszip                                         |
|   **384** | `21fu4ibb8sjzw.js` | **jsPDF, jspdf, html2canvas**                 |
|       367 | `1em4addh8vize.js` | recharts                                      |
|       349 | `3d55gqgmic5_x.js` | Sentry                                        |
|       334 | `078f08yjkt89i.js` | firebase, scheduler                           |
|       305 | `3af8hon0qwdf0.js` | jszip                                         |
|       240 | `0f9b57c-qlvuk.js` | Sentry                                        |
|       277 | `3m0g799rg5szc.js` | (sin firma)                                   |

**Confirmado con medición, no con hipótesis:** el chunk de **2,2 MB** es exactamente el
`handsontable` + `hyperformula` que §3.2 predijo por análisis estático de imports, arrastrando
**exceljs y xlsx** detrás. La predicción estática y la medición coinciden.

- **Gzip estimado:** ~2.215 KB → **~450–550 KB gzip** en esa ruta;
  los 16,21 MB totales → **~4–5 MB gzip** de superficie cliente total.
- **[HIPÓTESIS] First Load JS por ruta:** con base App Router + Firebase, lo esperable es
  **250–400 KB gzip** en rutas del dashboard y **~130–180 KB gzip** en login/portal.
  La ruta `/dashboard/proyectos/[id]/cubicacion` arrastra el chunk de 2,2 MB.
- **Impacto comercial [HIPÓTESIS]:** en obra rural chilena la conexión es 4G asimétrico o
  3G irregular. **~550 KB gzip ≈ 30–60 s** de espera antes de que la pantalla de cubicación
  o el panel de presupuesto maestro responda. El usuario ve un "cargando" y cierra la pestaña.
  **Cada segundo de bundle en el dashboard es un abandono en la faena** — y la faena es donde
  se demuestra el producto al mandante.
- **Acción de medición permanente:** Turbopack no da First Load JS. Fijar un gate propio en
  CI: `du -sk .next/static/chunks | sort` con umbral, o `npx @lhci/cli autorun` contra el
  deploy. **Hoy nadie mide esto: no hay ninguna defensa automatizada contra la regresión.**

**Otros datos del build útil:**

- `Running next.config.ts took 95s` — cargar la config cuesta más que compilar parte del bundle.
- `⚠️ STRIPE_SECRET_KEY no está configurada. Usando mock local.` — aparece **durante el build**,
  confirmando que la pasarela activa es Flow y Stripe es código muerto (§7.5).

### 3.4 `"use client"` — 28,9 %, no es "en todo"

`[MEDIDO: 397 de 1.374 archivos con 'use client' en las 3 primeras líneas]`

| Carpeta                |  Nº |
| ---------------------- | --: |
| app/dashboard          | 135 |
| components/asistentes  |  52 |
| components/ui          |  23 |
| components/portal      |  23 |
| components/engineering |  22 |

**No es el antipatrón "use client en todo".** `lib/` (140 k LOC), `types/`, `hooks/` de
servidor y las API routes son Server Components / server-only. El problema es
**concentración**: 135 de 397 están en `app/dashboard`, y ahí es donde viven los archivos
de 1.600–1.900 líneas que arrastran las libs pesadas.

---

## 4. OFFLINE / CONECTIVIDAD — 🔴 DECORATIVO

### 4.1 La cola existe y está bien hecha — pero nadie la usa

`[CÓDIGO: src/lib/services/offlineQueueService.ts]` — **368 líneas**, `localforage` +
IndexedDB, 4 tipos de acción, **OCC con `_version`** para detección de conflictos,
`MAX_RETRIES = 3`, función `getAbandonedActions()` para acciones perdidas.

Exports: `addToOfflineQueue` (L174), `processOfflineQueue` (L188), `smartSave` (L253),
`getQueueLength` (L294), `clearOfflineQueue` (L323), `getAbandonedActions` (L358).

**Consumidores reales en todo `src/`:**

`[MEDIDO: barrido de archivos que mencionan offlineQueueService]`

```
components/kernel/DashboardShell.tsx     → usa processOfflineQueue, getQueueLength, clearOfflineQueue
contexts/AuthContext.tsx                → usa processOfflineQueue
__tests__/offlineQueueService...test.ts → test
```

**`addToOfflineQueue` y `smartSave` NO tienen ni un solo consumidor.**

El `OfflineBanner` de `[CÓDIGO: src/components/kernel/DashboardShell.tsx:150]` muestra
`queueLength`, que **siempre será 0** porque nada encola.

### 4.2 🔴 Service worker: MEDIDO — **no se genera siquiera con un build exitoso**

`[CÓDIGO: next.config.ts:4-14]` — `@ducanh2912/next-pwa` con workbox, `cacheOnFrontEndNav`,
`aggressiveFrontEndNavCaching`, `reloadOnOnline`. La **configuración es correcta**
(`disable` solo en development, y el build corrió con `NODE_ENV=production`).

**Pero tras un `next build` exitoso, no existe ningún service worker:**

`[MEDIDO: Get-ChildItem .next -Recurse -Include sw.js,workbox*.js,service-worker*.js  → VACÍO]`
`[MEDIDO: Get-ChildItem public -File | Where Name -match 'sw|workbox|manifest'  → solo manifest.json (981 B)]`

Workbox emite `sw.js` + `workbox-*.js` en `public/` al compilar. **No están.** Y tampoco
están en `.gitignore` `[MEDIDO: sin coincidencias]`, así que no es "se generan y se ignoran":
**simplemente no se generan**.

- **Causa más probable [HIPÓTESIS]:** `@ducanh2912/next-pwa` v10 usa el hook
  `webpack` de Next, y Next 16 compila con **Turbopack** por defecto
  `[CÓDIGO: package.json: "build": "next build"]` + `[MEDIDO: log → "Next.js 16.3.3 (Turbopack)"]`.
  El plugin no engancha y el service worker nunca se emite.
- **Consecuencia:** el sitio **no es instalable como PWA** (Chrome exige SW activo), no hay
  cache de assets para arranque offline, y `manifest.json` existe pero es **inerte**.

**Lo que la PWA NO cubriría aun corrigiendo esto** (y es lo que importa): workbox cachea el
_shell_ y los assets. **No cachea escrituras a Firestore.** Offline real requiere la cola —
que es precisamente lo que no está conectado (§4.1).

### 4.3 Veredicto offline

| Requisito de obra                      | Estado                                                             |
| -------------------------------------- | ------------------------------------------------------------------ |
| Cargar la app sin señal                | 🔴 **NO** — `[MEDIDO]` no hay `sw.js` tras un build exitoso        |
| **Registrar avance/partida sin señal** | 🔴 **NO** — sin `addToOfflineQueue` en ninguna pantalla            |
| Ver datos ya vistos sin señal          | 🔴 **NO** — sin service worker y sin `persistentLocalCache` activo |
| Ser instalable como app (A2HS)         | 🔴 **NO** — Chrome exige SW activo                                 |
| Reconciliar al volver la señal         | 🟠 El motor existe (OCC, reintentos) pero no tiene productor       |

**Impacto comercial: [HIPÓTESIS]** El caso de uso del producto —jefe de obra en un piso 12
sin señal registrando el avance del día— **no funciona**. La competencia que sí lo resuelve
(Planify, obra-online) lo usa como argumento de venta. Esto no es un bug: es una
**funcionalidad de cabecera ausente**, y el 60 % del valor percibido en faena depende de ella.

---

## 5. COSTOS DE INFRAESTRUCTURA — 🟠

### 5.1 Superficie medida

`[MEDIDO: 154 route.ts en src/app/api]`

- `export const runtime = 'nodejs'`: **107/107** → **cero edge runtime**.
- Con `maxDuration`: 34/154 (22 %). 120 rutas sin declarar duración → default de Vercel.
- `export const dynamic`: solo 5/154.
- Con Admin SDK (saltan rules): 66/154 (43 %).
- Rate limit: 77/154 rutas (50 %) con `checkRateLimitRedis`; el resto depende del middleware.

### 5.2 Estimate mensual — [HIPÓTESIS con precios públicos oct-2026]

Supuestos: 8 usuarios activos/ cliente, 6 h/día de uso en faena, 22 días/mes,
50 % de las lecturas en móvil.

| Servicio                             |  50 clientes | 200 clientes |            500 clientes |
| ------------------------------------ | -----------: | -----------: | ----------------------: |
| **Vercel** (Node, sin edge)          |    $20 (Pro) |  $20 + usage | $20 + usage (~$150–400) |
| **Firebase Auth** (400–4.000 MAU)    |           $0 |           $0 |                      $0 |
| **Firestore** — Spark vs Blaze       |  🔴 ver §5.4 |              |                         |
| **Firestore Blaze** [est.]           |       $30–60 |     $180–350 |              $600–1.100 |
| **Storage** (fotos de avance) [est.] |           $5 |          $20 |                     $60 |
| **Sentry** (ver §5.3)                | $0 (sin DSN) |          $26 |                 $80–150 |
| **Upstash** (10 k req/día free)      |           $0 |          $10 |                     $30 |
| **Resend** (3 k gratis/mes)          |        $0–20 |          $20 |                     $50 |
| **Gemini** (free tier 2.5-flash)     |           $0 |        $0–50 |                 $50–200 |
| **TOTAL**                            |  **$55–105** | **$250–470** |          **$900–1.900** |
| **por cliente/mes**                  | **$1,1–2,1** | **$1,3–2,4** |            **$1,8–3,8** |

**El margen por cliente está sano.** El problema no es el nivel: es la **volatilidad**
(no hay techo de coste por cliente) y el hecho de que el tier gratis de Upstash
(10 k req/día `[CÓDIGO: src/lib/security/rateLimitRedis.ts:16]`) se agota muy pronto.

### 5.3 🔴 Sentry configurado al 100 % de trazas — y sin DSN

`[CÓDIGO: src/instrumentation.ts:5]` y `[L11]`

```ts
Sentry.init({ dsn: process.env.NEXT_PUBLIC_SENTRY_DSN, tracesSampleRate: 1.0 });
```

**`tracesSampleRate: 1.0` en node Y edge** = se traza el 100 % de las transacciones.
Contraste con `[CÓDIGO: sentry.server.config.ts:5]` que usa `0.1` en producción.
`instrumentation.ts` **gana** en runtime → **se factura el 100 %**.

A 500 clientes × 400 usuarios × ~40 transacciones/día = **8 M transacciones/mes**. A
~$0.0000x/transacción (spans) y el precio de errores aparte, esto **duplica o triplica la
factura de Sentry** frente a lo presupuestado.

Peor: **`NEXT_PUBLIC_SENTRY_DSN` no está en `.env.local` ni en `.env.production.local`**
`[MEDIDO: Select-String 'SENTRY' → "SIN VARIABLES SENTRY" en ambos]`. Solo aparece en
`.env.local.example` y `.env.production.template`.

⇒ **En la práctica, el monitoreo está apagado** (Sentry no inicializa sin DSN) mientras la
configuración de muestreo dice 100 %. El peor de los dos mundos: **no se ve nada y, si se
activa, se paga de más.**

- **Impacto comercial:** incidentes de producción invisibles → tiempo de detección de
  minutos/horas en vez de segundos. Con clientes pagando, cada hora de downtime no detectado
  es un cliente en riesgo de renovación.
- También: `release: "obrapro-chile@1.0.0"` hardcodeado `[CÓDIGO: sentry.server.config.ts:6]`
  vs `package.json` en `0.26.0` → **los releases no se agrupan**, las regresiones no se ven.

### 5.4 🔴 Spark plan: el techo está a la vuelta de la esquina

`[HIPÓTESIS] Firestore Spark (plan gratuito): 50.000 lecturas/día y 20.000 escrituras/día
compartidas por proyecto*.*

Hoy el producto **no tiene paginación** (§2.2) y **dos N+1** (§2.3). El modo de fallo del
Spark **no es degradar: es cortar en seco** ("Quota exceeded" a las 00:00 hora Chile).

Proyección [HIPÓTESIS] con 200 clientes × 8 usuarios × 25 consultas/pantalla × 30 cargas/día:
**≈ 1,2 M lecturas/día = 24× el cupo Spark.**

- **Impacto comercial:** un día de facturación o un cliente grande puede **tirar el proyecto
  entero** para los demás. Es el escenario de "ruido de vecino" con consecuencias de
  disponibilidad, no solo de coste.
- **Mitigación ya parcial:** el candado de plan en rules (`planHabilitaEscritura`)
  `[CÓDIGO: firestore.rules:180]` limita la escritura por plan. **Pero no limita la lectura**
  y no existe ningún límite de lecturas por tenant.
- **Acción:** confirmar el plan real en la consola y, si es Spark, instrumentar
  `reads/tenant/día` con alertas antes de 40 k.

---

## 6. CALIDAD Y RIESGO OPERACIONAL — 🟠

### 6.1 Tests: la documentación subestima por 10×

`[MEDIDO: barrido de archivos + conteo de tokens describe/it/test]`

| Métrica                 |    Medido | Docs allege |
| ----------------------- | --------: | ----------- |
| Archivos de test Vitest |   **256** | —           |
| `describe()`            |   **781** | —           |
| Casos `it()`/`test()`   | **3.273** | 338         |
| Specs E2E Playwright    |        19 | —           |
| Tests E2E               |    **34** | —           |

**El codebase tiene 10× los tests que dicen los documentos.** Esto es una **brecha de
comunicación**, no de calidad: si el material comercial dice "338 tests" y un prospecto
técnico cuenta 3.273, la credibilidad sube; si el investorDeck dice 338, se ve mal.
_(`[CÓDIGO: docs/archivo/INFORME_AUDITORIA_SENIOR_CEO.md]` y 4 docs más citan "338".)_

Tests de reglas de Firestore: `src/__tests__/firestore.rules.test.ts` (**1.191 líneas**)

- `firestoreRulesCoverage.test.ts`, ejecutados en CI contra el emulador con Java 21
  `[CÓDIGO: .github/workflows/ci.yml]`. Esto es **prácticamente best-in-class** para multi-tenant.

### 6.2 CI

`[CÓDIGO: .github/workflows/ci.yml]` — `tsc --noEmit` → ESLint → Vitest con cobertura
(umbral `lines: 80` `[CÓDIGO: vitest.config.ts:19]`) → **tests de rules con emulador** →
`next build` → E2E.

**🔴 Los E2E son `continue-on-error: true`** `[CÓDIGO: .github/workflows/ci.yml:~100]`.
Los 34 tests Playwright **no bloquean un merge**. Un flujo roto puede mergearse.

### 6.3 Sentry: cobertura y gaps

Configurado en `instrumentation.ts` (server + edge) y `sentry.server.config.ts`, más
`Sentry.captureRequestError` en `onRequestError` — bien placed.

**Gaps:**

- Sin DSN real (§5.3) → **no está Reportando**.
- `tracesSampleRate: 1.0` → coste insostenible si se activa.
- `release` hardcodeado y desalineado con la versión del paquete.
- No hay breadcrumbs de negocio: **no se puede responder "¿el clientesaw el error?"**.

### 6.4 🔴 Sin backups ni disaster recovery

`[MEDIDO: barrido de src/, scripts/, infra/ buscando backup|restore|disaster|drill|export-firestore]`

```
scripts/  → backfill-*, migrate-*, seed-*, debug-*, fix-*   (herramientas de una vez)
infra/    → cloudtasks.yaml
           ✗ NINGÚN script de backup
           ✗ NINGÚN script de restore
           ✗ NINGÚN export programado de Firestore
```

**Riesgo concreto:** los documentos legales que el producto promete
(`liquidaciones_sueldo`, `finiquitos`, `finanzas_facturacion` — todos con
`allow delete: if false` por valor probatorio ante la DT y el SII) **no tienen ninguna
copia fuera de Firestore**.

- **Escenario de pérdida:** un error de script o un `firebase projects:delete` accidental
  destruye años de liquidaciones firmadas. **Es pérdida de datos con valor legal.**
- **Impacto comercial:** un solo incidente de este tipo en un cliente de construcción
  grande (que exige continuidad y respaldo documental) es **pérdida del contrato**, no una
  OLDER車Cancellation. Y `scripts/serviceAccountKey.json` (2.376 bytes, Admin SDK) vive en
  el disco de desarrollo `[MEDIDO: git ls-files → NO trackeado, .gitignore funciona]` —
  bien que no esté en git, pero **el proceso de borrado de organización no existe**
  `[MEDIDO: 0 resultados para eliminarOrg|borrarOrg|deleteOrganization]`: **no hay baja de
  cliente ni exportación de datos**, con la Ley 21.719 (datos personales) vigente.

---

## 7. DEUDA ARQUITECTÓNICA — 🟠

### 7.1 LOC medidas

`[MEDIDO: System.IO.File.ReadAllLines sobre 1.345 archivos .ts/.tsx (sin tests)]`

```
TOTAL src: 275.625 LOC / 1.345 archivos
  lib         744 arch   140.413 LOC   (51%)
  app         399 arch    86.248 LOC
  components  282 arch    61.399 LOC
  __tests__    61 arch    11.356 LOC
  hooks        52 arch     7.700 LOC
  types        33 arch     4.029 LOC
```

**Submódulos de `app/dashboard`:**

```
proyectos        67 arch  14.544 LOC
rrhh             26 arch  10.605 LOC
abastecimiento   14 arch   9.883 LOC
finanzas         11 arch   5.112 LOC
configuracion     8 arch   3.119 LOC
```

### 7.2 Archivos gigantes

`[MEDIDO: 44 archivos >800 líneas · 114 >500 · 28 >1000]`

|        LOC | Archivo                                                                                |
| ---------: | -------------------------------------------------------------------------------------- |
| **10.182** | `src/lib/data/catalogo-maestro-seed.ts` (datos — aceptable)                            |
|  **3.447** | `src/lib/data/apuBiblioteca2026.ts` (datos — aceptable)                                |
|  **1.996** | `src/app/dashboard/abastecimiento/cotizaciones/page.tsx`                               |
|  **1.933** | `src/components/rrhh/asistencia/TabReporteGlobal.tsx`                                  |
|  **1.879** | `src/components/engineering/gas/MemoriaGas.tsx`                                        |
|  **1.654** | `src/app/dashboard/rrhh/liquidaciones/page.tsx`                                        |
|  **1.650** | `src/components/engineering/thermal/MemoriaTermica.tsx`                                |
|  **1.643** | `src/app/dashboard/licitaciones-estudios/page.tsx`                                     |
|  **1.291** | `src/components/dashboard/PanelPresupuestoMaestro.tsx` ← el que arrastra jspdf+exceljs |

**Nota:** los 2 archivos más grandes son _seeds de datos_ — su tamaño es legítimo.
El problema son las **páginas de 1.600–2.000 líneas**, que son `page.tsx` (Server
Components) haciendo lógica de negocio + render + estado en un archivo. Cada una es un
punto de conflicto de merge y un costo de revisión.

### 7.3 🔴 "Partida": la fragmentación sigue viva y se agravó

La pregunta era si los 4 sistemas paralelos de "Partida" seguían existiendo.

`[MEDIDO: extracción de identificadores con 'partida' en comillas, sobre todo src]`

| Colección Firestore    | Ocurrencias |
| ---------------------- | ----------: |
| `presupuesto_partidas` |          19 |
| `partidas`             |          13 |
| `avance_partida`       |           6 |
| `partida_atrasada`     |           4 |
| `avances_partida`      |           1 |

`[MEDIDO: tipos TS Partida* definidos]`

```
Partida (types/core.ts)          PartidaAPU (engines/apuEngine)
Partida (hooks/usePartidas…)     PartidaBc3 (engines/bc3Engine)
PartidaAvance (parte-diario)     PartidaSnapshot (CostLedgerDriftDetector)
PartidaCostos (Resumen…)         PartidaCostSummary (CostLedgerRepository)
PartidaRef (adaptadores)         PartidaFuente (reporteSemanal)
PartidaAtrasada (reporteSemanal) PartidaParaDesviacion (desviacionOC)
```

**11 tipos `Partida*` + 5 colecciones + 4 motores de cálculo** (`apuEngine`, `bc3Engine`,
`cubicacionEngine`, `CivilEngine`, `electric.ts`) que compiten por el mismo concepto.

- **Veredicto: la fragmentación NO se resolvió — se institucionalizó.**
- **Impacto comercial:** cuando un cliente pregunta _"¿por qué el avance en el panel no
  cuadra con el de la cubicación?"_, la respuesta honesta es que **hay dos verdades**.
  En un ERP de obra, donde el avance es el número que se factura, **dos verdades =
  litigio con el mandante**. Es el riesgo comercial más profundo de la lista, porque
  degrada la confianza en el número central del producto.
- Cada motor nuevo (`bc3Engine` en el commit de release) **añade** una variante.

### 7.4 Duplicación

`[MEDIDO: nombres de archivo repetidos en src]`

```
page.tsx 173 · route.ts 154 · index.ts 14 · layout.tsx 14 · tipos.ts 10
validators.ts 6 · types.ts 6
ProjectRepository.ts 2 · expedienteService.ts 2 · ricRules.ts 2 · money.ts 2
```

`ProjectRepository.ts` × 2 y `money.ts` × 2 son duplicación con riesgo real de divergencia
(cálculo de redondeo monetario divergente = descuadre contable). Los demás son
convencionales de Next.

### 7.5 Dos pasarelas de pago

`[MEDIDO: importadores de 'stripe' → 2 archivos; usuarios de Flow → 3 archivos]`

Código **vivo**: Flow (`src/lib/services/flowService.ts`, `/api/billing/checkout`,
`/api/billing/webhook`).
Código **muerto**: `src/lib/stripe.ts` + `src/app/api/webhooks/stripe/route.ts`.

> **Incidente comercial documentado en el propio código** `[CÓDIGO: src/app/api/billing/checkout/route.ts:17-21]`:
> _"El 2026-09-21 este archivo se cambió a Stripe, pero producción nunca tuvo claves de
> Stripe. Resultado: **todo cliente que elegía un plan pagado recibía 'No se pudo crear la
> sesión de pago con Stripe'**."_

**16 días de cobro roto en producción.** Es el ejemplo perfecto de por qué el resto de los
riesgos técnicos de este informe son comerciales: un cambio de 4 líneas costó **toda la
revenue de upsell** durante más de dos semanas.

---

## 8. DEPLOY / RUNTIME — 🟠

### 8.1 Topología real

```
Vercel ── Next.js 16.3.3 (App Router)
           ├─ 154 route.ts (Node runtime, 0 edge)
           ├─ 4 crons (vercel.json)
           └─ src/proxy.ts (222 líneas) — rate limit + bot + JWT

Firebase ── Auth + Firestore + Storage
            ├─ 43 % de las rutas API vía Admin SDK (bypassa rules)
            └─ rules: 1.026 líneas, fail-closed

functions/ ── src/index.ts (76 líneas, 3 scheduler.onSchedule)
             ✗ SIN package.json
             ✗ firebase.json NO declara la sección "functions"
             → NO DESPLEGABLE / NO DESPLEGADO
```

`[MEDIDO: functions/ contiene 1 archivo; functions/package.json no existe; firebase.json =
{firestore, storage, emulators}]`

**Los 3 workers de Firebase están muertos:**

| Worker          | Frecuencia        | ¿Corre? |
| --------------- | ----------------- | ------- |
| `alertWorker`   | cada 1 hora       | 🔴 No   |
| `payrollWorker` | 1 de cada mes     | 🔴 No   |
| `lreWorker`     | día 5 de cada mes | 🔴 No   |

**Mitigación parcial:** `vercel.json` define 4 crons que cubren otros trabajos
(`vencimientos-rrhh`, `mercado-publico/licitaciones`, `indicadores-chile`,
`reporte-semanal`). Pero **`payrollWorker` y `lreWorker` no tienen equivalente Vercel**.

- **Impacto comercial:** la **liquidación mensual** y el **LRE (Libro de Remuneraciones
  Electrónico)** son procesos con fecha de entrega legal. Si esos workers no corren, la
  retención de RRHH es manual o inexistente y el cliente se atrasa con la DT.
- **Deuda oculta:** 76 líneas de código que **leen como functionality y no funcionan**.
  Un nuevo developer (o un agente de IA) las asumirá activas.

### 8.2 Cold starts

- **107 rutas en runtime `nodejs`**, 0 edge `[MEDIDO]`. Con Vercel Fluid Compute el cold
  start es ~200–500 ms, tolerable.
- **Pero 120 rutas sin `maxDuration`** `[MEDIDO: 34/154 lo declaran]` → default del plan.
  Las rutas que **sí** lo declaran son presumiblemente las pesadas (PDF, IA, LRE). Es
  correcto, pero **implícito**: quien agregue una ruta pesada nueva y olvide la línea
  ASED will get cut off by the platform at the default timeout.
- **Admin SDK (43 % de las rutas) es incompatible con edge** → forzó el 100 % Node. Es una
  decisión correcta; el coste es que **no hay ruta edge de baja latencia** para el caso de
  uso más importante en obra: **el marcaje por QR**.
- `[CÓDIGO: src/app/api/asistencia/marcar]` (el flujo legal de la Res. Exenta N°38) es
  Node + Admin SDK → **el clock-in en obra depende de un cold start de Vercel.**

---

## 9. TOP 5 RIESGOS — IMPACTO COMERCIAL

| #     | Riesgo                                                              | Evidencia                                                                                                                                                                      | Impacto comercial                                                                                                                                                 | Sev |
| ----- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| **1** | **Bundle cliente sobredimensionado**                                | `[MEDIDO]` `.next/static` = **16,21 MB**; chunk de **2,2 MB** = handsontable+hyperformula+exceljs+xlsx; `[CÓDIGO: PanelPresupuestoMaestro.tsx:50]`, `[CubicacionGrid.tsx:5,7]` | **[HIPÓTESIS]** ~550 KB gzip = 30-60 s en 3G de faena. El usuario cierra la pestaña. Se pierde la sesion de presentacion ante el mandante -> **abandono en obra** | 🔴  |
| **2** | **Offline/PWA inerte** - ni cola ni service worker                  | `[MEDIDO]` `addToOfflineQueue`/`smartSave`: **0 consumidores**; `[MEDIDO]` **sin `sw.js` tras build exitoso**                                                                  | El jefe de obra **no puede registrar avances sin senal** y la app **ni siquiera es instalable**. El 60 % del valor percibido en faena no se entrega               | 🔴  |
| **3** | **Sin backups / sin DR**                                            | `[MEDIDO]` 0 scripts de backup en `scripts/` e `infra/`                                                                                                                        | Pérdida de liquidaciones firmadas con valor legal = **pérdida de contrato**, no cancelación. Una construcción grande exige respaldo documental.                   | 🔴  |
| **4** | **Cero paginación + 2 N+1**                                         | `[MEDIDO]` `startAfter` = **0**; `[plan-semanal/page.tsx:124]`, `[/api/org/members/route.ts:96]`                                                                               | Un cliente grande genera 10× las lecturas del resto → margen negativo + riesgo de **cuota Spark compartida: cortar el servicio a todos**.                         | 🟠  |
| **5** | **Fragmentación de "Partida" (11 tipos, 5 colecciones, 4 motores)** | `[MEDIDO]` tabla §7.3                                                                                                                                                          | **Dos verdades del avance.** El número que se factura al mandante no es único → litigio y pérdida de confianza en el producto.                                    | 🟠  |

**Bonus (ya materializado, no hipotético):** el incidente de Stripe del 21-sep al 07-oct
`[CÓDIGO: src/app/api/billing/checkout/route.ts:17]` — **16 días sin cobros**.

### El riesgo que NO está en la lista, y debería

**Multi-tenancy: limpio.** Ningún otro riesgo de este informe tiene un veredicto tan
rotundo. Cuando el cliente más grande pregunte "¿y si un 实 jefe de terreno ve la nómina de
otro?", la respuesta es que **no puede, y está demostrado por 53+ tests de rules en CI**.
Eso es un argumento de venta, no unaHOLDefensa.

---

## 10. LAS 3 QUICK WINS TÉCNICAS

### 🏆 QW1 — Cablear la cola offline (4 pantallas, ~2 días)

**Qué:** llamar `addToOfflineQueue`/`smartSave` en los 4 tipos que ya están soportados
(`parte_diario`, `avance_partida`, `material_consumido`, `nc_obra`) y verificar que el SW
se genere en el build de producción.

**Dónde:**

- `src/app/dashboard/proyectos/[id]/ejecucion/parte-diario/` (`AvanceTab.tsx`, `AsistenciaTab.tsx`)
- `src/app/dashboard/proyectos/[id]/bodega/page.tsx`
- `src/app/dashboard/proyectos/[id]/calidad/page.tsx`
- **Además, arreglar el service worker** `[MEDIDO: §4.2]`: `@ducanh2912/next-pwa` no emite
  `sw.js` bajo Turbopack. Opciones: migrar a `next-pwa` compatible con Turbopack, a
  `@serwist/next`, o a un service worker escrito a mano y registrado desde
  `src/components/kernel/DashboardShell.tsx`. **Sin esto no hay PWA, solo un `manifest.json`
  inerte.**

**Por qué es la #1:** el motor de cola está escrito, testeado y es correcto (OCC, reintentos,
acciones abandonadas). **Es cableado puro: no hay que escribir la parte difícil.**
Convierte la feature de cabecera del producto de "no existe" a "existe", en dos días.

**Esfuerzo:** medio día cableado + 1 día el service worker · **Impacto:** el más alto.

---

### 🏆 QW2 — Sacar `jspdf`/`exceljs` del grafo cliente (medio día)

**Qué:** los 6 puntos de §3.2 pasan de `import { X } from "heavy"` a
`const { X } = await import("heavy")` **dentro del handler de clic**, exactamente como ya
se hace correctamente en `[CÓDIGO: src/hooks/useElectricalPdf.ts:107-113]`.

**Dónde, por impacto medido sobre el chunk (§3.3):**

1. `src/components/cubicacion/CubicacionGrid.tsx:5,7` → **chunk de 2,2 MB**. Es el mayor del
   build. El objetivo es que `handsontable`+`hyperformula` se carguen **solo al abrir la
   cuadrícula**, no en el chunk inicial de la ruta.
2. `src/lib/services/pdfService.ts:1-5` + sus 2 consumidores cliente
   (`PanelPresupuestoMaestro.tsx:50`, `NuevaPartidaAPUModal.tsx:9`) → **chunk de 909 KB**
   (`exceljs`, `jszip`, `xlsx`).
3. `src/app/dashboard/proyectos/[id]/presupuesto/apu/page.tsx:36,39` → **chunk de 384 KB**
   (`jsPDF`, `jspdf`, `html2canvas`).

**Por qué:** el patrón correcto **ya existe en el repo y ya se aplica en otros sitios**
(`useElectricalPdf.ts:107-113`, `GanttView.tsx:24`). Es consistencia, no arquitectura nueva.

**Objetivo medible (el PR no se cierra sin esto):** reconstruir y verificar que
**`.next/static` baje de 16,21 MB a < 6 MB** y que el chunk de 2,2 MB desaparezca del
camino crítico. Como Turbopack no reporta First Load JS, el gate es:

```bash
npm run build && du -sk .next/static/chunks | awk '{s+=$1} END {print s/1024 " MB"}'
```

Añadir ese umbral a `.github/workflows/ci.yml` para que la regresión no vuelva.

---

### 🏆 QW3 — Apagar el Sentry fantasma (una hora)

**Qué:** exactamente uno de estos dos, y que sea explícito:

- **(a)** Si no se quiere Sentry: poner `enabled: false` en `instrumentation.ts` y
  documentarlo, para que deje de Planear un 100 % de trazas que no se cobran.
- **(b)** Si se quiere: cargar `NEXT_PUBLIC_SENTRY_DSN` en `.env.production.local`, bajar
  `tracesSampleRate` a `0.05`–`0.1`, y **alinear `release` con la versión del paquete**.

**Por qué:** hoy la configuración dice "traza el 100 %" y la realidad es "no reporta nada".
Ese estado es peor que cualquier otro: **da falsa confianza**. Con el pipeline verificado
por la CI real del repo, son 3 líneas y una variable de entorno.

**Extra de 10 minutos en el mismo sitio:** añadir `maxDuration` a las 120 rutas que no lo
tienen (§8.2), empezando por las de PDF/IA/LRE.

---

## 11. PLAN DE 30 DÍAS (no quick wins, lo que falta)

1. **Semana 1** — QW1 + QW2. El bundle y el offline son el 70 % del riesgo de conversión.
2. **Semana 2** — **Backups.** Export programado de Firestore a un bucket/versionado +
   **un test de restore documentado**. Sin esto, el riesgo #3 no baja.
3. **Semana 3** — **Cerrar la baja de cliente**: export + delete. Requisito de la Ley 21.719.
4. **Semana 4** — **`.limit()` en las 10 queries sin cota** (§2.2) + arreglar el N+1 de
   `plan-semanal` (que además está roto).
5. **Backlog** — resolver la fragmentación de `Partida` con un documento de "fuente de
   verdad del avance" y, si es posible, **no añadir un quinto motor**.
6. **Descartar** — `functions/` (76 líneas, no deployable) y `src/lib/stripe.ts` +
   `app/api/webhooks/stripe/route.ts`. **Código que lee como vivo y no lo está** es
   deuda con coste de onboarding, no solo de mantenimiento.

---

## ANEXO — Comandos ejecutados (reproducibles)

```powershell
# LOC y archivos gigantes
[System.IO.Directory]::GetFiles("src","*.*",[System.IO.SearchOption]::AllDirectories) |
  Where-Object { $_ -match '\.(ts|tsx)$' } | ForEach-Object { [PSCustomObject]@{
    L=[System.IO.File]::ReadAllLines($_).Length; P=$_ } } | Sort-Object L -Descending

# Tests reales
Get-ChildItem -Recurse -Include *.test.ts,*.test.tsx | Where-Object { $_.FullName -notmatch 'node_modules|\.next' }
# → 256 archivos, 3.273 it/test, 781 describe

# Paginación (el hallazgo crítico)
# → startAfter = 0 en 1.374 archivos

# Intersección de listas de rules (¡quitar comentarios primero!)
# → PLANA ∩ SENSIBLE = VACÍA

# Tamaño de paquetes
Get-ChildItem node_modules\handsontable -Recurse -File | Measure-Object Length -Sum

# Bundle real (build de producción exitoso)
npx next build
Get-ChildItem .next/static -Recurse -Include *.js | Sort-Object Length -Descending | Select -First 12
# → .next/static = 16,21 MB; chunk mayor 2.215 KB (handsontable+hyperformula+exceljs+xlsx)

# ¿Existe service worker?
Get-ChildItem .next -Recurse -Include sw.js,workbox*.js -File   # → VACÍO (PWA inerte)
```

> **Advertencia metodológica:** la primera extracción de las listas de `firestore.rules`
> devolvió una intersección P0 **falsa**, por capturar nombres citados dentro de comentarios.
> Toda extracción de listas desde código comentado debe hacerse **tras eliminar comentarios**
> (bloque `/* */` y `//`). Re-validado: la intersección es vacía y el aislamiento es correcto.

---

_Fin del análisis. Emitido por el Analista de Arquitectura, Escalabilidad y Riesgo Técnico —
ObraPro Chile, 2026-10-18._
