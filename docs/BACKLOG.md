# ObraPro Chile — Backlog Consolidado

> **Fuente de verdad unica para deuda tecnica, seguridad y funcionalidad pendiente.**
> Construido el 2026-09-16 consolidando 36 informes de auditoria de subagentes
> (sesiones de julio-septiembre 2026) + verificacion directa contra el codigo real.
>
> **Regla de uso:** Antes de iniciar cualquier tarea, abrir este archivo.
> Al cerrar un item, marcarlo `[x]` y anotar la version y fecha de cierre.
> No crear nuevos documentos de "estado" ni "auditoria" - actualizar este.

---

## Indice

- [CRITICO - Seguridad y Tenancy](#critico--seguridad-y-tenancy)
- [ALTO - Infraestructura Operativa](#alto--infraestructura-operativa)
- [MEDIO - Logica de Negocio y Calculo](#medio--logica-de-negocio-y-calculo)
- [MEDIO - Funcionalidades Inertes o Simuladas](#medio--funcionalidades-inertes-o-simuladas)
- [BAJO - Calidad y Deuda Tecnica](#bajo--calidad-y-deuda-tecnica)
- [ARQUITECTURA - Riesgos Estructurales](#arquitectura--riesgos-estructurales)
- [BILLING - Plan y Comercial](#billing--plan-y-comercial)
- [Cerrado en v0.10.0](#cerrado-en-v0100)
- [Protocolo de escritura](#protocolo-de-escritura)

---

## CRITICO - Seguridad y Tenancy

| # | Item | Archivo/Ruta | Estado | Notas |
|---|------|-------------|--------|-------|
| C1 | **QR de asistencia: marcaje por terceros** | `api/portal/asistencia/marcar/route.ts` | Abierto | `trabajadorId` viene del body sin relacion con el token autenticado. Cualquier portador del QR puede marcar entrada/salida de cualquier companero del proyecto. Afecta liquidaciones. |
| C2 | **Rutas RRHH sin chequeo de tenancy** | `api/rrhh/notificar`, `api/rrhh/vencimientos` | Abierto | No verifican que el recurso solicitado pertenezca a la organizacion del token. Auditoria Capital Humano (27k chars). |
| C3 | **Ruta billing/cancel sin tenancy** | `api/billing/cancel` | Abierto | Sin verificacion de que la suscripcion a cancelar corresponda al org del solicitante. |
| C4 | **Comprobante de vacaciones sin tenancy** | Ruta comprobante vacaciones | Abierto | Misma clase de bug que C2/C3. |
| C5 | **`maxUsuarios` no se verifica** | `api/org/invite` | Abierto | El alta de miembros no mira el limite de asientos del plan. Documentado en PLAN_ENFORCEMENT.md. |
| C6 | **`unsafe-inline` activo en CSP** | `next.config.ts` | Abierto | Comentario en el archivo dice "documentado pero no resuelto". Abre XSS stored. |
| C7 | **SDK cliente Firebase en rutas de servidor** | Varias rutas `api/` | Abierto | Rutas de API que usan `firebase/firestore` (cliente) en vez de `firebase-admin`. Bypasea las reglas de seguridad del servidor. |
| C8 | **`planIncluyeModulo()` fail-open** | `firestore.rules` | Temporal | Token sin claim `plan` pasa como permisivo. Intencional hasta confirmar que `/api/auth/claims` estampa el claim en todos los flujos. |

---

## ALTO - Infraestructura Operativa

| # | Item | Archivo/Ruta | Estado | Notas |
|---|------|-------------|--------|-------|
| A1 | **PITR de Firestore desactivado** | Consola Firebase | Abierto | Requiere accion manual en la consola (no se puede hacer por CLI). Sin PITR, una escritura erronea masiva es irrecuperable. |
| A2 | **Desajuste de variables en rate limiter** | `rateLimitRedis.ts` vs `rateLimiterFactory.ts` | Abierto | Las dos implementaciones usan nombres de env vars distintos. Una siempre falla silenciosamente. |
| A3 | **Sentry sin configurar** | `next.config.ts`, env vars | Abierto | SDK instalado pero sin DSN real. Los errores de produccion se pierden. |
| A4 | **Crons muertos si `CRON_SECRET` ausente** | `vercel.json`, handlers de cron | CERRADO 2026-09-16 | `CRON_SECRET` inyectado en Vercel prod+dev. |
| A5 | **Renovacion automatica de suscripcion** | `api/billing/webhook` | Abierto | El webhook activa por 30 dias fijos. Al vencer, `getActivePlan()` degrada a `free` en silencio sin notificar al cliente. |
| A6 | **`npm audit` - 39 vulnerabilidades** | `package.json` | Pendiente revision | 4 low / 25 moderate / 7 high / 3 critical. Revisar cuales son transitivas antes de `npm audit fix --force`. |
| A7 | **Next.js desactualizado** | `package.json` | Pendiente | Proyecto en Next.js 16.3.0. |

---

## MEDIO - Logica de Negocio y Calculo

| # | Item | Archivo/Ruta | Estado | Notas |
|---|------|-------------|--------|-------|
| M1 | **Modelo de datos licitaciones mezcla catalogo y seguimiento** | coleccion `licitaciones` | Abierto | Dos constructoras siguiendo la misma licitacion publica se pisan las notas internas. El fix requiere separar `licitaciones_catalogo` (global) de `seguimiento_licitaciones` (por org). |
| M2 | **Tercera copia del calculo de impuesto unico** | `RemuneracionesEngine.ts` | Abierto | Codigo muerto con la tercera implementacion de los tramos del Art. 43 LIR. La version corregida esta en `lib/domain/hr/`. |
| M3 | **Alertas de vencimiento solo al abrir el dashboard** | Dashboard, stores Zustand | Abierto | Si nadie abre el dashboard un viernes, nadie recibe la alerta. Requiere worker serverless nocturno. |
| M4 | **`iaConsultasMes` no se mide** | `api/ia/`, `api/billing/` | Abierto | El acceso IA es booleano; el volumen no se cuenta. |
| M5 | **Cobro por dotacion Pro en ** | `src/types/billing.ts` | Abierto | `modeloCobro: "dotacion"` declarado pero `precioPorTrabajadorCLP: 0`. |

---

## MEDIO - Funcionalidades Inertes o Simuladas

> Estas son las "cosas que se ven terminadas y no lo estan". El patron que v0.10.0
> empezo a eliminar. Cada item aca es un riesgo de mostrar al cliente algo falso.

| # | Item | Modulo | Estado | Notas |
|---|------|--------|--------|-------|
| F1 | **QR de asistencia en portal** | Portal | Abierto | Ver C1. No probado end-to-end. |
| F2 | **Modulo Finanzas y Tesoreria - hallazgos de auditoria** | `dashboard/finanzas/` | Sin revisar | Informe de 28k chars sin procesar. No se sabe que porcentaje es funcional vs simulado. |
| F3 | **Capital Humano - hallazgos completos** | `dashboard/rrhh/` | Sin revisar | Informe de 27k chars. Los bugs C2/C4 salieron de aca, pueden quedar mas. |
| F4 | **Portal del Trabajador - hallazgos completos** | `app/portal/` | Sin revisar | Informe de 26k chars. C1 salio de aca. El portal es la funcionalidad que bloquea `v1.0.0`. |
| F5 | **SSO Corporativo, Auditoria, MultiOrg** | Plan Enterprise | No existe | Estan en `true` en el catalogo pero no existen como funcionalidad. No vender hasta construirlos. |
| F6 | **Iconos PWA** | `public/` | Abierto | PWA sin iconos correctos. |
| F7 | **Modulo IA (chat, BI, biblioteca)** | `dashboard/ia/` | Parcial | El copiloto de licitaciones tiene IA real (v0.10.0). El resto no se ha verificado. |

---

## BAJO - Calidad y Deuda Tecnica

| # | Item | Estado | Notas |
|---|------|--------|-------|
| D1 | **Codigo muerto `RemuneracionesEngine.ts`** | Abierto | Ver M2. |
| D2 | **Engines sin interfaz `IEngine` base** | Abierto | `electric.ts`, `sanitary.ts`, `gas.ts`, `thermal.ts` comparten base matematica. Corregir un redondeo exige tocar N motores. |
| D3 | **Inconsistencia de tipos dominio vs globales** | Abierto | El patron puede repetirse (`AsistenciaDiaria` ya se resolvio). |
| D4 | **`npm run build` no en CI** | Proceso | La regla existe en `CLAUDE.md` pero no hay GitHub Action de enforcement. |

---

## ARQUITECTURA - Riesgos Estructurales

| # | Item | Estado | Notas |
|---|------|--------|-------|
| AR1 | **Firestore lock-in y costo a escala** | ADR pendiente | ADR-001 ya documentado. Evaluar sincronizar dominio Financiero/APU a PostgreSQL. |
| AR2 | **Ausencia de background workers / queues** | Urgente para licitaciones | El analisis IA de bases corre en el request del usuario. Si tarda >10s, Vercel timeout. Requiere Inngest, Upstash QStash, o Cloud Tasks. |
| AR3 | **Operaciones cross-domain sin batch global** | Abierto | Si un servicio olvida `db.batch()`, el ERP puede quedar en estado inconsistente. |
| AR4 | **Desnormalizaciones manuales en NoSQL** | Estructural | Dificil de mantener sin enforcement del compilador a medida que crece el equipo. |

---

## BILLING - Plan y Comercial

Referencia completa en `docs/PLAN_ENFORCEMENT.md`. Solo se listan los gaps.

| # | Gap | Estado |
|---|-----|--------|
| B1 | `maxUsuarios` - no verificado en `api/org/invite` | Abierto |
| B2 | `iaConsultasMes` - no se mide | Abierto |
| B3 | `ssoCorporativo` - no existe | No construido |
| B4 | `auditoria` (Enterprise) - no existe | No construido |
| B5 | `multiOrg` - no existe | No construido |
| B6 | Cobro por dotacion Pro: `precioPorTrabajadorCLP: 0` | Abierto |
| B7 | Renovacion automatica: no existe, degrada a free en silencio | Abierto |
| B8 | `planIncluyeModulo()` fail-open en Firestore Rules | Temporal - ver C8 |

---

## Cerrado en v0.10.0

Desplegado 2026-09-16. Commit `1e4a4b4`. Tag `v0.10.0`.

- [x] UTM hardcodeada en 66.000 -> cron diario real (mindicador.cl)
- [x] UF hardcodeada -> 7 puntos de calculo actualizados al periodo correcto
- [x] `addDoc` en vez de `updateDoc` en `configuracion/parametros` (datos se perdian)
- [x] Tramo impuesto unico Art. 43 LIR mal aplicado -> corregido en `lib/domain/hr/`
- [x] Formulario `configuracion/parametros` no alimentaba ningun calculo -> conectado
- [x] Pestana "Analisis LIA" mostraba texto plantilla como output IA -> IA real (Gemini)
- [x] Cron licitaciones escribia en coleccion que nadie leia -> pipeline consolidado + auth
- [x] 3 bugs tenancy/escalada de privilegios: `licitaciones.ts`, `cphsActions.ts`, `api/org/invite`
- [x] Borrado de avance fisico en `itemizadoService` -> corregido
- [x] Catalogo F30 (general) vs F30-1 (por obra) - separados en `documentosEmpresa.ts`
- [x] `api/auth/claims` - trabajador podia autoelevarse a owner/SUPER_ADMIN -> cerrado
- [x] `proxy.ts` - token de portal pasaba el guard de `/dashboard/**` -> cerrado
- [x] Desajuste de rutas en `vercel.json`
- [x] Cron Mercado Publico sin autenticacion
- [x] `CRON_SECRET` ausente en Vercel -> inyectado (2026-09-16)
- [x] Reglas Firestore (licitaciones, oportunidades, dead_letter) -> desplegadas a Firebase (2026-09-16)
- [x] F30-1 como check decorativo en licitaciones -> eliminado (antes de v0.10.0)

---

## Protocolo de escritura

Acordado 2026-09-16 para evitar deriva entre escritores:

1. **`C:\Estudios MVP` es la unica fuente de verdad.** Ninguna copia en la nube es un escritor valido. (Ya esta en `CLAUDE.md`.)
2. **`git status` antes de empezar cualquier batch.** Si hay archivos modificados que no corresponden a la tarea, detener y reconciliar.
3. **Working tree limpio al iniciar.** Commit o stash antes de empezar.
4. **Al cerrar un item:** marcar `[x]`, anotar version y fecha, agregar entrada en `CHANGELOG.md`.
5. **"Verificado" tiene dos niveles:**
   - `tsc + tests`: el codigo compila y las unidades pasan. Necesario, no suficiente.
   - `integracion`: la funcionalidad funciona en produccion con datos reales.
   Reportar siempre cual de los dos se verifico.
6. **Proxima prioridad recomendada:**
   - C1 (QR asistencia) -> afecta liquidaciones reales
   - C2/C3/C4 (tenancy RRHH/billing) -> riesgo de datos entre orgs
   - F2/F3/F4 (revisar informes sin procesar) -> pueden quedar bugs criticos ocultos
   - AR2 (background workers) -> bloquea licitaciones con bases grandes en produccion
