# ObraPro — MASTER ERP 360° AUDIT REPORT
**Fecha:** 2026-08-13 · **Método:** 5 frentes de auditoría en paralelo, solo lectura, con evidencia archivo:línea.
**Alcance cubierto:** arquitectura, cadena financiera y costos, seguridad y multi-tenancy, RRHH y cumplimiento Chile, más verificaciones dirigidas de CI/observabilidad/performance.
**No cubierto en profundidad (declarado):** BIM, UX operacional por rol, backup/DR, escalabilidad medida bajo carga. Marcados UNKNOWN donde corresponde.

---

## 1. EXECUTIVE SUMMARY

ObraPro tiene **mejor ingeniería de la que su estado operativo sugiere**. Hay dominio chileno bien investigado (motor previsional con tramos UTM del Art. 43 LIR, finiquitos con topes del Art. 172, hash chain de marcajes conforme a Res. Ex. N°38 DT), Firestore Rules fail-closed con 53 tests, un Cost Ledger inmutable con idempotencia, y una cultura de honestidad inusual (componente `EstadoNoDisponible`, endpoints retirados con `410 Gone`, cero `@ts-ignore` en todo el repo).

El problema no es la calidad de las piezas. **Es que las piezas no están enchufadas entre sí.**

Tres cadenas críticas de un ERP de construcción están cortadas:

1. **Costo de obra:** materiales imputan $0 (el precio nunca se traspasa desde la OC a la bodega), mano de obra imputa $0 (el evento de liquidación no se emite). Solo las horas de maquinaria llegan al costo real. En una obra de $2.000M, ~85% del costo reporta cero.
2. **Facturación al mandante:** hay dos colecciones de Estados de Pago incompatibles (`edps` vs `estados_de_pago`). La función de aprobación busca en la colección equivocada y lanza excepción. Ningún EDP aprobado genera Cuenta por Cobrar. Nunca.
3. **Remuneraciones:** la asistencia se captura tres veces con centro de costo obligatorio, y ninguna de las tres alimenta la liquidación. Las horas se redigitan a mano.

A eso se suman **cuatro vulnerabilidades críticas de seguridad** que impiden onboarding B2B hoy, la principal: cualquier usuario invitado puede auto-promoverse a `SUPER_ADMIN` en tres llamadas y leer sueldos y cuentas bancarias de toda la empresa.

Y un riesgo de cumplimiento singular: **el Libro de Remuneraciones Electrónico es un `setTimeout` de 1 segundo que muestra "Exportado correctamente"**. No genera archivo. Es peor que no tenerlo, porque el usuario deja de presentarlo creyendo que ya cumplió.

**La buena noticia:** la mayoría de las roturas de la cadena financiera son bugs de 5 a 40 líneas (mapear dos campos en un `fromDoc`, unificar una colección, traspasar un precio, emitir un evento), no rediseños. La arquitectura correcta ya está construida; falta cablearla.

---

## 2. SCORE GLOBAL

| Área | Score | Nivel | Confianza |
|---|---|---|---|
| Arquitectura (capas) | 55 | funcional parcial | HIGH |
| Modelo de datos | 45 | funcional parcial | HIGH |
| Domain layer | 60 | funcional parcial | HIGH |
| Application layer | 50 | funcional parcial | HIGH |
| Infraestructura | 65 | avanzado | MEDIUM |
| **Seguridad** | **30** | **inicial** | **HIGH** |
| **Finanzas** | **25** | **inicial** | **HIGH** |
| **Costos de obra** | **20** | **inexistente/inicial** | **HIGH** |
| **Compras (3-way match)** | **15** | **inexistente** | **HIGH** |
| RRHH | 40 | inicial | HIGH |
| Inventario | 50 | funcional parcial | HIGH |
| Obras / Proyectos | 55 | funcional parcial | MEDIUM |
| Documentos | 50 | funcional parcial | MEDIUM |
| Integraciones Chile | 25 | inicial | HIGH |
| Testing | 55 | funcional parcial | HIGH |
| Performance | 40 | inicial | MEDIUM |
| Observabilidad | 55 | funcional parcial | MEDIUM |
| Deployment | 60 | funcional parcial | MEDIUM |
| Escalabilidad | 35 | inicial | LOW |
| **Production readiness** | **25** | **inicial** | **HIGH** |

**Score global ponderado: 41/100 — "funcional parcial", NO production-ready.**

---

## 3. PRODUCTION BLOCKERS

### P0 — Bloquean producción (seguridad)

| ID | Hallazgo | Evidencia |
|---|---|---|
| **P0-1** | **Auto-escalada a SUPER_ADMIN.** `rolAplicacion` se lee de `usuarios/{uid}` sin whitelist y se estampa como claim. Ese documento es escribible por el propio usuario (`allow write: if isSelf(uid)`). Tres llamadas desde la consola del navegador → acceso a nómina, finanzas, cost ledger, CRM y legal de toda la empresa. | `api/auth/claims/route.ts:86-89,104-108` + `firestore.rules:344` |
| **P0-2** | **IDOR masivo en server actions.** 10 de 20 acciones usan Admin SDK (que bypassea las Rules) con ids del cliente y sin verificar organización. Permite inyectar costos falsos en la contabilidad de otra empresa y marcar OC ajenas como recibidas. | `bodegaActions.ts:10-35,146-313`, `cphsActions.ts:7-57` |
| **P0-3** | **Ley Karín sin control de acceso.** Comentario `// Verificación de administrador (simplificada)` describe una verificación inexistente. Cualquier usuario del SaaS cierra denuncias de acoso de cualquier empresa. | `leyKarinActions.ts:34-60` |
| **P0-4** | **Escritura no autenticada.** `allow read, write: if resource == null \|\| (...)` — en `create`, `resource` siempre es null, la condición es verdadera sin evaluar `request.auth`. | `firestore.rules:546` |

### P1 — Riesgo crítico (integridad financiera y legal)

| ID | Hallazgo | Evidencia |
|---|---|---|
| **P1-1** | **LRE falso.** `setTimeout(1000)` + `toast.success("Archivo LRE Exportado correctamente / Se ha enviado al correo de RRHH")`. Existen DOS implementaciones reales sin usar. | `EnterpriseExportWidget.tsx:64-77`; huérfanos: `ExportService.ts:101`, `RrhhComplianceService.ts:281` |
| **P1-2** | **EDP→CxC roto.** Dos colecciones incompatibles; `aprobarEDP` busca en `estados_de_pago`, la UI escribe en `edps`. 100% de la facturación al mandante fuera del control de cobranza. | `edpService.ts:152-155` vs `EstadosPagoView.tsx:264,333` |
| **P1-3** | **Compromiso presupuestario que solo sube.** `ocFromDoc` no mapea `compromisoAplicado`, por lo que la reversa al anular es código muerto; y la recepción nunca libera el comprometido. El disponible cae al doble de velocidad real. | `abastecimientoRepository.ts:75-99`; `abastecimientoApplicationService.ts:91` |
| **P1-4** | **Sin 3-way match ni validación de recepción.** Server action acepta cualquier `cantidadRecibida` sin leer la OC; se puede pagar factura sin recepción ni OC. Vector de fraude estándar en constructoras. | `bodegaActions.ts:234-314`; `cxp/page.tsx:82` |
| **P1-5** | **Costo real de materiales y MO = $0.** `precioUnitarioRef` nace en 0 y la recepción no lo actualiza; el evento de liquidación solo lo emite una función con 0 consumidores. | `bodegaActions.ts:84,271`; `ComplianceGate.ts:212`; `HRRepository.ts:78-95` |
| **P1-6** | **Códigos AFP contradictorios en el camino de exportación Previred.** Dos tablas distintas (Habitat 09 vs 33, Capital 03 vs 09...), ambas escriben la misma columna 15. Rechazo de planilla previsional. | `previredIndicadores.ts:49-55` vs `PreviredService.ts:194-202` |
| **P1-7** | **Nómina completa exportable por cualquier miembro,** incluido `lector`. Sin `denyIfReadOnly` ni chequeo de `rolAplicacion`. | `api/integraciones/previred/generate/route.ts` |
| **P1-8** | **Datos bancarios y sueldos editables por cualquier `editor`.** `trabajadores`/`contratos_trabajo`/`finiquitos` sin gate de rol. Vector de desvío de remuneraciones. | `firestore.rules:408-415`; `types/rrhh.ts:95` |

### P2 — Importante

- Tres definiciones incompatibles de "comprometido"/"incurrido" con doble conteo (19% de diferencia por IVA entre pantallas) — `ResumenDisponibleObra.tsx:64-72` vs `presupuestos/page.tsx:77-84` vs `PanelPresupuestoMaestro.tsx:1045-1053`
- `avanceFinanciero` siempre 0% (filtra por campos que no existen en el documento) — `PanelPresupuestoMaestro.tsx:1071-1075`
- Dual-write ledger↔rollup no atómico en 3 sitios; el detector de drift tiene 0 consumidores
- Idempotencia del ledger no transaccional (query dentro de `runTransaction`, no soportado por el SDK JS)
- Gate F30/F30-1 (responsabilidad solidaria Ley 20.123) escrito pero sin ningún botón que lo ejecute — `SubcontratoRepo.approvePago:220-243`
- CPHS con `organizationId` hardcodeado `"org_1"` — no funciona para ningún cliente — `cphs/page.tsx:18`
- Sin control de jornada semanal 42h (Ley 21.561, vigente 26-abr-2026); `api/integraciones/dt` aún topa en 45h
- Plazos fatales de Ley Karín mostrados como texto decorativo, sin cómputo ni alerta
- Sin ratificación de finiquitos (Art. 177) — el PDF generado no libera responsabilidad
- SSRF en `erp-webhook`; `logs` legible cross-tenant; `editor` puede expulsar miembros y cancelar la suscripción
- Rollups financieros (`costoComprometido`, `costoIncurridoTotal`) editables desde el navegador — `firestore.rules:549-555`

### P3 — Mejora

- 50 archivos de dashboard importan repositorios directo vs 30 vía service
- 11 de 49 services y 13 de 32 engines con 0 consumidores
- Tres stacks paralelos de asistencia; dos stacks de cubicación; dos esquemas de ID sobre `trabajadores`
- 51 `: any` + 49 `as any` + 43 `eslint-disable` + 61 `console.log`
- Sin paginación en repositorios sobre colecciones que crecen (solo 6 de 31 usan `limit()`)
- Ley 21.015 (1% inclusión) solo como checkbox, sin cálculo ni declaración

---

## 4. FALSE COMPLETION REPORT (extracto)

| # | Qué parece | Qué es | Evidencia |
|---|---|---|---|
| 1 | "LRE Mensual exportado y enviado a RRHH" | `setTimeout(1000)` + toast | `EnterpriseExportWidget.tsx:64-77` |
| 2 | Generador de PDF de contrato | Trabajador ficticio hardcodeado ("Juan Carlos Pérez Soto") en el dashboard principal | `EnterpriseExportWidget.tsx:16-46` |
| 3 | Servicio de auditoría | `console.log` + `return []` fijo, con `// TODO: Implementar el log real` | `lib/core/audit/AuditService.ts:11-27` |
| 4 | Administración de Roles RBAC | 322 líneas, 0 `onClick`, 0 `useState`, array hardcodeado. Folleto en una URL | `configuracion/roles-rbac/page.tsx` |
| 5 | Portal del trabajador con firma electrónica | `listLiquidaciones("demo")` + firma simulada con `mockIp` y `setTimeout` | `rrhh/portal/page.tsx:35,46-68` |
| 6 | Notificación masiva a trabajadores | `console.log("📧 Simulación de correo enviado")`, endpoint además **sin autenticación** | `api/rrhh/notificar/route.ts:16-22` |
| 7 | "Trabajo a Trato" (diferenciador vs Buk/Talana) | CRUD de 3 campos. `avanceFisico` digitado a mano, nunca se calcula monto ganado, sin `partidaId` | `rrhh/tratos/page.tsx:39-52,375-378` |
| 8 | Cost Ledger con reconciliación y forecast | `CostLedgerReconciliationService`, `DriftDetector`, `ForecastApplicationService`, `recordPaidCost`: 0 consumidores | `lib/finance/application/*` |
| 9 | Export DT de asistencia | Hash truncado a 16 caracteres (inverificable); ignora el parámetro `hasta` (exporta 1 día) | `asistencia-global/page.tsx:406-439` |
| 10 | Integración SII/DTE configurable | XML con forma de DTE; cero de las seis piezas (CAF, TED, firma, envío, acuse, RCV) | `api/integraciones/sii-dte/route.ts:1-33` |

---

## 5. LO QUE SÍ ESTÁ BIEN (y no debe romperse)

- **Hash chain de marcajes** con Admin SDK, transacción y timestamp de servidor — conforme a Res. Ex. N°38 DT en su núcleo (`api/asistencia/marcar/route.ts:86-256`). Es la mejor ruta del repositorio.
- **Webhook de pagos Flow:** HMAC-SHA256 con `timingSafeEqual`, validación de monto contra la orden, idempotencia y batch atómico (`api/billing/webhook:43-182`).
- **Dominio previsional y de finiquitos** bien investigado, con fuentes citadas, tests y honestidad sobre sus límites (`previredIndicadores.ts`, `finiquitoCalculos.ts`).
- **Gates de activación y marcaje** (ODI, EPP, visa, mutual, contrato firmado): duros, reales y bloqueantes (`RrhhComplianceService.ts:77-132`).
- **Tenancy en API routes:** el `organizationId` viene del claim verificado en **todas** las rutas; no se encontró ni una que lo acepte del cliente.
- **Firestore Rules:** fail-closed por defecto, sin `if true` en escritura, con 53 tests dedicados.
- **Higiene de auditoría interna:** `EstadoNoDisponible`, endpoints retirados con `410 Gone`, cabeceras que documentan qué NO está implementado, 0 `@ts-ignore`.
- **CI existe:** `.github/workflows/ci.yml` + `firebase-rules.yml`. Sentry configurado en 4 puntos. 4 specs E2E de Playwright.

---

## 6. ROADMAP RECOMENDADO

**FASE 0 — Cerrar seguridad (prerequisito de cualquier cliente B2B).** P0-1 a P0-4. Validar `rolAplicacion` contra whitelist server-side; quitar `allow write: if isSelf` sobre el campo de rol; añadir verificación de organización a las 10 server actions; corregir `resource == null` en la regla de cubicaciones. Añadir `denyIfReadOnly` a las ~11 rutas que lo necesitan.

**FASE 1 — Reconectar la cadena financiera.** Son bugs puntuales, no rediseños: mapear `compromisoAplicado`/`montoComprometido` en `ocFromDoc`; unificar las dos colecciones de EDP; traspasar `precioUnitario` de la OC a la ficha de bodega en la recepción; emitir el evento de liquidación; liberar comprometido al recibir.

**FASE 2 — Verdad única de costo.** Unificar las tres definiciones de comprometido/incurrido; hacer que las vistas lean el Cost Ledger en vez del rollup mutable; activar el DriftDetector.

**FASE 3 — 3-way match.** Validar recepción contra OC server-side (cantidad, precio, estado, idempotencia); exigir recepción antes de pagar factura; añadir `ocId`/`proyectoId`/`partidaId` a `FacturaFinanzas`.

**FASE 4 — RRHH real.** Cablear `calculatePayroll` (ya existe y es correcto) a la liquidación; imputar mano de obra a la partida; LRE real usando `ExportService.generateLREFile`; resolver la contradicción de códigos AFP con un test que los pinee.

**FASE 5 — Cumplimiento.** Control de jornada 42h; plazos computados de Ley Karín; enchufar el gate F30/F30-1; CPHS con organizationId real; ratificación de finiquitos.

**FASE 6 — Production hardening.** Paginación, índices, observabilidad de operaciones financieras, período contable/cierre, backup/DR.

---

## 7. RESPUESTA A LA PREGUNTA CENTRAL

**¿Puede ObraPro ejecutar de manera confiable y trazable los procesos reales de una empresa constructora chilena, hoy?**

No. Puede *capturar* casi todo lo que una constructora necesita registrar, y lo hace con más rigor normativo del que se ve en el mercado. Pero no puede *responder* las tres preguntas por las que se compra un ERP de construcción: cuánto cuesta realmente esta obra, cuánto me deben, y cuánto le debo a quién y por qué.

El sistema hoy **infla el gasto disponible** (compromiso que nunca se libera), **subreporta el costo real en ~85%** (materiales y mano de obra en cero), **pierde el 100% de la facturación al mandante** (EDP→CxC roto) y **afirma haber presentado el LRE sin generar archivo**. Las cuatro cosas empujan en la misma dirección: una obra que se ve rentable y en regla hasta que deja de estarlo.

Con dos empresas cliente en la misma base de datos, la primera que abra la consola del navegador ve —y altera— los datos de la segunda.

---

*Generado el 2026-08-13. Este documento vive en `docs/archivo/` por la regla de disciplina documental de CLAUDE.md: es una auditoría puntual, no un documento de estado. El estado vivo sigue siendo `docs/engineering/MASTER_STATE.md`.*
