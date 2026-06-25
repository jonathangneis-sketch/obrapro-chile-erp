# Auditoría — Planillas de Cálculo (Herramientas de Especialidad)

> Objetivo: diagnosticar por qué las 8 herramientas de `src/app/dashboard/herramientas/`
> se sienten dispares — algunas a nivel de software de ingeniería profesional, otras
> como un prototipo. Comparación hecha contra el estándar más alto ya construido en
> el proyecto (Eléctrico/Sanitario/Gas/Alcantarillado), no contra un ideal externo.

---

## 1. El estándar "alta gama" ya existe en el proyecto

Cuatro herramientas (Eléctrico, Sanitario, Gas, Alcantarillado) comparten un mismo
lenguaje de diseño — "Terminal de Ingeniería de Alta Densidad":

- Tabla tipo planilla con inputs editables inline (no formularios sueltos).
- Tipografía `JetBrains Mono` para todo número/celda.
- "Flash-on-change": la celda calculada parpadea en verde 350-420ms cuando cambia.
- 100% variables CSS (`var(--bg-surface)`, etc.) — cero color Tailwind estático.
- Persistencia real: `useEstadoHerramienta` (guarda en Firestore por proyecto) +
  `useProyectoActivo` (sabe a qué proyecto pertenece el cálculo).

El problema no es que falte un estándar — es que **4 de las 8 herramientas nunca
lo adoptaron**.

---

## 2. Tabla comparativa

| Herramienta | Líneas | Diseño visual | Persistencia por proyecto | Paywall export (`useProGate`) | Profundidad del motor |
|---|---|---|---|---|---|
| **Eléctrico** | 1717 | ✅ Terminal completo | ✅ | ✅ | 9 funciones, 4 módulos (tablero, conductor, ΔV, iluminación) |
| **Sanitario** | 819 | ✅ Terminal completo | ✅ | ❌ **falta** | 4 funciones — delgado |
| **Gas** | 849 | ✅ Terminal completo | ✅ | ❌ **falta** | 4 funciones — delgado |
| **Alcantarillado** | 1113 | ✅ Terminal completo | ✅ | ❌ **falta** | engine propio (`sewer.ts`, 386 líneas) |
| **Ridda** | 359 | ⚠️ Migración a medias (usa `PlanillaTecnica`/`TablaResultados`, buenos, pero el resto del page no tiene el tratamiento terminal) | ⚠️ usa `useProject` + `useToolMigration` (hooks legacy) en vez de `useProyectoActivo` | ✅ | reutiliza `calcularRIDDA` + `LogicQMPExcepciones` |
| **Estructural** | 389 | ❌ **Legacy** — 64 ocurrencias de color Tailwind estático (`bg-slate-50`, `bg-red-50`, `text-slate-800`...) — **viola la regla de diseño del proyecto** | ❌ **ninguna** — no usa `useEstadoHerramienta`, se pierde todo al recargar | ✅ | 8 funciones, 5 módulos (losa, viga, pilar, zapata, sismo) |
| **Mecánica de Suelos** | 407 | ❌ **Legacy** — 90 ocurrencias de color estático, la peor del lote | ❌ **ninguna** | ❌ **falta** | 5 funciones, 5 módulos (USCS, Terzaghi, SPT, asentamiento, percolación) |
| **Térmico** | 13 (¡!) | N/A — no tiene página propia, delega 100% a `MemoriaTermica` (un componente de *salida/exportación*, no una herramienta interactiva) | ❌ no existe el concepto de "estado de la herramienta" | ❌ | `thermal.ts`, 128 líneas — el motor más liviano |

---

## 3. Hallazgos por severidad

### 🔴 Crítico — rompe reglas del proyecto o pierde datos del usuario

1. **Estructural y Mecánica de Suelos violan CLAUDE.md directamente**: usan
   `bg-slate-50`, `bg-red-50`, `text-slate-800`, `bg-blue-600`, etc. — colores
   Tailwind estáticos, prohibidos explícitamente ("jamás colores estáticos").
2. **Estructural, Mecánica de Suelos y Térmico no persisten nada por proyecto.**
   Un ingeniero que calcula una zapata, cambia de pestaña, y vuelve — pierde todo.
   Las otras 5 herramientas ya resolvieron esto con `useEstadoHerramienta`; estas
   tres simplemente nunca lo integraron.
3. **Térmico no tiene herramienta interactiva.** La página actual (13 líneas) solo
   renderiza el componente de memoria de salida. No hay una planilla donde calcular
   — es el caso más grave de los 8.

### 🟡 Importante — inconsistencia de producto/negocio

4. **El paywall de exportación (`useProGate`) está aplicado a 3 de 8 herramientas**
   (Eléctrico, Ridda, Estructural) y falta en las otras 5. Si el plan de negocio es
   que exportar PDF/Word sea beneficio Pro, hoy la mitad de las herramientas lo
   regalan gratis sin querer.
5. **Ridda quedó migrando a medias**: mezcla el hook viejo (`useProject`,
   `useToolMigration`) con componentes ya alineados al nuevo estándar
   (`PlanillaTecnica`, `TablaResultados`). Es la única que no usa
   `useProyectoActivo`.

### 🟢 Menor — pulido, no bloqueante

6. **Sanitario y Gas tienen muy buen diseño pero motores delgados** (4 funciones
   cada uno, contra las 8-9 de Eléctrico/Estructural). El cálculo en sí cubre menos
   casos normativos que el resto, aunque la UI no lo delate.

---

## 4. Plan de trabajo recomendado (paso a paso)

**Fase 0 — mecánico, alto impacto, bajo esfuerzo**
Agregar `useProGate`/`requirePro(..., "pdfExport")` a Sanitario, Gas,
Alcantarillado, Mecánica de Suelos y Térmico — mismo one-liner ya usado en
Eléctrico/Estructural/Ridda. Cierra el agujero de negocio del hallazgo #4.

**Fase 1 — Estructural**
Reescribir con el lenguaje "Terminal de Ingeniería" (tabla planilla, `JetBrains
Mono`, variables CSS, flash-on-change) + conectar `useEstadoHerramienta` +
`useProyectoActivo`. Corrige el hallazgo #1 y #2 a la vez — es la prioridad más
alta del lote.

**Fase 2 — Mecánica de Suelos**
Mismo tratamiento que Estructural (es prácticamente el mismo patrón de código,
con 90 manchas de color en vez de 64).

**Fase 3 — Ridda**
Terminar la migración: sacar `useProject`/`useToolMigration`, pasar a
`useProyectoActivo` + `useEstadoHerramienta`, llevar el resto del page (fuera de
`PlanillaTecnica`/`TablaResultados`) al estándar visual terminal.

**Fase 4 — Térmico**
Construir una página de herramienta real (planilla interactiva conectada a
`thermal.ts`), separada del componente de memoria/exportación actual. Es la fase
de mayor esfuerzo porque hoy no existe nada que extender.

**Fase 5 — opcional, mejora de fondo**
Profundizar `sanitary.ts` y `gas.ts` para acercar su cobertura normativa a la de
`electric.ts`/`structural.ts` (más casos, más validaciones cruzadas).

---

## 5. Qué NO se tocó en esta auditoría

Esto es solo diagnóstico — no se modificó ningún archivo de `herramientas/` ni
ningún motor de cálculo. La siguiente sesión de trabajo debería arrancar por la
fase que se priorice.
