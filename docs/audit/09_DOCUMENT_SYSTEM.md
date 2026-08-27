# 09 DOCUMENT SYSTEM

OBRAPro cuenta con un sistema de gestión documental (CDE - Common Data Environment) avanzado y nativo.

## 1. Almacenamiento
- **Base:** `cdeService.ts` / `storageService.ts`
- **Ubicación Física:** Firebase Cloud Storage.
- Todos los documentos se organizan lógicamente bajo la jerarquía de un `Proyecto`.

## 2. Generación Nativa de PDFs
- **Base:** `PdfGeneratorService.ts` (14 KB) y subcarpetas `src/lib/services/pdf/generators/`.
- El sistema no requiere servicios externos (como PDFMonkey o DocuSign básicos) para emitir sus documentos base. El ERP genera sus propias Facturas, Cotizaciones de Estudio, y Liquidaciones de Sueldo en el servidor.

## 3. Estado de la Trazabilidad y Firmas
- **[PARCIAL]** El sistema contiene placeholders para firmas (ej. en `LiquidacionSueldo` encontramos `firmadaEn`, `firmaIp`), sin embargo, no se ha detectado un motor de criptografía o integración con firma electrónica avanzada del Gobierno en el código base (salvo integraciones parciales/mock en RRHH).
