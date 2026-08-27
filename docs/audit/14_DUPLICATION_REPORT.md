# 14 DUPLICATION REPORT

Reporte de duplicaciones arquitectónicas o deuda técnica de copias.

## 1. Tipos de Dominio vs Tipos Globales
- **Problema:** En el archivo `src/lib/domain/hr/remuneracionesTypes.ts` se indica explícitamente en los comentarios un gap de duplicidad: *"Aquí vivía una SEGUNDA declaración de AsistenciaDiaria, distinta de la de @/types/rrhh (...) El mismo nombre significaba dos formas distintas."*
- **Solución Actual:** El equipo lo solucionó exportando el tipo desde la carpeta global `@/types/rrhh`.
- **Riesgo:** Si no se respetan los lineamientos de arquitectura, los desarrolladores seguirán duplicando interfaces de Zod / Typescript (una versión para el Frontend UI y otra para el Backend Domain).

## 2. Motores Especializados
- **Problema:** Hay múltiples engines para cálculo de ingeniería (`electric.ts`, `sanitary.ts`, `gas.ts`).
- **Riesgo:** Comparten mucha base matemática estructural. Si no existe un engine base o una interfaz `IEngine` fuerte, corregir un redondeo erróneo exigirá tocar 5 motores distintos.

## 3. La Duplicidad de "Estado de Pago"
- En `domain/obra/tipos.ts` existe un `EstadoDePagoObraFase3` para el subcontratista.
- En `types/finanzas` existe otro `EstadoDePago` para la factura al Mandante.
- El equipo tuvo que renombrarlos porque causaron un bug en agosto 2026. **[CONFIRMADO]** Nunca deben fusionarse bajo el mismo nombre porque, aunque suenen igual, son conceptos financieros opuestos (Pago vs Cobro).
