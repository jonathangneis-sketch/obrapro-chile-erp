# 11 AUDIT SYSTEM

OBRAPro cuenta con un sistema de auditoría transaccional centralizado y estricto.

## 1. Audit Log (El Motor de Trazabilidad)
- **Implementación:** `src/lib/repositories/base.ts` -> función `recordAudit()`.
- **Funcionamiento:** CUALQUIER operación de mutación que use el ORM base (`createDocument`, `updateDocument`, `deleteDocument`) dispara automática y obligatoriamente una escritura secundaria en la colección global `audit_logs` de Firestore.

## 2. Variables Registradas
Por cada cambio en el sistema, la base de datos registra de forma inmutable:
- **WHO:** `userId` (El token JWT exacto del usuario que hizo clic) y `organizationId`.
- **WHAT:** `action` (`CREATE`, `UPDATE`, `DELETE`) y `collection` afectada.
- **WHEN:** `timestamp` (ISO-8601).
- **BEFORE & AFTER:** `payload` (el nuevo estado) y `previousData` (el estado exacto que tenía el documento antes del update).

## 3. Conclusión de Auditoría
- **[CONFIRMADO]** OBRAPro tiene un nivel "Bank-Grade" de trazabilidad de datos. Si un presupuesto se modifica o una liquidación cambia de valor, el Administrador siempre podrá revisar `audit_logs` para saber quién, cuándo y qué se alteró exactamente, cumpliendo con estándares de compliance financiero.
