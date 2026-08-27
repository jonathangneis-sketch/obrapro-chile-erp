# 16 REUSABLE CAPABILITIES FOR TENDERS

Análisis de capacidades existentes en el ERP que pueden ser reutilizadas **sin escribir código nuevo** para potenciar el módulo de Licitaciones.

## 1. Módulo APU y Presupuestos
- **Existe:** `APUService.ts`, `apuEngine.ts`, `presupuestoMaestroService.ts`.
- **Reutilizable:** SÍ.
- **Aplicación:** Licitaciones no debe crear su propio cotizador desde cero. Cuando el usuario analiza un prospecto, debe poder instanciar un "Borrador de Presupuesto" usando el motor APU existente.

## 2. Generador de Documentos PDF
- **Existe:** `PdfGeneratorService.ts`.
- **Reutilizable:** SÍ.
- **Aplicación:** Para la fase final de postulación, se puede enviar un JSON al generador de PDFs para emitir la Oferta Técnica en el formato y membrete que OBRAPro ya domina.

## 3. Semáforo Laboral y F30-1
- **Existe:** `RrhhComplianceService.ts`.
- **Reutilizable:** SÍ (CRÍTICO).
- **Aplicación:** En el Drawer de la Licitación, el sistema puede hacer un ping al HR Compliance. Si el semáforo arroja que la empresa tiene el F30-1 vencido, el botón de "Postular" se bloquea (salvando a la empresa de ser descalificada por la Dirección del Trabajo).

## 4. Bóveda Documental (Storage)
- **Existe:** `storageService.ts` y Firebase Storage.
- **Reutilizable:** SÍ.
- **Aplicación:** Los PDFs anexos descargados de Mercado Público pueden inyectarse a la misma bóveda que usan los Proyectos.
