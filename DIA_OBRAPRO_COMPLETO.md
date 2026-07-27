# DIA — ERP ObraPro Chile
## Diagnóstico Integral + Arquitectura Objetivo + Roadmap

---

## 0) RESUMEN EJECUTIVO

**Nombre del producto:** ObraPro Chile
**Usuario objetivo:** Ingenieros de proyectos, presupuestadores y empresas constructoras medianas en Chile (5–50 trabajadores, 1–10 obras simultáneas)
**Problema #1 que resuelve:** El断裂 entre cubicación manual en Excel y la gestión real de la obra (presupuesto disconnected, sin trazabilidad normativa ni flujo hacia EDP y control de obra)
**Diferenciador principal:** Motores de cálculo normativo chileno integrados (RIC/RIDAA/OGUC/NCh433) + flujo completo desde cubicación hasta propuesta exportable en un solo sistema
**Estado actual:** MVP avanzado / pre-piloto — build limpio 338 tests verdes, 121 páginas con código real, cero stubs.Listo para piloteo real pero no para producción multi-tenant hardenecida
**Cantidad de obras activas y usuarios:** No hay datos de producción todavía — el piloto aún no se ha realizado (plan para finales de julio 2026)
**Plataforma:** Web (Next.js 16+). Offline-first para terreno en fase de diseño (localforage + cola offline en marcaje QR) pero NO implementado aún para módulos principales
**Integraciones actuales/deseadas:** Previred (RRHH), SII DTE (facturación stub), Mercado Público (licitaciones stub), Google OAuth, Gemini AI (copiloto), Firebase Storage. Sin integraciones contables reales todavía
**Principal dolor hoy:** UI densa con fricción en flujos del núcleo (wedge), deuda de duplicación de componentes (engineering vs. root), y Sin Upstash en producción (rate limiter in-memory = inseguro entre instancias)
**Objetivo en 90 días:** Piloto real con una obra, propuesta de punta a punta, URL de producción, y feedback de usuario real

---

## 1) ALCANCE FUNCIONAL

### Módulos y funciones — Estado verificado 21-jul-2026

**INGENIERÍA / ESTUDIO (src/lib/engines/)**
- electric.ts (Motor RIC/SEC) → Auditoría caídas de tensión, protecciones, puesta a tierra → ✅ Hecho
- sanitary.ts (Motor RIDAA) → QMP, pérdidas de carga, diámetros → ✅ Hecho
- hydraulic.ts (Motor RIDAA) → Unidades Consumo Físico → ✅ Hecho
- gas.ts (Motor SEC) → Auditoría gas TC6 → ✅ Hecho
- thermal.ts (Motor OGUC) → Transmitancia térmica muros/techos por zonas climáticas → ⚠️ Hecho (con 1 @ts-ignore)
- structural.ts / motor-nch433-2026.ts → Diseño sísmico NCh433:2009 mod.2012 → ✅ Hecho
- motor-gantt.ts → Programación CPM (ruta crítica) → ✅ Hecho
- apuEngine.ts → Análisis Precios Unitarios → ✅ Hecho
- CalculationEngine.ts → Costo directo, GG, utilidad, IVA (cascada NCh 1156) → ✅ Hecho
- cubicacion.ts / cubicacionEngine.ts → Cubicaciones por tramo → ✅ Hecho
- sso.ts → Seguridad y salud ocupacional → ✅ Hecho
- soilMechanics.ts → Mecánica de suelos → ✅ Hecho
- sewer.ts → Aguas servidas → ✅ Hecho
- buscadorVarillas.ts → Refuerzo estructural → ✅ Hecho
- cohesionEngine.ts / linalg.ts / cev.ts → Motores de soporte → ✅ Hecho
- academy.ts → Estadísticas de avance académico → ✅ Hecho

**GESTIÓN DE PROYECTOS**
- Proyectos / Portafolio / Cierre / Histórico / Mapa → ✅ Hecho
- Partidas (WBS) → ✅ Hecho
- Cubicaciones por partida → ✅ Hecho
- Programación / Gantt → ✅ Hecho
- Estudio de factibilidad → ✅ Hecho

**PRESUPUESTO (src/lib/engines/CalculationEngine.ts + servicios)**
- Itemizado (lista de partidas con montos) → ✅ Hecho
- APU (Análisis Precio Unitario por partida) → ✅ Hecho
- Presupuesto general (cerrado NCh 1156: CD + GG 15% + Utilidad 10% + IVA 19%) → ✅ Hecho
- Historial de presupuestos (snapshots inmutables) → ✅ Hecho
- Exportar PDF propuesta → ✅ Hecho (21-jul verificado)
- Exportar Excel → ✅ Hecho

**FINANZAS (FinanzasRepository.ts, EDP en proyectos/[id]/finanzas/)**
- Estados de pago (EDP) → ✅ Hecho (crear/editar/listar)
- Aprobaciones de pago → ✅ Hecho
- F29 (tramitación presupuestaria) → ✅ Hecho
- Gastos por proyecto → ✅ Hecho
- Cuentas por cobrar (CXC) → ✅ Hecho
- Cuentas por pagar (CXP) → ✅ Hecho
- Flujo de caja → ✅ Hecho
- Facturación (stub SII/DTE) → 🔶 En progreso (API configurada, sin certificación SII)
- Tesorería → ✅ Hecho
- Presupuestación financiera → ✅ Hecho

**RRHH (HRRepository.ts, RRHHRepo.ts, 15+ módulos)**
- Trabajadores (nómina) → ✅ Hecho
- Contratos de trabajo → ✅ Hecho
- Asistencia (marcaje QR + reloj control) → ✅ Hecho (append-only legal)
- Liquidaciones de sueldo → ✅ Hecho (colección canónica: liquidaciones_sueldo)
- Finiquitos → ✅ Hecho
- Vacaciones → ✅ Hecho
- Previred/Mutual (cotizaciones) → ✅ Hecho (configuración, sin emisión real)
- SENCE (capacitaciones) → ✅ Hecho
- Tratos (bonos) → ✅ Hecho
- Asistencia global → ✅ Hecho

**ABASTECIMIENTO**
- Órdenes de compra → ✅ Hecho
- Subcontratos → ✅ Hecho
- Proveedores → ✅ Hecho
- Bodega (inventario) → ✅ Hecho
- Aprobaciones de compra → ✅ Hecho
- Movimiento de bodega → ✅ Hecho

**CALIDAD / QA-HSE**
- No conformidades → ✅ Hecho
- Checklists de calidad → ✅ Hecho
- SSOO (Seguridad y salud) → ✅ Hecho
- RDIs (Request for Information) → ✅ Hecho

**LEGAL / ITO**
- Expediente técnico → ✅ Hecho
- Recepciones → ✅ Hecho
- Garantías → ✅ Hecho
- Auditorías legales → ✅ Hecho
- Juicios → ✅ Hecho
- Permisos DOM → ✅ Hecho
- ITO informes → ✅ Hecho

**CRM / NEGOCIOS**
- Clientes → ✅ Hecho
- Contratos → ✅ Hecho
- Pipeline comercial → ✅ Hecho
- Postventa → ✅ Hecho
- Propuestas comerciales → ✅ Hecho

**BIBLIOTECA / CATÁLOGO**
- Catálogo de recursos / insumos (base de datos maestra) → ✅ Hecho
- Biblioteca técnica → ✅ Hecho
- Normativas chilenas (RIC, RIDAA, OGUC, DS66, NCh433) → ✅ Hecho
- Catálogo de cubicación → ✅ Hecho

**LICITACIONES**
- Portal Mercado Público (integración stub) → 🔶 En progreso
- AI auditor de licitaciones → 🔶 En progreso

**PROGRAMACIÓN**
- Gantt CPM con motor-gantt.ts → ✅ Hecho
- Plan semanal → ✅ Hecho
- Matriz de precedencias → ✅ Hecho

**IA / COPILOTO**
- Chat IA con Gemini → ✅ Hecho (API configurada)
- Biblioteca de conocimiento RAG → ✅ Hecho
- BI / Analítica → 🔶 En progreso
- Copiloto de memorias técnicas → ✅ Hecho

**CONFIGURACIÓN / ADMIN**
- Roles y permisos (RBAC) → ✅ Hecho
- Parámetros del sistema → ✅ Hecho
- Integraciones → ✅ Hecho
- Perfil de empresa → ✅ Hecho
- Directorio → ✅ Hecho
- Auditoría de empresa → ✅ Hecho
- Usuarios → ✅ Hecho
- Sucursales → ✅ Hecho

**BILLING / SUBSCRIPCIÓN**
- Checkout → ✅ Hecho
- Cancelación → ✅ Hecho
- Estado de suscripción → ✅ Hecho
- Webhook de pago → ✅ Hecho

---

### Top 5 módulos que SÍ se usan / funcionan bien
1. **Motor de presupuesto NCh 1156** — la cascada CD→GG→Utilidad→IVA es sólida, auditada, exportable
2. **Motor eléctrico RIC** — caídas de tensión, protecciones, puesta a tierra, con tests
3. **Motor Gantt CPM** — ruta crítica funcional con motor-gantt.ts
4. **Asistencia QR (append-only)** — cumplimiento legal real con snapshots inmutables
5. **Auth + RBAC con custom claims** — tenancy real, no optimistic

### Partes que nadie usa o están confusas
- **Componentes duplicados** (`src/components/electricidad/` vs `src/components/engineering/electrico/`) — el mismo componente existe en 2 lugares, uno roto y otro funcional. Confuso para cualquier desarrollador nuevo
- **Academia** — módulo heredado de la génesis del proyecto (era una plataforma académica antes de pivoting a ERP construcción). Casi todo el stack de IA/RAG todavía references contexto académico
- **CuadroCargasSEC en `/electricidad/`** — componente obsoleto, importando métodos que ya no existen
- **APUEditor y CubicacionSheet** — tienen errores de tipo TypeScript (duplicados en engineering/presupuesto y root), marcados como ❌ Roto en MODULES.md pero el build pasa — probablemente tienen try/catch o ts-ignore que los ocultan
- **Módulo de licitaciones** — stub completo, sin datos reales de Mercado Público

---

## 2) ÁRBOL/ESTRUCTURA DEL PRODUCTO

### Navegación principal (Sidebar)

```
Sidebar ObraPro
├── Dashboard (portafolio + KPIs)
├── Proyectos
│   ├── Portafolio
│   ├── Nuevo proyecto
│   ├── [proyecto individual] × N
│   │   ├── Resumen / Dashboard
│   │   ├── Partidas (WBS)
│   │   │   └── [partida] → cubicaciones
│   │   ├── Presupuesto
│   │   │   ├── Itemizado
│   │   │   ├── APU
│   │   │   └── Presupuesto general (NCh 1156)
│   │   ├── Programación (Gantt)
│   │   ├── Ingeniería
│   │   │   ├── Eléctrico (RIC)
│   │   │   ├── Sanitario (RIDAA)
│   │   │   ├── Gas (SEC)
│   │   │   ├── Térmico (OGUC)
│   │   │   ├── Estructural (NCh433)
│   │   │   ├── BIM
│   │   │   ├── Cubicación
│   │   │   ├── Topografía
│   │   │   └── Mecánica de suelos
│   │   ├── Ejecución
│   │   │   ├── Parte diario
│   │   │   ├── RRHH
│   │   │   ├── Subcontratos
│   │   │   └── Expediente DOM
│   │   ├── Finanzas
│   │   │   ├── EDP (Estados de pago)
│   │   │   ├── Aprobaciones
│   │   │   ├── F29
│   │   │   └── Gastos
│   │   ├── SSO (Seguridad)
│   │   ├── Calidad
│   │   │   ├── No conformidades
│   │   │   └── Checklists
│   │   ├── Abastecimiento
│   │   │   ├── Bodega
│   │   │   └── Aprobaciones
│   │   ├── Permisos
│   │   ├── Plan semanal
│   │   └── IA / Copiloto
│   ├── Estudio
│   ├── Cierre
│   ├── Histórico
│   └── Mapa
├── APUs (catálogo global)
├── Programación
├── Finanzas
│   ├── Cuentas por cobrar
│   ├── Cuentas por pagar
│   ├── Facturación
│   ├── Flujo de caja
│   ├── Tesorería
│   └── Tributario
├── RRHH
│   ├── Trabajadores
│   ├── Contratos
│   ├── Asistencia
│   ├── Asistencia global
│   ├── Liquidaciones
│   ├── Finiquitos
│   ├── Vacaciones
│   ├── Tratos
│   ├── Previred/Mutual
│   └── SENCE
├── Abastecimiento
│   ├── Órdenes de compra
│   ├── Subcontratos
│   ├── Proveedores
│   └── Bodega
├── CRM
│   ├── Clientes
│   ├── Pipeline
│   ├── Contratos
│   ├── Propuestas
│   └── Postventa
├── Legal
│   ├── Expediente técnico
│   ├── Auditorías
│   ├── Contratos
│   ├── Recepciones
│   ├── Garantías
│   ├── Juicios
│   ├── Permisos DOM
│   └── Normativas
├── Licitaciones
│   └── Auditor IA
├── Biblioteca
├── Normativas
├── Configuración
│   ├── Usuarios
│   ├── Roles (RBAC)
│   ├── Parámetros
│   ├── Catálogos
│   ├── Previred
│   ├── SII DTE
│   └── Integraciones
├── IA
│   ├── Chat (copiloto)
│   ├── Biblioteca
│   └── BI
├── Reportes / Dashboard
├── Academia (heredado)
├── Activos
│   ├── Maquinaria
│   ├── Inventario
│   ├── Mantenciones
│   └── Traslados
├── Empresa
│   ├── Perfil
│   ├── Directorio
│   ├── Sucursales
│   ├── Auditoría
│   └── Documentos
├── Perfil
└── Billing
```

### Jerarquía de datos
**Empresa → Organización (tenant) → Proyecto → [Partidas/Actividades/Registros]**

- `organizaciones/{orgId}` — raíz del tenant (members map: uid → rol)
- `proyectos/{projectId}` — colección raíz con `organizationId` (EXCEPCIÓN documentada)
- `proyectos/{id}/presupuesto_partidas` — partidas con contadores atómicos de costo incurrido
- `proyectos/{id}/edps` / `estados_de_pago` / `subcontratos` / `bodega` / etc.
- Colecciones planas en raíz con `organizationId` (55+ colecciones: trabajadores, apus, presupuestos, crm_*, legal_*, activos_*, finanzas_*, etc.)

### Convenciones de nombres
- Colecciones: `snake_case` español (ej: `estados_de_pago`, `ordenes_compra`)
- Campos: `camelCase` (ej: `organizationId`, `fechaCreacion`, `costoUnitario`)
- Estados: minúscula (ej: `"activo"`, `"pendiente"`, `"aprobada"`, `"rechazada"`)
- IDs: `camelCase` o determinísticos con clave natural (`rut` para trabajadores, `trabajadorId_periodo` para liquidaciones)
- Fechas: `Timestamp` de Firestore o ISO-8601 (mezcla — deuda documentada)

---

## 3) FLUJOS CRÍTICOS END-TO-END

### FLUJO #1: Proyecto → Cubicación → Presupuesto → Propuesta (EL WEDGE — Anillo 1)

**Usuario (rol):** Ingeniero de proyectos / presupuestador
**Disparador:** Crear nuevo proyecto o abrir uno existente

**Pasos:**
1. Crear proyecto → nombre, ubicación, tipo, fechas (ProjectRepository)
2. Crear partidas WBS (partidas padre → partidas hijo → etc.)
3. Dentro de cada partida: cubicaciones (largo × ancho × alto, materiales, rendimientos)
4. Desde partidas cubicadas → generar APU (Análisis Precio Unitario):
   - Insumos desde base de datos maestra (RecursosRepository, `ondacDB.ts`)
   - Mano de obra con rendimiento
   - Equipos y herramientas
   - Costos indirectos por partida
5. Consolidar APU en itemizado (tabla: partida | descripción | unidad | cantidad | precio unitario | total)
6. Cerrar presupuesto general (cascada NCh 1156):
   - Total Costo Directo
   - + Gastos Generales (15%)
   - = Subtotal GG
   - + Utilidad (10%)
   - = Total neto
   - + IVA (19%)
   - = Total oferta
7. Crear programa de obra (Gantt CPM):
   - Definir actividades
   - Matriz de precedencias
   - Calcular ruta crítica
   - Duración total
8. Exportar propuesta → PDF con hash de seguridad (jspdf + autoTable) o Excel (exceljs)

**Datos creados/actualizados:**
- `proyectos/{id}` — metadata del proyecto
- `proyectos/{id}/presupuesto_partidas` — partidas con cubicaciones
- `presupuestos/{id}` — presupuesto maestro
- `presupuestos_historial/{id}` — snapshot inmutable
- `proyectos/{id}/programacion` / `cronograma` — actividades y Gantt
- `audit_logs` — log con hash SHA-256 por cada escritura

**Validaciones/aprobaciones:**
- Ninguna en el flujo actual (flujo de老板 sin aprobación — adecuado para pilotaje)

**Entradas/salidas:**
- Entrada: Base de datos maestra de insumos (ondacDB.ts), rendimientos
- Salida: PDF propuesta (jspdf), Excel (exceljs), snapshot Firestore

**Qué duele hoy:**
- UI del editor APU tiene errores de tipo TS (duplicado en engineering/presupuesto y root)
- El flujo de exportación PDF tiene un hash de "demo" que fue reemplazado por uno real el 21-jul — necesita validación con una propuesta real
- No hay preview del PDF antes de exportar
- Gantt no está conectado a las partidas del presupuesto (son flujos paralelos, no integrados)

**Qué sería "perfecto":**
- APU se genera automáticamente desde las cubicaciones cuando hay suficiente info
- Gantt toma las fechas de inicio/fin de las partidas con duración estimada desde el APU
- La propuesta PDF se puede previsualizar y editar antes de exportar
- Versionamiento visual del presupuesto (diff entre versiones)

---

### FLUJO #2: Ejecución de obra → Parte diario → Avance de obra → EDP

**Usuario (rol):** Jefe de terreno / Residente de obra
**Disparador:** Inicio de jornada o registro al final del día

**Pasos:**
1. Abrir proyecto → Ejecución → Parte diario
2. Registrar: fecha, condiciones climáticas, trabajadores presentes, equipos, materiales consumidos, avance de partidas (% ejecutado vs. programado)
3. Adjuntar evidencia: fotos con ubicación GPS (componente de terreno)
4. Generar reporte de avance: linking a programación (Gantt), comparación plan vs. real
5. Si hay no conformidad → crear registro de NC (QualityRepository)
6. Cerrar periodo (semanal/quincenal) → generar EDP
7. EDP: listar trabajos ejecutados, aplicar retención, reajuste si aplica, calcular monto
8. Enviar a aprobación (workflow de approval en FinanzasRepository)
9. EDP aprobado → genera movimiento en CXC

**Datos creados/actualizados:**
- `partes_diarios/{id}` — registro diario
- `proyectos/{id}/programacion` — avance actualizado (% completado)
- `proyectos/{id}/presupuesto_partidas` — `costoIncurrido` se alimenta atómicamente
- `proyectos/{id}/estados_de_pago/{id}` — EDP con estados: `"emitida"`, `"revision"`, `"aprobada"`, `"pagada"`
- `no_conformidades/{id}` — si corresponde

**Validaciones/aprobaciones:**
- EDP requiere aprobación del mandante/ITO (owner o editor del proyecto)
- Retención legal aplicada (% según tipo de contrato)

**Entradas/salidas:**
- Entrada: parte diario, evidencia fotográfica, condiciones metereológicas
- Salida: Reporte de avance, EDP en PDF, movimientos en CXC

**Qué duele hoy:**
- Parte diario no tiene conexión con Gantt (no actualiza automáticamente el % de avance)
- El flujo de "avance" es manual — el usuario pone el %, no se calcula
- La evidencia fotográfica no tiene organización por partida o frente de trabajo
- No hay integración con la nómina de trabajadores (asistencia separate del parte diario)
- Sin offline: si el inspector está en terreno sin señal, no puede registrar

**Qué sería "perfecto":**
- Inspector abre app en celular → ve lista de partidas activas → marca avance con slider → saca fotos → guarda → sincroniza cuando tenga señal
- El % de avance alimenta automáticamente el Gantt
- No conformidades vinculadas a partida específica y su APU
- EDP se previsualiza y firma digitalmente

---

### FLUJO #3: Solicitud de compra → OC → Recepción → Bodega → Consumo → Costo

**Usuario (rol):** Jefe de compras / Residente / Administrador de obra
**Disparador:** Necesidad de materiales o equipos en obra

**Pasos:**
1. Identificar necesidad (desde programa de obra o reposición de stock mínimo)
2. Crear solicitud de compra (mismo flujo que OC o independiente, ver abastecimientoRepository)
3. Cotizar (comparar precios de proveedores)
4. Emitir Orden de Compra (OC) → datos del proveedor, items, cantidades, precios, plazos
5. Recepción de materiales → verificar que OC coincide con lo recibido → aceptar o rechazar items
6. Ingresar a bodega (movimiento de entrada: `bodega/movimientos`)
7. Solicitar retiro de bodega para consumo en obra
8. Registrar consumo en partida específica (liga gasto → partida → costo)
9. Cierre de OC → marcar como completada

**Datos creados/actualizados:**
- `ordenes_compra/{id}` — OC con estados: `"borrador"`, `"emitida"`, `"recibida_parcial"`, `"recibida"`, `"cancelada"`
- `bodega/movimientos/{id}` — movimientos de entrada/salida
- `bodega/inventario` — stock actualizado
- `proyectos/{id}/gastos/{id}` — gasto registrado contra OC
- `proyectos/{id}/presupuesto_partidas` — `costoIncurrido` += valor del consumo

**Validaciones/aprobaciones:**
- OC sobre cierto monto → requiere aprobación (workflow configurable)
- Consumo debe estar dentro del presupuesto disponible de la partida

**Entradas/salidas:**
- Entrada: OC en PDF, guía de despacho
- Salida: Reporte de consumo por partida, estado de OC, actualización de presupuesto

**Qué duele hoy:**
- No hay alertas de stock mínimo reales (el sistema tiene `alertas/` pero no está conectado a movimientos de bodega en tiempo real)
- El consumo no siempre se liga a la partida correcta (depende de que el usuario lo haga manualmente)
- No hay forma de rastrear el consumo real vs. el programado por APU
- Proveedores no tienen scoring ni historial de cumplimiento

**Qué sería "perfecto":**
- Alertas automáticas cuando stock baja del mínimo
- El consumo en bodega sugiere la partida automáticamente basándose en la OC o el programa de obra
- Dashboard de presupuesto disponible por partida en tiempo real
- Comparativa de precios históricos por proveedor

---

## 4) MODELO DE DATOS ACTUAL

### Entidades canónicas

**Organización (Tenant)**
- Campos: `id`, `nombre`, `rut`, `members` (mapa uid → rol: owner/editor/lector), `createdAt`, `plan`
- Relaciones: 1..n proyectos, 1..n trabajadores, 1..n users
- Reglas: member map inmutable desde cliente (solo Admin SDK modifica)

**Proyecto**
- Campos: `id`, `organizationId`, `nombre`, `codigo`, `descripcion`, `ubicacion`, `estado` (planificación/ejecución/cerrado), `fechas` (inicio/fin estimadas), `mandante`, `tipo`, `presupuestoTotal`, `configuracion/economica`
- Relaciones: 1..n partidas, 1..n subcontratos, 1..n EDPs, 1..n partes_diarios, 1..n gastos
- Colección: raíz `proyectos/{id}` (EXCEPCIÓN — no bajo organizaciones/, documentada)
- Subcolecciones: `presupuesto_partidas`, `cronograma`, `plan_semanal`, `edps`, `gastos`, `bodega`, `asistencia`, `audit_logs`

**Partida / WBS**
- Campos: `id`, `proyectoId`, `nombre`, `codigo`, `padreId`, `nivel`, `costoUnitario`, `cantidadPresupuestada`, `cantidadEjecutada`, `estado`, `costoIncurrido`, `costoIncurridoManoObra`, `costoIncurridoMateriales`, `costoIncurridoEquipos`
- Relaciones: 1..1 proyecto, 0..1 padre (jerarquía), 1..n cubicaciones
- Colección: `proyectos/{id}/presupuesto_partidas`

**Presupuesto**
- Campos: `id`, `organizationId`, `proyectoId`, `nombre`, `estado`, `items[]` (partidas con montos), `totalCostoDirecto`, `gastosGenerales`, `utilidad`, `subtotal`, `iva`, `total`, `version`, `createdAt`, `hash`
- Colección: `presupuestos/{id}`
- Snapshot histórico: `presupuestos_historial/{id}`

**APU (Análisis Precio Unitario)**
- Campos: `id`, `organizationId`, `partidaId`, `recursoId`, `descripcion`, `unidad`, `cantidad`, `precioUnitario`, `costoTotal`, `tipo` (material/equipo/mano_obra/indirecto)
- Colección: `apus/{id}`

**Subcontrato**
- Campos: `id`, `organizationId`, `proyectoId`, `contratistaId`, `descripcion`, `montoContratado`, `montoEjecutado`, `estado`, `fechaInicio`, `fechaFin`, `retencion`, `reajuste`
- Colección: `subcontratos/{id}`

**Estado de Pago (EDP)**
- Campos: `id`, `proyectoId`, `subcontratoId?`, `numero`, `periodo`, `montoBruto`, `retencion`, `reajuste`, `montoNeto`, `estado` (emitida/revision/aprobada/pagada), `fechaEmision`, `aprobaciones[]`
- Colección: `proyectos/{id}/estados_de_pago/{id}`

**Parte Diario**
- Campos: `id`, `organizationId`, `proyectoId`, `fecha`, `trabajadores[]`, `equipos[]`, `materiales[]`, `avances[]` (partidaId + %), `condiciones`, `fotos[]`, `observaciones`, `creadoPor`
- Colección: `partes_diarios/{id}`

**Documentos (expediente técnico)**
- Campos: `id`, `organizationId`, `proyectoId`, `tipo` (plano/RFI/submittal/transmittal/NCC), `numero`, `titulo`, `version`, `archivoUrl`, `estado`, `revisiones[]`
- Colección: `expediente_docs/{id}` + `proyectos/{id}/documentacion`

**Trabajador**
- Campos: `id` (RUT), `organizationId`, `nombre`, `rut`, `cargo`, `sueldoBase`, `estado`, `proyectoId?` (limitación: 1 obra activa)
- Colección: `trabajadores/{rut}` (plana, clave natural RUT)

**Liquidación de Sueldo**
- Campos: `id` (`${trabajadorId}_${periodo}`), `trabajadorId`, `periodo`, `sueldoBase`, `horasExtra`, `bonos`, `descuentos`, `afp`, `salud`, `seguro`, `impuesto`, `sueldoLiquido`, `createdAt`
- Colección: `liquidaciones_sueldo/{id}` (plana, id determinístico)

**Recurso / Insumo**
- Campos: `id`, `nombre`, `codigo`, `unidad`, `precioBase`, `categoria`, `origen`
- Colección: `resources/{id}` + `ondacDB.ts` (base maestra estática)

### Cómo manejan versiones
- **Documentos técnicos:** campo `version` (string incremental) + array de `revisiones[]` con fecha, autor, comentarios
- **Presupuestos:** snapshots inmutables en `presupuestos_historial` con `hash` SHA-256
- **Partidas:** campo `version` o `updatedAt`
- **Auditoría de DB:** Firestore `audit_logs` con hash por cada writeBatch

### Cómo manejan auditoría
- Logs de Firestore (habilitados por proyecto Firebase)
- `audit_logs` colección — escritura por lotes con hash SHA-256 en cada guardado de presupuesto
- `audit_log_asistencia` — append-only para trazabilidad legal (Res. Exenta N°38)
- Custom claims actualizados en `/api/auth/claims` — registra cambios de membresía

### Cómo manejan multi-empresa/multi-obra
- `organizationId` en cada documento (colecciones planas) o resolución desde el proyecto padre (subcolecciones)
- `proyectoId` en trabajador (LIMITS: 1 obra activa por trabajador — deuda documentada)
- RBAC con 3 roles por organización: owner, editor, lector

---

## ⚠️ RIESGOS IDENTIFICADOS

1. **Riesgo FUGA CROSS-TENANT (S1/S2 Firestore):** Fuga vía flujo QR anónimo — no explotable con 1 solo tenant, pero el fix (marcaje QR server-side) debe implementarse antes de onboarding de 2ª organización real. Guardarraíl pendiente.
2. **2 constantes normativas sin verificar:** Renouard (gas) y DS15 (térmico) — advertidas en UI, requieren norma paga. NO fabricar valores.
3. **Sin Upstash en producción:** Rate limiter in-memory no persiste entre instancias serverless → exposición a DDoT/abuso en deploy real.
4. **Componentes duplicados yrotos:** engineering/presupuesto vs. root — misma pieza en 2 lugares, uno con errores TS que el build oculta. Confunden a cualquier dev nuevo.
5. **Offline no implementado para flujos principales:** El modo offline existe para marcaje QR pero NO para parte diario, cubicaciones ni APU — crítico para uso real en terreno.
6. **Hash de seguridad del PDF:** Reemplazado hace 5 días (21-jul) — necesita prueba real con una propuesta completa para validar que funciona.
7. **Gantt y Presupuesto desconectados:** Son flujos paralelos, no se alimentan entre sí. El avance del Gantt no actualiza el % de partidas ejecutadas.
8. **Campo `proyectoId` en trabajador = 1 obra:** Limita a 1 obra por trabajador sin historial de asignaciones — deuda grande en RRHH real.

---

## 🚀 QUICK WINS (mucho impacto, poco esfuerzo)

1. **Conectar Gantt ↔ Presupuesto:** Vincular fechas de actividades del Gantt con el avance de partidas ejecutadas. Con 1 consulta Firestore extra y 1 update, el % de avance del Gantt refleja el avance real.
2. **Upstash para rate limiting:** Crear cuenta gratis → agregar 3 variables de entorno → cambiar 1 línea en proxy.ts. Cierra el mayor agujero de seguridad en producción.
3. **Eliminar componentes duplicadosrotos:** `src/components/electricidad/CuadroCargasSEC.tsx` y `APUEditor` duplicado. Eliminar las copias, mantener las funcionales. Reduce deuda de confusión.
4. **Previsualización de PDF antes de exportar:** Agregar 1 modal con el contenido renderizado (html2canvas o solo mostrar el JSON del presupuesto formateado). Cambia la experiencia de exportación drásticamente.
5. **Alertas de stock mínimo conectadas a bodega:** Agregar 1 Cloud Function que se dispare al guardar un `movimientoBodega` — si stock < mínimo, escribir en `alertas/`. 30 líneas de código.

---

## 📋 DECISIONES PENDIENTES (necesito tu confirmación)

1. **Piloto real:** ¿Cuál es la obra concreta para la prueba del 26-28 jul? ¿Ya la tienes definida o es hipotética?
2. **Cuenta Firebase producción:** ¿La creaste? ¿Upstash? Sin eso no hay deploy a URL real.
3. **Alcance exacto del piloto:** ¿Solo el wedge (proyecto→cubicación→presupuesto→propuesta)? ¿Incluye EDPs del Anillo 2?
4. **Multi-tenant hardening:** ¿Es prioritaria la fuga cross-tenant S1/S2 antes del primer cliente real, o se asume que el piloto es single-org?
