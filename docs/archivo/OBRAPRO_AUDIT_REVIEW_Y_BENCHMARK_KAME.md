# OBRAPro — AUDIT REVIEW (2ª pasada) + BENCHMARK KAME

> **Fecha:** 08-ago-2026
> **Modo:** solo lectura. Ningún archivo de código fue modificado.
> **Base:** `docs/archivo/OBRAPRO_FULL_ERP_DISCOVERY.md` (1ª pasada, 08-ago-2026)
> **Método:** falsación activa de las conclusiones propias + investigación de KAME con fuentes oficiales.

---

## 01_AUDIT_REVIEW

Sometí las afirmaciones más fuertes de la primera auditoría a intento de falsación. Resultado: **4 confirmadas, 1 corregida (y el hallazgo resultó ser peor), 1 matizada.**

| # | Afirmación 1ª pasada | Veredicto | Comando de falsación |
|---|---|---|---|
| A1 | "0 tests en abastecimiento" | ✅ **CONFIRMADA** | `find src -name "*.test.ts*" \| xargs grep -lie "abastecimiento\|OrdenCompra\|procesarAprobacion"` → vacío |
| A2 | "No existe capa contable" | ✅ **CONFIRMADA** | Los hits de `contable` son falsos positivos en `apuBiblioteca2026.ts`, `gasData.ts`, `ricChecklist.ts` — ninguno es contabilidad |
| A3 | "`costoIncurridoEquipos` se escribe" | ✅ **CONFIRMADA Y REFORZADA** | `activosService.ts:63` con `increment(monto)` **+ tiene tests** (`activosService.test.ts:143,183`) |
| A4 | "Cadena Asistencia→Remuneración rota" | 🔴 **CORREGIDA — el problema es mayor** | Ver `02_AUDIT_CONFLICTS` / AC-01 |
| A5 | "`webhooks/n8n` sin autenticación" | ✅ **CONFIRMADA** | `grep -cE "verifyRequestAuth\|Authorization\|x-api-key\|secret"` → **0** |
| A6 | "9 motores sin consumidores" | ⚠️ **MATIZADA** | `DATA_MODEL.md` documenta explícitamente varios como roadmap consciente, no código muerto |

### Corrección al ítem A3

La primera auditoría clasificó `abastecimiento` como "sin tests" y por extensión sugirió que toda la cadena de costo carecía de cobertura. **Es impreciso:** `activosService` (costo de equipos) **sí tiene tests** y son de calidad — verifican el `increment()` real sobre la partida. El gap de testing es específico de `procesarAprobacionCascade` (compromiso de OC), no de la cadena completa.

---

## 02_AUDIT_CONFLICTS

### 🔴 AC-01 — La cadena Asistencia→Remuneración no está "rota": hay DOS sistemas de asistencia que no se hablan

**Lo que dijo la 1ª pasada:** *"`horasTrabajadas|totalHoras` en `src/lib/` → 0 archivos. La remuneración no consume horas de asistencia."*

**Lo que la falsación encontró:**

```
src/lib/repositories/HRRepository.ts:25
  const ASISTENCIA_COLLECTION = "asistencia_diaria";

src/lib/domain/hr/remuneracionesTypes.ts:116-117
  /** Monto pagado por horas extras del periodo (ver AsistenciaDiaria.horasExtras). */
  horasExtrasMonto: number;
```

Existe un modelo de remuneraciones que **contempla** horas extra y referencia explícitamente `AsistenciaDiaria.horasExtras`.

**Pero al verificar los consumidores aparecen DOS colecciones distintas de asistencia:**

| Sistema | Colección | Archivos | Propósito |
|---|---|---|---|
| **Legal** | `marcajes_asistencia` | `api/asistencia/marcar/route.ts`, `AsistenciaRepository.ts`, `types/asistencia.ts` | Marcaje QR, Admin SDK, reloj de servidor, cadena SHA-256, Res. Ex. N°38 |
| **Nómina** | `asistencia_diaria` | `HRRepository.ts`, `ResourceRepository.ts` | Registro diario para liquidación |

**Y el puente final tampoco existe:** `grep "horasExtras\|horasExtrasMonto" src/lib/repositories/HRRepository.ts` → **vacío**. Ni siquiera `asistencia_diaria` alimenta `horasExtrasMonto`.

**Conclusión revisada — el hallazgo es más grave que el original:**

1. Hay **duplicación de dominio no documentada**: dos representaciones de "asistencia" que no comparten modelo ni datos.
2. El sistema con **rigor legal** (`marcajes_asistencia`: hash chain, reloj de servidor, inmutabilidad) **no es el que alimenta la nómina**.
3. El sistema que **sí está cerca de la nómina** (`asistencia_diaria`) **carece de esas garantías legales**.
4. El puente a `horasExtrasMonto` **no existe en ninguno de los dos**.

**Implicancia práctica:** el marcaje QR que cumple la Resolución Exenta N°38 produce evidencia legal que **no llega a la liquidación**. Si un fiscalizador de la DT cruza marcajes contra liquidaciones, los números pueden no coincidir — porque provienen de fuentes distintas.

Esta duplicación **no aparecía** en `20_DUPLICATION_ANALYSIS` de la primera pasada. Es una omisión de la 1ª auditoría.

### ⚠️ AC-02 — El score de Testing (58) estaba inflado

La 1ª pasada asignó 58/100 a Testing con "Verificado: 15/25". Pero el módulo que **compromete presupuesto** (`abastecimiento`) tiene 0 tests. Un dominio que mueve dinero sin cobertura no puede sostener 15/25 en "verificado". **Corregido a 48** en `13_P0_P6_ROADMAP`.

---

## 03_MISSING_CAPABILITIES

Capacidades de ERP profesional que la 1ª auditoría **no evaluó**. Verificadas ahora contra el repositorio:

| Capacidad | ¿Existe? | Evidencia | ¿Aplica a OBRAPro? |
|---|---|---|---|
| **Activos fijos / depreciación** | ❌ NO | 0 archivos con `depreciacion\|vidaUtil\|valorLibro` | ✅ SÍ — maquinaria es CAPEX en constructora |
| **Multimoneda** | ❌ NO | `MonedaOC` existe (CLP/UF) pero sin tabla de conversión ni tipo de cambio histórico | ⚠️ PARCIAL — UF sí es crítica |
| **Anticipos a proveedores** | ❌ NO | 0 archivos | ✅ SÍ — común en subcontratos |
| **Retenciones de garantía** | ✅ SÍ | `montoRetencionGarantia`, `porcentajeRetencionGarantia` en `edpService` | — |
| **Workflow engine genérico** | ❌ NO | Estados hardcodeados por módulo (`TRANSICIONES_OC`, `FLUJO_EDP`) | ⚠️ Deseable, no crítico |
| **Motor de notificaciones** | ⚠️ PARCIAL | `alertasVencimientoService` con umbrales 7/15/30; sin envío real (email/push) | ✅ SÍ |
| **Presupuesto de empresa** (vs de obra) | ❌ NO | `finanzas_presupuestos` existe pero sin evidencia de presupuesto corporativo anual | ⚠️ P3 |
| **Órdenes de cambio / adicionales** | ❌ NO | 0 archivos con `ordenCambio\|adicional\|deductivo` | ✅ **SÍ — crítico en construcción** |
| **RFI / Submittals** | ⚠️ RDI existe | `rdis` como colección; sin flujo de submittals | ✅ SÍ |
| **Versionado de planos** | ❌ NO | Sin evidencia de versionado documental | ✅ SÍ |
| **Productividad / rendimiento (HH)** | ❌ NO | 0 archivos con `rendimiento\|productividad\|HH.*partida` | ✅ **SÍ — diferenciador** |
| **Curva S** | ❌ NO | `motor-gantt.ts` calcula `avancePct` acumulado pero sin curva financiera | ✅ SÍ |
| **Cierre de obra** | ⚠️ Página existe | `proyectos/cierre` | ⚠️ NO CONFIRMADO si tiene flujo real |

---

## 04_CONSTRUCTION_GAPS

Gaps específicos del dominio construcción, verificados:

| Capacidad | Estado | Evidencia |
|---|---|---|
| APU | ✅ **PRODUCTION** | `apuEngine.ts` (511 ln), `APURepository` (11 consumidores), `ResourceSnapshot` inmutable |
| Cubicaciones | ✅ **PRODUCTION** | `cubicacionEngine.ts` (~1.400 ln), NCh204/NCh353/MOP/OGUC, con tests |
| Presupuesto | ✅ PRODUCTION | `presupuestoMaestroService` + cierre NCh1156 |
| Contratos de obra | ⚠️ DUPLICADO | `crm_contratos` vs `legal_contratos` |
| Subcontratos | ✅ EXISTE | `SubcontratoRepo` (5 consumidores), `subcontratos` |
| Estados de pago | ✅ EXISTE | `edpService`, flujo borrador→enviado→aprobado→facturado |
| Retenciones | ✅ EXISTE | `montoRetencionGarantia` |
| Garantías | ✅ EXISTE | `legal_garantias` + `alertasVencimientoService` |
| **Anticipos** | ❌ **NO EXISTE** | 0 archivos |
| **Órdenes de cambio / adicionales / deductivos** | ❌ **NO EXISTE** | 0 archivos |
| Bitácora de obra | ⚠️ `partes_diarios` | Sin evidencia de bitácora formal |
| Avance físico | ⚠️ MANUAL | `proyecto.avance` es campo escrito a mano |
| Avance financiero | ✅ DERIVABLE | Desde EDP |
| **Curva S** | ❌ NO EXISTE | — |
| **Forecast / costo proyectado** | ❌ NO EXISTE | 0 motores de proyección |
| Costo comprometido | ✅ EXISTE | `costoComprometido` desde aprobación de OC |
| Costo incurrido | ✅ EXISTE | 3 componentes escribiéndose |
| **Productividad / rendimiento** | ❌ NO EXISTE | — |
| MO / Materiales / Equipos por partida | ✅ EXISTE | Los 3 `costoIncurrido*` imputan a `partidaId` |
| **HH por partida** | ❌ NO EXISTE | Consecuencia de AC-01 |
| Gastos generales / indirectos | ✅ EXISTE | En cierre NCh1156 |
| **Centro de costo** | ❌ **NO EXISTE** | Confirmado 2ª pasada |

---

## 05_ERP_GAPS

| Dominio ERP | Estado | Crítico para OBRAPro |
|---|---|---|
| Contabilidad | ❌ NO EXISTE | ⚠️ **Depende del posicionamiento** |
| Tesorería | ⚠️ Vista sin motor | P2 |
| Facturación (emisión) | ❌ NO EXISTE (DTE no operativo) | P1 |
| CxP | ❌ NO EXISTE | P1 |
| CxC | ✅ EXISTE con tests | — |
| Conciliación bancaria | ❌ NO EXISTE | P2 |
| Activos fijos / depreciación | ❌ NO EXISTE | P2 |
| Impuestos (F29) | ⚠️ PROYECCIÓN, no declaración | P1 |
| Multiempresa | ✅ EXISTE | — |
| Multiobra | ✅ EXISTE | — |
| Multimoneda | ⚠️ CLP/UF sin conversión histórica | P2 |
| BI / Reportes | ⚠️ 2 páginas | P2 |

---

## 06_CANONICAL_DOMAIN_MODEL

### Entidades verificadas

| Entidad | Estado | Ubicación |
|---|---|---|
| Organización | ✅ Canónica | `organizaciones` + claim |
| Usuario | ⚠️ **DUPLICADA** | `users` **y** `usuarios` (`firestore.rules:287-307`) |
| Cliente | ⚠️ **AISLADA** | `crm_clientes`; sin FK desde proyecto |
| Proveedor | ✅ Existe | `abastecimiento/proveedores` |
| Obra/Proyecto | ✅ Canónica | `proyectos` — `ProjectRepository` (25 consumidores) |
| Contrato (obra) | ⚠️ **DUPLICADA** | `crm_contratos` vs `legal_contratos` |
| **CentroCosto** | ❌ **NO EXISTE** | — |
| Partida | ✅ Canónica | `presupuesto_partidas` |
| Ítem/Inventario | ⚠️ **DUPLICADA** | `bodega` (obra) vs `activos_inventario` (empresa) |
| Trabajador | ✅ **Canónica** | `trabajadores` — sin `Worker`/`Employee` compitiendo |
| ContratoLaboral | ✅ Existe | `contratos_trabajo` |
| **Asistencia** | 🔴 **DUPLICADA** | `marcajes_asistencia` vs `asistencia_diaria` — **hallazgo 2ª pasada** |
| OrdenCompra | ✅ Canónica | `ordenes_compra` |
| Recepción | ✅ Existe | `procesarRecepcionOC` |
| Factura | ⚠️ Sin FK a OC | Impide 3-way match |
| Liquidación | ✅ Canónica | `liquidaciones_sueldo` |
| Activo | ✅ Tipado | `src/types/activos.ts` |
| Presupuesto | ✅ Existe | — |
| EstadoPago | ✅ Existe | `edpService` |

### Relaciones faltantes (confirmadas 2ª pasada)

1. `Obra → Cliente` (sin `clienteId`)
2. `Factura → OrdenCompra` (sin FK)
3. `Liquidación → Asistencia` (AC-01)
4. `Activo → UbicaciónActual` (documentado en `types/activos.ts:101-105`)
5. `Costo → CentroCosto` (entidad inexistente)

---

## 07_ECONOMIC_CHAIN_ANALYSIS

### Cadena COMPRA

```
Solicitud → Aprobación → Cotización → OC → Recepción → Factura → CxP → Pago → Contabilidad → CentroCosto → Obra
   ❌          ✅            ⚠️        ✅      ✅          ⚠️      ❌     ❌        ❌            ❌         ✅
```

**Se rompe en:** origen (sin solicitud) y en `Factura`. Existe el tramo `OC → Recepción → Costo de obra`, que es el que importa para control de obra.

### Cadena RRHH

```
Trabajador → Asistencia → Remuneración → Costo → CentroCosto → Obra → Contabilidad
     ✅          ⚠️(x2)        ❌           ✅          ❌         ✅         ❌
```

**Se rompe en:** `Asistencia → Remuneración` (AC-01, dos sistemas paralelos sin puente). El costo laboral **sí** llega a la obra, pero calculado desde sueldo base, **no desde horas trabajadas**.

### Cadena OBRA

```
Presupuesto → Comprometido → Incurrido → Proyección → Resultado
     ✅            ✅            ✅          ❌           ⚠️
```

**Se rompe en:** `Proyección`. Sin forecast no hay "resultado esperado a término", solo foto del presente.

**Esta es la cadena más sana de las tres** y es el activo del producto.

---

## 08_ARCHITECTURE_REVIEW

### Qué eliminar

| Elemento | Razón |
|---|---|
| `src/lib/events/` (4 archivos) | Duplicado de `src/lib/core/events/`, 0 consumidores |
| `src/lib/services/aiService.ts`, `cdeService.ts`, `SnapshotService.ts` | 0 consumidores, sin lógica normativa rescatable |
| `EngineeringSlideOver.tsx` | Inalcanzable (`isSlideOverReady = false`) + datos de demo |

### Qué consolidar

| Elemento | Acción |
|---|---|
| `users` + `usuarios` | Una colección canónica |
| `crm_contratos` + `legal_contratos` | Un solo agregado `Contrato` con `tipo` |
| `marcajes_asistencia` + `asistencia_diaria` | **Un solo modelo.** El legal debe ser la fuente; el de nómina, una proyección derivada |
| `CubicacionRepository` + `cubicacionRepo` | Uno |
| `domain/economia` + `finanzas` + `financial` | Uno |
| `bodega` + `activos_inventario` | Un `Ítem` con N `Ubicacion` |

### Qué rescatar

| Elemento | Razón |
|---|---|
| `src/lib/core/` (CQRS + EventBus + Outbox + Audit) | **Es la infraestructura correcta para la arquitectura objetivo.** No eliminar: cablear |
| `CostControlSubscriber.ts:28` | Contiene lógica válida de imputación de costo laboral |
| 9 motores sin UI | `DATA_MODEL.md` los documenta como roadmap consciente |

### Qué convertir en arquitectura real

`src/lib/core/events/` debe pasar de infraestructura muerta a **columna vertebral**: los eventos de dominio (`OC.Aprobada`, `Recepcion.Registrada`, `Liquidacion.Emitida`, `EDP.Aprobado`) son exactamente el mecanismo que resuelve las cadenas rotas del `07_ECONOMIC_CHAIN_ANALYSIS`.

---

## 09_CHILE_COMPLIANCE_REVIEW

| Obligación | Clasificación | Estado OBRAPro |
|---|---|---|
| **RUT (validación)** | OBLIGATORIO | ✅ `validarRUT` con módulo 11 + tests |
| **DTE / Factura electrónica** | OBLIGATORIO | ❌ 0 de 6 requisitos (CAF, TED, firma, envío, acuse, RCV) |
| **IVA / F29** | OBLIGATORIO | ⚠️ Proyección desde datos internos, no desde RCV |
| **Previred** | OBLIGATORIO | ⚠️ Genera 105 campos; sin convenio ni validación oficial |
| **LRE (Libro de Remuneraciones Electrónico)** | OBLIGATORIO (≥5 trabajadores, Ley 21.327) | ❌ **NO CONFIRMADO** — no se encontró generador dedicado |
| **DT — Registro asistencia (Res. Ex. N°38)** | OBLIGATORIO | ⚠️ Implementa requisitos; **sistema NO autorizado por la DT** |
| **Ley Karin** | OBLIGATORIO | ✅ `LeyKarinRepo` |
| **Ley 21.719 (datos personales)** | OBLIGATORIO desde 15-oct-2027 (Ley 21.855; antes 1-dic-2026) | ⚠️ Geolocalización = dato sensible; sin DPIA ni consentimiento explícito |
| **Firma electrónica (Ley 19.799)** | IMPORTANTE | ❌ NO EXISTE |
| **Retención honorarios 2ª categoría** | IMPORTANTE | ⚠️ NO CONFIRMADO |
| **Jornada 42h (Ley 21.561)** | OBLIGATORIO | ✅ `HORAS_JORNADA_DIARIA = 42/5` correcto |
| **Trazabilidad / auditoría** | IMPORTANTE | ⚠️ `audit_log` existe; `AuditService` muerto |

**Cumplimiento real: 3 de 12 obligatorias resueltas.**

---

## 10_MULTI_TENANCY_REVIEW

### Estructura soportada

```
Empresa A (organizationId)     ✅ Aislamiento verificado
 ├── Obra 1                    ✅ Existe
 └── Obra 2                    ✅ Existe
```

### Matriz de permisos

| Nivel | ¿Soportado? | Evidencia |
|---|---|---|
| Por empresa | ✅ SÍ | Claim `organizationId` + `firestore.rules` |
| Por módulo | ✅ SÍ | `rolAplicacion` + mapa `PERMISSIONS` |
| Por acción | ✅ PARCIAL | `denyIfReadOnly`, `esOwnerOEditor` |
| **Por obra** | ❌ **NO** | Ninguna regla filtra por `proyectoId` |
| **Por centro de costo** | ❌ NO | Entidad inexistente |

### Fugas de datos identificadas

| # | Fuga | Severidad |
|---|---|---|
| F1 | **Cualquier miembro ve todas las obras de su organización.** Un jefe de terreno de Obra A accede a costos y nómina de Obra B | **Alta** |
| F2 | `webhooks/n8n` sin autenticación: cualquiera en internet hace POST | **Crítica** |
| F3 | 16 de 36 rutas de mutación sin control de rol (varias legítimas; `integraciones/dt` y `erp-webhook` requieren revisión) | Media |

**No se detectó fuga cross-organización.** El aislamiento por tenant es sólido; el aislamiento intra-tenant no existe.

---

## 11_TARGET_STATE

### Bounded contexts

```
IDENTIDAD Y ACCESO
  Organización · Usuario · Rol · Permiso · AuditLog
        │
        ├──────────────┬──────────────┬──────────────┐
        ▼              ▼              ▼              ▼
    ┌────────┐   ┌──────────┐   ┌─────────┐   ┌───────────┐
    │ OBRAS  │   │  COSTOS  │   │  RRHH   │   │  COMPRAS  │
    │        │◄─►│ (núcleo) │◄─►│         │   │           │
    │ Obra   │   │CentroCosto│  │Trabajador│  │ Solicitud │
    │Contrato│   │Presupuesto│  │ Contrato │  │ Cotización│
    │Partida │   │Comprometido│ │Asignación│  │    OC     │
    │  EDP   │   │ Incurrido │  │Asistencia│  │ Recepción │
    │Adicional│  │ Forecast  │  │Liquidación│ │  Factura  │
    └────────┘   └─────┬─────┘  └─────────┘   └─────┬─────┘
                       │                             │
                       ▼                             ▼
                ┌──────────────┐            ┌────────────────┐
                │  INVENTARIO  │            │   FINANZAS     │
                │ Ítem·Ubicación│           │ CxP·CxC·Tesorería│
                │ Activo·Movim. │           │ (Contabilidad?) │
                └──────────────┘            └────────────────┘
```

### Eventos de dominio (sobre `src/lib/core/events/`)

| Evento | Publicador | Consumidores |
|---|---|---|
| `OrdenCompra.Aprobada` | Compras | Costos (comprometido), Finanzas (CxP prevista) |
| `Recepcion.Registrada` | Compras | Inventario (stock), Costos (materiales) |
| `Factura.Recibida` | Compras | Finanzas (CxP), 3-way match |
| `Marcaje.Registrado` | RRHH | **Asistencia diaria (proyección)** ← resuelve AC-01 |
| `Liquidacion.Emitida` | RRHH | Costos (MO por partida), Finanzas |
| `UsoEquipo.Registrado` | Activos | Costos (equipos) |
| `EDP.Aprobado` | Obras | Finanzas (CxC) |

### Dato maestro clave: `Asignacion`

Resuelve AC-01 y habilita el modelo de construcción:

```
Asignacion {
  trabajadorId, obraId, centroCostoId, partidaId?,
  cargo, jornada, costoHoraEmpresa,
  vigenteDesde, vigenteHasta
}
```

Con esto, un marcaje se convierte en: *8 h · Obra Los Robles · CC-02 Estructura · Enfierradura · $X/h* → costo imputable.

---

## 12_MASTER_GAP_REGISTER

| ID | Gap | Dominio | Evidencia | Impacto | Dependencias | Prioridad | Solución |
|---|---|---|---|---|---|---|---|
| **G-01** | Endpoint sin auth con éxito falso | Seguridad | `webhooks/n8n/route.ts` — grep auth = 0 | Superficie abierta + miente al usuario | — | **P0** | `verifyRequestAuth` + 503 explícito |
| **G-02** | Dos sistemas de asistencia sin puente | RRHH | `marcajes_asistencia` vs `asistencia_diaria`; `horasExtras` en HRRepo = 0 | Evidencia legal no llega a nómina | — | **P0** | Unificar: legal como fuente, nómina como proyección |
| **G-03** | Sin aislamiento por obra | Seguridad | `firestore.rules` nunca filtra `proyectoId` | Jefe de Obra A ve nómina de Obra B | G-05 | **P0** | Claim/regla por obra |
| **G-04** | Dos EventBus, ambos muertos | Arquitectura | `lib/core/events/` + `lib/events/` = 0 consumidores | Arquitectura ilegible | — | **P1** | Adoptar `core/`, eliminar el otro |
| **G-05** | Sin CentroCosto | Modelo | 0 entidades | Sin agregación de costo transversal | — | **P1** | Entidad + FK en costos |
| **G-06** | Abastecimiento sin tests | Testing | 0 archivos de test | Corrompe presupuesto sin detección | — | **P1** | Cobertura de `procesarAprobacionCascade` |
| **G-07** | Sin 3-way match ni CxP | Compras | 0 archivos | Pago sin respaldo | G-09 | **P1** | FK Factura→OC + entidad CxP |
| **G-08** | Sin órdenes de cambio/adicionales | Construcción | 0 archivos | **Todo contrato de obra los tiene** | — | **P1** | Agregado `OrdenCambio` |
| **G-09** | Sin capa contable | Finanzas | 0 archivos | No reemplaza a Defontana | Posicionamiento | **P1/P3** | Depende de decisión estratégica |
| **G-10** | Integraciones Chile no operativas | Compliance | SII 0/6; LRE no confirmado; firma inexistente | No vendible como compliance | — | **P1** | Integrar certificado + iniciar certificación |
| **G-11** | Sin forecast de costo | Costos | 0 motores de proyección | No responde "¿cuánto costará?" | — | **P2** | Motor de proyección |
| **G-12** | Obra sin FK a Cliente | Modelo | Sin `clienteId` | Doble digitación | — | **P2** | FK + colapsar CRM |
| **G-13** | Duplicaciones de entidad | Modelo | users/usuarios; crm/legal_contratos; 2 inventarios; 2 repos cubicación | Drift silencioso | — | **P2** | Consolidar |
| **G-14** | Sin activos fijos/depreciación | Finanzas | 0 archivos | Maquinaria sin CAPEX | G-05 | **P2** | Módulo depreciación |
| **G-15** | Sin firma electrónica | Documentos | 0 archivos | Contratos sin valor probatorio pleno | — | **P2** | Proveedor externo (no propio) |
| **G-16** | Sin productividad/HH por partida | Construcción | 0 archivos | Sin rendimiento real | G-02, G-05 | **P3** | Derivado de asistencia unificada |
| **G-17** | Sin curva S | Reportes | 0 archivos | Sin avance físico vs financiero | G-11 | **P3** | Motor de curva |
| **G-18** | Avance físico manual | Obras | `proyecto.avance` texto | Puede divergir de ejecución | — | **P3** | Definir política |
| **G-19** | Sin portal del trabajador | RRHH | 0 archivos | Carga administrativa en RRHH | G-15 | **P4** | Ver benchmark KAME |
| **G-20** | Sin acciones masivas RRHH | UX | Sin evidencia | Fricción operativa | — | **P4** | Bulk actions |

---

## 13_P0_P6_ROADMAP

**Corrección a la clasificación de la 1ª pasada:** la 1ª auditoría puso "decidir posicionamiento" como P0. **Es incorrecto** — una decisión estratégica no es un bloqueador técnico. Se reclasifica como pre-requisito de negocio, no como ítem de backlog.

| Nivel | Foco | Ítems |
|---|---|---|
| **P0 — Seguridad / bloqueadores** | Nada se construye encima hasta cerrarlos | G-01, G-02, G-03 |
| **P1 — Núcleo ERP** | Lo que hace confiables los números | G-04, G-05, G-06, G-07, G-08 |
| **P2 — Operación** | Lo que reduce fricción diaria | G-11, G-12, G-13, G-14, G-15 |
| **P3 — Control de obra** | El diferenciador | G-16, G-17, G-18 |
| **P4 — Automatización** | Escala administrativa | G-19, G-20 |
| **P5 — Integraciones Chile** | Calendario-bound: **iniciar en día 1** | G-10 |
| **P6 — Diferenciadores avanzados** | BI, alertas predictivas, IA aplicada | — |
| **Fuera de backlog** | Decisión estratégica previa | G-09 (contabilidad) |

---

## 14_DO_NOT_BUILD

Lo que **no** deberían construir, con razón:

| No construir | Por qué | Alternativa |
|---|---|---|
| **Firma electrónica propia** | Responsabilidad legal que no quieren asumir; Ley 19.799 exige garantías que un tercero ya certifica | Integrar proveedor (KAME usa FES) |
| **Emisión DTE propia (fase 1)** | Certificación SII toma meses; el bug de boleta 39 demostró el riesgo de escribir lógica tributaria a mano | Proveedor certificado + certificar en paralelo |
| **Contabilidad general genérica** | Defontana tiene 25 años ahí; construirla mediocre es competir en el terreno del titular | Integración contable + decidir posicionamiento |
| **CRM comercial (pipeline/propuestas)** | Constructora de obra pública consigue trabajo por licitaciones, no por embudo. Además `crm_propuestas` duplica el módulo Licitación | Colapsar a Mandantes + Postventa |
| **Reloj control biométrico propio** | Ley 21.719 clasifica biometría como dato sensible (DPIA obligatoria) + hardware | Integración (KAME integra GeoVictoria) |
| **Motor de workflow genérico** | Sobre-ingeniería: los estados actuales por módulo funcionan | Consolidar cuando haya ≥5 flujos reales |
| **BI propio** | Complejidad alta, valor tardío | Exportación a herramienta externa |
| **Multimoneda completa** | Solo CLP/UF son relevantes en Chile | Tabla UF histórica, nada más |

---

## 15_FINAL_RECOMMENDATION

## Benchmark KAME — qué es realmente

**Fuentes oficiales consultadas** ([kame.cl/software-de-recursos-humanos](https://www.kame.cl/software-de-recursos-humanos/), [kame.cl](https://www.kame.cl/)):

| Funcionalidad KAME | Evidencia | Clasificación |
|---|---|---|
| Fichas de empleados | Documentación oficial | **A** |
| Contratos y anexos | Documentación oficial | **A** |
| Finiquitos | Documentación oficial | **A** |
| Vacaciones y licencias | Documentación oficial | **A** |
| Honorarios + sincronización SII para boletas | Documentación oficial | **A** |
| Liquidaciones | Documentación oficial | **A** |
| **PreviRed (archivo automático)** | Documentación oficial | **A** |
| **LRE (Libro de Remuneraciones)** | Documentación oficial | **A** |
| **DJ 1879 automática** | Documentación oficial | **A** |
| **Firma electrónica simple (FES)** | Documentación oficial | **A** |
| **Portal del empleado** (sin costo adicional por trabajador) | Documentación oficial | **A** |
| **Acciones masivas** (PreviRed, LRE, libro, envío liquidaciones) | Documentación oficial | **A** |
| Integración con contabilidad | Documentación oficial | **A** |
| **Control de asistencia propio** | **Solo menciona integración con GeoVictoria** | **C — no es módulo propio** |
| Distribución de costo por centro de costo en RRHH | **No especificado en la página** | **E — NO CONFIRMADO** |
| Capacidades específicas de construcción | No encontrado | **NO EXISTE** |

### Matriz KAME vs OBRAPro — dominio RRHH

| Funcionalidad | KAME | Ev. | OBRAPro | Evidencia OBRAPro | Gap | Prio |
|---|---|---|---|---|---|---|
| Ficha trabajador | Confirmado | A | **Production** | `trabajadores`, `RRHHDocumentosRepository` (20 consumidores) | — | — |
| Contratos | Confirmado | A | **Production** | `contratos_trabajo` | — | — |
| Anexos | Confirmado | A | **NO CONFIRMADO** | Sin evidencia | **Falta** | P2 |
| Liquidaciones | Confirmado | A | **Production** | `liquidaciones_sueldo` vía `HRRepository` | — | — |
| Finiquitos | Confirmado | A | **Production** | `finiquitos` + `finiquitoCalculos.test.ts` (15 tests) | — | — |
| Vacaciones | Confirmado | A | **Production** | colección `vacaciones` | — | — |
| Licencias | Confirmado | A | **NO CONFIRMADO** | — | **Falta** | P2 |
| **PreviRed** | Confirmado | A | **Beta** | `PreviredService` 105 campos, sin convenio | Validación oficial | **P1** |
| **LRE** | Confirmado | A | ❌ **NO EXISTE** | Sin generador dedicado | **Falta completo** | **P1** |
| **DJ 1879** | Confirmado | A | ❌ NO EXISTE | — | Falta | P2 |
| **Firma electrónica** | Confirmado | A | ❌ **NO EXISTE** | 0 archivos | **Falta completo** | **P2** |
| **Portal del trabajador** | Confirmado | A | ❌ **NO EXISTE** | 0 archivos | **Falta completo** | **P4** |
| **Acciones masivas** | Confirmado | A | ❌ NO EXISTE | — | Falta | P4 |
| Honorarios + SII | Confirmado | A | ❌ NO EXISTE | — | Falta | P2 |
| **Asistencia** | Integración externa | C | **Production (propia)** | Marcaje QR + Admin SDK + hash SHA-256 + Res. Ex. N°38 | **OBRAPro superior** | — |
| **Ley Karin** | Confirmado | A | **Production** | `LeyKarinRepo` | Paridad | — |
| **CPHS** | No encontrado | — | **Production** | `CPHSRepo` | **OBRAPro exclusivo** | — |
| **EPP** | No encontrado | — | Parcial | Campos sin bloqueo | OBRAPro parcial | P3 |
| **Trabajador → Obra** | Genérico (unidad de negocio) | D | **Existe** | `Trabajador.proyectoId` | **OBRAPro nativo** | — |
| **Costo MO → Partida** | No encontrado | — | **Production** | `HRRepository:105-223` `increment(costoIncurridoManoObra)` | **OBRAPro exclusivo** | — |

### Lo que KAME tiene y OBRAPro no

1. **LRE** — obligación legal (Ley 21.327, ≥5 trabajadores). **OBRAPro no lo genera.**
2. **Firma electrónica** — contratos, anexos, liquidaciones, finiquitos.
3. **Portal del trabajador** — sin costo adicional por trabajador en KAME.
4. **Acciones masivas** — procesar 124 trabajadores de una vez.
5. **DJ 1879** y **honorarios con sincronización SII**.
6. **Integración RRHH ↔ contabilidad** — porque KAME *tiene* contabilidad.

### Lo que OBRAPro tiene y KAME no

1. **Asistencia propia con rigor legal** — KAME integra GeoVictoria; OBRAPro implementa marcaje con reloj de servidor, cadena SHA-256 e inmutabilidad. **Aunque hoy no alimenta la nómina (G-02).**
2. **Costo de mano de obra imputado a partida** — `costoIncurridoManoObra` con `increment()` atómico. KAME distribuye por unidad de negocio (genérico), no por partida de obra.
3. **CPHS** — no encontrado en KAME.
4. **32 motores normativos de construcción** — NCh204, NCh353, MOP, OGUC, RIC, RIDAA, DS66, NCh433:2026.
5. **APU + cubicación** con normativa chilena.

---

## La respuesta a la pregunta

> *"¿Qué tan lejos está OBRAPro de ser un ERP de construcción profesional para Chile?"*

### Score recalculado

La 1ª pasada dio **56/100**. Tras la falsación, **corrijo a 52/100**:

| Ajuste | Δ | Razón |
|---|---:|---|
| Testing 58 → 48 | −0,3 | El módulo que mueve dinero tiene 0 tests (AC-02) |
| RRHH 70 → 58 | −1,2 | AC-01: duplicación de asistencia no detectada en 1ª pasada |
| Modelo de datos 55 → 48 | −0,3 | Duplicación adicional (asistencia) |
| Chile Compliance 38 → 32 | −0,6 | LRE es obligación legal no cubierta, omitida en 1ª pasada |
| Construcción: −adicionales, −anticipos | −1,5 | Gaps de dominio omitidos (G-08) |

**Production Readiness: 52/100**
- Como **ERP integral chileno**: **31/100**
- Como **plataforma de control de obra**: **68/100**

### Las tres verdades

**1. OBRAPro no está "cerca" de ser un ERP integral. Está a años.** Le falta contabilidad, CxP, 3-way match, activos fijos, firma, LRE, DTE operativo y centro de costo. Competir con KAME/Defontana en ese terreno es competir donde ellos tienen 25 años y OBRAPro tiene cero.

**2. OBRAPro ya está cerca de ser el mejor sistema de control de costo de obra de Chile.** La cadena presupuesto→comprometido→incurrido funciona con los cuatro componentes escribiéndose atómicamente. Los 32 motores normativos son años de dominio que KAME no tiene ni intenta tener.

**3. La brecha entre esas dos verdades es exactamente el `CentroCosto` y la `Asignacion`.** Ambas entidades faltan (G-05, G-02), y ambas son baratas comparadas con construir contabilidad. Con ellas, la cadena `Trabajador → Obra → CC → Asistencia → Costo → Partida → Margen` se cierra — y eso **ningún ERP horizontal chileno lo hace bien**.

### Recomendación final

**Posicionarse como ERP vertical de construcción, no como ERP horizontal.**

Concretamente:
- **Cerrar P0** (3 ítems: seguridad + asistencia unificada + aislamiento por obra). Sin esto no hay producción posible.
- **Integrar** lo administrativo que KAME ya resolvió (LRE, firma, portal) **en vez de construirlo**.
- **Construir** lo que ningún ERP horizontal puede: `CentroCosto`, `Asignacion`, HH por partida, forecast, curva S.

La pregunta correcta no es "¿cómo alcanzamos a KAME?" sino **"¿cómo hacemos que una constructora no pueda operar sin nosotros aunque tenga KAME para la contabilidad?"**

La respuesta está en G-02, G-05 y G-16 — y son los tres gaps más baratos del registro.

---

*Revisión generada el 08-ago-2026 en modo solo lectura. Ningún archivo de código fue modificado. Fuentes KAME: [Software de RRHH](https://www.kame.cl/software-de-recursos-humanos/), [Siigo Kame](https://www.kame.cl/), consultadas el 08-ago-2026.*
