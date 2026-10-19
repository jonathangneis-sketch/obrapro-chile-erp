# 05 — Pricing, Packaging & Unit Economics

**ObraPro Chile · Análisis de precios, empaquetado y economía unitaria**
Fecha: 18-oct-2026 · Autor: Analista de Precios / Unit Economics
Estado: propuesta para decisión comercial (Tatan + equipo)

---

## Convenciones de este documento

| Marca                  | Significado                                                                     |
| ---------------------- | ------------------------------------------------------------------------------- |
| `[FUENTE: url]`        | Dato tomado de fuente externa verificable.                                      |
| `[NO VERIFICADO]`      | DatoListener/editorial sin fuente primaria. **No usar en material comercial.**  |
| `[SUPUESTO: X]`        | Supuesto propio. Todo supuesto numérico de COGS, uso o conversión está marcado. |
| `[CÓDIGO: ruta:línea]` | Hallazgo verificado leyendo el repositorio.                                     |

**No tengo datos reales de uso de producción.** Todo el COGS es un modelo con
supuestos explícitos, no una medición. La sección 7 entrega el modelo de
sensibilidad bajo/medio/alto justamente para que la decisión no dependa de un
número inventado. Antes de publicar precios hay que instrumentar
`uso_ia/{yyyy-mm}` (ya existe la colección) y una tabla de `billing_events`.

---

# BLOQUE A — Modelo comercial actual, reconstruido desde el código

## A.1 ¿Cuántos planes existen? ¿Cuáles?

**4 planes.** Fuente única de verdad: `src/types/billing.ts` → `CATALOGO_PLANES`.
Las tres superficies (landing `Pricing.tsx`, onboarding, `/dashboard/billing`)
leen de ahí.

| ID           | Nombre     | Precio `precioCLP` | Modelo   | UF/mes aprox. | Estado comercial                       |
| ------------ | ---------- | ------------------ | -------- | ------------- | -------------------------------------- |
| `free`       | Gratuito   | `$0`               | plano    | 0             | Vendible                               |
| `estudio`    | Estudio    | `$39.990`          | plano    | **0,97**      | Vendible online                        |
| `pro`        | Pro        | `$119.990`         | dotación | **2,91**      | Vendible online, marcado "Recomendado" |
| `enterprise` | Enterprise | `-1`               | dotación | a convenir    | **No vendible** (`precioCLP = -1`)     |

UF de referencia: **$41.190 CLP** (18-oct-2026; el 13-oct era $41.185,77 y
el 1-oct $41.065,38) `[FUENTE: https://www.sii.cl/valores_y_fechas/uf/uf2026.htm]`.

**El ticket de referencia que mencionaste es correcto y está por debajo:**
Laudus **Básico 2 UF + IVA/mes**, activación 2 UF; **Plus 4,5 UF**; **Premium
6 UF**; Elite a medida `[FUENTE: https://laudus.cl/precios/]`.
Nota: la "implementación desde 4 UF" que mencionaste corresponde, por lo que
se ve, al plan Plus (4,5 UF) o a un bundle; la página oficial publica la
**Activación** como un mes de licencia, no como "implementación desde 4 UF".
Tratar los 4 UF como `[NO VERIFICADO]`.

Pro = 2,91 UF está **por debajo del plan Premium de Laudus (6 UF)** y por debajo
del piso de 15-32 UF que cobra un ERP general chileno para empresa mediana
`[FUENTE: https://www.upg.cl/blog/cuanto-cuesta-implementar-erp-chile/]`. El
comentario en el código (`billing.ts:199-207`) ya reconoce esto y lo justifica
como decisión deliberada. **El problema es que un plan que cuesta menos que la
competencia general y además entrega un ERP vertical de construcción no puede
vender "a convenir" su propia versión grande.**

## A.2 Límites y capacidades por plan

`[CÓDIGO: src/types/billing.ts:215-346]`

| Límite                                 | Gratuito | Estudio | Pro   | Enterprise                  |
| -------------------------------------- | -------- | ------- | ----- | --------------------------- |
| `maxProyectos`                         | 1        | 5       | ∞     | ∞                           |
| `maxUsuarios`                          | 1        | 3       | 15    | ∞                           |
| `ia`                                   | ❌       | ❌      | ✅    | ✅                          |
| `iaConsultasMes`                       | 0        | 0       | 500   | ∞                           |
| `pdfExport`                            | ❌       | ✅      | ✅    | ✅                          |
| Módulos (RRHH/Finzas/Abast/Activos/BI) | —        | —       | todos | todos                       |
| `ssoCorporativo`                       | ❌       | ❌      | ❌    | ⚠️ `true` **no construido** |
| `auditoria`                            | ❌       | ❌      | ❌    | ⚠️ `true` **no construida** |
| `multiOrg`                             | ❌       | ❌      | ❌    | ⚠️ `true` **no construida** |

**No hay límites de GB, de obras, de documentos ni de API** en ninguna parte del
catálogo. No existe un campo de cuota de storage. Ese es un agujero de
empaquetado: no hay forma de meter una línea de ingreso por volumen.

## A.3 Mecánica comercial

| Pregunta                               | Respuesta                                                                                                                                                                                                | Evidencia                                                                                  |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| ¿Self-serve?                           | **Parcial.** El checkout es self-serve (Flow, tarjeta), pero **el alta del plan es manual**: nada renueva la suscripción.                                                                                | `[CÓDIGO: api/billing/webhook/route.ts:149-152]` — `venceEn = now + 1 mes`, y nada más.    |
| ¿Trial?                                | **No existe.** Ni free trial, ni período de prueba, ni días de evaluación. La palabra "trial" no aparece en el código de billing.                                                                        | Búsqueda en `src/lib`: sin resultados de trial/14 días.                                    |
| ¿Dunning?                              | **No existe.** `past_due` se escribe en `/api/billing/status` cuando la fecha ya venció, pero **nadie cobra, nadie reintenta, nadie avisa**.                                                             | `[CÓDIGO: api/billing/status/route.ts:44-54]`                                              |
| ¿Upgrade?                              | **Sí**, funciona: checkout acepta cualquier plan vendible.                                                                                                                                               |
| ¿Downgrade?                            | **No.** Bajar de plan solo es posible cancelar → `free`. No hay prorateo ni crédito.                                                                                                                     |
| ¿Reembolso?                            | **No hay reembolso proporcional.** Está escrito literal en el modal de cancelación.                                                                                                                      | `[CÓDIGO: dashboard/billing/page.tsx:253]`                                                 |
| ¿Facturación en UF o USD?              | **CLP.** La moneda se fija en `currency: "CLP"` al crear el pago. UF y USD son solo unidad de _marketing_ en la referencia competitive.                                                                  | `[CÓDIGO: lib/services/flowService.ts:96]`                                                 |
| ¿Anual vs mensual?                     | **Solo mensual.** Existe `CicloFacturacion = "mensual" \| "anual"` y `DESCUENTO_ANUAL = 0.2` en el tipo, **pero el webhook siempre hace `setMonth(+1)`**. El 20% es código muerto.                       | `[CÓDIGO: types/billing.ts:159]`, `[CÓDIGO: billing.ts:155-158]` lo admite explícitamente. |
| ¿Descuento por volumen/multi-sucursal? | **No existe.** `modeloCobro: "dotacion"` está declarado, pero `precioPorTrabajadorCLP: 0`.                                                                                                               | `[CÓDIGO: types/billing.ts:278]` — "EN 0 A PROPÓSITO".                                     |
| ¿Self-serve de verdad?                 | **No.** El botón de la landing para planes pagos abre un modal de **demo**, no el checkout. Solo se compra desde dentro del dashboard, ya autenticado. Eso es un cuello de botella enorme de conversión. | `[CÓDIGO: components/ui/Pricing.tsx:106-113]`                                              |

**Conclusión A.3: hoy ObraPro no tiene un motor de suscripciones. Tiene un
cobro manual de un mes.** El MRR decae al 100% cada 30 días salvo que el
cliente vuelva a pagar solo. Esto domina cualquier decisión de precio.

## A.4 ¿Se cobra por seat? ¿Hay coste de uso variable?

**Se declara límite de asientos, y hoy sí se aplica** — contra lo que dice
`docs/PLAN_ENFORCEMENT.md`, que está desactualizado en ese punto:

- `verificarCupoUsuarios()` cuenta miembros + invitaciones pendientes, en
  `/api/org/invite` **y** en `/api/org/invitations`. `[CÓDIGO: lib/services/cupoUsuariosService.ts:22-48]`
- Devuelve `PLAN_LIMIT_REACHED` con 403.

**Pero el cobro no es por seat.** El precio es plano por organización
(`estudio`) o "dotación" con el monto en cero (`pro`). Es decir: **se limita
el asiento y no se cobra por él.** Eso es revenue leakage directo — ver A.7.

### Coste de uso variable real (lo que existe en el código)

| Motor                                  | Modelo                                                            | Precio unitario                              | ¿Se cobra al cliente?                                |
| -------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------- | ---------------------------------------------------- |
| Copiloto principal `/api/copiloto`     | **Gemini 2.5 Flash** (`GEMINI_MODEL`, default `gemini-2.5-flash`) | ver A.5                                      | **NO — sin gate de plan**                            |
| Copiloto legacy `/api/ia/copilot`      | **Claude Haiku 4.5** (`claude-haiku-4-5-20251001`)                | `[SUPUESTO]` ~USD 0,008/1M in, ~0,040/1M out | Gate de plan ✅, **pero SIN cuota**                  |
| Asistentes de obra `/api/asistentes/*` | Gemini 2.5 Flash vía `lib/ai/asistentes`                          | ver A.5                                      | ✅ con cuota real (`cuota.ts`)                       |
| `/api/ai`                              | `gemini-1.5-flash` — **retirado**                                 | —                                            | Sin gate. **Roto.**                                  |
| `/api/licitaciones/analizar-bases`     | `gemini-1.5-flash` — **retirado**                                 | —                                            | Sin gate. **Roto.**                                  |
| `/api/gemini/chat` (Academia)          | `gemini-1.5-pro`                                                  | —                                            | Sin gate                                             |
| `/api/academia/rag`                    | **No implementado** — devuelve "RAG normativo no disponible"      | —                                            | Sin gate                                             |
| PDF/DOCX/XLSX                          | `pdf-lib` / jsPDF cliente + Upload a Storage                      | marginal                                     | `pdfExport` gate ✅ (verificado en `api/memorias/*`) |

`[CÓDIGO: src/lib/ai/asistentes/LEEME.md:165-166]` — "gemini-1.5-flash, que usan
`analizar-bases` y `/api/ai`, está retirado".

### La IA es un pasivo, pero **pequeño**

Contrario a la intuición: con los volúmenes que el producto realmente genera,
**la IA no es el problema de margen**. Es la variable más barata de la pila.
Ver A.5. Lo que sí es grave es que la IA de mayor valor (el copiloto con
contexto de proyecto) **no cobra nada a quien la usa**.

## A.5 COGS — modelo con supuestos explícitos

### Stack y precios unitarios

| Componente          | Precio                                                             | Fuente                                                                                                                                                                                                        |
| ------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vercel Pro          | USD 20 / dev-seat / mes (incluye USD 20 de crédito)                | `[FUENTE: https://vercel.com/pricing]`                                                                                                                                                                        |
| Firestore reads     | **50.000/día gratis**, luego USD 0,06/100K ops                     | `[FUENTE: https://firebase.google.com/pricing]` (cuota gratis verificada en la página oficial)                                                                                                                |
| Firestore writes    | **20.000/día gratis**, luego USD 0,18/100K ops                     | idem                                                                                                                                                                                                          |
| Storage             | 5 GB gratis, luego **USD 0,026/GB**                                | idem (verificado)                                                                                                                                                                                             |
| Egress              | 1 GB/día gratis, luego **USD 0,12/GB**                             | idem (verificado)                                                                                                                                                                                             |
| **Flow (tarjetas)** | **3,19% + IVA** = **3,80% efectivo del.transaction**               | `[FUENTE: https://web.flow.cl/en-cl/tarifas/]` y `[FUENTE: https://digitalizame.cl/comisiones-pasarelas-de-pago-chile/]`                                                                                      |
| Gemini 2.5 Flash    | USD 0,30/1M in · USD 2,50/1M out                                   | `[FUENTE: https://pricepertoken.com/pricing-page/model/google-gemini-2-5-flash]`; rango observado USD 0,15-0,54 in / 1,25-4,50 out según superficie `[FUENTE: https://ai.google.dev/gemini-api/docs/pricing]` |
| Sentry              | `[SUPUESTO: USD 26/mes plan Team]`                                 | sin fuente primaria localizada                                                                                                                                                                                |
| Upstash Redis       | `[SUPUESTO: USD 10/mes]` (10k req/día gratis)                      | sin fuente primaria localizada                                                                                                                                                                                |
| Resend              | `[SUPUESTO: USD 20/mes]` (50k correos)                             | sin fuente primaria localizada                                                                                                                                                                                |
| Playwright          | **USD 0 en producción** — es solo CI (`package.json:15-16,95,128`) | `[CÓDIGO]`                                                                                                                                                                                                    |
| Tipo de cambio      | `[SUPUESTO: 1 USD ≈ CLP 950]`                                      | orden de magnitud; `[FUENTE referencial: https://apolloti.cl/blog/erp-a-medida-vs-enlatado-chile]` dice "~US$950" jun-2026                                                                                    |

⚠️ **Playwright no es infraestructura de producción.** No lo cuentes como COGS
de cliente. Solo cuéntalo si se decide correr scraping/E2E en producción, y
eso no está en el stack.

### Coste de la IA por consulta

`[SUPUESTO: 6.000 tokens in + 2.000 tokens out por consulta]` — razonable para
un copiloto que carga presupuesto, APUs, partes diarios, RDIs y estados de pago
`[CÓDIGO: src/app/api/copiloto/route.ts:34-77]`.

```
in : 6.000 × USD 0,30/1M = USD 0,0018
out: 2.000 × USD 2,50/1M = USD 0,0050
                       ─────────────────
por consulta           ≈ USD 0,0068 ≈ CLP 6,5
```

**500 consultas (cuota de Pro) ≈ CLP 3.230/mes.**
**2.000 consultas ≈ CLP 12.900/mes.**

Contra un ingreso de $106.600 (plan propuesto), la IA consume **3%** del
ingreso en uso medio. **Conclusión: la IA debe ser generosa, no medida.** Meter
medidor de IA destruye la percepción de valor sin proteger margen. Ver Bloque C.

### COGS por cliente — modelo a escala

`[SUPUESTO: escala de 200 clientes de pago]`
`[SUPUESTO: 25.000 lecturas + 6.000 escrituras + 0,5 GB almacenado + 2 GB de egreso por cliente/mes]`

| Concepto                                     | Total mensual (200 clientes) | Por cliente/mes       |
| -------------------------------------------- | ---------------------------- | --------------------- |
| Fijo (Vercel + Sentry + Upstash + Resend)    | USD 76 ≈ CLP 72.000          | **CLP 360**           |
| Firestore reads (166k/día, 116k sobre quota) | USD 7,0                      | **CLP 33**            |
| Firestore writes (40k/día, 20k sobre quota)  | USD 3,6                      | **CLP 17**            |
| Storage (100 GB, 95 sobre quota)             | USD 2,5                      | **CLP 12**            |
| **Egress (400 GB, 370 sobre quota)**         | **USD 44,4**                 | **CLP 211**           |
| **Flow 3,80% del ingreso**                   | —                            | **3,80% de la venta** |

**Hallazgo contraintuitivo: el egreso de Firestore/Storage es el mayor costo de
infraestructura variable (CLP 211/cliente), no la IA.** Si sube el uso de fotos
de avance (que es lo que un constructor hace 10 veces al día), sube el egreso.
Hoy no hay ningún límite de storage en el catálogo → ver A.7.

## A.6 Margen bruto, LTV y payback

### Margen bruto por plan (modelo de sensibilidad)

|                  | **Bajo** | **Medio** | **Alto** |
| ---------------- | -------- | --------- | -------- |
| Consultas IA/mes | 50       | 500       | 2.000    |
| Egreso/cliente   | 0,5 GB   | 2 GB      | 8 GB     |
| Read:write       | 10k:3k   | 25k:6k    | 60k:15k  |

**Plan `estudio` — $39.990** (sin IA por catálogo)

|                                 | Bajo          | Medio         | Alto          |
| ------------------------------- | ------------- | ------------- | ------------- |
| Fijo prorrateado (200 clientes) | CLP 360       | 360           | 360           |
| Firestore                       | 25            | 120           | 400           |
| Storage                         | 4             | 12            | 60            |
| Egress                          | 53            | 211           | 843           |
| Gemini                          | 0             | 0             | 0             |
| Flow 3,80%                      | 1.520         | 1.520         | 1.520         |
| **COGS total**                  | **CLP 1.962** | **CLP 2.223** | **CLP 3.183** |
| **Margen bruto**                | **95,1%**     | **94,4%**     | **92,0%**     |

**Plan `pro` — $119.990** (500 consultas/mes)

|                  | Bajo          | Medio         | Alto           |
| ---------------- | ------------- | ------------- | -------------- |
| Fijo             | 360           | 360           | 360            |
| Firestore        | 25            | 120           | 400            |
| Storage          | 4             | 12            | 60             |
| Egreso           | 53            | 211           | 843            |
| **Gemini**       | **330**       | **3.230**     | **12.900**     |
| Flow 3,80%       | 4.560         | 4.560         | 4.560          |
| **COGS total**   | **CLP 5.332** | **CLP 8.493** | **CLP 19.123** |
| **Margen bruto** | **95,6%**     | **92,9%**     | **84,1%**      |

> Si el IVA está mal aplicado (ver A.7.3) el ingreso neto de Pro baja a
> CLP 100.824 y el margen medio cae de 92,9% a **91,6%**. Sigue sano, pero son
> 16% de ingreso que hoy se pierden.

### LTV y payback

`[SUPUESTO: churn bruto mensual 3%]` → vida 33 meses
`[SUPUESTO: churn 5%]` → vida 20 meses (escenario de stress)

Con **Pro a $119.990**, margen medio 92,9% → **GP mensual CLP 111.497**:

| Métrica                         | Churn 3%          | Churn 5%          |
| ------------------------------- | ----------------- | ----------------- |
| Vida (meses)                    | 33                | 20                |
| **LTV (margen bruto)**          | **CLP 3.679.400** | **CLP 2.229.940** |
| `[SUPUESTO: CAC = CLP 250.000]` |                   |                   |
| **Payback**                     | **2,2 meses**     | **2,2 meses**     |
| **LTV/CAC**                     | **14,7×**         | **8,9×**          |

**Conclusión A.6: el margen no es el problema. El problema son el churn y el
CAC, y el churn aquí es estructural** (ver Bloque C: una obra dura 6-18 meses).
El apalancamiento hay que ponerlo en (a) servicios profesionales, que tienen
margen ~100% porque el COGS es tiempo, y (b) en un métrica de cobro que no
exponga al cliente a la churn natural de su cartera de obras.

## A.7 Revenue leakage — inventario

Ordenado por impacto sobre MRR.

### 🔴 1. No hay renovación. No hay MRR. (gravedad: máxima)

`[CÓDIGO: api/billing/webhook/route.ts:149-152, 161-173]`

El webhook calcula `venceEn = ahora + 1 mes` y escribe la suscripción. No hay
proceso, cron, cola ni tarea que vuelva a cobrar. Al vencer, `getActivePlan()`
degrada a `free` **en silencio**
`[CÓDIGO: lib/services/planService.ts:29-31]`.

Consecuencia: cada cliente paga **una vez** y hay que pedirle que pague de
nuevo. El MRR real es 0. Cualquier pricing nuevo es inválido hasta que se
construya la renovación + dunning.

### 🔴 2. El copiloto principal no cobra nada (gravedad: máxima)

`[CÓDIGO: src/app/api/copiloto/route.ts]` — **cero llamadas** a `getActivePlan()`,
`planLimits()` o `getPlanWithLimits()`. Solo hay auth y rate limit por IP
(60 req/hora).

Lo mismo, sin gate de plan:

| Endpoint                           | Motor                                   | Auth                |
| ---------------------------------- | --------------------------------------- | ------------------- |
| `/api/copiloto`                    | Gemini 2.5 Flash + contexto de proyecto | ✅                  |
| `/api/ai`                          | `gemini-1.5-flash` (retirado)           | ❌ sin gate         |
| `/api/gemini/chat`                 | `gemini-1.5-pro`                        | ✅ sin gate de plan |
| `/api/licitaciones/analizar-bases` | `gemini-1.5-flash` (retirado)           | ✅ sin gate         |
| `/api/academia/rag`                | no implementado                         | sin gate            |

**Un plan Gratuito (1 usuario, `ia: false`, sin PDF, sin módulos) puede usar el
copiloto de IA completo.** Es la feature que el plan Pro vende a $119.990.

### 🟠 3. IVA contradictorio: se está cobrando 16% menos de lo que se lista

- Landing: "Los valores **no incluyen** IVA" `[Pricing.tsx:45]`
- Onboarding: `${clp(precioCLP)}/mes **+ IVA**` `[onboarding/page.tsx:126]`
- Billing: "Precios en CLP **incluyen IVA 19%**" `[dashboard/billing/page.tsx:716]`

El checkout manda `amount: planConfig.precioCLP` tal cual a Flow
`[checkout/route.ts:104]`, sin sumar IVA. O sea: si el catálogo es neto (como
dicen landing y onboarding), **Flow cobra el neto como bruto** y ObraPro
factura un IVA que no corresponde al precio que el cliente leyó.

Impacto: `1 − 1/1,19 = 15,97%` del precio de lista. Sobre Pro son
**CLP 19.166/mes por cliente**. Y además es riesgo de fiscalización.

### 🟠 4. Límite de asiento que no se cobra

`[CÓDIGO: types/billing.ts:278]` — `precioPorTrabajadorCLP: 0`.
Una constructora con 80 trabajadores paga exactamente lo mismo que una con 10.
El límite de 15 usuarios de Pro tampoco se cobra: solo se bloquea.

### 🟠 5. Enterprise vende features inexistentes

`[CÓDIGO: types/billing.ts:341-343]` — `ssoCorporativo`, `auditoria`, `multiOrg`
en `true`, mientras `docs/PLAN_ENFORCEMENT.md:62-63` dice que **no existen como
funcionalidad**. El array `features` los marca "(próximamente)" pero `limits`
los declara disponibles. Vender un contrato Enterprise que los incluye es
incumplimiento.

### 🟠 6. El plan Gratuito no tiene time-to-value

1 proyecto, 1 usuario, `ia: false`, `pdfExport: false`, `SIN_MODULOS`. Un
constructor que se registra **no ve el producto**. No puedeuko inviting a nadie
(1 usuario). No hay forma de que nadie convierta. **El free plan actual
convierte cero clientes y cuesta almacenamiento.**

### 🟡 7. Egreso sin límite de storage en ninguna parte del catálogo

No existe `maxGB`. El egreso es el mayor COGS variable medido (CLP 211/cliente)
y es el que más crece con la adopción. Sin un límite, un cliente que sube
fotos de avance todo el día factura un COGS creciente sin facturar ingreso
creciente.

### 🟡 8. `DESCUENTO_ANUAL` es código muerto

`[CÓDIGO: types/billing.ts:159]`. La landing wisely ya no lo anuncia. Pero el
constante sigue ahí, listo para que alguien lo anuncie por error.

### 🟡 9. Modelos de IA retirados en endpoints activos

`/api/ai` y `/api/licitaciones/analizar-bases` usan `gemini-1.5-flash`; el propio
LEEME del repo dice que está retirado. `/api/gemini/chat` usa `gemini-1.5-pro`.
Son endpoints rotos y sin gate.

### 🟡 10. Gemini 2.5 Flash con fecha de deprecación

`[FUENTE: https://www.cloudzero.com/blog/gemini-pricing/]` reporta que Gemini 2.5
Flash ($0,30/$2,50) está programado para deprecarse el **16-oct-2026** — dos
días antes de este documento. **Debe verificarse directamente con Google.** Si
es cierto, el copiloto principal está a horas de dejar de funcionar. Marcar
`[NO VERIFICADO — confirmar en la tarjeta oficial de Gemini]`.

### ✅ Lo que SÍ está bien cerrado

- `maxProyectos` — verificado en `/api/projects` `[CÓDIGO: projects/route.ts:122-123]`
- `maxUsuarios` — verificado en `/api/org/invite` y `/api/org/invitations`
  (el doc `PLAN_ENFORCEMENT.md:56-58` está **desactualizado**, ya no es cierto)
- `pdfExport` — verificado en `/api/memorias/*`
- Módulos RRHH/Finanzas/Abast/Activos — candado en `firestore.rules`
  (`planHabilitaEscritura()`) + `verificarModuloDelPlan()`
- Cuota de IA de los asistentes — implementada de verdad, con transacción,
  devolución en caso de fallo y lectura para la UI `[CÓDIGO: lib/ai/asistentes/cuota.ts]`

### Work bloqueante antes de cambiar precios

| #   | Acción                                                                                                               | Esfuerzo |
| --- | -------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | **Motor de renovación + dunning** (Flow API de cobro recurrente, o factura con vencimiento)                          | Grande   |
| 2   | Gatear `/api/copiloto`, `/api/ai`, `/api/gemini/chat`, `/api/licitaciones/analizar-bases` por plan                   | Chico    |
| 3   | Consumir cuota IA también en `/api/ia/copilot` (o borrarlo: es Anthropic legacy y duplica el copiloto)               | Chico    |
| 4   | Resolver el IVA: definir si `precioCLP` es neto o bruto y **hacer que las 3 pantallas y el checkout digan lo mismo** | Chico    |
| 5   | Sacar `ssoCorporativo/auditoria/multiOrg` de `limits` en Enterprise hasta que existan                                | Trivial  |
| 6   | Poner límites de `iaConsultasMes` en Enterprise (hoy `Infinity` = pasivo sin tope)                                   | Trivial  |
| 7   | Verificar deprecación de Gemini 2.5 Flash                                                                            | Trivial  |
| 8   | Quitar `DESCUENTO_ANUAL` o implementar el ciclo anual                                                                | Trivial  |

---

# BLOQUE B — Paisaje de precios competitivo

## B.1 ERP general chileno (el ancla de precio real)

| Producto                       | Precio                                                                                                                                                                            | Fuente                                                                                                                                                          |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Laudus Básico**              | **2 UF + IVA/mes**, activación 2 UF, 1 usuario                                                                                                                                    | `[FUENTE: https://laudus.cl/precios/]`                                                                                                                          |
| **Laudus Plus**                | **4,5 UF + IVA/mes**, activación 4,5 UF, hasta 3 usuarios                                                                                                                         | idem                                                                                                                                                            |
| **Laudus Premium**             | **6 UF + IVA/mes**, activación 6 UF, hasta 5 usuarios                                                                                                                             | idem                                                                                                                                                            |
| **Laudus Elite**               | Precio personalizado                                                                                                                                                              | idem                                                                                                                                                            |
| **Laudus POS**                 | 2 UF + IVA/mes, 3 usuarios POS                                                                                                                                                    | idem                                                                                                                                                            |
| **Defontana Inicio**           | **2,50 UF + IVA/mes**                                                                                                                                                             | `[FUENTE: https://www.defontana.com/cl/erp-genesis]` (cifra obtenida vía búsqueda; no aparece en el HTML servido a bots — `[NO VERIFICADO]` en fuente primaria) |
| **Defontana Pro**              | **3,50 UF + IVA/mes** + pago único por implementación                                                                                                                             | idem                                                                                                                                                            |
| **Defontana Pro Más**          | **6,99 UF + IVA/mes**                                                                                                                                                             | idem                                                                                                                                                            |
| **Softland ERP**               | desde **USD 100/usuario/mes**                                                                                                                                                     | `[FUENTE: https://www.softwareadvice.com/erp/softland-erp-profile/]`                                                                                            |
| **Softland Cloud**             | **0,6 UF + IVA/mes** (oferta "@Softland Chile" sept-2026, presumably una línea ligera)                                                                                            | `[FUENTE: https://www.instagram.com/reel/DEkhLQSxpV7/]` `[NO VERIFICADO — fuente social, sin página de precios]`                                                |
| **Rango de mercado ERP Chile** | pequeña (5-15 emp): **5-10 UF/mes** · mediana (15-50 emp): **15-32 UF/mes** · grande (50+): **55+ UF/mes**. Implementación 50-120 / 120-300 / 300-500+ UF. Capacitación 15-80 UF. | `[FUENTE: https://www.upg.cl/blog/cuanto-cuesta-implementar-erp-chile/]`                                                                                        |
| **HEXCALA**                    | ERP por volumen, precio único                                                                                                                                                     | `[FUENTE: https://hexcala.cl/precios/]` — cifra exacta `[NO VERIFICADO]`                                                                                        |

**Laudus incluye en todos los planes**: DTE ilimitado, e-learning, y en Plus y
superior **capacitación remota grupal con relator en vivo**
`[FUENTE: https://laudus.cl/precios/]`. Esa es la vara: si nuestro competidor
directo regala capacitación, no podemos cobrar capacitación por separado sin
diferenciación fuerte.

## B.2 Vertical construcción global

| Producto                | Modelo                                                                      | Precio                                                                                    | Fuente                                                                                                                                                        |
| ----------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Procore**             | **Por volumen de construcción anual**, no por seat                          | **USD 15.000-80.000+/año** + **USD 50.000+ implementación**                               | `[FUENTE: https://www.scanmanifold.com/blog-posts/procore-pricing-2026-contractors]` y `[FUENTE: https://www.submittallink.com/post/procore-pricing]`         |
| **Procore** (2ª fuente) | "upfront annual fee by product, based on your Annual Construction [Volume]" | "starts at $375 per month"                                                                | `[FUENTE: https://www.procore.com/pricing]` y `[FUENTE: https://softwareconnect.com/reviews/procore/]`                                                        |
| **Fieldwire**           | Por usuario/mes                                                             | **USD 39-89** anual; **USD 54-104** mensual                                               | `[FUENTE: https://www.fieldwire.com/blog/procore-pricing/]`                                                                                                   |
| **Autodesk Build**      | Por usuario/mes                                                             | **USD 135-165** anual                                                                     | `[FUENTE: https://www.constructionperks.com/software/autodesk-construction-cloud]`                                                                            |
| **ACC / Forma**         | Por usuario/mes, por módulo                                                 | desde **USD 45/usuario/mes**                                                              | `[FUENTE: https://www.erpresearch.com/erp-add-ons/construction/autodesk-construction-cloud]`                                                                  |
| **Buildertrend**        | **Plataforma plana, usuarios y proyectos ILIMITADOS**                       | **USD 399-1.099/mes** en 3 tiers (descuento USD 100-200/mes anual)                        | `[FUENTE: https://downtobid.com/blog/buildertrend-pricing]`                                                                                                   |
| **JobTread**            | **Base + seat escalonado; usuarios externos ILIMITADOS Y GRATIS**           | **USD 199/mes base** + USD 20/usuario (2-10), 15 (11-20), 10 (21-30), 5 (31+); anual −20% | `[FUENTE: https://www.jobtread.com/pricing]`                                                                                                                  |
| **Contractor Foreman**  | **Usuarios y proyectos ilimitados**                                         | desde **USD 49/mes**                                                                      | `[FUENTE: https://buildbite.com/insights/buildertrend-alternatives]`                                                                                          |
| **Oracle Aconex**       | Por usuario/año                                                             | USD 58 por Named User SKU / **desde USD 3.000/usuario/año**                               | `[FUENTE: https://costloop.app/blog/aconex-pricing]` y `[FUENTE: https://www.itqlick.com/oracle-aconex/pricing]` — **fuentes en conflicto** `[NO VERIFICADO]` |

**El hallazgo estructural más importante de todo el landscape:** los tres
jugadores globales de construcción **ya abandonaron el seat puro**:

- Buildertrend → usuarios ilimitados
- Contractor Foreman → usuarios ilimitados
- JobTread → **"All vendor, subcontractor, and customer users are able to access
  an external portal... These users are free and unlimited"**
  `[FUENTE: https://www.jobtread.com/pricing]`

Eso no es un capricho de copy. Es porque el usuario de construcción es
mayoritariamente **externo al pagador** (subcontratista, proveedor, mandante,
ITO). Cobrarle por usar el sistema es("./ castigar la adopción del producto
justo en la population que lo hace funcionar").

## B.3 Vertical local

| Producto                  | Precio                                                                                                                                                                 | Nota                                                                         |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **ConstruIT** (Chile)     | **No publica precios** — solo "Solicita tu demo"                                                                                                                       | `[FUENTE: https://www.construit.cl/]` `[NO VERIFICADO — sin precio público]` |
| **Control ObraX** (Chile) | No publicado en lo recoverable                                                                                                                                         | `[FUENTE: https://controlobrax.cl/]` `[NO VERIFICADO]`                       |
| **Presto / RIB**          | **Desde €480/año**, desktop (no cloud)                                                                                                                                 | `[FUENTE: https://medicionpro.com/blog/alternativas-presto]`                 |
| **BrickControl**          | desde **~€50/mes**, cloud                                                                                                                                              | idem                                                                         |
| **Trackizer**             | App de control de obras (personal, asistencia, pagos por metro/jornal). Sin precio público recuperado                                                                  | `[FUENTE: Google Play listing "Control de Obras"]` `[NO VERIFICADO]`         |
| **obra.social**           | **No se encontró producto real con ese nombre.** El único hit es `saas.com.ar`, un software argentino homónimo para _obras sociales_ (entidades de salud), otro rubro. | `[FUENTE: https://saas.com.ar/]` — **no es competidor**                      |

> **Trackizer y "obra.social" no son competidores directos** de un ERP de
> control de obras. Trackizer es una app de asistencia/pagos en terreno.
> "obra.social" no existe como vertical de construcción. No los cuentes en el
> cálculo de referencia.

## B.4 La REFERENCIA calculada

**Target: constructora mediana chilena, 50-200 empleados, 3-10 obras simultáneas.**

El ancla honesta no es Procore (inalcanzable en USD para el mercado local
medio), ni Buildertrend (USD 399-1.099/mes). Es el **ERP general chileno que ya
paga**, más un múltiplo por especificidad de rubro.

| Método                                                            | Cálculo                            | Resultado                             |
| ----------------------------------------------------------------- | ---------------------------------- | ------------------------------------- |
| **Ancla ERP general** (15-32 UF para mediana)                     | `[FUENTE: upg.cl]`                 | **15-32 UF/mes**                      |
| Procore en CLP (extremo superior, Unrealistic for median Chilean) | USD 15-80k/año ÷ 12 × 950 CLP      | 119-633 UF/mes — **fuera de mercado** |
| Autodesk Build, 20 usuarios                                       | USD 150 × 20 × 950 = CLP 2.850.000 | 69 UF/mes — **fuera de mercado**      |
| Fieldwire, 20 usuarios                                            | USD 60 × 20 × 950 = CLP 1.140.000  | 28 UF/mes — borde superior            |
| Buildertrend (plano)                                              | USD 699 × 950 = CLP 664.000        | 16 UF/mes — **relevante**             |
| Contractor Foremon (ilimitado)                                    | USD 49 × 950 = CLP 46.550          | 1,1 UF/mes — **piso**                 |

### 🎯 Referencia de mercado: **10-25 UF/mes** para una constructora mediana chilena

- **Piso:** 1,1 UF (Contractor Foreman, usuarios ilimitados — pero es
  herramienta de home-building, no ERP).
- **Centro de gravedad:** **15-32 UF/mes**, el rango que un ERP general chileno
  le cobra hoy a una empresa mediana `[FUENTE: upg.cl]`.
- **Techo realista:** ~28 UF/mes (Fieldwire) para quien quiera sustituir un
  Procore sin capacidad de pagar USD.

**ObraPro debe apuntar al centro de ese rango — ligeramente por debajo del ERP
general, ligeramente por encima del piso**, y capturar el resto como servicios
profesionales. Ese es el argumento: "paga menos que el ERP que ya tenías, y
además es de construcción."

**Hoy Pro está en 2,91 UF: 6-10× por debajo de la referencia.** Ahí no hay
problema de posicionamiento — hay ingreso no capturado.

---

# BLOQUE C — Propuesta de empaquetado

## C.1 La métrica de cobro: por OBRA, no por seat

**Recomendación: base de plataforma + nº de obras activas + usuarios de
oficina incluidos (con topes generosos) + usuarios de terreno y externos
ilimitados y gratuitos.**

### Por qué el seat puro falla específicamente en construcción

1. **El usuario no es el comprador y no es el beneficiario del cobro.** El
   administrador de obra, el maestro, el ITO y el subcontratista son usuarios,
   pero el presupuesto se aprueba por obra (EEPP) y lo libera el mandante
   (MOP). Pedirle al maestro que justifique un cobro a la Gerencia es una
   conversación imposible.

2. **El seat castiga la adopción.** El producto solo vale si _mucha gente_ lo
   usa: el control de costo de obra se rompe si el parte diario no se sube.
   Con pricing por seat, cada usuario adicional es una fricción comercial que
   el vendedor tiene que vencer. JobTread lo resolvió exactamente así:
   **usuarios externos (vendedores, subcontratistas, clientes) gratis e
   ilimitados** `[FUENTE: https://www.jobtread.com/pricing]`.

3. **El seat es evadible.** Cuentas compartidas, un login por tablet por obra,
   "el maestro usa el de la oficina". En terreno, donde la conectividad es
   mala, el compartir identidad es la norma.

4. **El seat no captura valor — subfactura al que más valor genera.** Una
   constructora con 20 obras simultáneas y 6 personas en oficina genera vastly
   más valor que una con 1 obra y 40 personas en terreno. Con seat pricing,
   cobrarías **menos** a la primera.

5. **El seat no sobrevive al fin de la obra.** Las obras duran 6-18 meses. Al
   cerrar la obra, los 40 usuarios de terreno desaparecen y la empresa queda sin
   motivo para renovar — pero ya pagó por algo que dejó de usar. Con obra
   como métrica, **el fin de la obra es el fin natural de la medición**, y la
   baja es limpia en vez de painful.

### Por qué no "obra pura" sin más

La obra no captura el trabajo **permanente** de oficina: contabilidad,
liquidaciones, tesorería, activos — que es recurrente todo el año y es la
razón por la que la empresa renueva cuando no hay obras nuevas. Por eso el
modelo es híbrido:

| Elemento                                               | Cobro                       | Razón                                                                                          |
| ------------------------------------------------------ | --------------------------- | ---------------------------------------------------------------------------------------------- |
| Base de plataforma                                     | Sí, mensual                 | Ancla el ingreso, cubre el costo fijo                                                          |
| Obras activas                                          | Sí, por obra/mes            | Métrica de valor, alineada al presupuesto del cliente, se auto-limita con el churn estructural |
| Usuarios de oficina                                    | Incluidos con tope generoso | Generan el dato; sienten el costo de salida → motor de retención                               |
| Usuarios de terreno / subcontratistas / ITO / mandante | **Ilimitados y gratuitos**  | Sin fricción de adopción; es lo que el mercado ya hace                                         |

> **Nota de antitumor (anti-metric drift):** una métrica por obra sola permite
> "particionar" una obra grande en 4 sub-obras para pagar menos. Se mitiga con
> una **obra activa mínima** incluida por nivel y con la regla de que el corte
> es por _obra con avance > 0_, no por carpeta.

## C.2 Los cuatro planes

UF ≈ **CLP 41.190** `[FUENTE: SII]`. Todos los precios **netos + IVA 19%**
(hay que arreglar el bug de A.7.3 antes de publicar).

---

### 🟢 Plan 1 — **PUESTA EN MARCHA**

**Constructoras y estudios de < 10 personas. Beachhead de mercado.**

- **Precio: `$9.900`/mes + IVA** ≈ **0,24 UF**
- **1 obra activa** · **3 usuarios de oficina** · usuarios de terreno ilimitados
- APU encadenado + biblioteca 2026 · Exportación PDF · curva S básica
- **IA: 50 consultas/mes** (solo para que la vea, no para que dependa)
- Sin módulos RRHH/Finanzas

**Por qué este número:**
El truco deafa afford: bajar de $39.990 a $9.900 es una caída de **4,0×**, que
se percibe como un cambio de categoría ("esto sí lo puedo pagar"), no como un
descuento. $9.900 es **1,1% del sueldo mensual de un maestro** (ver C.6).
Contra el $2 UF de Laudus Básico para 1 usuario, es un competidor real: mismo
"primer paso", 10× más barato, y specialized.

**Función estratégica:** no es un plan para ganar dinero — es un plan para
**conseguir la obra real** con la que el cliente evalúa, y un plan para
**generar referidos**. Cada Constructor Puesta en Marcha es un caso de estudio
potencial y un vendedor que recomienda ObraPro a su red.

---

### 🔵 Plan 2 — **OBRA** _(el plan núcleo)_

**Constructoras de 10-50 personas. 1-3 obras simultáneas. El que va a producir
la mayoría de los clientes.**

- **Base: `$32.900`/mes + IVA** (incluye 2 obras activas) ≈ **0,80 UF**
- **Obra adicional: `+$7.900`/mes**
- **8 usuarios de oficina** · terreno/subcontratistas ilimitados y gratuitos
- Gantt CPM + Curva S · **EDP (estados de pago)** · PDF profesional
- CDE (gestión documental) · **IA: 300 consultas/mes** · Copiloto de obra

**Por qué 32.900 y no 39.990:**
Termina en **90**, el final de precio-atractivo más fuerte que existe, y abre
un escalón psychological claro desde los $9.900 del plan anterior (3,3×). El
precio actual de `estudio` ($39.990) está mal positioned: es un plan _sin IA y
sin módulos_ que a $39.990 no convince frente a la alternativa de esperar. A
$32.900 con IA incluida, sí.

**Margen esperado:** ~87% con 300 consultas de IA `[cálculo A.6]`.

---

### 🟠 Plan 3 — **CONSTRUCTORA** _(el plan de ingresos)_

**50-200 personas. 3-10 obras simultáneas. ERP completo.**

- **Base: `$79.900`/mes + IVA** (incluye 5 obras activas) ≈ **1,94 UF**
- **Obra adicional: `+$8.900`/mes** (decreciente por volumen, ver C.4)
- **20 usuarios de oficina** · terreno/subcontratistas ilimitados
- **Todos los módulos**: RRHH y liquidaciones · Finanzas y tesorería ·
  Abastecimiento · Activos · BI gerencial
- **IA: 2.000 consultas/mes** · todos los asistentes de obra
- Multi-organización / sucursales · API

**Ejemplo real — constructora con 8 obras:**
`79.900 + 3 × 8.900 = **CLP 106.600/mes** ≈ **2,59 UF** + IVA

**Comparación directa, mismo cliente:**

|                                                     | Costo mensual       | Costo anual               |
| --------------------------------------------------- | ------------------- | ------------------------- |
| ERP general chileno (mediana)                       | 15-32 UF `[upg.cl]` | 180-384 UF                |
| **ObraPro CONSTRUCTORA, 8 obras, anual (15% dcto)** | 2,45 UF             | **29,4 UF**               |
| **+ Implementación Asistida (incluida en anual)**   | —                   | **+25 UF**                |
| **Total Año 1 ObraPro**                             | —                   | **≈ 54 UF**               |
| UPG, empresa mediana, año 1                         | —                   | **355-814 UF** `[upg.cl]` |

**ObraPro cuesta ~1/8 de un ERP general chileno en el año 1.** Eso es
**demasiado barato** y hay que decirlo: la propuesta está deliberadamente
puesta en modo _land-grab_. Cuando se haya establecido el punto de referencia
vertical, hay que subir 15-20%.

**Margen esperado:** ~83% con 2.000 consultas de IA.

---

### 🟣 Plan 4 — **CORPORATIVO** _(contrato)_

**>200 personas, múltiples regiones/sucursales, 15+ obras.**

- **Desde: `$169.900`/mes + IVA** (incluye 15 obras activas) ≈ **4,13 UF**
- **Obra adicional: `+$8.900`/mes**
- Usuarios internos ilimitados · terreno ilimitados
- **IA por créditos** (ver C.5) · SSO SAML/OIDC · bitácora de auditoría
- SLA contractual con tiempos de respuesta · API y webhooks · integraciones
- PM de cuenta asignado

**Ejemplo — 40 obras simultáneas:**
`169.900 + 25 × 8.900 = **CLP 392.400/mes** ≈ **9,53 UF` + IVA
Eso es **por debajo** de Fieldwire para 20 usuarios (28 UF) y **muy** por debajo
de Procore. Sigue siendo un gran negocio: 392.400 CLP/mes de un solo cliente.

**⚠️ Condición de bloqueo:** este plan **no se puede vender** hasta que
`ssoCorporativo`, `auditoria` y `multiOrg` existan de verdad
(A.7.5). Si se vende antes, es incumplimiento. Alternativa: vender el plan 4
**hoy** únicamente con lo que existe (todo lo de Plan 3 + SLA + API + PM de
cuenta), y confirmar por escrito que SSO/auditoría/multi-org son roadmap, no
entregables.

## C.3 Qué es add-on (líneas de ingreso adicionales)

| Add-on                                             | Precio                                   | Cuándo se vende                                                                          |
| -------------------------------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------- |
| **Implementación Asistida**                        | 25 UF + IVA, pago único                  | Plan 1 y 2, y Plan 3 si pagan mensual. **Gratis con anual.**                             |
| **Implementación Managed**                         | 60 UF + IVA                              | Plan 3 y 4. Incluye 4-6 sesiones, carga de histórico, parametrización.                   |
| **Migración de datos**                             | 15-40 UF                                 | Siempre. **El Excel de los últimos 3 años es el mayor obstáculo de venta.**              |
| **Capacitación en terreno**                        | 8 UF/día + traslados                     | Venta adjunct. Refresco anual por rotación.                                              |
| **Consulting de control de costos / put in place** | 45-80 UF                                 | Add-on de alto margen, aumenta lifetime 6-12 meses.                                      |
| **Créditos de IA**                                 | pack 1.000 consultas = **$15.900** + IVA | Solo cuando se supera la cuota incluida.                                                 |
| **Almacenamiento adicional**                       | $2.900/mes por 50 GB                     | **[PROPUESTA NUEVA]** — hoy no hay ningún límite de storage y es el mayor COGS variable. |
| **Usuarios de oficina extra**                      | $3.900/usuario/mes (tope 50)             | Overflow raro. NUNCO por usuario de terreno.                                             |
| **Sucursal adicional con operación propia**        | +15% de la base                          | Solo en Constructora y Corporativo.                                                      |
| **Licencia Developer / API**                       | 25 UF/mes                                | Marketplace, integradores.                                                               |

### Por qué servicios profesionales es la palanca #1

- **Margen ~95-100%**: el COGS es tiempo del equipo, no API de terceros.
- **Desbloquea el ICP grande.** UPG cobra implementación de **50-500 UF**
  `[FUENTE: https://www.upg.cl/blog/cuanto-cuesta-implementar-erp-chile/]` y
  el mercado lo paga. Ours: 25-60 UF.
- **Suaviza el precio de licencia.** El cliente no dutelea 2,59 UF; el dutelea
  2,59 UF **y sabe que le van a instalar**. En venta a dirección de constructora,
  esto cambia la conversación de "¿cuánto cuesta el software?" (comparación
  con la competencia) a **"¿cuánto cuesta el proyecto?"** (comparación con el
  costo de no hacerlo).
- **Es el mecanismo de retención**: el cliente que ya tiene su carga
  histórica migrada y sus procesos reescritos, no se va por 2,59 UF/mes.

⚠️ **Pero hay que respetar a Laudus.** Laudus regala e-learning ycapacitación
remota grupal con relator en vivo en Plus y Premium
`[FUENTE: https://laudus.cl/precios/]`. **La capacitación incluida en el plan
no es un add-on**: tiene que estar en Plan 3 y Plan 4 como derecho del plan.
Lo que sí se vende es el terreno y el consulting profundo.

## C.4 Features de entrada — dónde va el time-to-value

**Regla: el time-to-value debe estar en el plan más barato que se pueda, sin
regalar el producto.**

El error actual es el simétrico: **el plan Gratuito no tiene time-to-value
nenhum** (1 proyecto, 1 usuario, sin IA, sin PDF, sin módulos). Nadie se
convierte, y encima se paga el almacenamiento de todos esos cuentas muertas.

| Feature                                              | Gratuito | PUESTA | OBRA | CONSTRUCTORA   |
| ---------------------------------------------------- | -------- | ------ | ---- | -------------- |
| **Obra activa real (crear, presupuestar, reportar)** | 1        | 1      | 2    | 5              |
| **APU encadenado + biblioteca de precios 2026**      | ✅       | ✅     | ✅   | ✅             |
| **PDF con logo y estructura profesional**            | ❌       | ✅     | ✅   | ✅             |
| **Carga de catálogo maestro desde Excel**            | —        | ✅     | ✅   | ✅             |
| **Asistente IA para consultas normativas**           | 10       | 50     | 300  | 2.000          |
| **Gantt / Curva S / avance**                         | —        | básico | ✅   | ✅             |
| EDP (estados de pago)                                | —        | —      | ✅   | ✅             |
| CDE documental                                       | —        | —      | ✅   | ✅             |
| RRHH + liquidaciones                                 | —        | —      | —    | ✅             |
| Finanzas + tesorería                                 | —        | —      | —    | ✅             |
| Abastecimiento + activos                             | —        | —      | —    | ✅             |
| BI gerencial                                         | —        | —      | —    | ✅             |
| Multi-sucursal / multi-org                           | —        | —      | —    | ✅             |
| SSO + auditoría + SLA                                | —        | —      | —    | ✅ (Corporate) |

**El gancho de conversão debe ser "tu obra, funcionando, hoy"**, no "un
dashboard vacío con un botón de upgrade". El plan Gratuito y PUESTA EN MARCHA
deben poder **cargar una presupuesto real, hacer una cubicación real y
exportar un PDF presentable a un mandante**. Eso es lo que un constructor
evalúa.

## C.5 Monetización de la IA y del RAG de la Academia

### Motor de IA — **híbrido: cuota generosa + créditos**

**El dato que manda: con la aritmética de A.5, la IA cuesta CLP 6,5 por
consulta.** Una cuota de 500 consultas cuesta **CLP 3.230/mes** contra ingresos
de ~$106.600. Son **3%**. Meter un medidor de IA para proteger 3 puntos de
margen destruye la percepción de valor y te deja capturando 0% del upside.

| Plan             | Consultas incluidas  | Costo a ObraPro | % del ingreso |
| ---------------- | -------------------- | --------------- | ------------- |
| Gratuito         | 10 (prueba)          | ~CLP 65         | —             |
| PUESTA EN MARCHA | 50                   | ~CLP 325        | 3,3%          |
| OBRA             | 300                  | ~CLP 1.940      | 5,9%          |
| CONSTRUCTORA     | 2.000                | ~CLP 12.900     | 12,1%         |
| CORPORATIVO      | negociado / créditos | variable        | —             |

**Créditos:** pack de 1.000 consultas = **$15.900 + IVA**.
Costo real ≈ CLP 6.500. **Margen ~59%.** No es un centro de profits — es la
válvula que protege el margen de un usuario pesado y monetiza el upscale.

**⚠️ Hoy `enterprise` tiene `iaConsultasMes: Infinity`** — un pasivo sin tope
en el plan de mayor valor. Eso hay que cerrarlo sí o sí (A.7.8).

**El copiloto legacy de Anthropic (`/api/ia/copilot`) debejubilarse**:
duplica el copiloto principal, usa un modelo **más caro** (Claude Haiku), y no
consume cuota. O se le pone el mismo `consumirCuotaIA()`, o se borra.

**Pricing dinámico de IA (recomendado para Corporate):** los asistentes pesados
—revisor de contratos, informe semanal, expediente técnico— se cotizan por
**documento procesado**, no por consulta. "Revisión de contratos: $8.900 por
lote de 10" es vendible; "1 consulta más" no.

### RAG de la Academia — **no monetizar todavía**

`[CÓDIGO: src/app/api/academia/rag/route.ts:8-22]` — devuelve "RAG normativo
no disponible". **No existe.** Venderlo hoy es vender humo, y en un ERP de
construcción el cumplimiento normativo es exactamente donde un cliente te
audita.

**Cuando se construya:**

- **No como add-on.** Va incluido en **CORPORATIVO**, porque el RAG sobre
  OGUC/RIC/RIDAA es lo que hace a ObraPro _inreemplazable_ frente a un ERP
  general — es la barrera de entrada, no un producto.
- **Costo técnico a resolver antes:** Firestore no tiene búsqueda vectorial
  nativa. Requiere pgvector (Postgres — que **no está en el stack**) o Vertex
  AI Vector Search. `embeddings` con `gemini-embedding-001` / text-embedding-3-small:
  `[SUPUESTO: USD 0,015/1M tokens]` — 1M tokens de OGUC+RIC+RIDAA indexado
  ≈ **CLP 14.000 one-time**, y el pipeline de indexación es el costo real, no
  los embeddings. **Esto es un proyecto de 3-6 semanas, no un add-on.**
- **Regla de oro:** indexar normativa chilena verificada es la **defensa
  moat**. No lo cobres, lo regales. Lo que se cobra es el acceso a los datos
  del _cliente_.

## C.6 Affordability chilena

### Lo que gana la gente

| Rol                                                    | Ingreso mensual   | Fuente                                                                                              |
| ------------------------------------------------------ | ----------------- | --------------------------------------------------------------------------------------------------- |
| Maestro Mayor (construcción, el mejor pagado del ramo) | **~$1.050.000**   | `[FUENTE: https://cvapp.cl/blog/trabajos-mejor-pagados-2025]`                                       |
| Constructor/a                                          | **$921.097**      | `[FUENTE: https://cl.computrabajo.com/salarios/constructora]`                                       |
| Maestro de obra                                        | **US$80-140/día** | `[FUENTE: https://obramaestra.com/guias/cuanto-gana-un-maestro-de-obra]` `[NO VERIFICADO para CLP]` |

### Qué significa eso para el precio

|                                 | % del sueldo de un Maestro Mayor (~$1.050.000) |
| ------------------------------- | ---------------------------------------------- |
| PUESTA EN MARCHA $9.900         | **0,9%**                                       |
| OBRA $32.900                    | **3,1%**                                       |
| CONSTRUCTORA (8 obras) $106.600 | **10,2%**                                      |

**Conclusión contraintuitiva y importante: la affordability individual NO es el
cuello de botella.** Nadie rechaza ObraPro porque sea caro en relación a su
sueldo — un maestro gana $80-140 al día. El problema es otro.

### El verdadero cuello de botella: el ciclo de caja corporativo

En construcción, el presupuesto de software no compite con el sueldo del
maestro. Compite con:

1. **Cemento y acero** — que se paga al contado, o a 30 días.
2. **Los estados de pago del mandante** — que se cobran con **retención de
   garantía (5-10%)** y con plazos de pago a subcontratistas de 30-60 días
   `[SUPUESTO — práctica estándar en obra chilena; sin fuente primaria
localizada]`.
3. **La planilla de payroll**, que es intocable.

**Una constructora financia la obra y espera 60-120 días.** En ese contexto,
un cargo mensual de $32.900 compite directamente con una compra de materiales.
Y un cargo **anual** de $400.000, no: se aprueba en el presupuesto anual como
software.

> **Por eso el prepago anual no es una estrategia de descuento: es una
> estrategia de flujo de caja.** Quitar el cargo mensual de la planilla es
> la Palanca más valiosa de toda la lista de precios.

**DSO.** ObraPro factura con Flow (abono D+1 a D+3
`[FUENTE: https://web.flow.cl/en-cl/tarifas/]`), así que el lado de la
cobranza es rápido. El problema es el lado del cliente: si el cliente necesita
crédito, el DSO de ObraPro se estira. Esto **obliga a:**

- **Descuento real por prepago** (no "cero" discount decorativo).
- **Para Corporate: factura con 30 días de plazo**, accepting el costo
  financiero a cambio del contrato.
- **Nunca depender de la caja del cliente para crecer.** El prepago es lo que
  protege el runway.

### Churn estructural

`[SUPUESTO: obras de 6-18 meses]`. Cuando termina la obra, la razón para
mantener la plataforma se desvanece. El plan de _obra_ se auto-limita en ese
sentido (deja de haber cobro = deja de haber dolor), pero el plan de _usuario_
no: seguiría cobrando por personas que ya no están.

**Tres mitigaciones, todas dentro del empaquetado:**

1. **La obra como métrica principal** hace que el fin de la obra sea un evento
   natural, no una cancelación.
2. **Los módulos de operación permanente** (RRHH/liquidaciones/tesorería/
   Nobody anual) son el gancho de retención: funcionan sin obra, y en
   construcción la nómina es _el_ sistema crítico.
3. **Historial de obras = archivo.** El mandante y el auditor van a pedir los
   documentos de una obra cerrada durante 5 años más. Perder eso es perder
   historial laboral y financiero. **Nunca se borra al bajar de plan** (el
   principio "se bloquea escritura, nunca lectura" de `PLAN_ENFORCEMENT.md`
   es correcto y hay que comunicarlo en la venta).

## C.7 Estratégia de prepago anual

**Implementar `DESCUENTO_ANUAL` de verdad** (hoy es código muerto) con esta forma:

|               | Mensual                        | Anual                                        |
| ------------- | ------------------------------ | -------------------------------------------- |
| Descuento     | —                              | **15%**                                      |
| **Y además**  | Implementación Asistida: 25 UF | **Implementación Asistida: 0 UF (incluida)** |
| Efectivo real | 12 meses                       | 10,2 meses + 25 UF de onboarding             |

**Por qué 15% + implementación incluida y no 20%:**

1. **El descuento del 20% ya estaba "anunciado" y no se aplicó** (A.7.8).
   Volver a anunciarlo y ahora sí aplicarlo es un problema de confianza, no de
   margen. **Bajar el númeroannounced a 15% antes de que se cobre mejor es
   infinitamente mejor que cobrar 15% cuando se prometió 20%.**
2. **La implementación incluida vale más que 3 puntos de descuento** para el
   comprador: son $1.000.000 de CLP que no tiene que sacar de otro rubro, y
   ataca el obstáculo real de venta.
3. 15% está dentro del rango de mercado: Buildertrend descuenta USD 100-200/mes
   sobre 399-1.099 = **18-25%** `[FUENTE: https://downtobid.com/blog/buildertrend-pricing]`;
   JobTread anual −20% `[FUENTE: https://www.jobtread.com/pricing]`.
   No somos los más agresivos, y eso está bien.

**Objetivo:** ≥40% de la base de clientes en anual dentro de 12 meses.
**Mecánica:** ofrecer el anual **por omisión en la propuesta comercial**, no
como opción en un desplegable.

## C.8 Pricing dinámica: subir en los grandes sin perder a las chicas

**Nunca subir el precio de lista de los planes bajos.** Eso expulsa al
beachhead. La expansión se hace en **capas encima**:

| Palanca                    | Mecánica                                                                                                       | Efecto                                                                                    |
| -------------------------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| **Volumen de obra**        | 5-8 obras: **−5%** · 9-15: **−10%** · 16+: **−15%**. Floor absoluto: precio de lista para 1 obra.              | La constructora grande siente que baja su costo unitario. La chica nunca escucha de esto. |
| **Obra adicional**         | El precio por obra **decrece** con el volumen (C.2): −$8.900 → −$7.900 → −$6.900.                              | Alinea el gasto total con el valor, y protege contra la fragmentación.                    |
| **Sucursales**             | **+15%** de la base por sucursal con operación propia.                                                         | Nunca es un descuento — es un recargo por carga real.                                     |
| **Año 2**                  | Inflación +1 punto anual sobre el plan Pro/Constructora (UF indexado).                                         | Los clientes grandes lo absorben; los chicos no se ven afectados.                         |
| **Enterprise / Corporate** | Suelo de **6 UF/mes** en cualquier contrato grande, a medida.                                                  | Nunca vender Corporate a menos de eso, aunque la obra sea una.                            |
| **Channel**                | **Descuento de distribuidor de 25-30%** para estudios de ingeniería y consultoras que revenden a sus clientes. | Financiar el canal sin tocar la lista.                                                    |

**El mecanismo de "precio dinámico" real aquí no es un algoritmo, es un
segundo eje de cobro (obra) que se puede mover sin tocar el precio de lista.**
Es la razón de que la métrica por obra sea la correcta y no solo la
"más justa": es la que permite la expansión vertical sin alienar al beachhead.

---

# Resumen ejecutivo

**Modelo actual (código).** 4 planes (`free` / `estudio` $39.990 / `pro`
$119.990 / `enterprise` a convenir), catálogo único en
`src/types/billing.ts`, cobro vía **Flow** en **CLP**, checkout self-serve
pero **sin renovación, sin trial, sin dunning, sin ciclo anual, sin reembolso
proporcional y sin cobro por asiento** (el límite de asientos se aplica pero
`precioPorTrabajadorCLP` es 0). El problema dominante no es el precio: es que
**el MRR no existe** — el webhook renueva 30 días y nada vuelve a cobrar, así
que la suscripción decae a `free` en silencio. Además, **el copiloto IA
principal (`/api/copiloto`, Gemini 2.5 Flash con contexto de proyecto) no
verifica el plan**, igual que `/api/ai`, `/api/gemini/chat` y
`analizar-bases`: una cuenta gratuita usa la feature que se vende en Pro. Y el
IVA está contradictorio entre las tres pantallas, dejando ~16% del precio de
lista sin facturar.

**Referencia de mercado.** UF ≈ $41.190 `[FUENTE: SII]`. ERP general chileno:
Laudus 2/4,5/6 UF `[FUENTE: laudus.cl/precios]`, Defontana 2,5/3,5/6,99 UF,
rango de mercado 15-32 UF/mes para empresa mediana `[FUENTE: upg.cl]`.
Vertical global: Procore USD 15-80k/año (por volumen), Fieldwire USD 39-89
por usuario, Buildertrend USD 399-1.099/mes **con usuarios ilimitados**, y
JobTread base USD 199 + seat escalonado con **usuarios externos gratis e
ilimitados**. Referencia para una constructora mediana chilena:
**10-25 UF/mes**. El `pro` actual está en **2,91 UF** — 6-10× por debajo.

**Margen.** COGS modelado (200 clientes): Gemini 2.5 Flash cuesta **~CLP 6,5
por consulta** (6K in / 2K out) → 500 consultas = **CLP 3.230/mes**, solo
**3% del ingreso**. **La IA no es el COGS driver** — lo son el **egreso de
Firestore/Storage (CLP 211/cliente)** y la **comisión de Flow (3,19% + IVA =
3,80% de cada venta)**, que hoy no está en ningún modelo de precio. Margen
bruto: `estudio` 92-95%, `pro` 84-96%. Con CAC de $250.000, payback **2,2
meses** y LTV/CAC **9-15×**. El margen no es el problema; el churn estructural
(ciclo de obra de 6-18 meses) y la falta de renovación, sí.

**Propuesta.** Métrica: **base de plataforma + obra activa**, con usuarios de
oficina incluidos y **usuarios de terreno/subcontratistas ilimitados y
gratis** (es lo que ya hace el mercado global, y en construcción el usuario
no es quien autoriza el gasto). Los tres grandes player's abandoning seat
puro porque castiga la adopción.

- **PUESTA EN MARCHA — $9.900/mes** (0,24 UF): <10 personas, 1 obra, 3
  usuarios de oficina. Beachhead; el time-to-value (APU real + PDF
  presentable) vive acá, no en un free plan vacío.
- **OBRA — $32.900/mes** (0,80 UF, incluye 2 obras) **+ $7.900/obra
  adicional**: 10-50 personas, EDP + CDE + 300 consultas IA. Termina en 90.
- **CONSTRUCTORA — $79.900/mes** (1,94 UF, incluye 5 obras) **+ $8.900/obra**:
  50-200 personas, ERP completo, 2.000 consultas IA. Una de 8 obras =
  **CLP 106.600/mes (2,59 UF)** vs 15-32 UF de un ERP general chileno.
- **CORPORATIVO — desde $169.900/mes** (4,13 UF, incluye 15 obras) **+
  $8.900/obra**: SSO/auditoría/SLA/PM de cuenta. **No vendible hasta que esas
  features existan.** 40 obras = CLP 392.400/mes.

Servicios profesionales (implementación 25-60 UF, migración 15-40 UF,
capacitación en terreno $8 UF/día, consulting 45-80 UF) como línea de margen
~100%; **anual con 15% + implementación incluida** (no 20%, porque el 20% ya
estaba anunciado y no se aplicó); créditos de IA a $15.900/1.000 consultas
(margen 59%); RAG de la Academia incluido en Corporate cuando exista, nunca
vendido. Puesto en modo land-grab: hay 15-20% de espacio para subir una vez
establecido el punto de referencia vertical.

---

## Lo que hay que hacer antes de publicar estos precios

1. **Construir el motor de renovación + dunning.** Sin esto no hay MRR.
2. **Gatear `/api/copiloto`, `/api/ai`, `/api/gemini/chat`,
   `analizar-bases`** por plan y consumption de cuota.
3. **Resolver el IVA** en `types/billing.ts` + las 3 pantallas + checkout.
4. **Poner límites a Enterprise** (`iaConsultasMes` hoy en `Infinity`).
5. **Bajar `ssoCorporativo`/`auditoria`/`multiOrg` de `true`** hasta que existan.
6. **Verificar la deprecación de Gemini 2.5 Flash** reportada para el 16-oct-2026.
7. **Instrumentar `uso_ia` y una tabla `billing_events`** — sin telemetría de
   uso, todo lo anterior sigue siendo modelo.
8. **Corregir `docs/PLAN_ENFORCEMENT.md`**: `maxUsuarios` ya **sí** se aplica
   (el documento dice que no).
