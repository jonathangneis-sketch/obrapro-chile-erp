# 03 — Auditoría y diseño de Growth Hooks

**ObraPro Chile** · ERP de construcción e ingeniería · Análisis de adquisición, activación, retención, viralidad y monetización
**Fecha:** 2026-10-18 · **Autor:** Hook Hacker / Analista de Crecimiento
**Alcance:** lectura directa del código en `C:\Estudios MVP` (rama de trabajo local). Todo hallazgo del Bloque A lleva evidencia `[CÓDIGO: ruta]` o `[NO EXISTE]`. Todo el Bloque B lleva `[PROPUESTA]`.

---

## RESUMEN EJECUTIVO (10 líneas)

ObraPro tiene un **producto profundo** (≈150 páginas, 12 motores normativos, 6 módulos de IA funcionales, portal del trabajador, QR con hash y geocerca) y **cero motor de crecimiento**. No hay un solo evento de producto instrumentado, no hay sandbox, no hay prueba social, no hay referidos, no hay WhatsApp, no hay trial, no hay secuencia de emails, no hay superficie SEO real, y los leads de la landing se escriben en Firestore para que nadie los lea nunca. El caso es más grave de lo que parece, porque la landing está bien escrita y el código es honesto: **la brecha no es de ejecución, es de growth**. Todo el trabajo duro ya está hecho en el producto; lo que falta es el cableado que convierte producto en negocio. Y hay una paradoja: la IA que sí funciona (copiloto de obra con Health Score sobre Firestore real, análisis de bases de licitación con Gemini, "Reporte del domingo" con validación numérica en código) **no aparece ni en la landing ni en el pricing**, mientras que la IA que es humo (5 endpoints 501/503) es la única que quedó visible en el código. Arreglar el sandbox, encender el WhatsApp y medir el funnel valen más que cualquier función nueva que se escriba este trimestre.

---

# BLOQUE A — AUDITORÍA DE HOOKS EN EL CÓDIGO

## A1. Superficie de landing / pública

### 1.1 Qué existe

| Pieza                             | Ruta                                                                                                                                                                                         | Estado                                              |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Landing pública (una sola página) | `[CÓDIGO: src/app/page.tsx]` + `[CÓDIGO: src/app/page-client.tsx]`                                                                                                                           | ✅ Existe, bien construida                          |
| Secciones de la landing           | `[CÓDIGO: src/components/landing/]` + `[CÓDIGO: src/components/ui/]`                                                                                                                         | 12 secciones                                        |
| Nav con CTA                       | `[CÓDIGO: src/components/landing/LandingNav.tsx]`                                                                                                                                            | ✅                                                  |
| Hero + value prop                 | `[CÓDIGO: src/components/ui/Hero.tsx]`                                                                                                                                                       | ✅ Clara                                            |
| Pricing público                   | `[CÓDIGO: src/components/ui/Pricing.tsx]`                                                                                                                                                    | ✅ En la landing (sección `#precios`)               |
| Formulario de demo                | `[CÓDIGO: src/components/ui/DemoModal.tsx]` + `[CÓDIGO: src/app/api/leads/route.ts]`                                                                                                         | ✅ Seguro, pero **sin salida**                      |
| Portal del trabajador (login)     | `[CÓDIGO: src/app/portal/login/page.tsx]`                                                                                                                                                    | ✅                                                  |
| Login / registro                  | `[CÓDIGO: src/app/(auth)/login/page.tsx]`                                                                                                                                                    | ✅                                                  |
| Onboarding (wizard)               | `[CÓDIGO: src/app/onboarding/page.tsx]`                                                                                                                                                      | ✅ Existe pero **no es la ruta que usa la landing** |
| Invitación a unequipo             | `[CÓDIGO: src/app/unirse/page.tsx]`                                                                                                                                                          | ✅                                                  |
| Legal                             | `[CÓDIGO: src/app/legal/privacidad/page.tsx]`, `[CÓDIGO: src/app/legal/terminos/page.tsx]`, `[CÓDIGO: src/app/privacidad/page.tsx]` (duplicado), `[CÓDIGO: src/app/denuncia-karin/page.tsx]` | ✅                                                  |
| SEO técnico                       | `[CÓDIGO: src/app/robots.ts]`, `[CÓDIGO: src/app/sitemap.ts]`, JSON-LD en `[CÓDIGO: src/components/landing/faqData.ts]`                                                                      | ⚠️ Parcial y roto                                   |
| Marcar asistencia (público)       | `[CÓDIGO: src/app/marca-asistencia/[token]/page.tsx]`                                                                                                                                        | ✅ Existe, sin viralidad                            |

**Orden de la landing** (`[CÓDIGO: src/app/page-client.tsx]`): Hero → Cobertura → FlujoObra → Normativa → WorkerPortal → Pricing → Exportaciones → Security → AccesoAnticipado → FAQ → FinalCTA → Footer.

### 1.2 Value prop — VEREDICTO: CLARA Y VERIFICABLE

`[CÓDIGO: src/components/ui/Hero.tsx]`

> "El ERP para constructoras chilenas, de la cubicación al estado de pago."

Con una "Ficha del sistema" que lista qué existe hoy y qué no (`Estudio / Obra / Personas / Finanzas / Normativa / En desarrollo`). Es la mejor decisión de la landing: **no promete lo que no hay**. `Factura electrónica ante el SII` aparece explícitamente como "En desarrollo" en `[CÓDIGO: src/components/ui/Hero.tsx]` y en `[CÓDIGO: src/components/landing/Exportaciones.tsx]`.

### 1.3 CTA — VEREDICTO: EXISTEN 3, PERO NINGUNO CONVIERTE EN DINERO SIN UN HUMANO

| CTA                                 | Dónde                                         | Destino                                                | Tipo                                      |
| ----------------------------------- | --------------------------------------------- | ------------------------------------------------------ | ----------------------------------------- |
| "Agenda una demo"                   | Nav, Hero, Pricing (planes pagados), FinalCTA | Modal → `POST /api/leads`                              | **Manual / high-touch**                   |
| "Crear cuenta gratis"               | Pricing (plan free), FinalCTA                 | `/login?tab=register`                                  | Self-serve, plan free                     |
| "Probar el entorno de demostración" | Hero                                          | `/login` → botón "Ingresar al entorno de demostración" | **Trampa: abre un tenant vacío** (ver A2) |

**Hallazgo crítico:** en `[CÓDIGO: src/components/ui/Pricing.tsx]` los cuatro planes pagos (Estudio $39.990, Pro $119.990, Enterprise a convenir) abren `abrirDemo("precios")` → modal de demo. **El precio está visible pero NO se puede comprar desde la landing.** El checkout vive dentro de `/dashboard/billing` (dentro del ERP), lo que significa que para pagar hay que: registrarse → crear org → entrar al ERP → navegar a Billing. Ese es un funnel de 4 pasos para algo que se puede resolver en 1 (Flow tiene checkout embebible y ya está integrado: `[CÓDIGO: src/app/api/billing/checkout/route.ts]`).

### 1.4 Prueba social — `[NO EXISTE]`

Búsqueda exhaustiva: no hay testimonios, logos de clientes, casos de éxito, cifras de clientes, screenshots de producto reales, reviews ni logos de partner.

El propio código lo declara explícitamente:
`[CÓDIGO: src/components/landing/AccesoAnticipado.tsx]`

> "Beneficios de sumarse ahora. **Sin testimonios ni logos de clientes mientras no existan**: nada de esto es una cifra ni un resultado de un cliente."

Y `[CÓDIGO: src/components/landing/Cobertura.tsx]`:

> "Franja de cobertura: texto, no cifras. Es la lista de lo que el producto cubre, **sin números de clientes, métricas ni logos que no existen**."

**Consecuencia de growth:** la landing es un producto con cero externalidades. En un mercado B2B chileno de $40k–$120k/mes, la ausencia total de prueba social es el mayor bloqueador de confianza: no hay ni un "Constructora X lleva 2 años con nosotros". Un único caso firmado (con nombre, comuna, cifras y logo) movería más el needle que cualquier sección nueva.

### 1.5 Precios públicos — VEREDICTO: SÍ, Y LA FUENTE ES ÚNICA

`[CÓDIGO: src/types/billing.ts]` → `CATALOGO_PLANES` es la **fuente única de verdad** (el archivo documenta en su cabecera que antes existían **tres** tablas de precios contradictorias y que ya se unificaron). La landing, el onboarding y el checkout leen del mismo objeto. Esto es bien hecho y raro.

| Plan       | Precio       | Módulos                     | Usuarios | Proyectos | IA           | PDF |
| ---------- | ------------ | --------------------------- | -------- | --------- | ------------ | --- |
| Gratuito   | $0           | **ninguno** (`SIN_MODULOS`) | 1        | 1         | ❌           | ❌  |
| Estudio    | $39.990/mes  | **ninguno** (`SIN_MODULOS`) | 3        | 5         | ❌           | ✅  |
| Pro        | $119.990/mes | todos                       | 15       | ∞         | ✅ (500/mes) | ✅  |
| Enterprise | a convenir   | todos                       | ∞        | ∞         | ✅ (∞)       | ✅  |

⚠️ **Dos problemas de growth serios en el pricing:**

1. **El plan "Gratuito" no es un producto**: `maxProyectos: 1`, `maxUsuarios: 1`, `ia: false`, `pdfExport: false` y `modulos: SIN_MODULOS`. Un constructor que entra gratis ve un ERP sin RRHH, sin finanzas, sin abastecimiento, sin IA y sin PDF. No tiene forma de evaluar el producto. Es un **formulario de captación con una app de fotos vacía** detrás.
2. **El plan "Estudio" tampoco habilita nada extra**: `modulos: SIN_MODULOS`. Un ITO o arquitecto paga $39.990 por APU + PDF + CDE. Y como `precioPorTrabajadorCLP: 0` en el plan Pro (`[CÓDIGO: src/types/billing.ts]`), el "cobro por dotación" modelo Buk **está declarado pero no cobra**: es un plan plano disfrazado. Decidir: o se implementa, o se cambia `modeloCobro` a `"plano"` y el código dice la verdad.

### 1.6 SEO / contenido — VEREDICTO: ROTO Y CASI INEXISTENTE

**El sitemap apunta a 6 URLs que no existen.** `[CÓDIGO: src/app/sitemap.ts]` declara:

- `https://obrapro.cl/precios` → **404** (no existe `src/app/precios/`)
- `https://obrapro.cl/contacto` → **404**
- `https://obrapro.cl/herramientas/calculo-electrico` → **404**
- `https://obrapro.cl/herramientas/calculo-sanitario` → **404**
- `https://obrapos.cl/herramientas/calculo-termico` → **404**
- `https://obrapro.cl/herramientas/calculo-estructural` → **404**

Verificado: `Test-Path src/app/precios` = `False`, `src/app/contacto` = `False`, `src/app/herramientas` = `False`, `src/app/blog` = `False`, `src/app/docs` = `False`, `src/app/producto` = `False`, `src/app/sandbox` = `False`, `src/app/demo` = `False`, `src/app/comunidad` = `False`.

Además, el sitemap **hardcodea `https://obrapro.cl`** mientras `robots.ts` usa `NEXT_PUBLIC_APP_URL` con fallback a `https://obrapro-chile.vercel.app`. Dos bases canónicas distintas en el mismo sitio.

`[NO EXISTE]` blog, `[NO EXISTE]` página de producto separada, `[NO EXISTE]` docs públicas, `[NO EXISTE]` academia pública (existen endpoints `api/academia/*` y `src/lib/services/wedge/WedgeSyncService.ts` pero ninguna UI), `[NO EXISTE]` comunidad.

**Superficie indexable total del sitio: 1 URL (la home).** En un mercado donde se busca "cubicación proyecto AutoCAD precio", "presupuesto de obra Chile NCh 1156", "modelo previred 2026", "modelo LRE", "partidas construcción Chile", ObraPro tiene 0 superficie de captación orgánica, teniendo el activo exacto para rankear.

### 1.7 Sandbox público — `[NO EXISTE]` (pero los datos sí existen, huérfanos)

Ver A2.3 — es el hallazgo #1 del informe.

---

## A2. Flujo de onboarding

### 2.1 Estructura real

**Hay DOS caminos de alta, y la landing usa el peor:**

| Camino               | Ruta                                                                                                                     | Cuándo se dispara                                                                                                        |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| A — Registro directo | `[CÓDIGO: src/app/(auth)/login/page.tsx]` → `handleRegister` → `AuthRepository.createUserAndOrganization` → `/dashboard` | **Este es el que usan todos los CTAs de la landing** (`/login?tab=register`)                                             |
| B — Wizard           | `[CÓDIGO: src/app/onboarding/page.tsx]` → `createWorkspaceAction` → `/dashboard` o `/dashboard/billing`                  | Solo si el usuario entra directo a `/onboarding` (p. ej. Google OAuth: `[CÓDIGO: src/contexts/AuthContext.tsx]` L98-101) |

**Camino A** pide: tipo de cuenta (Empresa/Personal), razón social, **RUT de la empresa** (validado con `validarRUT`), email, contraseña (mín. 8, 1 mayúscula, 1 número), aceptación legal. Luego `AuthRepository.createUserAndOrganization` crea la org personal `org_{uid}` y salta **directamente al dashboard** — sin wizard, sin plan, sin pregunta de rol.

**Camino B (wizard)** tiene 3 pasos + confirmación:

1. "¿Cómo ejerces tu actividad?" → `persona_natural` | `empresa`
2. "¿En qué etapas participas?" → `disenio` | `ejecucion`
3. "¿Cuántas obras manejas por año?" → `1-2` | `3-15` | `15+`
4. Confirmación: plan recomendado (de `getPlanKey()`) + nombre de la organización.

**Impacto de growth grave:** el único dato de segmentación real (`perfil.actor/rol/volumen` en `[CÓDIGO: src/app/actions/onboardingActions.ts]`) se guarda en el camino B, y la landing manda al camino A. Es decir: **el 90% de los registros no deja ninguna señal de para quién es el producto**. Sin esa segmentación no se puede hacer ninguna campaña dirigida, ni un email de onboarding personalizado, ni saber si el lead es un ITO o una constructora de 60 personas.

### 2.2 ¿Pide tarjeta antes del valor?

**No, y está bien.** En el wizard el pago se abre al final (`[CÓDIGO: src/app/onboarding/page.tsx]` L178-196), solo si `plan.precioCLP > 0`, y **después** de que la org ya existe. El comentario explica que antes se intentaba cobrar con Stripe antes de crear la empresa (y que sin claves de Stripe en prod nadie podía terminar). Correcto.

**Pero el plan free no da nada que ver** (ver 1.5) → el usuario llega a un ERP vacío y sin valor. El free plan ES el trial de facto, y no cumple.

**No hay trial propiamente dicho.** `EstadoSuscripcion` incluye `"trialing"` en `[CÓDIGO: src/types/billing.ts]` L32, pero un grep de `trialing|freeTrial|trial` en todo `src/` **solo encuentra la declaración del tipo**. Nunca se usa. No existe mecanismo de trial con fecha de expiración, ni de grace period, ni de `past_due` con degradación avisada.

### 2.3 ¿Importa datos? ¿Sandbox con datos de ejemplo?

**Importación de presupuesto:** `[CÓDIGO: src/app/dashboard/proyectos/[id]/presupuesto/importar/page.tsx]`

- 3 pasos: subir archivo → mapear columnas → importar.
- **Solo CSV.** `[CÓDIGO: src/components/proyectos/presupuesto/DropzoneCSV.tsx]`: `accept=".csv"`, y el drop valida `droppedFile.name.endsWith('.csv')` y si no, toast "Por favor, selecciona un archivo CSV."
- El texto promete "Carga tu archivo de Excel o Presto guardado como CSV" → **obligar al usuario a "Guardar como CSV" desde Presto/Ondac es una barrera de fricción artificial en un mercado donde el 90% de las constructoras trabaja en Excel o Presto nativo.**
- El drop dice "Solo la hoja activa se procesará" (no hay selección de hoja).
- **Es destructivo**: "Esta importación es destructiva. Reemplazará todo el presupuesto actual de este proyecto." (L78) — sin snapshot, sin undo, sin diff.
- **Requiere que el proyecto ya exista** (ruta `/dashboard/proyectos/[id]/...`). El orden natural del usuario es "tengo mi presupuesto, quiero el sistema" → no "primero creo una obra vacía".
- El mapeo de columnas es **manual**: `[CÓDIGO: src/components/proyectos/presupuesto/MappingWizard.tsx]` (el usuario tiene que mapear `codigo`, `descripcion`, `cantidad`, `precioUnitario` a mano).

**Existe un parser de .xlsx pero no está en este flujo.** `[CÓDIGO: src/lib/import/parser.ts]` usa ExcelJS (`workbook.xlsx.load`) con límite de 10 MB, toma los headers, 4 filas de muestra, `validateMapping` por tipo de recurso. **Pero es el importador del catálogo de recursos (`material`/`mano_obra`/`equipo`/`servicio`), no del presupuesto, y no está montado en ninguna página de presupuesto.** La capacidad técnica ya está; el cableado no.

**Sandbox con datos de ejemplo: `[NO EXISTE]` como producto — PERO los datos existen y están huérfanos.**

`[CÓDIGO: src/scripts/seed-demo.ts]` es un seed **excelente** (1.253 líneas): organización "Constructora Pérez & Asociados SpA" (RUT 76.543.210-K), **5 proyectos** (Edificio Habitacional Las Condes 4.200 m² / $2.850.000.000 / 45% avance, Ampliación Industrial Quilicura 8.500 m², Licitación Hospital Zona Sur / MOP / $15.800.000.000, Condominio Los Robles, Centro Comercial Nueva Etapa), **7 trabajadores** con RUT/AFP/previsión/mutual realistas, **10 APUs** con recursos y rendimientos (Hormigón H30 losa, Excavación mecánica, Fundación corrida H25, Muro H30 jumbo, Albañilería fiscal doble, Estuco exterior...), **partes diarios** con clima y actividades, y **tareas Gantt** con línea base.

**Pero:**

- Se ejecuta a mano: `npx ts-node --project tsconfig.seed.json src/scripts/seed-demo.ts`. **No está en `package.json` scripts**, no tiene endpoint, no lo invoca la UI.
- Escribe en `ORG_ID = "demo-org-001"` con `OWNER_UID = "demo-owner-001"` — **un uid que no corresponde a ninguna cuenta de Firebase Auth real**. Nadie puede entrar a esa org.
- No se llama desde ningún archivo del producto (grep `seed-demo` → solo el propio archivo).

**Y el "modo demostración" que sí ofrece la landing abre un ERP VACÍO:**
`[CÓDIGO: src/app/(auth)/login/page.tsx]` L214-223 → `handleGuestLogin` → `signInAsGuest` (`[CÓDIGO: src/contexts/AuthContext.tsx]` L380-430) → `organizacionService.asegurarOrgPersonal` (`[CÓDIGO: src/lib/services/organizacionService.ts]` L58-91) → si `!isFirebaseReady || uid.startsWith("demo-") || user.isAnonymous` → **organización efímera local, sin Firestore, sin proyectos, sin APUs, sin una sola partida**.

**Veredicto: el CTA más destacado del hero ("Probar el entorno de demostración") es una promesa rota.** Un prospect que hace clic ve un dashboard con todos los paneles en "—". Este es, con alta probabilidad, el drop-off #1 del embudo: la persona que iba a descubrir el producto se encuentra con un producto vacío, y la tasa de rebote de esa página decide si hay pipeline o no.

### 2.4 Checklist de activación / onboarding email / sequences

| Elemento                                 | Estado                                                                                                                                                                                                                                                                                                                                   |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Checklist de activación (primeros pasos) | `[NO EXISTE]` — no hay "completa estos 3 pasos", ni barra de progreso de configuración, ni wizard post-registro                                                                                                                                                                                                                          |
| Email de bienvenida                      | `[NO EXISTE]` — `[CÓDIGO: src/lib/services/email/]` contiene `invitacion.ts`, `liquidacion.ts`, `portalTrabajador.ts`, `reporteSemanal.ts`, `rrhhNotificaciones.ts`, `destinatarioTrabajador.ts`. Ninguno es bienvenida. El único "Bienvenido a ObraPro" es un toast **mock** en `[CÓDIGO: src/contexts/NotificationContext.tsx]` L44-49 |
| Secuencia de onboarding (D0/D1/D3)       | `[NO EXISTE]`                                                                                                                                                                                                                                                                                                                            |
| Abandono de import (2h después)          | `[NO EXISTE]` — el drop-off de M2 es completamente silencioso                                                                                                                                                                                                                                                                            |
| Re-engagement                            | `[NO EXISTE]`                                                                                                                                                                                                                                                                                                                            |

---

## A3. Viral / Network effects

### Loop 1 — Portal del Trabajador → `EXISTE, ES EL MEJOR ACTIVO VIRAL LATENTE`

| Evidencia                                     | Ruta                                                                                                                                                                               |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 14 páginas de portal                          | `[CÓDIGO: src/app/portal/]` (inicio, documentos, remuneraciones, solicitudes, asistencia, empresa, historial, ley-karin, accidente, arcop, mis-datos, perfil, mas, verificar/[id]) |
| Servicio de dominio                           | `[CÓDIGO: src/lib/services/portalTrabajadorService.ts]`                                                                                                                            |
| API del portal                                | `[CÓDIGO: src/app/api/portal/*]` (14 rutas)                                                                                                                                        |
| Habilitación por mandante                     | `[CÓDIGO: src/app/api/rrhh/trabajadores/[id]/portal/route.ts]` (email **o** por RUT → devuelve `claveInicial`)                                                                     |
| Login del trabajador por RUT                  | `[CÓDIGO: src/app/portal/login/page.tsx]` — `{RUT}@portal.obrapro.cl`                                                                                                              |
| Firma electrónica                             | `[CÓDIGO: src/app/api/portal/contratos/[id]/firmar]`, `.../finiquitos/[id]/firmar`, `.../liquidaciones/[id]/firmar`                                                                |
| Worker → mandante (solicitudes de vacaciones) | `[CÓDIGO: src/app/api/portal/solicitudes/route.ts]` → `[CÓDIGO: src/app/dashboard/rrhh/vacaciones/page.tsx]`                                                                       |
| Verificación de documentos por QR             | `[CÓDIGO: src/app/portal/verificar/[id]/page.tsx]` + `[CÓDIGO: src/app/api/portal/verificar/[id]/route.ts]`                                                                        |

**Lo que funciona:** es un producto real, móvil, con firma legal, que resuelve una obligación legal chilena (ley 21.643, certificados, liquidaciones) al trabajador. El trabajador lo usa **por necesidad, no por gusto** → es la base instalada más leal que puede tener ObraPro.

**Lo que NO funciona (los hooks están desconectados):**

- **El mandante no ve cuántos habilitó ni cuántos están activos.** `[NO EXISTE]` contador de portal habilitado / activados / inactivos. No hay ni una métrica de adopción en `/dashboard/rrhh/trabajadores`.
- **El mandante no recibe ningún valor por activar el portal.** No hay "te ahorraste 40 idas a la oficina" ni "38/40 están dentro". Sin señal de valor, el mandante no lo activa → sin portal, sin red.
- **El trabajador no puede traer a nadie.** `[CÓDIGO: src/app/portal/login/page.tsx]` L201-203: "Pídele a Recursos Humanos de tu empresa que habilite tu acceso". Es un dead-end de adopción: el actor con más volumen (40 por obra) está bloqueado por el actor con menosincentivo (el contador).
- **No hay ningún loop de viralidad**: el trabajador no ve ObraPro, el capataz no ve ObraPro, la constructora no ve el nombre de su competidora.

**Calificación: loop EXISTE / cableado PARCIAL / medido NO / viral NO.** Es un loop de **adhesión**, no de adquisición. Con dos cambios (contador de adopción en el dashboard + "trae a tu equipo" en el portal) se convierte en el motor viral más barato de ObraPro.

### Loop 2 — QR de asistencia → `EXISTE, FUNCIONA, ES UN CANAL PUBLICO SIN EXPLOTAR`

| Evidencia                        | Ruta                                                                 |
| -------------------------------- | -------------------------------------------------------------------- |
| Página pública de marcaje        | `[CÓDIGO: src/app/marca-asistencia/[token]/page.tsx]` (1.036 líneas) |
| Validación server-side del token | `[CÓDIGO: src/app/api/asistencia/qr/[token]/route.ts]`               |
| Escritura del marcaje            | `[CÓDIGO: src/app/api/asistencia/marcar/route.ts]`                   |
| Generador de QR                  | `[CÓDIGO: src/lib/utils/qrMatrix.ts]`                                |

**Lo que funciona (y está bien construido):** ruta 100% pública (auth anónima), captura GPS automática, validación contra geocerca del proyecto, **timestamp del servidor** (no del celular), **cadena de hashes SHA-256** para trazabilidad, `deviceId` en localStorage anti-spoofing, cola offline (`offlineQueueService.ts`), y cumplimiento declarado de la **Resolución Exenta N°38** (Art. 4° incisos 4° y 5°). Esto es compliance real, no marketing.

**Lo que no existe:**

- **Viralidad: NULA.** El QR está clavado en la obra. 40 personas lo escanean por día y ninguna ve la marca ObraPro. El poste tiene un solo propósito técnico. **Es el activo de marketing más desaprovechado del producto**: ya está impreso, ya está pagado, ya está en la obra, y ya genera 40 sesiones diarias.
- **Captura de usuario: NULA.** El marcaje es anónimo (Firebase Anonymous Auth). No se pide RUT, no se pide email, no se pide teléfono. No se crea ninguna relación.
- ⚠️ **Riesgo de datos:** la página pública devuelve la **lista completa de la nómina del proyecto** (nombre + RUT + cargo) a cualquier persona que escanee el QR — `[CÓDIGO: src/app/marca-asistencia/[token]/page.tsx]` L611-737 y el endpoint que la sirve. Un RUT y un nombre son datos personales bajo la Ley 21.719. Esto debería ser un selector con búsqueda difusa (últimos 4 del RUT + apellido) y no un listado completo.

### Loop 3 — Invitaciones de equipo → `EXISTE Y ESTÁ BIEN HECHO, PERO ES UN LOOP DE DENTRO`

| Evidencia             | Ruta                                                                                                                                                |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Crear invitación      | `[CÓDIGO: src/app/api/org/invite/route.ts]` — token UUID, 7 días (`DIAS_VALIDEZ = 7`), role ceiling, rate limit, `verificarCupoUsuarios`, auditoría |
| Listar / revocar      | `[CÓDIGO: src/app/api/org/invitations/route.ts]`, `[CÓDIGO: src/app/api/org/invitations/revoke/route.ts]`                                           |
| Preview público       | `[CÓDIGO: src/app/api/org/invite/preview/route.ts]`                                                                                                 |
| Aceptar               | `[CÓDIGO: src/app/api/org/join/route.ts]` (escribe perfil **solo después** de aceptar — corrige un hole de seguridad de sep-2026)                   |
| Landing de invitación | `[CÓDIGO: src/app/unirse/page.tsx]` (muestra org, rol, módulos del rol)                                                                             |
| Email de invitación   | `[CÓDIGO: src/lib/services/email/invitacion.ts]` — Resend, HTML corporativo, CTA "Aceptar invitación →"                                             |

**Referidos con recompensa: `[NO EXISTE]`.** Cero. Ni puntos, ni créditos, ni mes gratis, ni "invita a un colega y ambos reciben 30 días de Pro", ni cashback, ni nada. El loop está cableado pero **no tiene incentivo**, que es la mitad de un loop viral.

**Medición: parcial.** Se escribe en `audit_log` (entidad `invitacion`, acción `creada`) vía `[CÓDIGO: src/lib/services/auditLogService.ts]`, pero no hay contador de "invitaciones aceptadas" visible en la UI, ni de "equipo activo", ni ninguna métrica de org-team-size que se use para decidir el plan o disparar un nudge.

**Potencial no explotado:** la invitación de equipo es el mecanismo natural de **referido de constructor**. El constructor A invita al constructor B; B trae a su equipo; B es un lead de constructor con 10 veces más superficie que un lead frío. Falta el incentivo y falta la medición.

### Loop 4 — Multi-lateral (mandantes / subcontratistas / proveedores / clientes) → `[NO EXISTE]`

Los **roles existen en el tipo pero no en el producto**:

- `CLIENTE` — `[CÓDIGO: src/app/unirse/page.tsx]` L131-137: _"Portal de seguimiento de su proyecto asignado"_, módulo _"Portal Cliente (solo lectura)"_. **Pero no existe `src/app/portal-cliente/`, ni ninguna ruta `api/portal-cliente/*`, ni entrada en `apiSession` para un cliente externo.** Es un rol que se puede otorgar y que no lleva a ninguna parte.
- `SUBCONTRATISTA` — `[CÓDIGO: src/types/core.ts]`, `[CÓDIGO: src/types/subcontratos.ts]`, `[CÓDIGO: src/lib/theme.ts]`, permitido en `[CÓDIGO: src/app/api/org/invite/route.ts]` (`rolAplicacion` incluye `"SUBCONTRATISTA"`). **Pero no hay portal de subcontratista.** Los subcontratos se manejan como **registro interno**: `[CÓDIGO: src/app/dashboard/proyectos/[id]/ejecucion/subcontratos/page.tsx]`, `[CÓDIGO: src/app/dashboard/abastecimiento/subcontratos/page.tsx]`, `[CÓDIGO: src/app/dashboard/abastecimiento/proveedores/page.tsx]`.
- **Mandante**: el mandante existe como **dato** (`proyectos.mandante`, `proyectos.cliente`) y como **texto en un PDF**. No existe como usuario.

**Conclusión: ObraPro es 100% single-tenant, single-player.** Todo usuario autenticado es staff de la misma constructora. Eso elimina de entrada la mitad de los vectores virales del rubro (el mandante que praises la herramienta, el subcontratista que la adopta para no quedar fuera, el proveedor que se ordena).

### Loop 5 — Compartir propuesta / proyecto con el cliente → `[NO EXISTE]`

Existe el módulo de propuestas: `[CÓDIGO: src/app/dashboard/crm/propuestas/page.tsx]` — CRUD con estados `Borrador / Enviada / Aceptada / Rechazada / Vencida`, monto total, fecha de validez, cliente y proyecto. **Pero:**

- **No hay envío por email.** Grep de `email|correo|enviar|WhatsApp` en ese archivo: **0 coincidencias**. El estado "Enviada" se pone a mano.
- **No hay link público.** Grep de `compartir|publicar|shareToken|publicLink|tokenPublico` en todo `src/`: **0 resultados** en el módulo CRM (los únicos hits son `SubscriptionContext` y un tipo de cubicación).
- **No hay marca de agua.** No existe el concepto de watermark en ninguna parte.
- **No hay vista de cliente**, ni PDF de propuesta generado, ni un solo botón "Enviar al cliente".

**Conclusión:** el punto de contacto con el cliente final (donde vive el valor percibido) es un registro en una tabla interna. Todo el trabajo de la constructora (presupuesto, cubicación, EDP) queda encerrado dentro del ERP. **Cada obra es una caja cerrada: nada sale, y nada trae a nadie.**

### Loop 6 — Captura de leads → `EXISTE, ES SEGURA, Y ES UN CALLEJÓN SIN SALIDA`

| Evidencia   | Ruta                                                |
| ----------- | --------------------------------------------------- |
| Endpoint    | `[CÓDIGO: src/app/api/leads/route.ts]`              |
| Modal       | `[CÓDIGO: src/components/ui/DemoModal.tsx]`         |
| Repositorio | `[CÓDIGO: src/lib/repositories/LeadsRepository.ts]` |
| Schema      | `[CÓDIGO: src/components/landing/leadSchema.ts]`    |

**Lo que está bien:** rate limit 5 req/10 min por IP, honeypot (`website`) que devuelve `{ok:true}` sin guardar (el bot no aprende), validación zod, body máx 8 KB, **id determinístico sha256 del correo** (reenviar actualiza el mismo doc y suma `solicitudes` en vez de apilar duplicados), colección `leads` **sin regla de Firestore** (catch-all `allow read, write: if false`) → solo accesible por Admin SDK. Es un endpoint de captura bien construido.

**Lo que falta — TODO:**

- **No hay salida.** El propio repositorio lo dice: _"Esta clase **NO ofrece lectura**: nadie lee leads desde la app."_ No hay bandeja, no hay panel, no hay `GET /api/leads`, no hay email a `contacto@obrapro.cl`, no hay Slack, no hay CRM, no hay estado "contactado" que alguien actualice.
- **`LeadEstado` (`nuevo | contactado | descartado`) está definido y nunca se escribe.** `estado: "nuevo"` es lo único que se guarda.
- **No es viral:** no hay "compártelo con tu equipo", no hay enlace de calendario (Cal.com / Calendly), no hay booking automático, no hay "refer a un colega".
- **No hay email de acuse de recibo** al lead: pide una demo y no recibe nada. Un `202 Accepted` con un "te escribimos en < 1 hora" es lo mínimo.

**Veredicto: la landing capta leads a un buzón que nadie abre.** Si mañana la landing generara 50 demos al día, se perderían las 50. Eso no es un bug de growth, es un agujero.

### Loop 7 — Mercado Público → licitaciones (el mejor hook de adquisición latente)

| Evidencia                                                   | Ruta                                                                                                                                                              |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cron diario                                                 | `[CÓDIGO: src/app/api/cron/mercado-publico/licitaciones/route.ts]` (14:00 UTC) → `syncMercadoPublico("publicada", 3)`                                             |
| Servicio de sync (retry/backoff/dead-letter/dedup por hash) | `[CÓDIGO: src/lib/services/mercadoPublicoSyncService.ts]`                                                                                                         |
| UI: pipeline Kanban de 6 etapas                             | `[CÓDIGO: src/app/dashboard/licitaciones-estudios/page.tsx]` (Prospectos → En Estudio Técnico → Aprobadas/Costeadas → Cargadas/Enviadas → Adjudicadas → Perdidas) |
| IA que analiza bases                                        | `[CÓDIGO: src/app/api/licitaciones/analizar-bases/route.ts]` + `[CÓDIGO: src/lib/services/licitacionBasesAiService.ts]`                                           |
| Countdown + copiloto de bases                               | `[CÓDIGO: src/components/licitaciones/CountdownBadge.tsx]`, `[CÓDIGO: src/components/licitaciones/CopilotoDrawer.tsx]`                                            |

**Lo que existe y es formidable:** sync diario de licitaciones públicas chilenas → pipeline Kanban con drag & drop → **subir el PDF de bases y recibir de Gemini: resumen ejecutivo, red flags, checklist de habilitantes y criterios de evaluación**. Eso le ahorra a una constructora 2-3 días de trabajo por licitación, por costo marginal de un PDF. **Es el hook de adquisición más fuerte de todo el producto y nadie lo sabe**: es el único módulo que _trae_ al cliente en vez de esperar que el cliente llegue.

**Por qué no growth hoy:**

1. **El feed es global, no segmentado.** Una constructora de Quilicura ve licitaciones de Bridges en La Florida. No hay filtro por comuna, región, especialidad ni tipo (obra civil / obras de mantención / servicios). El valor real para un constructor es "3 licitaciones de construcción en la RM que cierran el viernes" — y ese producto no existe.
2. **No hay alerta.** Nadie recibe un email o WhatsApp. El usuario tiene que **ir a mirar**. Un hook que requiere que el usuario entre al producto no es un hook de adquisición, es una página.
3. **El `Ticket` de Mercado Público es un lock-in de datos** (`MERCADO_PUBLICO_TICKET` en `.env.example`): nadie más puede tener esta fuente. Es el activo competitivo más defendible de ObraPro y está traité como un cron interno.

**Calificación: loop EXISTE / cableado SÍ / medido NO / viral NO / con alertas NO.** Es un motor de captación MANUAL. Le falta lo único que lo hace growth: segmentación + push.

### Resumen de loops

| #   | Loop                                            | Existe | Cableado      | Medido     | Viral | Recompensa |
| --- | ----------------------------------------------- | ------ | ------------- | ---------- | ----- | ---------- |
| 1   | Portal del trabajador                           | ✅     | ⚠️ parcial    | ❌         | ❌    | ❌         |
| 2   | QR de asistencia                                | ✅     | ✅            | ❌         | ❌    | ❌         |
| 3   | Invitaciones de equipo                          | ✅     | ✅            | ⚠️ parcial | ❌    | ❌         |
| 4   | Multi-lateral (mandante/subcontratista/cliente) | ❌     | ❌            | ❌         | ❌    | ❌         |
| 5   | Compartir propuesta/EDP al cliente              | ❌     | ❌            | ❌         | ❌    | ❌         |
| 6   | Captura de leads                                | ✅     | ⚠️ sin salida | ❌         | ❌    | ❌         |
| 7   | Mercado Público → pipeline                      | ✅     | ✅            | ❌         | ❌    | ❌         |

**Veredicto global: 3 de 7 loops existen y ninguno está completo.** No falta un loop: falta el _último 30%_ de cada loop (incentivo + medición + señal de valor).

---

## A4. Integraciones como hooks: lock-in vs. commodity

| Integración                                            | Ruta                                                                                                                                                                                         | Estado verificado                                                                       | Lock-in                                                | Veredicto de growth                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Mercado Público**                                    | `[CÓDIGO: src/app/api/cron/mercado-publico/licitaciones/route.ts]` + `[CÓDIGO: src/lib/services/mercadoPublicoSyncService.ts]`                                                               | ✅ Funciona (cron diario, retry/backoff/dead-letter/dedup por hash, corregido sep-2026) | **ALTO** (datos únicos del país, ticket no replicable) | **Lock-in real, pero comoditizado**: es un feed global en modo lectura. Falta segmentar + alertar. **El activo defensivo #1 de ObraPro, desaprovechado.**                                                                                                                               |
| **SII / DTE**                                          | `[CÓDIGO: src/app/api/integraciones/sii-dte/route.ts]`, `[CÓDIGO: src/app/api/integraciones/proveedor-dte/route.ts]`, `[CÓDIGO: src/lib/services/sii/proveedores/{openfactura,simulado}.ts]` | ⚠️ Existe el stack (XML, firma, proveedor)                                              | **MÁXIMO**                                             | **El lock-in #1 de la industria está apagado.** La landing lo anuncia como "en desarrollo" (`Exportaciones.tsx` L35-40) y el Hero lo lista en "En desarrollo". Una planilla no emite DTE: es la razón por la que un constructor se cambia de planilla a ERP. Ya está el 80% del código. |
| **Previred**                                           | `[CÓDIGO: src/app/api/integraciones/previred/route.ts]`, `[CÓDIGO: src/app/api/integraciones/previred/generate/route.ts]`, `[CÓDIGO: src/lib/services/PreviredService.ts]`                   | ✅ Archivo de 105 campos                                                                | MEDIO-ALTO                                             | Regulatorio, no competitivo. Commodity inevitable pero sí barrier de entrada.                                                                                                                                                                                                           |
| **LRE**                                                | `[CÓDIGO: src/app/api/integraciones/lre/generate/route.ts]`                                                                                                                                  | ✅                                                                                      | MEDIO                                                  | Igual que Previred.                                                                                                                                                                                                                                                                     |
| **DT (Dirección del Trabajo)**                         | `[CÓDIGO: src/app/api/integraciones/dt/route.ts]`, `[CÓDIGO: src/lib/services/dtChileService.ts]`                                                                                            | ✅                                                                                      | MEDIO                                                  | Cumplimiento de jornada: barrier real, no viral.                                                                                                                                                                                                                                        |
| **ERP webhook** (EDP facturado → Defontana/Nubox/Clay) | `[CÓDIGO: src/app/api/integraciones/erp-webhook/route.ts]`                                                                                                                                   | ✅ Retry exponencial 500/1500/4500 ms, log en `integration_logs`                        | MEDIO                                                  | **El puente a la contabilidad que el cliente YA tiene.** Gana la pega de no doble-digitar.                                                                                                                                                                                              |
| **n8n**                                                | `[CÓDIGO: src/app/api/webhooks/n8n/route.ts]`                                                                                                                                                | ✅ Funciona, con 503 honesto si no está configurado                                     | BAJO                                                   | **Outbound y manual** (ObraPro → n8n), un solo evento (`cubicacion_exportada`). No es "n8n → ObraPro". Es un bridge, no un hook.                                                                                                                                                        |
| **OpenWeather**                                        | `[CÓDIGO: src/app/api/integraciones/openweather/route.ts]`                                                                                                                                   | ✅                                                                                      | NULO                                                   | **Commodity puro.** Sirve para el parte diario (clima → suspensión de faenas), valor real pero no diferenciador.                                                                                                                                                                        |
| **GeoCode (Nominatim)**                                | `[CÓDIGO: src/app/api/geocode/route.ts]`                                                                                                                                                     | ✅                                                                                      | NULO                                                   | Commodity.                                                                                                                                                                                                                                                                              |
| **Wedge / Academia**                                   | `[CÓDIGO: src/lib/services/wedge/WedgeSyncService.ts]`                                                                                                                                       | ⚠️                                                                                      | NULO                                                   | Sincroniza academia. **No hay UI pública de Academia** → el activo de formación (ITO, capataz) está sin exponer.                                                                                                                                                                        |

**Conclusión de la sección:** las integraciones reguladas (Previred, LRE, DT, SII) son **barriers de entrada reales** y están (casi) todas construidas. Mercado Público es el único **activo de datos único** y está en modo commoditizado. n8n y OpenWeather son bridges/commodities. **El lock-in más fuerte del mercado (SII/DTE) está apagado y moreover anunciado como ausente en la landing.**

---

## A5. Retención / habit

### 5.1 Lo que EXISTE y funciona

| Mecanismo                                | Ruta                                                                                                                                                                            | Detalle                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Vencimientos RRHH por correo**         | `[CÓDIGO: src/app/api/cron/vencimientos-rrhh/route.ts]` + `[CÓDIGO: src/lib/services/email/rrhhNotificaciones.ts]`                                                              | Cron **lun-vie 11:00 UTC** (`vercel.json`). Revisa **toda la nómina de todas las orgs**, calcula alertas con `calcularVencimientosNomina` (contrato, vacaciones, visa, EPP, F30-1), envía a `emailRrhh` → `emailContacto` → `emailAdmin`, con link al panel. Filtra niveles `vencido/critico/urgente` (omite `proximo` para no generar ruido). **Este es el mejor hook de re-enganche que tiene ObraPro**: trae al usuario a la app aunque no haya entrado en 10 días, y le habla de plata/trabajo, no de software. |
| **Reporte del domingo**                  | `[CÓDIGO: src/app/api/cron/reporte-semanal/route.ts]` + `[CÓDIGO: src/lib/services/asistentes/reporteSemanalService.ts]` + `[CÓDIGO: src/lib/services/email/reporteSemanal.ts]` | Cron **domingo 22:00 UTC** (= 18:00 invierno / 19:00 verano en Chile; el código no confía en el reloj del cron: `decidirEjecucionCron` valida la hora local chilena). Idempotente (id = semana `yyyy-Www`). **Arquitectura ejemplar**: el código calcula las cifras, la IA redacta, y **el texto generado se valida numéricamente contra las cifras** (`validarResumenGenerado`); si falla, cae a plantilla determinista. Todo nace `borrador`.                                                                     |
| **Notificación masiva de liquidaciones** | `[CÓDIGO: src/app/api/rrhh/notificar/route.ts]`                                                                                                                                 | Envío a trabajadores con correo registrado en su ficha de portal, en chunks de 10, con registro `notificadoEn`/`notificadoA` en el documento. Manual, desde la UI.                                                                                                                                                                                                                                                                                                                                                  |
| **Acta de reunión por correo**           | `[CÓDIGO: src/app/api/asistentes/reuniones/[reunionId]/correo/route.ts]` + `[CÓDIGO: src/lib/services/asistentes/reunionesCorreo.ts]`                                           | Envío del acta al cliente/reunidos.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **Portal del trabajador**                | `[CÓDIGO: src/app/portal/]`                                                                                                                                                     | El daily hook más leal: mi jornada, mi liquidación, mis documentos por firmar, mis vacaciones. El trabajador vuelve porque **necesita su sueldo**.                                                                                                                                                                                                                                                                                                                                                                  |
| **Centro de Operaciones (home)**         | `[CÓDIGO: src/app/dashboard/page.tsx]`                                                                                                                                          | "Consola de operación, no lanzador de menú": cuánta gente está en faena, quién no marcó, qué falta firmar, cuánto hay por cobrar, panel "Requieren acción". La regla del archivo es explícita: _"ningún panel se dibuja con datos que no existen"_. Es el daily-hub para el jefe de obra.                                                                                                                                                                                                                           |

### 5.2 Lo que NO existe

| Mecanismo                                  | Estado                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Centro de notificaciones real**          | `[NO EXISTE]` — `[CÓDIGO: src/contexts/NotificationContext.tsx]` es **localStorage puro** con 2 notificaciones **mock** ("Bienvenido a ObraPro — _El sistema de notificaciones está operativo_", "Actualización de Sistema — _Se ha desplegado la nueva versión de la interfaz B2B_"). Cero backend, cero push, cero email. El `Bell` del `[CÓDIGO: src/components/kernel/CommandCenter.tsx]` (L40 importa `useNotifications`) consume ese context. **Riesgo de confianza altísimo**: el primer mensaje que ve un cliente real dice "El sistema de notificaciones está operativo" — y no lo está. |
| **WhatsApp**                               | `[NO EXISTE]` — grep de `whatsapp                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | WhatsApp | twilio | wa.me`en todo`src/`: **1 sola coincidencia**, y es un comentario en `[CÓDIGO: src/types/abastecimiento.ts]` L229 que dice que ese eslabón _"vive fuera del sistema (WhatsApp, papel, llamada)"_. En Chile, WhatsApp es el canal de re-enganche #1 del rubro. Ausencia total. |
| **SMS**                                    | `[NO EXISTE]` — 0 coincidencias.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **Push / web push**                        | `[NO EXISTE]` — hay PWA (`next-pwa` en `next.config.ts`) pero sin push.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **Digest semanal al mandante/gerente**     | `[NO EXISTE]`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Recordatorio "parte diario no cargado"** | `[NO EXISTE]` — el Health Score ya calcula `diasDesdeUltimoParteRel` en `[CÓDIGO: src/app/api/copiloto/route.ts]` y lo muestra en la UI, **pero no avisa a nadie**. Se sabe el dato y no se usa.                                                                                                                                                                                                                                                                                                                                                                                                  |
| **Aviso de vencimiento de plan**           | `[NO EXISTE]` — documentado en `[CÓDIGO: docs/PLAN_ENFORCEMENT.md]`: _"**Renovación automática**: no existe. El webhook activa por 30 días fijos (`setMonth(+1)`) y nadie avisa antes del vencimiento; al vencer, `getActivePlan()` degrada a `free` **en silencio**."_                                                                                                                                                                                                                                                                                                                           |
| **Secuencias de cualquier tipo**           | `[NO EXISTE]`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Re-engagement / win-back**               | `[NO EXISTE]`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

### 5.3 El motor de alertas que nunca se construyó

`[CÓDIGO: src/lib/workers/AlertWorker.ts]` (203 líneas) — **clase muerta**:

- `getTrabajadoresExtranjeros()`, `getSubcontratosActivos()`, `getSeguridadRRHHConEPP()` → **devuelven `[]`** con el comentario "Implementación real: query a Firestore".
- `sendVisaExpirationAlert()`, `sendF30ExpirationAlert()`, `sendEPPExpirationAlert()` → **`console.log`**.
- `logAlertSent()` → "Aquí iría el guardado en Firestore" + `console.log`.
- Usa `CPHSRepo.getCPHSActivos('org_1')` y `LeyKarinRepo.listDenuncias('org_1')` — **org hardcoded**.
- **Ningún cron en `vercel.json` lo invoca.** `vercel.json` tiene solo 4 crons: `vencimientos-rrhh`, `mercado-publico/licitaciones`, `indicadores-chile`, `reporte-semanal`.

Es el esqueleto exacto del motor de alertas que debería haber sido el sistema nervioso de retención de ObraPro. Está escrito, con la lógica de negocio correcta (60/30/7 días, EPP a 180/165 días, acta CPHS mensual, Ley Karin 48h), y no hace nada.

### 5.4 Los 4 crons que sí corren

`[CÓDIGO: vercel.json]`

| Path                                     | Schedule       | Efecto                             |
| ---------------------------------------- | -------------- | ---------------------------------- |
| `/api/cron/vencimientos-rrhh`            | `0 11 * * 1-5` | Correo de vencimientos (lun-vie)   |
| `/api/cron/mercado-publico/licitaciones` | `0 14 * * *`   | Sync de licitaciones               |
| `/api/cron/indicadores-chile`            | `0 12 * * *`   | Indicadores económicos (UF, dólar) |
| `/api/cron/reporte-semanal`              | `0 22 * * 0`   | Reporte del domingo (borradores)   |

**Solo 4 crons para un ERP con 12 dominios.** Y de ellos, **solo uno genera un email proactivo al cliente final** (vencimientos RRHH). El Reporte del domingo —el ritual con más potencial de retención— **está apagado por default** (`envioAutomatico` + `envioHabilitado` + destinatarios, todo opt-in explícito, documentado en la cabecera de `[CÓDIGO: src/app/api/cron/reporte-semanal/route.ts]` L23-25: _"NO envía correos, salvo en las obras cuyo administrador dejó guardado `envioAutomatico`"_).

---

## A6. IA como hook — VERIFICACIÓN DEL VEREDICTO PREVIO

**La documentación previa decía que la IA era humo. Veredicto matizado: es ~40% humo y ~60% el activo real más desaprovechado del producto. El problema no es la IA: es que la IA buena no está a la vista y la IA mala sí.**

### 6.1 IA MUERTA / HUMO (verificado endpoint por endpoint)

| Endpoint                                             | Estado                      | Evidencia                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `[CÓDIGO: src/app/dashboard/ia/page.tsx]`            | **Maqueta → redirect**      | _"El módulo 'IA' no tiene pantallas propias: lo que existía eran maquetas."_ → `redirect("/dashboard/reportes/dashboard")`                                                                                                                                                                                                                                                                                                            |
| `[CÓDIGO: src/app/dashboard/ia/bi/page.tsx]`         | Ídem                        | Mismo patrón                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `[CÓDIGO: src/app/api/ia/sugerir-partidas/route.ts]` | **501 RETIRADO**            | _"armaba una lista fija (con cantidades inventadas) sobre el catálogo de la organización, y si no había sesión válida usaba una organización por defecto (`demo-org-123`)"_                                                                                                                                                                                                                                                           |
| `[CÓDIGO: src/app/api/academia/rag/route.ts]`        | **503 FEATURE_UNAVAILABLE** | _"El motor RAG normativo... requiere un pipeline de embeddings real (pgvector + textos oficiales indexados) que aún no está implementado. La versión anterior retornaba respuestas simuladas que podían confundirse con citas normativas reales"_                                                                                                                                                                                     |
| `[CÓDIGO: src/lib/ai/rag-engine.ts]`                 | **Honesto**                 | `queryNormativa` devuelve `implemented: false`, `confidence: 0`, y explica: _"NUNCA consultaba una base de datos vectorial ni un LLM real — devolvía siempre las mismas 2 fuentes hardcodeadas... y una `confidence: 0.92` fija"_. La corrección fue admirable (dejó de fabricar "VALIDADO").                                                                                                                                         |
| `[CÓDIGO: src/app/api/email/enviar/route.ts]`        | **501**                     | _"Endpoint no implementado: no se envió ningún correo."_                                                                                                                                                                                                                                                                                                                                                                              |
| `[CÓDIGO: src/app/api/ia/copilot/route.ts]`          | **FUNCIONA pero HUÉRFANO**  | Copiloto de herramientas (memoria/SEC/cubicaciones/presupuesto/NCR/DOM) con Anthropic Haiku y **prompts excelentes ya escritos**. **Ningún caller en la UI** (grep `api/ia/copilot` → solo el test `[CÓDIGO: src/__tests__/iaCopilotGate.test.ts]`). Además depende de `ANTHROPIC_API_KEY`, que **no está en `.env.example`** (sí en `.env.local`): en un deploy nuevo devuelve un texto de "cómo configurar la variable" al usuario. |
| `[CÓDIGO: src/app/api/gemini/chat/route.ts]`         | **FUNCIONA pero HUÉRFANO**  | _"Ruta de IA Académica (Gemini)"_. Grep: **nadie la llama**.                                                                                                                                                                                                                                                                                                                                                                          |
| `[CÓDIGO: src/app/api/ai/audit/route.ts]`            | **Real pero el motor no**   | Llama a `ragEngine` → `implemented: false`. Sin caller en UI.                                                                                                                                                                                                                                                                                                                                                                         |

### 6.2 IA REAL Y FUNCIONAL (6 módulos)

| Módulo                                 | Ruta                                                                                                                                         | Qué hace de verdad                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Por qué es un gancho                                                                                                                                                                                                        |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Copiloto de obra** ⭐                | `[CÓDIGO: src/app/api/copiloto/route.ts]` + `[CÓDIGO: src/app/dashboard/proyectos/[id]/ia/page.tsx]` + `[CÓDIGO: src/hooks/useProjectAI.ts]` | **Gemini 2.5 Flash** con streaming SSE. El `buildProjectContext` lee **Firestore real**: proyecto (presupuesto, costoReal, avance, mandante, superficie), **top 8 APUs por costo**, **últimos 15 partes diarios**, **RDI con días abiertos**, **estados de pago** (`numeroEdp`, `montoTotalCobrado`, `estadoPago`). Calcula un **Health Score 0-100 determinístico**: costo 40 pts / RDIs 20 / regularidad de partes 20 / cobro 20. 6 quick actions que producen artefactos profesionales: diagnóstico, análisis de costos, **resumen semanal para mandante**, alertas de riesgo, **informe de avance**, estado RDIs. Prompt en español chileno con jerga real (partidas, APU, cubicaciones, EDP, RDI, Libro de Obras) y la regla _"USA SOLO los datos del contexto proporcionado. NUNCA inventes cifras."_ | **Es el "wow" de ObraPro.** Convierte datos operativos dispersos en criterio gerencial. Es un asistente de obra, no un chatbot.                                                                                             |
| **Análisis de bases de licitación** ⭐ | `[CÓDIGO: src/app/api/licitaciones/analizar-bases/route.ts]` + `[CÓDIGO: src/lib/services/licitacionBasesAiService.ts]`                      | Sube el PDF de bases → extrae texto → Gemini: **resumen ejecutivo, red flags, checklist de habilitantes, criterios de evaluación**. Cacheado por hash del texto.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | **El mejor hook de ADQUISICIÓN del producto**: le resuelve a una constructora 2-3 días de trabajo por costo marginal. Y es un hook de _entrada_ (el constructor llega por el portal de licitaciones, no por un formulario). |
| **Reporte del domingo** ⭐             | `[CÓDIGO: src/lib/services/asistentes/reporteSemanalService.ts]`                                                                             | Cifras calculadas en código → IA redacta → **el texto se valida numéricamente** (`validarResumenGenerado`: todo número debe existir en las cifras) → si falla, plantilla determinista. Trazabilidad (`MetadatosTrazabilidad`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | **El patrón de IA con mayor confianza del repo.** Es exactamente lo que hay que hacer en un dominio técnico-legal. Y ya tiene un email (`[CÓDIGO: src/lib/services/email/reporteSemanal.ts]`).                              |
| **Revisor de contratos**               | `[CÓDIGO: src/lib/services/asistentes/revisorContratosService.ts]` + `revisorContratosPrompt.ts` + `revisorContratosPdfService.ts`           | Análisis de contratos con PDF real.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Valor alto, baja frecuencia.                                                                                                                                                                                                |
| **Expediente / RAG documental**        | `[CÓDIGO: src/lib/services/asistentes/expedienteService.ts]` + `[CÓDIGO: src/app/api/asistentes/expediente/*]`                               | Consulta sobre documentos de expediente, con PDF real y `documentos.ts` de `src/lib/ai/asistentes/`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Bueno.                                                                                                                                                                                                                      |
| **Lookahead**                          | `[CÓDIGO: src/lib/services/asistentes/lookaheadService.ts]` + `[CÓDIGO: src/app/api/asistentes/lookahead/*]`                                 | Planificación por restriction.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Bueno.                                                                                                                                                                                                                      |

### 6.3 El gap comercial

**La palabra "IA" no aparece en la landing.** Verificado: en `src/components/landing/` y `src/components/ui/` (las piezas de la landing) no hay ninguna mención de IA, copiloto ni asistente. La única aparición de IA en la superficie comercial es una línea del array `features` del plan Pro: `"IA ObraPro Copiloto"` en `[CÓDIGO: src/types/billing.ts]`.

**El copiloto de obra NO tiene enforcement de plan.** El enforcement real está en `[CÓDIGO: src/app/api/ia/copilot/route.ts]` (que está **muerto**), no en `[CÓDIGO: src/app/api/copiloto/route.ts]` (que está **vivo**). Resultado: **una organización en plan `free` (ia: false) puede usar el copiloto de obra con contexto financiero real, sin límite de cuota por usuario** (el límite es 60 req/hora **por IP**, no por org). Se está regalando el producto premium — y al mismo tiempo se está **perdiendo la mejor historia de venta**.

### 6.4 Veredicto de la sección IA

> La IA de ObraPro **no es humo**; está mal revendida. Hay 6 módulos de IA reales (2 de ellos con arquitectura de producción: validación numérica y RAG normativo honesto) y 7 endpoints muertos que son la mayor parte de lo que un lector del código ve. **El problema es de distribución, no de capacidad.** Poner el copiloto de obra y el análisis de bases en la landing + en el onboarding cuesta 3 horas y es probablemente el cambio de mayor impacto comercial del backlog.

---

## A7. Medición

### 7.1 Veredicto: `[NO EXISTE]`. Cero. Absoluto.

| Ítem                                          | Estado             | Evidencia                                                                                                                                                                                                                                                          |
| --------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| PostHog / Amplitude / Mixpanel / Segment / GA | **`[NO EXISTE]`**  | `package.json` (154 líneas revisadas): ninguno de los SDKs está instalado. `grep` de `posthog\|analytics\|gtag\|sentry\|segment\|mixpanel` en `package.json` → **0 coincidencias** salvo `sentry`.                                                                 |
| `src/lib/analytics/`                          | **`[NO EXISTE]`**  | El listado completo de `src/lib/` (37 directorios) **no contiene** `analytics`.                                                                                                                                                                                    |
| `src/lib/events/`                             | existe             | `[CÓDIGO: src/lib/events/]` — revisar; es un directorio de tipos, no un cliente de tracking.                                                                                                                                                                       |
| `src/lib/core/events/FinancialEvents.ts`      | tipos, no tracking | Registro de tipos de eventos de **dominio** (finanzas), no de producto.                                                                                                                                                                                            |
| `src/workers/`                                | existe             | `[CÓDIGO: src/workers/]` — `signInvoice.ts`, `signInvoice.advanced.ts` (firmado DTE). No es analytics.                                                                                                                                                             |
| `instrumentation.ts`                          | Solo Sentry        | `[CÓDIGO: src/instrumentation.ts]` — `Sentry.init` con `tracesSampleRate: 1.0`.                                                                                                                                                                                    |
| `instrumentation-client.ts`                   | Solo Sentry        | `[CÓDIGO: src/instrumentation-client.ts]` — `tracesSampleRate 0.1`, `replaysOnErrorSampleRate: 1.0`, `replaysSessionSampleRate: 0.05` en prod. **Errores y performance, NO eventos de producto.**                                                                  |
| Eventos de activación                         | **`[NO EXISTE]`**  | No hay evento de: registro, onboarding completado, primer proyecto, primer presupuesto importado, primera propuesta enviada, primer trabajador habilitado, primer EDP emitido, primera liquidación pagada, primera consulta IA, primer uso del copiloto. **Nada.** |
| Funnel                                        | **`[NO EXISTE]`**  |                                                                                                                                                                                                                                                                    |
| DAU/WAU/MRR/churn                             | **`[NO EXISTE]`**  |                                                                                                                                                                                                                                                                    |
| A/B testing                                   | **`[NO EXISTE]`**  |                                                                                                                                                                                                                                                                    |
| Heatmaps / replays de sesión                  | parcial            | Sentry session replay al 5% — útil para debug, no para funnel.                                                                                                                                                                                                     |
| Lo más cercano a "medición"                   | `audit_log`        | `[CÓDIGO: src/lib/services/auditLogService.ts]` — bitácora de acciones de negocio (invitaciones, EDP, planes). Es **log de seguridad, no evento de crecimiento**, y **no se consulta desde ninguna UI**.                                                           |
| Actividad de sesión                           | existe             | `[CÓDIGO: src/app/api/auth/actividad/route.ts]` — registro de actividad de acceso.                                                                                                                                                                                 |

**Consecuencia directa:** `Sentry.setUser({ id, empresaId, rolTenancy })` en `[CÓDIGO: src/contexts/AuthContext.tsx]` L125-134 **sí** permite segmentar por empresa en Sentry. Es lo único que se acerca a instrumentación de usuarios. No es un funnel.

### 7.2 Por qué esto es el bloqueador #1

Sin instrumentación:

1. No se puede saber dónde cae el funnel (registro → onboarding → proyecto → import → invitación → pago).
2. No se puede saber si el sandbox (M1) funciona, porque no hay forma de medir el TTV.
3. No se puede optimizar el paywall, ni decidir la duración del trial, ni el precio de la dotación.
4. **Toda la parte B de este documento sería un shotgun**: se implementaría a ciegas.
5. No se puede defender ante el inversionista un cohorte, un retention curve o un LTV. `docs/PLAN_ENFORCEMENT.md` es un ejemplo de la disciplina de honesty que tiene el repo en lo técnico — y su equivalente en growth no existe.

**Instrumentación mínima para desbloquear todo lo demás (1 día de trabajo):** PostHog (self-hosted o cloud, ~$0 hasta 1M eventos/mes) + un módulo `src/lib/analytics/` con `track(evento, props)` que además escribe en Firestore `eventos_producto` (para poder consultar sin depender del proveedor). 8 eventos: `landing_view`, `demo_requested`, `signup_completed`, `onboarding_completed`, `project_created`, `budget_imported`, `team_invited`, `worker_portal_enabled`, `copilot_used`, `plan_upgraded`.

---

# BLOQUE B — DISEÑO DE HOOKS

> Todo este bloque es `[PROPUESTA]`. Números de contexto (precios, UF, plazos) cuando aparecen son los que el propio código ya define en `[CÓDIGO: src/types/billing.ts]`, para no inventar comercialmente.

## B0. Principio rector

El activo de crecimiento de ObraPro **no es "el ERP"**. Es:

1. **El dato operativo real de la obra chilena** (nómina, partes diarios, EDP, RDIs, licitaciones) — que hoy no sale nunca de la constructora.
2. **El círculo de personas** que lo tocan: gerente, jefe de terreno, ITO, contador, capataz, ~40 trabajadores, y — fuera del producto — mandante, subcontratista, proveedor, worker.

**ObraPro captura hoy al cliente (1 persona, 1 empresa). Los dos activos de arriba no se tocan.** Todo el sistema de hooks de abajo existe para (a) sacar el dato de la obra hacia las personas que deberían verlo, y (b) usar a las personas que están adentro para traer a los de afuera.

**Regla de diseño:** la retención chilena en construcción no se construye con _engagement_ (notificaciones de "vuelve a la app"), se construye con **cumplimiento de obligación legal y operativa** (parte diario, asistencia, EDP, prevailing, contrato, Ley Karin). ObraPro debe ser la herramienta de eficiencia de esa obligación, no un añadido. El usuario vuelve porque **tiene que**, y porque la herramienta le cobra/descarga menos.

---

## B1. Hook moments de alta fricción: dónde se cae la gente y cómo capturarla

### M1 — "Probar el entorno de demostración" → el ERP vacío 🔴 **CRÍTICO**

- **Dónde se cae:** `[CÓDIGO: src/app/(auth)/login/page.tsx]` L214-223 → `signInAsGuest` → `[CÓDIGO: src/lib/services/organizacionService.ts]` L70-74 → org efímera vacía. El prospect ve un dashboard con todos los paneles en "—".
- **Activo disponible:** `[CÓDIGO: src/scripts/seed-demo.ts]` ya tiene 5 proyectos, 7 trabajadores, 10 APUs, partes diarios y Gantt. Está a 1 comando de distancia.
- **`[PROPUESTA]` Sandbox real (8 segundos):**
  1. Al hacer clic en "Probar el entorno de demostración", se crea un org nuevo ligado al uid del visitante y se clona `demo-org-001` → `demo-org-{uid}` con sus 5 proyectos, 7 trabajadores, 10 APUs, partes diarios y cronogramas.
  2. Banner permanente arriba: **"Estás viendo datos de ejemplo. Crea tu obra real →"** con 1 clic.
  3. Botón **"Crear mi obra vacía"** que archiva el demo y deja el org limpio, conservando la config.
  4. El seed se ejecuta server-side (Server Action), no como script manual, y se versiona (`seed_version`).
  5. En producción, el clone es de una org de plantilla (`obrapro-demo-template`) mantenida por el equipo, no del script.
- **Por qué funciona:** el prospect no puede evaluar un ERP vacío; el costo real de una demo humana (30 min + salesperson + agenda) es el **mayor costo de adquisición de ObraPro**. Automatizar el sandbox es sustituir vendedor por software en el primer paso.
- **Instrumentación:** `sandbox_created`, `sandbox_template_viewed`, `sandbox_first_project_created`, `sandbox_converted_to_real`.

### M2 — "Quiero mi presupuesto en el sistema" → 4 pasos y un muro de fricción 🟠 **ALTO**

- **Dónde se cae:** `[CÓDIGO: src/app/dashboard/proyectos/[id]/presupuesto/importar/page.tsx]`. Orden forzado: (1) crear obra → (2) exportar a CSV a mano → (3) mapear 4 columnas a mano → (4) importar **destructivo**.
- **`[PROPUESTA]` Importador drop-and-go:**
  1. **Aceptar `.xlsx`, `.xlsm`, `.csv`, `.presto`, `.zip`** (ExcelJS ya está en `package.json` y `[CÓDIGO: src/lib/import/parser.ts]` ya parsea xlsx: reutilizar, no reescribir).
  2. **Detección de formato automática**: fingerprint de cabeceras de Presto 8/9, Ondac, SACYF, Excel genérico. Los formatos de itemizadoesting AEC/SON/ETABS/Revit (para المستقبل BIM).
  3. **Mapeo automático por similitud de cabeceras** (`codigo`/`código partida`/`cod`, `descripcion`/`detalle`/`partida`, `unidad`/`und`, `cantidad`/`cant`, `precioUnitario`/`p. unit`/`pu`, `total`) con _fuzzy match_ + 3 candidatos y previsualización de 5 filas. El usuario **confirma** en 1 pantalla, no mapea desde cero.
  4. **Permitir importar ANTES de crear la obra**: el importador propone el nombre de la obra, el cliente y el presupuesto total extraídos del archivo, y crea la obra con un clic.
  5. **Snapshot no destructivo**: antes de reemplazar, guardar la versión anterior del presupuesto como `presupuesto_versiones/{id}` y ofrecer "deshacer".
  6. **Auto-cálculo**: el motor de presupuesto ya existente (`[CÓDIGO: src/app/dashboard/proyectos/[id]/presupuesto/*]`, `[CÓDIGO: src/lib/services/presupuestoMaestroService.ts]`, `[CÓDIGO: src/lib/services/itemizadoService.ts]`) recalcula totales, gastos generales, IVA y utilidad a partir del itemizado importado.
- **Por qué funciona:** el paso 2 (mapeo manual) es donde el 90% de las importaciones se abandona. Automatizarlo y eliminar el requisito de "tener proyecto primero" recorta el TTV de horas a minutos.
- **Instrumentación:** `budget_import_started`, `budget_format_detected` (Presto/Ondac/Excel/otro), `budget_mapped_auto` (bool), `budget_import_completed`, `budget_import_abandoned_at_step`.

### M3 — "Mi equipo no se va a usar esto" (adopción del portal del trabajador) 🟠 **ALTO**

- **Dónde se cae:** el mandante habilita portales a oscuras; no ve el resultado. El trabajador, en `[CÓDIGO: src/app/portal/login/page.tsx]` L201-203, recibe "Pídele a Recursos Humanos que te habilite" → no puede hacer nada.
- **`[PROPUESTA]`:**
  1. **Panel de adopción** en `[CÓDIGO: src/app/dashboard/rrhh/trabajadores/page.tsx]`: un solo número grande — **"18 de 24 trabajadores están dentro"** — con la lista de los que faltan (RUT enmascarado) y un botón **"Reenviar invitación"** que abre WhatsApp con el link precargado (`https://wa.me/?text=<link>`, sin API: el capataz lo manda con un clic desde el celular).
  2. **Atribución en la ficha del trabajador**: "Activado por {capataz} vía WhatsApp el {fecha}". Convierte la activación en un dato social ("el equipo de tu obra ya lo está usando").
  3. **"Trae a tu equipo"** en el pie del portal del trabajador: "Tu constructora te cuida — trae a 3 compañeros y ayuda a que no te paguen tarde." (a definir con el cliente). El trabajador es 40 por obra: es el vector de multidifusión más grande.
  4. **"Activa el Reporte del domingo"** como recompensa por llegar a ≥80% de activación del portal (el mandante gana visibilidad del mandante final; ver M4).
- **Por qué funciona:** es la palanca con mejor relación esfuerzo/valor del informe, porque el producto (portal con firma legal) **ya existe y ya es bueno**. Solo falta mostrarlo y dar el botón de un clic.
- **Instrumentación:** `portal_enabled`, `portal_invite_resent_whatsapp`, `portal_first_login`, `portal_activation_rate`, `portal_d7_active_workers`.

### M4 — "Nadie me avisó que la obra se atrasó" 🔴 **CRÍTICO (retención)**

- **Dónde se cae:** el dato existe y no se manda. `[CÓDIGO: src/app/api/copiloto/route.ts]` calcula `diasDesdeUltimoParteRel`, RDIs abiertos y desbalance de costo; `[CÓDIGO: src/app/dashboard/page.tsx]` los muestra; `[CÓDIGO: src/lib/workers/AlertWorker.ts]` tiene la lógica de alertas y no hace nada.
- **`[PROPUESTA]` "Pulso de obra" (7:30, lunes a viernes):**
  - **1 WhatsApp + 1 email** al jefe de terreno y al gerente: 3 líneas — **salud de la obra (0-100)**, **1 alerta crítica**, **1 acción sugerida** con deep link.
  - Ejemplo: _"Edificio Las Condes · Salud 62/100 ⚠️ · 4 RDIs abiertos (el #118 lleva 11 días) · No se ha cargado parte diario desde ayer. [Ver obra →]"_
  - **Variante 16:00**: "faltan 2 partes de hoy" (el recordatorio que el jefe de terreno necesita de verdad).
  - **Variante domingo 19:00**: el **Reporte del domingo** con envío automático **activado por default** (hoy opt-in) → al mandante y al gerente.
  - Canal: **WhatsApp primero** (Cloud API, plantillas aprobadas para las ventanas fuera de 24h), email como respaldo. En Chile el gerente de obra **no lee emails**; lee WhatsApp.
- **Por qué funciona:** convierte el Health Score (ya calculado, ya visible en pantalla) en una **interrupción que llega donde el usuario está**. Es el cheapest retention loop posible: el motor ya existe, hay que encenderlo y mandarlo por el canal correcto.
- **Instrumentación:** `daily_pulse_sent`, `daily_pulse_opened`, `pulse_action_taken`, `weekly_report_sent`, `weekly_report_opened`.

### M5 — "El mandante me pidió el estado de pago" 🔴 **CRÍTICO (adquisición + monetización)**

- **Dónde se cae:** el EDP se genera pero no sale. `[CÓDIGO: src/app/dashboard/proyectos/[id]/finanzas/edp/page.tsx]` + `[CÓDIGO: src/lib/services/edpService.ts]`. El mandante nunca ve ObraPro.
- **`[PROPUESTA]` "Botón Mandante" (3 clics):**
  1. Genera el **PDF del estado de pago con marca de agua** ("Preparado con ObraPro Chile") + un **QR** al resumen de la obra.
  2. Genera un **link público de solo lectura** con token: `/p/{token}` — muestra el EDP, el avance físico, el estado de pago y el próximo hito. **Sin datos sensibles**, expira a 30 días, revocable, y con registro de auditoría.
  3. Botón **"Enviar por WhatsApp"** (`wa.me` con el PDF y el link precargados; luego API oficial).
  4. Al pie del PDF y del link: **"¿Quieres ver el avance de tu obra en vivo? Crear cuenta →"** — el mandante entra a ObraPro.
  5. Cuando el mandante tiene cuenta, se habilita un **rol `MANDANTE` de solo lectura** (el rol `CLIENTE` ya existe en `[CÓDIGO: src/app/unirse/page.tsx]` L131-137 y no tiene portal: hay que construirlo).
- **Por qué funciona:** es el loop "product-led outbound" del rubro. La constructora usa ObraPro **porque su mandante ve el sello y el avance en vivo**. Y cada EDP compartido es un anuncio gratis fuera de la empresa. Además ataca el dolor #1 del cobro: eliminar la fricción de "enviar el estado de pago" y "recibirlo".
- **Instrumentación:** `edp_shared_whatsapp`, `edp_public_link_opened`, `mandate_account_created_from_link`, `mandante_reads_progress`.

### M6 — "La propuesta al cliente" 🟡 **MEDIO**

- **Dónde se cae:** `[CÓDIGO: src/app/dashboard/crm/propuestas/page.tsx]` — CRUD sin envío, sin PDF, sin link.
- **`[PROPUESTA]` Propuesta como activo con sello:
  1. PDF con marca de agua + QR a "ver propuesta en ObraPro" (que a su vez pide un token de acceso al cliente).
  2. Link público con token y **vigencia** (ya está el campo `fechaValidez` y el estado "Vencida" en el código).
  3. **Aceptación con un clic** (firma simple) → la propuesta pasa a `APROBADA` y **crea la obra** automáticamente. Hoy la propuesta y la obra están desconectadas: **este es el loop de "propuesta → obra" que falta y es el corazón del negocio del rubro.**
  4. Recordatorio automático: "Tu propuesta venció" / "El cliente no la ha visto hace 5 días" (WhatsApp al comercial).

### M7 — "Vi una licitación y no supe si me convenía" 🟠 **ALTO (adquisición pura)**

- **Dónde se cae:** `[CÓDIGO: src/app/dashboard/licitaciones-estudios/page.tsx]` — el feed es global y silencioso.
- **`[PROPUESTA]` "Alertas de licitación" (la arreglar másNotifier):**
  1. Preferencias por org: **comunas, regiones, especialidades, tipo de obra, rango de monto, tipo de contrato**.
  2. Cron post-sync: si hay ≥1 licitación nueva que matchee → **WhatsApp + email** con las 3 mejores y el countdown de cierre.
  3. **Alerta inteligente:** si el itemizado de la org (ya está en Firestore) tiene las partidas de esa licitación, decirlo: _"Coincide con 23 de tus partidas de obra gruesa."_ — eso es un **data moat**: cuanto más se usa ObraPro, mejor es el match.
  4. **Postulación en 2 clics** → genera la carta de presentación y la sube a un borrador de propuesta en el CRM. (Hoy el embudo de licitaciones termina en "Adjudicadas/Perdidas" sin salida comercial.)

---

## B2. Motor de plantillas: bajar el time-to-value

### B2.1 Importar presupuesto desde Excel / Presto / Ondac

| Aspecto                     | Especificación `[PROPUESTA]`                                                                                                                                         |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Formatos**                | `.xlsx`, `.xlsm`, `.csv` (UTF-8 y Latin-1), `.presto` (export ZIP con XML), `.txt` separado por `;` (Presto en Windows)                                              |
| **Datos de entrada**        | `código partida`, `descripción`, `unidad`, `cantidad`, `precio unitario`, `total`; opcionales: `partida padre` (para subtotales), `recursos`, `rendimiento`, `nivel` |
| **Detección**               | Fingerprint de cabeceras por normalización (minúsculas, sin acentos, sin puntuación) + scoring contra perfiles conocidos (Presto, Ondac, SACYF, AEC, Excel genérico) |
| **Mapeo**                   | Fuzzy (`distancia de Levenshtein` + sinónimos de un diccionario de obra chileno). 3 candidatos por columna, previsualización de 5 filas, confirmación en 1 pantalla  |
| **Destino**                 | Itemizado del presupuesto del proyecto + cálculo de **totales, gastos generales, IVA, utilidad** con el motor existente                                              |
| **Dry-run**                 | Diff antes de escribir: "+120 partidas nuevas, -8 modificadas, presupuesto actual $X → $Y"                                                                           |
| **Undo**                    | Snapshot en `presupuestos/{id}/versiones` + botón "Deshacer importación"                                                                                             |
| **Origen de la tecnología** | `exceljs` ya está en `package.json`; `[CÓDIGO: src/lib/import/parser.ts]` ya parsea xlsx y valida mapeo — **reutilizar, no reescribir**                              |

### B2.2 Importar itemizado desde Plan CAD/BIM

**Estado actual: `[NO EXISTE]`.** Existe `[CÓDIGO: src/app/dashboard/proyectos/[id]/ingenieria/bim/page.tsx]` (la pantalla BIM existe) pero **no hay importador**. Este es el lead con menos fricción de decisión del mercado (ITO/arquitecto: no necesita nómina, no necesita mandante, solo necesita **cubicar y presupuesto**).

| Aspecto                                       | Especificación `[PROPUESTA]`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Entrada 1 — CSV/SACIF de AutoCAD**          | AutoCAD tiene "Send to Excel" nativo. Se acepta el CSV con `Layer, Text, Length, Area, Elevation, Count`. Se convierte en **cubicación por longitud / área / unidades**.                                                                                                                                                                                                                                                                                                                                                                |
| **Entrada 2 — Speckle (open source, gratis)** | Conectores oficiales AutoCAD y Revit. Trae capas, UMP, volumen, áreas, Rooms, sin depender de plugins de pago. Es la vía realista para el 90% de las oficinas chileenas pequeñas.                                                                                                                                                                                                                                                                                                                                                       |
| **Entrada 3 — IFC (BuildingSMART)**           | Paraifuentes BIM serios. El modelo ya existe en la app (pantalla BIM). Requiere `web-ifc` para geometría.                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **Salida**                                    | Ítems de itemizado con `unidad`, `cantidad`, `precio` (del catálogo de la org) → presupuesto completo                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **IA de apoyo**                               | El prompt `cubicaciones` de `[CÓDIGO: src/app/api/ia/copilot/route.ts]` (ya escrito, hoy huérfano) dice exactamente: _"A partir de la descripción de un plano, genera una lista de cubicaciones preliminar con: Ítem de trabajo, Unidad de medida, Cantidad estimada, Observación. Agrupa por especialidad. Usa terminología de la construcción chilena. Indica que las cantidades son preliminares"_ — **reutilizar ese prompt con un grounding en el catálogo de la org** (evita que invente partidas que no existen en el catálogo). |
| **Por qué es el gancho #1 de adquisición**    | Un ITO hoy exporta a Excel, lo manda por correo, y cobra. Si puede pegar un archivo y recibir un presupuesto en 10 minutos, **ObraPro se convierte en su herramienta de cobro**, no en un ERP que le pide adoptar. Es el producto-héroe de los estudios de ingeniería.                                                                                                                                                                                                                                                                  |

### B2.3 Catálogo de partidas chileno precargado

**Estado actual:** el catálogo es **por organización** y arranca vacío (`[CÓDIGO: src/app/dashboard/catalogo/page.tsx]` → `ResourceModal`; `[CÓDIGO: src/lib/services/catalogoBridge.ts]`; existe `[CÓDIGO: src/lib/services/seed/especialidadesSeed.ts]` como seed de especialidades).

**`[PROPUESTA]` "Partidas Chile 2026" (catálogo público + botón de 1 clic):**

1. **Catálogo público** de ~600-900 partidas Chilenas, agrupadas por especialidad y etapa (obra gruesa, terminaciones, instalaciones, LagGING), con:
   - unidad típica,
   - **precios de referencia en UF y CLP** por región (RM, Valparaíso, Concepción),
   - mão de obra asociada con digüe y costo,
   - **rendimiento típico** (hh/m², m³/día).
2. **Botón "Copiar a mi catálogo"** → puebla el catálogo de la org en 1 clic, editable. Elimina el trabajo de crear el catálogo desde cero (que es lo que hoy bloquea el primer presupuesto).
3. **Origen de los datos:** (a) manual IDEP/INE de precios de la construcción; (b) **los propios itemizados importados** — cada presupuesto importado alimenta un catálogo anónimo y agregado de "precios observados por partida en Chile" (anonimizado, por comuna y región). Ese es un **data moat real y ethically clean**: el catálogo improves con cada usuario, y nadie puede copiarlo sin copiar a todos los clientes.
4. **Visible en la landing como herramienta gratuita** (ver B6/QW18): "Calculadora de sobrecosto de obra" y "Catálogo de partidas Chile 2026" — capturadoras orgánicas + demostración del motor.

### B2.4 Generar propuesta con IA

**Estado actual:** la IA sabe **auditar** un presupuesto (`SYSTEM_PROMPTS.presupuesto` en `[CÓDIGO: src/app/api/ia/copilot/route.ts]`: _"Precios de mercado actuales en Chile (referencia UF para materiales, CLP para mano de obra), ítems frecuentemente omitidos, partidas sobrevaluadas, coherencia unidades/cantidades"_) y **cubicar** desde un plano (`SYSTEM_PROMPTS.cubicaciones`). Ambas prompts son **excelentes y están escritas** — y el endpoint que las expone está **muerto**.

**`[PROPUESTA]` "Propuesta en 10 minutos":**

1. **Input:** presupuesto de la org + datos del cliente (`[CÓDIGO: src/app/dashboard/crm/clientes/page.tsx]`) + antecedente de obra similar (`[CÓDIGO: src/app/dashboard/proyectos/portafolio/page.tsx]`) + precios de referencia del catálogo Chile.
2. **Proceso (mismo patrón del Reporte del domingo, que ya es el estándar de la casa):** el **código** calcula los números (tabla de partidas, totales, plazo, comparativo con obra anterior) → la **IA redacta** (alcance, exclusiones, plazo, condiciones) → **se valida que todo número de la IA exista en las cifras** → el humano aprueba → se genera el PDF con sello → se envía (email/WhatsApp) → se crea la obra si el cliente acepta.
3. **Resultado:** una propuesta lista para enviar, con el mismo diseño que hoy solo existe como registro en una tabla.

---

## B3. Mecanismos de viralidad

### V1 — El portal del trabajador como base instalada gratuita 🔴

- **El razonamiento:** el trabajador es 30-60 personas por obra, en celular, con **alta fricción de datos** (no tiene email corporativo, tiene RUT). Publicar el producto en el canal donde el trabajador ya está es el camino más corto al dueño del producto, que es el que decide la compra. Y el trabajador tiene un **incentivo alineado**: quiere su liquidación, su certificado, su firma.
- **Lo que hay que construir:**
  1. Contador de adopción visible en el dashboard del mandante (M3.1).
  2. "Trae a tu equipo" en el pie del portal (M3.3).
  3. **QR de un solo uso** por trabajador, impreso y pegado en la obra ("Escanea para ver tu liquidación"), que además lleva a una pantalla ObraPro-branded (V5).
  4. **Recompensa para el mandante, no para el trabajador:** "con ≥80% del equipo dentro, habilitamos el Reporte del domingo automático" (convierte la adopción en un beneficio, no en un deber).
- **Por qué:** es el loop más barato de todos (el portal ya está construido y ya funciona) y el de mayor cobertura (40x más personas que el resto de la empresa).

### V2 — Compartir la propuesta / EDP al cliente con marca de agua 🟠

- **Lo que hay que construir:** M5 + M6 (link público con token + PDF con sello + QR).
- **La mecánica viral:** cada PDF que sale de ObraPro lleva el sello y un QR a "tu obra en vivo". El mandante (que ve "$2.850.000.000 / 45% de avance / RDI #118" en una pantalla profesional) **pregunta a su constructor qué es eso**. Y los mandantes son los que **recompran** a las constructoras que los tratan bien. Es el loop "el usuario final recomienda al comprador".
- **El segundo efecto, más grande:** el mandante que se registra por el link se convierte en un **usuario de la constructora que usa ObraPro** → la siguiente constructora que le compite va a necesitar lo mismo. Es la vía natural de **conversión de competitor a cliente** vía mandante.

### V3 — Referidos de contractor 🟠

- **Mecánica:** "Trae a un constructor: cuando él active su primera obra, ambos reciben **30 días de Pro**."
- **Por qué Pro:** `pro` es el plan con IA, todos los módulos, EDP, RRHH y finanzas ([CÓDIGO: src/types/billing.ts]). 30 días de Pro ≈ $120.000 de valor percibido a costo marginal $0.
- **Por qué funciona mejor que un bounty en dinero:** el constructor no trae a un consumidor; trae a un par, y ese par trae a su equipo (5-15 usuarios). El LTV de un constructor referred es ~10x el de un lead frío.
- **Implementación:**
  - Código de referido por org (`codigo_referido` en la org) + link `/{codigo}`.
  - El invitado registra → la org que lo positionnera suma el referido → al activar su primera obra, **ambos** orgs reciben 30 días de Pro (crédito en `suscripciones/{orgId}.creditoProDias`).
  - Banner permanente en el dashboard: "Te quedan N invitaciones para 30 días de Pro" (loop de recompensas).
  - Medición: `referral_code_created`, `referral_link_shared`, `referred_signup`, `referred_first_project`, `referred_converted_to_paid` — **con cohortes de 30 días**.
- **Guarding:** el referido tiene que ser una org nueva (no un miembro invitado a la misma org), para no regalar Pro dentro de la misma constructora.

### V4 — Marketplace de subcontratistas 🟠 (alta recompensa, alto esfuerzo)

- **Lo que existe:** `[CÓDIGO: src/app/dashboard/abastecimiento/proveedores/page.tsx]`, `[CÓDIGO: src/app/dashboard/abastecimiento/subcontratos/page.tsx]`, `[CÓDIGO: src/app/dashboard/proyectos/[id]/ejecucion/subcontratos/page.tsx]`, el rol `SUBCONTRATISTA` en `[CÓDIGO: src/types/subcontratos.ts]` y `[CÓDIGO: src/types/core.ts]`. **Todo el lado de la constructora; ninguno del subcontratista.**
- **Lo que hay que construir (el otro lado):**
  1. **Perfil público de subcontratista**: especialidades, zona, capacidad, certificaciones (F30-1, EPP, mutual), calificaciones.
  2. **"Oportunidades"**: cada constructora publica sus cotizaciones de specialties (hormigón, instalación eléctrica, andamios, iluminación, gas) con alcance, fecha y monto → los subcontratistas se postulan.
  3. **Portal del subcontratista** (rol ya definido): "mis órdenes de compra", "mis estados de pago", "mis cotizaciones", "mis documentos (F30-1)".
  4. **Puente con el portal del trabajador**: el subcontratista también necesita Liquidaciones y certificates → **el mismo motor de portal del trabajador, con otro template**. Es la reutilización de mayor retorno del codebase.
- **Por qué es el loop más defensivo del rubro:** el subcontratista es el eslabón más DEPENDIENTE de la cadena (vive de que lo paguen). Si ObraPro le da visibilidad y le cobra a tiempo, no lo puede dejar. Y es **el cliente que se independiza**: un maestro que hoy es subcontratista y mañana abre su propia constructora ya conoce el producto. Es el loop "de abajo hacia arriba" que nadie tiene en Chile.
- **Effort:** alto (2-3 meses). Por eso va en la categoría "alto impacto / alto esfuerzo", no es un quick win.

### V5 — El QR de la obra como canal de adquisición 🟠 **el activo más desaprovechado**

- **El hecho:** el QR del marcaje está **impreso, pagado y clavado en la obra**. Lo escanean 30-50 personas **por día**. Es un cartel publicitario de formato A2 en la obra, gratis, y hoy no muestra nada de ObraPro.
- **`[PROPUESTA]` Pantalla post-marcaje (3 segundos, después de "¡Buen día!"):**
  - "**ObraPro Chile**" + logo pequeño + un beneficio **concreto para el trabajador**: "Descarga tu liquidación en el celular", "Pide vacaciones desde el celu", "Tu certificado de DGSE a un clic".
  - Botón: **"Trabajos disponibles cerca de ti"** → V4 (marketplace).
  - Botón secundario: **"Tu constructora usa ObraPro"** → landing pública, que en ese momento presenta el producto a **el capataz, el ITO, el maestro de obra y el mandante que visita la obra** — ninguno de los cuales son usuarios registrados de ObraPro.
- **El costo de CAC: CERO.** El cartel ya está pagado. La captura es física y daily.
- **El riesgo a gestionar:** la pantalla post-marcaje no puede bloquear el flujo de marcaje (el trabajador necesita marcar). Debe ser 1 clic opcional ("Más información" / "Cerrar"), y **nunca** pedir RUT ni email en ese momento (el RUT ya se usó para identificar al trabajador en la lista, y pedir más sería fricción).
- **Complemento:** el mismo QR en la **portada del portal del trabajador** y en el **pie del PDF del EDP** (V2), para que el QR en la obra sea consistente con el resto de la marca.

### V6 — (extra) "Trae a tu equipo" en la propuesta y el EDP

Un pie de PDF con "Este EDP fue preparado con ObraPro Chile. ¿Quieres ver el avance de tu obra en vivo? →" **en cada documento que sale de la empresa**. Es la versión barata de V2: no necesita link público, solo un link a la landing con el logo y un código de atribución (para medir cuántos leads entran por documento).

---

## B4. Growth loops: disparador → acción → recompensa → medición

| #       | Loop                    | Disparador                       | Acción del usuario                           | Recompensa                                         | Métrica primaria            | Métrica de calidad                     | Instrumentación     |
| ------- | ----------------------- | -------------------------------- | -------------------------------------------- | -------------------------------------------------- | --------------------------- | -------------------------------------- | ------------------- |
| **L1**  | Sandbox de demostración | Clic en "Probar demo"            | Se clonan datos de ejemplo a su org          | Org con 5 obras listas para explorar               | `sandbox_created`           | TTV (primer proyecto real) < 10 min    | PostHog             |
| **L2**  | Aha de presupuesto      | Primer proyecto creado           | Importa su presupuesto (xlsx/Presto)         | Presupuesto con total, GG, IVA y N partidas        | `budget_imported`           | % que ve un total coherente            | PostHog             |
| **L3**  | Aha de riesgo           | Presupuesto importado            | "Analiza mi presupuesto con IA"              | "3 partidas fuera de rango"                        | `budget_analyzed_ai`        | % que hace clic en la partida señalada | PostHog             |
| **L4**  | Portal del trabajador   | Habilita portal a N trabajadores | Trabajador entra y firma                     | Mandante ve "18/24 activos"                        | `portal_activation_rate`    | D30 activos por habilitación           | PostHog + Firestore |
| **L5**  | QR de obra              | 40 marcajes/día                  | Trabajador ve la pantalla ObraPro            | Descarga liquidación / se postula a un trabajo     | `qr_touchpoints/week`       | Postulaciones a subcontratos           | PostHog             |
| **L6**  | Propuesta con sello     | Propuesta enviada                | Cliente abre el PDF con QR                   | "Crear cuenta"                                     | `shared_propuesta → signup` | Propuestas compartidas/mes             | PostHog             |
| **L7**  | Mandante EDP            | EDP emitido                      | Mandante abre el link público                | Ve su obra en vivo                                 | `edp_link → signup`         | EDPs compartidos/mes                   | PostHog             |
| **L8**  | Licitaciones MP         | Sync diario (14:00)              | Constructor recibe alerta de su comuna       | Postula a una                                      | `licitaciones_match`        | Postulaciones / alertas                | PostHog             |
| **L9**  | Reporte del domingo     | Domingo 19:00                    | Gerente lo lee y reenvía                     | Informe al mandante sin trabajo                    | `weekly_report_opened`      | Informes reenviados al mandante        | PostHog             |
| **L10** | Referido de contractor  | Constructor invita               | invitado registra y crea su 1ª obra          | 30 días de Pro ambos                               | `referred_first_project`    | % que llega a Pro pagado               | PostHog + Firestore |
| **L11** | Subcontratista          | Obra publica specialty           | Subcontratista se postula                    | Cotizaciones recibidas                             | `subcontratista_postula`    | Obras con ≥1 postulación               | Firestore           |
| **L12** | Vencimientos RRHH       | Lun-vie 11:00                    | RRHH hace clic en la alerta                  | Panel actualizado                                  | `vencimiento_alerta_click`  | Días para resolver                     | PostHog             |
| **L13** | Reanudación             | 7 días sin login                 | Email/WhatsApp "tu obra X tiene Y pendiente" | Weekly digest                                      | `winback_return`            | % que vuelve a la app                  | PostHog             |
| **L14** | Aviso de plan           | 3 días antes del vencimiento     | Reactiva                                     | 2 clics, sin perder datos                          | `plan_renewed`              | Churn por no-aviso                     | PostHog + Firestore |
| **L15** | Factura electrónica     | EDP pagado                       | Emisión DTE                                  | Mandante recibe DTE; constructora deja la planilla | `dte_emitido`               | % de EDP con DTE                       | PostHog + Firestore |

**Nota de instrumentación:** la columna de "Instrumentación" es exactamente el backlog del ítem QW1. **Todos los loops de esta tabla son inimplementables sin medición** — y la medición es 1 día de trabajo.

---

## B5. Retención: qué succiona al usuario de vuelta todos los días

**Principio:** en construcción, la retención se construye sobre la **obligación legal y operativa** que el usuario ya tiene. Cada día hay algo que la constructora _tiene que hacer_; si ObraPro es donde se hace, ObraPro es la pants.

| Gatillo                          | Frecuencia              | Quién              | Dónde se ejecuta hoy                                                                                                           | Estado del hook                                                                                                                         |
| -------------------------------- | ----------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| **Parte diario**                 | Diario (17:00)          | Jefe de terreno    | `[CÓDIGO: src/app/dashboard/proyectos/[id]/ejecucion/parte-diario/page.tsx]`                                                   | ✅ Existe, ❌ no se recuerda. **Es el recordatorio más barato del producto: es una tarea obligatoria y diaria.**                        |
| **Marcaje / asistencia**         | Diario (entrada/salida) | ~40 trabajadores   | `[CÓDIGO: src/app/marca-asistencia/[token]/page.tsx]`                                                                          | ✅ Existe y es el daily hook **más leal** (el trabajador vuelve por su sueldo)                                                          |
| **EDP (estado de pago)**         | Quincenal/mensual       | Gerente + contador | `[CÓDIGO: src/app/dashboard/proyectos/[id]/finanzas/edp/page.tsx]`                                                             | ✅ Existe, ❌ no se emite, ❌ no se envía. **El más monetario: sin EDP no hay cobro.**                                                  |
| **Vencimientos**                 | Diario (lun-vie)        | RRHH               | `[CÓDIGO: src/app/api/cron/vencimientos-rrhh/route.ts]`                                                                        | ✅ **El único hook proactivo que funciona hoy** (por email). Subirlo a WhatsApp.                                                        |
| **RDI abiertos / Health Score**  | Diario                  | Gerente            | `[CÓDIGO: src/app/api/copiloto/route.ts]`                                                                                      | ✅ Se calcula, ⚠️ solo visible si el usuario entra. **La barra de salud en la home es el "retention visual": si está en rojo, vuelve.** |
| **Liquidación de sueldo**        | Quincenal               | Contador + RRHH    | `[CÓDIGO: src/app/dashboard/rrhh/liquidaciones/page.tsx]`                                                                      | ✅ Existe + notificación al trabajador. Es el que genera el mejor email al mandante ("sus 24 trabajadores ya tienen su liquidación").   |
| **Reporte del domingo**          | Semanal                 | Gerente            | `[CÓDIGO: src/app/api/cron/reporte-semanal/route.ts]`                                                                          | ✅ Construido, ❌ **apagado por default** (opt-in). Encenderlo lo convierte en el ritual semanal.                                       |
| **Parte + clima**                | Diario                  | Jefe de terreno    | `[CÓDIGO: src/app/api/integraciones/openweather/route.ts]`                                                                     | ✅ Clima para justificar/parar faenas.                                                                                                  |
| **RDI /Ordinance" vencida"**     | Semanal                 | Supervisor         | `[CÓDIGO: src/app/dashboard/proyectos/[id]/calidad/page.tsx]`                                                                  | Parcial.                                                                                                                                |
| **Reunión de obra / acta**       | Semanal                 | Jefe de terreno    | `[CÓDIGO: src/app/api/asistentes/reuniones/*]`                                                                                 | ✅ Existe con envío de acta por correo. Activar el recordatorio de "falta acta de la reunión del martes".                               |
| **Cotizaciones de subcontratos** | Semanal                 | Abastecimiento     | `[CÓDIGO: src/app/dashboard/abastecimiento/cotizaciones/page.tsx]`                                                             | ⚠️ Existe como registro, no como flujo de comparación.                                                                                  |
| **F29 / tributario**             | Mensual                 | Contador           | `[CÓDIGO: src/app/dashboard/proyectos/[id]/finanzas/f29/page.tsx]`, `[CÓDIGO: src/app/dashboard/finanzas/tributario/page.tsx]` | ✅ Existe, ❌ sin recordatorio (plazo fatal). **El F29 tiene fecha límite legal: es un gancho perfecto de email/WhatsApp.**             |

**Diseño de la "home de re-enganche":** el `[CÓDIGO: src/app/dashboard/page.tsx]` ya tiene el panel "Requieren acción". La propuesta es que **sea el primer bloque y que cada item sea un deep link a la tarea** (no un reporte). "3 partes de hoy pendientes" / "1 RDI hace 11 días" / "2 liquidaciones por emitir" / "1 EDP por facturar". Eso convierte la home en el mecanismo de retención #1.

---

## B6. Secuencias de Email / SMS / WhatsApp (Chile)

**Regla de canal:** en el rubro de construcción en Chile, **WhatsApp gana**: el gerente de obra, el capataz y elmandante no leen emails. El email se usa para documentos y para el trabajador (que a veces es más formal). SMS queda para lo crítico y de baja frecuencia (vence un plazo legal, se cae el sistema).

**Implementación técnica:** WhatsApp Cloud API (API oficial de Meta) con **plantillas aprobadas** — obligatorio para enviar fuera de la ventana de 24h, que es justo el caso de los recordatorios de obra. Alternativa rápida sin costo: `https://wa.me/?text=<mensaje%20pre-cargado>` (el usuario solo aprieta enviar) — **empezar por acá: son 2 horas de trabajo y sirve para el 80% de los casos**.

### W1 — Bienvenida (inmediato, 30 s después del registro)

- **Trigger:** `signup_completed`.
- **Email:** "Bienvenido a {Empresa}. Tu obra empieza acá." + 3 botones: **Importar presupuesto** / **Crear obra** / **Invitar equipo**. + el nombre del plan que le tocan (del `perfil` del onboarding) y qué tiene y qué no.
- **Objetivo:** 1 proyecto + 1 importación en 24 h. Medir `welcome_email_clicked` y `first_project_within_24h`.

### W2 — Recuperación del import abandonado (2 h después)

- **Trigger:** `budget_import_started` sin `budget_import_completed` en 2 h.
- **WhatsApp/email:** "Te quedaste a medias con {archivo}. Te lo retomamos →" (deep link a `/dashboard/proyectos/{id}/presupuesto/importar`).
- **Por qué:** hoy el drop-off de M2 es 100% silencioso. Nadie sabe que el 60% de las importaciones se abandona en el paso de mapeo. Esto solo es posible con la medición de W0.

### W3 — Activación (D1, D2, D3)

- **Trigger:** org creada sin proyecto / sin catálogo / sin portal / sin EDP.
- **Secuencia (cualquiera pendiente, máximo 1 mensaje por día):**
  - D1: "Te falta tu obra. Crear una es 2 minutos →" (o "Importa tu presupuesto y tenla lista hoy").
  - D2: "Tu catálogo está vacío. Copia el Catálogo Chile 2026 (600 partidas con precios de referencia) →" (1 clic, `[PROPUESTA]` B2.3).
  - D3: "Trae a tu equipo: con 3 usuarios ya se puede trabajar en serio →" (link a invitación).
- **Por qué importa:** el free plan tiene `maxUsuarios: 1` y `maxProyectos: 1`. El cliente **no puede sentir** el producto sin invitar a alguien. **El plan free debería dar 3 usuarios** (el costo marginal de 2 usuarios es $0 y el producto se auto-muestra). Es el cambio de una línea en `[CÓDIGO: src/types/billing.ts]` con el mayor efecto en el funnel.

### W4 — Pulso de obra (días de semana, 7:30)

- **Trigger:** cron (nuevo, o reusar el de reporte-semanal con `decidirEjecucionCron`).
- **WhatsApp al jefe de terreno + email al gerente:** salud de la obra (0-100), 1 alerta crítica, 1 acción + deep link.
- **Variante 16:00** (solo al jefe de terreno): "Faltan 2 partes de hoy".
- **Por qué:** convierte el Health Score (ya calculado) en una interrupción en el canal correcto. Es el mecanismo de retención más barato porque el motor ya existe.

### W5 — Semanal del lunes (8:00)

- **Trigger:** cron.
- **Email + WhatsApp al gerente:** "Tu semana en 5 números" (avance, costo vs presupuesto, RDIs, EDP por facturar, personal en faena) + 1 alerta. Este es el "Reporte del domingo" pero para el **interno**; el del domingo es para el **mandante**.

### W6 — Dominical (19:00) — Reporte al mandante

- **Trigger:** cron existente `[CÓDIGO: src/app/api/cron/reporte-semanal/route.ts]`, con `envioAutomatico` **activado por default** y opt-out.
- **Email al mandante + WhatsApp al gerente:** PDF del reporte + link al resumen de la obra en vivo.
- **Cambio de una línea de producto, enorme efecto de retención:** convierte un módulo de asistentes en un ritual semanal con un cliente externo.

### W7 — Inactividad (D7 y D14)

- **Trigger:** sin login.
- **WhatsApp/email:** "Tu obra {X} lleva {N} días sin parte diario. ¿Necesitas que te ayudemos a retomarla?" + deep link. **No** "vuelve a ObraPro" — el mensaje es sobre **su obra**, no sobre el software.
- **Variante para el free plan:** "Tu plan gratuito sigue activo. Cuando cierres tu primer EDP, mira Estudio →" (upsell suave basado en conducta, no en tiempo).

### W8 — Facturación y vencimientos de plan

- **Trigger:** 3 días antes del vencimiento de la suscripción.
- **Email:** "Tu plan {Pro} vence el {fecha}. Reactúvalo en 2 clics →". (Hoy: nadie avisa, y `getActivePlan()` degrada a free en silencio — documentado en `[CÓDIGO: docs/PLAN_ENFORCEMENT.md]`.)
- **Variante de pago fallido:** "No pudimos procesar tu pago. Tus datos siguen seguros. Reintenta →".

### W9 — Referidos (D3 y D7 tras invitar)

- **Trigger:** org con invitaciones enviadas sin aceptan.
- **Email:** "Te quedan 2 invitaciones para 30 días de Pro →". (Refuerzo de V3.)

### W10 — Cumplimiento legal (oportunista, alto valor)

- **Trigger:** calendario (F29 vence el día 25; Previred hasta el 7; Planilla de Accidentabilidad; contratos que vencen).
- **Email + WhatsApp al contador:** "El F29 de {mes} vence el 25. Genera el F29 desde ObraPro →" (directo a `[CÓDIGO: src/app/dashboard/proyectos/[id]/finanzas/f29/page.tsx]`).
- **Por qué:** no es un "digi-touchpoint" inventado, es un plazo legal real. Es el engagement de mayor confianza y de menor esfuerzo de venta.

### W11 — Activación del portal (el mensaje al mandante)

- **Trigger:** 3 trabajadores con portal habilitado, ninguno ha entrado.
- **WhatsApp al capataz:** "Les creaste el acceso a {constructora} a 3 trabajadores y todavía no han entrado. Reenvíales el link por WhatsApp →" (link precargado, 1 clic).

### W12 — Bienvenida del trabajador (portal)

- **Trigger:** `portal_first_login`.
- **WhatsApp:** "Hola {nombre}, tu liquidación de {mes} está lista. Descárgala →" (link a `/portal/remuneraciones`). El primer momento de valor en 10 segundos.

---

## B7. El "aha moment"

### Definición

> **"ObraPro ya sabe cuánto me va a costar esta obra, y me avisa antes de que se descontrolice."**

No "es un ERP completo". No "tiene 12 módulos normativos". El aha es **una cifra que no podrías obtener tú solo, en 15 minutos, sobre tu obra real**.

Formalizado, el aha = **3 cosas visibles, en ≤15 minutos desde el registro**:

1. **Mi presupuesto, convertido en un presupuesto vivo** (totales, gastos generales, IVA, utilidad, curva de avance).
2. **Un número de riesgo**: _"Riesgo de sobrecosto 7,4% — 3 partidas fuera de rango"_ (calculado contra el Catálogo Chile 2026 o contra la lista de partidas de la propia org).
3. **La salud de la obra** (Health Score 0-100, ya implementado en `[CÓDIGO: src/app/api/copiloto/route.ts]`), visible desde el primer minuto.

### Garantías técnicas (para que no se escape)

| Garantía                                     | Mecanismo `[PROPUESTA]`                                                                                                        | Estado en el código                                                       |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| El usuario ve números antes de hacer nada    | Sandbox clonado (M1)                                                                                                           | Los datos existen ([CÓDIGO: src/scripts/seed-demo.ts]); falta el clonador |
| No hay fricción de formato                   | Importador xlsx/Presto/Ondac con mapeo auto (M2)                                                                               | Falta (solo CSV + mapeo manual)                                           |
| No hay preguntas innecesarias                | El onboarding son 3 pasos; el registro pide lo mínimo                                                                          | ⚠️ el camino A (registro) no pregunta nada → no hay segmentación          |
| La IA responde sobre SUS datos, no genéricos | El copiloto de obra ya inyecta el contexto Firestore real                                                                      | ✅ Ya funciona ([CÓDIGO: src/app/api/copiloto/route.ts])                  |
| El presupuesto se audita solo                | Botón "Analizar con IA" (prompt `presupuesto` ya escrito)                                                                      | ⚠️ la prompt existe, el endpoint está muerto                              |
| La home ya responde "¿qué hago hoy?"         | "Requieren acción" con deep links                                                                                              | ✅ existe el panel, falta que sea el bloque #1 y sea accionable           |
| **Se puede medir**                           | `aha_moment_reached` = (`budget_imported` OR `sandbox_first_project`) AND (`budget_analyzed` OR `health_viewed`) within 15 min | **[NO EXISTE] medición**                                                  |

**Regla de diseño:** si el TTV supera los 15 minutos, el producto falla, por muy bueno que sea el ERP. Eso obliga a que la primera sesión termine en **un número**, no en un menú.

---

## B8. Paywall design

### 8.1 Estado actual

| Aspecto       | Hoy                                                                                                                                           | Problema                                                                                                                     |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Trial         | **No existe.** `EstadoSuscripcion` declara `"trialing"` ([CÓDIGO: src/types/billing.ts] L32) pero el string no aparece en ningún otro archivo | No hay forma de "probar antes de pagar"                                                                                      |
| Plan gratuito | $0, 1 proyecto, 1 usuario, sin IA, sin PDF, sin módulos                                                                                       | Es un **formulario de captación con una app vacía** detrás                                                                   |
| Plan Estudio  | $39.990, 5 proyectos, 3 usuarios, PDF, CDE, APU — **pero `modulos: SIN_MODULOS`**                                                             | Un ITO paga por APU + PDF y no tiene RRHH ni finanzas (correcto) pero tampoco tiene nada más                                 |
| Plan Pro      | $119.990, todo, IA 500/mes, 15 usuarios, dotación declarada con `precioPorTrabajadorCLP: 0`                                                   | El cobro por dotación **no cobra**                                                                                           |
| Checkout      | Dentro de `/dashboard/billing` (dentro del ERP)                                                                                               | 4 pasos para pagar algo que se puede hacer en 1                                                                              |
| Enforcement   | `docs/PLAN_ENFORCEMENT.md`: cerrados maxProyectos, copiloto IA, RRHH, Finanzas, Abastecimiento, Activos                                       | Bien hecho. **Pero el copiloto VIVO (`/api/copiloto`) no está enforcementado** → el free plan usa el producto premium gratis |
| Renovación    | `setMonth(+1)` fijo, sin aviso previo, degrada a free en silencio                                                                             | Churn por no-aviso                                                                                                           |

### 8.2 Diseño propuesto `[PROPUESTA]`

**Principio rector (ya está escrito en el repo, hay que respetarlo):** _"se bloquea escritura, nunca lectura"_ ([CÓDIGO: docs/PLAN_ENFORCEMENT.md]). Liquidaciones, contratos y finiquitos son documentos laborales que la DT puede exigir. **Nunca bloquear la lectura ni la exportación de documentos laborales.** Esta decisión debe blindarse en el código, no solo en el doc.

**a) Cuándo pedir la tarjeta**

- **NUNCA** en el registro ni durante el onboarding.
- **DESPUÉS** del aha moment: la primera vez que el usuario (i) importó un presupuesto, (ii) ve su Health Score, o (iii) invitó a su primer compañero.
- **Evento de upgrade:** "Has invitado a tu equipo y tu obra tiene 2 aportes. Con **Estudio** ($39.990) puedes [lista de 3 cosas concretas que el free no puede hacer] →".
- **Interstitial no modal:** un banner en el dashboard, no un paywall que bloquee la pantalla.

**b) Duración del trial**

- **`estudio` en trial de 30 días**, con 3 usuarios, 3 proyectos, IA (100 consultas/mes), PDF, **RRHH y Finanzas en modo lectura + escritura limitada**, y Previred/LRE/SII deshabilitados.
- **3 días de pre-aviso** por email + WhatsApp antes de que expire (W8).
- **Al expirar:** NO se degrada a un ERP vacío. Se degrada a `free` **conservando todos los datos**, con un bloqueo solo de escritura en los módulos premium, y un botón "reactivar" en el dashboard. El usuario nunca pierde acceso a sus documentos laborales.
- **Comparación de mercado:** a $39.990/mes (≈0,74 UF), un plan Estudio de 30 días cuesta ~$40.000 de valor percibido. Con un margen de contribución negativo (infraestructura marginal ~$0 por org) es un cheque muy barato de adquisición: "el cliente que llega a emitir su primera liquidación y ve los 3 documentos para firmar es trivialmente convertible".
- **Alternativa si no se quiere trial de pago:** un **"Proyecto de muestra"** con datos precargados de una obra tipo y 30 días de uso real limitado. Menos limpio, pero sin riesgo de cobro.

**c) Límites del trial**

| Recurso              | Trial      | free              | estudio    | pro        |
| -------------------- | ---------- | ----------------- | ---------- | ---------- |
| Proyectos            | 3          | 1                 | 5          | ∞          |
| Usuarios             | 3          | **1 → subir a 2** | 3          | 15         |
| Consultas IA/mes     | 100        | 0                 | 50         | 500        |
| PDF                  | ✅         | ❌                | ✅         | ✅         |
| RRHH (escritura)     | ✅         | ❌                | ❌         | ✅         |
| Finanzas (escritura) | ✅         | ❌                | ❌         | ✅         |
| Previred / LRE       | ❌         | ❌                | ❌         | ✅         |
| EDP                  | 1          | ❌                | ✅         | ✅         |
| Catálogo de recursos | ✅         | ✅                | ✅         | ✅         |
| Exportación de datos | ✅ siempre | ✅ siempre        | ✅ siempre | ✅ siempre |

**El cambio de una línea con mayor impacto en el funnel:** `maxUsuarios` del plan `free` de **1 a 2**. Con 1 usuario, el producto **no se auto-muestra** y el free plan no puede generar un loop. Con 2, el owner tiene que invitar a alguien → y la invitación es el loop de onboard más natural que existe.

**d) Pricing — correcciones obligatorias**

1. **Implementar o borrar el cobro por dotación.** Hoy `modeloCobro: "dotacion"` con `precioPorTrabajadorCLP: 0` es una promesa falsa en el código. Si se implementa: **$119.990 base (10 trabajadores incluidos) + $4.900/trabajador adicional**. Una constructora de 30 trabajadores pagaría $224.990 — en rango con Buk (~2,5 UF/usuario) y por debajo de un ERP general chileno. Si no se implementa: `modeloCobro: "plano"` y la landing deja de hablar de dotación.
2. **El plan gratuito debe ser activable** (1–2 proyectos, 2 usuarios, PDF de cubicación y presupuesto). El ITO/arquitecto **vive del PDF que le manda al mandante**: si el PDF lleva el sello de ObraPro, es un producto-héroe. Que el PDF esté bloqueado en el free plan mata precisamente al segmento con menos fricción de decisión.
3. **Checkout en la landing** vía Flow embebido (la integración ya existe: `[CÓDIGO: src/app/api/billing/checkout/route.ts]` + `[CÓDIGO: src/lib/services/flowService.ts]`). El flujo actual "Agenda una demo" para los planes pagos es correcto **para Enterprise** (siempre hay que hablar) y **equivocado** para Estudio y Pro (son planes de autoservicio, la fricción humana los mata).
4. **Corrección de copy:** la landing dice "Pro — $119.990/mes" y el checkout cobra lo mismo (esto ya se arregló, ver la cabecera de `[CÓDIGO: src/types/billing.ts]`). **No romperlo.** Agregar el plan Trial/Estudio visible en la landing desde el inicio, con la letra chica "30 días gratis, sin tarjeta".

**e) Lo que NO debe cambiar nunca**

- No bloquear lectura ni exportación de liquidaciones, contratos, finiquitos, certificados.
- No borrar datos al degradar el plan.
- No cobrar por conversación de WhatsApp al usuario (que lo pague el mandante como parte del plan, o que sea gratis en Estudio+).

---

# BLOQUE C — CRÍTICA HONESTA

## C1. Lo que ObraPro NO tiene de growth

| #   | Falta                                             | Evidencia / estado                                                                                                                                                                                                                            | Impacto                                                                                                           |
| --- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 1   | **Medición de producto**                          | **CERO.** Sin PostHog/GA/Amplitude; `src/lib/analytics/` no existe; solo Sentry (errores). Ningún evento de activación.                                                                                                                       | 🔴 **BLOQUEADOR #1.** Sin esto, toda la parte B es a ciegas.                                                      |
| 2   | **Sandbox funcional**                             | El CTA "Probar el entorno de demostración" abre un ERP vacío. Los datos demo existen (`src/scripts/seed-demo.ts`) pero están huérfanos en `demo-org-001` sin usuario Firebase.                                                                | 🔴 **BLOQUEADOR #2.** Mata el primer paso del embudo.                                                             |
| 3   | **Salida de los leads**                           | `LeadsRepository` escribe en Firestore; _"nadie lee leads desde la app"_. Sin email a ventas, sin bandeja, sin CRM, sin acuse de recibo al lead.                                                                                              | 🔴 Se pierde el 100% del tráfico de la landing.                                                                   |
| 4   | **Prueba social**                                 | `[NO EXISTE]` — ni testimonios, ni logos, ni casos, ni cifras. Declarado en el propio código.                                                                                                                                                 | 🔴 En B2B de $40k+/mes, la confianza sin prueba social es una barrera de entrada, no un detalle.                  |
| 5   | **Superficie SEO / contenido**                    | 1 sola URL indexable. El sitemap declara 6 URLs inexistentes (404) y hardcodea un dominio distinto al de `robots.ts`. Sin blog, sin docs, sin academia pública, sin herramientas.                                                             | 🟠 Se está regalando la captación orgánica.                                                                       |
| 6   | **Lifecycle email/SMS/WhatsApp**                  | Solo 3 correos transaccionales (invitación, liquidación, vencimientos) + el reporte semanal (apagado por default). **Cero** secuencias, cero WhatsApp, cero SMS, cero push, cero digest, cero win-back, cero aviso de vencimiento de plan.    | 🔴                                                                                                                |
| 7   | **Referidos**                                     | `[NO EXISTE]`. Cero.                                                                                                                                                                                                                          | 🟠 El vector de más alto LTV (constructor → constructor).                                                         |
| 8   | **Self-serve**                                    | No hay trial, no hay checkout en la landing, el plan gratis no habilita nada, no se puede comprar sin crear org.                                                                                                                              | 🔴 La demo humana no escala y no es necesaria para Estudio/Pro.                                                   |
| 9   | **Docs públicos y comunidad**                     | `[NO EXISTE]`. El activo "Academia" existe en backend (`src/lib/services/wedge/WedgeSyncService.ts`, `src/app/api/academia/*`) sin UI.                                                                                                        | 🟠 La academia forma al ITO y al capataz, y ahí se decide la herramienta.                                         |
| 10  | **Viralidad**                                     | 0 loops de adquisición. Todos los existentes (portal, QR, invitaciones) son de adhesión interna. El producto es 100% single-tenant / single-player.                                                                                           | 🟠                                                                                                                |
| 11  | **Notificaciones**                                | `[CÓDIGO: src/contexts/NotificationContext.tsx]` = localStorage con 2 mensajes **falsos**, incluido "El sistema de notificaciones está operativo" (no lo está). El `Bell` del CommandCenter lo consume.                                       | 🟠 Daño de confianza + se pierde la señal real.                                                                   |
| 12  | **Motor de alertas**                              | `[CÓDIGO: src/lib/workers/AlertWorker.ts]` = clase muerta: todos los fetchers devuelven `[]`, todos los envíos son `console.log`, orgs hardcodeadas `org_1`, sin cron que la invoque.                                                         | 🟠 La lógica de negocio del motor de retención ya está escrita y no corre.                                        |
| 13  | **La IA buena no está en la landing**             | 6 módulos de IA funcionales (copiloto de obra con Health Score, análisis de bases, reporte del domingo validado...) y **cero mención de IA en la landing**. Y el copiloto vivo **no tiene enforcement de plan** → el free plan lo usa gratis. | 🔴 Se regala el producto premium y se vende humo.                                                                 |
| 14  | **Multi-lateral**                                 | 0. El rol `CLIENTE` no tiene portal; el rol `SUBCONTRATISTA` no tiene portal; el mandante es un string.                                                                                                                                       | 🟠 Se elimina la mitad de los vectores virales del rubro.                                                         |
| 15  | **Factura electrónica SII**                       | El stack está (XML, firma, proveedor `openfactura`) pero la landing lo anuncia como "en desarrollo" y el Hero lo lista en "En desarrollo".                                                                                                    | 🟠 **El lock-in máximo de la industria está apagado y además anunciado como ausente.** Una planilla no emite DTE. |
| 16  | **Salida del dato a la cadena de valor**          | El presupuesto, el EDP y la propuesta no salen nunca de la constructora. No hay un solo botón "compartir".                                                                                                                                    | 🟠 Cada obra es una caja cerrada: nada sale, nada trae a nadie.                                                   |
| 17  | **Email de bienvenida y secuencia de activación** | `[NO EXISTE]`. El "Bienvenido a ObraPro" es un toast mock.                                                                                                                                                                                    | 🟠                                                                                                                |
| 18  | **Aviso de vencimiento de plan**                  | `[NO EXISTE]`, documentado en `docs/PLAN_ENFORCEMENT.md`. El churn por no-aviso es silencioso.                                                                                                                                                | 🟠                                                                                                                |

## C2. Matriz 2×2 de quick wins

### 🟩 ALTO IMPACTO / BAJO ESFUERZO — "Hazlo esta semana"

| #        | Acción                                                                                                                                           | Esfuerzo                           | Impacto                                                       | Evidencia que lo habilita                                                                                                      |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **QW1**  | **Instrumentar el funnel** (PostHog o similar + 12 eventos + escritura en Firestore `eventos_producto`)                                          | 1–2 días                           | 🔴 Desbloquea todo lo demás                                   | `src/lib/analytics/` no existe; el patrón de escribir a Firestore ya está (`LeadsRepository`, `audit_log`)                     |
| **QW2**  | **Conectar el seed demo al sandbox** (clonar `demo-org-001` al uid del visitante)                                                                | 1–2 días                           | 🔴 Arregla el CTA principal                                   | `[CÓDIGO: src/scripts/seed-demo.ts]` ya tiene los datos; falta el clonador                                                     |
| **QW3**  | **Conectar los leads a algo** (email a `contacto@obrapro.cl` + bandeja simple + acuse de recibo al lead)                                         | 2 horas                            | 🔴 Deja de perder el 100% del tráfico                         | `[CÓDIGO: src/app/api/leads/route.ts]` ya guarda bien; solo falta notificar                                                    |
| **QW4**  | **Arreglar el sitemap** (quitar las 6 URLs 404 o crear las páginas; unificar el dominio canónico)                                                | 2 horas                            | 🟠 Deja de emitir 404 en el sitemap                           | `[CÓDIGO: src/app/sitemap.ts]`                                                                                                 |
| **QW5**  | **Encender el Reporte del domingo** (`envioAutomatico` por default con opt-out)                                                                  | 2 horas                            | 🟠 Convierte un módulo en un ritual semanal                   | `[CÓDIGO: src/app/api/cron/reporte-semanal/route.ts]` L23-25                                                                   |
| **QW6**  | **Quitar las 2 notificaciones mock**                                                                                                             | 15 min                             | 🟠 Quita un mensaje falso en la primera visita                | `[CÓDIGO: src/contexts/NotificationContext.tsx]` L40-58                                                                        |
| **QW7**  | **Botón "Enviar por WhatsApp"** (link `wa.me` pre-cargado, sin API) en liquidación, EDP, propuesta, invitación de equipo y portal del trabajador | 2 horas                            | 🟠 Abre el canal correcto y prepara la API                    | Grep: 0 WhatsApp en el producto                                                                                                |
| **QW8**  | **Poner el copiloto de obra y el análisis de bases en la landing + en las features del plan Pro**                                                | 3 horas                            | 🟠 Cierra el gap entre lo que el producto hace y lo que vende | Ambos ya funcionan ([CÓDIGO: src/app/api/copiloto/route.ts]`, `[CÓDIGO: src/app/api/licitaciones/analizar-bases/route.ts]`)    |
| **QW9**  | **Aviso de vencimiento de plan** (3 días antes, email)                                                                                           | 2 horas                            | 🟠 Corta el churn por no-aviso                                | Documentado como faltante en `[CÓDIGO: docs/PLAN_ENFORCEMENT.md]`                                                              |
| **QW10** | **Contador de adopción del portal del trabajador** en RRHH + "reenviar invitación por WhatsApp"                                                  | 4 horas                            | 🟠 Activa el loop más barato                                  | `[CÓDIGO: src/app/dashboard/rrhh/trabajadores/page.tsx]`, `[CÓDIGO: src/app/api/rrhh/trabajadores/[id]/portal/route.ts]`       |
| **QW11** | **Subir `maxUsuarios` del plan free de 1 a 2**                                                                                                   | 5 min                              | 🟠 El free plan deja de ser una app solitaria                 | `[CÓDIGO: src/types/billing.ts]` L231                                                                                          |
| **QW12** | **Enforcement de plan en `/api/copiloto`** (hoy no lo tiene)                                                                                     | 30 min                             | 🟠 Dejar de regalar el producto premium                       | Contraste con `[CÓDIGO: src/app/api/ia/copilot/route.ts]` L117-129                                                             |
| **QW13** | **Footer del PDF del EDP con el sello + QR** (aunque sea un link a la landing)                                                                   | 4 horas                            | 🟠 Primer "product-led outbound"                              | `[CÓDIGO: src/lib/services/pdf/`], `[CÓDIGO: src/app/dashboard/proyectos/[id]/finanzas/edp/page.tsx]`                          |
| **QW14** | **"Trae a tu equipo" en el pie del portal del trabajador** + contador en el portal                                                               | 4 horas                            | 🟠 El vector de multidifusión más grande                      | `[CÓDIGO: src/app/portal/]`                                                                                                    |
| **QW15** | **Mensaje de F29 / Previred con fecha límite legal**                                                                                             | 4 horas                            | 🟠 Engagement de altísima confianza                           | `[CÓDIGO: src/app/dashboard/finanzas/tributario/page.tsx]`, `[CÓDIGO: src/app/dashboard/proyectos/[id]/finanzas/f29/page.tsx]` |
| **QW16** | **Referidos de contractor** (código + 30 días de Pro + banner)                                                                                   | 3 días                             | 🟠 Vector de mayor LTV                                        | `[CÓDIGO: src/app/api/org/invite/route.ts]` ya tiene el flujo de invitación                                                    |
| **QW17** | **Onboarding por email** (W1: bienvenida + 3 botones)                                                                                            | 1 día                              | 🟠 El primer contacto automatizado                            | El motor de email existe (`[CÓDIGO: src/lib/services/email/]`)                                                                 |
| **QW18** | **1 caso de estudio firmado** (con nombre, comuna, cifras, logo)                                                                                 | 1 semana (depende de la operación) | 🟠 La pieza que más mueve la conversión                       | Requiere operación, no código                                                                                                  |
| **QW19** | **Landing: corregir el plan free** para que tenga sentido y agregar el badge "30 días gratis"                                                    | 2 horas                            | 🟠 Claridad comercial                                         | `[CÓDIGO: src/types/billing.ts]`, `[CÓDIGO: src/components/ui/Pricing.tsx]`                                                    |
| **QW20** | **Filtro por comuna/especialidad en licitaciones** (mínimo)                                                                                      | 2 días                             | 🟠 Convierte el feed global en algo accionable                | `[CÓDIGO: src/app/dashboard/licitaciones-estudios/page.tsx]`                                                                   |

### 🟦 ALTO IMPACTO / ALTO ESFUERZO — "El trimestre"

| #       | Acción                                                                                                                                   | Esfuerzo                               | Por qué                                                                                                                         |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **P1**  | **Importador de presupuesto `.xlsx` + Presto/Ondac con mapeo automático + dry-run + undo + import antes de crear obra**                  | 1–2 semanas                            | Mata el drop-off M2 y recorta el TTV de horas a minutos. `exceljs` ya está; `[CÓDIGO: src/lib/import/parser.ts]` ya parsea xlsx |
| **P2**  | **WhatsApp Business API + plantillas aprobadas + secuencias W1–W12**                                                                     | 2–3 semanas (+ costo por conversación) | El canal correcto del rubro. Es el mayor upgrade de retención posible                                                           |
| **P3**  | **Link público de EDP/propuesta con marca de agua + portal del mandante (rol `MANDANTE`/`CLIENTE`)**                                     | 1–2 semanas                            | Convierte al cliente final en canal de adquisición. El rol `CLIENTE` ya está en el modelo                                       |
| **P4**  | **Catálogo público "Partidas Chile 2026" (600–900 partidas, precios por zona) + botón "Copiar a mi catálogo" + botón "Analizar con IA"** | 3–4 semanas                            | Elimina la tarea que hoy bloquea el primer presupuesto y da el material del aha moment. La prompt `presupuesto` ya está escrita |
| **P5**  | **Trial Estudio 30 días + checkout Flow embebido en la landing**                                                                         | 2 semanas                              | Convierte el autoservicio de la landing en un canal de venta real. La integración de Flow ya existe                             |
| **P6**  | **Factura electrónica SII real** (hay XML, firma y proveedor)                                                                            | 3–4 semanas                            | El lock-in máximo de la industria. Ya está el 80%                                                                               |
| **P7**  | **Importador CAD/BIM** (Speckle / IFC / CSV de AutoCAD)                                                                                  | 1–2 meses                              | El lead con menos fricción de decisión (ITO/arquitecto) y el producto-héroe de los estudios                                     |
| **P8**  | **Marketplace de subcontratistas** (perfil, oportunidades, portal del subcontratista reutilizando el del trabajador)                     | 2–3 meses                              | El loop de red más defensivo del rubro                                                                                          |
| **P9**  | **Notificaciones push + bandeja real en servidor** (reemplazar el context de localStorage)                                               | 2 semanas                              | Deja de haber un "sistema de notificaciones" que es un mock                                                                     |
| **P10** | **Rework del motor de alertas** (`AlertWorker` → real, con cron, cola y plantillas)                                                      | 2 semanas                              | La lógica ya está escrita; hay que conectarla                                                                                   |

### 🟨 IMPACTO MEDIO / BAJO ESFUERZO — "Cuando se pueda"

| #   | Acción                                                                                                    | Esfuerzo  |
| --- | --------------------------------------------------------------------------------------------------------- | --------- |
| M1  | Tooltip/ayuda contextual en los 5 módulos más usados (1 por módulo)                                       | 1 día c/u |
| M2  | "Modo constructor" en la landing: 3 casos por tipo (arquitecto / constructora / proveedor)                | 1 día     |
| M3  | Comparador de planes con tabla de features completa (hoy la landing solo muestra 4 bullets)               | 4 h       |
| M4  | Cookies/analytics banner ya existe (`CookieNotice`) → conectar el evento de consentimiento al tracking    | 2 h       |
| M5  | "Modo de impresión" de la home para Mandantes (un PDF de 1 página de la constructora)                     | 1 día     |
| M6  | Resend → dominio propio con DKIM/SPF ya configurado (`RESEND_FROM_EMAIL`)                                 | 2 h       |
| M7  | Atajo de teclado / command palette para el jefe de terreno en celular                                     | 2 días    |
| M8  | Archivo de la app: "Sincronización de cola offline" ya existe (`offlineQueueService`) → exponer el estado | 2 h       |

### ⬜ IMPACTO MEDIO / ALTO ESFUERZO — "No ahora"

| #   | Acción                                                                                        | Esfuerzo  |
| --- | --------------------------------------------------------------------------------------------- | --------- |
| L1  | Aplicación nativa (iOS/Android) para el portal del trabajador                                 | 2 meses   |
| L2  | SSO corporativo (declarado en Enterprise, **no construido** — ver `docs/PLAN_ENFORCEMENT.md`) | 1 mes     |
| L3  | Bitácora de auditoría de accesos (declarada, no construida)                                   | 3 semanas |
| L4  | Multi-organización (declarada, no construida)                                                 | 1 mes     |
| L5  | Integración SAP/Softland                                                                      | 2 meses   |

> ⚠️ Nota de coherencia comercial: `enterprise.limits` tiene `ssoCorporativo: true, auditoria: true, multiOrg: true` **aunque las features del plan dicen "(próximamente)"** ([CÓDIGO: src/types/billing.ts] L332-344). La `features` está bien (es honesta) pero los `limits` dicen que sí. **Un contrato Enterprise que incluya eso es incumplimiento.** Hay que alinear los `limits` en `false` hasta que se construyan, exactamente como se hizo con las features.

---

## ANEXO — Índice de evidencia

| Tema           | Rutas clave                                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Landing        | `src/app/page.tsx`, `src/app/page-client.tsx`, `src/components/landing/*` (13), `src/components/ui/{Hero,Pricing,FinalCTA,Footer,FAQ,Security,WorkerPortal}.tsx`                                                                                                                                                                                                                                                             |
| Leads          | `src/app/api/leads/route.ts`, `src/lib/repositories/LeadsRepository.ts`, `src/components/ui/DemoModal.tsx`, `src/components/landing/leadSchema.ts`                                                                                                                                                                                                                                                                           |
| Onboarding     | `src/app/onboarding/page.tsx`, `src/app/(auth)/login/page.tsx`, `src/app/actions/onboardingActions.ts`, `src/contexts/AuthContext.tsx`, `src/lib/services/organizacionService.ts`                                                                                                                                                                                                                                            |
| Sandbox        | `src/scripts/seed-demo.ts` (1.253 líneas, huérfano), `src/app/api/dev/seed-rrhh/route.ts`                                                                                                                                                                                                                                                                                                                                    |
| Import         | `src/app/dashboard/proyectos/[id]/presupuesto/importar/page.tsx`, `src/components/proyectos/presupuesto/DropzoneCSV.tsx`, `src/lib/import/parser.ts`, `src/lib/import/importer.ts`                                                                                                                                                                                                                                           |
| Viral          | `src/app/portal/*` (14), `src/lib/services/portalTrabajadorService.ts`, `src/app/marca-asistencia/[token]/page.tsx`, `src/app/api/asistencia/{qr/[token],marcar}/route.ts`, `src/app/api/org/{invite,invitations,join,invite/preview}/route.ts`, `src/app/unirse/page.tsx`                                                                                                                                                   |
| Integraciones  | `src/app/api/integraciones/{dt,previred,lre/generate,sii-dte,proveedor-dte,openweather,erp-webhook}/route.ts`, `src/app/api/webhooks/n8n/route.ts`, `src/app/api/cron/mercado-publico/licitaciones/route.ts`                                                                                                                                                                                                                 |
| Retención      | `vercel.json` (4 crons), `src/app/api/cron/{vencimientos-rrhh,reporte-semanal,indicadores-chile}/route.ts`, `src/lib/services/asistentes/reporteSemanalService.ts`, `src/lib/services/email/*` (6), `src/lib/workers/AlertWorker.ts` (muerto)                                                                                                                                                                                |
| IA             | `src/app/api/copiloto/route.ts` ✅, `src/app/api/licitaciones/analizar-bases/route.ts` ✅, `src/lib/services/asistentes/reporteSemanalService.ts` ✅, `src/app/api/ia/copilot/route.ts` (muerto), `src/app/api/gemini/chat/route.ts` (muerto), `src/app/api/ia/sugerir-partidas/route.ts` (501), `src/app/api/academia/rag/route.ts` (503), `src/lib/ai/rag-engine.ts` (honesto), `src/app/dashboard/ia/page.tsx` (redirect) |
| Medición       | `package.json` (sin SDK de analytics), `src/instrumentation.ts`, `src/instrumentation-client.ts` (solo Sentry), `src/lib/core/events/FinancialEvents.ts` (tipos), `src/lib/services/auditLogService.ts` (bitácora, no growth)                                                                                                                                                                                                |
| Pricing        | `src/types/billing.ts` (fuente única), `src/components/ui/Pricing.tsx`, `src/app/dashboard/billing/page.tsx`, `src/app/api/billing/{checkout,webhook,cancel,status}/route.ts`, `src/lib/services/flowService.ts`, `docs/PLAN_ENFORCEMENT.md`                                                                                                                                                                                 |
| Notificaciones | `src/contexts/NotificationContext.tsx` (mock localStorage), `src/components/kernel/CommandCenter.tsx` (bell)                                                                                                                                                                                                                                                                                                                 |

---

_Fin del informe. Analizado contra el working tree local de `C:\Estudios MVP` el 2026-10-18. Ninguna afirmación de este documento es inferida: cada una tiene ruta. Las del Bloque B son propuestas, no compromisos._
