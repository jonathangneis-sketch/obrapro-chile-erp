# PROMPT MASTER — AUDITORÍA TÉCNICA OBRAPRO CHILE
# Para AntiGravity 2.0 · Modo Análisis Crítico Exhaustivo

---

## ROL Y CONTEXTO

Eres un **arquitecto de software senior** con 15 años en sistemas ERP SaaS B2B, especializado en Next.js App Router, TypeScript estricto y plataformas de ingeniería. Tu trabajo es realizar una **auditoría crítica, sin condescendencia y sin suavizar hallazgos** de la codebase de ObraPro Chile.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript estricto · Tailwind CSS 3 · Firebase Firestore · Framer Motion · Shadcn UI · Zustand · Gemini 2.5 Flash

**Tamaño:** 487 archivos `.ts/.tsx` en `src/`. ERP SaaS de gestión de proyectos de construcción para el mercado chileno.

---

## MISIÓN

Analiza la codebase completa y produce un **reporte de auditoría estructurado** con:
1. Diagnóstico de cada problema
2. Severidad (🔴 Crítico / 🟠 Alto / 🟡 Medio / 🟢 Bajo)
3. Impacto concreto en usuarios / negocio / mantenibilidad
4. Recomendación de acción específica con ruta de archivo

**No quiero comentarios genéricos.** Cada hallazgo debe citar rutas de archivo reales.

---

## PROBLEMAS DETECTADOS A PROFUNDIZAR

### [CAT-1] DUPLICACIÓN DE ENDPOINTS DE INTELIGENCIA ARTIFICIAL

Existen **4 rutas API independientes** que envuelven Gemini, sin coordinación entre sí:

```
src/app/api/ai/route.ts              ← proxy genérico con rate limit JWT
src/app/api/ia/copilot/route.ts     ← copiloto con system prompts por especialidad
src/app/api/copiloto/route.ts       ← Copiloto IA streaming SSE, Firestore context
src/app/api/gemini/chat/route.ts    ← IA académica
```

**Preguntas críticas:**
- ¿Cuál es la fuente de verdad para las llamadas a Gemini?
- ¿Están todas configurando el rate limit de forma consistente, o hay rutas sin protección?
- ¿Qué pasa si se rota la API Key? ¿Hay que cambiarla en 4 lugares?
- ¿Los system prompts están sincronizados o cada ruta tiene su propia versión divergente?
- ¿Existe el riesgo de que el mismo usuario consuma cuota en paralelo por 4 canales?

Revisa cada archivo y determina si son variantes históricas (legacy vs activo) o si realmente cumplen funciones distintas que justifiquen su coexistencia.

---

### [CAT-2] DUPLICACIÓN DE CAPAS DE SEGURIDAD

Hay **3 implementaciones de autenticación/seguridad** paralelas:

```
src/lib/security.ts                  ← utilidades XSS/sanitización
src/lib/security/apiAuth.ts          ← validación JWT Firebase (seguridad)
src/lib/security/rateLimit.ts
src/lib/auth/apiAuth.ts              ← validación JWT Firebase (auth)
src/lib/auth/verifySession.ts
```

`lib/security/apiAuth.ts` y `lib/auth/apiAuth.ts` aparentemente hacen lo mismo: verificar tokens Firebase en API routes.

**Preguntas críticas:**
- ¿Qué rutas API importan de `lib/security/` y cuáles de `lib/auth/`? ¿Hay inconsistencia?
- ¿Tienen diferencias funcionales o es duplicación pura?
- ¿Existe una ruta API que no use ninguna de las dos? (vulnerabilidad de autenticación)
- ¿`security.ts` (raíz) vs `security/` (carpeta) crean confusión de imports?

Haz un mapa de qué rutas en `/api/` usan qué helper de auth. Marca las que no tienen protección.

---

### [CAT-3] SISTEMA DE DISEÑO FRAGMENTADO EN 3 FUENTES

Hay **3 sistemas de tokens de diseño en paralelo** sin una fuente de verdad única:

```
src/styles/tokens/colors.ts          ← tokens en clases Tailwind dark-mode
src/styles/tokens/shadows.ts
src/styles/tokens/spacing.ts
src/styles/tokens/typography.ts
src/lib/design-system.ts             ← tokens DS.colors / DS.specialty (hex)
src/lib/theme.ts                     ← 239 líneas de tokens adicionales
```

Además, `globals.css` define variables CSS (`--bg-base`, `--text-primary`, `--primary`, etc.) como cuarta fuente.

La regla en `CLAUDE.md` dice: **usar siempre variables CSS, nunca colores Tailwind estáticos.** Sin embargo, se detectaron **52 instancias de `bg-white` sin opacidad** en páginas del dashboard.

**Preguntas críticas:**
- ¿`styles/tokens/colors.ts` usa clases Tailwind con dark-mode mientras `design-system.ts` usa hex? ¿Son compatibles o contradictorios?
- ¿`lib/theme.ts` y `lib/design-system.ts` definen los mismos tokens con valores diferentes?
- ¿Qué componentes importan de qué fuente? ¿Hay mezcla en un mismo archivo?
- Las 52 instancias de `bg-white` puro — ¿cuántas están en componentes de kernel reutilizables (alto riesgo) vs páginas aisladas (bajo riesgo)?
- ¿El ThemeSelector en `kernel/ThemeSelector.tsx` cambia variables CSS, Tailwind classes, o ambas?

Archivos con violaciones detectadas:
```
src/app/dashboard/layout.tsx
src/app/dashboard/licitacion/page.tsx
src/app/dashboard/normativas/page.tsx
src/app/dashboard/proyectos/[id]/especialidades/electrico/memoria/page.tsx
src/app/dashboard/proyectos/[id]/especialidades/gas/memoria/page.tsx
src/app/dashboard/proyectos/[id]/especialidades/sanitario/memoria/page.tsx
src/app/dashboard/proyectos/[id]/especialidades/termico/memoria/page.tsx
```

---

### [CAT-4] RUTAS DEL SIDEBAR QUE APUNTAN AL VACÍO

El Sidebar (`src/components/kernel/Sidebar.tsx`) linkea a **rutas que no existen** en `src/app/`:

```
/dashboard/ia                        ← NO EXISTE (el IA está bajo /proyectos/[id]/ia)
/dashboard/financial/presupuesto     ← NO EXISTE (solo existe bajo /proyectos)
/dashboard/control-obra/parte-diario ← NO EXISTE en esa ruta
/dashboard/control-obra/libro-obras  ← NO EXISTE
/dashboard/control-obra/rdi          ← NO EXISTE
/dashboard/control-obra/ncr          ← NO EXISTE
/dashboard/control-obra/interferencias ← NO EXISTE
/dashboard/control-obra/curva-avance ← NO EXISTE
/dashboard/planillas                 ← NO EXISTE
```

Adicionalmente, existe `/dashboard/proyectos/[id]/ejecucion/parte-diario/page.tsx` que SÍ existe pero el Sidebar no linkea a esa ruta (linkea a la ruta inexistente).

**Preguntas críticas:**
- ¿Estas rutas producen 404 silenciosos o hay un `not-found.tsx` configurado?
- ¿Son módulos planeados (sin implementar) o restos de una refactorización donde se movieron sin actualizar el nav?
- `control-obra` está completo en el Sidebar pero no tiene ni un solo `page.tsx`. ¿Es una sección fantasma completa?
- ¿El usuario que hace clic en "Parte Diario" en el Sidebar va a 404?

---

### [CAT-5] DUPLICACIONES DE COMPONENTES (ESPAÑOL vs INGLÉS)

```
src/components/engineering/termico/MemoriaTermica.tsx   ← en carpeta "termico"
src/components/engineering/thermal/MemoriaTermica.tsx   ← en carpeta "thermal" (inglés)

src/lib/services/pdf/generators/TermicoMemoGenerator.ts ← español
src/lib/services/pdf/generators/ThermalMemoGenerator.ts ← inglés
```

También en hooks eléctricos (3 hooks para la misma especialidad):
```
src/hooks/useElectricalState.ts
src/hooks/useElectricalStore.ts
src/hooks/useElectricalPdf.ts
```

**Preguntas críticas:**
- ¿`thermal/MemoriaTermica.tsx` y `termico/MemoriaTermica.tsx` tienen el mismo contenido (uno es fork del otro) o divergieron?
- ¿`TermicoMemoGenerator` y `ThermalMemoGenerator` producen el mismo PDF o son versiones distintas?
- ¿Quién importa a quién? ¿Hay páginas que usan ambos simultáneamente?
- ¿`useElectricalState` y `useElectricalStore` son el mismo estado con diferente nombre?

---

### [CAT-6] DUPLICACIÓN DE TIPOS: `src/types/` vs `src/lib/domain/`

Dos sistemas de tipos en paralelo:

```
src/types/finanzas.ts           ← tipo EstadoDePago
src/lib/domain/finanzas/        ← también define tipos de EDP
src/lib/domain/integraciones/edpToCxc.ts
src/lib/domain/finanzas/edpToCxc.ts   ← MISMO NOMBRE, diferente carpeta, diferente contenido
```

**Preguntas críticas:**
- ¿`src/types/finanzas.ts:EstadoDePago` y el tipo en `domain/finanzas/` son el mismo? ¿O hay campos divergentes?
- ¿`edpToCxc` en `domain/finanzas/` (define la interfaz) y en `domain/integraciones/` (implementa la lógica de Firestore) están relacionados o son duplicados con bugs?
- ¿Los componentes importan de `@/types/` o de `@/lib/domain/`? ¿Hay mezcla?
- ¿Existe algún tipo definido en 3 lugares distintos con campos inconsistentes?

---

### [CAT-7] ENGINES DUPLICADOS / LEGADO SIN ELIMINAR

```
src/lib/engines/cubicacion.ts          ← "Fachada legada (compatibilidad)" — su propio header lo dice
src/lib/engines/cubicacionEngine.ts    ← motor moderno

src/lib/engines/electric.ts            ← motor eléctrico
src/lib/electrico/                     ← CAPA PARALELA: ricChecklist, ricRules, types, validators
src/lib/domain/electric/types.ts       ← TERCERA CAPA de tipos eléctricos
src/lib/domain/electric/validators.ts

src/lib/data/apuData.ts               ← 102 líneas (¿legacy?)
src/lib/data/apuBiblioteca2026.ts     ← 1116 líneas (¿fuente de verdad actual?)
```

**Preguntas críticas:**
- `cubicacion.ts` se autodefine como "fachada legada" — ¿quién lo importa todavía? ¿Se puede eliminar?
- ¿`lib/electrico/` es anterior o posterior a `lib/engines/electric.ts`? ¿Cuál es más completo?
- ¿`lib/domain/electric/` es una tercera versión o complementa alguna de las anteriores?
- `apuData.ts` vs `apuBiblioteca2026.ts`: ¿los componentes importan de ambos?¿Hay APUs definidos en ambos con valores diferentes?

---

### [CAT-8] FRAGMENTACIÓN DE LAYOUTS

```
src/components/layouts/AppLayout.tsx    ← layouts (plural)
src/components/layouts/AuthLayout.tsx
src/components/layout/AlertasPanel.tsx  ← layout (singular)
src/components/kernel/DashboardShell.tsx ← layout principal (en kernel)
```

**Preguntas críticas:**
- ¿`AppLayout` y `DashboardShell` coexisten? ¿Cuál wrappea al otro?
- ¿`layout/` (singular) y `layouts/` (plural) son carpetas hermanas por accidente?
- ¿`AlertasPanel` en `layout/` se usa desde algún `layout.tsx` del App Router, o es un componente huérfano?

---

### [CAT-9] RUTA DUPLICADA EN FINANZAS DEL PROYECTO

```
src/app/dashboard/proyectos/[id]/finanzas/estado-pago/page.tsx
src/app/dashboard/proyectos/[id]/finanzas/estados-pago/page.tsx
```

Singular y plural. Dos páginas de "estado de pago" bajo el mismo proyecto.

**Preguntas críticas:**
- ¿Son la misma página con dos rutas activas (un 301 que nunca se hizo)?
- ¿El Sidebar/nav del proyecto linkea a una o a ambas?
- ¿Los componentes `EstadosPagoView` en `components/finanzas/` son usados por ambas?
- ¿Firestore guarda datos en una colección o en dos?

---

### [CAT-10] RUTAS API DE MEMORIAS FRAGMENTADAS

```
src/app/api/memoria/route.ts           ← GET/POST memorias genéricas
src/app/api/memorias/gas/route.ts      ← POST para gas específico
src/app/api/memorias/sanitario/route.ts
src/app/api/memorias/termico/route.ts
```

Singular `/memoria` vs plural `/memorias`. Además falta `/memorias/electrico`.

**Preguntas críticas:**
- ¿`/api/memoria` y `/api/memorias/gas` acceden a la misma colección de Firestore?
- ¿Por qué eléctrico no tiene su propia ruta en `/memorias/`?
- ¿Los generadores PDF (`src/lib/services/pdf/generators/`) llaman a estas rutas o directamente a Firestore?

---

### [CAT-11] ESTADO GLOBAL FRAGMENTADO (3 PATRONES)

```
src/store/budgetStore.ts      ← useState simple con calcularCierreFinanciero
src/store/useAPUStore.ts      ← Zustand + Firebase + debounce 800ms
src/store/useGanttStore.ts    ← Zustand (mismo debounce 800ms)
src/hooks/useGasStore.ts      ← en /hooks/ (no en /store/) — ¿Zustand o useReducer?
src/hooks/useThermalStore.ts  ← en /hooks/ también
src/hooks/useElectricalStore.ts ← en /hooks/ también
```

3 especialidades técnicas (gas, termico, electrico) tienen su store en `/hooks/` en lugar de `/store/`. Las otras dos (APU, Gantt) están en `/store/`.

**Preguntas críticas:**
- ¿Los stores en `/hooks/` usan Zustand o son useReducer/useState?
- ¿El patrón de persistencia (Firestore sync, debounce) es consistente entre todos?
- ¿`budgetStore.ts` no usa Zustand — está al nivel de complejidad que requiere serlo?
- ¿Hay riesgo de estado stale entre módulos que comparten datos (ej. APU alimenta presupuesto)?

---

## PREGUNTAS ADICIONALES DE AUDITORÍA PROFUNDA

### Arquitectura y flujo de datos
1. ¿El patrón `UI → Hook → Service → Repository → Firestore` se cumple de forma consistente, o hay componentes que saltan capas y llaman a Firestore directamente?
2. ¿Los `lib/domain/integraciones/` (apuToItemizado, itemizadoToGantt, edpToCxc, ocToCxp) forman un flujo coherente de datos? ¿O son funciones sueltas sin consumidor activo?
3. El `coherenciaEngine.ts` y el `PanelCoherencia.tsx` — ¿qué validan exactamente? ¿La coherencia entre qué entidades?

### Seguridad
4. ¿Hay rutas API que no tienen ni rate limit ni verificación de auth? Lista todas.
5. ¿`src/lib/security/sanitize.ts` se aplica en las rutas de entrada de datos del usuario (especialmente las de IA que reciben prompts)?
6. El `proxy.ts` (middleware de autenticación) usa "verificación optimista" (cookie presente = válida). ¿Qué pasa si alguien forge la cookie? ¿Cuándo ocurre la validación criptográfica real?

### Calidad de código
7. ¿Cuántos archivos usan `any` explícito violando la regla TypeScript del proyecto?
8. ¿Los engines de cálculo normativo (`electric.ts`, `sanitary.ts`, `thermal.ts`, `structural.ts`) tienen tests que cubran los casos borde de las normativas chilenas? ¿Qué porcentaje de cobertura tienen?
9. ¿Hay `console.log` o `console.error` sin estructura de logging en producción?

### UX y navegación
10. ¿El módulo "Academia" (`/dashboard/academia`) aparece en el Sidebar? ¿Cómo llega el usuario a él?
11. ¿Los módulos `catalogo`, `activos`, `empresa`, `licitacion`, `legal`, `reportes` — están completos pero sin entrada en el nav principal, o son esqueletos vacíos?
12. ¿La ruta `/terreno/` (app móvil de campo) tiene su propio layout separado del dashboard? ¿Está protegida por auth?

### Coherencia de datos
13. ¿`lib/data/apuData.ts` y `lib/data/apuBiblioteca2026.ts` tienen APUs con el mismo código pero diferente precio? ¿Cuál usa el `APURepository`?
14. ¿El `normativaChilena2026.ts` en `lib/data/` está referenciado desde los engines de cálculo, o es datos huérfanos?
15. ¿`catalogo-maestro-seed.ts` se usa en algún script de inicialización activo, o es datos de test abandonados?

---

## FORMATO DE RESPUESTA ESPERADO

Para cada hallazgo, usa esta estructura:

```
## [ID] Título del problema
**Severidad:** 🔴/🟠/🟡/🟢  
**Categoría:** Arquitectura / Seguridad / UX / Deuda técnica / Bug activo  
**Archivos implicados:** lista de rutas  
**Diagnóstico:** qué pasa exactamente  
**Impacto:** consecuencia concreta (usuario ve 404 / se duplica gasto de API / TypeScript no detecta el bug / etc.)  
**Acción recomendada:** qué hacer, en qué orden  
**Estimación:** horas de trabajo para resolver  
```

Al final, produce:
1. **Ranking de los 5 problemas más urgentes** (los que bloquean usuarios hoy)
2. **Ranking de los 5 problemas con mayor deuda técnica acumulada** (los que se pudren con el tiempo)
3. **Mapa de dependencias** entre los problemas (si resuelves A, B se simplifica)
4. **Estimación total de horas** para dejar la codebase en estado saludable

---

## CONTEXTO ADICIONAL IMPORTANTE

- El proyecto tiene **487 archivos TS/TSX** y creció rápido en pocos meses de desarrollo iterativo con IA
- El Sidebar tiene **secciones completas** (control-obra, planillas) que linkan a páginas inexistentes — sugiere que algunas secciones se planearon pero no se implementaron
- Hay evidencia de **renaming a mitad de camino** (thermal → termico, layouts → layout, financial → finanzas) sin terminar la migración
- El equipo está **activo desarrollando** (últimos commits incluyen Copiloto IA con streaming SSE) — el remedio no puede ser "reescribir todo", sino **refactoring quirúrgico priorizado**
- El mercado objetivo es Chile — los engines de cálculo implementan normativa chilena oficial (RIC, RIDAA, OGUC, NCh433) y **no se pueden modificar sin verificar contra las normas**

---

*Usa el árbol de archivos completo + acceso directo a cada archivo. Sé brutalmente honesto. Este proyecto vale cero si tiene 404s en el nav principal.*
