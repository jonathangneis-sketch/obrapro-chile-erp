# ObraPro — Arquitectura, Flujo de Datos y Cuellos de Botella

> Análisis técnico basado en lectura directa del código (no en documentación previa). Todas las referencias a archivos son verificables en el repo actual.

---

## 1. Resumen ejecutivo

ObraPro sigue una arquitectura en capas razonablemente disciplinada para un proyecto de este tamaño: `components/` (UI) → `contexts/` + `Zustand stores` (estado de cliente) → `lib/services/` (reglas de negocio) → `lib/repositories/` (acceso a datos) → Firestore. Las partes mejor construidas (eléctrico, Gantt, herramientas genéricas vía `useEstadoHerramienta`) usan patrones sólidos: DDD con funciones puras testeables, Web Worker para cálculo pesado, debounce + paracaídas en localStorage, versionado y audit log en cada escritura.

Pero la disciplina no es uniforme. Encontré **una inconsistencia de nombres de campo (`tenantId` vs `organizationId`) que rompe en runtime la creación de recursos vía API**, y **dos índices de Firestore desincronizados** que probablemente no soportan las queries reales hoy en producción. Ambos son hallazgos concretos, no especulación — están detallados con archivo y línea en la sección 5.

---

## 2. Capas y responsabilidades

```
src/
├── components/        → UI. ~38 subcarpetas por dominio (kernel, ui, dashboard,
│                         engineering/{electrico,sanitario,gas,thermal}, financial,
│                         crm, construccion, programacion, catalogo, import, apus,
│                         cubicaciones, precios, layouts, layout, terreno...)
├── contexts/           → Estado global cross-cutting: AuthContext (sesión + claim
│                         de organización), WorkspaceContext (empresa activa),
│                         ProjectContext (proyecto activo, vía localStorage + evento
│                         custom `obrapro:proyecto-activo`)
├── store/ + hooks/use*Store.ts → Zustand. Estado de UI complejo por módulo
│                         (eléctrico, gas, sanitario, térmico, Gantt, presupuesto)
├── lib/
│   ├── domain/         → Lógica de negocio PURA (sin Firebase, sin React). Tipos +
│   │                     validadores por especialidad (electric, gas, sanitary,
│   │                     thermal, economia, obra, permisos, rbac)
│   ├── engines/         → Motores de cálculo normativo y algorítmico (electric.ts,
│   │                     gas.ts, sanitary.ts, thermal.ts, structural.ts,
│   │                     motor-gantt.ts, apuEngine.ts, cubicacionEngine.ts,
│   │                     CalculationEngine.ts)
│   ├── services/        → Orquestación / reglas de negocio con efectos (33+
│   │                     archivos: presupuestoService, estadoHerramientaService,
│   │                     organizacionService, projectService, alertasService...)
│   └── repositories/    → ÚNICA capa que llama a `firebase/firestore` directamente
│                         (ResourceRepository, APURepository, CRMRepo, RRHHRepo,
│                         FinanzasRepository, ProgramacionRepo, ProjectRepository,
│                         SubcontratoRepo, base.ts)
└── workers/             → Web Workers (cpm.worker.ts — cálculo de ruta crítica)
```

**Separación domain vs. engines vs. services**, en la práctica:
- `domain/` = funciones puras (`validateTablero`, `calcularCierreFinanciero`) — fáciles de testear sin mocks, y de hecho están testeadas (`__tests__/` junto a varios módulos de domain y engines).
- `engines/` = lógica normativa más pesada o con estado interno (RIC, RIDAA, NCh433, motor Gantt/CPM).
- `services/` = pegamento con efectos secundarios (Firestore, fechas, IDs, orquestar repos).
- `repositories/` = SQL-like, traduce a llamadas Firestore. Esto es lo correcto: ningún componente de UI llama `getDocs`/`setDoc` directo en los módulos bien construidos (presupuesto, APU, CRM, RRHH, Finanzas).

**Inconsistencia real (no crítica, pero a corregir)**: bastantes páginas bajo `src/app/dashboard/**/page.tsx` (mantenciones, recepciones, ito, configuración, finanzas/presupuestos, legal/expediente, etc.) **sí** llaman `collection()/getDocs()/addDoc()` directamente desde el componente, sin pasar por `repositories/`. Es el mismo patrón que causó los dos bugs de permisos de Firestore que ya corregimos hoy (Pipeline y catálogo de recursos): cuando la capa de acceso a datos no está centralizada, cada pantalla nueva repite la lógica de scoping por organización y es fácil que alguna quede con una colección no contemplada en `firestore.rules`.

---

## 3. Flujo de datos extremo a extremo

### 3.1 Patrón "herramienta genérica" (el más usado: cubicaciones, itemizado, APU, presupuesto, especialidades)

```
Componente (page.tsx)
   │  usa
   ▼
useEstadoHerramienta<T>(proyectoId, "presupuesto", DEFAULTS)   [src/hooks/useEstadoHerramienta.ts]
   │  setEstado() → debounce 800ms → estadoHerramientaService.guardar()
   ▼
estadoHerramientaService                                       [src/lib/services/estadoHerramientaService.ts]
   │  writeBatch: doc principal + historial + audit_log (3 escrituras atómicas)
   ▼
Firestore: proyectos/{id}/herramientas/{tool}
           proyectos/{id}/herramientas/{tool}/historial/{auto}
           proyectos/{id}/audit_logs/{auto}
```

Puntos fuertes de este patrón:
- **Debounce de 800ms** antes de tocar Firestore — evita escribir en cada tecla.
- **Paracaídas en localStorage**: si el usuario cierra la pestaña con cambios pendientes, `beforeunload` y el cleanup del `useEffect` respaldan el último estado; al volver, se prioriza el backup local y se reintenta la persistencia.
- **Guardrail de tamaño**: si el payload supera 800KB, `estadoHerramientaService.guardar` lanza un error explícito en vez de fallar silenciosamente contra el límite de 1MB de Firestore.
- **Versionado + hash de integridad** en cada guardado (`CalculationEngine.generateAuditLog`).

Costo de este patrón: cada guardado son **3 escrituras** (no 1). Para datos que cambian con frecuencia razonable (cada 800ms como máximo gracias al debounce) es aceptable. Es un costo de Firestore (writes facturables) a tener en cuenta si se decide bajar el debounce o agregar autosave más agresivo en el futuro.

### 3.2 Patrón "Zustand + DDD puro" (eléctrico, gas, sanitario, térmico)

```
Página → useElectricalStore (Zustand)
            │  inputs (circuitos, conductor, alimentador...)
            ▼
        validateXxx() en lib/domain/electric/validators.ts   ← función pura, sin I/O
            │  resultado
            ▼
        Zustand guarda el resultado en memoria (tableroResult, caidaResult, etc.)
```

Aquí el cálculo normativo ocurre 100% en el cliente, en funciones puras, **sin tocar Firestore hasta que el usuario decide guardar** (vía el mismo `useEstadoHerramienta` u otro flujo de guardado explícito). Es el diseño correcto para cálculos interactivos: cada cambio de un input recalcula instantáneo en memoria, sin latencia de red ni costo de escritura, y es trivialmente testeable (de hecho hay tests en `lib/engines/__tests__/`).

### 3.3 Patrón "Zustand + Web Worker" (Programación / Gantt)

```
useGanttStore.actualizarTarea(id, updates)
   │  1. set({ tareas: nuevasTareas })          → UI se actualiza optimista, instantáneo
   │  2. worker.postMessage(CALCULATE)          → ruta crítica + curva S en un hilo separado
   │  3. await estadoHerramientaService.guardar  → persiste (SIN debounce, ver hallazgo #3)
   ▼
src/workers/cpm.worker.ts  (Web Worker dedicado al método de ruta crítica)
```

Esto es una buena decisión de arquitectura: el cálculo de ruta crítica (CPM) es O(n²) o peor sobre el grafo de dependencias, y correrlo en un Web Worker evita bloquear el hilo principal mientras el usuario arrastra tareas en el Gantt. **Es la única parte del código que usa Workers**, y tiene sentido que sea esa: es el cálculo más caro de toda la app.

### 3.4 Patrón "API Route + Admin SDK" (operaciones con reglas de negocio que no pueden vivir en el cliente)

```
Cliente → fetch('/api/projects' | '/api/resources' | '/api/auth/claims', { Authorization: Bearer <idToken> })
   │
   ▼
apiAuth.verifyRequestAuth()  → verifica JWT contra JWKS de Google (sin Admin SDK, vía `jose`)
   │
   ▼
Route handler → usa firebase-admin (permisos elevados, bypassa Firestore Rules)
```

Se usa para: límite de proyectos por plan (free=1), asignación de custom claims (`organizationId`), webhooks de billing (Flow), envío de invitaciones. Es el lugar correcto para lógica que el cliente no debe poder saltarse (un usuario free no puede mentir su propio plan desde el navegador).

---

## 4. Configuración clave

| Archivo | Qué define | Nota |
|---|---|---|
| `next.config.ts` | CSP, PWA (next-pwa), Sentry, fallback de Webpack para ExcelJS en cliente | CSP permite `'unsafe-eval' 'unsafe-inline'` en `script-src` — típico de apps con librerías que generan PDF/Excel en cliente, pero relaja la protección XSS. PWA con `aggressiveFrontEndNavCaching: true` — bueno para velocidad percibida, pero puede servir pantallas cacheadas levemente desactualizadas tras un cambio de workspace si no se invalida correctamente (mitigado parcialmente porque `switchWorkspace()` fuerza `window.location.reload()`). |
| `firestore.rules` | Autorización por `organizationId` (custom claim), cero `get()` extra salvo en subcolecciones de proyecto | Ya intervenido hoy — ver hallazgo de índices abajo, que es un problema relacionado pero distinto (autorización vs. capacidad de query). |
| `firestore.indexes.json` | Solo 2 índices compuestos definidos (`recursos`, `apus`) | Ver hallazgo #2 — están desactualizados. |
| `vitest.config.ts` / `__tests__/` | Tests unitarios de domain/engines | Buena cobertura en motores normativos (NCh433, Gantt, coherencia, cubicación); no cubre repositories/services con mocks de Firestore más allá de `resourceService.test.ts`. |

---

## 5. Cuellos de botella y riesgos identificados (ordenados por severidad)

**1. 🔴 Bug confirmado: `POST /api/resources` falla en runtime.**
`src/app/api/resources/route.ts` construye el payload con `tenantId: tenantId` (línea 52), pero `ResourceService.createResource` → `ResourceRepository.getNextCode(resource.organizationId, ...)` (línea 42 de `ResourceService.ts`) espera el campo `organizationId`. Como el payload nunca trae ese campo, `organizationId` llega `undefined` y `doc(db, "organizaciones", undefined, "counters", "resources")` debería lanzar un error de Firestore (referencia de documento inválida) antes de llegar a escribir nada. Si algún flujo de producto usa esta ruta API (en vez del flujo de UI que sí pasa por `ResourceRepository` correctamente), la creación de recursos vía esa vía está rota.

**2. 🔴 Índices de Firestore desincronizados con las queries reales.**
`firestore.indexes.json` define índices compuestos sobre el campo `tenantId` para las colecciones `recursos` y `apus`. Pero al buscar `tenantId` en todo `src/`, solo aparece en `api/resources/route.ts` y `apiAuth.ts` — **ningún repositorio query usa ese campo**. Las queries reales son:
   - `ResourceRepository.listActiveByOrganization`: `where("activo","==",true).orderBy("actualizadoEn","desc")` sobre `organizaciones/{orgId}/recursos` (sin filtro por campo `tenantId`; el scoping es por path).
   - `APURepository.listByOrganization`: `where("organizationId","==",orgId).orderBy("actualizadoEn","desc")` sobre `apus`.

   Ninguna de las dos calza con el índice `tenantId + activo + actualizadoEn` ni con `tenantId + actualizadoEn` definidos. Una query con `where` + `orderBy` en campos distintos generalmente requiere un índice compuesto explícito en Firestore; si el índice real no fue creado por separado en la consola de Firebase (y por tanto no está reflejado en este archivo versionado), `APURepository.listByOrganization` — que se usa para listar TODOS los APUs de la organización — debería fallar con `FAILED_PRECONDITION: The query requires an index` la primera vez que corre contra una base limpia. Esto se verifica en minutos: basta abrir el listado de APUs en un proyecto y mirar la consola.

**3. 🟠 `useGanttStore` no tiene debounce — inconsistente con el resto de "herramientas".**
A diferencia de `useEstadoHerramienta` (debounce 800ms, usado por cubicaciones/itemizado/presupuesto/APU), `useGanttStore.actualizarTarea/agregarTarea/eliminarTarea` llaman `estadoHerramientaService.guardar()` de forma síncrona en cada acción (`src/store/useGanttStore.ts`, función `_guardar`). Cada llamada hace un `getDoc` previo + `writeBatch` de 3 documentos. Si el Gantt dispara `actualizarTarea` en cada frame de un drag (resize de barra, por ejemplo) en vez de solo al soltar, esto es una amplificación de escrituras notoria. Vale la pena confirmar en el componente de arrastre (`GanttSVG.tsx`/`GanttTable.tsx`) si el evento está atado a `onDrag` o a `onDragEnd`/`onMouseUp`.

**4. 🟠 Casi no hay lecturas en tiempo real — el resto del dashboard es "snapshot-on-mount".**
Solo 2 lugares usan `onSnapshot` (tiempo real): `finanzas/cxc/page.tsx` y `useAlertas.ts` (este último ni siquiera está montado en ningún layout activo, ver `ANALISIS_PROYECTO_OBRAPRO.md` §7). El resto de los ~90 puntos donde se llama `getDocs()` hacen una lectura única al montar el componente. Esto es razonable para un ERP donde la colaboración simultánea es poco frecuente, pero implica: si dos personas de la misma empresa editan el mismo proyecto a la vez, ninguna ve los cambios de la otra sin recargar manualmente. Es una decisión de producto válida hoy, pero limita escalar hacia "equipos trabajando en paralelo sobre el mismo proyecto" sin rediseñar esas pantallas.

**5. 🟡 Sin paginación/límite en queries de colecciones globales por tenant.**
Repositorios y páginas que filtran colecciones globales (`trabajadores`, `finanzas_facturacion`, `crm_clientes`, etc.) por `organizationId` generalmente no aplican `limit()`. `ResourceRepository` y `APURepository` sí pusieron `limit(limitCount)` (good practice), pero la mayoría de páginas bajo `rrhh/`, `finanzas/`, `legal/` que llaman `getDocs` directo no lo hacen. Hoy, con pocos datos por empresa, es invisible. A medida que una empresa acumule años de facturas/trabajadores/contratos, esas pantallas van a traer **todo el historial completo** al navegador en cada carga — esto escala mal con el tiempo, no con la cantidad de empresas (cada tenant paga su propio costo de query, pero ese costo crece sin techo).

**6. 🟡 Zustand organizado en dos ubicaciones distintas.**
`src/store/` (useGanttStore, budgetStore) y `src/hooks/use*Store.ts` (eléctrico, gas, sanitario, térmico) son el mismo concepto (estado Zustand) en dos carpetas distintas. No es un problema de performance, pero sí de mantenibilidad — alguien buscando "dónde están los stores" tiene que mirar en dos lugares. Vale la pena consolidar en `src/store/` y dejar `hooks/` solo para hooks de verdad (lectura/efectos), no para definiciones de store.

**7. 🟡 Páginas que evitan la capa `repositories/`.**
Ya mencionado en la sección 2 — son las mismas pantallas que hoy tenían huecos en `firestore.rules`. Síntoma y causa están conectados: sin una capa de acceso a datos única, el costo de mantener consistencia (reglas, índices, nombres de campo) se paga una vez por cada pantalla en lugar de una vez por colección.

---

## 6. Fortalezas a mantener

- **Separación domain puro / engines / services / repositories** en los módulos "maduros" (eléctrico, gas, sanitario, térmico, APU, presupuesto, Gantt) — son testeables sin mockear Firebase.
- **Web Worker para CPM** — la única operación realmente cara de CPU está correctamente fuera del hilo principal.
- **`useEstadoHerramienta`**: debounce + paracaídas localStorage + guardrail de tamaño + versionado — es un patrón sólido y debería ser el estándar que se replique (incluyendo en Gantt, hallazgo #3).
- **Reglas de Firestore basadas en custom claim (`organizationId`) sin `get()` adicional** en la mayoría de colecciones — esto es deliberadamente rápido y evita el antipatrón común de Firestore de reglas que hacen lecturas extra por cada request.
- **`firebase-admin` aislado a API routes**, nunca expuesto al cliente — los límites de plan y los webhooks de billing no se pueden saltar desde el navegador.

---

## 7. Recomendaciones priorizadas

1. Corregir `route.ts` de `/api/resources` (campo `tenantId` → `organizationId`) — 1 línea, bug activo.
2. Verificar en la consola de Firebase si las queries de `APURepository.listByOrganization` y `ResourceRepository.list*ByOrganization` están realmente indexadas; si no, regenerar `firestore.indexes.json` con `firebase firestore:indexes` desde un entorno donde ya se haya ejecutado la query (Firebase ofrece el link directo para crear el índice exacto que falta) y comprometerlo al repo.
3. Aplicar debounce a `useGanttStore._guardar`, o al menos atarlo a `onDragEnd` si no lo está ya.
4. Auditar las pantallas que llaman Firestore directo desde `page.tsx` y migrarlas a `repositories/` — no es urgente, pero cada una es un futuro bug de permisos/índices esperando a pasar.
5. Agregar `limit()` + paginación a los listados de colecciones globales de mayor volumen esperado (facturación, trabajadores, contratos) antes de que el primer cliente real acumule 2-3 años de datos.
