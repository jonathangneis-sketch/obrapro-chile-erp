# OBRAPRO - MASTER STATE (BASELINE & ROADMAP)

## 1. ESTADO ACTUAL (Actualizado 2026-08-18)
ObraPro se encuentra en un estado de refactorización progresiva (P1 - Application Layer). 
- **Tests**: 698/700 exitosos (verificado con `npm ci` + `vitest run`).
  Los 2 fallos son anteriores y están documentados en `docs/PORTAL_TRABAJADOR.md` §8:
  la colección `recursos` no tiene regla en `firestore.rules`, y la firma XML del SII
  usa una API de `xml-crypto` que la versión instalada ya no acepta.
- **TypeScript**: 0 errores en todo el proyecto.
- **Motores Normativos**: 32 (Intactos).
- **Portal del Trabajador**: implementado (ago-2026). Emisión server-side de liquidaciones
  con PDF archivado, sello de integridad y envío automático al trabajador; portal
  self-service con Firebase Auth real y firma "recibí conforme". Ver
  `docs/PORTAL_TRABAJADOR.md`.
- **Problema Estructural Principal**: Alta dependencia de `UI → Repository` sin pasar por servicios de dominio, lo cual impide consistencia transaccional y escalabilidad.

### 1.1 Mapeo de Acoplamiento UI → Repository
- **RRHH**: Fuerte acoplamiento con `RRHHDocumentosRepository` en: `trabajadores`, `contratos`, `vacaciones`, `finiquitos`, `liquidaciones`, `sence`, `previred-mutual`.
- **Finanzas**: `FinanzasRepository` llamado directo en `tesoreria`, `tributario` y resúmenes.
- **Legal**: `LegalRepository` altamente acoplado a 10+ páginas del módulo Legal.
- **Proyectos**: `ProjectRepository` invocado desde múltiples dashboards.

### 1.2 Mapeo de Capa de Aplicación Existente
- **RRHH Asistencia**: Ya migrado al `RRHHApplicationService` (Piloto P1-B exitoso).
- **Abastecimiento**: Usa limitadamente utilidades como `formatearMonto`.
- **Presupuestos**: Usa `presupuestoMaestroService.ts`.

## 2. PLAN DE ACCIÓN (FASES ORQUESTADAS)

### FASE P1 - APPLICATION LAYER COMPLETION
Prioridad de Bounded Contexts a desacoplar:
1. **RRHH Core (Trabajadores & Documentos)**: Migrar llamadas de `RRHHDocumentosRepository` a un nuevo `TrabajadoresApplicationService` y `DocumentosRRHHApplicationService` (o unificado en RRHH).
2. **Legal & Compliance**: Centralizar llamadas a `LegalRepository` en `LegalApplicationService` para gobernar reglas de vencimiento e inmutabilidad de expedientes.
3. **Finanzas**: `FinanzasApplicationService` para proteger la inmutabilidad de la facturación y flujos.

### FASE P2 - CANONICAL DOMAIN
Consolidar Tenant / Organization, evaluar la convergencia o distinción formal entre `Proyecto` y `Obra` en la base de datos (actualmente la autoridad es `proyectos`).

### FASE P3 - PROCUREMENT / 3-WAY MATCH
Introducir validaciones estrictas: Orden de Compra + Recepción + Factura = CxP.

### FASE P4 - COST CONTROL
Conectar ejecuciones de asistencia, bodega y subcontratos hacia el motor de devengo/presupuesto.

## 3. RIESGOS REGISTRADOS
- Riesgo de corrupción transaccional si la UI continúa insertando documentos complejos directamente en Firestore sin validaciones de negocio previas (Ej: emitir finiquitos sin validar reglas).
- Mantener compatibilidad con los 32 Motores Normativos durante las refactorizaciones.

---
**Nota de Orquestación**: Este archivo es la memoria técnica principal para el sistema multi-agente.
