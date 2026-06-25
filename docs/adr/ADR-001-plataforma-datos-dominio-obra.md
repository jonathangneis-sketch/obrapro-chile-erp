# ADR-001: Plataforma de datos para el dominio de obra (Firestore vs Postgres)

**Status:** Proposed (decisión definitiva al cierre de Fase 2 — ver "Trigger de re-evaluación")
**Date:** 2026-06-10
**Deciders:** Tatan (owner). Insumo: `ObraPro_Informe_Estrategico_Completo.docx` §6.5, `PLAN_EJECUCION_FASE1.md`, `AUDITORIA_MERCADO_2026.md`

## Context

ObraPro corre 100% sobre Firebase (Auth + Firestore): proyectos, herramientas versionadas (`proyectos/{id}/herramientas/{tool}` + historial + audit_logs), configuración económica versionada y reglas zero-trust. La Fase 1 (multi-tenant `organizationId`, rules v2, CI) está planificada íntegramente sobre Firestore.

El informe estratégico propone como Fase 2 dos módulos nuevos: **Expediente DOM (Ley 21.718)** y **parte diario + libro de obras mobile offline-first**, y advierte que el futuro `domain/obra/` (partes diarios, estados de pago, subcontratos Ley 20.123, calidad) tiene relaciones más pesadas, sugiriendo evaluar Postgres (Supabase/Neon) antes de construirlo.

Fuerzas en juego: equipo de 1–3 personas; auditoría/versionado ya resueltos en Firestore; el módulo de terreno exige offline real con mala señal; los estados de pago exigen agregaciones (flujo de caja mensual, deuda solidaria por subcontratista); la auditoría técnica identificó la **indecisión de plataforma como riesgo #1 del repo**.

## Decision (propuesta)

**Construir Fase 1 y Fase 2 (Expediente DOM + parte diario) sobre Firestore**, detrás de la capa de repositorios ya establecida, y **fijar un trigger objetivo de re-evaluación** para mover *solo* el sub-dominio financiero de obra (estados de pago/subcontratos) a Postgres si el trigger se dispara. La carpeta `supabase/` **se archiva en `docs/adr/spike-supabase/`** (no se borra, no permanece en raíz).

## Options Considered

### Opción A — Firestore para todo (incluido domain/obra), con repositorios portables

| Dimensión | Evaluación |
|---|---|
| Complejidad | Baja — un solo stack, patrones ya probados (`estadoHerramientaService`, rules, emulador) |
| Costo | Bajo en equipo chico; medio en lecturas si los dashboards agregan sin desnormalizar |
| Escalabilidad | Alta en documentos/offline; débil en reporting relacional (sin joins, agregaciones costosas) |
| Familiaridad | Máxima — todo el código, tests de rules y CI planificado ya son Firestore |

**Pros:**
- **Offline-first nativo**: persistencia local de Firestore (IndexedDB) + cola de escrituras integrada — exactamente lo que el parte diario en terreno necesita. Con Postgres habría que construir a mano la cola offline y la resolución de conflictos (el propio informe reconoce que `sync-engine.ts` no la tiene).
- Un solo modelo de seguridad (rules + tests existentes); auditoría/versionado ya implementados.
- Cero fricción con la Fase 1: ningún paso cambia.

**Cons:**
- Estados de pago/deuda solidaria requerirán agregados desnormalizados mantenidos por servicio (más disciplina de escritura).
- Reporting cruzado complejo (multi-obra, multi-mes) eventualmente incómodo.

### Opción B — Híbrido: Firestore (lo existente) + Postgres/Supabase para domain/obra

| Dimensión | Evaluación |
|---|---|
| Complejidad | Alta — dos plataformas, dos modelos de auth (rules vs RLS), dos pipelines de test/CI |
| Costo | Medio-alto: instancia Postgres + duplicación de infraestructura de auditoría |
| Escalabilidad | Excelente en relacional/reporting; offline de terreno queda 100% por construir |
| Familiaridad | Baja — RLS, migraciones y sync serían terreno nuevo para el equipo |

**Pros:**
- SQL real para estados de pago, flujo de caja, deuda solidaria; joins y reportes triviales.
- El dominio más "contable" del sistema viviría en la herramienta correcta a largo plazo.

**Cons:**
- **El módulo que abre Fase 2 (parte diario offline) es justamente el peor caso para Postgres** y el mejor para Firestore.
- Doble superficie de seguridad y auditoría para un equipo de 1–3 personas: el riesgo operacional supera al beneficio hoy.
- Reintroduce hoy la indecisión que la auditoría marcó como riesgo #1.

### Opción C — Migración total a Postgres

Descartada sin análisis extenso: invalida rules, tests, CI y todo lo construido; meses de migración sin valor de usuario; pierde offline nativo.

## Trade-off Analysis

La pregunta correcta no es "¿Firestore o Postgres?" sino "¿cuándo duele Firestore?". Duele en reporting relacional agregado — que aparece con **estados de pago y subcontratos (prioridad 4 del informe)**, no con Expediente DOM (documentos + plazos: jerárquico simple) ni con parte diario (documentos diarios + offline: caso ideal Firestore). Pagar HOY el costo del híbrido para un dominio que se construye en 6+ meses es optimización prematura; no dejar ninguna salida escrita sería negligencia. De ahí la Opción A **con trigger contractual de re-evaluación**.

**Trigger de re-evaluación (objetivo, medible)** — se reabre este ADR y se evalúa mover el sub-dominio financiero de obra a Postgres si, al diseñar `domain/obra/estadosDePago`, se cumple cualquiera de:
1. Un reporte requerido por beta exige juntar ≥3 colecciones con filtros cruzados en una consulta.
2. Mantener los agregados desnormalizados exige >2 Cloud Functions/escrituras espejo por operación.
3. El costo de lecturas Firestore proyectado para 30 constructoras supera el costo de una instancia Postgres gestionada.

**Fecha límite de decisión definitiva:** cierre de Fase 2 (Expediente DOM + parte diario en beta), con datos reales de uso.

## Consequences

- **Más fácil:** Fase 1 sigue intacta (rules v2, backfill, CI — todo Firestore); Fase 2 hereda offline nativo para terreno; un solo stack que asegurar y testear.
- **Más difícil:** los servicios de `domain/obra` deberán escribir agregados desnormalizados con disciplina; el equipo debe respetar la capa de repositorio (ninguna página llama Firestore directo — regla ya vigente).
- **A revisitar:** este ADR al cierre de Fase 2 o al disparo del trigger, lo que ocurra primero.
- **Enmienda a `HOJA_EJECUCION_FASE1.md` Paso 1:** `supabase/` se mueve a `docs/adr/spike-supabase/` en lugar de eliminarse.

## Action Items
1. [ ] Mover `supabase/` → `docs/adr/spike-supabase/` (Paso 1 enmendado).
2. [ ] Construir `domain/obra/` (Fase 2) replicando el patrón `domain/economia/` detrás de repositorios — portable por diseño.
3. [ ] Documentar en `domain/obra/estadosDePago` los 3 criterios del trigger como comentario de cabecera.
4. [ ] Revisar este ADR al cierre de Fase 2 (cambiar Status a Accepted o Superseded).
