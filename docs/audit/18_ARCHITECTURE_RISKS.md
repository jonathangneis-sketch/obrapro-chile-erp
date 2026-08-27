# 18 ARCHITECTURE RISKS

Riesgos graves detectados en la arquitectura que deben mitigarse.

## 1. Lock-in Fuerte con Firestore
Firestore es excelente para la velocidad inicial, pero para un ERP maduro, la complejidad relacional de reportes financieros cruzados será imposible de mantener sin:
A. Descargar todo al cliente (Lento y caro).
B. Escribir docenas de Cloud Functions para desnormalizar datos a otras tablas.
**Riesgo:** Los costos de Firebase pueden dispararse (Read operations) cuando existan 50 empresas con miles de recursos en sus APUs. 
**Recomendación:** Considerar a futuro (ADR-001) sincronizar el Dominio Financiero/APU a un PostgreSQL gestionado (ej. Supabase o Cloud SQL).

## 2. Inconsistencia de Datos por Ausencia de Transactions/Batches Globales
Si un servicio olvida usar el patrón `db.batch()` o un programador inserta un `updateDoc()` individual dentro de un loop, el ERP puede fallar a la mitad, dejando un pago sin recibo o un proyecto sin presupuesto maestro. 
**Recomendación:** Forzar que la interfaz de Repositorios (como `base.ts`) requiera inyectar un objeto Batch en las operaciones masivas o cross-domain.

## 3. Ausencia de Webhooks y Background Workers (Queues)
Actualmente, las mutaciones pesadas suceden durante el request HTTP del usuario (Server Actions).
**Riesgo:** Si Gemini tarda 15 segundos en extraer las bases de una licitación en el Deep Fetch, el Vercel Serverless Function hará Timeout (límite de 10 o 60 segundos según plan) y el usuario verá una pantalla de error.
**Recomendación:** Implementar una Queue de Background Tasks.
