# 04 ENTITY MAP

Identificación de las entidades de dominio reales que manejan los datos del ERP. La extracción se basó en el tipado TypeScript de `domain/` y `types/`.

## 1. Entidades de Obra (`domain/obra/tipos.ts`)
- `ParteDiario`: Entidad raíz del día. Contiene clima, actividades, y arreglos anidados de dotación y maquinaria. Mantiene inmutabilidad (`version`, `razon`).
- `LineaDotacion` / `LineaEquipo`: Value objects anidados en el Parte Diario.
- `EstadoDePagoObraFase3`: Representa el pago a subcontratistas (A diferencia de la factura al mandante).

## 2. Entidades de Recursos Humanos (`domain/hr/remuneracionesTypes.ts`)
- `LiquidacionSueldo`: Documento inmutable (snapshot del trabajador al momento de emitir). Contiene deducciones complejas (AFP, Fonasa, Cesantía) gobernadas por leyes.
- `DescuentoPrevisional`: Value object que registra el porcentaje dinámico de la AFP/Isapre elegida.
- `AsistenciaDiaria`: (Se reexporta desde `types/rrhh`). Base del cálculo de horas extras.

## 3. Entidades Core (Infraestructura / Multi-Tenancy)
- `SecurityContext` (`repositories/base.ts`): Extrae el `organizationId` y los claims del JWT de Firebase para aislar la base de datos.
- `AuditLog`: Registro de mutaciones (`CREATE`, `UPDATE`, `DELETE`) para trazabilidad obligatoria de un ERP.

## 4. Diseño del Entity Map (Patrones Observados)
1. **Snapshots de Inmutabilidad:** El ERP usa el patrón "Snapshot" agresivamente. Una `LiquidacionSueldo` clona el nombre y RUT del trabajador (`trabajadorNombre`). No hace un Join en tiempo real, porque un ERP necesita documentos legales estáticos inmutables en el tiempo, aunque la entidad original cambie.
2. **Versionado de Documentos:** Entidades pesadas (como `ParteDiario`) incluyen un campo `version` y `razon` para el control de versiones manual, no solo un `updatedAt`.
