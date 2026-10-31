# Módulo térmico descartado (oct-2026)

El flujo guiado de Térmico se retiró del producto junto con Topografía,
Estructural y Mecánica de Suelos (commit `105d9d10`, decisión del dueño). El
código se conserva aquí **con extensión `.txt` a propósito**: así queda como
referencia histórica sin que `tsc`, ESLint, Vitest ni el guardia de coherencia
lo traten como código vivo.

Qué hay:

- `lib-termico-flujo.ts.txt` — pasos, plantillas y pendientes del flujo.
- `useFlujoTermico.ts.txt` — estado persistido del flujo.
- `flujo-thermal-components/*.tsx.txt` — las siete pantallas del flujo.

No es documentación vigente. El motor térmico (`src/lib/engines/thermal.ts`)
sigue en el repositorio y su alcance está descrito en `CLAUDE.md`: el CEV se
muestra como estimación de referencia y no se afirma cumplimiento OGUC por
zona sin las tablas legibles. Si alguna vez se reactiva el módulo, estos
archivos son el punto de partida, no un diseño aprobado.
