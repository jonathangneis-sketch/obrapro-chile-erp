## Descripción del PR
<!-- Describe de forma concisa qué problema resuelve este PR o qué feature añade. -->
**Ticket/Issue:** #[Número de Issue o Link a Jira]

### Cambios realizados
- [ ] Cambio A
- [ ] Cambio B
- [ ] Cambio C

## Checklist de Calidad y Estándares (ObraPro)

### 1. Funcionalidad y Arquitectura
- [ ] El código cumple con los criterios de aceptación (Acceptance Criteria).
- [ ] Se revisó el impacto en arquitecturas Multi-Tenant (ej: ¿Se filtra correctamente por `tenantId` u `organizationId`?).
- [ ] Los workers / funciones background son idempotentes.
- [ ] Los roles y permisos (RBAC / Firestore Rules) han sido actualizados y validados.

### 2. UI/UX y Diseño (Mobile-First)
- [ ] El diseño cumple con los estándares Premium (Glassmorphism, BentoGrid, Double-Bezel).
- [ ] El componente es totalmente responsivo (verificado en vistas `sm`, `md`, `lg`).
- [ ] Se verificaron los "Touch Targets" (mínimo 44x44px en botones/interacciones móviles).
- [ ] El componente respeta los modos claro/oscuro de manera armónica.
- [ ] Las importaciones pesadas (ej. `recharts`) están configuradas con `next/dynamic`.

### 3. Testing y QA
- [ ] Se ejecutaron las pruebas unitarias localmente (`npm run test`).
- [ ] Se agregó / actualizó una prueba E2E de Playwright para el flujo crítico.
- [ ] Las pruebas de Playwright pasan localmente en todos los viewports (Mobile, Tablet, Desktop).
- [ ] Se proveyeron `data-testid` estables en los nuevos elementos UI de interacción.

### 4. Seguridad y Observabilidad
- [ ] No se están incluyendo variables de entorno o secretos hardcodeados (se utiliza Secret Manager / `process.env`).
- [ ] Los errores están manejados adecuadamente (clasificación en `transient` vs `permanent`).
- [ ] Se actualizó el Runbook correspondiente si este PR introduce nueva infraestructura (Cloud Tasks, SII).

## Capturas de pantalla o Videos (opcional pero recomendado)
<!-- Añade capturas mostrando los cambios visuales en Mobile y Desktop -->

| Desktop | Mobile |
| --- | --- |
| [Screenshot Desktop] | [Screenshot Mobile] |

## ¿Cómo testear este PR?
1. 
2. 
3. 
