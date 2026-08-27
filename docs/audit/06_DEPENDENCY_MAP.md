# 06 DEPENDENCY MAP

Mapeo de dependencias de negocio en OBRAPro, detectado mediante el flujo de uso de los servicios.

## 1. El Grafo de Dependencia Principal (E2E)
```text
Licitaciones (Captación)
 ↓ [pasarAEjecucionE2E]
Proyectos (Cáscara)
 ↓ [Presupuesto Maestro]
Centros de Costo (Finanzas)
 ↓ [APU]
Recursos y Partidas
 ↓ [Abastecimiento]
Órdenes de Compra
```

## 2. Dependencias Cruzadas
- **RRHH ➔ Finanzas:** El costo de mano de obra (`LiquidacionSueldo`) debería inyectarse como costo real al Centro de Costo, sin embargo, actualmente el flujo se basa en `AsistenciaDiaria` y `costoManoObra.ts`.
- **Obra ➔ RRHH:** `ParteDiario.dotacion` mapea a personal inyectado por RRHH.
- **Obra ➔ Programación:** La base del `motor-gantt.ts` consume directamente las partidas (APU) generadas en la obra para asignarles duraciones críticas.

## 3. Riesgos de Acoplamiento
- **UI ejecutando lógica transaccional:** En algunos módulos (como licitaciones antes de la refactorización), las llamadas a `batch()` se encontraban muy cerca de la UI o en hooks directos. La tendencia actual (Server Actions) ha aislado esto.
- **No hay dependencias circulares graves** porque la arquitectura confía en Firestore como integrador desacoplado (eventual consistency).
