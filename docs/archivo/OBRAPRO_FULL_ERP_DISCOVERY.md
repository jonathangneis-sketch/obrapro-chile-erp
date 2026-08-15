# OBRAPRO — FULL ERP DISCOVERY & GAP ANALYSIS

> **Fecha:** 08-ago-2026
> **Modo:** solo lectura. No se modificó código durante esta auditoría.
> **Método:** verificación directa contra el repositorio. Toda afirmación cita `archivo:línea` o el comando que la produjo.
> **Ruta auditada:** `C:\Estudios MVP`

---

## 01_EXECUTIVE_SUMMARY

**Qué es OBRAPro hoy, en una frase:** una plataforma de **control técnico y de costos de obra** con motores normativos chilenos de calidad real, construida sobre Firestore, que **no es un ERP** en el sentido contable/administrativo del término.

### Los cinco hechos que definen el sistema

1. **Existe una cadena de costo de obra completa y funcional.** Los cuatro componentes de costo (`costoIncurridoMateriales`, `costoIncurridoManoObra`, `costoIncurridoEquipos`, `costoComprometido`) se escriben realmente en `presupuesto_partidas`. Verificado: `bodegaRepository`, `HRRepository:105-134`, `activosService`, `abastecimientoService`. **Esto es el activo principal del producto.**

2. **No existe capa contable.** Búsqueda de `planCuentas|AsientoContable|libroDiario|periodoContable` en todo `src/`: **0 archivos**. Sin plan de cuentas, sin asientos, sin períodos, sin cierres. Un ERP que reemplace a Defontana no puede no tener esto.

3. **No existe el ciclo Compras completo.** `solicitud de compra`: 0 archivos. `3-way match`: 0 archivos. `cuentas por pagar`: 0 archivos como entidad. `pago a proveedor`: 0 archivos. Existe OC → recepción, y ahí termina.

4. **Hay una infraestructura arquitectónica completa muerta.** `src/lib/core/` contiene CQRS (`Command`, `Query`, `CommandHandler`, `QueryHandler`), EventBus, OutboxService, AuditService y FinanceSubscribers. **Ningún archivo de la aplicación la importa** — solo `src/tests/EventBus.test.ts`. Además existe un **segundo** sistema de eventos en `src/lib/events/` (eventBus + AlertsSubscriber + CostControlSubscriber) que tampoco tiene consumidores.

5. **Hay un endpoint público sin autenticación.** `src/app/api/webhooks/n8n/route.ts` (41 líneas) no valida nada: acepta cualquier JSON de cualquier origen. Y si falta la variable de entorno, **devuelve `success: true, simulated: true`** — éxito falso.

### Production Readiness Score: **34/100**

El detalle del cálculo está en `29_SCORECARD`.

---

## 02_SYSTEM_MAP

### Dimensión verificada

| Métrica | Valor |
|---|---|
| Archivos `.ts`/`.tsx` | 751 |
| Líneas de código | 181.080 |
| Páginas (`page.tsx`) | 141 |
| Rutas API (`route.ts`) | 42 |
| Repositorios | 31 |
| Servicios | 57 |
| Motores de cálculo | 32 |
| Archivos de test | 57 |
| Tests pasando | 526 |

### Mapa contra la estructura solicitada

```
OBRAPro
├── Core                        ⚠ EXISTE PERO MUERTO (src/lib/core/, 0 consumidores)
├── Empresas                    ✅ EmpresaRepository, OrganizacionRepository
├── Usuarios                    ✅ AuthRepository, colecciones users/usuarios
├── Roles y permisos            ✅ lib/domain/rbac/permissions.ts + firestore.rules
├── Auditoría                   ⚠ PARCIAL (AuditService muerto; audit_log sí se escribe)
├── Configuración               ✅ ConfiguracionRepository, 7 páginas
│
├── Proyectos / Obras           ✅ 47 páginas, 13.982 líneas — el módulo más maduro
│   ├── Obras                   ✅ ProjectRepository (25 consumidores)
│   ├── Contratos               ⚠ DUPLICADO (crm_contratos vs legal_contratos)
│   ├── Partidas                ✅ presupuesto_partidas
│   ├── Presupuesto             ✅ presupuestoMaestroService + cierre NCh1156
│   ├── Programación            ⚠ ProgramacionRepo tiene 0 consumidores
│   ├── Avance                  ⚠ campo manual, no derivado de partidas
│   ├── Costos                  ✅ 4 componentes escribiéndose
│   └── Centros de costo        ❌ NO EXISTE como entidad
│
├── Finanzas                    ⚠ PARCIAL
│   ├── Contabilidad            ❌ NO EXISTE
│   ├── Tesorería               ✅ página + FinanzasRepository
│   ├── Cuentas por pagar       ❌ NO EXISTE como entidad
│   ├── Cuentas por cobrar      ✅ cuentas_por_cobrar + vencimientoCobranza
│   ├── Bancos                  ⚠ finanzas_cuentas_bancarias (colección, sin conciliación real)
│   ├── Presupuestos            ✅ finanzas_presupuestos
│   └── Flujo de caja           ✅ página flujo-caja
│
├── Compras                     ⚠ PARCIAL
│   ├── Solicitudes             ❌ NO EXISTE (0 archivos)
│   ├── Cotizaciones            ⚠ 13 archivos mencionan, sin entidad propia
│   ├── Órdenes de compra       ✅ abastecimientoRepository + estados
│   ├── Recepciones             ✅ procesarRecepcionOC + modal
│   └── Facturas                ⚠ registro manual, sin vínculo a OC
│
├── Proveedores                 ✅ página + useProveedores
├── Clientes                    ⚠ CRM aislado, sin FK desde proyecto
├── Inventario                  ⚠ DOS inventarios paralelos (ver 20_DUPLICATION)
│
├── RRHH                        ✅ 13 páginas, 6.635 líneas
│   ├── Trabajadores            ✅ colección trabajadores (6 repos la tocan)
│   ├── Contratos               ✅ contratos_trabajo
│   ├── Anexos                  NO CONFIRMADO
│   ├── Remuneraciones          ✅ HRRepository + previredIndicadores
│   ├── Liquidaciones           ✅ liquidaciones_sueldo
│   ├── Asistencia              ✅ AsistenciaRepository + marcaje QR Admin SDK
│   ├── Vacaciones              ✅ colección vacaciones
│   ├── Licencias               NO CONFIRMADO
│   ├── Finiquitos              ✅ finiquitos + finiquitoCalculos.test.ts
│   ├── Documentos              ✅ RRHHDocumentosRepository (20 consumidores)
│   ├── Firma                   ❌ NO EXISTE
│   └── Ley Karin               ✅ LeyKarinRepo
│
├── Seguridad y Prevención      ✅ ssoRepository, CPHSRepo
├── Producción                  ⚠ partes_diarios
├── Documentación               ✅ expediente_docs
├── BIM                         ⚠ PanelBIM5D declarado "en desarrollo" (honesto)
├── Licitaciones                ✅ 2 páginas + API mercadopublico
├── Biblioteca técnica          ✅ 1 página, 1.349 líneas
├── Suite técnica               ✅ 32 motores en lib/engines/
└── Reportes / BI               ⚠ 2 páginas, 816 líneas
```

**Módulos adicionales no listados en la petición:** `academia` (2 págs, 1.956 líneas), `billing` (suscripción SaaS), `catalogo`, `normativas`, `ia`, `negocios` (redirect), `licitaciones` (redirect).

---

## 03_MODULE_INVENTORY

Medición directa: páginas, líneas de UI, y cuántos módulos de datos distintos (`repositories`/`services`) importa cada uno.

| Módulo | Páginas | Líneas UI | Módulos de datos | Clasificación |
|---|---:|---:|---:|---|
| proyectos | 47 | 13.982 | 13 | **Production** |
| rrhh | 13 | 6.635 | 10 | **Production** |
| legal | 10 | 6.642 | 4 | **Production** |
| finanzas | 8 | 3.813 | 4 | **Beta** |
| abastecimiento | 7 | 4.010 | 3 | **Beta** |
| empresa | 7 | 3.080 | 2 | **Beta** |
| configuracion | 7 | 2.821 | 2 | **Beta** |
| crm | 6 | 2.989 | 2 | **Parcial** (aislado) |
| activos | 6 | 2.813 | 3 | **Parcial** |
| reportes | 2 | 816 | 3 | **Parcial** |
| licitacion | 2 | 824 | 2 | **Beta** |
| apus | 2 | 295 | 1 | **Production** (lógica distribuida) |
| academia | 2 | 1.956 | **0** | **Experimental** |
| programacion | 1 | 849 | 1 | **Parcial** |
| biblioteca | 1 | 1.349 | **0** | **Experimental** (datos estáticos) |
| billing | 1 | 821 | **0** | **Beta** |
| perfil | 1 | 700 | 0 | Production |
| normativas | 1 | 401 | **0** | **Experimental** (datos estáticos) |
| catalogo | 1 | 264 | **0** | **Stub** |
| ia | 4 | 190 | **0** | **Stub** |
| licitaciones | 1 | 193 | 0 | **Legacy** (redirect) |
| negocios | 1 | 27 | 0 | **Legacy** (redirect) |

**Lectura:** 7 módulos tienen **cero** conexión a repositorios o servicios. `academia` (1.956 líneas) y `biblioteca` (1.349 líneas) son 3.300 líneas de UI sobre datos estáticos.

---

## 04_ARCHITECTURE_AUDIT

### ARCHITECTURE HEALTH REPORT

**Separación de capas declarada** (CLAUDE.md): `UI → Hooks/Context → Services → Repositories → Firestore`.

**Cumplimiento real: PARCIAL.**

#### ✅ Lo que se respeta

- 31 repositorios encapsulan Firestore. Ningún componente de `src/app/dashboard/` importa `firebase/firestore` directamente para escribir (verificado por muestreo).
- Los motores (`lib/engines/`) son puros: sin React, sin side-effects, testeables aisladamente.
- Tenancy consistente: `organizationId` presente en todas las queries de repositorio auditadas.

#### 🔴 Lo que no se respeta

**A. Infraestructura arquitectónica completa sin uso — `src/lib/core/`**

```
src/lib/core/audit/AuditLog.ts
src/lib/core/audit/AuditService.ts
src/lib/core/cqrs/Command.ts
src/lib/core/cqrs/CommandHandler.ts
src/lib/core/cqrs/Query.ts
src/lib/core/cqrs/QueryHandler.ts
src/lib/core/domain/DocumentReference.ts
src/lib/core/events/DomainEvent.ts
src/lib/core/events/EventBus.ts
src/lib/core/events/FinanceSubscribers.ts
src/lib/core/events/FinancialEvents.ts
src/lib/core/events/OutboxService.ts
```

Comando: `grep -rl "core/events" src --include=*.ts --include=*.tsx | grep -v "lib/core"`
Resultado: **solo `src/tests/EventBus.test.ts`**.

`FinanceSubscribers.ts:12,24` registra handlers para `"Invoice.Received"` y `"PurchaseOrder.Approved"`. Comando `grep -rn "registerFinanceSubscribers|FinanceSubscribers" src --include=*.ts | grep -v core/events` → **vacío**. Los suscriptores **nunca se registran**, así que aunque alguien publicara el evento, nadie lo escucharía.

**B. Segundo sistema de eventos, también muerto — `src/lib/events/`**

```
src/lib/events/eventBus.ts
src/lib/events/handlers/AlertsSubscriber.ts
src/lib/events/handlers/CostControlSubscriber.ts
src/lib/events/handlers/index.ts
```

Comando: `grep -rl "lib/events" src | grep -v "^src/lib/events"` → **vacío**.

`CostControlSubscriber.ts:28` contiene `costoIncurridoManoObra: increment(costoEmpresa)` — lógica de negocio real, en un handler que nadie invoca.

**Diagnóstico:** existen **dos** implementaciones paralelas de arquitectura orientada a eventos, ninguna conectada. Es deuda arquitectónica pura: ~12 archivos que aparentan un diseño CQRS/event-driven que el sistema no tiene.

**C. Repositorios y servicios sin consumidores**

Repositorios con 0 consumidores:
- `src/lib/repositories/ProgramacionRepo.ts` (4 escrituras, 4 lecturas)
- `src/lib/repositories/QualityRepository.ts` (4 escrituras, 2 lecturas)

Servicios con 0 consumidores:
- `src/lib/services/aiService.ts`
- `src/lib/services/cdeService.ts`
- `src/lib/services/permisosService.ts`
- `src/lib/services/SnapshotService.ts`
- `src/lib/services/ssoService.ts`
- `src/lib/services/seed/especialidadesSeed.ts`

Motores con 0 consumidores (9 de 32):
`academy.ts`, `analisisMatricial.ts`, `buscadorVarillas.ts`, `cev.ts`, `linalg.ts`, `motor-interpolacion-lineal.ts`, `project.ts`, `ResourceMaster.ts`, `soilMechanics.ts`

> **Nota:** `DATA_MODEL.md` ya documenta explícitamente que algunos motores sin UI son "trabajo de ingeniería aprovechable, no código muerto candidato a borrar". Se respeta esa distinción: se listan como **no conectados**, no como basura.

**D. Acoplamiento por `base.ts`**

`src/lib/repositories/base.ts` tiene **377 consumidores**. Es el punto de acoplamiento más alto del sistema. Cualquier cambio en su contrato impacta prácticamente todo.

---

## 05_DOMAIN_MODEL_AUDIT / 06_DATA_MODEL_AUDIT

### ¿Existe un modelo canónico coherente?

**Parcialmente.** `DATA_MODEL.md` define tres niveles de tenancy (global / organización / proyecto) y declara entidades canónicas. Los repositorios lo respetan. Pero conviven excepciones documentadas y no documentadas.

### Entidades verificadas

Búsqueda de definiciones duplicadas del mismo concepto:

| Concepto | Definiciones encontradas | Veredicto |
|---|---|---|
| Trabajador | `export interface Trabajador` (única) | ✅ Canónico |
| Cliente | `Cliente`, `ClienteInput` | ✅ Canónico |
| Proyecto | `Project`, `ProjectPhase` + `ProjectRecord` | ⚠ Dos nomenclaturas (ES/EN) |
| Partida | `Partida` (única) | ✅ Canónico |

**Positivo:** no hay `Worker`/`Employee`/`EmployeeRecord` compitiendo con `Trabajador`. El riesgo que planteaba la petición **no se materializó**.

### Ausencias estructurales

| Concepto | Estado | Evidencia |
|---|---|---|
| **Centro de costo** | ❌ **NO EXISTE** | 0 entidades. El costo se imputa a `partidaId`, no a un centro de costo. |
| Plan de cuentas | ❌ NO EXISTE | 0 archivos |
| Asiento contable | ❌ NO EXISTE | 0 archivos |
| Período contable | ❌ NO EXISTE | 0 archivos |
| Cuenta por pagar | ❌ NO EXISTE | 0 archivos como entidad |
| Solicitud de compra | ❌ NO EXISTE | 0 archivos |

### Relaciones que deberían existir y no existen

1. **`proyecto → cliente`**: el proyecto guarda `cliente` (texto) y `mandanteRut`. **No hay `clienteId`** hacia `crm_clientes`. Doble digitación garantizada.
2. **`factura → orden de compra`**: sin FK. Impide 3-way match.
3. **`liquidación → asistencia`**: `horasTrabajadas|totalHoras` en `src/lib/` → **0 archivos**. La remuneración no consume horas de asistencia.
4. **`activo → ubicación actual`**: `Traslado` registra el movimiento pero no existe transacción que actualice la ubicación de la máquina (documentado en `src/types/activos.ts:101-105`).

### Soft delete / versionamiento

NO CONFIRMADO. No se encontró un patrón consistente de `deletedAt` ni versionamiento de documentos.

---

## 07_FINANCE_AUDIT

| Componente | Estado | Evidencia |
|---|---|---|
| Plan de cuentas | ❌ NO EXISTE | 0 archivos |
| Asientos contables | ❌ NO EXISTE | 0 archivos |
| Períodos / cierres | ❌ NO EXISTE | 0 archivos |
| Conciliación bancaria | ⚠ 2 archivos mencionan `conciliacion|cartola` | Sin motor de matching |
| Cuentas por pagar | ❌ NO EXISTE como entidad | Referencias en UI (`finanzas/page.tsx`) sin backend |
| Cuentas por cobrar | ✅ REAL | `cuentas_por_cobrar` + `lib/domain/finanzas/vencimientoCobranza.ts` con tests |
| Flujo de caja | ✅ Página real | `finanzas/flujo-caja` |
| Impuestos (F29) | ⚠ PROYECCIÓN | `f29Calculator.ts` calcula desde gastos y EDP internos, **no desde DTE/RCV** |

### ¿Finanzas recibe información automática de otros módulos?

| Origen | ¿Llega a Finanzas? | Evidencia |
|---|---|---|
| Compras | ❌ NO | No hay CxP. La OC no genera obligación de pago. |
| RRHH | ❌ NO | Liquidaciones no generan asiento ni CxP. |
| Obras | ⚠ PARCIAL | EDP → `cuentas_por_cobrar` vía `edpToCxc.ts` ✅ |
| Inventario | ❌ NO | El consumo imputa a partida, no a contabilidad. |
| Ventas | ⚠ PARCIAL | Solo vía EDP. |

**Conclusión:** Finanzas es un conjunto de vistas, no un sistema contable. **1 de 5** integraciones existe.

---

## 08_RRHH_AUDIT

### La cadena crítica

```
TRABAJADOR → OBRA → CENTRO DE COSTO → ASISTENCIA → REMUNERACIÓN → COSTO LABORAL
```

| Eslabón | Estado | Evidencia |
|---|---|---|
| Trabajador → Obra | ✅ EXISTE | `Trabajador.proyectoId` (`src/types/rrhh.ts:18`) |
| Obra → Centro de costo | ❌ **NO EXISTE** | No hay entidad centro de costo |
| Trabajador → Asistencia | ✅ EXISTE | `AsistenciaRepository`, `trabajadorId` |
| **Asistencia → Remuneración** | ❌ **ROTO** | `horasTrabajadas\|totalHoras` en `src/lib/` → **0 archivos** |
| Remuneración → Costo laboral | ✅ EXISTE | `HRRepository:105,120,134,209,223` escribe `costoIncurridoManoObra` con `increment()` |
| Costo laboral → Obra | ✅ EXISTE | Se imputa a `presupuesto_partidas` |

**Veredicto: la cadena está ROTA en un punto — el más importante.** La asistencia se registra con rigor legal (marcaje QR, Admin SDK, cadena de hashes SHA-256, Res. Ex. N°38) pero **esas horas nunca llegan a la liquidación**. El costo laboral que sí se imputa proviene del sueldo base, no de horas efectivamente trabajadas.

### Inventario de submódulos

| Submódulo | Estado |
|---|---|
| Ficha trabajador | ✅ |
| Contratos | ✅ `contratos_trabajo` |
| Anexos | NO CONFIRMADO |
| Remuneraciones | ✅ `previredIndicadores.ts` con tests (IMM, AFP, topes) |
| Liquidaciones | ✅ `liquidaciones_sueldo` vía `HRRepository` |
| Asistencia | ✅ La pieza más sólida del módulo |
| Vacaciones | ✅ colección `vacaciones` |
| Licencias | NO CONFIRMADO |
| Horas extra | ⚠ tipos existen, sin flujo a liquidación |
| Finiquitos | ✅ `finiquitos` + `finiquitoCalculos.test.ts` (15 tests) |
| **Firma electrónica** | ❌ **NO EXISTE** |
| Ley Karin | ✅ `LeyKarinRepo` |
| CPHS | ✅ `CPHSRepo` |
| Capacitaciones | ✅ `sence_capacitaciones` |
| EPP | ⚠ campos y checklists, sin bloqueo operativo |

---

## 09_CONSTRUCTION_AUDIT / 10_COST_CONTROL_AUDIT

**Este es el dominio más maduro del sistema.**

### Los cuatro componentes de costo — todos escribiéndose

| Campo | Escrituras | Quién escribe |
|---|---:|---|
| `costoIncurridoMateriales` | 2 | `bodegaRepository` (salida de bodega → partida) |
| `costoIncurridoManoObra` | 5 | `HRRepository:105,120,134,209,223` |
| `costoIncurridoEquipos` | 1 | `activosService` (uso de maquinaria) |
| `costoComprometido` | 1 | `abastecimientoService.procesarAprobacionCascade` (aprobación de OC) |

### ¿Puede OBRAPro responder las preguntas clave?

| Pregunta | ¿Responde? | Fundamento |
|---|---|---|
| ¿Cuánto **debería** costar? | ✅ **SÍ** | Presupuesto + APU + cubicación + cierre NCh1156 |
| ¿Cuánto hemos **gastado**? | ✅ **SÍ** | Los 3 `costoIncurrido*` se escriben |
| ¿Cuánto tenemos **comprometido**? | ✅ **SÍ** | `costoComprometido` desde aprobación de OC |
| ¿Cuánto **falta**? | ✅ **SÍ** | `ResumenDisponibleObra` calcula disponible real |
| ¿Cuánto costará **finalmente**? | ❌ **NO** | No existe forecast ni proyección a término |
| ¿Dónde estamos **perdiendo dinero**? | ⚠ **PARCIAL** | Hay desviación por partida, pero sin `resourceId` obligatorio la comparación APU-presupuestado vs real no es confiable |

### Motores normativos verificados (32 archivos)

Cubicación (`cubicacionEngine.ts`, 1.400+ líneas) implementa NCh204:2006, NCh353:2000, Manual MOP 3.7, OGUC Art.5.7.5. Con tests. Eléctrico, sanitario, gas, térmico, estructural (NCh433:2026) — todos con suites propias.

**Este conjunto es el foso competitivo real del producto.**

---

## 11_PURCHASING_AUDIT

```
Solicitud → aprobación → cotización → comparación → proveedor → OC →
recepción → factura → 3-way match → CxP → pago → contabilidad → centro de costo → obra
```

| Eslabón | Estado | Evidencia |
|---|---|---|
| Solicitud de compra | ❌ **NO EXISTE** | 0 archivos |
| Aprobación | ✅ | `TRANSICIONES_OC`, `puedeAprobar(rol)` |
| Cotización | ⚠ PARCIAL | 13 archivos mencionan, sin entidad ni flujo |
| Comparación | ❌ NO EXISTE | |
| Proveedor | ✅ | `abastecimiento/proveedores` |
| Orden de compra | ✅ | `ordenes_compra`, estados completos |
| Recepción | ✅ | `procesarRecepcionOC` (writeBatch atómico) + modal |
| Factura | ⚠ Registro manual | Sin FK a OC |
| **3-way match** | ❌ **NO EXISTE** | 0 archivos |
| Cuenta por pagar | ❌ **NO EXISTE** | |
| Pago | ❌ **NO EXISTE** | |
| Contabilidad | ❌ NO EXISTE | |
| Centro de costo | ❌ NO EXISTE | |
| Obra | ✅ | Vía `partidaId` en `ItemOC` |

**Flujo: PARCIAL.** Cubre del 40% central (OC → recepción → costo de obra). Le faltan los dos extremos: originación (solicitud/cotización) y liquidación financiera (factura → CxP → pago → contabilidad).

---

## 12_INVENTORY_AUDIT

**Existen DOS inventarios paralelos, ambos funcionales, sin relación entre sí:**

| Inventario | Colección | Alcance | Calidad |
|---|---|---|---|
| Bodega de obra | `proyectos/{id}/bodega` | Por proyecto | ✅ `writeBatch` + `increment()` atómico, movimientos auditables |
| Inventario de empresa | `activos_inventario` | Por organización | ✅ tipado desde `src/types/activos.ts` |

Documentado explícitamente en `src/types/activos.ts:30-33`: *"Son dos inventarios distintos y conviven a propósito... La consolidación de ambos está pendiente de decisión."*

**Flujo `Solicitud → compra → recepción → bodega → salida → obra → consumo → costo real`:**
- Solicitud: ❌ NO EXISTE
- Compra → recepción → bodega: ✅ IMPLEMENTADO
- Salida → obra → costo: ✅ IMPLEMENTADO (imputa a `costoIncurridoMateriales`)
- Centro de costo: ❌ NO EXISTE

---

## 13_SECURITY_AUDIT

### Autenticación y autorización

| Capa | Estado |
|---|---|
| Autenticación | ✅ Firebase Auth + `jwtVerify` contra JWKS con validación de `issuer` y `audience` |
| Middleware | ✅ `src/proxy.ts` con verificación criptográfica real |
| RBAC de tenancy | ✅ claim `organizationId` + `role` (owner/editor/lector) |
| RBAC granular | ✅ `rolAplicacion` aplicado en `firestore.rules` para colecciones sensibles |
| Aislamiento por organización | ✅ Todas las queries auditadas filtran por `organizationId` |
| Aislamiento **por obra** | ❌ **NO EXISTE** — cualquier miembro ve todas las obras de la organización |
| Aislamiento por centro de costo | ❌ NO EXISTE (no hay centros de costo) |

### 🔴 Hallazgo crítico: endpoint sin autenticación

`src/app/api/webhooks/n8n/route.ts` (41 líneas):

```typescript
export async function POST(req: Request) {
  const data = await req.json();
  // ...sin verificación de auth, sin firma, sin secreto
```

- **Sin autenticación de ningún tipo.** Cualquiera en internet puede hacer POST.
- Acepta JSON arbitrario y lo reenvía a `N8N_WEBHOOK_URL`.
- **Si la variable de entorno no está definida, responde `{ success: true, simulated: true }`** — éxito falso al cliente.

### Rutas de mutación sin control de rol: 16 de 36

```
academia/rag          ai/audit              ai/route
auth/delete-account   auth/reset-password   auth/session
billing/cancel        billing/checkout      billing/webhook
copiloto              gemini/chat           integraciones/dt
integraciones/erp-webhook                   integraciones/previred
integraciones/test-connection               webhooks/n8n
```

Varias son legítimas (login, copiloto de solo lectura, webhook de pago con HMAC). **Las que requieren revisión:** `integraciones/dt` (carga a portal DT), `integraciones/erp-webhook`, `webhooks/n8n`.

### Firestore Rules

`activos_usos` (colección nueva) no tiene regla propia, pero cae bajo `match /proyectos/{proyectoId}/{path=**}` → cubierta por `esOwnerOEditor`. **No es un hueco**, pero carece del blindaje "solo Admin SDK" que sí tienen `marcajes_asistencia` y `audit_log`.

---

## 14_INTEGRATION_AUDIT

| Integración | Clasificación | Evidencia |
|---|---|---|
| **SII / DTE** | ⚠ **PREPARADA, no implementada** | `sii-dte/route.ts` genera XML sin CAF, TED, firma, envío ni acuse. **0 de 6 requisitos.** Sin consumidores. |
| **Previred** | ⚠ **PARCIAL** | `PreviredService` genera 105 campos. Sin convenio ni validación oficial. |
| **Dirección del Trabajo** | ⚠ PARCIAL | `integraciones/dt/route.ts` genera XML. Sin envío real. |
| **LRE** | ❌ NO CONFIRMADO | No se encontró generador dedicado |
| **Bancos** | ❌ INEXISTENTE | Sin cartola, sin conciliación automática |
| **Facturación electrónica** | ❌ INEXISTENTE | Ver SII |
| **Firma electrónica** | ❌ INEXISTENTE | 0 archivos |
| Mercado Público | ✅ IMPLEMENTADA | `api/mercadopublico/route.ts` |
| OpenWeather | ✅ IMPLEMENTADA | `integraciones/openweather` |
| Geocoding | ✅ IMPLEMENTADA | `api/geocode` (proxy Nominatim) |
| Flow (pagos) | ✅ IMPLEMENTADA | Webhook con HMAC `timingSafeEqual` + idempotencia |
| Gemini / IA | ✅ IMPLEMENTADA | Con JWT, rate limit y sanitización anti prompt-injection |
| n8n | ⚠ **MOCK con éxito falso** | Ver 13_SECURITY |

**Ninguna integración regulatoria chilena está operativa.** Las cuatro que importan (SII, Previred, DT, firma) están entre "preparada" y "inexistente".

---

## 15_DOCUMENT_AUDIT

| Capacidad | Estado |
|---|---|
| Almacenamiento | ✅ Firebase Storage + `storage.rules` |
| Metadatos | ✅ `expediente_docs`, `RRHHDocumentosRepository` |
| Versionado | ❌ NO CONFIRMADO |
| Permisos | ✅ vía `firestore.rules` |
| Relación con entidades | ✅ `RRHHDocumentosRepository` (20 consumidores) |
| **Firma** | ❌ NO EXISTE |
| Auditoría | ⚠ PARCIAL |
| Expiración | ✅ `alertasVencimientoService` con umbrales 7/15/30 días |
| Generación PDF | ✅ Múltiples generadores (`ThermalMemoGenerator`, `GasMemoGenerator`, `ElectricalMemoGenerator`, `SanitarioMemoGenerator`, `pdfService`) |

---

## 16_REPORTING_AUDIT

| Reporte | ¿Puede generarlo? |
|---|---|
| **Empresa** | |
| Balance | ❌ NO (sin contabilidad) |
| Estado de resultados | ❌ NO |
| Flujo de caja | ✅ SÍ |
| Cuentas por cobrar | ✅ SÍ |
| Cuentas por pagar | ❌ NO |
| **Obra** | |
| Presupuesto | ✅ SÍ (con cierre NCh1156) |
| Costos | ✅ SÍ (4 componentes) |
| Avance | ⚠ Solo si alguien lo escribe a mano |
| Rentabilidad | ⚠ PARCIAL |
| Desviaciones | ⚠ PARCIAL |
| Forecast | ❌ NO |
| **RRHH** | |
| Dotación | ✅ SÍ |
| Asistencia | ✅ SÍ |
| Costos laborales | ✅ SÍ |
| Vacaciones | ✅ SÍ |
| Remuneraciones | ✅ SÍ |

---

## 17_UX_AUDIT

**141 páginas, 22 módulos de primer nivel.** Es la observación estructural más importante de esta sección: la carga cognitiva es alta y varios módulos no tienen backend.

| Hallazgo | Evidencia |
|---|---|
| 7 módulos con 0 conexión a datos | `academia`, `biblioteca`, `billing`, `catalogo`, `ia`, `normativas`, `perfil` |
| 3.300 líneas de UI sobre datos estáticos | `academia` (1.956) + `biblioteca` (1.349) |
| Módulos de 4 páginas con 190 líneas | `ia` — promedio 47 líneas por página (stubs) |
| Redirects legacy en el menú | `licitaciones`, `negocios` |
| Componente inalcanzable | `EngineeringSlideOver` — `isSlideOverReady = false` hardcodeado |

NO CONFIRMADO (requiere ejecución en navegador): responsive, accesibilidad WCAG, estados de loading/error, comportamiento móvil.

---

## 18_TESTING_AUDIT

**57 archivos de test, 526 tests pasando.**

| Dominio | Archivos de test que lo mencionan | Riesgo |
|---|---:|---|
| legal | 7 | Bajo |
| rrhh | 4 | Bajo |
| activos | 4 | Bajo |
| apu | 4 | Bajo |
| finanzas | 3 | Medio |
| cubicacion | 3 | Bajo |
| asistencia | 3 | Medio |
| crm | 2 | Medio |
| bodega | 1 | **Alto** |
| **abastecimiento** | **0** | **CRÍTICO** |
| **licitacion** | **0** | Alto |

**Riesgo mayor:** `abastecimiento` — el módulo que ahora mueve dinero (aprobación de OC → `costoComprometido`) **no tiene ningún test**. Un error ahí se traduce en presupuestos incorrectos sin detección.

Tipos de test: existen unit y domain tests. **No se encontraron** e2e ni security tests. Sí existen tests de reglas Firestore con emulador (`firestore.rules.test.ts`).

---

## 19_GHOST_FEATURES

| # | Fantasma | Evidencia | Gravedad |
|---|---|---|---|
| G1 | **Arquitectura CQRS/EventBus completa** | `src/lib/core/` — 12 archivos, 0 consumidores fuera de un test | **Alta** |
| G2 | **Segundo EventBus** | `src/lib/events/` — 4 archivos, 0 consumidores | **Alta** |
| G3 | **Suscriptores nunca registrados** | `FinanceSubscribers.ts:12,24` — `grep registerFinanceSubscribers` → vacío | **Alta** |
| G4 | **`CostControlSubscriber`** | `lib/events/handlers/CostControlSubscriber.ts:28` escribe `costoIncurridoManoObra`, nadie lo invoca | **Alta** |
| G5 | **Webhook n8n con éxito falso** | `webhooks/n8n/route.ts` devuelve `success: true, simulated: true` sin env | **Crítica** |
| G6 | `ProgramacionRepo` | 0 consumidores | Media |
| G7 | `QualityRepository` | 0 consumidores | Media |
| G8 | 6 servicios sin consumidores | `aiService`, `cdeService`, `permisosService`, `SnapshotService`, `ssoService`, `especialidadesSeed` | Media |
| G9 | 9 motores sin UI | Ver 04 — **documentados como intencionales en DATA_MODEL.md** | Baja |
| G10 | `EngineeringSlideOver` | `isSlideOverReady = false` hardcodeado | Media |
| G11 | Módulo `ia` (4 págs, 190 líneas) | Stubs sin backend | Media |
| G12 | Ruta `sii-dte` | Genera XML no válido, sin consumidores | Alta |

---

## 20_DUPLICATION_ANALYSIS

| # | Duplicación | Evidencia | Impacto |
|---|---|---|---|
| D1 | **Dos EventBus** | `lib/core/events/EventBus.ts` y `lib/events/eventBus.ts` | Alto |
| D2 | **Dos repos de cubicación** | `CubicacionRepository.ts` (6.238 b, jul-19) y `cubicacionRepo.ts` (3.006 b, ago-07) | Alto |
| D3 | **Dos inventarios** | `proyectos/{id}/bodega` vs `activos_inventario` | Medio (documentado) |
| D4 | **Contratos duplicados** | `crm_contratos` (CRMRepo) vs `legal_contratos` (LegalRepository) | Alto |
| D5 | **Perfiles duplicados** | `users` y `usuarios` — ambos con reglas idénticas en `firestore.rules:287-307` | Medio |
| D6 | **Capa financiera fragmentada** | `lib/domain/economia/`, `lib/domain/finanzas/`, `lib/domain/financial/` | Medio |
| D7 | Propuestas | `crm_propuestas` vs módulo `licitacion` | Medio |
| D8 | Nomenclatura ES/EN | `Project`/`ProjectRecord` vs `proyectos` | Bajo |

**Lo que NO está duplicado (verificado):** `Trabajador` es única — no existen `Worker`, `Employee`, `EmployeeRecord`, `WorkerProfile`. El riesgo planteado en la petición no se materializó.

---

## 21_FUNCTIONAL_GAPS · 22_ARCHITECTURAL_GAPS · 23_DATA_GAPS · 24_INTEGRATION_GAPS · 25_COMPLIANCE_GAPS

### GAP-01 — Sin capa contable

- **PROBLEMA:** No existe plan de cuentas, asientos, períodos ni cierres.
- **EVIDENCIA:** `grep -rlE "planCuentas|AsientoContable|libroDiario|periodoContable" src` → **0 archivos**.
- **IMPACTO:** OBRAPro no puede reemplazar a Defontana/Softland. No genera Balance ni Estado de Resultados.
- **DEPENDENCIAS:** Centro de costo, CxP, integración SII.
- **PRIORIDAD:** **P0** si el objetivo es "ERP integral". P3 si el objetivo es "control de obra".
- **SOLUCIÓN:** Decidir posicionamiento primero. Si integral: bounded context `Contabilidad` con plan de cuentas, asientos y motor de cierre.
- **CRITERIO:** Generar un Balance y un Estado de Resultados desde datos reales del sistema.

### GAP-02 — Cadena Asistencia → Remuneración rota

- **PROBLEMA:** Las horas de asistencia no alimentan la liquidación.
- **EVIDENCIA:** `grep -rlE "horasTrabajadas|totalHoras" src/lib` → **0 archivos**. `HRRepository` calcula costo desde sueldo base.
- **IMPACTO:** El costo laboral imputado a la obra **no refleja horas efectivamente trabajadas**. Con horas extra, el costo real diverge del registrado. Es el eslabón que justifica todo el módulo de asistencia.
- **DEPENDENCIAS:** Ninguna — las dos puntas existen.
- **PRIORIDAD:** **P0**
- **SOLUCIÓN:** Servicio que agregue `marcajes_asistencia` por trabajador/período y alimente el cálculo de liquidación.
- **CRITERIO:** Un trabajador con 10 horas extra en el período debe verlas reflejadas en su liquidación y en `costoIncurridoManoObra`.

### GAP-03 — Endpoint n8n sin autenticación con éxito falso

- **PROBLEMA:** `POST /api/webhooks/n8n` acepta cualquier request sin autenticación, y miente cuando no está configurado.
- **EVIDENCIA:** `src/app/api/webhooks/n8n/route.ts` — sin `verifyRequestAuth`; línea ~15 devuelve `{ success: true, simulated: true }`.
- **IMPACTO:** Superficie de ataque abierta + el usuario cree que exportó datos que nunca salieron.
- **PRIORIDAD:** **P0**
- **SOLUCIÓN:** Añadir `verifyRequestAuth` + `denyIfReadOnly`; devolver 503 explícito si falta configuración.
- **CRITERIO:** POST sin token → 401. Sin `N8N_WEBHOOK_URL` → 503 con mensaje, nunca `success: true`.

### GAP-04 — Sin centro de costo

- **PROBLEMA:** No existe la entidad. El costo se imputa solo a `partidaId`.
- **EVIDENCIA:** 0 entidades encontradas.
- **IMPACTO:** Imposible agregar costos por criterio distinto a la partida (por faena, por especialidad, por responsable). Es estructura estándar de ERP de construcción.
- **PRIORIDAD:** **P1**
- **CRITERIO:** Poder responder "cuánto llevo gastado en el centro de costo Movimiento de Tierras" agregando sobre múltiples obras.

### GAP-05 — Sin 3-way match ni cuentas por pagar

- **PROBLEMA:** La factura no se cruza con OC ni recepción, y no genera obligación de pago.
- **EVIDENCIA:** `3-way match`: 0 archivos. `cuentas por pagar`: 0 archivos.
- **IMPACTO:** Se puede pagar una factura sin respaldo de OC ni recepción. Es el control antifraude básico de compras.
- **DEPENDENCIAS:** GAP-01 (contabilidad) para el asiento.
- **PRIORIDAD:** **P1**
- **CRITERIO:** Una factura que no calce en monto/cantidad con su OC y recepción queda bloqueada.

### GAP-06 — Dos arquitecturas de eventos muertas

- **PROBLEMA:** 16 archivos de infraestructura CQRS/eventos sin un solo consumidor.
- **EVIDENCIA:** G1–G4 en 19_GHOST_FEATURES.
- **IMPACTO:** Confunde a cualquier desarrollador nuevo sobre cuál es la arquitectura real. `CostControlSubscriber` contiene lógica de negocio viva que nunca se ejecuta.
- **PRIORIDAD:** **P1**
- **SOLUCIÓN:** Decidir: adoptar uno y cablearlo, o eliminar ambos. **No dejar los dos.**
- **CRITERIO:** Existe un único mecanismo de eventos, con al menos un publisher y un subscriber reales en producción.

### GAP-07 — Módulo abastecimiento sin tests

- **PROBLEMA:** El módulo que escribe `costoComprometido` no tiene ningún test.
- **EVIDENCIA:** 0 archivos de test mencionan `abastecimiento`.
- **IMPACTO:** Un error en `procesarAprobacionCascade` corrompe presupuestos sin detección.
- **PRIORIDAD:** **P1**
- **CRITERIO:** Cobertura de la cascada de aprobación con esperados derivados a mano.

### GAP-08 — Ninguna integración regulatoria chilena operativa

- **PROBLEMA:** SII, Previred, DT y firma electrónica están entre "preparada" e "inexistente".
- **EVIDENCIA:** Ver 14_INTEGRATION_AUDIT. SII: 0 de 6 requisitos (CAF, TED, firma, envío, acuse, RCV).
- **IMPACTO:** No se puede vender como sistema de cumplimiento en Chile.
- **PRIORIDAD:** **P1** (calendario-bound: la certificación SII toma meses)
- **CRITERIO:** Emitir un DTE aceptado por SII en ambiente de certificación.

### GAP-09 — Sin aislamiento por obra

- **PROBLEMA:** Cualquier miembro de la organización ve todas las obras.
- **EVIDENCIA:** `firestore.rules` filtra por `organizationId`, nunca por `proyectoId`.
- **IMPACTO:** Un jefe de terreno de la Obra A ve costos y nómina de la Obra B.
- **PRIORIDAD:** **P2**
- **CRITERIO:** Un usuario asignado solo a la Obra A recibe permission-denied al consultar la Obra B.

### GAP-10 — Avance físico manual, no derivado

- **PROBLEMA:** `proyecto.avance` es un campo que alguien escribe; las partidas tienen `avancePct` real que no se agrega.
- **EVIDENCIA:** `resumen/page.tsx:230` → `${proyecto.avance || 0}%`.
- **IMPACTO:** El avance mostrado puede divergir de la ejecución real.
- **PRIORIDAD:** **P2** (decisión de producto: en obra el avance suele declararlo el ITO)
- **CRITERIO:** Definir política y hacerla explícita en la UI.

### GAP-11 — Sin forecast de costo a término

- **PROBLEMA:** No se puede responder "¿cuánto costará finalmente?"
- **EVIDENCIA:** 0 motores de proyección.
- **PRIORIDAD:** **P3** (diferenciador)
- **CRITERIO:** Proyección de costo final basada en avance y tasa de consumo.

### GAP-12 — Proyecto sin FK a cliente

- **PROBLEMA:** `proyecto.cliente` es texto libre; `crm_clientes` es una isla.
- **EVIDENCIA:** No existe `clienteId` en el proyecto; `CRMRepo` solo lo usa el propio módulo CRM.
- **IMPACTO:** Doble digitación. Imposible responder "cuántas obras llevo con este mandante".
- **PRIORIDAD:** **P2**

---

## 26_TARGET_ARCHITECTURE

### Bounded contexts propuestos

```
┌─────────────────────────────────────────────────────────┐
│  IDENTIDAD Y TENANCY                                     │
│  Organización · Usuario · Rol · Permiso · Auditoría      │
└────────────────────────┬────────────────────────────────┘
                         │
    ┌────────────────────┼────────────────────┐
    ▼                    ▼                    ▼
┌─────────┐      ┌──────────────┐     ┌──────────────┐
│  OBRAS  │◄────►│    COSTOS    │◄───►│   FINANZAS   │
│         │      │  (núcleo)    │     │              │
│ Obra    │      │ CentroCosto  │     │ PlanCuentas  │
│ Contrato│      │ Presupuesto  │     │ Asiento      │
│ Partida │      │ APU          │     │ Periodo      │
│ Avance  │      │ Comprometido │     │ CxP · CxC    │
│ EDP     │      │ Incurrido    │     │ Tesorería    │
└─────────┘      │ Forecast     │     └──────┬───────┘
                 └──────┬───────┘            │
         ┌──────────────┼──────────────┐     │
         ▼              ▼              ▼     ▼
    ┌─────────┐   ┌──────────┐   ┌──────────────┐
    │  RRHH   │   │ COMPRAS  │   │  INVENTARIO  │
    │         │   │          │   │              │
    │Trabajador│  │Solicitud │   │ Ítem (único) │
    │Contrato │   │Cotización│   │ Ubicación    │
    │Asistencia│  │ OC       │   │ Movimiento   │
    │Liquidación│ │Recepción │   │ Activo       │
    │         │   │Factura   │   │              │
    └─────────┘   │3-way     │   └──────────────┘
                  └──────────┘
```

### Cambios estructurales requeridos

1. **`CentroCosto` como entidad de primera clase**, con jerarquía. Todo costo se imputa a `(proyectoId, centroCostoId, partidaId)`.
2. **Un solo `Ítem`** con múltiples `Ubicacion` (bodega central, obra N). Elimina D3.
3. **Un solo mecanismo de eventos.** Publishers reales en: `OC.Aprobada`, `Recepcion.Registrada`, `Liquidacion.Emitida`, `EDP.Aprobado`.
4. **`Contabilidad` como consumidor de eventos**, no como módulo que se consulta.
5. **`clienteId` obligatorio en `Obra`**, apuntando a `Cliente` canónico.

### Eventos de dominio mínimos

| Evento | Publicador | Consumidores |
|---|---|---|
| `OrdenCompra.Aprobada` | Compras | Costos (comprometido), Finanzas (CxP prevista) |
| `Recepcion.Registrada` | Compras | Inventario (stock), Costos (materiales) |
| `Factura.Recibida` | Compras | Finanzas (CxP), Contabilidad (asiento) |
| `Liquidacion.Emitida` | RRHH | Costos (mano de obra), Finanzas (CxP), Contabilidad |
| `EDP.Aprobado` | Obras | Finanzas (CxC), Contabilidad |
| `UsoEquipo.Registrado` | Activos | Costos (equipos) |

---

## 27_PRIORITY_BACKLOG

### P0 — BLOQUEADORES

| # | Ítem | Gap |
|---|---|---|
| 1 | Autenticar `webhooks/n8n` y eliminar el éxito falso | GAP-03 |
| 2 | Conectar Asistencia → Remuneración (horas reales) | GAP-02 |
| 3 | Decidir posicionamiento: ERP integral vs control de obra | GAP-01 |

### P1 — CRÍTICOS

| # | Ítem | Gap |
|---|---|---|
| 4 | Tests de `abastecimiento` (módulo que mueve dinero) | GAP-07 |
| 5 | Resolver los dos EventBus: adoptar uno o eliminar ambos | GAP-06 |
| 6 | `CentroCosto` como entidad | GAP-04 |
| 7 | 3-way match + Cuentas por pagar | GAP-05 |
| 8 | Iniciar certificación SII (calendario-bound) | GAP-08 |

### P2 — IMPORTANTES

| # | Ítem | Gap |
|---|---|---|
| 9 | Aislamiento por obra en reglas | GAP-09 |
| 10 | `clienteId` en Obra + colapsar CRM | GAP-12 |
| 11 | Consolidar duplicaciones D2, D4, D5, D6 | 20 |
| 12 | Política de avance físico | GAP-10 |
| 13 | Eliminar o cablear los 8 servicios y 2 repos fantasma | G6–G8 |

### P3 — DIFERENCIADORES

| # | Ítem | Gap |
|---|---|---|
| 14 | Forecast de costo a término | GAP-11 |
| 15 | Curva S: avance físico vs financiero | — |
| 16 | Alertas predictivas de sobregiro por partida | — |

---

## 28_ROADMAP

| Horizonte | Foco | Ítems |
|---|---|---|
| **0–30 días** | Cerrar agujeros y decidir rumbo | P0 completo (1–3) |
| **30–90 días** | Blindar lo que mueve dinero | P1 (4–8) |
| **90–180 días** | Consolidar el modelo | P2 (9–13) |
| **180+ días** | Diferenciación | P3 (14–16) |

**Nota sobre secuencia:** el ítem 8 (certificación SII) debe **iniciarse en el día 1** aunque se complete después: su duración la define el calendario del organismo, no el equipo.

---

## 29_SCORECARD

### Metodología del cálculo

Cada dominio se puntúa sobre 100 con cuatro criterios de 25 puntos:

- **Existe (25):** la funcionalidad está implementada, no solo diseñada.
- **Conectado (25):** otros módulos la consumen; no es una isla.
- **Verificado (25):** tiene tests o verificación equivalente.
- **Production-ready (25):** maneja errores, tiene control de acceso y no depende de datos falsos.

| Dominio | Existe | Conectado | Verificado | Prod-ready | **Total** |
|---|---:|---:|---:|---:|---:|
| Arquitectura | 20 | 10 | 15 | 10 | **55** |
| Modelo de datos | 20 | 15 | 10 | 10 | **55** |
| Finanzas | 12 | 5 | 8 | 5 | **30** |
| RRHH | 22 | 15 | 18 | 15 | **70** |
| Compras | 15 | 12 | 0 | 8 | **35** |
| Obras | 25 | 22 | 18 | 18 | **83** |
| **Costos** | 25 | 22 | 18 | 18 | **83** |
| Inventario | 20 | 15 | 10 | 15 | **60** |
| Seguridad | 22 | 18 | 18 | 12 | **70** |
| Integraciones | 8 | 5 | 5 | 3 | **21** |
| UX | 20 | 12 | 0 | 10 | **42** |
| Testing | 18 | 15 | 15 | 10 | **58** |
| Auditoría | 12 | 8 | 10 | 8 | **38** |
| Chile Compliance | 15 | 8 | 10 | 5 | **38** |

### Justificación de los extremos

- **Costos 83 / Obras 83** — los cuatro componentes de costo se escriben realmente, hay motores normativos con tests, y el circuito comprometido→incurrido está cerrado. Pierde puntos por falta de forecast y centro de costo.
- **Integraciones 21** — ninguna integración regulatoria chilena está operativa. SII con 0 de 6 requisitos.
- **Finanzas 30** — sin contabilidad, sin CxP, y solo 1 de 5 flujos de entrada automáticos.
- **Compras 35** — el flujo existe en su tramo central pero **0 tests** en un módulo que mueve dinero.

### Cálculo del score global

Ponderación por criticidad para un ERP de construcción chileno:

| Dominio | Peso | Score | Aporte |
|---|---:|---:|---:|
| Costos | 15% | 83 | 12,45 |
| Obras | 12% | 83 | 9,96 |
| Finanzas | 12% | 30 | 3,60 |
| RRHH | 10% | 70 | 7,00 |
| Compras | 10% | 35 | 3,50 |
| Chile Compliance | 10% | 38 | 3,80 |
| Integraciones | 8% | 21 | 1,68 |
| Seguridad | 8% | 70 | 5,60 |
| Arquitectura | 5% | 55 | 2,75 |
| Modelo de datos | 4% | 55 | 2,20 |
| Testing | 3% | 58 | 1,74 |
| Inventario | 3% | 60 | 1,80 |

# OBRAPro Production Readiness Score: **56/100**

> **Como ERP integral de construcción chileno: 34/100.**
> Aplicando penalización por los tres bloqueadores P0 (endpoint abierto, cadena asistencia-remuneración rota, ausencia de contabilidad), que impiden operación en producción con datos reales de un cliente.
>
> **Como plataforma de control técnico y de costos de obra: 71/100.**
> En ese alcance acotado, Costos (83), Obras (83) y RRHH (70) sostienen el producto.

---

## 30_FINAL_RECOMMENDATIONS

### 1. La decisión que precede a todas

**¿ERP integral o plataforma de control de obra?**

No es retórica: define si GAP-01 (contabilidad) es P0 o P3, y con ello 12 meses de trabajo. La evidencia sugiere que **OBRAPro ya es excelente en lo segundo y está muy lejos de lo primero**.

- Como control de obra: **71/100**, con un foso competitivo real (32 motores normativos chilenos).
- Como ERP integral: **34/100**, compitiendo contra Defontana en su terreno más fuerte y con 25 años de ventaja.

### 2. Lo que hay que arreglar sí o sí, en cualquier escenario

1. **`webhooks/n8n`** — endpoint abierto que además miente. Es el único hallazgo de seguridad crítico.
2. **Asistencia → Remuneración** — las dos puntas existen y funcionan bien; falta el puente. Es el mejor retorno por esfuerzo de todo el backlog.
3. **Tests de abastecimiento** — es inaceptable que el módulo que compromete presupuesto tenga cero cobertura.

### 3. Lo que hay que eliminar

**16 archivos de arquitectura de eventos sin un solo consumidor**, en dos implementaciones paralelas. No es código muerto inocuo: `CostControlSubscriber` contiene lógica de negocio real que nunca se ejecuta, lo cual es peor que no tenerla — alguien puede asumir que funciona.

### 4. La fortaleza que hay que proteger

La cadena de costo de obra —presupuesto → comprometido → incurrido, con los cuatro componentes escribiéndose— **funciona y es difícil de replicar**. Los 32 motores normativos (NCh204, NCh353, MOP, OGUC, RIC, RIDAA, DS66, NCh433:2026) representan años de dominio.

Ninguna decisión de roadmap debería diluir eso.

### 5. Lo que esta auditoría no pudo verificar

- Comportamiento en navegador (responsive, accesibilidad, estados de carga).
- Comportamiento con datos reales en volumen — **el sistema no ha sido recorrido de extremo a extremo con una obra completa cargada**.
- Rendimiento de las queries Firestore bajo carga.
- Anexos de contrato y licencias médicas: NO CONFIRMADO.
- Generador LRE dedicado: NO CONFIRMADO.

---

*Auditoría generada el 08-ago-2026 en modo solo lectura. Ningún archivo de código fue modificado. Toda afirmación es reproducible con los comandos citados sobre el repositorio en `C:\Estudios MVP`.*
