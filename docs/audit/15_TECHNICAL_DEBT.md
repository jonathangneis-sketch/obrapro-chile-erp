# 15 TECHNICAL DEBT

Inventario de deuda técnica y arquitectura frágil que debe ser abordada antes de la escalabilidad masiva.

## 1. El Riesgo NoSQL vs Relacional
- **Problema:** Un ERP por definición es puramente relacional (Ej. Factura ➔ Orden de Compra ➔ Partida ➔ Proyecto). Al usar Firestore (NoSQL), OBRAPro depende totalmente de desnormalizaciones manuales (copiar los datos) y Transacciones Batch en las Server Actions.
- **Deuda Técnica:** A medida que crecen los módulos, los programadores pueden olvidar incluir una tabla en un `batch.update()`, corrompiendo la consistencia de datos de la empresa.

## 2. "Mock" AI y "Mock" Scrapers
- **Problema:** El módulo de Licitaciones e Ingeniería de Estudios presenta en la interfaz un "Chat de Bases", un "Análisis RAG" y una "Evaluación IA".
- **Realidad [CONFIRMADO]:** La extracción del texto de los PDFs desde Mercado Público NO existe hoy. Es una simulación en el frontend.
- **Deuda:** Se necesita levantar la infraestructura de un Cloud Run + Puppeteer + llamadas a la API de VertexAI/Gemini (Fase 1 del Plan de Licitaciones).

## 3. Reactividad en el Cliente vs CRON
- Las alertas (Semáforos de Vencimiento y multas) se calculan cuando el usuario entra al Dashboard.
- **Deuda:** Si nadie abre el Dashboard un viernes, nadie recibe la alerta de que la boleta venció. Se debe migrar a un Worker Serverless que lea esto a medianoche y mande un email.
