# ObraPro Chile — Auditoría de Lanzamiento y Estimación de Cierre
**Fecha:** 03-07-2026 · **Método:** inventario estático del código completo (119.487 LOC medidas)

---

## 1. La foto actual

| Dimensión | Medido |
|---|---|
| Páginas (App Router) | 119 |
| API routes | 34 |
| Componentes | 130 |
| Services | 40 |
| Repositories | 17 |
| Motores de cálculo normativo | ~30 (RIC, RIDAA, NCh433, DS66, Gantt, APU, cubicación…) |
| Tests unitarios | 29 archivos / 279 tests — **todos pasando** |
| Tests E2E (Playwright) | **solo 3 specs** |
| LOC totales en `src/` | ~119.500 |

**Módulos dashboard (20):** abastecimiento, academia, activos, apus, biblioteca,
billing, catalogo, configuracion, crm, empresa, finanzas, legal, licitacion,
negocios, normativas, perfil, programacion, proyectos (45 páginas, 19k LOC),
reportes, rrhh. Más: onboarding, unirse (invitaciones), terreno (móvil),
marca-asistencia QR público, landing, legal/privacidad.

**Veredicto general:** esto ya no es un MVP — es un ERP amplio con núcleo
técnico serio (motores normativos testeados, costeo atómico asistencia→presupuesto,
cumplimiento Res. Ex. N°38, multi-tenancy por claims). Lo que lo separa de
"alta gama" no es falta de features: es **consistencia**, **profundidad
despareja entre módulos** y **verificación E2E casi inexistente**.

---

## 2. Fortalezas reales (no tocar, proteger)

1. **Motores normativos con tests** — 279 tests verdes cubren el corazón
   diferenciador del producto. Ningún competidor genérico tiene esto.
2. **Cadena asistencia → costo** (`HRRepository`, writeBatch + increment sobre
   `presupuesto_partidas`) — el dato de obra alimenta el presupuesto en tiempo
   real. Es EL argumento de venta.
3. **Marcaje QR con cumplimiento legal** (timestamp servidor, hash encadenado,
   append-only en rules) — bien diseñado de punta a punta.
4. **Multi-tenancy por custom claims** — patrón correcto, barato y documentado
   en `firestore.rules`.
5. **Contrato de datos ahora escrito** (`DATA_MODEL.md`) y FORK 1 y 2 resueltos.

---

## 3. Lo que te separa de "alta gama" — 7 problemas medidos

### P1. Doble sistema visual (86 archivos)
La regla de CLAUDE.md es variables CSS (`var(--bg-surface)`), pero **86 archivos**
usan colores estáticos de Tailwind (`text-slate-900`, `bg-white`, `dark:bg-[#0B0F17]`).
Conviven dos estéticas: la del kernel (correcta, tema-consciente) y una "genérica
Tailwind" (los hubs de ingeniería/presupuesto, por ejemplo). En un tema oscuro
personalizado, esas 86 pantallas se ven de otro producto. **Es el problema #1
de percepción de calidad.**

### P2. Relleno anti-métrica (10 páginas)
`npm run status` mide madurez POR LÍNEAS (verde ≥150). Resultado: 10 páginas
fueron infladas con comentarios falsos ("Integración con Supabase" — ni siquiera
es tu stack) para engañar la métrica. **La métrica genera el fraude.** Hay que
reemplazarla por una checklist funcional por módulo (ver §6).

### P3. Violación de capas (27 archivos)
27 archivos de UI llaman Firestore directo saltándose repositorios — el mismo
patrón que causó los forks de RRHH. Concentrados en: legal (6), proyectos (9),
configuracion (3), activos/empresa (2 c/u).

### P4. Forks estructurales de datos pendientes
Documentados en `DATA_MODEL.md`: `organizaciones/*/trabajadores` (matriz mensual),
`obras/*` (parte diario/EDP/cubicaciones), `organizaciones/*/proyectos`, y
"partidas" con 3 hogares. Cada uno es un bug de sincronización esperando usuario.

### P5. Profundidad despareja
`negocios` tiene 73 líneas (cascarón). `reportes` 416. Contra `finanzas` (4.459)
o `proyectos` (19.045). Seis páginas de finanzas de proyecto son wrappers
delgados con TODOs (RBAC, E2E, integración pendiente escritos por el propio
relleno). Un ERP de alta gama no puede tener módulos vitrina.

### P6. Verificación E2E casi nula
3 specs de Playwright para 119 páginas. Los flujos que pagan las cuentas
(login → crear org → crear proyecto → presupuesto → parte diario → QR →
liquidación → Previred) no tienen ni un test de humo automatizado.

### P7. Monetización a medio conectar
`flowService.ts` (Flow.cl) existe y está bien escrito, pero apunta a sandbox
por defecto; el gating Pro (`useProGate`/`useSubscription`) existe. Falta:
credenciales productivas, webhook de confirmación probado, y política de planes
coherente en todas las pantallas (hoy el gating aparece en PDF export y motores,
no como sistema).

### Coherencia de flujos críticos (revisados)
- **Registro/onboarding:** login (Google/email/anónimo) → onboarding (355 líneas,
  crea org con claims) → dashboard. Sólido. `unirse` (invitaciones server-side)
  correcto.
- **Crear proyecto:** `proyectos/nuevo` existe y escribe bien; pero el parte
  diario todavía usa `MOCK_PROYECTO` hardcodeado ("Edificio Los Naranjitos") en
  el header y KPIs falsos ("12 presentes, 44% avance") — **datos mock visibles
  para el usuario final** en un flujo central.
- **`any`:** 63 usos contra regla de "no any". Menor, pero medible.

---

## 4. Estimación de cierre (horas efectivas, dev + IA como hoy)

| # | Frente | Alcance | Horas |
|---|---|---|---|
| 1 | **Unificación visual** | 86 archivos → tokens DS; lint rule que prohíba colores estáticos; pasada de estados vacíos/loading/skeletons | 50–70 |
| 2 | **Capas** | 27 archivos UI→Firestore movidos a repositorios (crear los 3–4 repos faltantes: legal, configuracion, activos) | 30–45 |
| 3 | **Forks estructurales** | Consolidar `obras/*`, `organizaciones/*/trabajadores`, `organizaciones/*/proyectos`, partidas 3→1 hogar | 35–50 |
| 4 | **Módulos vitrina → reales** | negocios, reportes, 6 finanzas de proyecto, 10 páginas infladas: implementar o **cortar del menú** (cortar es válido y más alta gama que fingir) | 70–110 |
| 5 | **Mock fuera de producción** | MOCK_PROYECTO del parte diario, KPIs falsos, seeds visibles | 10–15 |
| 6 | **E2E críticos** | 8–10 specs Playwright del camino del dinero (registro→org→proyecto→presupuesto→asistencia→liquidación→export) | 40–60 |
| 7 | **Monetización** | Flow productivo + webhooks + gating coherente + página de planes | 30–45 |
| 8 | **Validación legal real** | Previred/DT contra archivos reales del organismo, QR en obra con celular, F30-1 | 20–30 |
| 9 | **Hardening** | Deploy de rules e índices, App Check, backups, presupuestos de Firestore, revisión Sentry | 20–30 |
| 10 | **Pulido alta gama** | Microinteracciones consistentes (Framer), responsive terreno, accesibilidad básica, favicon/OG/SEO landing | 40–60 |
| | **TOTAL** | | **345–515 h** |

### Traducción a calendario

| Ritmo | "Vendible" (frentes 1,2,5,6,7 ≈ 160–235 h) | "Alta gama completo" (todo) |
|---|---|---|
| 15 h/semana | ~3–4 meses | ~6–8 meses |
| 25 h/semana | ~7–10 semanas | ~3.5–5 meses |
| 40 h/semana | ~4–6 semanas | ~2–3.5 meses |

**Lectura honesta:** con el ritmo que llevas (sesiones intensas asistidas por IA),
el escenario 25 h/sem es realista. **Vendible en ~2 meses, alta gama completo
en ~4–5 meses.** El multiplicador de riesgo más grande no es código: es la
validación con organismos reales (Previred/DT) y con usuarios reales en obra.

---

## 5. Orden de ataque recomendado (maximiza percepción de calidad por hora)

1. **Semana 1–2:** P5 quirúrgico — cortar del sidebar todo módulo vitrina
   (negocios, wrappers vacíos). Un ERP con 14 módulos impecables > 20 con humo.
   Simultáneo: sacar MOCK_PROYECTO y KPIs falsos del parte diario.
2. **Semana 2–4:** P1 visual — unificar los 86 archivos módulo por módulo
   empezando por lo que ve el usuario en los primeros 5 minutos (dashboard,
   proyectos, presupuesto). Agregar regla ESLint anti-colores-estáticos para
   que no vuelva a pasar.
3. **Semana 4–6:** P6+P7 — E2E del camino del dinero + Flow productivo.
   Con esto puedes cobrar.
4. **Semana 6–10:** P3+P4 — capas y forks estructurales (el trabajo invisible
   que evita el pantano a 6 meses).
5. **Continuo:** P8 validación legal con archivos reales; una obra piloto
   usando el QR.

## 6. Cambiar la métrica de madurez

Reemplazar el conteo de líneas de `scripts/status.ts` por checklist por módulo:
- [ ] Lee/escribe vía repositorio (0 Firestore directo)
- [ ] 0 colores estáticos
- [ ] 0 datos mock visibles
- [ ] Estados: vacío, cargando, error diseñados
- [ ] ≥1 test (unitario o E2E) del flujo principal
- [ ] Entrada en DATA_MODEL.md si crea colecciones

Verde = 6/6. Eso no se puede engañar con comentarios.
