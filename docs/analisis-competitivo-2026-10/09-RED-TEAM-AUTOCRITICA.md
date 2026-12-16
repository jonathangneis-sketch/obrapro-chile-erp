# Red Team — Autocrítica del Análisis y del Plan

> **Fecha:** 18 de octubre de 2026
> **Objeto:** `00-SÍNTESIS-EJECUTIVA.md` y `08-PLAN-10-10.md` de este mismo directorio
> **Tesis:** un análisis que no se cuestiona no es un análisis, es un argumento. Este documento ataca los dos entregables anteriores, incluidos los míos.

---

## 1. LO QUE DIJE MAL

### 1.1 "Production-ready: SÍ, con reservas" — **ERA FALSO**

Lo firmé en el informe 07. El propio repo lo contradice, y yo tenía el archivo abierto:

`CLAUDE.md:279-281`

> "Estamos en `0.9.x` a propósito: `1.0.0` significa 'lanzado y estable', y **hasta que el Portal del Trabajador funcione en producción y la facturación al SII esté operativa, no lo estamos.**"

Y `CLAUDE.md:319-320`:

> "Tres despliegues de un **cambio de seguridad (roles y Firestore Rules)** quedaron `BLOCKED` y nunca llegaron a producción, y nadie volvió a intentarlo."

Yo analicé **el repositorio**, no **lo desplegado**. Son cosas distintas, y el fundador ya lo tenía anotado: 10 de los últimos 14 desplieguesedom voucheron `gitDirty` — código publicado que no estaba en git. **El repo puede no describir lo que está corriendo.**

**Consecuencia:** todo el juicio de "multi-tenancy SEGURO" que firmé es un juicio sobre las reglas _locales_. Si el fix de reglas Firestore quedó `BLOCKED`, **el estado de seguridad del sistema desplegado es desconocido.** Eso no es "con reservas": es una incógnita abierta en la postura de seguridad.

### 1.2 "MRR ≈ 0" — lo afirmé como si lo hubiera medido

Lo puse en el scoreboard del plan como dato. **No lo sé.** Lo inferí de que el webhook no re-cobra. Pero es perfectamente posible que tengas 8 clientes pagando por transferencia manual, o que cobres vía Flow y el re-cobro sea el que falla, o que no tengas ninguno. **Son cuatro negocios radicalmente distintos con el mismo código.**

Puse un número inventado en la columna "Hoy" de mi propio scoreboard. Eso es exactamente el patrón que le critiqué a los documentos de julio ("no prometer más de lo que damos").

### 1.3 El ICP es una hipótesis_costosa tratada como hallazgo

"Constructora PyME 20–80 trabajadores" salió del cruce de un competidor con la lectura del código. **No hay una sola entrevista a un cliente en los 7 informes.** Todo el Ola 1, el pricing y el GTM descansan sobre unasegmentación que nadie validó con una persona real.

### 1.4 El pricing propuesto es una tabla de inteligencia supuesta

$9.900 / $32.900 / $79.900 salió de anclas de competidores, no de _willingness to pay_. Es un número razonable — pero es un número **supuesto**, presentado con la misma autoridad que un dato medido. ConstruIT parte en UF 8,82; que tu cliente pueda pagar 0,80 UF es una hipótesis, no un hallazgo.

### 1.5 Los 3.338 tests creaban una falsa sensación de seguridad

Use el número como evidencia de robustez. Pero la distribución lo mata: **228 de 277 archivos de test viven en `__tests__` de `lib/domain` — los motores de cálculo.** Firestore, que es donde vive el dato del cliente, está esencialmente sin testear. **Testear el motor de cálculo es fácil y visible; testear la capa que toca datos reales de clientes es aburrido y se pospone. Y el riesgo está en la segunda.**

### 1.6 La sección de moat estuvo sobreponderada

Le dediqué mucho peso al foso normativo y a la autorización DT. **Para el ICP que yo mismo propuse (constructora de 20–80), la autorización DT es irrelevante: ese cliente nunca la pide.** Pedirla es señal de que te equivocaste de segmento.

Confundí "el foso más profundo que existe" con "el foso que necesitas". No son lo mismo.

---

## 2. LO QUE ENCONTRÉ AL PREGUNTAR Y NADIE HABÍA VISTO

Verificado directamente sobre el repo:

### 2.1 La versionado perdió todo significado

La "regla de oro" del fundador: _"el número en `package.json`, la etiqueta en git y lo escrito acá tienen que decir siempre lo mismo."_

**No se cumple:**

| Regla                       | Realidad                                                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------------------------ |
| CHANGELOG ordenado          | El encabezado `[0.12.0] — 2026-10-01` está **encima** de `[0.26.0] — 2026-10-17`. Entrada nueva mal ordenada |
| Toda versión tiene etiqueta | **Falta `v0.24.0`.** Tags: v0.26.0, v0.25.0, v0.23.0                                                         |
| CLAUDE.md al día            | Dice "estamos en 0.9.x". El repo está en 0.26.0                                                              |
| Árbol limpio                | 3 archivos modificados sin commitear (Sidebar, SidebarToggle, shell.css)                                     |

### 2.2 Nueve releases en un solo día

**7 de octubre de 2026: 0.13.1, 0.13.2, 0.14.0, 0.15.0, 0.15.1, 0.16.0, 0.16.1, 0.16.2, 0.17.0, 0.17.1.**

La semántica que el propio CHANGELOG define es "MENOR = funcionalidad nueva que no rompe lo anterior". **10 releases el mismo día no es versionado semántico: es una máquina de versiones corriendo sin freno.** El número dejó de comunicar lo que debía comunicar — incluido el único mensaje que importa: _`1.0.0` = lanzado comercialmente._

### 2.3 La velocidad de desarrollo comió la del proceso

473 commits desde el 2026-05-23. **204 solo en agosto** (~10/día). Setiembre y octubre bajaron a 39 y 36.

El patrón es legible: el fundador construyó un sistema de disciplina extraordinario — `cableado.test.ts` que rompe el build si alguien miente, ADR documentando por qué no se migra de Firebase, honestidad explícita sobre los límites de cada motor normativo. **Eso es trabajo de ingeniería de nivel mundial.**

Pero la velocidad de feature **superó la capacidad del sistema operativo alrededor**. Nadie está mirando si el release train significa algo, si el repo describe producción, o si el fix de seguridad llegó.

### 2.4 Tres agentes de IA, cero humanos

`EQUIPO.md` describe tres agentes (Claude Code, Cowork, Antigravity) coordinándose sobre los mismos archivos, con reglas de traspaso, colisiones de `index.lock` y trabajo perdido en copias cloud.

No quiero asustarte — quiero que veas una sola cosa: **¿quién es el humano que toma las decisiones comerciales?**

El plan de 10/10 que te entregué suma **~14–16 semanas de trabajo full-time de una sola persona**, más venta, más contenido y más soporte — en paralelo. Eso no es un plan ejecutable. Es una lista de deseos con prioridades.

Y las tres preguntas de la §3 del plan (precio, ICP, foco) las responde un humano — y las contestaste tú solo, en la misma jornada en que las escribí.

---

## 3. EL AGUJERO QUE NUNCA TOCAMOS: LA DEMANDA

Todo el análisis es **producto + escritorio**. **Cero clientes.** Y esto invalida la premisa de casi todo:

> Suponemos que existe una constructora chilena que, al ver ObraPro, dice "quiero esto y voy a pagar".

Eso es **una**. Podemos asumir razonablemente que es verdad — un ERP que calcula F29 y bloquea F30-1 es raro en Chile.

Pero Five **provech** assumption es más peligrosa y la traté como hecho:

> **Asumimos que hay suficientes empresas en ese segmento para un SaaS de $30.000–$80.000/mes.**

Fíjate: no existe **tamaño de mercado público** para software de gestión de obras en Chile (las tres consultoras globales discrepan 2–3×). Si hay 400 constructoras medianas en Chile y tú tienes 3, el techo es bajo y la estrategia correcta es otra. Si hay 4.000, hay juego. **No lo sabes. Yo tampoco.**

### Lo que hay que hacer antes de la Ola 1

**5 entrevistas de venta real.** No surveys, no focus groups, no tu introspección. Sentarte con 5 decisores de constructoras y preguntar:

1. "¿Cuánto te cuesta hoy el desorden del estado de pago y la nómina?" (dinero, no problemas)
2. "El año pasado, ¿cuánto perdiste en discretos o en multas?" (número)
3. "Si te dijera que tu EDP nunca puede aprobarse si el subcontrato no está al día — ¿cuánto pagarías por eso?"
4. "¿Qué software de obra usan hoy y qué les molesta?" (tu competidor real no es Procore, es **el Excel y el grupo de WhatsApp**)
5. **"¿Por qué no te han comprado esto todavía?"** ← esta es la que importa. La respuesta NO es "porque es caro".

La #5 es la pregunta que invalida o valida todo. Si la respuesta es "porque no sabía que existía", tienes un problema de marketing. Si es "lo vi y no me convence", tienes un problema de producto. **Son Motors radicalmente distintos y no los puedes arreglar con el mismo plan.**

---

## 4. LA PREGUNTA QUE EVITÉ: ¿QUÉ NEGOCIO ES ESTO?

Yo asumí en silencio que la respuesta es "empresa SaaS de nicho vertical con ambición de crecer." **Nunca lo pregunté.** Y la respuesta cambia el significado de "10/10":

### Camino A — SaaS vertical para toda la vida

Requiere: CI/CD serio, sales motion enterprise, fondeo o bootstrapped largo, y **ganar en un mercado donde Laudus y Defontana llevan 40 años con miles de clientes**. Riesgo: enorme. **Es el camino que asumí sin preguntar.**

- 10/10 = MRR estable, NRR > 110%, 100+ clientes.

### Camino B — Herramienta + servicios (el camino más subestimado)

Eres un estudio de ingeniería que construyó software. Muchos estudios-John firms con software propio viven muy bien: **cobran por el software Y por el servicio.** El software se vende como apalancamiento, no como producto.

- 10/10 = un equipo pequeño, márgenes altos, cero سنة el problema de "conseguir 100 clientes" porque no los necesitas.
- El código de Academia/Malla, los asistentes de obra y el portal ya apuntan en esa dirección — y yo los critiqué como "maqueta en Tests" sin preguntar si eran Signal de otra cosa.

### Camino C — Terreno acupuncture: un solo módulo imposible de copiar

No vendes un ERP. Vendes **una sola cosa** — "tu asistencia no puede ser observing en fiscalización" o "tu F30-1 se bloquea solo". Cobras por eso. Es mucho más pequeño, pero **vende 10× más rápido** porque es un problema, no un sistema.

- 10/10 = 30 clientes pagando bien por una sola promesa.
- **Este es el camino con mejor relación esfuerzo/retorno por cliente, y es el que menos analicé.**

### Camino D — Vender / integrate

Construye hasta que sea atractivo: cliente, código, datos. Venta o integración con un grande. La calidad de ingeniería que tienes ya es el precio de una salida.

- 10/10 = 18 meses y un acquirer que paga.

### Camino E — Lifestyle / negocio propio

Un negocio de 30-50 clientes que paga bien, con trabajo limitado. **Honestamente viable y a menudo el resultado correcto.**

**El error táctico más caro que puedes cometer ahora no es técnico: es invertir 6 meses en construir el Camino A sin haber decidido cuál de los cinco estás jugando.**

---

## 5. CORRECCIONES CONCRETAS AL PLAN

| Lo que dije                                 | Lo correcto                                                                                                                                                                                                                                                     |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Ola 0: enforcement de plan en el copiloto" | **Sigue siendo correcto**, pero solo si de verdad hay clientes cobrando. Verificar primero                                                                                                                                                                      |
| "MRR ~0 en el scoreboard"                   | **Preguntarlo.** Es una incógnita, no un dato. Columna "Hoy" = `?`                                                                                                                                                                                              |
| "Subir el precio"                           | **Puede estar equivocado sin prueba social.** No se sube el precio a un producto sin referencias; se sube _después_ de tener 3 casos con números. **El orden correcto es: 3 referencias → precio de mercado.** Puse el precio antes del activo que lo justifica |
| "Autenticación DT: día 1 o nunca"           | **Sobrerreponderado para el ICP propuesto.** Es el camino correcto solo si te mueves a constructoras grandes. Para 20–80 personas, el foso real es el hash-chain que ya tienes                                                                                  |
| "Enterprise/SSO no lo vendas"               | Correcto como hoy. Pero no lo mates: es la dependencia del Camino A. Si te mueves a empresas grandes es bloqueante                                                                                                                                              |
| "El sandbox antes que el bundle"            | **Error de secuencia.** Si mandas un prospecto a un sandbox sobre un bundle de 16 MB en 4G de faena, no llega al aha moment. El bundle va ANTES del sandbox en tu lista de conversión                                                                           |
| "ICP 20–80 constructora"                    | **Hipótesis, no hallazgo.** Validar con 5 entrevistas antes de reescribir la landing                                                                                                                                                                            |

### Y los hallazgos nuevos que se agregan al plan

**Bloque 0′ — Verificar la realidad (antes de todo, 1 día)**

1. ¿Cuántos clientes reales, reales y pagando? ¿Desde cuándo?
2. ¿Qué hay realmente en producción vs qué hay en git?
3. ¿Llegó el fix de reglas Firestore? Si no, **es la tarea #1 absoluta** — por encima de enforcement de plan
4. **5 entrevistas de venta** (§3)

**Nuevo track de higiene — El que ningún producto arregla**

- **Un release por día, máximo.** La velocidad de agosto (204 commits, 9 releases en un día) no es una virtud a preservar. Es una señal de que nadie está mirando.
- Arreglar la desincronía del CHANGELOG, crear el tag `v0.24.0`, limpiar el árbol.
- Bloquear despliegues sin commit (regla del fundador, aplicada por tooling, no por disciplina).

---

## 6. LA VERDAD MÁS INCÓMODA

Todo lo que entregamos — 9 documentos, 559 KB, 7 agentes — es **análisis de producto y de escritorio.**

Y el producto, con toda su profundidad, tiene un dueño solo, tres agentes de IA haciendo de secretaría, 44 repositorios sin test, cero backups, un bundle de 16 MB, y una versión cuyo significado ya no tiene.

**El activo más valioso de ObraPro no es el código: es que alguien construyó ese código con una disciplina de honestidad intelectual que casi nadie tiene** — ADR documentando por qué no se migra de base de datos, meta-tests que rompen el build para evitar mentiras, módulos que declaran sus propios límites.

**Ese juicio es el activo. Y el plan de 10/10 debería empezar por no quemarlo.**

El riesgo no es que ConstruIT te gane en features. Es que, inmediatamente después de arreglar el bundle, te quemes.

---

## 7. LO QUE SIGO SIENDO CIERTO

Después de todo esto, estas conclusiones **no se mueven** porque están verificadas en código:

- No hay re-cobro: `webhook/route.ts:151-152` es la única renovación del sistema.
- No hay enforcement de plan en `/api/copiloto`.
- No hay medición de producto: 0 matches de posthog/amplitude/gtag en 275k LOC.
- No hay paginación: `startAfter` = 0 matches. Cada query usa `.limit(N)` fijo — y `.limit(3000)` en cronograma significa **truncamiento silencioso** de cualquier obra grande.
- Bundle: 16,21 MB medido.
- No hay WhatsApp, ni referidos, ni lifecycle, ni trial.
- Leads: _"nadie lee leads desde la app"_.
- Ley 21.719 (ARCOP) vigente el **15-oct-2027** (Ley 21.855; antes 1-dic-2026).

**Y una más que acabo de encontrar:**

- **El versionado perdió su función.** `CLAUDE.md` dice "0.9.x", el CHANGELOG tiene `0.12.0` arriba de `0.26.0`, falta el tag `v0.24.0`. El único indicador que decía "no somos comerciales todavía" ya no dice nada.

---

## Resumen en una frase

> **El plan anterior era un plan de producto para un negocio sin datos de cliente. El correcto empieza con cinco conversaciones y una verificación de qué está realmente en producción — y todo lo demás se reordena después.**
