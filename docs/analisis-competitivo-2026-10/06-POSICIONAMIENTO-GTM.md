# 06 — Posicionamiento y Go-To-Market

**ObraPro Chile** · Análisis de ICP, posicionamiento y GTM para el mercado chileno
**Fecha:** 2026-10-18 · **Autor:** Analista de Posicionamiento y GTM (subagente)
**Estado:** informe de estrategia. No modifica código.

**Regla de etiquetas usada en todo el documento:**

| Etiqueta         | Significado                                                             |
| ---------------- | ----------------------------------------------------------------------- |
| `[CÓDIGO: ruta]` | Hecho verificado leyendo el repositorio en esta fecha                   |
| `[DOC]`          | Hecho documentado en el repo (docs/, CHANGELOG) o fuente externa citada |
| `[PROPUESTA]`    | Recomendación propia de este informe, no implementada                   |
| `[HIPÓTESIS]`    | Estimación sin dato duro; hay que validarla en terreno antes de(rt)erla |

---

## Resumen en una línea

El producto ya tiene el mensaje correcto disperso en tres lugares (`de la cubicación al estado de pago`, `parte en la obra, no en la factura`, `calcula con la normativa de Chile`) **[CÓDIGO: src/components/ui/Hero.tsx:28, src/components/landing/faqData.ts:21]** pero no tiene ICP declarado, ni embudo que funcione, ni un solo cliente de referencia. El problema no es el producto: es que nadie decidió a quién le vende.

---

# BLOQUE A — ICP (Ideal Customer Profile)

## A.0 Resumen: quién NO es el cliente

Antes de los cinco segmentos, lo que se descarta explícitamente:

- **Constructora grande/multilateral** (>200 trabajadores, >20 obras simultáneas, área TI propia, SIC central): compran Procore o Autodesk ACC, tienen ciclo de 6–18 meses, comité, exigencia de SLA, auditoría y multi-organización que hoy **no existen** en el catálogo (`ssoCorporativo`, `auditoria`, `multiOrg` están en `false` o marcados "próximamente") **[CÓDIGO: src/types/billing.ts:337-344]**.
- **Quien solo quiere contabilidad y factura electrónica**: Defontana, SICO, Laudus, Buk resuelven eso mejor y más barato. No es nuestra pelea.
- **El profesional independiente sin obra**: entra al plan Gratuito, no compra. Es tráfico, no ingreso.
- **Quien busca un sustituto de AutoCAD/Revit/BIM**: no somos eso.

## A.1 Capa 1 — CLIENTE (quién compra y firma)

### Resumen comparativo

| Segmento                                                                    | Tamaño típico                                        | Dónde duele más                                                                                                             | Decisor                                                        | Ciclo de venta                          | Presupuesto/mes                                                | DSO (ciclo de cobro)                                                                       | Qué lo PIERDE                                                                                                 |
| --------------------------------------------------------------------------- | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | --------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| **1. Constructora PyME** ⭐ beachhead                                       | 20–80 trabajadores en nómina · 1–8 obras simultáneas | Margen que se fuga en bodega, asistencia y subcontratos; no sabe el costo real de la obra; caja consecuencia del EDP tardío | Dueño = gerente general (misma persona en el 80% de los casos) | **6–14 semanas** `[HIPÓTESIS]`          | Pro $119.990 **[CÓDIGO: src/types/billing.ts:276]**            | **90–180 días** contra el mandante `[HIPÓTESIS]`; DSO del dueño contra nosotros 30–45 días | "Tengo Excel y me funciona"; "mi maestro no va a usar nada"; "ya pagué Defontana"                             |
| **2. Estudio de ingeniería / arquitectura**                                 | 5–25 personas, diseño/estudio, 3–15 proyectos/año    | Repetir cubicación y presupuesto a mano; ofertar a ciegas en licitaciones                                                   | Socio/director técnico                                         | **3–8 semanas** `[HIPÓTESIS]`           | Estudio $39.990 **[CÓDIGO: src/types/billing.ts:249]**         | 30–60 días                                                                                 | "Soy proveedor, no constructor"; "con el precio de hoy no me alcanza"                                         |
| **3. Subcontratista / especialidad** (enfierrador, hormigón, instalaciones) | Maestro con 20–80 propios, 3–10 obras                | EDP que le bloquean por F30-1; retención; su propia nómina en planillas                                                     | Dueño-técnico (el mismo maestro)                               | 4–10 semanas `[HIPÓTESIS]`              | Pro o Estudio **[CÓDIGO: src/types/billing.ts:242-307]**       | 90–150 días `[HIPÓTESIS]`                                                                  | $120k/mes le destroys el margen de una especialidad; vive del "trato", no del contrato                        |
| **4. Mandante / inmobiliaria (developer)**                                  | 2–15 obras, compra y revende                         | Transparencia con su propia gerencia y con el ITO; respaldo documental para no paralizar pagos                              | Gerente de desarrollo / CFO                                    | **8–20 semanas** + comité `[HIPÓTESIS]` | Enterprise "a convenir" **[CÓDIGO: src/types/billing.ts:311]** | 60–90 días (es el que paga bien)                                                           | Ya tiene Procore; exige SLA, auditoría y multi-org que no existen                                             |
| **5. Multilateral / Estado**                                                | MOP, municipalidades, MINVU regional                 | Control de obra pública, excesos, rendición                                                                                 | Jefe de departamento técnico                                   | **6–18 meses**, licitación pública      | Presupuesto propio, 首 licitatorio                             | 120–180 días                                                                               | Sin experiencia con clientes, sin SLA, sin carta de referencia, sin disponibilidad contratada. **No vender.** |

### 1. Constructora PyME — el beachhead

**[PROPUESTA] Es el cliente principal. Todo lo demás es secundario o fuera.**

Evidencia a favor desde el propio producto:

- El plan `Pro` está descrito literalmente para él: _"Para la constructora con equipo: obra, personal y finanzas cruzados en un solo lugar"_ **[CÓDIGO: src/types/billing.ts:280-281]**, con 10 trabajadores incluidos en la base de dotación **[CÓDIGO: src/types/billing.ts:278]**.
- El wizard de onboarding separa explícitamente "Empresa constituida + Ejecuto obras (constructora)" de "Solo diseño y estudio técnico" **[CÓDIGO: src/app/onboarding/page.tsx:359-381]** — la segmentación ya existe en el código; lo que falta es la decisión comercial de_a cuál de los dos le hablamos.
- El H1 de la landing ya dice "El ERP para constructoras chilenas" **[CÓDIGO: src/components/ui/Hero.tsx:28]**.

**Por qué este y no el estudio pequeño:**

1. Tiene el dolor exacto que el producto resuelve y que el estudio no tiene: el margen que se escapa **en la obra**.
2. Tiene poder de decisión concentrado: en una PyME el dueño, el gerente y el usuario champion son la misma persona o tres vecinos. En un estudio el dueño es técnico, mira la ingeniería y pregunta "¿cuánto me ahorro?".
3. Tiene caja propia: es dueña de su facturación; el estudio vive del honorario y de laFEE del proyecto.
4. Es multiobra → la expansión es natural (1 obra → 10 obras), no hay queforcerla.
5. Su DSO de 90–180 días significa que necesita caja hoy y plata hoy: el valor de "cobrar el EDP 30 días antes" es tangible y cuantificable **[HIPÓTESIS]**.

**Qué lo pierde (en orden de frecuencia):**

1. **"Mi maestro no lo va a usar."** Es la objeción que mata deals, y hoy es parcialmente cierta **[CÓDIGO: ver A.2]**.
2. **"Ya tengo Excel y me funciona."** Se responde con una pregunta, no con una feature: "¿cuánto cuesta mantener esa planilla? ¿Quién la actualiza cuando el maestro está en faena?"
3. **"Es muy caro / es muy nuevo."** Precio anclado contra el competidor más cercano: Pro a **$119.990/mes** contra **Control ObraX a $129.000–$229.000/mes** **[CÓDIGO: src/types/billing.ts:276] / [DOC: nextsoft.cl, precios revisados ago-2026]**. ObraPro cuesta **menos** que el competidor más cercano y además trae nómina, liquidaciones y portal del trabajador, que Control ObraX no incluye **[DOC: nextsoft.cl — "no incluye contabilidad completa ni facturación electrónica"]**.
4. **"Ya pagué Defontana/SICO."** Requiere argumento de no-doble-pago: ellos llevan la contabilidad; ObraPro lleva la obra y las personas.

### 2. Estudio de ingeniería

Es el segundo segmento natural y el mejor para **SEO y para referencia**, no para caja. El código le da un plan entero (`Estudio`, $39.990, "Para el profesional independiente u oficina técnica: arquitecto, calculista, ITO") **[CÓDIGO: src/types/billing.ts:252-253]**, y el producto tiene el flujo completo cubicación → APU → presupuesto NCh 1156 → PDF **[DOC: docs/archivo/AUDITORIA_MERCADO_2026.md:21]**.

Su valor no es el ARR: es que **el estudio es quien sube la obra a Mercado Público** y quien,** cuando la obra se ejecuta, decide qué sistema usa la constructora.** Un estudio captado es un canal de referidos construido.

### 3. Subcontratista / especialidad

Tiene el dolor de cumplimiento más agudo del país (responsabilidad solidaria Ley 20.123, F30-1) y el producto tiene piezas reales ahí: bloqueo de EDP por `tieneF30_1AlDia` **[DOC: docs/F30_F30-1.md:27-28]**, ficha de subcontratista, catálogo F30/F30-1 **[DOC: docs/F30_F30-1.md:25]**.

Pero: **el precio de $119.990/mes es incompatible con una especialidad de 25 personas.** Si se quiere atacar este segmento hay que mantenerlo en plan Estudio y no prometer lo que no entra. `[PROPUESTA]` No es prioridad en los primeros 6 meses.

### 4. Mandente / inmobiliaria

Presupuesto alto, ciclo lento. **[PROPUESTA]** Objetivo a 12 meses, no a 3. Requisito previo: 3 constructoras PyME de referencia que ya operen en el sistema. El argumento para este segmento no es "construye más rápido" sino "todo su expediente de obra está en un solo lugar y no se paraliza un pago por un documento faltante".

### 5. Multilateral / Estado

**No le vendemos.** El ciclo (6–18 meses), la exigencia de experiencia comprobable y de SLA, y la ausencia actual de esas capacidades lo hacen un no. Ver B.4.

## A.2 Capa 2 — USUARIO (el day-to-day real)

### El usuario de terreno existe y el producto lo contempla — a medias

**Lo que sí está resuelto (y es mejor que la mayoría del mercado):**

| Evidencia                                                                                                                                                          | Dónde                                                                                                     | Por qué importa                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Ruta de marcaje por QR **pública**, sin login de ERP, con geocerca, hash SHA-256 encadenado y confirmación protegida contra guantes o bolsillo                     | **[CÓDIGO: src/app/marca-asistencia/[token]/page.tsx:4-21]**                                              | Es exactamente el flujo de un capataz en la portería con el celular en una mano                                           |
| Botón táctil de marcación, reloj oficial en vivo, cámara de comprobación, **geolocalización no bloqueante** (la marca se registra aunque el GPS falle)             | **[CÓDIGO: src/components/portal/asistencia/MarcarAsistencia.tsx:6-13]**                                  | El último release (0.26.0) es exactamente esto: "marcación táctil con cámara y reloj en vivo, asistencia sin bloqueo gps" |
| Foto comprimida a **30–50 KB** "para faenas con baja señal"                                                                                                        | **[CÓDIGO: src/components/portal/asistencia/MarcarAsistencia.tsx:68]**                                    | Alguien pensó en la obra con mala señal, no en el escritorio con fibra                                                    |
| Portal del trabajador con campos de **48 px y texto de 16 px**: "los usan desde el celular, a veces al sol"                                                        | **[CÓDIGO: src/app/portal/login/page.tsx:7-9]**                                                           | Decisión de diseño explícita para usuario de baja alfabetismo digital y sol en la cara                                    |
| Cola offline en IndexedDB (`localforage`) con 3 reintentos y tipos `parte_diario`, `avance_partida`, `material_consumido`, `nc_obra` + `OfflineBanner` en el shell | **[CÓDIGO: src/lib/services/offlineQueueService.ts:14-40; src/components/kernel/DashboardShell.tsx:316]** | La faena no tiene buena señal; el sistema no puede perder el parte diario                                                 |
| PWA funcional: `@ducanh2912/next-pwa` activo en producción con `aggressiveFrontEndNavCaching` y `reloadOnOnline`                                                   | **[CÓDIGO: next.config.ts:1-14]**                                                                         | Se puede "instalar" en el celular, no es una pestaña más                                                                  |
| Instancia de Auth separada para el portal del trabajador, que **nunca** lee Firestore directo, solo `/api/portal/*`                                                | **[DOC: docs/PORTAL_TRABAJADOR.md:27-44]**                                                                | El obrero nunca toca el ERP. Es la mejor decisión de arquitectura del repo                                                |

**Veredicto sobre este punto: para el trabajador de faena, el producto está bien designed. Para el maestro de obras —que es el usuario que decide si la obra se ordena o no— el producto está diseñado para escritorio.**

### El problema: el ERP es de escritorio

- **Tipografía mínima de 9,5 px** por "fatiga visual con UI densa" **[CÓDIGO: CLAUDE.md:140]**. En un celular al sol, 9,5 px no se lee.
- **Tablas de 600 a 980 px de ancho mínimo** en prácticamente todos los módulos de RRHH, Finanzas e Ingeniería: `min-w-[980px]` en tratos, `min-w-[960px]` en costos por obra, `min-w-[900px]` en CxP y licitaciones, `min-w-[860px]` en liquidaciones, tesorería y presupuestos **[CÓDIGO: src/app/dashboard/rrhh/tratos/page.tsx:643; src/app/dashboard/rrhh/costos-por-obra/page.tsx:288; src/app/dashboard/finanzas/cxp/page.tsx:186; src/app/dashboard/rrhh/liquidaciones/page.tsx:1493]**. En el celular eso es desplazamiento horizontal infinito.
- Existe trabajo móvil real y reciente: `MobileFieldNav`, `plan-semanal` con versión de tarjetas bajo `md:hidden`, tablas como tarjetas en móvil (release 0.16.0), sidebar con cajón y barra inferior **[CÓDIGO: src/components/obra/MobileFieldNav.tsx:40; src/app/dashboard/proyectos/[id]/plan-semanal/page.tsx:383; src/components/kernel/Sidebar.tsx:425-439, 701]**. Pero es inconsistente: algunas pantallas sí, la mayoría no.
- El rol `JEFE_TERRENO` existe pero tiene permisos de "Proyectos + Activos" **[CÓDIGO: src/app/unirse/page.tsx:89-95]**: un jefe de obra que además necesita ver asistencia, EDP y subcontratos no los tiene por defecto.

**[PROPUESTA] El "Modo Obra": la pantalla que gana la faena.**
Cinco preguntas, una obra, un celular, sin navegación:

1. ¿Quién está en faena hoy y quién no marcó?
2. ¿Qué se pidió a bodega y llegó?
3. ¿Cómo vamos contra la curva S de esta partida?
4. ¿El EDP del mes está listo o qué le falta?
5. ¿Qué está bloqueado por el mandante?

Sin esto, la promesa "sistema para la obra" es de oficina. Con esto, es de faena — y es también lo que el competidor más cercano intenta resolver con WhatsApp **[DOC: nextsoft.cl — "WhatsApp integrado de forma nativa"]**.

## A.3 Capa 3 — COMPRADOR vs USUARIO (el decoupling)

| Actor                       | Compra?       | Usa?                                 | Qué mira                                                                     | Cómo lo sirve ObraPro hoy                                             | Qué falta                                                               |
| --------------------------- | ------------- | ------------------------------------ | ---------------------------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| **Dueño / gerente general** | **Sí**        | Sí (5 min/semana)                    | ¿Cuánto hay en caja? ¿Qué obra gana y cuál se desangra? ¿Me van a sancionar? | Dashboard de centro de operaciones, BI, flujo de caja, estado de pago | Un resumen ejecutivo de **una página mensual** imprimible               |
| **Gerente de proyecto**     | Influye       | Sí (diario)                          | Curva S,EDP del mes, subcontratos, Dotación                                  | Proyectos, finanzas de obra, plan semanal                             | Mismo Modo Obra, en horizontal                                          |
| **Jefe de obra / maestro**  | **Veto real** | **Sí (todos los días, en la faena)** | Lo que pasó hoy, quién falta, qué material falta                             | Proyecto + Activos; Marcaje QR                                        | **Modo Obra móvil. Es el usuario decisivo.**                            |
| **Bodeguero / comptable**   | No            | Sí                                   | Orden de compra, entrada, salida                                             | OC, bodega, 3-way match                                               | Bien cubierto                                                           |
| **ITO / mandante**          | No            | Sí (lee)                             | ¿Está todo respaldado?                                                       | Rol `ITO` solo lectura                                                | Carpeta de obra por proyecto                                            |
| **Trabajador de faena**     | No (nunca)    | Sí (1 min/día)                       | Marcar, ver su liquidación                                                   | Portal del trabajador, QR, offline                                    | **Ya es el mejor usuario del producto. Es el que nunca va a cancelar.** |

**Diagnóstico del decoupling:**

- La estructura de roles es correcta y está declarada en un solo lugar **[CÓDIGO: src/config/navegacion.ts:68-88; src/app/unirse/page.tsx:39-153]**: 10 roles, cada uno con sus módulos, el menú oculta lo que el rol no puede ver y marca con candado lo que el plan no incluye.
- **Pero la interfaz es una sola.** Los diez roles comparten el mismo `DashboardShell`, la misma densidad tipográfica y las mismas tablas anchas. No hay "shell por rol": hay un ERP con permisos. Un ITO y un maestro de obra ven la misma máquina, con distinta visibilidad.
- **[PROPUESTA] La palanca comercial más subutilizada del producto es que el trabajador nunca va a cancelar.** Cuando un maestro marca su asistencia con el celular de la faena, la constructora queda captive. Por eso el wedge de adopción debe ser el **QR de asistencia**, no el dashboard: es el único punto donde el usuario real no tiene alternativa, no tiene Excel y no tiene el sistema del competitor.
- **El decoupling se rompe en la venta, no en el producto.** El dueño compra, el jefe de obra decide si lo usa, y si el jefe de obra no lo usa, todo el back-office es ficción. El artefacto de venta tiene que ser una prueba en terreno con la jefatura real, no una demo de escritorio para el dueño.

---

# BLOQUE A — Veredicto

**ICP elegido: constructora chilena PyME, 20–80 trabajadores en nómina, 1–8 obras simultáneas, con dueño = gerente general.**

- **Usuario de arranque:** el jefe de obra / maestro (usuario diario, móvil, con solar) — hay que construirle el Modo Obra.
- **Usuario de retención:** el trabajador de faena (portal + QR) — nunca cancela.
- **Comprador:** el dueño-geri.
- **Wedge de contrato:** **una obra**, no el módulo completo.
- **Wedge de producto:** **Estado de Pago**, porque es lo que factura.

---

# BLOQUE B — POSICIONAMIENTO

## B.1 Auditoría del posicionamiento ACTUAL

### Lo que el producto dice de sí mismo (con cita)

| Superficie          | Qué dice                                                                                              | Dónde                                                        |
| ------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `<title>`           | "ObraPro Chile \| ERP para constructoras — de la cubicación al estado de pago"                        | **[CÓDIGO: src/app/page.tsx:11]**                            |
| H1 hero             | "El ERP para constructoras chilenas, de la cubicación al estado de pago."                             | **[CÓDIGO: src/components/ui/Hero.tsx:28]**                  |
| Etiqueta hero       | "ERP de construcción · Hecho en Chile"                                                                | **[CÓDIGO: src/components/ui/Hero.tsx:26]**                  |
| Ficha del sistema   | Estudio / Obra / Personas / Finanzas / Normativa / **En desarrollo: Factura electrónica ante el SII** | **[CÓDIGO: src/components/ui/Hero.tsx:12-19]**               |
| Pregunta 1 del FAQ  | "Un ERP administrativo parte en la factura. ObraPro parte en la obra"                                 | **[CÓDIGO: src/components/landing/faqData.ts:21]**           |
| Título de normativa | "Calcula con la normativa de Chile, no con una planilla"                                              | **[CÓDIGO: src/components/landing/Normativa.tsx:45]**        |
| Pregunta 2 del FAQ  | "ObraPro calcula con los criterios de RIC, RIDAA, DS 66, NCh 853 y NCh 433..."                        | **[CÓDIGO: src/components/landing/faqData.ts:25]**           |
| Cierre              | "Agenda 30 minutos con el equipo que construye ObraPro."                                              | **[CÓDIGO: src/components/ui/FinalCTA.tsx:23]**              |
| Acceso anticipado   | "Sé una de las primeras constructoras en Chile en operar con ObraPro"                                 | **[CÓDIGO: src/components/landing/AccesoAnticipado.tsx:12]** |
| Onboarding          | "¿Cómo ejerces tu actividad?" → ¿diseño o ejecución? → ¿cuántas obras?                                | **[CÓDIGO: src/app/onboarding/page.tsx:243, 322, 416]**      |
| README              | _"This is a Next.js project bootstrapped with create-next-app"_                                       | **[CÓDIGO: README.md:10]**                                   |

### ¿Hay value prop clara?

**Sí, y es buena.** Tres frases que están en el producto y funcionan:

1. **"De la cubicación al estado de pago"** — describe el ciclo completo, no una lista de módulos.
2. **"Parte en la obra, no en la factura"** — la mejor frase anti-competitiva del repo.
3. **"Calcula con la normativa de Chile, no con una planilla"** — la mejor frase técnica.

El problema no es que falte value prop. **El problema es que cada superficie habla con una audiencia distinta y ninguna coincide con las otras.**

### Las siete incoherencias (esta es la auditoría)

**I-1 · Cuatro públicos en una sola página.**
La landing dice "para constructoras" **[CÓDIGO: src/components/ui/Hero.tsx:28]**. El onboarding distingue profesional independiente / oficina técnica de diseño / constructora **[CÓDIGO: src/app/onboarding/page.tsx:250-381]**. El catálogo tiene 4 planes con 4 públicos distintos **[CÓDIGO: src/types/billing.ts:222, 252, 280, 314]**. Quien llega por SEO buscando "cubicación" (que es de estudios) aterriza en una landing de constructoras y no encuentra su plan en ninguna parte.

**I-2 · La landing subdeclara una capacidad que ya existe.**
Hero dice _"En desarrollo: Factura electrónica ante el SII"_ **[CÓDIGO: src/components/ui/Hero.tsx:18]** y el FAQ dice _"está en desarrollo y todavía no forma parte del producto"_ **[CÓDIGO: src/components/landing/faqData.ts:37]**. Pero existe `/api/integraciones/sii-dte` con `emitirDTEReal()` **[CÓDIGO: src/app/api/integraciones/sii-dte/route.ts:26; src/lib/services/sii/dteProvider.ts:77]**, endpoint de encolado `/api/v1/finance/invoices` **[CÓDIGO: src/app/api/v1/finance/invoices/route.ts]**, runbook de emisión con Cloud Tasks y DLQ **[DOC: docs/runbook-sii-worker.md]** y un CHANGELOG que ya documenta la corrección de la emisión con perfil de empresa y folio real **[DOC: CHANGELOG.md:49-52]**.

Contra SICO y Defontana, cuya venta **es** el SII, autodescalificarse cuesta deals. **[PROPUESTA]** Decidir explícitamente: o se anuncia (porque existe y está probado en producción), o se responde con honestidad en la demo pero **no se dice "en desarrollo" en la landing pública** porque ya no es cierto.

**I-3 · El mejor argumento de venta está enterrado.**
Existe un módulo completo de fiscalización: LRE, Libro de Asistencia Electrónico, XML de contratos, XML de finiquitos **[CÓDIGO: src/app/dashboard/rrhh/fiscalizacion-dt/page.tsx:5-23]**, más `ley-karin`, `derechos-arcop`, `sence`, `vacaciones`, `cphs`, y bloqueo de EDP por F30-1 **[DOC: docs/F30_F30-1.md:23-30]**. En la landing, esto aparece como una línea: _"Previred y LRE"_, dentro de la tabla de normativa **[CÓDIGO: src/components/landing/Normativa.tsx:33-34]**.

El miedo a la multa es **el argumento más tangible y quantifiable que existe en construcción chilena**, y está en la letra chica.

**I-4 · Tres CTAs compitiendo en una landing.**
"Agenda una demo" (hero, nav, precios, cierre) + "Probar el entorno de demostración" + "Crear cuenta gratis" **[CÓDIGO: src/components/ui/Hero.tsx:40-44; src/components/ui/Pricing.tsx:102-113]**. Y encima una sección entera llamada "Acceso anticipado" con el texto "entra ahora, mientras se construye" **[CÓDIGO: src/components/landing/AccesoAnticipado.tsx:29]**.

Un mensaje de "estamos en beta" mezclado con un mensaje de "agenda tu demo" dice: _no estamos listos_. Y el modo invitado, además, puede no abrir el dashboard: el propio código avisa que _"el modo demo local no puede acceder al dashboard — no genera token JWT válido"_ **[CÓDIGO: src/contexts/AuthContext.tsx:377-378]**.

**I-5 · Cero prueba social.**
No hay logos, testimonios, cifras ni casos. Es correcto por política interna y bien ejecutado (los comentarios lo dicen explícitamente) **[CÓDIGO: src/components/landing/AccesoAnticipado.tsx:6-7]**. Pero significa que **cada venta arranca en 0% de confianza** y que el primer argumento del vendedor tiene que ser la demostración, no la referencia.

**I-6 · El formulario no califica y el lead no llega a nadie.**
`leadSchema` pide email, empresa, nombre, mensaje y origen **[CÓDIGO: src/components/landing/leadSchema.ts:21-53]**. **No pide teléfono, no pide número de obras, no pide RUT, no pide cómo controlan hoy.** Y el lead se guarda en la colección `leads` de Firestore, sobre la que el propio repositorio dice: _"Esta clase NO ofrece lectura: nadie lee leads desde la app"_ **[CÓDIGO: src/lib/repositories/LeadsRepository.ts:12]**.

**No hay correo, no hay notificación, no hay Slack, no hay vista.** El Embudo termina en una colección invisible. Detallado en BLOQUE D.

**I-7 · La marca solo existe dentro del producto.**
El README es el boilerplate de `create-next-app` **[CÓDIGO: README.md:10-45]**. El `manifest.json` declara `"theme_color": "#2D6BE4"` — un azul que contradice la identidad del producto, cuya regla es que el naranja `#F97316` es el único acento **[CÓDIGO: public/manifest.json:9 vs CLAUDE.md:126]**. Y el `start_url` es `/portal/asistencia` **[CÓDIGO: public/manifest.json:5]**, o sea, la primera pantalla que ve el usuario al "instalar" la app es el portal del trabajador, no el producto.

## B.2 Tres candidatos, con honestidad brutal

### (a) "El único ERP chileno que une ingeniería técnica y administración de obra"

| Dimensión            | Evaluación                                                                                                                                                                                                                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mercado objetivo     | Estudios técnicos + constructoras de specialize (instalaciones, industrial, edificación media). No es el dueño PyME genérico.                                                                                                                                                                           |
| Diferenciación       | **La más real del producto.** 32 motores normativos, cubicación NCh 1156/NCh 353, cierre OGUC, pre-dimensionamiento estructural **[CÓDIGO: CLAUDE.md:158-168]**. Es difícil de copiar y es verificable en una demo.                                                                                     |
| Credibilidad         | **Alta.** Es literalmente lo que el código hace. Un auditor de bases puede auditarlo.                                                                                                                                                                                                                   |
| Precio que justifica | $40k–$120k/mes, y permite subir.                                                                                                                                                                                                                                                                        |
| Ease-of-explanation  | **Alto.** "Tu cubicación y tu estado de pago están en el mismo sistema" se dice en una frase y se demuestra en tres clics.                                                                                                                                                                              |
| **Problemas**        | ① "Único" es absoluto: CYPE hace ingeniería dentro de la obra y Procore integra presupuesto. Un cliente te lo desmentirá en la siguiente reunión. ② "Ingeniería técnica" es lenguaje interno, no de dueño. ③ No engancha al jefe de obra ni al trabajador. ④ No toca el dolor #1 (la multa, el margen). |

**Veredicto: el mejor mensaje de producto y el peor mensaje de mercado.** Debe ser el pilar de la página, no el H1.

### (b) "El sistema que te protege de la fiscalización y de la multa"

| Dimensión            | Evaluación                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mercado objetivo     | Toda constructora con personal en obra. Amplio y_atomizado.                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Diferenciación       | **Parcial.** Existe en código (LRE, asistencia electrónica, contratos/finiquitos XML, bloqueo de EDP por F30-1, Ley Karin) **[CÓDIGO: src/app/dashboard/rrhh/fiscalizacion-dt/page.tsx]** — **PERO con un hueco documentado y grave: la casilla "F30-1 al día" nunca vence y `approvePago` "no se llama desde ninguna parte"** **[DOC: docs/F30_F30-1.md:29-30]**. Vender _protección_ con un mecanismo de protección que tiene un agujero es la peor promesa posible para un producto que vende confianza. |
| Credibilidad         | Media-alta si se cuenta como hecho concreto ("genera el archivo que la DT pide"), **baja** si se promete como resultado ("no te van a sancionar").                                                                                                                                                                                                                                                                                                                                                          |
| Precio que justifica | El único mensaje que justifica pagar Enterprise.                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Ease-of-explanation  | **Muy alto.** "El que no tiene el LRE listo le paralizan la nómina" lo entiende cualquier dueño sin explicación.                                                                                                                                                                                                                                                                                                                                                                                            |
| Problemas            | ① El miedo compra una vez; después hay que dar la razón de operar. ② "Cumplimiento" ya es feature de todos (Defontana, SICO). ③ Posiciona a ObraPro como consultor de cumplimiento y **entierra el foso real** (los motores normativos).                                                                                                                                                                                                                                                                    |

**Veredicto: el mejor mensaje de venta para el dueño y el peor mensaje de identidad.** Debe ser la primera objeción que se responde, no el H1.

### (c) "ObraPro es el sistema operativo de tu constructora"

| Dimensión           | Evaluación                                                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Mercado objetivo    | Todos. Demasiado amplio.                                                                                                       |
| Diferenciación      | **Ninguna.** "Sistema operativo de X" es un lugar común y ya existe una empresa chilena con ese nombre.                        |
| Credibilidad        | **Baja.** No hay ecosistema, ni integraciones reales, ni marketplace, ni developers, ni terceros. No hay nada que lo sostenga. |
| Precio              | No permite anclar nada.                                                                                                        |
| Ease-of-explanation | Bajo. Suena a statement de presentación, no a razón de compra.                                                                 |

**Veredicto: DESCARTADO.** Es la frase de un pitch de superpower, no de un producto en 0.26.0 sin clientes de referencia **[CÓDIGO: package.json:3]**.

### (d) PROPUESTA — "Del cubicación al estado de pago, sin planillas."

**Por qué esta gana:**

1. **Describe un flujo, no una lista de módulos.** El cliente no compra módulos; compra la continuidad entre lo que se estudia, lo que se ejecuta y lo que se cobra. Eso es exactamente lo que hace el producto **[CÓDIGO: src/components/landing/FlujoObra.tsx:4-45]**.
2. **Es verificable en 5 minutos de demo**, sincredentials, sin Permissions, sin "próximamente".
3. **No usa absolutos.** No se puede desmentir. Nadie más lo dice.
4. **No promete cumplimiento que no existe** (a diferencia de b).
5. **No es jerga interna** (a diferencia de a).
6. **Es lo que el mercado no está ocúpando.** Los ERPs administrativos parten en la factura; los técnicos (CYPE, Presto) parten en el plano. **El flujo "partida → avance → estado de pago" con personas y norma chilena dentro es espacio vacío** **[DOC: la comparativa de nextsoft.cl separa estrictamente "ERP + SII" (SICO), "abastecimiento" (iConstruye), "subcontratos/EP" (GestraCOO) y "control de terreno" (Control ObraX); ninguno ocupa el ciclo completo con ingeniería + personas]**.
7. **No hay que reconstruir el mensaje**: ya está en la landing, en el H1 y en el FAQ. Es un problema de foco, no de escritura.
8. **Permite content engine**: EDP, retenciones, curva S, cubicación NCh 1156, F30-1 — son búsquedas reales que este producto ya puede responder.

## B.2.1 RECOMENDACIÓN

**Posicionamiento recomendado: (d) como H1, articulado con (a) como pilar de página y (b) como la respuesta a la objeción y como segundo mensaje.**

Razonamiento en una frase: **(a) es lo que el producto ES, (b) es lo que el dueño TEME, (d) es lo que el cliente PIDE — y el posicionamiento se decide por lo que la gente busca comprar, no por lo que a uno le gusta construir.**

Estructura de mensaje:

| Nivel                     | Mensaje                                                                                                                         | Para qué                            |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| **H1 (8 palabras)**       | Del cubicación al estado de pago, sin planillas.                                                                                | Ganar atención y SEO                |
| **Subhead**               | Un solo sistema para constructoras chilenas: de la cubicación al estado de pago, con personas, Finances y la normativa chilena. | Traducir el H1 en Alcance           |
| **Pilar 1 — Flujo**       | Cómo fluye una obra: estudio → ejecución → personas → finanzas, sin retipear **[CÓDIGO: FlujoObra.tsx]**                        | El cuerpo de la página              |
| **Pilar 2 — Técnica (a)** | Calcula con la normativa de Chile, no con una planilla: RIC, RIDAA, DS 66, NCh 853, NCh 433 **[CÓDIGO: Normativa.tsx]**         | La diferenciación difícil de copiar |
| **Pilar 3 — Riesgo (b)**  | Los archivos que la DT pide, listos: LRE, asistencia electrónica, contratos y finiquitos **[CÓDIGO: fiscalizacion-dt]**         | La objeción que cierra la venta     |
| **Pilar 4 — Campo**       | El maestro marca con el celular que ya usa. Sin señal funciona.                                                                 | El usuario que no cancela           |

## B.3 Jerarquía de mensajes

### En 8 palabras

> **"Del cubicación al estado de pago, sin planillas."**
> _(Del 1 · cubicación 2 · al 3 · estado 4 · de 5 · pago 6 · sin 7 · planillas 8)_

Es corta, es chilena ("planilla", no "hoja de cálculo"), nombra el ciclo completo, define al competidor real (Excel, no un ERP) y no promete nada que no se pueda mostrar.

**Alternativa si se quiere másiclass:** "La obra completa, del precio al estado de pago." (9 palabras).

### En 25 palabras

> **"Un solo sistema para constructoras chilenas: del presupuesto y la cubicación al estado de pago y la nómina, con normativa chilena y control de terreno."**
> _(Un 1 · solo 2 · sistema 3 · para 4 · constructoras 5 · chilenas 6 · del 7 · presupuesto 8 · y 9 · la 10 · cubicación 11 · al 12 · estado 13 · de 14 · pago 15 · y 16 · la 17 · nómina 18 · con 19 · normativa 20 · chilena 21 · y 22 · control 23 · de 24 · terreno 25)_

Cubre las 5 cosas que un competidor debe tener: **público, flujo, sello chileno, personas y terreno.**

### Los 3 mensajes por audiencia

**Dueño / gerente general** (el que firma) — _mensaje: riesgo y margen_

> "El margen de tu obra no se pierde en la obra: se pierde en los números que nadie cruzó. ObraPro te muestra el costo real de cada obra antes de que se lo cobren, y tiene listos los archivos que la Dirección del Trabajo pide — LRE, asistencia electrónica, contratos y finiquitos — el mismo día que los necesitas."

Por qué: a este actor no le vendes tecnología, le vendes que no le paren el pago y que no lo sancionen. El segundo componente (DT) es el que hoy está enterrado en la landing **[CÓDIGO: I-3]**.

**Gerente de proyecto / jefe de obra** (el que decide si se usa) — _mensaje: continuidad_

> "Lo que pasa en faena entra por el mismo celular que ya usan tus maestros —parte diario, avance por partida, asistencia— y el estado de pago del mes sale de ahí, no de una planilla que alguien actualiza el viernes."

Por qué: este actor vive el problema del retypeo todos los días. Es el que puede matar la venta con una frase ("mi equipo no lo usa") oPYGarla con otra.

**Estudio / presupuestador** (el que trae la obra) — _mensaje: técnica_

> "Cubicación, APU y presupuesto con cierre NCh 1156 en el mismo flujo que la obra, con motores que aplican RIC, RIDAA, DS 66 y NCh 433, y auditoría de bases de licitación para que no ofertes inadmisible."

Por qué: es el que busca en Google ("presupuesto de obra NCh 1156", "cubicación por partidas") y el que puede elegir el software de la constructora entera. **[CÓDIGO: src/app/page.tsx:14-22 — las keywords actuales ya apuntan a estas búsquedas]**

**Bonus — el señor del obrero** (no compra, pero decide si la venta se pierde):

> "Marco entrada, veo mi liquidación y firmo mis documentos, sin ir a la oficina."

## B.4 Anti-posicionamiento

### Contra qué SÍ atacamos

| Atacar                                     | Cómo                                                                                                                                 | Por qué es legítimo                                                                           |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| **Excel + WhatsApp** (el Status Quo real)  | No como crítica, sino como historia: "cuando la obra crece, la planilla se rompe, y nadie te dice dónde"                             | Es un hecho del rubro, no un ataque a un competidor con empleados                             |
| **Procore**                                | Solo por **precio y                                                                                                                  | time-to-value**: ">US$20.000 al año, en dólares, cotizado por volumen" **[DOC: nextsoft.cl]** | Es un hecho público y verificable de su modelo de cobro |
| **El ERP administrativo mal implementado** | La frase que ya existe en el repo: "un ERP administrativo parte en la factura; ObraPro parte en la obra" **[CÓDIGO: faqData.ts:21]** | Posicionamiento por categoría, no por nombre                                                  |

### Contra qué NO nos alineamos

- **No contra la CChC ni contra ONDAC.** Son la **fuente** de precios del rubro, no competidores: "no compitas contra ellos: intégralos o diferénciate con flujo" **[DOC: docs/archivo/AUDITORIA_MERCADO_2026.md:76]**.
- **No contra Defontana / SICO / Laudus / Buk.** Son ERPs generales. El cliente que los quiere no es nuestro cliente. Alinearse ahí es pelear en el terreno donde el otro tiene 30 años y mejor soporte.
- **No contra iConstruye.** Su red de proveedores es su foso ("más del 30% del PIB de la construcción se transa por su plataforma") **[DOC: nextsoft.cl]**; no vamos a ganar por abastecimiento.
- **No contra CYPE/Presto.** El ingeniero chileno ya los usa; atacar su herramienta esresteril.
- **No contra Control ObraX en su terreno (WhatsApp).** Es más chica que nosotros en alcance **[DOC: nextsoft.cl — "no incluye contabilidad completa ni facturación electrónica"]** y su precio es más alto **[DOC]**; pelear ahí es pelear en su vantaje.

### A quién NO le vendemos (declarado, no implícito)

1. **Constructora grande o multilateral** (>200 trabajadores, >20 obras, área TI, SIC central, comité de TI).
2. **Quien solo quiere contabilidad y factura electrónica** — le decimos que vaya a Defontana/SICO y le dejamos el contacto. Esto cuesta deals y los gana.
3. **Quien busca un sustituto de AutoCAD/Revit/BIM.**
4. **El profesional independiente sin equipo ni obra**: entra al plan Gratuito, no es oportunidad de venta.
5. **Quien tiene un ERP a medida y quiere "solo un módulo suelto"**: es un proyecto de consultoría, no un SaaS; se cotiza aparte o se rechaza.

---

# BLOQUE C — GO-TO-MARKET

## C.1 Canales específicos de Chile

| #     | Canal                                                                                                                                                                                                  | CAC estimado                                                                          | Velocidad al primer ingreso | Fit con el ICP | Comentario                                                                                                                                                                  |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- | --------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1** | **Venta directa del fundador** (outbound a lista propia)                                                                                                                                               | **$80k–$180k** CLP `[HIPÓTESIS]` (0,5–1,5 día de fundador por cierre)                 | 3–6 semanas                 | ★★★★★          | **Es el canal de los primeros 12 meses.** No hay presupuesto de marketing ni equipo: la founder-led sales es la única forma                                                 |
| **2** | **Referidos de obra**                                                                                                                                                                                  | **$30k–$70k** `[HIPÓTESIS]`                                                           | 2–4 semanas                 | ★★★★★          | El canal más barato y más creíble que existe en construcción: "el de la obra de al lado"                                                                                    |
| **3** | **SEO de intención de obra**                                                                                                                                                                           | **$40k–$90k** con 3–6 meses de maduración `[HIPÓTESIS]`                               | 3–6 meses                   | ★★★★☆          | El único canal que trabaja **mientras** el fundador vende. Hoy está roto (ver D)                                                                                            |
| 4     | CChC y asociaciones (regional, nacional), Sociedad de Ingenieros, Colegio de Arquitectos,_master guilds de subcontratistas                                                                             | $60k–$150k `[HIPÓTESIS]`                                                              | 4–12 semanas                | ★★★★☆          | Una charla técnica en una CChC regional es la mayor densidad de decisores por hora en Chile. Lento pero da credibilidad de Immediate                                        |
| 5     | Aliados / integradores (contadores, consultants de gestión de obra, estudios que migran clientes a digital)                                                                                            | $50k–$120k `[HIPÓTESIS]`                                                              | 6–12 semanas                | ★★★★☆          | **El canal más escalable y el menos usado.** El contador es quien le dice a la constructora "cambia esto". Margen 15–25%                                                    |
| 6     | Eventos: **Edifica** (20–22 oct 2026, Espacio Riesco, CChC + FISA, +700 expositores y 35.000 profesionales) **[DOC: edifica.cl]**, Semana de la Construcción CChC (13–15 mayo 2027) **[DOC: cchc.cl]** | Visita: $150k–$400k (entradas + 2 días) `[HIPÓTESIS]` · Expositor: $3M+ `[HIPÓTESIS]` | Inmediato                   | ★★★☆☆          | **Edifica 2026 abre en 2 días.** Asistir como visitante con lista de 30 constructoras y una hora por stand es la ventana más barata del año. **Stand: no justificable hoy** |
| 7     | LinkedIn del fundador                                                                                                                                                                                  | $70k–$150k `[HIPÓTESIS]`                                                              | 2–4 meses                   | ★★★☆☆          | El dueño/gerente de constructora está en LinkedIn más que en cualquier red. Contenido "cómo cotizar una obra en 2026", **no** "mira nuestro ERP"                            |
| 8     | Grupos de WhatsApp del rubro (encargados de obra, maestros)                                                                                                                                            | $20k–$50k `[HIPÓTESIS]`                                                               | 1–2 semanas                 | ★★★☆☆          | Canal de **distribución y Survival**, no de adquisición. Se entra con contenido técnico, nunca con venta. Es donde se decide si el producto sobrevive en la faena           |
| 9     | Influencers / creators                                                                                                                                                                                 | $100k–$250k `[HIPÓTESIS]`                                                             | 2–4 meses                   | ★★☆☆☆          | El influencer aquí no es una persona: es **un cálculo**. Un video explicando cómo hacer un EDP bien hecho trae más que un influencer de arquitectura                        |
| 10    | Marketplaces y App Stores                                                                                                                                                                              | n/a                                                                                   | —                           | ★☆☆☆☆          | Un ERP no se descubre en la App Store. El `manifest.json` además apunta mal (`start_url: /portal/asistencia`) **[CÓDIGO]**                                                  |
| 11    | Multilateral / Estado                                                                                                                                                                                  | prohibitivo                                                                           | 6–18 meses                  | ★☆☆☆☆          | **No vendemos** (ver B.4)                                                                                                                                                   |

### Los 3 canales prioritarios

1. **Venta directa del fundador, con lista propia construida desde datos públicos.**
   **[PROPUESTA] El radar de licitaciones ya es un motor de prospección gratis y está corriendo**: hay un cron diario que sincroniza Mercado Público **[CÓDIGO: vercel.json:5-8; src/app/api/cron/mercado-publico/licitaciones/route.ts]** que alimenta "radar, kanban, search, map" **[CÓDIGO: src/app/dashboard/licitaciones-estudios/page.tsx:17-20]**. Cruzar "quién licita construcción" + "quién ganó la obra" produce una lista de constructoras con nombre, RUT y obra — lista de prospección que hoy se está paginating gratis.
   Complemento: permisos de obra en la DOM municipal (público, gratis, filtrable por comuna, fecha y tipo).

2. **Referidos, con un mecanismo explícito** — no "si te gusta recomiéndale a alguien", sino: _cada cliente que activa 2 obras trae 1 reunión de otro dueño_. Es la única forma de que un producto de obra crezca en un mercado donde todos se conocen.

3. **SEO de intención de obra** — arreglar el sitemap y publicar 1 página por intención con material que ya existe. El competidor más cercano ya lo hace (comparativas "mejores software de control de obras Chile 2026", "cuánto cuesta un software de constructora", calculadoras de avance y curva S) **[DOC: nextsoft.cl]** y le funciona como canal principal de captación. Ours has better raw material: NCh 1156, cubicación, curva S, EDP, F30-1, UF/UTM.

### El canal que hay que construir primero aunque no sea de adquisición

**CChC regional + contadores aliados.** Un contador que migra a 3 constructoras al año es un vendedor con credibility gratis. `[PROPUESTA]` Programa "Certificado ObraPro": formación pagada o comissão, una sesión al mes en la sala de la CChC.

## C.2 Sales motion

### No es self-serve (y el self-serve actual es un embudo sin dueño)

El flujo existente es registro → wizard de onboarding → creación de organización → checkout Flow **[CÓDIGO: src/app/onboarding/page.tsx:151-204]**. Funciona técnicamente. Pero es **autoservicio de registro, no de venta**: nadie llama, nadie califica, y el lead de la landing ni siquiera llega a una bandeja **[CÓDIGO: src/lib/repositories/LeadsRepository.ts:12]**.

En venta ERP en construcción chilena **hay que ir a la obra**. Una demo de escritorio convence a un dueño; no convence a un jefe de obra ni genera retención.

### Motion propuesta: **Field sales asistida, con piloto por obra**

| Etapa                                   | Qué pasa                                                                                                                                                                                | Duración                       | Artefacto                       | Responsable        |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | ------------------------------- | ------------------ |
| **0 · Calificación por datos públicos** | Permiso DOM, obra en curso, participación en Mercado Público, vacantes. Sin costo.                                                                                                      | 1 día                          | Ficha de 1 página de la empresa | Fundador           |
| **1 · Contacto del decisor**            | LinkedIn o WhatsApp al dueño/gerente, con una observación **concreta sobre su obra** (no el producto)                                                                                   | 1 semana                       | Mensaje + ficha                 | Fundador           |
| **2 · Demo de 30 minutos**              | Online, 30 min (es lo que promete el CTA **[CÓDIGO: FinalCTA.tsx:23]**), con **un caso similar**, nunca con datos inventados — política del repo **[CÓDIGO: dashboard/page.tsx:11-17]** | 1 semana                       | Grabación + propuesta           | Fundador           |
| **3 · Piloto de UNA obra**              | 2–4 semanas, una obra real, un módulo (EDP), precio de entrada. **Es el artefacto que convierte.** En construcción nadie compra un ERP sin verlo con su obra.                           | 2–4 semanas                    | Alcance y checklist del piloto  | Fundador + soporte |
| **4 · Implementación en terreno**       | El día 1 se va **a la obra con el jefe de obra**, no a la oficina con el dueño. Se instala el QR de asistencia.                                                                         | 1 semana                       | Acta de puesta en marcha        | Founder + cliente  |
| **5 · Expansión**                       | Segunda obra → RRHH → abastecimiento → multi-sucursal                                                                                                                                   | Continuo                       | Informe de 1 página             | Fundador           |
|                                         | **Total**                                                                                                                                                                               | **6–14 semanas** `[HIPÓTESIS]` |                                 |                    |

### Objet anticipated (las 5 que matan deals, con respuesta)

1. **"Mi equipo no lo va a usar."** → La que más mata. Requiere: piloto con dotación real + Modo Obra móvil + offline. **Hoy no se puede prometer** **[CÓDIGO: A.2]**. Hasta que exista: cerrar el piloto con el jefe de obra sentado, no con el dueño firmando.
2. **"Está caro."** → Anclar contra el competidor más cercano: **Pro a $119.990/mes** **[CÓDIGO: src/types/billing.ts:276]** contra **Control ObraX desde $129.000/mes** **[DOC: nextsoft.cl]** — y recordar que trae nómina y portal del trabajador, que el otro no incluye.
3. **"Ya tengo Excel y me funciona."** → Pregunta, no feature: "¿quién la actualiza cuando el maestro está en faena y cuánto le cuesta a tu ingeniero?" **[PROPUESTA]** Llevar además el costo del último overestimate, si el cliente lo admite.
4. **"¿Y el SII?"** → Hoy la landing dice "en desarrollo" **[CÓDIGO: Hero.tsx:18]** y el código tiene emisión real **[CÓDIGO: dteProvider.ts:77]**. Decisión pendiente: **o se anuncia, o se responde con fecha concreta en la demo.** Un "todavía no" dicho por escrito en tu propia landing es un argumento que el cliente usa en tu contra.
5. **"Es muy nuevo."** → Acceso anticipado y founding pricing a cambio de caso de estudio con autorización **[CÓDIGO: AccesoAnticipado.tsx]**. Y el argumento de peso: "quien entra ahora define qué se prioriza" **[CÓDIGO: AccesoAnticipado.tsx:14-17]**, que es una ventaja para una PyME y una disadvantage para un Procore.

## C.3 Beachhead: los primeros clientes

**Decisión: constructora PyME (3–15 obras, 20–80 trabajadores), bottom-up con top-down selectivo.** No estudio pequeño como cliente ancla.

**Justificación:**

| Criterio             | Constructora PyME                        | Estudio pequeño             | Constructora mediana/grande  |
| -------------------- | ---------------------------------------- | --------------------------- | ---------------------------- |
| Ciclo de venta       | 6–14 semanas                             | 3–8 semanas                 | 8–20 semanas                 |
| Caja                 | Tiene, es dueña de su facturación        | Vive del honorario          | Tiene                        |
| Dolor exacto         | Alto y visible (margen, EDP)             | Medio (rehacer cosas)       | Alto pero con comité         |
| Poder de decisión    | Concentrado (dueño = gerente = champion) | Técnico, mira la ingeniería | Distribuido, TI de por medio |
| Referidos que genera | Alto (obra = red de obras)               | Medio                       | Bajo (ya tiene proveedor)    |
| Ticket               | $119.990/mes                             | $39.990/mes                 | "a convenir", lento          |
| **Veredicto**        | **✅ ANCLA**                             | Referencia y SEO, no caja   | Expansión a 12 meses         |

**Secuencia de los primeros 10 clientes (objetivo a 12 meses):**

- **6 constructoras PyME** (wedge de una obra cada una, precio founding).
- **2 estudios medianos** (referencia de diseño, alimentan el embudo de referred).
- **1 constructora mediana** como prueba de expansión (de 3 a 8 obras).
- **1Proveedor de servicios** (maestro de obras, 아닙니다) — no aplica. **1 constructora de especialidad (subcontratista) en plan Estudio** para probar si el segmento funciona sin destrozar el ticket.

**Condiciones comerciales de los primeros 3:**

- Piloto de 2–4 semanas con **una obra y un módulo** (EDP).
- **Founding pricing**: 50% del precio de lista durante 6 meses **[PROPUESTA]**, a cambio de: caso de estudio firmado, autorización de uso de nombre y logo, y una sesión de feedback al mes.
- **Sin excepciones**: 3 clientes, no 30. El founding price se retira al cliente #10 **[PROPUESTA]**.

**Financiamiento de los primeros meses:** 0 clientes pagadores hasta el mes 3 `[HIPÓTESIS]`. El plan es que el piloto cobre (aunque sea poco) desde el cliente #2, porque una venta que no cobra nunca es una venta.

## C.4 Expansión: land-and-expand

### Módulo de wedge

> **Estado de Pago / Control de obra (EDP).**

Cuatro razones:

1. **Es el entregable con el que la constructora factura al mandante** → el valor se ve en el flujo de caja, que es el número que mira el dueño **[DOC: docs/archivo/ALCANCE_DE_MIRA_REALIDAD_CONSTRUCTORAS_CHILE.md:43 — el ITO "paraliza el Estado de Pago completo"]**.
2. **Es la función que el competidor más cercano también ataca** **[DOC: nextsoft.cl — "estados de pago"]**, así que es donde se gana o se pierde la pelea: no se puede abandonar.
3. **Arrastra detrás** APU, avance físico, curva S,.control de avance y curva de caja — todos los módulos técnicos que son el foso.
4. **Es vendible solo**: una PyME con 2 obras puede comprar "solo EDP" sin sentir que compró un ERP.

### Módulos de expansión, en orden

| Orden | Módulo                                                                               | Disparador de la expansión                                      | ARR incremental estimado                                                                                                               |
| ----- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | **Estado de pago** (wedge)                                                           | El cliente entra por aquí                                       | Base                                                                                                                                   |
| 2     | **Personas / RRHH** (liquidaciones, Previred, LRE, portal del trabajador, Ley Karin) | La segunda obra con dotación propia; o la primera fiscalización | **+40% a +80%** — es el módulo de mayor expansión y de mayor retención: una vez que el maestro usa el portal, la constructora no se va |
| 3     | **Abastecimiento y bodega**                                                          | Dolor de materiales, robo, mermas                               | +15% a +30%. **No antes**: es el terreno de iConstruye                                                                                 |
| 4     | **CRM y licitaciones**                                                               | Solo con 3+ obras activas                                       | +10% a +20%                                                                                                                            |
| 5     | **Multi-sucursal / consolidado**                                                     | Segunda empresa, grupo familiar                                 | Salto a Enterprise                                                                                                                     |

### El camino de 1 obra a 10

1. **Obra 1 → Obra 2-3**: el disparador es el propio EDP ("quiero comparar la curva S de las dos"). Es natural, no hay que venderlo.
2. **Obra 4-6**: el disparador es RRHH. Una constructora con 6 obras tiene 40–80 trabajadores y una nómina en planillas: ahí el módulo se vende solo.
3. **Obra 7-10**: el disparador es el **consolidado**: el dueño quiere ver las 10 obras juntas en una pantalla y comparar rentabilidad entre obras **[CÓDIGO: src/app/dashboard/empresa/sucursales/page.tsx existe]**.
4. **Más allá**: multi-organización. **Hoy no existe** (`multiOrg: false`, y el plan Enterprise lo anuncia como "próximamente") **[CÓDIGO: src/types/billing.ts:337-344]**.
   **[PROPUESTA]** Antes de construir multi-org, construir **"consolidado por grupo empresarial en una pantalla"**. Es más simple, es lo que pide el dueño de dos constructoras hermanas, y no requiere el rediseño de tenant que multi-org sí exige.

### Factor de expansión esperado

| Momento | Estado del cliente                                  | ARR relativo  | drivers                            |
| ------- | --------------------------------------------------- | ------------- | ---------------------------------- |
| Mes 0   | 1 obra, 10 trabajadores, solo EDP (Piloto)          | **1,0×**      | —                                  |
| Mes 6   | 3 obras, EDP + curva S + asistencia                 | 1,3×          | disparador: segunda y tercera obra |
| Mes 12  | 6 obras, + RRHH y liquidaciones, 40 trabajadores    | **1,8×–2,2×** | disparador: nómina                 |
| Mes 24  | 15 obras, multi-sucursal, consolidado, multi-módulo | **2,5×–3,5×** | disparador: el grupo               |

**Advertencia crítica (sin resolver, esto no ocurre):** el precio por trabajador de `pro` está **en 0 a propósito** **[CÓDIGO: src/types/billing.ts:122-131]**. Es decir: **la expansión de客户端 no factura**. Un cliente que llega de 10 a 60 trabajadores paga lo mismo. Antes de prometer land-and-expand hay que cerrar esto — o cambiar el nombre del modelo de "dotación" a algo que no prometa lo que no cobra. Es el punto #1 de la lista, porque **factor de expansión sin cobro es regalo con multa**.

## C.5 Buzz / Storytelling

### El nombre

**"ObraPro" se queda.** Es perfecto y no hay razón para cambiarlo: dice el rubro ("obra"), dice el profesional ("pro") y se lee sin explicación. No se toca.

### La narrativa

**El problema real, en tres escenas:**

> En una obra, el presupuesto lo hace un ingeniero, el estado de pago lo firma un contador y al maestro de obras nadie le explica qué pasó en la tarde.
>
> Lo que está en el medio —cubicación, curva S, APU, asistencia, materiales— no lo entiende bien ninguno de los tres. Por eso casi nadie lo registra.
>
> Resultado: la obra no falla en el concreto. Falla en que nadie cruzó los números, y cuando el mandante pide la cuenta, se armó en una semana con datos de tres meses.

**La marca:**

> **"En Chile, la construcción entera calcula en planillas."**

No es un insulto a nadie. Es un hecho, y además es un respectful: la planilla es la herramienta honesta, gratuita y aprendida de un rubro entero. ObraPro no viene a decir "dejen de usar Excel" — viene a decir **"cuando la obra crece, la planilla se rompe, y nadie te dice dónde"**. Esa es una historia que el competidor con más años no puede contar (no le conviene) y que Procore tampoco (viene de afuera).

### El slogán

> **"Del cubicación al estado de pago, sin planillas."**

### El fundador como voz

La historia necesita una cara, y esa es la única pieza de marketing que este producto **no puede fabricar con IA** y que los competidores no pueden copiar. El fundador tiene que aparecer como **el que se dio cuenta**: "trabajé con la misma obra en tres planillas y ninguna cuadraba". Si hay 26 versiones de software y cero clientes, el activo de marketing más honesto que existe es el fundador diciendo qué vio.

### Tres frases de marca (usar una por vez, nunca las tres)

- **Slogan (público):** "Del cubicación al estado de pago, sin planillas."
- **Al dueño:** "El margen de tu obra no se pierde en la obra. Se pierde en los números que nadie cruzó."
- **Al jefe de obra:** "Lo que pasa en faena, el mismo día en el estado de pago."

### Lo que hay que producir (en orden)

1. **El primer caso de estudio** (una obra real, antes/después con números del cliente, con autorización escrita). Vale más que 20 posts y elimina de un golpe el "es muy nuevo".
2. **Una demo grabada de 3 minutos** del flujo completo: cubicación → EDP. Publicable en LinkedIn y WhatsApp.
3. **Una guía de 2 páginas**: "Cómo hacer un estado de pago que el ITO no le devuelva." Es contenido de SEO y es la puerta de entrada del funnel.

---

# BLOQUE D — CRÍTICA: qué está roto hoy en el GTM

## D.1 Diagnóstico en una frase

**El producto tiene una landing seria, un onboarding serio, un catálogo de precios serio y cero tubería comercial.** Todo lo que hay antes de que alguien compre está construido; todo lo que pasa después de que alguien pregunte no existe.

## D.2 Lo que está roto

**D-1 · El embudo termina en una colección invisible. — CRÍTICO**

`POST /api/leads` valida con Zod, aplica rate limit de 5/10 min por IP, detecta honeypot y persiste en Firestore **[CÓDIGO: src/app/api/leads/route.ts:23-79]**. Y el propio repositorio dice: _"Esta clase NO ofrece lectura: nadie lee leads desde la app"_ **[CÓDIGO: src/lib/repositories/LeadsRepository.ts:12]**.

No hay correo al fundador. No hay Slack. No hay WhatsApp. No hay vista. No hay estado `nuevo → contactado → descartado` en ninguna pantalla — aunque el tipo `LeadEstado` existe **[CÓDIGO: src/lib/repositories/LeadsRepository.ts:28]**. Un lead enviado a las 23:59 de un viernes se descubre el lunes siguiente, si alguien se acuerda de mirar.

> **La ironía que hay que decir en voz alta: el producto vende gestión de clientes y no gestiona sus propios clientes.** Existe un CRM interno completo (`dashboard/crm/embudo`, `pipeline`, `propuestas`) **[CÓDIGO: src/app/dashboard/crm/]**. Debería ser lo primero.

**D-2 · No hay analytics. — CRÍTICO**

Cero integraciones: sin `gtag`, `posthog`, `plausible`, `clarity` ni GTM **[CÓDIGO: búsqueda en `src/` sin resultados]**. No se sabe qué sección convierte, no hay embudo, no hay atribución. Con un formulario de 5 campos y 5 orígenes **[CÓDIGO: src/components/landing/leadSchema.ts:18]**, hoy no se puede ni medir un clic.

**D-3 · El SEO está roto. — CRÍTICO**

`src/app/sitemap.ts` declara 7 URLs: `/`, `/precios`, `/contacto` y cuatro `/herramientas/calculo-*`. **Seis de las siete no existen** (no hay directorio `precios`, `contacto` ni `herramientas` en `src/app/`) **[CÓDIGO: src/app/sitemap.ts:10-45]**. Además el sitemap usa base `https://obrapro.cl` hardcodeada **[CÓDIGO: src/app/sitemap.ts:4]** mientras `robots.ts` y la landing usan `NEXT_PUBLIC_APP_URL` con fallback a `*.vercel.app` **[CÓDIGO: src/app/robots.ts:19-21; src/app/page.tsx:8]** — dos dominios canónicos distintos en el mismo sitio.

Es decir: **las mejores etiquetas SEO están escritas y apuntan a 404.**

**D-4 · Sin analytics ni contenido, no hay activo de marca. — ALTO**

No hay ni un caso de estudio, ni una guía, ni una calculadora publicada. El competidor más cercano tiene 5+ páginas comparativas y 2 calculadoras y las usa como canal principal **[DOC: nextsoft.cl]**. Ours tiene mejor material crudo (NCh 1156, cubicación, curva S, EDP, F30-1) y cero contenido publicado.

**D-5 · La demo de visitante puede no abrir. — ALTO**

El CTA "Probar el entorno de demostración" **[CÓDIGO: src/components/ui/Hero.tsx:43]** y el botón "Ingresar al entorno de demostración" **[CÓDIGO: src/app/(auth)/login/page.tsx:557]** caen en `signInAsGuest`, que en su fallback local usa `getIdToken: async () => ""` y el propio comentario admite: _"el modo demo local no puede acceder al dashboard — no genera token JWT válido"_ **[CÓDIGO: src/contexts/AuthContext.tsx:378, 405]**.

Un prospecto caliente hace clic en el CTA principal de la landing y se topa con un muro. Es la peor forma de perder una venta que ya estaba ganando.

**D-6 · El mensaje está desincronizado. — ALTO**

Landing = constructoras · Onboarding = diseño/ejecución · README = boilerplate de Next.js · SII = "en desarrollo" cuando existe · Dominio = dos canónicos · Versión = tres números distintos:

- `CLAUDE.md` dice _"Estamos en `0.9.x`"_ **[CÓDIGO: CLAUDE.md:279]**
- `CHANGELOG.md` dice _"Estamos en `0.x`"_ y su última entrada es `0.12.0` **[DOC: CHANGELOG.md:14-25]**
- `MASTER_STATE.md` dice _"Actualizado 2026-08-18"_ y reporta 698/700 tests **[DOC: docs/engineering/MASTER_STATE.md:3-5]**
- `package.json` dice **`0.26.0`** **[CÓDIGO: package.json:3]**

**[PROPUESTA]** Un cliente Enterprise que haga due diligence encuentra tres versiones distintas del producto y un README que dice "create-next-app". Eso, en una venta de $120k/mes, es un argumento de no-compra.

**D-7 · No hay dueño del GTM. — ALTO**

`EQUIPO.md` define tres agentes de IA (Claude Code, Claude Cowork, Antigravity) y quién toca qué archivo **[DOC: EQUIPO.md:15-19]**. **No hay nadie de negocio.** No hay responsable de responder un lead, ni SLA de respuesta, ni calendario comercial, ni dueño de la decisión de ICP. `MASTER_STATE.md` es "la memoria técnica principal del sistema multi-agente" **[DOC]**.

Sin dueño, cualquier canal que se construya se desperdicia: el problema no es el volumen, es que nadie contesta.

**D-8 · El precio por trabajador está en 0. — ALTO (ingreso)**

`pro` es `modeloCobro: "dotacion"` con `precioPorTrabajadorCLP: 0` **[CÓDIGO: src/types/billing.ts:278]**, y el propio código lo marca: _"EN 0 A PROPÓSITO: falta la decisión comercial del monto"_ **[CÓDIGO: src/types/billing.ts:122-131]**. Un cliente con 10 trabajadores paga lo mismo que uno con 60. La expansión no factura.

**D-9 · El manifest contradice la identidad. — BAJO (pero es la primera pantalla en el celular)**

`"theme_color": "#2D6BE4"` (azul) **[CÓDIGO: public/manifest.json:9]**, contra la regla del producto de que el único acento es el naranja `#F97316` **[CÓDIGO: CLAUDE.md:126]**. Y `start_url: /portal/asistencia` **[CÓDIGO]** hace que la "app" que se instala en el celular abra en el portal del trabajador.

**D-10 · El README es boilerplate. — BAJO-MEDIO**

`README.md` es el archivo por defecto de `create-next-app`, con sus cuatro secciones de "Getting Started", "Deploy on Vercel" y los logos de Next.js **[CÓDIGO: README.md:10-45]**. Es el primer documento que lee cualquierpartner, analista o Arsenal del fundador.

## D.3 Quick wins

Ordenados por (efecto ÷ esfuerzo). **Los tres primeros son la respuesta corta a la pregunta "qué hago el lunes".**

| #       | Acción                                                                                                                                                                                                                                                         | Esfuerzo        | Efecto                                                                                                                                      |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| **Q1**  | **Conectar el formulario al humano**: correo al fundador en cada lead (vía Resend, ya está en dependencias **[CÓDIGO: package.json — resend ^4.8.0]**) + una vista `/dashboard/leads` con embudo, usando el CRM que ya existe, + respuesta en menos de 4 horas | **2–4 h**       | **Convierte todo lo demás.** Sin esto, cualquier campaña pierde el 100% de los contactos. Es el quick win de mayor retorno del repo         |
| **Q2**  | **Arreglar el SEO**: borrar las 6 URLs muertas del sitemap, usar `NEXT_PUBLIC_APP_URL` como base, crear `/precios` y `/contacto` reales, y publicar 2 páginas de intención (estado de pago de obra · cubicación y presupuesto NCh 1156)                        | **6–10 h**      | El único canal que trabaja mientras el fundador vende. Hoy está 404                                                                         |
| **Q3**  | **Arreglar la demo de invitado** o **quitar el CTA** "Probar el entorno de demostración" de hero y login                                                                                                                                                       | **2 h**         | Evita perder la venta en el primer clic del prospecto más caliente                                                                          |
| **Q4**  | **Ampliar el formulario**: teléfono, **número de obras activas**, región, "¿cómo controlas hoy?" (planilla / sistema / nada)                                                                                                                                   | **1 h**         | Duplica la calificabilidad del lead y permite segmentar por ICP. Hoy se guarda el mismo lead para un благодатель de 1 obra y para uno de 30 |
| **Q5**  | **Fijar el H1 y el slogan** en una sola frase, y resolver la incoherencia del SII (anunciarlo o dejar de decir "en desarrollo")                                                                                                                                | **1 h**         | La diferencia entre una demo y otra                                                                                                         |
| **Q6**  | **Definir dueño y SLA comercial**: un nombre, un número, un horario de respuesta                                                                                                                                                                               | **10 min**      | Sin esto, todo lo anterior se desperdicia                                                                                                   |
| **Q7**  | **Corregir `manifest.json`**: `theme_color` a la identidad, `start_url` a `/`                                                                                                                                                                                  | **5 min**       | La primera pantalla de la marca en el celular del trabajador deja de ser azul                                                               |
| **Q8**  | **Resolver el precio por trabajador** o quitar "dotación" del nombre del modelo                                                                                                                                                                                | **decisión**    | La diferencia entre expansión que factura y expansión que regala                                                                            |
| **Q9**  | **Reescribir el README** con lo que el producto es, para quién y qué no hace                                                                                                                                                                                   | **30 min**      | Due diligence, partners y el propio fundador dejan de ver "create-next-app"                                                                 |
| **Q10** | **Sincronizar versión y docs** (`0.26.0` en CHANGELOG, MASTER_STATE y CLAUDE.md)                                                                                                                                                                               | **30 min**      | Credibilidad en venta Enterprise                                                                                                            |
| **Q11** | **Publicar el primer caso de estudio** (con autorización)                                                                                                                                                                                                      | **3 h**         | Elimina de un golpe el "es muy nuevo"                                                                                                       |
| **Q12** | **Andar a Edifica 2026** (20–22 oct, Espacio Riesco) como visitante, con lista de 30 constructoras y 1 hora por stand                                                                                                                                          | **$150k–$400k** | La ventana de mayor densidad de decisores del año. **Cae en 2 días**                                                                        |

## D.4 Qué NO hacer

- **No stand en feria como expositor.** $3M+ `[HIPÓTESIS]` que no se justifican con cero clientes de referencia. Como visitante, sí.
- **No pauta en campañas pagadas.** Sin tracking, sin oferta probada y sin dueño comercial, es dinero quemado.
- **No "acceso anticipado" masivo.** Se Diluye. El acceso anticipado es un argumento de venta uno a uno, no una sección de landing para 500 personas.
- **No atacar públicamente a Procore ni a ningún competidor.** La comparativa pública es el terreno de ellos.
- **No aceptar cliente grande/multilateral** hasta tener 3 referencias de constructoras PyME.
- **No cambiar el nombre.** "ObraPro" está bien.

---

# ANEXO — Evidencia

## A.1 Cifras de precio y catálogo

| Dato                                    | Valor                                                                           | Fuente                                             |
| --------------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------- |
| Plan Gratuito                           | $0 · 1 proyecto · 1 usuario                                                     | **[CÓDIGO: src/types/billing.ts:217-240]**         |
| Plan Estudio                            | $39.990/mes · 5 proyectos · 3 usuarios                                          | **[CÓDIGO: src/types/billing.ts:243-272]**         |
| Plan Pro                                | $119.990/mes · 10 trabajadores incluidos · 15 usuarios                          | **[CÓDIGO: src/types/billing.ts:275-307]**         |
| Plan Enterprise                         | "A convenir"                                                                    | **[CÓDIGO: src/types/billing.ts:310-345]**         |
| Precio por trabajador (Pro)             | **$0 — decisión comercial pendiente**                                           | **[CÓDIGO: src/types/billing.ts:123-131]**         |
| Referencia de mercado citada en el repo | GestraCOO ~2,5 UF/usuario · Nubox completo ~4 UF · Defontana PyME desde $30.000 | **[DOC: src/types/billing.ts:196-207]**            |
| Control ObraX (competidor más cercano)  | **$129.000–$229.000 CLP/mes**                                                   | **[DOC: nextsoft.cl, precios revisados ago-2026]** |
| ConstruIT                               | Desde UF 2,49 por usuario                                                       | **[DOC: construit.cl]**                            |
| Procore                                 | Cotización por volumen, ">US$20.000 al año" en proyectos grandes                | **[DOC: nextsoft.cl]**                             |
| Buildertrend                            | Desde US$299/mes                                                                | **[DOC: nextsoft.cl]**                             |

## A.2 Panorama competitivo chileno (verificado 18-10-2026)

| Competidor                          | Origen       | Foco declarado                         | Tamaño objetivo                      | Precio público                |
| ----------------------------------- | ------------ | -------------------------------------- | ------------------------------------ | ----------------------------- |
| Procore                             | EE.UU.       | Gestión integral + BIM                 | Grandes constructoras                | No público (USD, por volumen) |
| iConstruye                          | Chile        | Abastecimiento y compras               | Medianas y grandes                   | No público                    |
| SICO                                | Chile        | ERP + SII + proyectos                  | priorizan contabilidad y facturación | No público                    |
| GestraCOO                           | Chile        | Subcontratos y EP en UF                | Medianas y grandes                   | No público                    |
| Buildertrend                        | EE.UU.       | Habitacional, portal cliente           | Constructores boutique               | Desde US$299/mes              |
| Control ObraX (NextSoft, La Serena) | Chile        | Control de terreno + WhatsApp + QR/GPS | PyME constructoras                   | $129.000–$229.000             |
| ConstruIT                           | Chile        | ERP constructoras                      | —                                    | Desde UF 2,49/usuario         |
| ConProjecto                         | Chile        | Control económico de la obra           | Constructoras                        | —                             |
| ObraMaestra / Presto / ONDAC / CYPE | Chile/España | Presupuestos                           | —                                    | —                             |

**Fuente:** [DOC: nextsoft.cl — comparativa pública de software de control de obras en Chile 2026; construit.cl; edifica.cl]

**Lectura estratégica de la tabla:** el mercado está partido por **función**, no por tamaño. Nadie ocupa "ciclo completo de la obra con ingeniería + personas + norma chilena". Esa es la ventana de ObraPro — y es también la razón por la que la elección del ICP debe ser una constructora **con equipo y con Personas**, no un estudio.

## A.3 Eventos verificados

| Evento                         | Fecha                              | Dónde                      | Densidad                                                                                        |
| ------------------------------ | ---------------------------------- | -------------------------- | ----------------------------------------------------------------------------------------------- |
| **Edifica 2026**               | **20–22 octubre 2026** (en 2 días) | Espacio Riesco, Huechuraba | +700 empresas expositoras, 35.000 profesionales · CChC + FISA **[DOC: edifica.cl]**             |
| Semana de la Construcción CChC | 13–15 mayo 2027                    | —                          | +900 asistentes, lema "Chile en acción" **[DOC: semanadelaconstruccion.cl / fundacioncchc.cl]** |

## A.4 Contexto de mercado

- CChC proyectó +2,2% de inversión en construcción para 2025 y +4,8% para 2026; después **recortó perspectivas 2026** por bajo dinamismo del primer semestre **[DOC: cchc.cl; latercera.com]**.
- iConstruye declara que por su plataforma transita "más del 30% del PIB de la construcción del país" **[DOC: nextsoft.cl, cita de la propia empresa]**.

**[HIPÓTESIS] Lectura comercial:** un mercado plano o a la baja amplifica el valor del control de costo y castiga al proveedor sin evidencia. El argumento "deja de perder margen" es más fuerte en 2026 que en un ciclo de expansión.

---

## Trazabilidad de etiquetas en este documento

- `[CÓDIGO: …]` — verificado en el repositorio el 2026-10-18, con ruta y línea.
- `[DOC]` — documento del repo (`docs/`, `CHANGELOG.md`) o fuente externa citada con URL.
- `[PROPUESTA]` — recomendación de este informe. **No implementada.**
- `[HIPÓTESIS]` — estimación. Requiere validación en terreno antes de convertirla en plan.

**Lo que este informe NO pudo verificar** (y que cambia la recomendación si se corrige):

1. Si `emitirDTEReal` está realmente productivo en producción con certificados válidos por organización — la decisión de si se anuncia el SII **[CÓDIGO: src/lib/services/sii/dteProvider.ts:77]**.
2. Si el F30-1 que bloquea el EDP está realmente conectado (`approvePago` "no se llama desde ninguna parte") **[DOC: docs/F30_F30-1.md:30]** — si se arregla, el posicionamiento (b) sube de categoría.
3. Cuántos clientes reales hay hoy y en qué módulo — no hay ninguna métrica en el repo.
4. Si la demo de invitado abre en producción **[CÓDIGO: src/contexts/AuthContext.tsx:378]**.
5. Si existe el dominio `obrapro.cl` **[CÓDIGO: src/app/sitemap.ts:4 vs src/app/robots.ts:21]**.
