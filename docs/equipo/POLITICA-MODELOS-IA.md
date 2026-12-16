# POLITICA-MODELOS-IA.md — Qué modelo de Claude usar, cuándo y con cuánto esfuerzo

Última verificación contra la documentación oficial: 2026-12-16. Se revisa cada trimestre (ver "Revisión automática").

## Para el dueño (versión simple)

Claude tiene cuatro "tamaños". Mientras más grande, mejor piensa, pero más cuesta y más rápido gasta tu límite de uso.

| Modelo | Piensa | Precio por millón de palabras-pieza (entrada / salida) | Lo usamos para |
|---|---|---|---|
| Haiku 5.5 | Rápido y barato | desde US$0,10 / US$0,50 | Buscar, ordenar, leer páginas, tareas repetitivas, el copiloto del producto |
| Sonnet 5.5 | Muy bueno y equilibrado | US$2 / US$10 | Escribir código y pruebas, normativa, revisión de pantallas |
| Opus 5.5 | Más profundo | US$4 / US$20 | Revisar seguridad, dinero, datos personales y dar el visto bueno final |
| Fable 5.2 | El más profundo | US$8 / US$40 | Solo problemas muy difíciles y solo si tú lo autorizas |

Regla de oro: **se empieza con el más barato que pueda hacer bien el trabajo y se sube solo si falla.** Lo caro se reserva para donde un error cuesta de verdad (plata, leyes, datos de trabajadores).

Lo que aprendimos con tu cuenta: en la auditoría de diciembre lanzamos 11 agentes a la vez y se acabó el límite de 5 horas; después el límite semanal. Una ronda de 6 agentes consume cerca de 1,3 millones de piezas. Por eso la política limita cuántos trabajan en paralelo y manda lo mecánico a Haiku.

## Cómo se aplica solo (automatización)

Nada depende de acordarse. Cada regla vive en un lugar que se cumple sola:

| Qué | Dónde vive | Cómo se hace cumplir |
|---|---|---|
| Cada agente del equipo tiene modelo y esfuerzo | `.claude/agents/*.md` (campos `model` y `effort`) | Una prueba automática falla si falta alguno o si alguien pone Fable sin autorización escrita |
| Qué modelo usa el copiloto del producto | `src/lib/ai/modelosClaude.ts` | Una sola tabla; cambiar el modelo = cambiar una línea. `ANTHROPIC_MODEL` en Vercel permite volver atrás sin tocar código |
| Reglas para quien trabaje en el repo | `CLAUDE.md`, sección "Subagentes y modelo" | Claude Code las lee al empezar cada sesión |
| Cada tarea pide modelo, esfuerzo y presupuesto | Plantilla de issue "Tarea para un agente" | Campos obligatorios |
| Rutinas programadas (lunes, miércoles, viernes, día 1) | Cada rutina tiene su modelo | **Pendiente de tu aprobación** (ver abajo) |
| Cambios de precios, retiros de modelos | Revisión trimestral | El agente `investigador-web` lee la página oficial y deja un informe |

## Para quien ejecuta (versión técnica)

### 1. Elegir modelo y esfuerzo — árbol de decisión

1. ¿La tarea es mecánica, de alto volumen o de solo lectura (grep, inventarios, correr comandos, leer una página)? → **Haiku 5.5**, esfuerzo `low`.
2. ¿Es escribir o modificar código, pruebas, normativa o revisar una pantalla? → **Sonnet 5.5**, esfuerzo `medium` (agentes) o `high` (sesión principal).
3. ¿Un error aquí toca dinero (cobros, Flow), cifras legales, datos personales de trabajadores, reglas de Firestore o aislamiento entre organizaciones, o es la compuerta final antes de publicar? → **Opus 5.5**, esfuerzo `high`, siempre de solo lectura e independiente de quien escribió.
4. ¿Opus con esfuerzo alto ya falló en una evaluación real? → **Fable 5.2**, solo con autorización del dueño y por una tarea acotada.

La documentación oficial recomienda empezar con Opus 5.5 "para la mayoría de las cargas" y con Sonnet 5.5 como mejor equilibrio velocidad/inteligencia; este proyecto prefiere empezar más abajo y escalar con evidencia, porque el costo ya nos limitó.

### 2. Subir de nivel: modelo o esfuerzo

- Si el resultado salió **flojo por falta de esfuerzo** (se saltó pasos, no revisó casos) → subir el **esfuerzo** un nivel (`low`→`medium`→`high`). Es más barato que cambiar de modelo.
- Si **no sabe lo suficiente** (error de razonamiento, no entiende el dominio) → subir de **modelo**.
- El esfuerzo es una señal de comportamiento, no un tope exacto de tokens. No cambiarlo a mitad de una conversación con caché.
- Patrón recomendado: correr en `low`, volver a correr **solo lo que falló** en `high`.

### 3. Matriz del equipo de desarrollo

| Rol (agente) | Modelo | Esfuerzo | Motivo |
|---|---|---|---|
| `mecanico` | haiku | low | Repetitivo y verificable |
| `investigador-web` (nuevo) | haiku | low | Leer y citar; no decide |
| `probador-rutas` | sonnet | medium | Escribe pruebas y comprueba mutaciones |
| `normativa-chile` | sonnet | medium | Contrasta fuentes oficiales; el dato final lo verifica `revisor` |
| `disenador-ui` | sonnet | medium | PASS/HOLD visual; ya no es Opus (no toca seguridad ni dinero) |
| `revisor` | opus | high | Seguridad multi-tenant, errores, normativa |
| `privacidad-personal` | opus | high | Datos de trabajadores, Ley Karin, ARCOP |
| `verificador-final` | opus | high | Compuerta final: ejecuta él mismo tsc, lint, pruebas |
| Sesión principal / jefa de proyecto | sonnet (o `opusplan`) | high | Coordina; Opus planifica y revisa, Sonnet ejecuta |

Excepción: el cambio de `disenador-ui` (de Opus a Sonnet) es una decisión de costo; si deja pasar pantallas con defectos, se devuelve a Opus.

### 4. Matriz del producto (lo que usan los clientes)

| Función | Modelo | Dónde se define |
|---|---|---|
| Copiloto de herramientas (`/api/ia/copilot`) | Haiku 5.5 | `NIVEL_POR_TAREA` en `src/lib/ai/modelosClaude.ts` |
| Asistentes, análisis de bases y otras funciones de IA | Gemini (otro proveedor) | `GEMINI_MODEL`; fuera del alcance de esta política |

Antes el copiloto usaba `claude-haiku-4-5-20251001`. Ese identificador sigue activo, pero su fecha de retiro es "no antes del 15-oct-2026" (ya pasó) y se prometen al menos 60 días de aviso: hay que migrar. El cambio a `claude-haiku-5-5` altera calidad y costo de las respuestas: **se aprueba al fusionar el PR y se puede revertir** poniendo `ANTHROPIC_MODEL=claude-haiku-4-5-20251001` en Vercel. En producción ya existe `ANTHROPIC_API_KEY` (el copiloto está activo) y **no** existe `ANTHROPIC_MODEL`, así que hoy corre con el valor por defecto.

Reglas del código del producto:
- Nunca escribir el identificador del modelo en una ruta: usar `modeloClaudeParaTarea(...)`.
- No enviar `temperature`, `top_p` ni `top_k` (la API los rechaza con error 400 desde la versión 2026-10-21).
- Mantener tope de tiempo, cuota por organización y devolución de cuota si falla.
- Si una función necesita más calidad (por ejemplo revisar memorias de cálculo), medir primero con casos reales y subir esa tarea a Sonnet, no todo el copiloto.

### 5. Reglas para no gastar de más

1. **Máximo 3 agentes en paralelo.** Rondas más grandes se hacen en olas, esperando que termine la anterior (la ráfaga de 11 agentes agotó el límite de 5 horas).
2. **Reanudar, no reiniciar**: para corregir algo, enviar un mensaje al agente que ya leyó el código en lugar de crear uno nuevo.
3. **Lo mecánico no va a Opus.** Si un script o un comando lo resuelve, no se usa un modelo.
4. **Medir costo por tarea terminada**, no por token: un modelo caro que acierta a la primera puede salir más barato que uno barato que repite tres veces.
5. En el producto: activar **caché de prompts** antes que cualquier otra palanca (lecturas de caché cuestan una fracción: 0,1x en Haiku, 0,05x en Opus y Sonnet) y usar la **API por lotes** (50% menos) para trabajos que pueden esperar hasta 24 horas.
6. Quien escribe no revisa: la revisión final la hace otro agente, y para dinero/legal/personas es Opus.

### 6. Rutinas programadas (recomendación, requiere tu aprobación)

Hoy las rutinas corren con Sonnet 5.5 o con el modelo por defecto de la cuenta. Propuesta:

| Rutina | Modelo propuesto | Esfuerzo | Razón |
|---|---|---|---|
| Lunes: reunión de planificación | Sonnet 5.5 | medium | Lee estado y prioriza; la del 14-dic falló por límite de uso |
| Miércoles: control de producción | Haiku 5.5 | medium | Lee errores y resume |
| Viernes: cierre semanal | Sonnet 5.5 | medium | Redacta informe y acciones |
| Día 1: normativa y valores legales | Sonnet 5.5 | high | Cifras legales; revisión posterior por `revisor` (Opus) |
| Auditoría semanal | Sonnet 5.5 | medium | Revisión de código sin cambios |
| Resumen matinal | Haiku 5.5 | low | Resumen corto |

Cambiar el modelo de una rutina solo se hace cuando el dueño lo pide expresamente.

### 7. Revisión automática

- Prueba `src/__tests__/agentesModelos.test.ts`: falla si un agente no declara modelo/esfuerzo o usa Fable sin "autorización del dueño" escrita.
- Prueba `src/lib/ai/__tests__/modelosClaude.test.ts`: falla si un identificador deja de tener la forma vigente.
- Cada trimestre (propuesta de rutina): `investigador-web` lee la página oficial de modelos y de retiros y deja `claude/informe-modelos-AAAA-MM.md` con cambios de precio, modelos nuevos y fechas de retiro; `revisor` decide si hay que mover algo.

## Lo que no está verificado

- Que el esfuerzo (`effort`) tenga un parámetro equivalente en la llamada directa a la API del copiloto: no se envía hoy.
- El comportamiento exacto del alias `opusplan` (se usa tal como lo trae el proyecto).
- Cifras sueltas sin fuente directa (por ejemplo "los modelos nuevos usan ~30% más tokens"): no se usan como base de decisión.
- La calidad real de Haiku 5.5 en el copiloto frente a Haiku 4.5: se mide con casos reales después del cambio.
- Haiku 5.5 requiere una versión reciente de Claude Code (2.1.293 o superior) para usarse en agentes.

Fuentes: documentación oficial de modelos, deprecaciones, esfuerzo, optimización de costo e inteligencia, y subagentes de Claude Code (platform.claude.com y code.claude.com), consultadas el 2026-12-16.
