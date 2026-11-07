# OBRAPRO - MASTER STATE (BASELINE & ROADMAP)

## 1. ESTADO ACTUAL (Actualizado 2026-11-07)
ObraPro completó la FASE P1 (Application Layer) para los cuatro bounded contexts
identificados como de mayor riesgo. El problema estructural principal que este
documento venía señalando desde agosto —UI llamando repositorios directamente,
sin pasar por servicios de dominio— está resuelto en RRHH, Finanzas, Proyectos
y Legal (ver §1.1).

- **Versión**: 0.34.8.
- **Tests**: la suite completa (vía hook de pre-commit, `npm run coherencia` +
  `lint-staged`) corrió 4667/4667 exitosos en cada uno de los últimos 4 commits
  de refactor (`4b287a80`, `696d0e33`, `4a367a09`, `f9d57533`, 7-nov-2026).
  El número "698/700" y los 2 fallos conocidos documentados en agosto
  (`docs/PORTAL_TRABAJADOR.md` §8: regla faltante de `firestore.rules` para
  `recursos`, y API de `xml-crypto` incompatible con la firma XML del SII)
  quedan **sin re-verificar**: no hay evidencia de que se hayan corregido,
  pero tampoco aparecieron como fallos en las últimas 4 corridas completas.
  Antes de cerrar ese ítem hay que confirmar si esos 2 tests siguen existiendo
  y en qué estado están.
- **TypeScript**: 0 errores (verificado con `tsc --noEmit` en cada commit de
  refactor de este ciclo).
- **Motores en `src/lib/engines/`**: 31 archivos de motor (sin contar
  `electric.test.ts` y `sanitary.test.ts`). La cifra histórica de "32 Motores
  Normativos (Intactos)" quedó obsoleta el 30-oct-2026: el commit `105d9d10`
  eliminó por **decisión del dueño** ("no aportan al ERP") los motores y
  pantallas de Estructural (NCh433, análisis matricial), Topografía y Mecánica
  de Suelos (`soilMechanics.ts`). **Estos tres módulos no deben reconstruirse
  ni "arreglarse" bajo ningún backlog futuro** — su ausencia es intencional,
  no una regresión.
- **Portal del Trabajador**: sin cambios desde agosto (ver `docs/PORTAL_TRABAJADOR.md`).

### 1.1 Mapeo de Acoplamiento UI → Repository (re-auditado 7-nov-2026)
Estado anterior (ago-2026): "Alta dependencia de UI → Repository... impide
consistencia transaccional". Verificado hoy por grep directo sobre
`src/app/` y `src/components/` (excluyendo comentarios y `ApplicationService`):

- **RRHH**: **Resuelto.** 0 llamadas directas a `RRHHDocumentosRepository`
  desde páginas o componentes. Migrado a `rrhhDocumentosApplicationService`
  (commits `4b287a80`, `696d0e33`).
  **Corrección (7-nov, tarde)**: una versión anterior de este archivo decía
  que quedaban «2 llamadas directas en capa de servidor» en
  `src/app/actions/rrhh.ts` y `src/app/api/portal/finiquitos/route.ts`. Es
  falso: se revisaron línea por línea y no hay ninguna llamada. En
  `actions/rrhh.ts` el nombre aparece solo en un comentario de cabecera y en
  un texto de guía; la ruta de finiquitos lee con
  `documentosLaboralesAdminRepository` (Admin SDK), que es el patrón correcto
  para una ruta de servidor. **No hay nada pendiente de migrar acá.**
- **Finanzas**: **Resuelto.** 0 llamadas directas a `FinanzasRepository` desde
  páginas o componentes. Migrado a `finanzasApplicationService`, que ahora
  expone 15 métodos nuevos de delegación (commit `4a367a09`).
- **Proyectos**: **Resuelto.** 0 llamadas directas a `ProjectRepository` desde
  páginas o componentes (18 archivos migrados a `projectApplicationService`,
  commit `f9d57533`).
- **Legal**: **Resuelto.** La afirmación de agosto de "10+ páginas acopladas"
  ya no es cierta: 0 páginas/componentes llaman `LegalRepository` directo.
  Pasa por `legalApplicationService` y `alertasVencimientoService`.
  `src/hooks/useFichaObra.ts` sí lee garantías con `legalRepository`, y **debe
  seguir haciéndolo**: `legalApplicationService` importa `auditLogService`,
  que es server-only por diseño (arrastra `firebase-admin`), así que un hook
  de cliente no puede importarlo sin meter el Admin SDK al bundle del
  navegador. Lo que estaba duplicado era la REGLA, no la capa: se extrajo a
  `src/lib/domain/legal/vigenciaGarantias.ts` (puro, client-safe, con el
  «hoy» como parámetro) y hoy la comparten servidor y cliente
  (commit `a97f93d4`). No migrar ese hook al service.

### 1.2 Mapeo de Capa de Aplicación Existente
- **RRHH Asistencia**: Ya migrado al `RRHHApplicationService` (Piloto P1-B exitoso).
- **RRHH Documentos, Finanzas, Proyectos, Legal**: Ver §1.1 — migrados en este ciclo
  o ya resueltos.
- **Abastecimiento**: Usa limitadamente utilidades como `formatearMonto`.
- **Presupuestos**: Usa `presupuestoMaestroService.ts`.

## 2. PLAN DE ACCIÓN (FASES ORQUESTADAS)

### FASE P1 - APPLICATION LAYER COMPLETION — ✅ COMPLETADA (7-nov-2026)
1. ~~**RRHH Core (Trabajadores & Documentos)**~~ — Hecho: `rrhhDocumentosApplicationService`.
2. ~~**Legal & Compliance**~~ — Hecho (ya estaba resuelto antes de este ciclo).
3. ~~**Finanzas**~~ — Hecho: `finanzasApplicationService` ampliado con 15 métodos.
4. (Agregado a esta fase, no estaba en el plan original) **Proyectos** — Hecho:
   nuevo `projectApplicationService`.

Sin pendientes: los dos "residuos" que esta sección listaba (2 call-sites de
servidor en RRHH y el hook `useFichaObra.ts` de Legal) se revisaron y ninguno
era un acoplamiento — ver las correcciones en §1.1. P1 queda cerrada.

### FASE P2 - CANONICAL DOMAIN
Consolidar Tenant / Organization, evaluar la convergencia o distinción formal entre `Proyecto` y `Obra` en la base de datos (actualmente la autoridad es `proyectos`). Sin avance verificado en este ciclo.

### FASE P3 - PROCUREMENT / 3-WAY MATCH
Introducir validaciones estrictas: Orden de Compra + Recepción + Factura = CxP. Sin avance verificado en este ciclo.

### FASE P4 - COST CONTROL
Conectar ejecuciones de asistencia, bodega y subcontratos hacia el motor de devengo/presupuesto. Sin avance verificado en este ciclo.

## 3. RIESGOS REGISTRADOS
- ~~Riesgo de corrupción transaccional si la UI continúa insertando documentos
  complejos directamente en Firestore sin validaciones de negocio previas~~ —
  **Mitigado** para RRHH, Finanzas, Proyectos y Legal (§1.1). Sigue abierto en
  general: cualquier módulo nuevo debe nacer usando su `ApplicationService`,
  no el repositorio directo.
- Mantener compatibilidad con los motores normativos vigentes (31, ver §1)
  durante refactorizaciones futuras. **No reintroducir** Estructural,
  Topografía ni Mecánica de Suelos (decisión del dueño, 30-oct-2026).
- 2 ítems normativos siguen marcados `verificar` por falta de fuente oficial
  accesible (no inventados): tabla de pérdida máxima de presión de DS66
  (Art. 45.2.9, Tabla VIII: es una imagen del Diario Oficial del 19-07-2007,
  pág. 25, que no está en el texto de la BCN) y tabla de grados-día (GD18) del
  manual CEV. Ver backlog del proyecto para el detalle de los intentos de
  verificación ya realizados.
- NCh 2485.Of2000 quedó cotejada el 7-nov-2026 con el texto del INN: 4 m.c.a.
  mínimos desde la red pública (§5.6.1), 7 m.c.a. mínimos y 50 m.c.a. máximos
  con elevación mecánica (§5.6.2) y 14 m.c.a. del prestador tras el medidor
  (§4.1.1). Desde la red pública la norma no fija presión máxima: ahí sólo se
  avisa «verificar».

---
**Nota de Orquestación**: Este archivo es la memoria técnica principal para el sistema multi-agente.
