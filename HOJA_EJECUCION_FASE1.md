# ObraPro Chile — Hoja de Ejecución Técnica · Fase 1 (archivo por archivo)
**Fecha:** 10-jun-2026 · Deriva 1:1 de `PLAN_EJECUCION_FASE1.md`. Sin arquitectura nueva, sin features nuevas, sin cambio de alcance.

Convenciones: **[ELIMINAR]** se borra en este paso · **[DEPRECATED→Paso N]** puente vivo con fecha de muerte · **[CONGELADO]** queda en repo, sin menú ni desarrollo.

---

## Paso 1 — Cierre de plataforma y limpieza (1 día)

**Impacto:** repo reproducible, plataforma única (Firestore), cero indecisión.

**Archivos:**
- **[ARCHIVAR — enmienda ADR-001]** `supabase/` se mueve a `docs/adr/spike-supabase/` (no se elimina ni queda en raíz). La evaluación Firestore vs Postgres quedó formalizada en `docs/adr/ADR-001-plataforma-datos-dominio-obra.md` con trigger objetivo de re-evaluación al cierre de Fase 2.
- **[ELIMINAR]** `src/app/(dashboard)/` (duplicado; el canónico es `src/app/dashboard/`).
- **[ELIMINAR]** `src/app/test/`.
- **[ELIMINAR]** raíz: `jre/`, `jre21/`, `jre.zip`, `jre21.zip`, `src.zip`, `proyecto_auditoria.zip`, `firestore-debug.log`, `lint_output.txt`, `lint_current.txt`, `lint_report.json`, `tsc_output.txt`, `eslint_out.txt`, `any_usages.txt`, `tree.txt`, `repo_tree.txt`, `repo_tree_utf8.txt`, `user_request_raw.txt`, `glassify.cjs`, `glassify2.cjs`, `glassify3.cjs`, `patch.cjs`, `patch2.cjs`, `safe_patch.cjs`, `extract.cjs`, `extract.js`, `tsconfig.tsbuildinfo`.
- **Modificar** `.gitignore`: agregar `*.zip`, `*.log`, `*_output.txt`, `tsconfig.tsbuildinfo`, `coverage/`, `jre*/`.
- **Modificar** `README.md`: una línea declarando "Plataforma de datos: Firebase/Firestore (decisión cerrada Fase 1; no existe plan Supabase)".
- Consolidar los 9 documentos de auditoría sueltos de la raíz en `docs/auditorias/` (mover, no borrar).

**Se conserva temporalmente:** nada de lo listado — la limpieza es total. `scripts/status-report.cjs` se conserva (lo usa `npm run status`).

**Contratos nuevos:** ninguno.

**Tests:** ninguno nuevo. `npm run test` y `npm run build` deben quedar igual de verdes que antes (verificación de que nada borrado estaba importado).

**Aceptación (verificable):**
- `git status --short | wc -l` → 0 tras los commits temáticos.
- `ls` de raíz ≤ 15 entradas.
- `grep -rn "supabase" src/ package.json` → 0 resultados.

**Riesgo fuera de orden:** si se limpia después de los pasos 2–4, los commits de tenancy quedan mezclados con 228 archivos WIP → imposible revisar o revertir; y Supabase vivo invita a diseñar las rules "para las dos bases".

---

## Paso 2 — Modelo multi-tenant `organizationId` (2 días)

**Impacto:** toda la tenancy deja de colgar del `uid`; base para rules v2, catálogo y colaboración futura.

**Archivos:**
- **Crear** `src/types/organizacion.ts` — contrato nuevo (ver abajo).
- **Modificar** `src/contexts/AuthContext.tsx`: al registrarse/iniciar sesión por primera vez, crear `organizaciones/{orgId}` personal (`orgId = "org_" + uid`); exponer `{ uid, organizationId, rol }` en el contexto. Sesión invitada (anónima) → org efímera `org_guest_{uid}`.
- **Modificar** `src/lib/services/projectService.ts` y `src/lib/repositories/` (ProjectRepository): estampar `organizationId` en `create`; `listByUser(userId)` → `listByOrganization(organizationId)`; agregar `organizationId` a `PROTECTED_FIELDS` (inmutable).
- **Modificar** `src/lib/hooks/useProyectoActivo.ts`: agregar `organizationId` al contrato `ProyectoActivo` (campo requerido en proyectos nuevos, opcional en legados hasta el backfill del Paso 4).
- **Modificar** `src/app/dashboard/proyectos/nuevo/page.tsx` y `src/app/dashboard/proyectos/page.tsx`: crear/listar vía servicio con `organizationId` (sin lógica en el componente).
- **Modificar** `src/lib/services/estadoHerramientaService.ts` y `src/lib/services/configuracionEconomicaService.ts`: incluir `organizationId` (tomado del proyecto activo/AuthContext) en cada documento escrito. **No** cambiar rutas de colecciones.
- **[DEPRECATED→Paso 4]** `userId` en documentos de proyecto: se sigue escribiendo en paralelo a `organizationId` hasta completar el backfill (puente para no romper las rules v1 vigentes).

**Contratos nuevos (quedan así):**
```ts
// src/types/organizacion.ts
export type RolMiembro = "owner" | "editor" | "lector";
export interface Organizacion {
  id: string;                      // "org_" + uid fundador (org personal)
  nombre: string;
  members: Record<string, RolMiembro>; // uid → rol
  creadoEn: string;                // ISO-8601
  creadoPor: string;               // uid
}
// AuthContext expone:
export interface SesionActiva { uid: string; organizationId: string; rol: RolMiembro; }
```

**Tests:**
- Nuevo `src/__tests__/organizacion.test.ts`: creación de org personal, inmutabilidad de `organizationId` en payloads de update (unit sobre servicio con mock de repo).
- Modificar `src/__tests__/resourceService.test.ts` si estampa tenant.

**Aceptación:** crear cuenta nueva en dev → existe `organizaciones/org_{uid}` con `members[uid]="owner"`; todo proyecto nuevo tiene `organizationId` y `userId`; `npm run test` verde.

**Riesgo fuera de orden:** escribir rules v2 (Paso 3) sin este modelo obliga a reglas sobre `uid` que se reescriben en semanas (doble migración de reglas y datos — el riesgo más caro de la fase).

---

## Paso 3 — `firestore.rules` v2 + tests de reglas (2 días)

**Impacto:** corrige el P0.1 (rutas nuevas bloqueadas por default-deny) y cambia la base de acceso a membresía de organización.

**Archivos:**
- **Modificar** `firestore.rules` (reescritura):
  - Función `esMiembro(orgId)` → `get(/databases/$(db)/documents/organizaciones/$(orgId)).data.members[request.auth.uid] != null`; `esEditor(orgId)` para escrituras (`owner|editor`).
  - `match /organizaciones/{orgId}`: read miembros; create si `request.auth.uid` queda como owner; update solo owner; `members` no vaciable.
  - `match /proyectos/{id}`: acceso por `esMiembro(resource.data.organizationId)`; **fallback temporal** por `userId` (`isProjectOwner`) mientras existan docs sin backfill **[DEPRECATED→Paso 4: eliminar el fallback]**.
  - **Agregar** subcolecciones hoy ausentes: `herramientas/{tool}` (read miembro / write editor), `herramientas/{tool}/historial/{v}` (create editor; update/delete `false` — inmutable), `configuracion/{doc}` y `configuracion/{doc}/historial/{v}` (ídem).
  - **Agregar** colección raíz `configuracion_economica/{doc}` + `historial`: read autenticado, write solo rol owner de la org propietaria (en Fase 1: solo lectura desde cliente, escritura denegada salvo seed).
  - `audit_logs`: ya inmutables — mantener.
  - `apus` y `resources`: cambiar `tenantId == request.auth.uid` → `tenantId == organizationId` con `esMiembro` **[el rename de datos ocurre en Paso 4]**; mientras tanto aceptar ambos (`||`) **[DEPRECATED→Paso 4]**.
- **Modificar** `src/__tests__/firestore.rules.test.ts`: casos allow/deny por CADA ruta nueva (miembro lee, no-miembro denegado, editor escribe, lector no escribe, historial inmutable, cookie/uid ajeno denegado).

**Se elimina:** nada de código; se eliminan los *huecos* (default-deny silencioso sobre rutas reales).

**Contratos nuevos:** las rutas de Firestore quedan canónicas y documentadas en el encabezado de `firestore.rules`.

**Aceptación:** `npm run test` con emulador → suite de rules verde con ≥ 2 casos (allow+deny) por ruta; guardar una cubicación en dev escribe en Firestore real (verificar `origen: "remoto"` al recargar).

**Riesgo fuera de orden:** desplegar la app actual sin este paso = pérdida silenciosa de datos de negocio (todo cae a caché local); hacerlo antes del Paso 2 = reglas sobre uid que habrá que rehacer.

---

## Paso 4 — Backfill `organizationId` (1 día)

**Impacto:** ningún usuario existente pierde acceso al activar rules v2 definitivas.

**Archivos:**
- **Crear** `scripts/backfill-organizaciones.cjs` (firebase-admin, ya está `firebase-tools` en devDeps): para cada `proyectos/*` con `userId` y sin `organizationId` → crear/usar `organizaciones/org_{userId}` y estampar `organizationId`; documentos sin `userId` → `huerfano: true`. Igual para `apus` y `resources` (`tenantId: uid → org_{uid}`).
- **Modificar** `firestore.rules`: **eliminar** los fallbacks `[DEPRECATED→Paso 4]` del Paso 3 (fallback por `userId` y el `||` de tenantId).
- **Modificar** `src/lib/services/projectService.ts`: dejar de escribir `userId` duplicado (se conserva el campo en docs antiguos, solo se deja de estampar).

**Se conserva temporalmente:** el campo `userId` en documentos históricos (dato, no contrato).

**Tests:** caso en `firestore.rules.test.ts`: doc backfilleado accesible por su org; doc `huerfano` inaccesible.

**Aceptación:** consulta de verificación en el script imprime `proyectos sin organizationId: 0`; usuario pre-existente entra y ve sus proyectos.

**Riesgo fuera de orden:** activar rules v2 sin backfill = los únicos usuarios reales pierden acceso a sus proyectos el día del deploy.

---

## Paso 5 — Auth real en el edge y APIs (2 días)

**Impacto:** corrige P0.2; nadie sin token Firebase válido usa la app ni quema cuota de IA. *(Nota: `src/lib/auth/apiAuth.ts` y `verifySession.ts` ya existen y `/api/apus` + `/api/resources` ya los usan — este paso extiende, no inventa.)*

**Archivos:**
- **Modificar** `src/proxy.ts`: validar criptográficamente `__session` con `jose`/`verifySession` (JWKS de Google cacheado). Cookies `session_active`/`guest_session` solo válidas si `NODE_ENV !== "production"`. **No** se altera la cadena de matchers ni el flujo de redirect (regla del proyecto: lógica mínima, misma interfaz).
- **Modificar** `src/app/api/ai/route.ts`, `src/app/api/gemini/chat/route.ts`, `src/app/api/academia/rag/route.ts`, `src/app/api/academia/upload/route.ts`, `src/app/api/ai/audit/route.ts`: anteponer `verifyRequestAuth(req)` (mismo patrón que `/api/apus`); mantener rate limiting existente.
- **[ELIMINAR]** `src/app/api/ai/chat/route.ts` (ruta Groq) y `GROQ_API_KEY` de `.env.local.template` — decisión de proveedor único (Plan §1). Verificar consumidores con `grep -rn "api/ai/chat" src/` y redirigirlos a `aiService`/Gemini.
- **Modificar** `src/app/api/auth/session/route.ts`: en producción, `type: "guest"`/`"active"` ya no crean sesión por sí solas (la cookie útil pasa a ser `__session` con el ID token); conservar DELETE.

**Se conserva temporalmente:** **[DEPRECATED→fin de Fase 1]** aceptación de `guest_session` en dev para el Modo Demo local.

**Contratos nuevos:** toda API protegida responde `401 {error}` sin token; el proxy redirige a `/` con `callbackUrl` (igual que hoy).

**Tests:**
- Modificar `src/__tests__/rateLimiter.test.ts` si cambia la firma.
- Nuevo `src/__tests__/apiAuth.test.ts`: token inválido → 401; token expirado → 401 (mock de JWKS).
- e2e (Paso 12) incluye: cookie fabricada → redirect a `/`.

**Aceptación:** `curl -X POST /api/ai -H "Cookie: session_active=true"` → 401; con ID token válido → 200; login normal sigue funcionando.

**Riesgo fuera de orden:** lanzar beta antes de esto = cualquier visitante fabrica la cookie, consume Gemini y accede al dashboard; hacerlo antes del Paso 2 no daña, pero el rol de org aún no existiría para autorizar APIs por organización (retrabajo menor).

---

## Paso 6 — Sidebar honesto (0.5 días)

**Impacto:** ninguna entrada de menú lleva a vitrinas; lo incompleto queda etiquetado.

**Archivos:**
- **Crear** `src/components/kernel/BadgeEstado.tsx`: badge `Beta` / `En construcción` (tokens DS, sin colores estáticos).
- **Modificar** `src/components/kernel/Sidebar.tsx` (estructura `modules`, líneas ~41–122):
  - **[CONGELADO — quitar del menú]**: `academia-ia` (/dashboard/academia), `academia` (/dashboard/estudio), `Licitación` (subitem de herramientas), `biblioteca` (/dashboard/biblioteca).
  - **Beta**: `scheduling` (Programación), `construction` (Construcción/Libro de Obra) → `badge: "beta"`.
  - **En construcción**: `Permisos DOM` → `badge: "construccion"`.
  - Render del badge junto al nombre (componente nuevo).
- **Modificar** `src/components/kernel/CommandCenter.tsx`: quitar los congelados de la paleta de comandos (verificar con `grep -n "academia\|licitacion\|biblioteca" src/components/kernel/CommandCenter.tsx`).

**Se elimina:** solo entradas de menú/paleta. **Las páginas congeladas NO se borran** (quedan accesibles por URL directa para el equipo; son [CONGELADO]).

**Tests:** ninguno unit; el e2e del Paso 12 navega el sidebar y falla si aparece un módulo congelado.

**Aceptación:** render del sidebar sin Academia/Licitación/Biblioteca; Programación y Construcción muestran badge Beta; `npm run build` verde.

**Riesgo fuera de orden:** cada demo previa a este paso enseña vitrinas y contamina el feedback de beta con módulos que no existen.

---

## Paso 7 — Especialidades pendientes a Firestore: `ridda` y Cuadro de Cargas SEC (1.5 días)

**Impacto:** muere el último localStorage-como-fuente en herramientas.

**Archivos:**
- **Modificar** `src/lib/services/estadoHerramientaService.ts`: agregar `"ridda"` y `"cuadro-cargas-sec"` a `HerramientaId` (el union type actual no los tiene).
- **Modificar** `src/app/dashboard/herramientas/ridda/page.tsx`: reemplazar efectos `localStorage.getItem/setItem` por `useEstadoHerramienta<EstadoRidda>(proyectoId, "ridda", DEFAULT)` con setters-wrapper (patrón idéntico al aplicado en cubicaciones/itemizado/apu/presupuesto).
- **Modificar** la vista del Cuadro de Cargas SEC (componente bajo `src/app/dashboard/herramientas/` o `src/components/engineering/` — ubicar con `grep -rln "CuadroCargasSEC" src/`): mismo reemplazo, herramienta `"cuadro-cargas-sec"`.
- **Modificar** `firestore.rules.test.ts`: las rutas ya están cubiertas genéricamente por `herramientas/{tool}` (Paso 3) — agregar 1 caso con id nuevo.

**Se conserva temporalmente:** claves legadas `proyecto_{id}_ridda` en localStorage como caché de migración (lectura una vez, igual que el resto — mecanismo ya existente en `estadoHerramientaService.cargar`).

**Contratos nuevos:** interfaces `EstadoRidda` / `EstadoCuadroCargas` locales a cada página (mismo patrón EstadoPresupuesto).

**Tests:** smoke unit del default + carga legada (reusar patrón si existe; si no, cubierto por e2e).

**Aceptación:** `grep -rn "localStorage.setItem(\`proyecto_" src/app` → 0 resultados fuera de servicios/hook; editar RIDAA, recargar desde otro navegador y ver el dato.

**Riesgo fuera de orden:** si se hace antes del Paso 3, los datos migrados caen al default-deny y viven solo en caché (pérdida silenciosa exactamente en el módulo recién migrado).

---

## Paso 8 — Programación (Gantt) Beta con persistencia (2 días)

**Impacto:** la capa de programación deja de ser vitrina: motor CPM existente + persistencia real.

**Archivos:**
- **Modificar** `src/lib/services/estadoHerramientaService.ts`: agregar `"programacion"` a `HerramientaId`.
- **Modificar** `src/app/dashboard/programacion/page.tsx` (hoy 11 líneas — wrapper) y el componente real que monta (ubicar con `grep -rn "motor-gantt\|useGanttStore" src/components src/app`): conectar el estado del Gantt a `useEstadoHerramienta<EstadoProgramacion>(proyectoId, "programacion", DEFAULT)`.
- **Modificar** `src/lib/store/useGanttStore.ts`: queda SOLO como estado UI en memoria (zoom, selección); **[DEPRECATED→Paso 10]** cualquier persistencia propia (Dexie/localStorage) que contenga.
- Motor `src/lib/engines/motor-gantt.ts`: **sin cambios** (tests existentes `motor-gantt.test.ts` lo protegen).

**Contratos nuevos:** `interface EstadoProgramacion { tareas: TareaGantt[]; /* tipos ya definidos por el motor */ }` — reutilizar tipos del motor, no crear nuevos.

**Tests:** mantener `motor-gantt.test.ts` verde; caso de rules ya cubierto por `herramientas/{tool}`.

**Aceptación:** crear 5 tareas con dependencias, recargar en otro navegador → mismo Gantt y misma ruta crítica; badge Beta visible (Paso 6).

**Riesgo fuera de orden:** antes del Paso 3 = mismo default-deny del Paso 7; antes del Paso 6 = módulo sin badge aparenta producción (regla violada: la capa de obra como vitrina).

---

## Paso 9 — Catálogo de recursos por organización + importador XLSX (3 días)

**Impacto:** mueren los precios hardcodeados como única fuente; cada org gestiona su catálogo con vigencia visible.

**Archivos:**
- **Modificar** `src/lib/repositories/ResourceRepository.ts` + `src/lib/services/ResourceService.ts`: colección `organizaciones/{orgId}/recursos` (mover desde `resources` raíz); CRUD estampando `organizationId`, `vigenciaDesde` (ISO) y `fuente` en cada precio (el tipo `Resource.priceHistory[].date/source` YA existe en `types/presupuestos.ts` — usarlo, no duplicarlo).
- **Modificar** `src/lib/services/presupuestoService.ts`: **[ELIMINAR]** el mock `getRecursosMaestros()` hardcodeado → delega en `ResourceService`.
- **Crear** `src/lib/services/importadorPreciosService.ts`: parseo XLSX (lib `xlsx` ya instalada) → valida con `zod` (ya instalada) → upsert en recursos. Columnas: `codigo, descripcion, unidad, precio, fecha, fuente`.
- **Modificar** `src/app/dashboard/catalogo/page.tsx`: botón "Importar XLSX" + columna de vigencia + banner si >6 meses (usar `date-fns`).
- **Modificar** `src/lib/services/itemizadoService.ts`: `PRECIO_REF_2024` queda **[DEPRECATED→Fase 2]** como semilla de último recurso; el flujo busca primero precio del catálogo de la org (el comentario de desfase de vigencia ya presente se mantiene).
- **Modificar** `firestore.rules`: subcolección `organizaciones/{orgId}/recursos/{id}` (read miembro / write editor) + test.

**Se conserva temporalmente:** `PRECIO_REF_2024` (semilla marcada) y `src/lib/data/ondacDB.ts` (consumido por `CalculationEngine.calcularPartidaAutomatica`) — ambos **[DEPRECATED→Fase 2: estrategia de datos]**, no se borran en Fase 1.

**Contratos nuevos:** ninguno de dominio (se reutiliza `Resource`); el contrato del importador es la fila zod validada.

**Tests:**
- Nuevo `src/__tests__/importadorPrecios.test.ts`: fila válida, fila con precio negativo (rechazo), fecha futura (rechazo), duplicado (upsert).
- Modificar `src/__tests__/resourceService.test.ts` a la ruta por organización.

**Aceptación:** importar un XLSX de 100 filas → 100 recursos visibles en catálogo con fecha; usarlos en un APU; recurso con fecha 2024 muestra banner de antigüedad.

**Riesgo fuera de orden:** hacerlo antes de los Pasos 2–3 deja precios globales o por uid → tercera migración posterior y riesgo de filtrar precios entre clientes.

---

## Paso 10 — Consolidación de motores y stack (1.5 días)

**Impacto:** un solo motor por dominio; mueren los duplicados con fecha cumplida.

**Archivos:**
- **[ELIMINAR]** `src/lib/engines/electric.ts` — antes: `grep -rln "engines/electric\"" src/` y migrar cada import a `electricUnified.ts` (los tests `electric.test.ts`/`electrico-*.test.ts` se apuntan al unificado o se eliminan si duplican `electricUnified.test.ts`).
- **[ELIMINAR]** `BudgetEngine` de `src/lib/store/budgetStore.ts`: su único consumidor es `src/components/financial/PresupuestoMaestro.tsx` → migrarlo a `calcularCierreFinanciero` + helpers de `APUEngine` (`calculateTotalQuantity`, `mapBOMToBudget` viven en apuEngine). Si tras esto budgetStore queda vacío, **[ELIMINAR]** el archivo.
- **[ELIMINAR]** wrappers `@deprecated` de `src/lib/engines/apuEngine.ts` (`calcularCierreFinanciero` wrapper y `calculateFooter` legacy) — antes verificar consumidores: `grep -rn "APUEngine.calcularCierreFinanciero\|APUEngine.calculateFooter" src/`.
- **[ELIMINAR]** `src/lib/db/dexie.ts` y la dependencia `dexie` de `package.json` — antes: `grep -rln "dexie" src/` (hoy: `dexie.ts` y `useGanttStore.ts`; el Paso 8 ya desconectó el segundo).
- **[ELIMINAR]** dependencia `@google/generative-ai` si `aiService` quedó solo sobre `@ai-sdk/google` (verificar `grep -rn "generative-ai" src/`).
- **Modificar** `src/lib/engines/apuEngine.ts`: `LEYES_SOCIALES_PCT`/`LEYES_SOCIALES` re-exports quedan **[DEPRECATED→Fase 2]** (los usan las páginas APU; puente documentado).

**Tests:** correr la suite completa; los tests de motores no cambian de resultados (los duplicados eliminados delegaban en el mismo dominio desde el refactor de junio).

**Aceptación:** `npm run build` verde; `grep -rn "BudgetEngine\|engines/electric\"\|dexie" src/` → 0; `package.json` sin `dexie` ni `@google/generative-ai`.

**Riesgo fuera de orden:** consolidar antes del Paso 8 rompe el Gantt (useGanttStore aún colgaría de Dexie); consolidar después del Paso 12 obliga a reescribir e2e que tocaban PresupuestoMaestro.

---

## Paso 11 — Dashboard con datos reales (2 días)

**Impacto:** el Centro de Operaciones deja de ser vitrina; KPIs honestos por organización.

**Archivos:**
- **Crear** `src/lib/services/dashboardService.ts`: agregaciones de lectura — n proyectos de la org (`projectService.listByOrganization`), totales de presupuestos vigentes (`estadoHerramientaService.cargar(id, "presupuesto")` por proyecto), últimas 10 entradas de `audit_logs`, estado de especialidades por proyecto. Solo lecturas; sin colección nueva.
- **Modificar** `src/app/dashboard/page.tsx` (578 líneas): eliminar todo dato simulado (verificar con `grep -n "Math.random\|simulado\|mock" src/app/dashboard/page.tsx` — hoy hay ≥1) y alimentar los widgets existentes (`src/components/dashboard/`) desde `dashboardService`. Estado vacío honesto: org nueva ve ceros + CTA "Crear primer proyecto".
- **Modificar** `src/components/dashboard/KpiFooter.tsx` y widgets que reciban datos: solo cambio de props/fuente, no de diseño.

**Se elimina:** los mocks inline del dashboard. **Se conserva:** el diseño y los componentes de widget tal cual.

**Contratos nuevos:** `interface ResumenDashboard { proyectos: number; presupuestoTotalCLP: number; herramientasActivas: number; ultimaAuditoria: AuditLogEntry[] }` (en dashboardService).

**Tests:** nuevo `src/__tests__/dashboardService.test.ts` con repos mockeados: org sin proyectos → ceros; org con 2 proyectos → suma correcta.

**Aceptación:** cuenta nueva → dashboard en ceros sin datos fantasma; cuenta con proyectos → el total coincide con el Presupuesto Maestro del proyecto (mismo número, mismo formato).

**Riesgo fuera de orden:** hacerlo antes de los Pasos 4–9 = lee colecciones vacías → ceros falsos para usuarios reales y la tentación de "devolver los mocks mientras tanto" (la vitrina renace).

---

## Paso 12 — CI + e2e Playwright (2.5 días)

**Impacto:** ninguna regresión entra a main; el flujo de negocio queda blindado de punta a punta.

**Archivos:**
- **Crear** `.github/workflows/ci.yml`: jobs `lint` (eslint), `typecheck` (tsc --noEmit), `unit` (vitest), `rules` (vitest + emulador Firestore: `firebase emulators:exec`), `e2e` (Playwright contra `next start` + emuladores). Merge a main bloqueado sin verde.
- **Crear** `playwright.config.ts` + `e2e/` con 5 specs:
  1. `auth.spec.ts` — login real entra; cookie fabricada (`session_active=true`) NO entra (valida Paso 5).
  2. `proyecto.spec.ts` — crear proyecto → aparece en listado con organizationId.
  3. `flujo-presupuesto.spec.ts` — cubicar → itemizado → enviar a presupuesto → total correcto.
  4. `persistencia.spec.ts` — guardar APU, limpiar localStorage, recargar → dato vuelve de Firestore (valida "Firestore = verdad").
  5. `export.spec.ts` — exportar PDF del presupuesto → descarga no vacía.
- **Modificar** `package.json`: scripts `test:rules`, `test:e2e`; mover `playwright` a config real (hoy instalado sin uso).
- **Modificar** `vitest.config.ts` si hace falta separar la suite de rules.

**Se conserva temporalmente:** `run_tests.ps1` **[DEPRECATED→cuando CI esté verde 2 semanas]**.

**Contratos nuevos:** el pipeline es el contrato: lint+tsc+unit+rules+e2e verdes = mergeable.

**Aceptación:** pipeline verde en un PR de prueba; romper una rule a propósito → job `rules` rojo; los 5 e2e pasan contra emuladores en CI y en local.

**Riesgo fuera de orden:** escribir e2e antes de los Pasos 5–11 = tests sobre auth falsa, mocks de dashboard y código que el Paso 10 borra; el CI nace rojo o testea mentiras, y el equipo aprende a ignorarlo.

---

## Resumen de puentes deprecated (nada queda sin fecha de muerte)

| Puente | Muere en |
|---|---|
| Doble estampado `userId` + `organizationId` | Paso 4 |
| Fallback rules por `userId` y `tenantId==uid` | Paso 4 |
| `guest_session` aceptada en dev | Fin de Fase 1 |
| Persistencia propia de `useGanttStore` | Paso 10 |
| `BudgetEngine`, `electric.ts`, wrappers APUEngine, Dexie | Paso 10 |
| `run_tests.ps1` | CI verde 2 semanas |
| `PRECIO_REF_2024`, `ondacDB.ts`, re-exports `LEYES_SOCIALES*` | Fase 2 (estrategia de datos) — marcados, no borrados |

**Congelados (quedan en repo, sin menú, sin desarrollo):** `/dashboard/academia` + `/api/academia/*`, `/dashboard/estudio`, `/dashboard/licitacion`, `/dashboard/biblioteca`, `types/bim*`.
