# ObraPro Chile — Plan de Ejecución Cerrado · Fase 1
**Fecha:** 10-jun-2026 · **Carácter:** decisiones cerradas. Lo que no está aquí, no se hace en Fase 1.

---

## 1. Stack canónico final (lo único permitido en código nuevo)

| Capa | Decisión cerrada |
|---|---|
| Framework | Next.js 16 App Router + React 19 + TypeScript estricto |
| Datos de negocio | **Firebase: Firestore + Auth. Única plataforma. Se elimina el plan Supabase.** |
| Persistencia | `estadoHerramientaService` (herramientas) + repositorios (`lib/repositories`) — toda escritura con versionado + audit log |
| Multi-tenant | `organizationId` en todo documento de negocio. `organizaciones/{orgId}` con `members: { uid: rol }`. El uid NUNCA es clave de tenancy |
| Config de dominio | `lib/domain/economia` + `configuracionEconomicaService` (global → override por organización → override por proyecto) |
| Estado UI | Zustand o useState, **solo en memoria** |
| Caché | localStorage vía `safeGet/SetItem`, solo read-through de Firestore o preferencias efímeras de UI (tabs abiertos, filtros) |
| UI | Tailwind + tokens design-system, componentes `kernel/` y `ui/`, Framer Motion, mínimo 9.5px |
| IA | **Un solo proveedor: Gemini (`@ai-sdk/google`) detrás de `aiService`. Groq se elimina.** Toda IA visible al usuario lleva badge Beta |
| Exportación | jsPDF/autotable (informes), docx (memorias), xlsx (importar/exportar precios) |
| Tests | Vitest (motores, servicios, rules) + Playwright (5 e2e del flujo crítico) en CI obligatorio |

## 2. Stack legacy temporal (tolerado solo hasta el hito que lo elimina)

| Legacy | Tolerado hasta | Reemplazo |
|---|---|---|
| Claves `proyecto_{id}_{tool}` en localStorage como caché | Permanente como **caché**; prohibido como fuente | Ya implementado |
| `BudgetEngine` (budgetStore.ts) y wrappers `@deprecated` de APUEngine | Paso 10 | `calcularCierreFinanciero` directo |
| `electric.ts` legacy | Paso 10 | `electricUnified.ts` |
| Páginas no migradas que aún hacen `localStorage.getItem` directo (ridda, CuadroCargasSEC) | Paso 7 | `useEstadoHerramienta` |
| Dexie (`lib/db/dexie.ts`) | Paso 10 | Se elimina; si Gantt necesita offline, usa la caché estándar |
| `getRecursosMaestros()` con datos hardcodeados | Paso 9 | Colección `organizaciones/{orgId}/recursos` |

## 3. Módulos a ELIMINAR (borrar código y entrada de menú, Fase 1)

1. **Carpeta `supabase/` + toda referencia a "Fase 2 PostgreSQL"** — decisión de plataforma cerrada en favor de Firestore.
2. **`src/app/test`** y carpeta duplicada **`src/app/(dashboard)`** (la canónica es `src/app/dashboard`).
3. **Ruta `/api/ai/chat` (Groq)** y `GROQ_API_KEY` — queda solo Gemini.
4. Raíz del repo: `jre*`, `*.zip`, `*-debug.log`, `lint_*.txt`, `tsc_output.txt`, `glassify*.cjs`, `patch*.cjs`, `extract.*`, `any_usages.txt`, `tree.txt`, `repo_tree*` → borrar y cubrir con `.gitignore`.
5. Motores duplicados tras consolidación (paso 10): `electric.ts`, `BudgetEngine`.

## 4. Módulos a CONGELAR (el código queda, sin menú, sin desarrollo)

| Módulo | Estado | Por qué |
|---|---|---|
| **Academia IA** (`/dashboard/academia` + `/api/academia/*` RAG) | Congelado, fuera del sidebar | IA sin motor de valor probado; consume cuota y superficie de ataque |
| **Licitación** (`/dashboard/licitacion`) | Congelado, fuera del sidebar | Vitrina sin flujo real |
| **BIM** (`types/bim`, componentes asociados) | Congelado, nunca visible | Regla: BIM no se muestra sin motor real |
| **Biblioteca Técnica** (`/dashboard/biblioteca`) | Congelado, fuera del sidebar | Contenido estático sin mantenimiento; Normativas (`/normativas`) lo cubre |
| **Academia Técnica** (`/dashboard/estudio`) | Congelado, fuera del sidebar | Mismo criterio |

## 5. Módulos a migrar a Firestore (orden cerrado)

Ya migrados: cubicaciones, itemizado, APU, presupuesto, libro de obra, memorias, gas/sanitario/térmico-proyecto (vía `estadoHerramientaService`).

1. **Proyectos + Perfil → modelo `organizationId`** (es la base de todo lo demás).
2. **Especialidades pendientes: `ridda` y `CuadroCargasSEC`** (últimas con localStorage directo).
3. **Catálogo de recursos/precios por organización** (`organizaciones/{orgId}/recursos`, reemplaza mocks y permite importar XLSX).
4. **Programación (Gantt)** — el motor existe; persistir como herramienta `programacion`.
5. **Dashboard** — no persiste: lee agregados de lo anterior.

## 6. Módulos "Beta" o "En construcción" (visibles, etiquetados)

| Módulo | Etiqueta | Condición |
|---|---|---|
| Construcción / Libro de Obra | **Beta** | Ya tiene persistencia real (`libroobra`); falta endurecer UI |
| Programación (Gantt) | **Beta** | Motor CPM testeado; se etiqueta Beta hasta persistencia (paso 8) |
| Permisos DOM | **En construcción** | Checklist real mínimo o se oculta al final de Fase 1 |
| Asistente IA (Gemini) en herramientas | **Beta** | Siempre con disclaimer "revisión profesional requerida" |

Producción plena (sin etiqueta): Proyectos, Cubicaciones, Itemizado, APU, Presupuesto, Especialidades (eléctrico/gas/sanitario/térmico), Memorias, Normativas, Perfil, Dashboard.

## 7. Orden EXACTO de implementación — Fase 1 (≈ 21 días hábiles)

> Regla: no se inicia un paso sin cerrar el anterior. Cada paso tiene criterio de aceptación (CA).

| # | Paso | Días | CA (criterio de aceptación) |
|---|---|---|---|
| 1 | **Cierre de plataforma y limpieza**: borrar `supabase/`, `(dashboard)`, `app/test`, basura de raíz, `.gitignore`, commitear los 228 archivos WIP en commits temáticos | 1 | `git status` limpio; raíz con ≤ 15 entradas |
| 2 | **Modelo multi-tenant**: tipos `Organizacion`, `MiembroRol`; al registrarse se crea org personal; `organizationId` en `ProyectoActivo` y en todo documento nuevo; AuthContext expone `{ uid, organizationId, rol }` | 2 | Ningún servicio nuevo escribe sin `organizationId` |
| 3 | **firestore.rules v2**: acceso por `organizationId` + membresía (`get(/organizaciones/$(orgId)).data.members[request.auth.uid] != null`); cubrir TODAS las rutas reales: `proyectos/*/herramientas/*` (+historial), `configuracion/*`, `configuracion_economica`, `organizaciones`, `audit_logs` inmutables | 2 | `firestore.rules.test.ts` cubre cada ruta (allow y deny); emulador verde |
| 4 | **Backfill**: script único que asigna a cada proyecto existente la org personal de su `userId`; los documentos sin dueño se marcan `huerfano: true` | 1 | 0 proyectos sin `organizationId` en el emulador/proyecto real |
| 5 | **Auth real en el edge**: validación JWT Firebase con `jose` en `proxy.ts` (sin alterar la cadena de cookies: se valida `__session`; las cookies legacy solo en dev) y en `/api/ai/*`, `/api/apus/*`, `/api/resources/*` | 2 | Cookie falsificada = 401; test e2e lo verifica |
| 6 | **Sidebar honesto**: aplicar §3, §4 y §6 (eliminar/congelar/etiquetar). Badge `Beta` y `En construcción` como componente kernel | 0.5 | Cero entradas de menú que lleven a vitrinas |
| 7 | **Especialidades pendientes**: migrar `ridda` y `CuadroCargasSEC` a `useEstadoHerramienta` | 1.5 | `grep localStorage.getItem src/app` solo devuelve caché/preferencias UI |
| 8 | **Programación Beta**: persistir Gantt como herramienta; conectar hitos a proyectos | 2 | Crear carta Gantt, recargar y verla desde otro navegador |
| 9 | **Catálogo de recursos por organización + importador XLSX de precios** con fecha de vigencia por precio y banner de antigüedad >6 meses | 3 | Importar 100 precios desde Excel y usarlos en un APU |
| 10 | **Consolidación de motores**: eliminar `electric.ts`, `BudgetEngine`, Dexie, wrappers deprecated; un solo proveedor IA | 1.5 | Build verde sin los archivos; tests motores intactos |
| 11 | **Dashboard con datos reales**: KPIs desde Firestore (n proyectos org, presupuestos vigentes, totales, últimas auditorías); eliminar todo dato simulado | 2 | Dashboard de una org nueva muestra ceros honestos, no mocks |
| 12 | **CI + e2e**: GitHub Actions (lint, tsc, vitest, rules en emulador) + 5 Playwright: login real → crear proyecto → cubicar → presupuestar → exportar PDF | 2.5 | Pipeline verde obligatorio para merge |

**Total: ~21 días hábiles** (1 dev full-time). Hitos de control: día 5 (fin paso 4), día 10 (fin paso 7), día 21 (fin paso 12).

## 8. Riesgos si NO se sigue este orden

| Si haces… antes de… | Consecuencia concreta |
|---|---|
| Rules v2 (3) antes del modelo org (2) | Escribes reglas sobre `uid`, y en semanas las reescribes + segunda migración de datos. Doble trabajo garantizado |
| Backfill (4) después de UI org | Usuarios existentes pierden acceso a sus proyectos el día del deploy → churn inmediato de los únicos usuarios reales |
| Dashboard real (11) antes de migraciones (7–9) | El dashboard "real" lee colecciones vacías → muestra ceros falsos y reinstala los mocks "mientras tanto" (la vitrina vuelve) |
| e2e/CI (12) antes de limpieza y consolidación (1, 10) | Escribes tests sobre código que vas a borrar; el CI nace en rojo y el equipo aprende a ignorarlo |
| Catálogo/precios (9) antes de tenancy (2–3) | Los precios quedan globales o por uid → tercera migración después; además filtras precios entre clientes (incidente de confidencialidad) |
| Auth JWT (5) después del lanzamiento beta | Cualquier visitante fabrica la cookie, quema tu cuota Gemini y "prueba" la app sin registro: pierdes funnel y dinero |
| Sidebar honesto (6) al final | Cada demo intermedia enseña vitrinas; el feedback de beta se contamina con "no funciona X" donde X nunca existió |
| Mantener Supabase "por si acaso" | Cada feature se diseña dos veces mentalmente; la indecisión de plataforma es el riesgo de producto #1 del repo hoy |
| Mostrar IA/BIM sin motor | Riesgo reputacional y legal: un PDF normativo "asistido por IA" sin revisión es indefendible ante un revisor DOM |

---

### Reglas permanentes que este plan deja vigentes
1. Firestore = fuente de verdad de negocio; localStorage = caché/UI efímera (ya es así en el código migrado — prohibido retroceder).
2. Todo documento de negocio lleva `organizationId` + auditoría (autor, razón, hash, versión).
3. Nada visible en el menú sin motor real detrás; lo incompleto lleva badge.
4. `npm run build` + vitest + rules-test verdes antes de cualquier merge (CI lo fuerza desde el paso 12).
