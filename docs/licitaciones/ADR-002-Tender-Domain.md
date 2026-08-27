# ADR-002: Licitaciones Domain and Architecture

**Status:** Proposed  
**Date:** 2026-08-17  
**Context:** OBRAPro requiere construir un sistema de Licitaciones (Tenders) que funcione como el ingreso top-of-funnel del ERP (Prospecto a Obra en Ejecución). El diseño previo asumía la creación de un "Scraper" masivo y dependía puramente de IA (RAG) para decidir si la empresa podía postular o no. Adicionalmente, el diseño original acoplaba conceptos de "Empresa" en módulos ajenos y olvidaba la inmutabilidad de la presentación.

## 1. Decisiones Arquitectónicas

### A. Licitaciones como Orquestador, no como Silo
El módulo no duplicará entidades. 
- La Oferta Económica es un "Snapshot" del `PresupuestoMaestro` (`domain/economia`).
- La validación de cumplimiento de empresa (F30-1, SII) no será exclusiva de RRHH, sino que se elevará a un `ComplianceDomain`.
- La experiencia de la empresa para cumplir las bases ("3 obras terminadas") se resolverá interrogando a `Project -> ProjectCompletion -> ExperienceRecord`, no creando una entidad estática nueva en Licitaciones.

### B. Separación de Ingestión (API vs Enrichment)
Se establece la directiva formal para conectividad con Mercado Público:
1. **API Oficial (`MercadoPublicoApiAdapter`):** Usada obligatoriamente para descubrimiento, listados diarios, estado, metadatos y cronología.
2. **Browser Worker / Fetcher (`BrowserEnrichmentAdapter`):** (Cloud Run + Headless). Disparado como proceso de background **sólo** cuando se requiere descargar el PDF de los anexos (que no es entregado por la API) o leer metadatos protegidos de la ficha web.

### C. Ciclo de Vida: Opportunity ➔ Tender ➔ SubmissionPackage
Para soportar negocios B2B directos (no solo ChileCompra), el dominio se bifurca:
- `Opportunity`: Entidad liviana de detección (Go / No-Go preliminar).
- `Tender`: El agregado central que contiene cronogramas (`TenderTimeline`), requisitos y versiones de bases (`TenderVersion`).
- `SubmissionPackage`: Cuando se envía la propuesta al mandante, se genera un Snapshot inmutable con los PDFs enviados, monto, firmas internas y el Presupuesto Maestro congelado que respaldó esa decisión.

### D. Requisitos Determinísticos (TenderRequirement & Evidence)
Aunque la IA extraiga los textos de las bases, la validación de cumplimiento empresarial se hará mediante un motor **Determinístico** (`TenderQualificationEngine`). 
Un requerimiento (`TenderRequirement`) no se considera "Cumplido" hasta que el motor pueda generar un `TenderEvidence` (ej: un link a un certificado o a una entidad `ExperienceRecord` del ERP).

## 2. Consecuencias
- **Positivas:** Altísima escalabilidad y robustez. El ERP tendrá la capacidad de defender (con evidencia interna documental) por qué recomienda a la gerencia un GO / NO GO, ahorrando decenas de horas hombre en evaluación de bases.
- **Riesgos:** La complejidad del dominio de Licitaciones crece exponencialmente en comparación con el diseño V1. Mapear `Evidence` y `Compliance` requiere que el ERP tenga su propia data al día (ej. que las obras terminadas estén bien cargadas en el sistema); de lo contrario, el motor arrojará siempre "NO GO" (falsos negativos) por falta de información.
