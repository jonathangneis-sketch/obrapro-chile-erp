# ObraPro Chile — Análisis Competitivo Exhaustivo · SÍNTESIS EJECUTIVA

> **Fecha:** 18 de octubre de 2026
> **Equipo:** 7 analistas especializados (producto, competitive intelligence, growth/hooks, compliance/moat, pricing, GTM, arquitectura)
> **Volumen del análisis:** 6.123 líneas / 523 KB en 7 informes
> **Método:** cada afirmación del producto verificada contra código. Todo dato de mercado con fuente. Todo supuesto marcado.

---

## 0. AVISO DE MÉTODO — corrige el propio análisis anterior

`docs/archivo/PLAN_COMPETITIVO_OBRAPRO.md` (julio 2026) contiene dos premisas que **hoy son falsas**. Cambian la estrategia, así que van primero:

| Premisa del plan viejo                  | Estado real verificado                                                                                                                                                                                                                                           | Evidencia                                     |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| "No hay integración DTE/SII productiva" | **FALSO.** Existe y es real: XML DTE, orquestador idempotente, OpenFactura (proveedor certificado), credenciales cifradas por org, Secret Manager per-tenant, 5 test files                                                                                       | `src/lib/services/sii/` (15 archivos)         |
| "La IA era humo"                        | **MITAD VERDAD.** El RAG _era_ humo (`confidence: 0.92` hardcodeada) y fue **eliminado honestamente**. Pero hay 6 módulos de IA reales: copiloto de obra con Health Score sobre Firestore, análisis de bases con Gemini, reporte semanal con validación numérica | 33 rutas API de IA, salida estructurada + zod |
| "La IA era humo → no vender IA"         | **La conclusión sigue, por razones distintas:** es asistencia documental, no IA normativa                                                                                                                                                                        | —                                             |

**Consecuencia:** el diagnóstico de julio subestimó el producto en facturación y sobreestimó el riesgo de IA. El botón de emergencia de julio era arreglar DTE — ya está.

**El riesgo real es otro, y es peor:** el producto es técnicamente serio y comercialmente invisible.

---

## 1. VEREDICTO EN UNA PÁGRAF

ObraPro es **el producto técnicamente más profundo de su categoría en Chile y, simultáneamente, un sistema comercial que no cobra.**

Tienen un ERP que un software de $400 USD/mes de Procore no replica: motores normativos verificados, hash-chain de asistencia, bloqueo F30-1, DTE/SII, RRHH líquido. Mientras tanto: **no hay medición de producto**, el formulario de leads está cableado a una colección que el propio código declara _"nadie lee"_, **no hay re-cobro** (el webhook renueva 30 días y nunca vuelve a cobrar), el copiloto IA más vendido **no valida plan**, y el bundle pesa **16 MB**.

La brecha no es de producto. Es de **loop comercial cerrado**.

---

## 2. LOS 8 HALLAZGOS QUE MANDAN

### 2.1 El MRR no existe — y es el hallazgo más grave del análisis

`src/app/api/billing/webhook/route.ts:151-152`

```ts
const venceEn = new Date(now);
venceEn.setMonth(venceEn.getMonth() + 1);
```

Única operación de renovación en todo el módulo. **Pago único → concede 30 días → no vuelve a cobrar.** Al vencer, el plan degrada a `free` en silencio. El cliente se va sin que nadie lo note y sin evento de churn que lo delate. Sin dunning. Sin ciclo anual (`DESCUENTO_ANUAL` es código muerto). Sin reembolso.

**Aparte:** `/api/copiloto` (la feature más vendible, Gemini 2.5 Flash con contexto de proyecto) **no tiene enforcement de plan**. `[CÓDIGO: sin matches de getActivePlan|requirePlan|hasFeature]`. Lo mismo `/api/ai`, `/api/gemini/chat`, `analizar-bases`. **El plan gratis consume el producto premium.** Además la comisión de Flow es 3,19% + IVA = 3,80% de cada venta, y el IVA es contradictorio entre las tres pantallas de precio (~16% del precio de lista sin facturar).

### 2.2 Cero medición — no se puede growth-hackear lo que no se mide

`[CÓDIGO: sin matches de posthog|amplitude|mixpanel|gtag|google-analytics|track( en 275k LOC]`

Lo único instalado es Sentry (errores, no eventos). No hay **un solo** evento de activación, funnel, DAU ni cohorte. Todo hook de growth propuesto sería disparar a ciegas.

### 2.3 El CTA principal lleva a un ERP vacío

`[CÓDIGO: src/app/(auth)/login/page.tsx → signInAsGuest → asegurarOrgPersonal]` crea una organización efímera **sin un solo dato**. Pero `src/scripts/seed-demo.ts` tiene 5 proyectos, 7 trabajadores, 10 APUs, partes diarios y Gantt — y está **huérfano**: en `demo-org-001` con un uid inexistente, sin script en `package.json` ni endpoint. El prospecto más caliente pierde la venta en el primer clic.

### 2.4 El mercado está más saturado de lo que se creía — y por abajo

El mapa de julio (Mundo A administrativo / Mundo B técnico) **estaba incompleto**. Aparecieron **5 SaaS nuevos en 2026** atacando la misma caja:

| Actor           | Precio       | Qué hace                                                         |
| --------------- | ------------ | ---------------------------------------------------------------- |
| **Construkia**  | $4.990/mes   | Itemizado → APU → cobrar                                         |
| **ObraMaestra** | $19.990/mes  | Itemizado, cotizaciones                                          |
| **Presupuesta** | —            | Generación de presupuestos                                       |
| **Costrol**     | $100.000/mes | Control de costos (su FAQ admite: _"Costrol is not a full ERP"_) |
| **SmartHomes**  | $49.990/mes  | Vertical Specialist                                              |

**Ninguno tiene RRHH líquido, DTE/SII ni F29.** Pero Establishen el ancla de precio de entrada y te quitan el beachhead PyME.

- **Itemizar** ($30.000/mes, 1.400+ APUs, formatos MOP/MINVU, Estado de Pago con retenciones, PowerBI, fundada 2006 en Concepción) es el **rival frontal** técnico. Techo estructural: solo Windows, LAN, sin RRHH.
- **ConstruIT** es el rival de referencia de back-office: UF 2,94/usuario/mes, piso ~UF 8,82 (~US$380). Cubre casi todo tu back-office. Le falta el prelude.
- **SARII** publica 68 reglas de 10 normas chilenas (creció de 32 a 68 en meses, con equipo mínimo). **No es rival: es partner o complemento** — tiene el contenido normativo y cero back-office.
- **Cercai** publica bespoke a $5–15M + $200–800k/mes y ataca textualmente las debilidades de los ERPs verticales.

**Corrección de datos: la Ley Karin es la N°21.643, no 21.720.** Hay que corregirlo en todos los materiales.

### 2.5 Hay foso, pero es de expertise — no de lock-in

**Profundidad MEDIA · Coste de cambio MEDIO-BAJO.**

Lo bueno es Exceptional y raro: el proyecto detecta correctamente que la NCh Elec. 4/2003 está derogada desde 2021, tiene el calendario de retención de honorarios completo hasta 2028 con test que falla en CI si no se actualiza, y **sus propios módulos declaran sus límites** (`thermal.ts` admite que su campo `ventanas` no refleja el mecanismo real del DS15/2024; `lreArchivo.ts` admite que no está certificado byte-a-byte contra la plantilla DT). Esa honestidad es un activo comercial.

El **bloqueo F30-1 es real y es el mejor bloque del proyecto** (`SubcontratoRepo.ts:164-216`, fail-closed, con un bypass silencioso ya detectado y corregido).

**Pero los incumbents ya compraron el eje laboral:** Laudus se publicita como _"localización nativa certificada ante el SII y la DT"_; **Defontana ya está en el listado oficial de la DT** (Ord. N°428). En ERP/laboral no hay ventaja.

Lo que sí es defendible: **versionado temporal de normas + tests de regresión sobre planos reales + responsabilidad profesional verificable + base de precios calibrada.** ConstruIT no versiona nada (última actualización normativa visible: enero 2024).

### 2.6 Existe un único foso verificable por un tercero — y ObraPro no está en la lista

La **autorización de la DT para sistemas de registro de asistencia (Res. Ex. N°38)**. La lista oficial tiene **27 sistemas — ObraPro no está**. Usar un sistema no autorizado es infracción del Art. 33 CT. El hash-chain es un requisito técnico, **no un sustituto**.

No se compra: certificador independiente + expediente + **12–18 meses**, con fecha de vencimiento pública. Pero cierra un riesgo legal abierto y crea el único foso que un tercero verifica.

### 2.7 Posicionamiento: la opción obvia es un error

- **(a) "El único ERP que une ingeniería y administración"** — es lo que el producto ES, pero usa "único" (falso: ConstruIT cubre el back-office) y jerga interna.
- **(b) "El sistema que te protege de la fiscalización"** — es lo que el dueño TEME, pero **hay un hueco documentado**: el bloqueo F30-1 que impide aprobar el EDP nunca vence y `approvePago` no se llama. **Vender protección con un agujero es el peor tipo de promesa.**
- **(c) "El sistema operativo de tu constructora"** — frase de pitch sin evidencia.

**La elegida describe el flujo y no promete nada que no se pueda mostrar:**

> **En 8 palabras:** "Del cubicación al estado de pago, sin planillas."
>
> **En 25 palabras:** "Un solo sistema para constructoras chilenas: del presupuesto y la cubicación al estado de pago y la nómina, con normativa chilena y control de terreno."

**ICP:** constructora chilena PyME, 20–80 trabajadores en nómina, 1–8 obras simultáneas, dueño = gerente general. El estudio de ingeniería queda como referencia y motor de referidos, no de caja. El subcontratista no aguanta el ticket. La constructora grande y el Estado quedan explícitamente fuera.

**Dato clave de comportamiento:** _el maestro de obra sí se va; el trabajador nunca cancela._ Y el producto hoy sirve a medias: el portal del trabajador **sí** está diseñado para celular y sol (campos 48px, texto 16px, QR público, geocerca, cola offline, foto comprimida). El ERP **no**: texto mínimo 9,5px, tablas de 600–980px.

### 2.8 Tu activo más defendible está en el pasivo

Hay **3 años de liquidaciones selladas con hash**, verificación pública funcionando (`/api/portal/verificar/[id]` recalcula y devuelve `integro`), y audit log inmutable de asistencia. **Eso no se copia.**

Hoy es un pasivo latente que se pierde si el cliente se va — nadie lo explica así en la venta.

---

## 3. RIESGO LEGAL INMEDIATO — dos relojes corriendo

| Riesgo                                                                                                                                                                                                                                                                                              | Estado                                                                                                | Fecha         |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------- |
| **NCh433:2026** — `BasePdfGenerator.ts:10` imprime "NCh433:2026" en el pie de **todos** los PDF, mientras el motor (`motor-nch433-2026.ts:6`) advierte que **NO** implementa la :2026 (que sí existe, publicada en julio 2026). Cuatro afirmaciones distintas sobre la misma norma en el mismo repo | 🔴 Contradicción legal                                                                                | ya activo     |
| **Ley 21.719 (ARCOP)** — vigente **15 de octubre de 2027** (Ley 21.855; antes 1 de diciembre de 2026). ARCOP está bien implementado (48 tests, distinción Responsable/Encargado, el portal deriva denuncias a la DT en vez de recibirlas). **Falta el RAT exportable**                                                                        | 🟡 A tiempo                                                                                           | **6 semanas** |
| **`src/lib/kernel/normativa/{ric,oguc,ridda}.ts`**                                                                                                                                                                                                                                                  | código huérfano (0 imports). La tabla OGUC contradice al motor térmico (`murosU: 4.0` vs `muro: 2.1`) | 🟠            |

Además: la landing anuncia **DS 66** pero no existe motor de locales de uso público. Y `AcademyEngine.canTakeCourse()` devuelve `true` siempre, con 0 tests — ruido reputacional directo.

---

## 4. RANKING DE MÓDULOS

**10 más fuertes:** RRHH/Payroll · Portal del Trabajador · Facturación DTE/SII · Asistentes de obra (IA) · Finanzas · Abastecimiento/SCM · Ingeniería eléctrica RIC SEC · Estados de Pago · Asistencia · Seguridad de infra

**5 más débiles:** 1) Academia/Malla (maqueta) · 2) Cubicaciones (3 implementaciones, 2 tests) · 3) F29/Tributario (569 LOC de UI, **0 tests en el cálculo**) · 4) Activos (repo real, 0 tests) · 5) Licitaciones (1.643 LOC en un `.tsx`, 41 LOC de dominio)

**Límite real de la cobertura:** 3.338 tests, 100% verdes — pero **44 de 45 repositorios no tienen un solo test**. `lib/domain` está blindado; Firestore no.

---

## 5. ARQUITECTURA — production-ready con reservas

**Aislamiento multi-tenant: SEGURO.** Es lo más fuerte del repo. Va por custom claims emitidos server-side tras revalidar membresía, no por confianza en la app. Un bug de filtro produce `permission-denied`, no fuga. Fallback `match /{document=**} { if false }` fail-closed. 7 vulnerabilidades P0/P1 ya corregidas y documentadas.

**Lo que mata clientes:**

| Riesgo                         | Medido                                                                                                                             | Impacto comercial                                                        |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| **Bundle** 🔴                  | `.next/static` = **16,21 MB**; chunk de **2,2 MB** = handsontable+hyperformula+exceljs+xlsx                                        | 30–60 s de espera en 3G de faena → abandono                              |
| **Offline inerte** 🔴          | `addToOfflineQueue` y `smartSave` tienen **cero consumidores**; **no hay `sw.js` tras build** (next-pwa no engancha con Turbopack) | El jefe de obra no registra avances sin señal, y la app no es instalable |
| **Sin backups/DR** 🔴          | Cero scripts en `scripts/`/`infra/`                                                                                                | Las liquidaciones firmadas (valor legal DT/SII) no tienen copia          |
| **Sin paginación** 🟠          | `startAfter` = **0** en 275k LOC + 2 N+1                                                                                           | Cuota Spark compartida                                                   |
| **Fragmentación "Partida"** 🟠 | 11 tipos, 5 colecciones, 4 motores                                                                                                 | **Dos verdades del número que se factura**                               |

**Histórico que no está en ningún dashboard:** 16 días sin cobros durante el cambio a Stripe sin claves (21-sep → 07-oct). Documentado en el propio código.

**Sorpresa positiva:** existe `cableado.test.ts`, un meta-test que **falla el build** si alguien reintroduce `@ts-nocheck`, si una ruta API usa el SDK cliente, si una ruta lee `organizationId` del body, o si el DTE vuelve a simular. **El equipo construyó su propio detector de mentiras.** Ningún competidor chileno replica esto — es argumento de venta.

---

## 6. PRECIOS — el margen no es el problema

**Modelo actual:** 4 planes (`free` / `estudio` $39.990 / `pro` $119.990 / `enterprise` a convenir), cobro vía **Flow** en **CLP**.

**Referencia de mercado (UF ≈ $41.190):** Laudus 2/4,5/6 UF · Defontana 2,5/3,5/6,99 UF · rango para empresa mediana chilena **15–32 UF/mes**. Procore USD 15–80k/año. Buildertrend USD 399–1.099/mes con **usuarios ilimitados**. JobTread: externos **gratis e ilimitados**.

**Tu `pro` está en 2,91 UF — 6–10× por debajo del mercado.** Referencia para constructora mediana chilena: 10–25 UF/mes.

**COGS:** Gemini cuesta ~**CLP 6,5/consulta** → 500 consultas = $3.230/mes = **3% del ingreso**. **La IA no es el driver de coste.** Lo son Storage ($211/cliente) y la comisión Flow (3,80%). Margen bruto 84–96%, payback 2,2 meses, LTV/CAC 9–15×.

**El problema es el churn estructural:** obras de 6–18 meses, sin re-cobro, sin dunning.

**Propuesta — métrica `base + obra activa`, usuarios de oficina incluidos, usuarios de terreno ilimitados y gratuitos.** Los tres grandes AJAX han abandonado el seat puro porque en construcción el usuario no autoriza el gasto.

| Plan                 | Precio                                  | Para quién                                                                                           |
| -------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **PUESTA EN MARCHA** | $9.900 (0,24 UF)                        | <10 personas, 1 obra, 50 consultas IA. **Beachhead; el time-to-value vive acá, no en un free vacío** |
| **OBRA**             | $32.900 (0,80 UF, 2 obras) +$7.900/obra | EDP, CDE, 300 consultas IA. Termina en 90                                                            |
| **CONSTRUCTORA**     | $79.900 (1,94 UF, 5 obras) +$8.900/obra | ERP completo, 2.000 consultas IA. 8 obras = $106.600 (2,59 UF)                                       |
| **CORPORATIVO**      | desde $169.900 (4,13 UF, 15 obras)      | SSO/auditoría/SLA. **No vendible hasta que existan**                                                 |

Anual con 15% + implementación incluida. Créditos IA a $15.900/1.000 (59% margen).

---

## 7. PLAN DE ACCIÓN — 30 / 60 / 90 días

### Los 5 QUICK WINS (esta semana, < 1 día cada uno)

| #   | Acción                                                                                      | Esfuerzo | Por qué                                                                                                     |
| --- | ------------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------- |
| 1   | **Conectar el formulario al humano** — correo + vista de leads                              | 2–4 h    | Hoy el lead cae en Firestore y el código dice _"nadie lee"_. **Sin esto, cualquier campaña pierde el 100%** |
| 2   | **Enforcement de plan en `/api/copiloto`, `/api/ai`, `/api/gemini/chat`, `analizar-bases`** | 3 h      | El plan gratis usa el producto premium                                                                      |
| 3   | **Sandbox real** — clonar `seed-demo.ts` al visitante                                       | 1–2 días | Arregla el CTA #1 y el time-to-value                                                                        |
| 4   | **Instrumentar 12 eventos** de activación/funnel                                            | 1 día    | Sin esto todo lo demás es a ciegas                                                                          |
| 5   | **Arreglar el SEO** — 6 de 7 URLs del sitemap no existen; crear `/precios` y `/contacto`    | 6–10 h   | 6 de 7 páginas indexadas están rotas                                                                        |

### 30 días — cerrar el loop comercial

- [ ] **Re-cobro real**: suscripción recurrente en Flow + dunning + expiración explícita. _Hoy no hay MRR._
- [ ] **WhatsApp como columna vertebral** (empieza con `wa.me`, 2 h): pulso diario de obra, EDP, liquidaciones, win-back. En Chile es el canal, y hoy hay **cero** WhatsApp en 275k LOC.
- [ ] **RAT exportable de ARCOP** — rige la Ley 21.719 desde el 15-oct-2027 (Ley 21.855; antes 1-dic-2026).
- [ ] **Arreglar la contradicción NCh433:2026** — o implementar, o dejar de imprimirla en los PDF.
- [ ] **Link público de EDP/propuesta con marca de agua** → el mandante entra a ObraPro → constructoras pequeñas entran. Product-led outbound.

### 60 días — profundidad defensiva

- [ ] **Cablear la cola offline + arreglar el SW** (el motor de 368 líneas con OCC ya existe; falta el cableado)
- [ ] **Sacar libs pesadas del grafo cliente**: 3 imports a `await import()` → `.next/static` de 16,21 MB → **<6 MB**, con gate en CI
- [ ] **Importador drop-and-go** (xlsx/Presto/Ondac, mapeo automático) + catálogo público "Partidas Chile 2026" + "Analizar con IA" = **aha moment en 15 minutos**
- [ ] **API bidireccional con iConstruye** — sin eso la constructora queda en dos sistemas
- [ ] **Iniciar expediente de autorización DT** (sistema de asistencia). 12–18 meses: **hoy es el día 1 o nunca**
- [ ] **Itemizador standalone a $9.990–$29.990** replicando el ancla de Itemizar/APU Chile

### 90 días — activos y foso

- [ ] **Convertir el histórico en argumento de venta**: 3 años de liquidaciones selladas con hash + verificación pública funcionando. Eso no se copia.
- [ ] **Puente técnico↔administrativo como dataset, no como feature**: precios reales por región y trimestre, rendimientos por zona, plazos de permiso por DOM. Hoy hay semillas de 63 y 731 partidas, **pero no precios propios**.
- [ ] **Partner con SARII** — tienen 68 reglas normativas y cero back-office. No son rival.
- [ ] **Red de obra**: contador de adopción del portal, "trae a tu equipo", pantalla ObraPro post-marcaje en el QR ya impreso, referidos.
- [ ] **Backups + plan de DR** — las liquidaciones firmadas tienen valor legal y no tienen copia.
- [ ] **Depurar** `kernel/normativa/*` huérfano, Academia/Maqueta, F29 con 0 tests.

---

## 8. LAS 5 FRASES QUE DEBES DECIR Y LAS 5 QUE NO

**Decir:**

1. "Del cubicación al estado de pago, sin planillas."
2. "Normativa chilena versionada, con tests de regresión sobre planos reales." _(ConstruIT no versiona nada desde enero 2024.)_
3. "Tres años de liquidaciones selladas con hash, verificables públicamente." _(Eso no se copia.)_
4. "El bloqueo F30-1 es fail-closed, y ya encontramos y corregimos un bypass ourselves." _(La honestidad técnica es un argumento.)_
5. "Constructora mediana chilena: desde 0,80 UF. Un ERP general, desde 8,82 UF." _(6–10× undercut con justification real.)_

**No decir:**

1. ❌ "El único" — ConstruIT cubre tu back-office, e Itemizar tu frente técnico. No es cierto.
2. ❌ "Te protege de la fiscalización" — el bloqueo F30-1 nunca vence y `approvePago` no se llama. **Vender protección con agujero es peor que no venderla.**
3. ❌ "IA que analiza tus obras" — es asistencia documental, no IA normativa. El RAG era humo y lo eliminaste honestamente.
4. ❌ "Funciona sin internet en terreno" — la cola offline existe pero tiene **cero consumidores** y no hay `sw.js` tras build.
5. ❌ "NCh433:2026" — el motor advierte que no la implementa.

---

## 9. ÍNDICE DE LOS 7 INFORMES

| #   | Informe                          | Líneas | Contenido                                                                                    |
| --- | -------------------------------- | ------ | -------------------------------------------------------------------------------------------- |
| 01  | `01-INVENTARIO-VERIFICADO.md`    | 447    | Superficie real, madurez por módulo, stubs, motores con conteo de tests, deuda cuantificada  |
| 02  | `02-INTELIGENCIA-COMPETITIVA.md` | 792    | ~45 actores en 5 capas, 51 fuentes, tabla maestra de 26 capacidades                          |
| 03  | `03-GROWTH-HOOKS.md`             | 984    | Auditoría de hooks en código + 5 propuestas de loops + matriz impacto/esfuerzo               |
| 04  | `04-MOAT-CUMPLIMIENTO.md`        | 1.320  | 5 motores normativos, 15 obligaciones laborales chilenas, veredicto de foso, blindaje        |
| 05  | `05-PRICING-UNIT-ECONOMICS.md`   | 964    | Reconstrucción del modelo, COGS, sensibilidad, landscape con fuentes, propuesta de packaging |
| 06  | `06-POSICIONAMIENTO-GTM.md`      | 693    | ICP en 3 capas, 4 posicionamientos evaluados, motion de ventas, canales                      |
| 07  | `07-ARQUITECTURA-RIESGO.md`      | 923    | Multi-tenancy, escalabilidad, bundle medido, costes, deuda                                   |

**Convenciones de marcado usadas en los informes:** `[CÓDIGO: ruta:línea]` verificado · `[MEDIDO: comando]` medido · `[LEY: norma + url]` fuente legal · `[FUENTE: url]` dato de mercado · `[PROPUESTA]` diseño nuevo · `[HIPÓTESIS]` inferencia · `[NO VERIFICADO]` buscado y no encontrado.

---

## 10. NOTAS DE FIABILIDAD

- **Alta confianza:** todo lo marcado `[CÓDIGO]` o `[MEDIDO]` — verificado leyendo o ejecutando sobre el repo.
- **Confianza media:** precios de competidores (fuentes públicas, pueden estar desactualizadas; hay 58 marcas `[NO VERIFICADO]` en el informe 02).
- **Sin dato:** **no existe tamaño de mercado público para software de gestión de obras en Chile.** Las tres consultoras globales discrepan 2–3× sobre el mismo TAM. Cualquier plan financiero que use un TAM de fuentes no verificadas está construido sobre arena.
- **Correcciones al corpus previo:** Ley Karin = **21.643** (no 21.720) · Trackizer, obra.social y Construware **no existen** como productos verificables · Plytix es un PIM de catálogo, no construcción.
- **Dato de calendario:** **Ley 21.719 (ARCOP) vigente el 15 de octubre de 2027** (Ley 21.855; antes 1 de diciembre de 2026).
- **Edifica 2026** abre 20–22 oct en Espacio Riesco (35.000 profesionales). Como visitante es barato; como expositor no se justifica en el presupuesto actual.
