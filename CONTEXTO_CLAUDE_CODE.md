# Contexto de trabajo — ObraPro (para Claude Code / sesión de IA)

> **ÚNICA FUENTE DE VERDAD del estado del proyecto.** `CLAUDE.md` describe CÓMO
> está construido el sistema; este archivo describe DÓNDE estamos y HACIA DÓNDE
> vamos. Si algo importa, vive aquí; si no está aquí, es historia.
> Documentos históricos (auditorías pasadas, planes de fases viejas, prompts de
> otras IA): `docs/archivo/`. NO planificar leyendo esos — describen estados
> pasados del código.
>
> Última actualización: **21-jul-2026**.

## Qué es el proyecto (en una frase)
ERP de construcción chileno. Su núcleo único (el "wedge") es: tomar una obra
desde la cubicación → presupuesto con cierre NCh 1156 → programación (Gantt) →
propuesta exportable. Es lo que ningún ERP administrativo ni Excel hace conectado.

## El modelo mental — 3 anillos (trabajar de adentro hacia afuera)

**ANILLO 1 — El núcleo (lo único que importa ahora):**
`/proyectos/nuevo` → cubicar (`partidas/[id]/cubicaciones`) → presupuesto
(APU + itemizado + general con cierre NCh 1156) → `programacion` (Gantt CPM) →
exportar propuesta PDF/Excel. Todo el código existe; falta recorrerlo clic a
clic con una obra real y desplegarlo.

**ANILLO 2 — Control de obra (cuando la obra ya está ganada):**
EDP, parte diario, subcontratos F30-1, libro de obras, RDI/NCR, memorias de
especialidades. Existe y funciona; no se pule ni se demuestra hasta cerrar el
Anillo 1.

**ANILLO 3 — Satélites (CONGELADOS hasta después del piloto):**
RRHH completo, CRM, bodega, activos, academia, legal recepciones, SSO,
integración SII. No tocar.

## Estado actual (verificado con build + tests reales, 21-jul-2026)
- Build limpio, 338 tests verdes, ~196K líneas, TypeScript `strict`, 121 páginas
  todas con código real (CERO stubs — verificado archivo por archivo).
- Motores de cálculo (RIC/RIDAA/OGUC/NCh433) verificados. Cadena de datos unificada.
- Firebase, Flow, IA (Gemini) y email YA configurados (proyecto dev `estudios-mvp`).
- Seguridad: auth fail-closed, secretos limpios, rate limit en `/api/ai`,
  login demo bloqueado en producción.
- **Hecho el 21-jul:** PDF honesto (hash falso eliminado, paginación real,
  desglose NCh 1156 completo en propuesta) · dev server reparado (Tailwind v4
  escaneaba ejemplos de clase en comentarios/logs) · landing rediseñado con
  identidad de plano técnico, sin datos fabricados · documentación consolidada
  (22 → 8 archivos raíz).

## Prioridad ÚNICA
El piloto del wedge (Anillo 1) usable y desplegado. **NO agregar módulos nuevos.**
El riesgo es el sobre-alcance, no la falta de features. Plan vigente:
`PLAN_30JULIO_OBRAPRO.md`.

### Próximos pasos en orden (nada más entra hasta cerrar estos)
1. Recorrido del wedge clic a clic con una obra real (requiere login del dueño
   en el navegador; anotar y corregir cada fricción).
2. Upstash (candado del dueño) — sin él, el rate limiter InMemory no funciona
   entre instancias serverless en el deploy.
3. Deploy a URL real (Firebase prod del dueño + configuración).
4. Una propuesta real de punta a punta como prueba viva + pitch.

## Cómo trabajar aquí (reglas duras — no negociables)
1. **NO FABRICAR DATOS.** Nada de constantes normativas, precios, tasas,
   estadísticas ni resultados inventados — ni en código ni en marketing. Si
   falta la fuente, estado honesto ("no implementado"/advertencia), nunca
   simular. Un éxito falso es peor que un error.
2. **VERIFICAR SIEMPRE.** Tras cada cambio, `npm run build` y `npm run test`.
   Corren en la máquina del usuario, no en el sandbox — no asumir que pasan.
   No marcar nada como hecho si el build falla o un test se rompe.
3. **NO tocar sin revisión de un senior:** `src/proxy.ts`, `firestore.rules`,
   constantes en `src/lib/engines/`, y el flujo de dinero (EDP/billing/cierre).
4. **Capas:** UI → hooks/servicios → repositorios → dominio. Componentes NO
   llaman Firestore directo. Tokens CSS, no colores estáticos de Tailwind.
5. **Trabajo paralelo con otro agente:** ownership por carpeta, commit antes de
   empezar y seguido, y UN SOLO agente buildea a la vez (los builds simultáneos
   thrashean la máquina y corrompen `.next`).
6. **Tailwind v4 escanea TODO el repo** como fuente de clases: no escribir
   sintaxis de clase Tailwind "de ejemplo" en comentarios, docs ni logs
   commiteados (ya rompió el dev server una vez).

## Compuertas conocidas (no olvidar)
- S1/S2 (reglas Firestore): fuga cross-tenant vía flujo QR anónimo. NO
  explotable con un solo tenant (piloto). Fix = mover marcaje QR a endpoint
  server-side. **Guardarraíl: no onboardear una 2ª organización real hasta
  cerrarlo.**
- 2 constantes normativas sin verificar (Renouard gas, DS15 térmico):
  advertidas en el producto, requieren norma paga. NO inventar sus valores.
- Marcaje QR: hash usa reloj del dispositivo (`Date.now()`) y el registro usa
  reloj del servidor — divergencia conocida, aceptable para piloto
  single-tenant, corregir antes de uso real ante la DT.

## Documentos vivos (los únicos 8)
| Archivo | Rol |
|---|---|
| `CLAUDE.md` | Cómo está construido el sistema (arquitectura + reglas) |
| `CONTEXTO_CLAUDE_CODE.md` | **Este archivo** — estado y rumbo (única fuente de verdad) |
| `PLAN_30JULIO_OBRAPRO.md` | Plan vigente hasta el 30-jul (después se archiva) |
| `DATA_MODEL.md` | Contrato de datos Firestore |
| `DESIGN.md` | Sistema de diseño |
| `CATALOGO_CUBICACION_OBRAPRO.md` | Catálogo de cubicación del wedge |
| `AGENTS.md` | Instrucciones para agentes |
| `README.md` | Presentación del repo |

## Criterio de "hecho"
Un cambio está hecho cuando: build verde + tests verdes + no fabrica datos +
está dentro de su capa + no rompe un flujo vivo. No cuando "se ve bien".
