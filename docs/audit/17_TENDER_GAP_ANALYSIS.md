# 17 TENDER GAP ANALYSIS

Este análisis determina el "Gap" (brecha) entre lo que un módulo de licitaciones Enterprise necesita y lo que OBRAPro tiene hoy.

| Capability | Existe | Ubicación | Estado | Reutilizable | Gap |
|---|---|---|---|---|---|
| **Sincronización Diaria (Mercado Público)** | SÍ | `mercadoPublicoService.ts` | 🟠 | SÍ | Funciona, pero el CRON no es autónomo y los endpoints de detalle gastan demasiada cuota de la API pública. |
| **Buscador y Kanban** | SÍ | `useLicitacionesStore.ts` y UI | 🟢 | SÍ | Completamente listo. |
| **Extracción Profunda de PDFs** | NO | N/A | ⚪ | NO | Actualmente la extracción del Anexo y Resoluciones es un MOCK de UI. GAP CRÍTICO. Se requiere Puppeteer/Playwright headless. |
| **Inteligencia RAG (Leer Bases con IA)** | NO | N/A | ⚪ | NO | Las respuestas del chat de bases son simuladas. Se requiere Langchain + Vector DB (Pinecone/Firebase Vector) + Gemini 1.5. |
| **Integración E2E hacia ERP** | SÍ | `actions/licitaciones.ts` | 🟢 | SÍ | Transacción Atómica `batch` lista para pasar la licitación a Proyecto y Finanzas. |
| **Histórico de Competencia (Precios)** | NO | N/A | ⚫ | NO | No existe base de datos histórica de adjudicaciones ajenas, vital para calcular la Baja Temeraria real contra el mercado. |

## Conclusión del Gap
El sistema ya logró lo más difícil: el **Backend E2E transaccional (El puente Licitaciones ➔ ERP)**. 
El gap principal recae 100% en el **Ingresador (Top of the Funnel)**: conectar el sistema a un Scraper real y a una IA verdadera.
