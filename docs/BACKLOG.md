# ObraPro Chile — Backlog Consolidado

> **Fuente de verdad única para deuda técnica, seguridad y funcionalidad pendiente.**
>
> Construido el 2026-09-16 consolidando 36 informes de auditoría de subagentes
> (sesiones de julio–septiembre 2026) y **reverificado el mismo día leyendo el
> código real** de `C:\Estudios MVP`, archivo por archivo.
>
> **Regla de uso:** antes de iniciar cualquier tarea, abrir este archivo. Al
> cerrar un ítem, marcarlo `[x]`, anotar versión y fecha, y agregar la entrada
> en `CHANGELOG.md`. No crear nuevos documentos de "estado" ni "auditoría" —
> actualizar este.

---

## Cómo leer el estado de cada ítem

La primera versión de este backlog (commit `22eb843`) se construyó leyendo los
informes de auditoría **sin contrastarlos contra el código actual**. Resultado:
la mayoría de sus ítems ya estaban arreglados. Un backlog que sobredeclara
trabajo pendiente es tan inútil como uno que lo subdeclara — desperdicia el
tiempo de quien lo usa para priorizar y, peor, hace desconfiar del documento
entero.

Por eso cada ítem lleva ahora su nivel de verificación:

| Marca | Significa |
|---|---|
| **VERIFICADO ABIERTO** | Se leyó el archivo real el 2026-09-16 y el defecto sigue ahí, con línea. |
| **VERIFICADO CERRADO** | Se leyó el archivo real y ya está resuelto. Se deja registrado para no volver a levantarlo. |
| **SIN REVERIFICAR** | Viene de un informe de auditoría y no se contrastó contra el código actual. **Tratar como sospecha, no como hecho.** |

Y para lo que se da por cerrado, el nivel de prueba:

- **Nivel 1 — compila:** `tsc` limpio y tests unitarios en verde. Necesario, no suficiente.
- **Nivel 2 — funciona:** ejercitado en producción con datos reales.

---

## CRÍTICO — Seguridad y Tenancy

| # | Ítem | Archivo | Estado |
|---|------|---------|--------|
| C1 | **Marcaje de asistencia por terceros (rama QR)** — ver detalle abajo | `src/app/api/asistencia/marcar/route.ts:129-147` | **VERIFICADO ABIERTO** |
| C6 | **`unsafe-inline` activo en CSP de producción** | `next.config.ts:32` | **VERIFICADO ABIERTO** |
| C7 | **SDK cliente de Firebase alcanzable desde ruta de servidor** | `src/lib/repositories/APURepository.ts:1` vía `src/app/api/apus/route.ts:36` | **VERIFICADO ABIERTO** |
| C5 | `maxUsuarios` del plan no se verifica al invitar | `src/app/api/org/invite` | SIN REVERIFICAR |
| C8 | `planIncluyeModulo()` fail-open | `firestore.rules` | Temporal por diseño |

### C1 — detalle (corrige la ficha anterior, que apuntaba al archivo equivocado)

La ficha original decía `api/portal/asistencia/marcar/route.ts`. **Esa ruta no
existe.** Son dos rutas distintas y solo una tiene el problema:

- `src/app/api/portal/asistencia/route.ts:42` — `const trabajadorId = sesion.trabajadorId;`
  El trabajador marca su propia asistencia y la identidad sale del token. **Correcto.**
- `src/app/api/asistencia/marcar/route.ts` — ruta de staff/kiosko. Aquí
  `body.trabajadorId` (validado en :116) **no tiene ninguna relación con el
  llamador autenticado**.

Lo que **sí** está cerrado en esa ruta: el marcaje entre organizaciones y entre
obras. Las líneas 182-188 validan `trabajador.organizationId === organizationId`
y `trabajador.proyectoId === proyectoId` contra los datos del QR.

Lo que queda abierto es acotado pero real: en la rama `qr_scan` (:129-147) el
`organizationId` sale del documento `qr_tokens`, `rolUsuario` se fija en
`"trabajador"` y **no se aplica `denyIfReadOnly`**. Cualquiera que tenga el QR
—que está pegado a la vista en la obra— puede marcar entrada o salida **por
cualquier compañero del mismo proyecto**. En un ERP que liquida sueldos con esos
marcajes, eso es falsificación de asistencia.

Las ramas `capataz` y `manual_supervisor` (:148-166) marcan por otro trabajador
**a propósito** y están bien: exigen `claimOrgId` y pasan por `denyIfReadOnly`.

**No se arregló todavía a propósito.** Hay dos caminos y elegir mal rompe el
marcaje en obras activas:

- (a) Rechazar `qr_scan` en la ruta de staff y derivar al cliente a
  `/api/portal/asistencia`, que ya liga la identidad correctamente.
- (b) Exigir sesión de portal en la rama `qr_scan` y tomar el `trabajadorId` de
  ahí. Requiere que `verifyRequestAuth` (`src/lib/auth/apiAuth.ts`) aprenda a
  modelar la identidad de portal, cosa que hoy no hace.

Antes de tocarlo hay que determinar **qué cliente llama hoy a `qr_scan`** —
el kiosko de obra, la app del trabajador, o nadie.

---

## ALTO — Infraestructura operativa

| # | Ítem | Estado |
|---|------|--------|
| A1 | **PITR de Firestore desactivado.** Requiere acción manual en la consola; no se puede por CLI. Sin PITR, una escritura errónea masiva es irrecuperable. | **VERIFICADO ABIERTO** |
| A2 | Desajuste de variables de entorno entre `rateLimitRedis.ts` y `rateLimiterFactory.ts` | SIN REVERIFICAR |
| A3 | Sentry sin DSN real — los errores de producción se pierden | SIN REVERIFICAR |
| A6 | `npm audit` — 39 vulnerabilidades (3 críticas). Revisar cuáles son transitivas antes de `--force` | SIN REVERIFICAR |
| A7 | Next.js desactualizado | SIN REVERIFICAR |
| A5 | Renovación automática de suscripción: el webhook activa 30 días fijos y al vencer degrada a `free` en silencio | SIN REVERIFICAR |

---

## MEDIO — Integración RRHH ↔ Finanzas

Los tres ítems de esta sección están **verificados abiertos** y son la deuda
estructural más grande que queda.

| # | Ítem | Archivo | Estado |
|---|------|---------|--------|
| M6 | **Emitir una liquidación no genera ninguna obligación en Finanzas.** `liquidacionEmisionService` importa solo PDF, email, repo de liquidaciones y auditoría. El mayor costo de la constructora no aparece en CxP, Tesorería ni flujo de caja. | `src/lib/services/liquidacionEmisionService.ts:13-21` | **VERIFICADO ABIERTO** |
| M7 | **El costo de mano de obra cae en una partida mágica y se pierde en silencio.** `payload.partidaId \|\| "mo_general"`; el payload nunca trae `partidaId`, la partida no existe en el presupuesto, y el fallo muere en un `console.warn`. | `src/lib/events/handlers/CostControlSubscriber.ts:31,67` | **VERIFICADO ABIERTO** |
| M1 | **Modelo de datos de licitaciones mezcla catálogo público y seguimiento privado.** Dos constructoras siguiendo la misma licitación se pisan las notas internas. Requiere separar catálogo global de subcolección por organización. | colección `licitaciones` | **VERIFICADO ABIERTO** |

---

## ARQUITECTURA

| # | Ítem | Estado |
|---|------|--------|
| AR2 | **Sin background workers / colas.** El análisis IA de bases corre dentro del request del usuario; con un PDF grande, timeout de Vercel. Bloquea licitaciones en producción. | **VERIFICADO ABIERTO** |
| AR1 | Firestore lock-in y costo a escala — ADR-001 documentado, evaluación pendiente | Abierto |
| AR3 | Operaciones cross-domain sin batch global | SIN REVERIFICAR |

---

## BILLING

Referencia completa en `docs/PLAN_ENFORCEMENT.md`. Ninguno reverificado contra
el código actual.

- B1 `maxUsuarios` no verificado en `api/org/invite`
- B2 `iaConsultasMes` no se mide
- B3/B4/B5 `ssoCorporativo`, `auditoria`, `multiOrg` — declarados en el catálogo de planes, **no construidos**. No vender hasta que existan.
- B6 Cobro por dotación Pro en `precioPorTrabajadorCLP: 0`
- B7 Renovación automática inexistente

---

## Cerrado

### Arreglado el 2026-09-16 en esta pasada de verificación

- [x] **El tablero de Asistencia nunca mostró nada real.** `asistencia/page.tsx:65`
      cruzaba `resumen.trabajadorId` (id de documento) contra `trabajador.rut`.
      El join no acertaba nunca: toda la obra salía "pendiente", los KPIs de
      presentes/ausentes en cero y las horas extra reales no aparecían. Corregido
      a `t.id`. *(Nivel 1 pendiente: falta `tsc` y prueba en pantalla.)*

### Verificado cerrado — estaba en el backlog como abierto o sin revisar

Todo lo siguiente se levantó en los informes de auditoría y **ya estaba resuelto**
al leer el código real. Queda registrado para no volver a levantarlo.

- [x] `api/v1/finance/invoices` con auth mockeada (`organizationId: 'empresa-mock'`) → usa `verificarSesionStaff` con roles reales
- [x] Portal Ley Karin: formulario que simulaba el envío con `setTimeout` y afirmaba haber enviado la denuncia cifrada a RRHH → ahora deriva al canal oficial de la DT, sin recibir ni almacenar nada
- [x] RRHH Ley Karin: sin bandeja para las denuncias → canal interno real vía `createDenunciaAction`
- [x] `TabRemuneraciones.tsx`: liquidación inventada ($553.553 / $460.500) en la ficha de cada trabajador → lee `listLiquidacionesPorTrabajador` real
- [x] Finanzas Control Center: maqueta con `@/mocks/finance` presentada como "CFO Level" → página honesta de "Próximamente"
- [x] Flujo de caja: nómina proyectada como `sueldoBase * 1.25` → usa `calcularCostoEmpleador` y avisa cuántos trabajadores no tienen sueldo cargado
- [x] `HrAlertsPanel`: `MOCK_ALERTS` / cumpleaños inventados → datos reales
- [x] Hub RRHH: KPIs literales ("142 dotación", "98% presentes") → eliminados
- [x] RRHH Conciliación: maqueta con `DATA_HORAS` y `setTimeout` que fingía guardar → `/api/rrhh/conciliacion` real
- [x] RRHH Vacaciones: maqueta con `DATA_SOLICITUDES` → `listVacaciones` / `actualizarEstadoVacaciones` reales (las solicitudes del portal ahora sí llegan a RRHH)
- [x] RRHH Contratos: "Crear Contrato" era solo un `toast` → `ContratoFormModal` conectado
- [x] Portal: `/portal/historial`, `/portal/solicitudes` y `/portal/mas` eran enlaces muertos (2 de los 4 tabs móviles) → las tres páginas existen
- [x] Portal: `/api/portal/empresa/directorio` no existía y el 404 se disfrazaba de estado vacío → el endpoint existe
- [x] RRHH: 5 páginas placeholder con botón que solo hacía `toast.info` → eliminadas
- [x] `api/integraciones/previred/generate` roto por SDK cliente en ruta de servidor → migrado a repos Admin
- [x] `api/portal/perfil` roto por la misma causa → usa `liquidacionAdminRepository`
- [x] `HRRepository.saveLiquidacion` sobrescribía con `set()` y borraba `pdfStoragePath` / `firmadaEn` de liquidaciones ya firmadas → ahora lanza si la liquidación está cerrada

### Cerrado antes de v0.10.0 (commit ARCOP, 2026-09-10)

Corrige la atribución de la versión anterior de este backlog, que los listaba
dentro de v0.10.0.

- [x] `api/auth/claims`: un trabajador podía autoelevarse a `owner` / `SUPER_ADMIN` enviando `organizationId: "org_<su-uid>"` → rechaza `decoded.portal === true` (`route.ts:64`)
- [x] `proxy.ts`: un token de portal pasaba el guard de `/dashboard/**` → lee los claims y redirige a `/portal`

### Cerrado en v0.10.0 (commit `1e4a4b4`, tag `v0.10.0`, 2026-09-16)

- [x] UTM hardcodeada en 66.000 → cron diario real (mindicador.cl)
- [x] UF de hoy aplicada a períodos pasados → 7 puntos de cálculo corregidos al período
- [x] `addDoc` en vez de `updateDoc` en `configuracion/parametros` (los datos se perdían)
- [x] Tramo superior del impuesto único (Art. 43 LIR) mal aplicado
- [x] `configuracion/parametros` no alimentaba ningún cálculo
- [x] Pestaña "Análisis LIA" mostraba texto plantilla como salida de IA → IA real sobre el PDF de bases
- [x] Cron de licitaciones sin autenticación y escribiendo en una colección huérfana → consolidado con `CRON_SECRET`
- [x] Tres bugs de tenancy / escalada: `actions/licitaciones.ts`, `actions/cphsActions.ts`, `api/org/invite`
- [x] `itemizadoService` borraba el avance físico registrado
- [x] Catálogo F30 (general) vs F30-1 (por obra) separados

### Infraestructura, 2026-09-16 (no son código de v0.10.0)

- [x] `CRON_SECRET` ausente en Vercel — los crons habrían devuelto 401 en silencio para siempre → inyectado en producción
- [x] Reglas de Firestore nunca desplegadas (`git push` a Vercel no toca Firebase) → `firebase deploy --only firestore:rules`

---

## Correcciones a la versión anterior de este documento

1. **C1 apuntaba a un archivo inexistente** (`api/portal/asistencia/marcar/route.ts`) y describía como abierto el marcaje entre organizaciones, que ya está cerrado. Corregido arriba.
2. **C2 acusaba a `api/rrhh/vencimientos` de no verificar tenancy.** El propio informe de Capital Humano lo lista entre los aciertos: toma `organizationId` del claim JWT e ignora el body. Ítem retirado.
3. **`api/auth/claims` y `proxy.ts` estaban atribuidos a v0.10.0.** Se cerraron el 10-sep con el commit de ARCOP. Reubicados.
4. **F2, F3 y F4 estaban marcados "Sin revisar".** Ya se leyeron los tres informes completos (28k + 27k + 26k caracteres) y se contrastaron contra el código. Marcas retiradas; sus hallazgos vivos están repartidos en las secciones de arriba.

---

## Protocolo de escritura

Acordado 2026-09-16 para evitar deriva entre escritores.

1. **`C:\Estudios MVP` es la única fuente de verdad.** Ninguna copia en la nube es un escritor válido, ni una referencia de lectura confiable: la copia en la nube de la sesión de Claude quedó desactualizada y por eso los informes de auditoría describen un estado que ya no existe.
2. **`git status` antes de empezar cualquier batch.** Si hay archivos modificados ajenos a la tarea, detener y reconciliar. El commit de v0.10.0 llevó 94 archivos cuando el trabajo planificado eran 40.
3. **Working tree limpio al iniciar.** Commit o stash antes de empezar.
4. **Al cerrar un ítem:** marcar `[x]`, anotar versión y fecha, agregar entrada en `CHANGELOG.md`.
5. **Declarar siempre el nivel de verificación** (1 compila / 2 funciona). No presentar "compila" como "funciona".
6. **Un hallazgo de auditoría no es un hecho hasta releer el archivo.** Los informes envejecen más rápido que el código.

## Próxima prioridad recomendada

1. **C1** — determinar qué cliente usa `qr_scan` y cerrarlo. Afecta datos que terminan en liquidaciones.
2. **M6 + M7** — la integración RRHH↔Finanzas es el hueco funcional más grande que queda: el sueldo no llega a Tesorería y el costo de mano de obra no llega a la obra.
3. **AR2** — background workers, que bloquea licitaciones con bases grandes.
4. **A1** — PITR, que es una acción de consola de cinco minutos y hoy no hay red de seguridad ante un borrado masivo.
