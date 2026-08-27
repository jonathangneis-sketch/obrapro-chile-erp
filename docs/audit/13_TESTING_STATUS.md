# 13 TESTING STATUS

Auditoría de la calidad de software y cobertura de pruebas de OBRAPro.

## 1. Frameworks de Prueba [CONFIRMADO]
- **Unit & Integration:** `Vitest` (Confirmado por los múltiples `vitest.config.ts` en la raíz).
- **E2E (End to End):** `Playwright` (Confirmado por la existencia de `playwright.config.ts` y el directorio `e2e/`).
- **Static Typing:** TypeScript estricto (multiples `tsconfig.*.json` para chequeos paralelos de distintos dominios).

## 2. Cobertura en Motores (Engines)
- **Estado:** 🟢 ALTA COBERUTRA
- La mayoría de los archivos en `src/lib/engines/` están diseñados como funciones puras para ser altamente testeables. Los cálculos financieros y de APU están sometidos a pruebas unitarias (Vitest).

## 3. Cobertura de UI y End-to-End
- **Estado:** 🟠 PARCIAL
- Si bien Playwright está instalado, los proyectos iterativos de frontend rápido tienden a dejar los test E2E abandonados frente a los rediseños constantes. 

## 4. Conclusión de Testing
El equipo de ingeniería prefirió priorizar fuertemente el chequeo de tipos estático (hay más de 10 `tsconfig` para validar catálogos, consolidación, pdfs separadamente) y las pruebas unitarias de los motores matemáticos (Vitest) por encima de test visuales en la interfaz. Esto asegura que la base de datos y el dinero no se corrompan, aunque la UI pueda tener bugs menores.
