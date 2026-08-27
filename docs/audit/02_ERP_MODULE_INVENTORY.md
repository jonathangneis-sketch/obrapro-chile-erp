# 02 ERP MODULE INVENTORY

Este documento lista y clasifica los dominios y módulos funcionales identificados físicamente en el repositorio mediante las carpetas en `src/app/dashboard`, `src/lib/domain`, `src/lib/services`, y `src/lib/repositories`.

## 1. Módulos Core (Infraestructura)
| Módulo | Ubicación Principal | Propósito | Estado |
|--------|----------------------|------------|---------|
| **Multi-Tenancy/Auth** | `src/lib/repositories/base.ts`, `auth/` | Asegurar que cada usuario solo vea los datos de su empresa (`organizationId`). | 🟢 PRODUCTION READY |
| **Storage / CDE** | `src/lib/services/cdeService.ts` | Entorno de Datos Comunes, almacenamiento de PDFs y adjuntos. | 🟡 FUNCTIONAL |
| **PDF Engine** | `src/lib/services/pdfService.ts` | Generador nativo de documentos exportables (Propuestas, Facturas). | 🟡 FUNCTIONAL |

## 2. Módulos de Negocio (ERP)

### A. Proyectos y Obras
- **UI:** `src/app/dashboard/proyectos`
- **Dominio:** `src/lib/domain/obra`, `src/lib/services/obraService.ts`
- **Repo:** `ProjectRepository.ts`
- **Estado:** 🟢 PRODUCTION READY
- **Descripción:** El corazón del ERP. Toda orden de compra, costo o recurso amarra a un Proyecto.

### B. Presupuesto y APU (Análisis de Precios Unitarios)
- **UI:** `src/app/dashboard/apus`
- **Servicios:** `APUService.ts`, `presupuestoMaestroService.ts`
- **Repo:** `APURepository.ts`
- **Estado:** 🟡 FUNCTIONAL
- **Descripción:** Permite el análisis de costos directos (CD) calculando rendimientos (Materiales, Mano de Obra, Maquinaria). Pieza fundamental que será reutilizada por Licitaciones.

### C. Finanzas y Cuentas por Cobrar (CxC)
- **UI:** `src/app/dashboard/finanzas`
- **Servicios:** `finanzasApplicationService.ts`
- **Repo:** `FinanzasRepository.ts`
- **Estado:** 🟡 FUNCTIONAL
- **Descripción:** Control de la "billetera", centros de costo, ingresos, facturas emitidas y pendientes. 

### D. RRHH y Cumplimiento Laboral
- **UI:** `src/app/dashboard/rrhh`
- **Servicios:** `rrhhApplicationService.ts`, `RrhhComplianceService.ts`
- **Repo:** `HRRepository.ts`
- **Estado:** 🟢 PRODUCTION READY
- **Descripción:** Controla asistencia, F30-1, Previred y Ley Karin. El Semáforo Laboral bloquea acciones corporativas (ej. adjudicaciones) si la empresa no cumple.

### E. Abastecimiento y Compras
- **UI:** `src/app/dashboard/abastecimiento`
- **Servicios:** `abastecimientoService.ts`
- **Repo:** `abastecimientoRepository.ts`
- **Estado:** 🟡 FUNCTIONAL
- **Descripción:** Gestión de Órdenes de Compra (OC), despachos y aprobaciones.

### F. Ingeniería de Estudios / Licitaciones
- **UI:** `src/app/dashboard/licitaciones-estudios`
- **Servicios:** `mercadoPublicoService.ts`
- **Repo:** `LicitacionRepository.ts`
- **Estado:** 🟠 PARTIAL
- **Descripción:** Módulo recién migrado. Utiliza simuladores (mocks) para la lectura de PDFs, pero cuenta con un E2E atómico funcional que liga una Licitación Adjudicada con la creación de Proyectos.

---
*Nota: Este inventario fue levantado a través de una inspección estática del árbol del proyecto. Toda aseveración está [CONFIRMADA] por la existencia física de los repositorios y servicios mencionados.*
