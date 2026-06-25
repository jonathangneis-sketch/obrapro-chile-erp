# ObraPro Chile — Plan Fase 2 · "De estudio a obra"
**Fecha:** 10-jun-2026 · Integra `ObraPro_Informe_Estrategico_Completo.docx` con la base técnica de Fase 1.
**Prerequisito duro:** Fase 1 completa (multi-tenant `organizationId`, rules v2, auth JWT, CI/e2e). **Ningún módulo de Fase 2 se inicia sobre la base antigua.**
**Plataforma:** Firestore según `docs/adr/ADR-001` (trigger de re-evaluación documentado; `supabase/` archivado como spike).

---

## 1. Tesis (del informe, adoptada)

ObraPro hoy es software de cálculo y diseño normativo; Fase 2 lo convierte en software de obra. El punto de ataque es **Expediente DOM + plazos Ley 21.718** (dolor sin competencia, comprador = arquitecto proyectista, valida el plan "Proyecto"), seguido de **parte diario + libro de obras mobile offline** (habilita el ticket "Constructora"). Ambos sobre una base de dominio nueva que replica el patrón probado de `domain/economia/`.

## 2. Alcance cerrado de Fase 2 (3 entregables, en orden)

### 2.1 Base de dominio (en paralelo, primero) — `domain/permisos/` y `domain/obra/`
- Mismo patrón que `domain/economia/`: `tipos.ts`, `defaults.ts`, lógica pura, `__tests__/`, servicio + repositorio; persistencia vía `estadoHerramientaService`/repos con `organizationId` y auditoría.
- `kernel/normativa/`: agregar `ley-21718.ts` (plazos DOM) y `ley-20123.ts` (subcontratación) como módulos de constantes citadas — al estilo de `oguc.ts`/`ric.ts`. (DS 594 y Código del Trabajo de faena quedan para 2.4+.)
- Regla: la normativa es ciudadano de primera clase — toda constante legal vive en `kernel/normativa/`, nunca en componentes.

### 2.2 Entregable 1 — Expediente DOM + seguimiento Ley 21.718
- Checklist de expediente por tipo de permiso (OGUC), estados de observaciones, cómputo de plazos legales (30 días hábiles) con feriados chilenos, alertas de vencimiento.
- Apalanca lo existente: `lib/export/` (DOCX/PDF del expediente), `coherenciaEngine.ts` (chequeo de coherencia entre especialidades antes de ingresar), memorias ya generadas por las herramientas.
- "Generado con ObraPro" elegante en cada export (canal de distribución por documentos — informe §5.5).
- **No** integra API de DOM en Línea en esta fase (no existe API pública estable): el tracking es manual-asistido. Integración = Fase 3.

### 2.3 Entregable 2 — Parte diario + libro de obras (mobile, offline)
- El libro de obras ya persiste (`libroobra` en `estadoHerramientaService`): este entregable agrega parte diario (dotación, equipos, condiciones, fotos) y lo endurece para terreno.
- Offline: **persistencia nativa de Firestore** (`enableIndexedDbPersistence`) — no se construye sync propio; `sync-engine.ts`/Dexie no se resucitan (ADR-001 + Paso 10 de Fase 1).
- UI mobile-first real (la primera del sistema): legibilidad ≥ 9.5px ya es regla; aquí se suma diseño a una columna y targets táctiles.
- Vínculo con Gantt (`motor-gantt.ts`): el avance del parte diario alimenta % ejecutado por partida.

## 3. Lo que el informe propone y queda EXPLÍCITAMENTE fuera de Fase 2

| Propuesta del informe | Estado | Razón |
|---|---|---|
| Estados de pago, subcontratos Ley 20.123, calidad, DS 594 | **Fase 3** (prioridad 4 del propio informe) | Es el dominio que dispara el trigger del ADR-001; se diseña con datos de beta |
| Licitación/contratos, RRHH de obra, cierre/as-built | **Fase 3+** | El informe los pone en prioridad 5; RRHH se integra (Buk/Defontana), no se construye |
| BIM avanzado, agentes IA operativos | **Congelados** (sin cambio) | El informe coincide: "no bloquean ventas actuales" |
| Marketplace y cursos en Academia | **Congelados** | Reabrir Academia solo con el modelo freemium validado |
| Modelo de precios (Free/49.990/149.990/350.000) | **Hipótesis comercial**, no requisito técnico | Se valida en beta; lo único técnico que exige es el plan por proyecto activo → el modelo org/proyecto de Fase 1 ya lo soporta |
| Migración Firestore→Postgres para domain/obra | **Regida por ADR-001** | Trigger objetivo, decisión al cierre de Fase 2 |

## 4. Coherencia con las reglas vigentes (sin excepciones)
1. Firestore fuente de verdad; localStorage solo caché — los módulos nuevos nacen sobre `estadoHerramientaService`/repos.
2. Todo documento con `organizationId` + auditoría (autor, razón, hash, versión).
3. Nada en el menú sin motor real: Expediente DOM y Parte Diario entran al sidebar **solo al pasar sus e2e**, con badge Beta.
4. Constantes legales en `kernel/normativa/` con cita; prohibido hardcodear plazos en componentes.
5. CI verde obligatorio (heredado de Fase 1, Paso 12) — cada entregable agrega sus e2e.

## 5. Secuencia y estimación gruesa

| Orden | Entregable | Estimación |
|---|---|---|
| 0 | Fase 1 completa (prerequisito) | ~21 días |
| 1 | Base `domain/permisos/` + `domain/obra/` + normativa 21.718/20.123 | 4–5 días |
| 2 | Expediente DOM + plazos + export + e2e | 10–12 días |
| 3 | Parte diario + libro de obras mobile/offline + vínculo Gantt + e2e | 12–15 días |
| 4 | Revisión ADR-001 con datos de beta → decisión definitiva de plataforma para estados de pago | 1 día |

**Salida de Fase 2 = criterio go de beta cerrada:** un arquitecto crea expediente, trackea plazos y exporta; un jefe de obra registra un parte diario sin señal y sincroniza al volver a cobertura.
