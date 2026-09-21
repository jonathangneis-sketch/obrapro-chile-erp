# Módulo de RRHH - Resumen Arquitectural

## Responsabilidades y Límites
El módulo de Recursos Humanos en ObraPro Chile ERP (Zero-Colisiones) es responsable de la gestión de trabajadores, contratos, asistencia, y el cálculo estricto de liquidaciones de sueldo y finiquitos bajo la legislación chilena vigente (Dirección del Trabajo, Previred, Ley 21.735, etc.).

Límites del módulo:
- **Aislación (Tenant Isolation)**: Toda operación depende de un `organizationId`. El módulo no puede leer ni escribir datos entre diferentes tenants.
- **Sin estado en el Engine**: El motor de cálculo (`liquidacionEngine.ts`) es puro, no tiene I/O, no muta la base de datos y es 100% testeable sincrónicamente.
- **Integración con Finanzas**: Provee los montos totales (sueldo líquido, leyes sociales a pagar) al módulo de Tesorería para su pago, pero no ejecuta los pagos directamente.

## Diagramas (Mermaid)

### Diagrama de Secuencia: Cálculo de Liquidación

```mermaid
sequenceDiagram
    actor HRAdmin as HR Admin
    participant API as /api/rrhh/liquidaciones
    participant Service as RRHHApplicationService
    participant Engine as liquidacionEngine
    participant Repo as HRRepository (Firestore)

    HRAdmin->>API: POST (organizationId, periodo, trabajadorId)
    API->>API: Validar JWT & Zod Payload
    API->>Service: calcularLiquidacion()
    Service->>Repo: getTrabajador(id)
    Service->>Repo: getAsistencia(periodo)
    Service->>Repo: getIndicadores(periodo)
    Service->>Engine: calcularLiquidacionSueldo(inputs)
    Engine-->>Service: LiquidacionResult (Puro)
    Service->>Repo: saveLiquidacion(result)
    Service-->>API: 200 OK + Data
    API-->>HRAdmin: JSON Response
```
