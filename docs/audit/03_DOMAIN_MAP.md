# 03 DOMAIN MAP

Este documento representa el Mapa de Dominios de Negocio identificados estáticamente en la carpeta `src/lib/domain/`.

## 1. Topología del Dominio
La arquitectura de OBRAPro está dividida en Bounded Contexts (Subdominios) alineados con las áreas funcionales de una constructora. 

### A. Dominio: Obra (`domain/obra`)
- **Propósito:** Gestión de la ejecución física. Parte Diario, Clima, Dotación, Maquinaria, Calidad.
- **Evidencia:** `tipos.ts`, `estadosDePago.ts`

### B. Dominio: Recursos Humanos (`domain/hr`)
- **Propósito:** Cumplimiento laboral de la normativa chilena (Ley 21.561 40 horas, Previred, Finiquitos).
- **Evidencia:** `remuneracionesTypes.ts`, `previredIndicadores.ts`, `costoManoObra.ts`

### C. Dominio: Finanzas y Contabilidad (`domain/finanzas` y `domain/economia`)
- **Propósito:** Gestión financiera, tesorería, cobranza, f29, y parámetros económicos.
- **Evidencia:** `vencimientoCobranza.ts`, `facturaToF29.ts`

### D. Dominio: Programación (`domain/programacion`)
- **Propósito:** Planificación (Gantt, Curva S, Lean Construction, Last Planner).
- **Evidencia:** Detectado en la ruta de dominio (`programacion`) y en la UI (`Dashboard`).

### E. Dominio: Licitaciones (`domain/licitaciones`)
- **Propósito:** Motor de Inteligencia y conectividad con Mercado Público para el pipeline de captación de obras.
- **Evidencia:** `LicitacionTypes.ts`

### F. Dominios Específicos de Ingeniería (BOM / Partidas)
- **Subdominios técnicos encontrados:** `electric`, `gas`, `sanitary`, `thermal`, `topografia`.
- **Propósito:** Módulos de "especialidades" que probablemente alimentan la base de datos de Análisis de Precios Unitarios (APU).

## 2. Relaciones Detectadas (Cross-Domain)
1. **Licitaciones ➔ Obra/Finanzas:** El E2E de licitaciones (confirmado en Server Actions) emite un evento transaccional que crea una entidad de Obra (Proyecto) y una Financiera (Centro de Costo).
2. **Obra ➔ HR:** El Parte Diario (`ParteDiario.dotacion`) asume existencia de personal controlado por RRHH, aunque la base del parte es un registro libre (texto/cantidades).
