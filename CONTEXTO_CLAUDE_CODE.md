# Contexto de trabajo — ObraPro (para Claude Code / sesión de IA)

> Léelo al inicio de cada sesión. `CLAUDE.md` (raíz) describe CÓMO está construido
> el sistema. Este archivo describe DÓNDE estamos y HACIA DÓNDE vamos. Es corto a
> propósito — contexto preciso vale más que contexto largo.

## Qué es el proyecto (en una frase)
ERP de construcción chileno. Su núcleo único (el "wedge") es: tomar una obra desde
la cubicación → generar presupuesto con cierre NCh1156 → programación (Gantt) →
propuesta exportable. Es lo que ningún ERP administrativo ni Excel hace conectado.

## Estado actual (verificado con `npm run build` + `npm run test` reales)
- Build limpio, 338 tests verdes, ~196K líneas, TypeScript `strict`.
- Motores de cálculo (RIC/RIDAA/OGUC/NCh433) verificados. Cadena de datos unificada.
- Firebase, Flow, IA (Gemini) y email YA configurados (proyecto dev `estudios-mvp`).
- Seguridad: auth fail-closed, secretos limpios, 28/35 API con auth, IA con reintentos.
- Documentos de referencia (leer si el tema aplica):
  `INFORME_AUDITORIA_SENIOR_CEO.md`, `PLAN_30JULIO_OBRAPRO.md`,
  `CATALOGO_CUBICACION_OBRAPRO.md`, `PLAN_COMPETITIVO_OBRAPRO.md`.

## Prioridad ÚNICA
El piloto del wedge (cubicación→presupuesto→propuesta) usable y desplegado.
**NO agregar módulos nuevos.** El sistema ya tiene demasiado alcance a medio hacer;
el riesgo es el sobre-alcance, no la falta de features.

## Cómo trabajar aquí (reglas duras — no negociables)
1. **NO FABRICAR DATOS.** Nada de constantes normativas, precios, tasas o
   resultados inventados. Si falta la fuente, dejar estado honesto ("no
   implementado"/advertencia), nunca simular. Un éxito falso es peor que un error.
2. **VERIFICAR SIEMPRE.** Tras cada cambio, correr `npm run build` y `npm run test`.
   Corren en la máquina del usuario, no en el sandbox — no asumir que pasan.
   No marcar nada como hecho si el build falla o un test se rompe.
3. **NO tocar sin revisión de un senior:** `src/proxy.ts`, `firestore.rules`,
   constantes en `src/lib/engines/`, y el flujo de dinero (EDP/billing/cierre).
4. **Capas:** UI → hooks/servicios → repositorios → dominio. Componentes NO llaman
   Firestore directo. Usar tokens CSS, no colores estáticos de Tailwind.
5. **Si trabajas en paralelo con otro agente:** ownership por carpeta, commit antes
   de empezar y seguido, y UN SOLO agente buildea a la vez (los builds simultáneos
   thrashean la máquina y corrompen `.next`).

## Compuertas conocidas (no olvidar)
- S1/S2 (reglas Firestore): fuga cross-tenant vía flujo QR anónimo. NO explotable
  con un solo tenant (piloto). Fix = mover marcaje QR a endpoint server-side.
  **Guardarraíl: no onboardear una 2ª organización real hasta cerrarlo.**
- 2 constantes normativas sin verificar (Renouard gas, DS15 térmico): advertidas,
  requieren norma paga. NO inventar sus valores.

## Criterio de "hecho"
Un cambio está hecho cuando: build verde + tests verdes + no fabrica datos + está
dentro de su capa + no rompe un flujo vivo. No cuando "se ve bien".
