# ObraPro Chile — Contrato de Datos (Firestore)

> Fuente de verdad de la topología de colecciones. Toda colección nueva debe
> encajar en uno de los tres niveles. Si no encaja, la discusión es de diseño,
> no de implementación.

## Regla de oro

**El nivel de un dato lo define su dueño y su ciclo de vida:**

| Pregunta | Respuesta | Nivel |
|---|---|---|
| ¿Es igual para todas las empresas? | Sí | **Global** |
| ¿Sobrevive al proyecto? | Sí | **Organización** |
| ¿Nace y muere con la obra? | Sí | **Proyecto** |

## Niveles

### 1. Global (plataforma)
Datos de referencia compartidos. Solo lectura para tenants; escritura por
admin/Cloud Functions.

- `catalogo/*` — catálogos maestros (APU de referencia, recursos)
- `indicadores/*` — UF, UTM, sueldo mínimo, códigos AFP/Previred con vigencia
- Constantes normativas que **no cambian por decreto** (RIC, NCh433) viven en
  código, en `src/lib/engines/` — no en Firestore.

### 2. Organización (tenant)
**Patrón canónico: colecciones planas en raíz + campo `organizationId`**
(decisión 03-07-2026; cubierto por `esColeccionPlanaConTenancy()` en rules).

- `trabajadores` — esquema canónico `Trabajador` de `@/types/rrhh` (FORK 1 resuelto)
- `liquidaciones_sueldo` — `LiquidacionSueldo` de `@/lib/domain/hr/remuneracionesTypes`,
  id determinístico `${trabajadorId}_${periodo}`, vía `HRRepository` (FORK 2 resuelto;
  la colección `liquidaciones` quedó deprecada)
- `asistencia_diaria` — id `${trabajadorId}_${fecha}`, vía `HRRepository`
- `contratos_trabajo`, `finiquitos`, `vacaciones`, `sence_capacitaciones`
- `crm_*`, `legal_*`, `activos_maquinaria`, `configuracion_*`, …
- Colecciones legales: `legal_garantias`, `legal_contratos`, `legal_auditorias`,
  `legal_juicios`, `legal_normativas`, `permisos_dom`, `recepciones_dom`,
  `ito_informes`, `expediente_docs` — todas con `organizationId` + `creadoEn`.
  Campo `urlDocumento` (nullable) apunta a la URL de Firebase Storage del adjunto
  escaneado. Servicio de adjuntos: `storageService.uploadLegalDoc()` →
  ruta `legal_docs/{orgId}/{tipo}/{docId}.ext` (storage.rules v3, ago-2026).
- Motor de alertas de vencimiento: `alertasVencimientoService.ts` (lógica pura,
  sin side effects). Umbrales: 7 días (crítico) · 15 días (urgente) · 30 días (próximo).
  Canal de notificación (Resend) pendiente — ver MAPA_DEUDA_TECNICA.md §Ola 2.

### 3. Proyecto
Subcolecciones bajo `proyectos/{projectId}/...`:

- `presupuesto_partidas` (con contadores `costoIncurrido*` alimentados
  atómicamente por asistencia — `writeBatch` + `increment`). Servicio
  canónico: `presupuestoMaestroService.ts` (+ `itemizadoService.ts` para el
  detalle por ítem) — son los únicos con múltiples consumidores reales hoy
  (auditoría ago-2026: 6 y 3 importadores respectivamente, frente a 1-2 del
  resto). `presupuestoService.ts`, `presupuestoMaestroBridge.ts`,
  `apuItemizadoBridge.ts` y `APUService.ts` son capas de soporte/puente
  explícitas, no alternativas — no crear features nuevas contra ellas sin
  pasar por el canónico.
- `cronograma`, `plan_semanal`, `subcontratos`, `estados_de_pago`,
  `aprobaciones_pago`, `sso_*`, `bodega`, `asistencia`, `audit_logs`, …

**Excepción pragmática documentada:** `proyectos/{id}` vive en raíz (no bajo
`organizaciones/`) con campo `organizationId`. Migrar sus ~27 puntos de uso no
paga el costo. Es la segunda raíz de agregado del sistema y la única excepción.

## Reglas transversales

1. **Un solo hogar por entidad.** Prohibido crear una colección nueva para una
   entidad que ya existe en otra ruta.
2. **Documentos legales = snapshots inmutables.** Liquidaciones, finiquitos y
   contratos copian nombre/RUT/sueldo al momento de emisión (deliberado, no es
   denormalización accidental). Nunca re-derivar desde `trabajadores`.
3. **`organizationId` se inyecta server-side** (custom claim del JWT, patrón
   `HRRepository`/`getOrganizationId`) — nunca se acepta del cliente en escrituras.
4. **Naming:** colecciones `snake_case` en español, campos `camelCase`,
   estados en minúscula (`"activo"`, `"emitida"`), fechas `Timestamp` de
   Firestore o ISO-8601 string (documentar cuál en el tipo).
5. **Ids determinísticos** cuando la entidad tiene clave natural
   (RUT para trabajador, `trabajadorId_periodo` para liquidación) — hace las
   escrituras idempotentes.
6. **Acceso solo vía `src/lib/repositories/`** — los componentes UI jamás
   llaman a Firestore directo (regla de CLAUDE.md).

## Deuda estructural conocida

### ✅ Resuelta

(vacío — D1 se movió abajo, quedó a medio resolver, ver 05-ago-2026)

### 🟡 Pendiente de backfill

- **D1** — `organizaciones/{orgId}/trabajadores` (RRHHRepo) duplicaba el hogar
  de trabajadores. **Código migrado** `8b5b3cc` (04-ago-2026):
  `RRHHRepository` lee/escribe la colección plana `trabajadores/` con
  `where(organizationId)`. **Corregido 05-ago-2026**: el commit `8b5b3cc`
  había dejado sin migrar `api/asistencia/qr/[token]/route.ts` y
  `api/asistencia/marcar/route.ts`, que seguían leyendo exclusivamente la
  subcolección legada — cualquier trabajador dado de alta desde el
  23-jul-2026 (vía el CRUD real, `RRHHDocumentosRepository`) era invisible
  para el marcaje por QR. Ambos endpoints ya leen de `trabajadores/`.
  Backfill script correcto: `scripts/backfill-trabajadores-organizacion-a-plana.ts`
  (la referencia previa a `backfill-users-a-usuarios.ts` era un error — ese
  script es de identidad de usuario, no de trabajadores). **Pendiente real**:
  correr el backfill contra producción (requiere credenciales del owner) y
  desplegar el índice compuesto `trabajadores: organizationId ASC + apellidos
  ASC` ya declarado en `firestore.indexes.json` (`firebase deploy --only
  firestore:indexes`) — sin ese índice, `RRHHRepo.listTrabajadores` falla en
  producción con `FAILED_PRECONDITION`.

- **D2** — `organizaciones/{orgId}/recursos` (`ResourceRepository`, `presupuestoService`)
  → camino canónico futuro: `recursos/` plana con `organizationId`.
  **Bloqueado** por backfill de datos en producción. Ver `@deprecated-path`
  en `ResourceRepository.ts` y `presupuestoService.ts`.

### 📋 Documentado / baja prioridad

- **D3** — `obras/{empresaId}/proyectos/{id}/partidas` (parte-diario) — tercer
  naming para partidas → consolidar hacia `proyectos/{id}/presupuesto_partidas`
  cuando se migre parte-diario a backend real.
- **D4** — `organizaciones/{orgId}/proyectos` duplica `proyectos/` raíz → eliminar
  cuando se limpie el código legado de creación de proyectos.
- **D5** — Campo `proyectoId` en trabajador limita a 1 obra sin historial →
  futura subcolección `asignaciones` (desde/hasta).
- **D6** — `previred-mutual/page.tsx` calcula cotizaciones desde `sueldoBase`
  mientras no haya liquidaciones emitidas → banner honesto agregado `b9a2814`
  (04-ago-2026). Conectar a liquidaciones reales cuando exista emisión masiva.

