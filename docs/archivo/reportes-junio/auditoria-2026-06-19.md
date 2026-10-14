# Auditoría Semanal ObraPro — 2026-06-19

> Período: 2026-06-12 → 2026-06-19 · **36 commits** · Última actividad: 2026-06-18
> ⚠️ Esta ventana de 7 días se superpone casi totalmente con la auditoría anterior (2026-06-18). Lo realmente nuevo desde entonces son **2 commits** (`f05fe5c`, `741f743`, ambos del 06-18) y **cambios sin commitear** detectados en el working tree al momento de esta auditoría.

---

## 📦 Módulos tocados esta semana

### 🔐 Auth, Billing & Multi-tenant
| Archivo | Commits relacionados |
|---|---|
| `firestore.rules` | `317779a`, `d814a91`, `c1d7228`, `10bb4f1`, `642e7a4` |
| `src/contexts/AuthContext.tsx` | `317779a`, `8494666`, `c1d7228`, `642e7a4` |
| `src/lib/auth/apiAuth.ts` | `741f743`, `efeea35`, `642e7a4` |
| `src/lib/repositories/base.ts` | `741f743`, `d9de26d`, `642e7a4` |
| `src/lib/services/planService.ts` | `741f743` *(nuevo)* |
| `src/hooks/useSubscription.ts` | `741f743` *(nuevo)* |
| `src/hooks/useProGate.ts` | `741f743` *(nuevo)* |
| `src/app/api/billing/checkout|status|webhook/route.ts` | `741f743` *(nuevo)* |
| `src/lib/services/email/invitacion.ts` | `741f743` *(nuevo, Resend)* |
| `src/app/api/org/invite|invitations|join/route.ts` | `741f743`, `66f17a8` |

### ⚡ Motores de cálculo (engines)
| Archivo | Commits relacionados |
|---|---|
| `src/lib/engines/electric.ts` | `e7adbf6`, `a94ff9d`, `642e7a4` |
| `src/lib/engines/gas.ts` | `b15b0b0`, `642e7a4` |
| `src/lib/engines/electricUnified.ts`, `apuEngine.ts`, `motor-gantt.ts` | `642e7a4` |

### 🏗️ Especialidades de ingeniería (PDF gates aplicados)
| Archivo | Commits relacionados |
|---|---|
| `src/app/dashboard/herramientas/electrico/page.tsx` | `741f743`, `36cfbe5`, `a94ff9d`, `0cca90c`, `b8aa297`, `642e7a4` |
| `src/app/dashboard/herramientas/estructural/page.tsx` | `741f743`, `642e7a4` |
| `src/app/dashboard/herramientas/ridda/page.tsx` | `741f743`, `642e7a4` |
| `src/app/dashboard/proyectos/[id]/herramientas/apu|cubicaciones|itemizado|presupuesto/page.tsx` | `741f743`, `642e7a4` |
| `src/app/dashboard/rrhh/liquidaciones/page.tsx` | `741f743`, `d814a91`, `86eb008`, `10bb4f1`, `642e7a4` |
| `*/especialidades/{electrico,gas,sanitario,termico}/memoria/page.tsx` | `741f743`, `7321c96`, `642e7a4` |

### 📄 Académia / CI
| Archivo | Commits relacionados |
|---|---|
| `src/app/dashboard/academia/page.tsx` | `f05fe5c` *(nuevo)* |
| `src/app/api/academia/rag/route.ts` | `f05fe5c` *(nuevo — bloquea mock, retorna 503)* |
| `.github/workflows/ci.yml` | `f05fe5c` *(nuevo)* |
| `setup_github.bat` | `f05fe5c` *(nuevo)* |

### 💰 Finanzas / 📅 Programación / 👷 RRHH / 🏛️ Legal-Abastecimiento-CRM
Sin cambios nuevos esta semana respecto a la auditoría del 06-18 — ver detalle en `reportes/auditoria-2026-06-18.md`.

### 🚧 Cambios sin commitear (detectados al ejecutar esta auditoría)
El working tree tiene modificaciones y archivos nuevos que **no están en ningún commit**:

- **Modificados:** `firestore.rules`, `package.json`/`package-lock.json`, `next.config.ts`, `tailwind.config.ts`, `.github/workflows/ci.yml`, `src/app/(auth)/login/page.tsx`, `src/app/dashboard/academia/page.tsx`, `src/app/api/academia/rag/route.ts`, `src/app/dashboard/layout.tsx`, `src/app/dashboard/page.tsx`, `src/components/kernel/Sidebar.tsx`, `src/lib/services/organizacionService.ts`, `src/types/organizacion.ts`, y los 3 generadores de memoria (gas/sanitario/térmico).
- **Nuevos sin trackear:** `docs/CONFIGURACION_FLOW_BILLING.md`, `docs/DPA_ENCARGO_TRATAMIENTO.md`, `docs/POLITICA_PRIVACIDAD.md`, `docs/MANUAL_PROYECTOS.md`, `docs/MIGRACION_FIREBASE_PRODUCCION.md`, `docs/ARQUITECTURA_Y_TUTORIAL.md`, `docs/AUDITORIA_GO_LIVE.md`, assets en `public/images/`, y varias skills en `.claude/skills/`.

⚠️ **Riesgo:** trabajo real (incluida documentación de compliance: DPA, política de privacidad, plan de migración a Firebase producción) existe solo en disco local, no respaldado en git. Recomendado commitear antes del fin de semana.

---

## ✅ Pendientes con avance

| Pendiente (de auditoría 06-18) | Estado esta semana | Evidencia |
|---|---|---|
| **Gate PDF/export en APU, presupuesto, itemizado, cubicaciones, licitación** | ✅ Completado | `741f743` — aplicado a los 8 módulos restantes vía `useProGate` (APU, Cubicaciones, Itemizado, Presupuesto, Liquidaciones, Eléctrico, RIDDA, Estructural) |
| **Proveedor email (Resend/SendGrid) para invitaciones** | ✅ Completado (código) | `741f743` — `resend@4.8.0` instalado, `lib/services/email/invitacion.ts`, `/api/org/invite` devuelve `emailEnviado:bool` |
| **Política de privacidad + DPA** | 🟡 Avanzado, no comiteado | `741f743` — página `/privacidad` comiteada; `docs/DPA_ENCARGO_TRATAMIENTO.md` y `docs/POLITICA_PRIVACIDAD.md` generados pero **sin commitear** |
| **Configurar FLOW_API_KEY + FLOW_SECRET** | 🟡 Código listo, infra pendiente | `741f743` — `flowService.ts` + webhook HMAC + anti-fraude + `docs/CONFIGURACION_FLOW_BILLING.md` (sin commitear). `.env.local` sigue con `FLOW_API_KEY=PENDIENTE` / `FLOW_SECRET_KEY=PENDIENTE` — bloqueante real persiste |
| **Crear proyecto Firebase Producción** | 🟡 Plan documentado, infra no creada | `docs/MIGRACION_FIREBASE_PRODUCCION.md` (sin commitear); no existe `.firebaserc` en el repo — proyecto prod aún no creado |
| **Academia: RAG mock con riesgo legal (citas normativas inventadas)** | ✅ Resuelto (nuevo hallazgo, no estaba en lista previa) | `f05fe5c` — endpoint retorna 503 en vez de inventar citas; UI muestra "Próximamente" |

---

## 🔴 Pendientes sin movimiento

| Pendiente | Estado | Bloqueante |
|---|---|---|
| **Email miembros del equipo muestra uid truncado** | Sin commits ni cambios en working tree | No (UX polish) |
| **Onboarding interactivo in-app** | Sin commits | No (UX nice-to-have) |
| **Org-switching para usuarios con múltiples orgs** | Aceptado como deuda MVP | No |
| **Decisión pricing: PDF gratis en free tier** | Pendiente del fundador | Decisión de negocio |
| **FLOW_API_KEY / FLOW_SECRET reales** | Código listo pero credenciales siguen en `PENDIENTE` | Sí — billing real no funciona sin esto |
| **Proyecto Firebase Producción (southamerica-west1)** | Solo documentado, sin `.firebaserc` | Sí — sin prod no hay URL pública |

---

## 📋 Mini-changelog

### 2026-06-18 — Billing, PDF gates, email, compliance (2 commits) — **lo nuevo de esta semana**
- `741f743` — Enforcement de plan en servidor (`planService.ts`, `useSubscription`), gate PDF aplicado a 8 módulos restantes, Resend integrado para invitaciones, correctitud `organizationId` vía claims, invitaciones server-only (fuga cerrada), billing Flow (`flowService.ts` + webhook HMAC), página `/privacidad` + DPA
- `f05fe5c` — Bloqueo de RAG mock en Academia (riesgo legal de citas inventadas → 503), mejoras CI (secrets FIREBASE_ADMIN/RESEND_API_KEY en build), script `setup_github.bat`

### 2026-06-15 — Multi-tenant + especialidades (18 commits)
Rules v2 + claims blindados, flujo de invitaciones, correctitud tenant en 5 puntos, módulos Gas (DS N°66/Renouard) y Térmico (OGUC) completos vía DDD+Zustand, 2 fixes críticos en motor eléctrico RIC, PDF Memoria Técnica Eléctrica, wiring Cubicaciones→Itemizado→Gantt, OC/Subcontratos→CxP, RRHH (Previred, vacaciones), legal (ITO, expediente, recepciones DOM).

### 2026-06-14 — Finanzas, Gantt, cobertura de módulos (7 commits)
Módulos financieros completos (CxC/CxP/tesorería/tributario), KPIs, buscador global, cobertura de páginas RRHH/CRM/empresa/legal/abastecimiento, hardening de seguridad, limpieza de gitignore y bridge APU→Itemizado.

### 2026-06-13 — Base del proyecto: auth, lint, arquitectura (9 commits)
Commit fundacional `642e7a4` (CONSTRUX ERP — módulos core), reorganización en 7 módulos + Control de Obra + IA Copilot, fixes de Firestore rules/RBAC, cero errores ESLint, formulario Parte Diario, unificación de `organizationId`.

---

## 📊 Resumen ejecutivo

| Métrica | Valor |
|---|---|
| Commits en la ventana de 7 días | 36 |
| Commits nuevos desde la auditoría del 06-18 | 2 |
| Cambios sin commitear detectados | Sí — 19 archivos modificados, ~20 nuevos sin trackear |
| Pendientes resueltos o avanzados esta semana | 5 de 9 (gate PDF, email Resend, privacidad/DPA, Flow billing código, RAG mock) |
| Bloqueantes operativos que persisten | 2 (credenciales Flow reales, proyecto Firebase prod) |

**Estado general:** el código de billing/PDF-gates/email/compliance avanzó significativamente el 06-18, pero gran parte vive sin commitear en el working tree — incluida documentación legal sensible (DPA, política de privacidad). Recomendación inmediata: commitear y respaldar antes de seguir iterando.
