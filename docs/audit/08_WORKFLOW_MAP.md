# 08 WORKFLOW MAP

## 1. Workflow: Adjudicación de Obra (E2E Core)
```text
[START] Licitación en Mercado Público (Dashboard Licitaciones)
   ↓
[ACTION] Botón "Adjudicar" en Cotizador APU (Drawer)
   ↓
[VALIDATION] ¿Baja Temeraria? ¿Semáforo Laboral F30-1 en verde?
   ↓
[TRANSACTION] `pasarAEjecucionE2E()` (Server Action Firestore Batch)
   ↓
[STATE CHANGE] Crea `Proyecto`, crea `CentroCosto` vinculado.
   ↓
[END] Obra lista en el panel de construcción.
```

## 2. Workflow: Remuneraciones (RRHH)
```text
[START] Fin de mes
   ↓
[STATE] Cierre de `AsistenciaDiaria` y horas extras
   ↓
[ACTION] Emisión de Liquidación
   ↓
[VALIDATION] Descuentos previsionales según fecha legal (UF/UTM/Topes)
   ↓
[STATE CHANGE] `LiquidacionSueldo` (Estado = Emitida) - SNAPSHOT GENERADO
   ↓
[END] Generación de PDF
```

## 3. Workflow: Compra de Materiales
```text
[START] Necesidad en Obra (Falta Cemento)
   ↓
[ACTION] Creación Orden de Compra (OC)
   ↓
[STATE] OC "Pendiente de Aprobación"
   ↓
[VALIDATION] Verifica si excede Presupuesto Maestro del Centro de Costo
   ↓
[ACTION] Aprobación (Si usuario tiene permiso `projectScope`)
   ↓
[END] Envío al Proveedor.
```

*(Nota: OBRAPro no tiene un "Workflow Engine" centralizado como Camunda; los condicionales de flujo están orquestados distribuidamente en los `*ApplicationService`)*
