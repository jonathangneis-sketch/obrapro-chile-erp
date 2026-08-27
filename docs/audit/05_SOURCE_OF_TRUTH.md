# 05 SOURCE OF TRUTH

Este informe documenta dónde viven realmente los datos y cómo el sistema garantiza su integridad (Single Source of Truth).

## 1. La Base de Datos Principal [CONFIRMADO]
- **Firestore (Google Cloud):** Base de datos NoSQL basada en documentos.
- Toda entidad de dominio persiste como un Documento en una Colección raíz (ej. `proyectos`, `liquidaciones`).

## 2. Aislamiento de Datos (Multi-Tenancy) [CONFIRMADO]
- **Source of Truth de Autorización:** El JSON Web Token (JWT) de Firebase Auth inyectado con Custom Claims.
- **Barrera de Contención:** `src/lib/repositories/base.ts`.
- **Mecanismo:** Cada `getOrganizationDocuments` y cada `createDocument` fuerza inyectar el filtro `where("organizationId", "==", context.organizationId)`. Esto significa que el *Frontend nunca puede solicitar datos de otra empresa*, incluso si lo intentara, ya que las Firebase Security Rules (`firestore.rules`) actúan como segunda barrera infranqueable.

## 3. Patrones de Escritura y Duplicaciones [INFERIDO / CONFIRMADO]
Al ser Firestore una BD NoSQL, los datos relacionales enfrentan desafíos. OBRAPro lo resuelve mediante:

### A. Transacciones Atómicas (Firebase Batches)
- Cuando el módulo de Licitaciones pasa a ejecución, el backend ejecuta un `adminDb.batch()`.
- Se crea el Proyecto y el Centro de Costo simultáneamente.
- **Riesgo:** Si un programador no usa `batch()` en el futuro para operaciones cross-domain, romperá la consistencia del ERP.

### B. Desnormalización Segura (Snapshots)
- En `LiquidacionSueldo` la fuente de verdad legal del documento es la misma liquidación, no un `join` con el trabajador actual.
- **Ventaja:** Si el trabajador se casa y cambia su apellido, sus liquidaciones históricas (PDFs) no se corrompen.

## 4. Datos Simulados / Mocks (Deuda Técnica) [CONFIRMADO]
- Las extracciones profundas (bases administrativas) del **Módulo de Licitaciones** no provienen de un scraper real, sino de simuladores integrados en el código de frontend/Zustand.
- Ciertos indicadores de KPIs (posiblemente Finanzas o Licitaciones) operan en funciones con prefijo "mock" o estados inicializados estáticos en Zustand.

## 5. Auditoría Activa [CONFIRMADO]
- La colección `audit_logs` es una fuente de verdad obligatoria e inmutable que registra `WHO`, `WHAT`, `WHEN` de cada mutación hecha a través de `base.ts`.
