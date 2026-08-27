# 01 EXECUTIVE SUMMARY

**Propósito:** Este documento ofrece una visión global de la arquitectura, madurez y estado técnico de OBRAPro, respondiendo a la necesidad de construir un mapa verificable antes del desarrollo de nuevos módulos (ej. Licitaciones).

## 1. ¿Qué es OBRAPro actualmente? [CONFIRMADO]
OBRAPro es un ERP nativo cloud diseñado para constructoras y contratistas (B2B SaaS). No es solo una interfaz de control; es un motor transaccional multi-tenant que unifica finanzas, abastecimiento, control de costos, presupuestos (APU) y RRHH en un solo flujo.

**Stack Tecnológico Base:**
- **Framework:** Next.js (App Router) + TypeScript
- **Base de Datos:** Firebase Firestore (NoSQL Document Store)
- **State Management:** Zustand (Stores por módulo)
- **Autenticación:** Firebase Auth
- **UI:** TailwindCSS + Framer Motion + Shadcn/ui
- **Validaciones:** Zod

## 2. Arquitectura de Datos y Fuente de Verdad (Source of Truth) [CONFIRMADO]
La fuente de verdad absoluta de OBRAPro es **Firestore**.
- **Evidence:** `src/lib/repositories/base.ts` y las reglas de seguridad `firestore.rules`.
- Todos los repositorios heredan o consumen helpers multi-tenant de `base.ts`.
- Las escrituras en base de datos están fuertemente centralizadas y seguras mediante Firebase Security Rules y un `organizationId` asociado a cada usuario (Multi-Tenancy por orgId).

## 3. Estado Real de Madurez (Functional Status)
- **🟢 PRODUCTION READY:** Arquitectura Multi-Tenant, Repositorios Base, Autenticación (AuthContext), Sistema Base de Dashboard.
- **🟡 FUNCTIONAL:** Proyectos, Cotizaciones APU, RRHH (Semáforos F30-1), Abastecimiento.
- **🟠 PARTIAL:** Licitaciones (posee el E2E conectado pero extracción de PDFs de MP simulada).
- **🔴 BROKEN / INCOMPLETE:** Motores IA y conectores de pago/banco en vivo (no implementados o simulados).

## 4. Estructura de Capas (Layers) [CONFIRMADO]
El ERP implementa una versión pragmática de "Clean Architecture" adaptada a Next.js:
1. **Presentation / UI:** `src/app/dashboard/*` y `src/components/`
2. **Application / State:** `src/lib/stores/*` (Zustand) y `src/app/actions/*` (Server Actions)
3. **Domain Services:** `src/lib/services/*` (Ej: `finanzasApplicationService.ts`)
4. **Infrastructure / Repositories:** `src/lib/repositories/*` (Ej: `ProjectRepository.ts`)

## 5. Riesgos Críticos Detectados [CONFIRMADO]
1. **Acoplamiento de Firestore en el Cliente:** Aunque existen Repositorios y Servicios Backend, aún existen operaciones directas a Firebase en hooks (`hooks/`) y en Server Actions que operan con `adminDb.batch()`.
2. **Multi-Tenancy Strictness:** Si bien `base.ts` fuerza la inyección del `organizationId`, un error de un desarrollador inyectando llamadas directas de `setDoc` en un componente de UI podría romper el aislamiento.
3. **Arquitectura NoSQL para datos Relacionales:** Un ERP suele ser intensivo relacional (Proyecto -> Presupuesto -> Partida -> Recurso -> Orden de Compra). Firestore obliga a desnormalizar, lo que crea riesgos de inconsistencia si no se usan "Batches" (Transacciones) en todas las escrituras cruzadas.

## 6. Viabilidad del Módulo Licitaciones [CONFIRMADO]
OBRAPro **SÍ TIENE** la infraestructura subyacente para construir el mejor módulo de licitaciones (Camino A). Posee el ecosistema necesario para conectar una Licitación ganada directamente con RRHH (vencimientos), Finanzas (centro de costo) y Abastecimiento (catálogo).
