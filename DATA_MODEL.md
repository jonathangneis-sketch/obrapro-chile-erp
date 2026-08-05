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

## Deuda estructural conocida (no resuelta aún)

- `organizaciones/{orgId}/trabajadores` (RRHHRepo/matriz asistencia mensual)
  duplica el hogar de trabajadores → consolidar hacia la colección plana.
- `obras/{empresaId}/proyectos/{id}/partidas` (parte-diario) es un tercer
  naming para partidas → consolidar hacia `proyectos/{id}/presupuesto_partidas`.
- `organizaciones/{orgId}/proyectos` duplica `proyectos/` raíz → eliminar.
- Campo `proyectoId` en trabajador limita a 1 obra sin historial → futura
  subcolección `asignaciones` (desde/hasta).
- `previred-mutual/page.tsx` recalcula cotizaciones desde `sueldoBase` en vez
  de consumir las liquidaciones del periodo → conectar cuando haya emisión real.
