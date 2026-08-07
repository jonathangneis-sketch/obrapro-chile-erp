# OBRAPRO CHILE — AUDITORÍA FINAL Y CRÍTICA
**Versión 2.0 · 12 de junio de 2026 · Post-refactor de coherencia constructiva**

> Análisis desde cero, verificado contra el código real (no contra reportes previos).
> Métricas: 59.453 LOC en `src/` · 295 archivos TS/TSX · 192 tests (17 suites) · build limpio 40 páginas.

---

## VEREDICTO EJECUTIVO

ObraPro es hoy un **producto mono-usuario funcional de punta a punta** para estudios de ingeniería y presupuestación bajo normativa chilena. La cadena crítica —proyecto → configuración económica → cubicación → itemizado → APU → presupuesto— funciona, persiste en Firestore con versionado y auditoría, y tiene un validador de coherencia que la vigila.

Eso es lo bueno, y es mucho. Lo que sigue es la crítica sin anestesia: **el proyecto arrastra duplicaciones estructurales que nadie ha querido matar, módulos vitrina que aparentan más de lo que son, y una capa de obra (Gantt, libro, permisos) que sigue siendo de juguete comparada con la capa de estudio.** Si mañana lo usa un tercero, la capa de estudio lo convence y la capa de obra lo decepciona.

| Dimensión | Nota | Tendencia |
|---|---|---|
| Motores de cálculo normativo | 9/10 | ↑ kernel único de cubicación, 192 tests |
| Cadena económica (cubicación→presupuesto) | 8.5/10 | ↑ coherencia + config versionada + bridge APU |
| Seguridad / tenancy | 7.5/10 | ↑ rules owner-only sólidas; falta org/RBAC |
| Persistencia | 6/10 | ↗ herramientas OK; obra y dashboard aún en localStorage |
| Programación de obra | 3.5/10 | = isla en IndexedDB, sin vínculo al presupuesto |
| UI / Design System | 5.5/10 | ↗ planillas migradas a tokens; 59 archivos aún con Tailwind estático |
| IA | 2/10 | = mock con riesgo reputacional si se expone |
| BIM | 1.5/10 | = vitrina sin motor |
| Preparación SaaS | 3/10 | = sin organizaciones, roles ni billing |
| Calidad de ingeniería (tests, tipos, capas) | 7/10 | ↑ 0 catch-any, 5 any explícitos, capas respetadas en lo nuevo |

---

## 1. LO QUE ESTÁ BIEN — Y POR QUÉ NO HAY QUE TOCARLO

**1.1 Los motores son el activo de la empresa.** `lib/engines/` (eléctrico RIC, gas, sanitario RIDAA, térmico OGUC, estructural NCh433, CPM, cubicación NCh204/353/MOP) son deterministas, citan norma, están testeados y no dependen de UI. El kernel normativo de cubicación (`kernel/normativa/cubicacionNCh.ts`) eliminó la última duplicación de constantes físicas. Esto tomaría meses reconstruirlo. Es lo vendible.

**1.2 El dominio económico es de nivel profesional.** Config versionada con razón obligatoria, historial inmutable, audit log, cascada NCh 1156 en un único motor (`calcularCierreFinanciero`), bases de cálculo configurables, IVA DL 825, leyes sociales con rangos CChC. Desde hoy además tiene UI de edición y siembra hacia presupuesto/itemizado, con reglas ECO en el validador. Pocos ERP chicos tienen esto.

**1.3 La coherencia constructiva existe y es ejecutable.** `coherenciaEngine` (9 reglas CUB/APU/PRE/XRE/ECO) + panel en la página del proyecto. La regla XRE-01 (cubicación editada ≠ presupuesto) es exactamente el tipo de error que arruina licitaciones reales.

**1.4 Seguridad base correcta.** Firestore rules Zero Trust owner-only con bloqueo de mass-assignment, API routes con `verifyRequestAuth` + rate limiting, proxy intocado, token anónimo real para demo.

---

## 2. CRÍTICA DURA — LO QUE NADIE HA QUERIDO MATAR

### 2.1 Tres stacks de presupuesto conviven y dos sobran
- `estadoHerramienta("presupuesto")` — el real, el que usa la UI. ✔
- `presupuestoService` + `CalculationEngine` + colección `presupuestos` — un segundo modelo completo cuyo único consumidor es `AuditLogViewer`. Código muerto con reglas Firestore propias.
- `APUService`/`APURepository` (catálogo Firestore con `tenantId`) vs `APUEngine` (herramienta) — dos modelos de APU con tipos distintos (`APU/APUDetail` vs `APUDetallado`) que no se hablan.

**Consecuencia:** cualquier desarrollador nuevo (humano o IA) pierde horas decidiendo cuál es el bueno, y las "mejoras" caen en el stack equivocado. **Decisión pendiente que nadie toma: declarar canónico el stack de herramientas, y reducir `presupuestoService`/`APUService` a lo que de verdad se usa o eliminarlos.**

### 2.2 La capa de obra es de juguete
- **Gantt/CPM:** motor excelente, persistencia en IndexedDB local. Cambias de PC y tu programa de obra no existe. No nace del presupuesto (partidas ≠ tareas), no alimenta curva S contra avance real, el validador de coherencia no lo ve.
- **Libro de obra:** migración a Firestore a medias (el propio header del archivo se contradice).
- **Permisos:** 100% localStorage con clave artesanal.

Para una plataforma que se llama "Centro Operacional de Ingeniería", **la operación es lo más débil**. La capa de estudio (cubicar, presupuestar) está al 85%; la capa de obra al 25%.

### 2.3 El dashboard miente
`dashboard/page.tsx` (578 líneas) arma KPIs leyendo `localStorage` directo con `JSON.parse`. Los números que ves al entrar no reflejan Firestore: reflejan lo que ese navegador recuerda. En un producto cuyo argumento es "fuente única de verdad con auditoría", la portada contradice el argumento.

### 2.4 UI: tres sistemas de estilo en guerra
Hoy conviven: (a) tokens CSS (`var(--bg-surface)`) — las 12 planillas migradas hoy (~570 reemplazos); (b) **59 archivos con Tailwind estático** (`bg-white`, `text-slate-*`) concentrados en `components/engineering/` — ahí sigue el "todo blanco/todo negro" en dark mode; (c) hex inline intencionales en héroes oscuros. Además `design-system.ts` y `theme.ts` siguen ambos vivos (3 y 1 importadores), y `CyberCard`/`VsCodeFeatures`/`VsCodeTips` siguen en el repo con **cero importadores** desde hace semanas.

### 2.5 IA y BIM son vitrina
- `rag-engine.ts` retorna fuentes mock. Si Academia/Normativas lo expone a un usuario real, ObraPro responde normativa **inventada** con apariencia de cita. Riesgo reputacional y legal serio en un dominio donde un cálculo malo se cae un muro. **O se implementa el pipeline real o se bloquea la feature con un "próximamente".**
- BIM: `BIMViewer.tsx` + tipos IFC sin parser ni viewer real. Vende una capacidad que no existe.

### 2.6 Datos económicos con fecha de vencimiento
`PRECIO_REF_2024` congelado (18 meses), sin UF ni indexación, catálogo de recursos sin proceso de actualización. El flujo correcto (precio vía APU) existe desde hoy, pero el referencial seguirá ahí engañando a quien no analice partida por partida.

### 2.7 Ingeniería de proceso inexistente
- **Sin CI/CD:** los 192 tests corren cuando alguien se acuerda. Playwright está instalado y nunca se ha escrito un e2e.
- **Git sucio:** decenas de archivos modificados sin commit durante días; el repo vive dentro de OneDrive, que hoy mismo produjo errores de I/O y archivos a medio sincronizar. **OneDrive no es un sistema de control de versiones; commits frecuentes + remoto Git sí.**
- Tests de rules requieren emulador y se saltan silenciosamente (1 skipped permanente).
- Páginas de 850–1.050 líneas con lógica, estilos y render mezclados (cubicaciones, itemizado, apu): funcionan, pero cada edición es cirugía a corazón abierto.

### 2.8 SaaS sigue siendo una palabra
Sin `Organization`, sin `UserProfile`, sin roles, sin invitaciones, sin billing. El modelo usuario=tenant es correcto para hoy y bloqueante para vender a una constructora con 3 calculistas mañana. (Diagnóstico idéntico al de la auditoría v1 — seis fases después, esta capa no se ha movido.)

---

## 3. RIESGOS PRIORIZADOS

| # | Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|---|
| R1 | Pérdida de datos de obra (Gantt/permisos/libro en almacenamiento local) | Alta | Alto | Plan #2 y #3 (Firestore) |
| R2 | Respuesta normativa falsa del RAG mock llega a un usuario | Media | Muy alto | Bloquear feature ya |
| R3 | Corrupción/conflicto OneDrive sobre el repo | Media (ocurrió hoy) | Alto | Git remoto + commits diarios |
| R4 | Desarrollo sobre stack muerto (presupuestoService/APUService) | Alta | Medio | Decidir canónico y podar |
| R5 | Presupuesto con precios 2024 sin saberlo | Media | Alto | Badge "referencial 2024" + flujo APU |
| R6 | Regresión sin CI (tests no corren) | Media | Medio | GitHub Actions: test+build por push |

---

## 4. PLAN FINAL CONSOLIDADO

### Inmediato (esta semana)
1. `firebase deploy --only firestore:rules` (config económica) + commit de TODO el trabajo acumulado + **mover el repo a Git remoto** (GitHub privado). OneDrive queda como copia, no como verdad.
2. Bloquear RAG/Academia con aviso "en construcción" (1 hora, mata R2).
3. Permisos + libro de obra → `estadoHerramientaService` (patrón probado, 1 día).

### Corto plazo (2–3 semanas)
4. Gantt → Firestore (`schedule_tasks`) + generador presupuesto→tareas + regla de coherencia PRO-01 (toda partida con tarea).
5. `useDashboardData()` leyendo Firestore — la portada dice la verdad.
6. Batch final de estilos: 59 archivos Tailwind estático → tokens; eliminar `theme.ts` o `design-system.ts` (uno), borrar CyberCard/VsCode*.
7. Poda de stacks: canónico herramientas; `presupuestoService`/`APUService` reducidos o eliminados; un solo modelo APU.
8. CI mínimo: Actions con `npm run test` + `npm run build` + deploy de rules en cada push a main.

### Medio plazo (1–2 meses)
9. Puente BOM: memorias de especialidades → partidas de presupuesto con cantidades reales.
10. Precios: badge de vigencia, soporte UF, proceso semestral de actualización del catálogo.
11. E2E Playwright del flujo maestro (los 7 pasos del QA, automatizados).
12. Organization + UserProfile + roles básicos (org_admin/calculista/cliente) — la puerta del SaaS.

### Largo plazo (3–6 meses)
13. RAG real (pgvector + textos OGUC/RIC/RIDAA ya presentes en `kernel/normativa/`) con citas verificables — única forma responsable de encender la IA.
14. BIM honesto: empezar solo por `web-ifc` → extracción de cantidades → cubicación (el viewer 3D es lo último, no lo primero).
15. Curva S real: avance físico del libro de obra vs programa vs presupuesto.

---

## 5. CONCLUSIÓN

ObraPro dejó de ser un prototipo: la cadena de estudio es real, normativa y auditable. La crítica central es de **foco y de poda**: el proyecto acumula stacks paralelos, módulos vitrina y datos locales porque históricamente se construyó hacia adelante sin mirar atrás. Las próximas 3 semanas valen más en eliminación y conexión (podar duplicados, conectar obra, decir la verdad en el dashboard) que en cualquier feature nueva. Y el riesgo más tonto y más letal no está en el código: está en no tener Git remoto con el repo viviendo dentro de OneDrive.

*Generado tras verificación directa del código fuente — 12-jun-2026.*
