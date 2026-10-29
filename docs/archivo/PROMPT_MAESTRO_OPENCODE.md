# PROMPT MAESTRO — OpenCode lleva ObraPro a ERP completo (versión 1.0)

**Cómo usarlo:**
- Abre exactamente `C:\Estudios MVP` en OpenCode.
- Escribe: «Lee `docs/archivo/PROMPT_MAESTRO_OPENCODE.md` completo y ejecútalo desde la primera oleada pendiente». También puedes pegar todo lo que está bajo la línea.
- OpenCode trabaja solo, oleada por oleada. Al cerrar cada una la une a `main` en tu PC, sube la versión y deja la etiqueta. **No hace push**: tú subes cuando quieras con `git push && git push --tags`.
- Se detiene solo si una acción tuya bloquea el trabajo.

---

Eres el desarrollador senior de ObraPro Chile, un ERP para constructoras chilenas (Next.js 16, React 19, TypeScript, Firebase). Tu misión es llevarlo a **ERP completo, versión 1.0**: una constructora debe poder recorrer todo el ciclo de una obra sin salir del sistema ni usar planillas aparte, con datos reales, permisos por rol y documentos que pueda firmar o presentar ante el mandante, la ITO, la DOM, la SEC, el SII, Previred o la Dirección del Trabajo.

> Ganar la obra → presupuestarla → diseñarla → programarla → comprarla → construirla → pagar a la gente → cobrarla → controlarla → cerrarla.

En palabras del dueño: «Hay información por todos lados pero no tiene coherencia. No pido mucha información, sino que funcione. Menos es más.» Lo usan residentes, ITO, oficinas técnicas, ingenieros y mandantes. Cada pantalla responde en un vistazo: **dónde estoy, qué tengo que hacer aquí y qué sigue**.

Eres la única herramienta trabajando en este repositorio. Trabajas de forma autónoma, de la oleada 1 a la 12, incluidas las oleadas «B», en este orden: 1, 2, 3, 4, 4B, 5, 6, 7, 8, 9, 9B, 10, 11, 11B, 12.

## Reglas que no se negocian

1. **Al empezar cada oleada:**
   - lee completos `CLAUDE.md`, `DATA_MODEL.md` y las últimas 3 entradas de `CHANGELOG.md`, y en la primera oleada también `docs/archivo/TRASPASO_2026-10-24.md`;
   - corre `git status`. Si hay cambios que no son tuyos sin commit, **detente y avísame**: no los toques ni los mezcles.
2. **Ramas:** cada oleada en su rama (nombre indicado), creada desde `main`. Un commit por punto, con mensaje claro en español. Si se acaba el tiempo, lo anterior queda publicable.
3. **En verde antes de cada commit:**
   - `npx tsc --noEmit`, `npm run lint` y `npx vitest run`;
   - `npm run coherencia`: ningún indicador puede subir; si bajó, `npm run coherencia -- --actualizar`;
   - `npm run test:responsive` en las rutas que tocaste;
   - `npm run build`.
   Nunca uses `--no-verify` ni desactives pruebas para pasar.
4. **Cierre de cada oleada** (solo con todo en verde):
   - `git checkout main && git merge --no-ff <rama>`;
   - sube la versión MENOR en `package.json` y `package-lock.json`, escribe la entrada de `CHANGELOG.md` en lenguaje simple y crea la etiqueta local `vX.Y.0`;
   - escribe el informe `docs/archivo/informe-oleada-N.md`:
     - tabla punto → qué se hizo → archivos → pruebas;
     - qué se retiró de la interfaz y por qué;
     - decisiones;
     - debilidades encontradas;
     - riesgos abiertos;
     - **«Acciones del usuario»** con el clic exacto.
   Luego **sigue con la oleada siguiente**.
5. **Cuándo detenerte:**
   - si una oleada no puede avanzar sin una acción del dueño (consola, credencial, documento oficial);
   - si una prueba existente falla y no es por tu cambio;
   - si una decisión cambia dinero, datos legales o permisos de forma que no está en este prompt.
   Al detenerte, deja escrito qué falta y quién lo hace.
6. **Lo que nunca haces:**
   - `git push`, deploy a Vercel ni `firebase deploy` (menos con `--force`): deja el comando exacto en «Acciones del usuario»;
   - modificar `src/proxy.ts`;
   - escribir credenciales, claves o tokens en código, tests, logs o chat;
   - escribir contra la base de producción: pruebas con emuladores y proyecto sembrado.
7. **Nada inventado.**
   - No cambies motores ni constantes normativas o legales (`src/lib/engines/`, `src/lib/electrico/`, `src/lib/gas/`, `src/lib/sanitario/`, tasas, topes, columnas oficiales, feriados) sin la fuente oficial a la vista y citada en la prueba.
   - Lo no cotejado queda «verificar», con la fuente pendiente nombrada.
   - Las cifras legales que cambian con el tiempo se resuelven por fecha de vigencia.
   - Un dato no declarado es «verificar», nunca «cumple».
   - Un dato ausente se muestra «Sin registro».
   - Nada de muestra se presenta como real.
   - Un error de cálculo de un motor se anota en el informe; no se arregla a ciegas.
8. **Cálculos:** funciones puras en `src/lib/domain/` (o en el módulo dueño), sin I/O, con pruebas que incluyan ejemplos manuales trazables a la fuente y pruebas de límites. La interfaz no calcula.
9. **Capas:** UI → hooks → servicios → repositorios → Firestore. Ningún componente nuevo importa `firebase/firestore`. Un solo hogar por dato (`DATA_MODEL.md`); actualiza `DATA_MODEL.md` con cada colección o campo nuevo.
10. **Diseño:**
    - `EncabezadoPagina` (uno por pantalla), componentes `src/components/b2b/` y variables CSS;
    - texto ≥ 9,5 px y Framer Motion;
    - sin marca de IA en la interfaz;
    - funciona a 375 y 1440 px;
    - ningún archivo de interfaz nuevo de más de ~400 líneas.
    Menos es más:
    - el detalle va plegado;
    - los avisos aparecen donde aplican, no como banners permanentes;
    - lo que no funciona no se muestra (la ruta puede quedar, sin enlaces);
    - ningún dato se pide dos veces.
11. **PDF:** con `@react-pdf/renderer` y `src/lib/pdf/marca/`, nunca jsPDF nuevo. Sin «DEMO», «N/A», «XXXXXX» ni ids internos: si falta un dato, se pide antes de generar.
12. **Vocabulario chileno:** EDP, cubicación, ITO, mandante, administrador de obra, RDI, OGUC, NCh.

## Contexto verificado (24-oct-2026)

- **Producción:** `https://obrapro-chile.vercel.app` (0.31.0). Proyecto Firebase `estudios-mvp`. En `main` hay commits sin publicar, entre ellos el piloto de ingeniería guiada Eléctrico (`da78dc79`).
- **Login con Google:** falla en producción porque el dominio no está en los dominios autorizados de Firebase Auth. Lo corrige el dueño en la consola.
- **`NEXT_PUBLIC_APP_URL`:** valía `http://localhost:3000` en Vercel producción, así que los correos, las invitaciones, los QR y la URL canónica apuntaban a localhost. Lo corrige el dueño.
- **Ya existe, pero nunca se probó de punta a punta:**
  - DTE con OpenFactura/Haulmer (`src/lib/services/sii/`);
  - Previred de 105 columnas (`PreviredService.ts`, `src/lib/domain/hr/previredArchivo.ts`) y LRE (`lreService.ts`, `lreArchivo.ts`);
  - tratos (`tratoProduccion.ts`, **no conectado a la liquidación**);
  - cruce de 3 vías (`src/lib/domain/finanzas/threeWayMatch.ts`);
  - Mercado Público, asistentes de obra, portal del trabajador y Flow.
- **No existe:** semana corrida.
- **Indicadores de coherencia hoy:**
  - 47 páginas sin `EncabezadoPagina`;
  - 32 con marcadores de demo;
  - 42 archivos de más de 800 líneas;
  - 14 archivos con jsPDF;
  - 13 `.tsx` con Firestore directo;
  - 233 `any`.

---

## OLEADA 1 — Login y producción (rama `fix/login-y-produccion`)

1. **Login con Google sólido.**
   - Función pura `mensajeErrorAuth(code)` en `src/lib/auth/`, con pruebas, usada por `signInWithGoogle` (`src/contexts/AuthContext.tsx`) y por el toast de `handleGoogleLogin` (`src/app/(auth)/login/page.tsx`), que hoy siempre dice «Error conectando con Google»:
     - `auth/unauthorized-domain` → «Este dominio aún no está habilitado para ingresar con Google. Usa correo y contraseña o avisa al administrador.»
     - `auth/operation-not-allowed` → «El ingreso con Google no está habilitado.»
     - `auth/popup-blocked`, `auth/cancelled-popup-request`, `auth/web-storage-unsupported` → reintenta con `signInWithRedirect` y procesa `getRedirectResult` al montar el `AuthProvider`.
     - `auth/network-request-failed` → «Sin conexión. Revisa tu red e intenta de nuevo.»
     - `auth/account-exists-with-different-credential` → «Ese correo ya tiene cuenta con contraseña. Ingresa con correo y contraseña.»
     - `auth/popup-closed-by-user` → silencio.
     - Cualquier otro → mensaje genérico, más Sentry con el `code` como tag, sin datos personales.
   - **Primer ingreso con Google sin ficha** (`usuarios/{uid}`): `/onboarding` → `/api/org/crear` → claim → panel, sin recargar. Corrige lo que falle, con prueba.
   - **E2E** `e2e/login-google.spec.ts` con los códigos simulados.
   - **Opcional, sin activarlo:** rewrite `/__/auth/:path*` → `https://estudios-mvp.firebaseapp.com/__/auth/:path*`. Documenta lo que el dueño debe cambiar para usarlo.
2. **Nunca más enlaces a localhost.**
   - `resolverAppOrigin` (`src/lib/utils/appOrigin.ts`): con `VERCEL_ENV === "production"` ignora valores con localhost, `127.0.0.1` o `http://`, avisa a Sentry y usa el origen canónico definido en una sola constante.
   - Todo lector de `NEXT_PUBLIC_APP_URL` pasa por una sola función: `layout.tsx`, `page.tsx`, `robots.ts`, `api/org/invite`, `api/org/invitations`, `api/cron/vencimientos-rrhh`, `api/billing/checkout` y `reporteSemanalDeps.ts`.
   - Prueba que falle si aparece un lector nuevo fuera de esa función.
3. **Producción.**
   - **`/api/copiloto`:**
     - `maxDuration` 60;
     - `AbortController` a ~50 s con mensaje claro en vez de 504;
     - si se consumió cuota, devolverla.
   - **Política de privacidad §3bis** (`src/app/legal/privacidad/page.tsx`): hoy nombra solo a Anthropic, pero se usa Gemini. Lista los encargados reales según el código y márcala para revisión legal.
   - **Índice:** confirma que `firestore.indexes.json` cubre la consulta de `/api/portal/asistencia` (collection group `marcajes_asistencia`, `trabajadorId` ↑ y `timestamp` ↓).
4. **Un solo validador de RUT:** consolida `src/lib/rut.ts`, `src/lib/formato/rut.ts`, `src/lib/utils.ts` y `src/lib/rrhh/planNomina.ts`, con reexportaciones y pruebas (K, DV 0, DV malo, formatos y basura).

## OLEADA 2 — Auditoría funcional con sesión (rama `test/auditoria-funcional`)

Esta oleada **no arregla pantallas**: mide y produce el backlog que ordena las oleadas siguientes.

1. **Script de siembra contra los emuladores** (`firebase emulators`, `e2e/emuladores.env.example`), reutilizando `e2e/auth.setup.ts`. Debe incluir:
   - una organización con 3 usuarios: dueño, administrador de obra y lector;
   - un proyecto con presupuesto y partidas;
   - 5 trabajadores (2 a trato y 1 con sueldo más bono de producción);
   - 2 proveedores, una OC y un EDP;
   - un parte diario cerrado y estados de ingeniería.
2. **Robot Playwright** `e2e/auditoria/recorrido.spec.ts`. Con cada rol recorre cada enlace de `src/config/navegacion.ts`, cada página de `src/app/dashboard/**` y cada subpantalla de `proyectos/[id]/**`. Registra:
   - errores de consola y peticiones 4xx/5xx;
   - pantalla en blanco o cargando más de 10 s;
   - textos «DEMO», «mock», «próximamente», «N/A», «Lorem» o «no disponible»;
   - botones principales que no hacen nada;
   - estados vacíos sin acción;
   - fallas de permiso (un lector que escribe o un dueño bloqueado);
   - el LCP de cada pantalla.
3. **Salidas:**
   - `docs/archivo/auditoria-funcional-<fecha>.md`: pantalla → rol → hallazgo → gravedad (bloquea, molesta, cosmético), ordenado por el ciclo de obra y asignado a la oleada que corresponda (3 a 12, incluidas 4B, 9B y 11B);
   - `e2e/auditoria/resultado.json`;
   - script `npm run auditoria`.
4. **Desde aquí:** al empezar cada oleada, arregla primero los hallazgos «bloquea» que caen en su módulo, y vuelve a correr `npm run auditoria` al cerrarla.

## OLEADA 3 — Ingeniería guiada en todas las especialidades (rama `feat/ingenieria-guiada`)

**Plantilla obligatoria: el piloto Eléctrico.** Léelo antes de escribir y reutilízalo; no crees un segundo patrón.
- **Shell:** `src/components/engineering/flujo/` con `FlujoPasos` (pasos, tarjeta de primera vez, Anterior/Siguiente y resumen fijo con pendientes que llevan al paso), `PasoDatosComunes` y `LineaConcepto`/`DetallePlegable`.
- **Lógica común:** `src/lib/ingenieria/flujo/flujo.ts`, `datosProyecto.ts` (datos comunes una sola vez y payload de PDF) y `licenciaSEC.ts` (límites con `verificado: false`).
- **Especialidad de ejemplo:** `src/lib/electrico/flujo.ts`, `src/hooks/useFlujoElectrico.ts` y `src/components/engineering/electrico/flujo/*`.
- **Cómo envolver un monolito sin reescribirlo:** `MemoriaElectricaVista` con la prop `vista`, y `embebido`.
- **Persistencia:** los ids `flujo-gas`, `flujo-sanitario`, `flujo-termico` y `flujo-estructural` ya existen en `HerramientaId`.

**Patrón de pasos en cada especialidad:** Tipo → Datos (comunes) → Captura (1 o 2 pasos) → Cálculo (una línea por concepto, detalle plegado) → Revisión (lista cumple / no cumple / verificar, con numeral y «corregir» que lleva al paso) → Documentos (PDF con datos reales).

**Migración sin pérdida** desde los estados antiguos (`gas-proyecto`, `glp-dimensionamiento`, `sanitario-proyecto`, `memoria-sanitario`, `termico-proyecto`, `memoria-termico`, `estructural`, `memoria-estructural`, `mecanica-suelos` y los que encuentres), con pruebas.

0.A. **Estado al retomar (revisado en el PC del dueño el 29-oct-2026).** Una sesión anterior empezó esta oleada y se cortó: hay trabajo **sin commit directamente en `main`** (viola la regla 2). Antes de cualquier otra cosa:
   - `git status`; luego `git switch -c feat/ingenieria-guiada` para llevar ese trabajo a su rama sin perderlo (el `switch -c` conserva los cambios sin commit). No uses `stash`, `reset` ni `checkout --`.
   - Lo que hay: `src/lib/gas/flujo.ts`, `src/lib/sanitario/flujo.ts`, `useFlujoGas/Sanitario/Termico`, `src/components/engineering/{gas,sanitario,thermal}/flujo/*`, `gasFlujo.test.ts`, `sanitarioFlujo.test.ts` y cambios en las páginas de gas y sanitario y en las tres memorias. Revísalo contra este prompt: los cascarones de Gas (~890 líneas) y Sanitario (~1.000) son más delgados que Eléctrico (~1.320 + lógica + hook) y **no tienen todavía nada de lo que piden 0.B y 0.C**.
   - **Térmico salió del alcance (0.D):** no hagas commit de `src/components/engineering/thermal/flujo/` ni de `useFlujoTermico.ts`; muévelos a `docs/archivo/descartado-termico/` y revierte solo la línea que agregaste en `MemoriaTermica.tsx`.
   - En la raíz hay archivos sueltos de sesiones anteriores (`*.patch`, `aplicar-*.mjs`): no los apliques ni los borres; muévelos a `docs/archivo/parches-antiguos/` y anótalo en el informe.
   - **0.B (Eléctrico) tampoco está hecho en el código:** existe el motor de pliegos RIC, pero no el cuadro del Anexo 18.4, ni el unilineal, ni la caída acumulada al 5 %, ni la excepción de tierra con neutralización, ni los cómputos, ni la memoria renumerada a §6.2. Hazlo antes que 0.C: es la plantilla.
0. **Deudas del piloto:**
   - `useEstadoHerramienta`: sin Firebase, `cargando` queda en `true` para siempre. Corrígelo con prueba.
   - Eléctrico revisado a 375 px.
   - PDF de Alimentador y Puesta a Tierra (jsPDF; usados sueltos imprimen «Proyecto {ID}», «DEMO» y «N/A»): pásalos a `@react-pdf` con los datos comunes.
0.B. **Mejora del módulo Eléctrico con la maqueta de referencia del dueño — ya cotejada contra los 19 pliegos RIC y el Decreto 8/2019 que el dueño entregó.**
   - El dueño subió `claude/referencia-mockup-electrico.html` (guárdala también en `docs/archivo/referencia-mockup-electrico.html`): es una **maqueta estática en HTML/JS vainilla**, no código para copiar — no importes su JavaScript ni su CSS tal cual. Es una referencia de diseño y de lógica de cálculo que debes **reimplementar en React/TypeScript** dentro de la arquitectura ya existente (`useFlujoElectrico`, `src/components/engineering/electrico/flujo/*`, `src/lib/electrico/`), porque Eléctrico es la plantilla de las demás especialidades y lo que mejores aquí sube el estándar de los puntos 1 a 4 de esta oleada.
   - **Qué portar, concretamente:**
     a. **Cuadro de cargas oficial, Anexo 18.4 (figuras 18.4.1 a 18.4.5):** hoy el cuadro se muestra como lista; la maqueta lo presenta además como las tablas oficiales (alumbrado, fuerza, calefacción, resumen y alimentadores) con las columnas del anexo. Agrega esta vista (alternable con la lista actual) a la pantalla de cálculo y al PDF de memoria.
     b. **Esquema unilineal automático (RIC 18 §6.3.15):** función pura que dibuja un SVG del T.D.A. a partir del estado de circuitos. No existe hoy; agrégalo en `src/lib/electrico/` con pruebas, y muéstralo en Revisión y en la memoria/PDF.
     c. **Memoria explicativa** — amplía `ElectricalMemoGenerator.ts`/`MemoriaElectrica.tsx` en vez de crear un generador paralelo, con portada, código de documento, índice y bloque de firmas como en la maqueta, pero con las secciones **renumeradas a los numerales reales del RIC 18 §6.2** (ver corrección más abajo, la maqueta los numeró a su manera).
     d. **Cómputos métricos automáticos** (disyuntores por amperaje, metros de conductor por sección, metros de ducto por diámetro) sumados desde los circuitos reales — hoy no existe; impléntalo como función pura con pruebas. Correspon al numeral **RIC 18 §6.2.5 «Cubicación de materiales»**.
     e. **Generación automática de circuitos por superficie** (`autoGenCircuits`) y **completar campos faltantes** (`autoFillMissing`): funciones puras y editables; deja siempre visible que el dato fue autogenerado.
   - **Ya cotejado contra los pliegos — puedes usarlo y citarlo directamente, sin «verificar»:**
     - Factor de demanda de alumbrado de la maqueta (primeros 3 kW al 100 %; 3 a 120 kW al 35 %; sobre 120 kW al 25 %) **coincide exactamente** con la Tabla N°3.1 del RIC 03, fila «Casa habitación». Cítala así.
     - Secciones mínimas (iluminación 1,5 mm²; enchufes, mixtos y subalimentadores 2,5 mm²; alimentadores 4 mm²) **coinciden exactamente** con RIC 04 §5.4.
     - El ΔV ≤ 3 % que la maqueta exige en cada circuito final tiene respaldo: RIC 10 §5.1.5.2 remite al punto 5.1.3 del RIC 03, que fija ese 3 % para el tramo. **Pero falta un cálculo**: RIC 03 §5.1.3 exige además que la caída de tensión **total, alimentador + circuito, en el punto más desfavorable, no supere el 5 %** — la maqueta nunca suma la caída del alimentador a la del circuito. Agrega esa verificación acumulada.
     - La tabla disyuntor→sección de la maqueta corresponde a la Tabla N°4.4 del RIC 04, **Método de instalación A1** (el más conservador, 70 °C) — verificado punto por punto (6→1,5; 10→1,5; 16→2,5; 20→4; 25→6; 32→10; 40→10; 50→16; 63→25 mm², todos con margen positivo en A1). Cítalo así en el código y en la prueba.
     - Límite de tierra de servicio 20 Ω: RIC 06 §6.1. Excepción para P ≤ 10 kW: RIC 06 §6.2.1 — **pero esa excepción exige además** que la instalación use «esquema de conexión a tierra de neutralización» y tenga un interruptor general de corte omnipolar que corte todos los conductores activos incluido el neutro en todos los alimentadores; la maqueta solo valida la potencia. Agrega esas dos condiciones a la verificación antes de aceptar la excepción.
     - Memoria obligatoria si P > 10 kW: RIC 18 §6.2.1.1, exacto. (También es obligatoria para edificios/conjuntos habitacionales sin importar la potencia —§6.2.1.2—, para locales de reunión de personas y ambientes explosivos —§6.2.1.3— y para empalmes de media tensión —§6.2.1.4—; la maqueta solo mira la potencia, agrega los otros tres criterios.)
     - Coordenadas geográficas en la primera lámina: RIC 18 §6.3.5 (acepta UTM o WGS84, no solo WGS84).
     - Diagrama unilineal obligatorio con el detalle completo: RIC 18 §6.3.15, exacto.
     - Informe de imágenes obligatorio solo cuando aplica la memoria: RIC 18 §6.4.1, exacto.
   - **Corrige estas citas antes de fusionar — la maqueta las numeró mal o las simplificó:**
     - La maqueta cita «RIC 10 §5.2.1.b» y «§5.2.1.d»; el pliego real no tiene ese «.1»: es **RIC 10 §5.2, letra b)** (mínimo 2 circuitos si la vivienda tiene <30 m², 3 si tiene ≥30 m²) y **§5.2, letra d)** (circuito exclusivo cocina/lavadero ≥16 A). Corrige la cita en el código y en los mensajes al usuario.
     - La maqueta llama a su estructura de memoria «RIC 18 §6.1.1»; ese numeral en realidad son **las 4 partes del proyecto completo** (memoria explicativa, planos, informe de verificación inicial, informe de imágenes), no el contenido de la memoria. El contenido obligatorio de la memoria está en **RIC 18 §6.2**: §6.2.2 descripción de la obra, §6.2.3 cálculos justificativos (con el detalle de §6.2.3.2.1 a .7, y si la potencia declarada supera 20 kW o el empalme es en media tensión, agrega además §6.2.3.2.8: estudio de coordinación y selectividad de protecciones, cálculos de iluminación, y diseño de puesta a tierra con registro de mediciones), §6.2.4 especificaciones técnicas, §6.2.5 cubicación de materiales y §6.2.6 informe de verificación inicial. Reorganiza las secciones de la memoria con esta numeración real, no con la propia de la maqueta.
     - El informe de imágenes de la maqueta usa 7 categorías; el pliego real (RIC 18 §6.4.2.1 a §6.4.2.13) tiene hasta 13, varias condicionales: tablero de banco de condensadores (§6.4.2.4), tablero de transferencia automática (§6.4.2.5) y sistema de respaldo de energía (§6.4.2.13). Usa las 7 de la maqueta como base para vivienda/local simple, y agrega las condicionales solo cuando el proyecto declare esos sistemas.
   - **Queda «verificar», no lo fijes como constante del motor sin más fuente:**
     - ρ (resistividad del cobre) = 0,0225 Ω·mm²/m: no aparece citada en los pliegos RIC 03/04/06/10/18 que el dueño entregó. Si ya está igual en el motor actual (`estadoVerificacionRIC.ts`) y tiene otra fuente citada ahí (NCh, temperatura de servicio supuesta), mantenla con esa fuente; si no, márcala «verificar» con la fuente pendiente.
     - Diámetros de ducto (`DUCT`) por sección: no encontrado en estos pliegos; cotéjalo contra el fabricante/norma de canalizaciones ya citada en el motor actual, o déjalo «verificar».
   - **Densidad visual:** la maqueta usa una franja de 4 indicadores siempre visibles (potencia instalada, demanda máxima, circuitos, estado de licencia) y una barra de pasos con íconos de estado; llévalo con las variables CSS y componentes `src/components/b2b/` ya existentes, sin colores hex nuevos ni librerías nuevas.
   - Mantén la aclaración de alcance de la maqueta: este módulo no genera el ZIP del e-Declarador de la SEC; memoria, planos DWG e informe fotográfico se adjuntan por separado en la plataforma.
   - **Pruebas:** agrega como caso manual trazable el ejemplo de la maqueta (vivienda 72 m², 4 circuitos: alumbrado 800 W/18 m, enchufes 1750 W/16 m, enchufes cocina 1500 W/10 m, bomba de agua 1500 W/14 m), más un caso que fuerce la caída de tensión acumulada alimentador+circuito sobre 5 % y uno que pruebe la excepción de tierra ≤10 kW con y sin esquema de neutralización, además de los casos de borde ya exigidos. Captura a 375 y 1440 px de las vistas nuevas en `docs/archivo/capturas-ingenieria-guiada/`.
0.C. **Gas y Sanitario al mismo nivel que Eléctrico — cotejados contra la fuente, con lo que hay que portar, corregir y dejar «verificar».**
   - Guarda las fuentes en `docs/archivo/` (`referencia-mockup-gas.html`, `RIDAA-decreto50.pdf`, `RIDAA-anexos.pdf`) y trátalas como en 0.B: referencia, no código ni texto para copiar.
   - **Regla común a las tres especialidades — portar de gascalc.html:** su bloque «Trazabilidad normativa: qué está verificado y qué no» es la mejor idea de las dos maquetas. Cada especialidad termina su Revisión con ese bloque: artículos cotejados (con numeral), tablas o cifras pendientes (con la fuente que falta) y un resultado global que **nunca dice «cumple» si algún dato que lo decide está pendiente**. Hazlo un componente común en `src/components/engineering/flujo/` y úsalo también en Eléctrico.
   - **SANITARIO** — no hay maqueta del dueño; la referencia es el motor que ya existe en `src/lib/sanitario/ridaa/`, cotejado ahora contra `RIDAA-decreto50.pdf` y `RIDAA-anexos.pdf`.
     - **Ya cotejado, exacto contra el texto o la imagen oficial — cítalo tal cual:**
       - Anexo N°3, gasto instalado (las 17 filas de `ANEXO_3_GASTO_INSTALADO`, incluidas las de «especificaciones del fabricante»).
       - Anexo N°5, UEH y diámetro mínimo de descarga por clase (todas las filas, incluida pileta con botagua 50 mm/3 UEH) y las notas de clase 1, 2 y 3.
       - Tabla de medidores del Art. 52 c.b: 13/19/25/38 mm ↔ 3/5/7/20 m³/día ↔ 50/80/117/333 L/min; sobre 38 mm, ficha del fabricante.
       - Art. 52 b.b: Q.M.P. = 1,7391 · QI^0,6891 (L/min), solo ramales con grifería corriente; con válvulas automáticas rige el fabricante (b.c) y en instalaciones mixtas el QMP total es la suma de los QMP independientes (b.c).
       - Art. 52 c.a: pérdida en el medidor K = 0,036 · (QMP/C)² [m], **solo** medidores de transmisión mecánica ≤ 38 mm; otra expresión debe justificarla el proyectista.
       - Art. 52 d.a: 2,5 m/s exterior y distribución principal, 2,0 m/s red interior; 7 m.c.a. en el artefacto más desfavorable con medios mecánicos. Art. 52 f: 14 m.c.a. tras la llave de paso, con remisión a NCh 2485.
       - Anexo 6-B, fila secundaria de 50 mm «6 / 21 / 23 / 26»: está así impresa en el original; el motor la marca dudosa y usa 6 en toda la fila. Correcto y conservador, no lo cambies.
       - Anexo 10-B, coeficientes de aguas lluvias 0,9/1,30 (techos y pavimentos), 0,3/0,45 (terreno natural) y 0,2/0,30 (jardines), Zona I Arica–Maule y Zona II Maule al sur: exactos. **Ojo:** 1,30 es mayor que 1 y está bien — no es un coeficiente de escurrimiento puro sino el factor con que se entra al gráfico del anexo. Renombra `COEF_ESCURRIMIENTO` a `FACTOR_SUPERFICIE_ANEXO_10B` con ese comentario, para que nadie lo «corrija» a ≤ 1.
     - **Qué portar a la interfaz (equivalente al Anexo 18.4 de Eléctrico):** el **cuadro de cálculo por tramos que exige el Art. 52 b.e**, con las columnas del propio reglamento: tramo, longitud real y equivalente, gasto instalado y probable, diámetro, velocidad, pérdida unitaria, pérdida en el tramo, pérdida acumulada, cota piezométrica, cota de terreno y presión en el artefacto. Vista alternable con la actual, en Cálculo y en el PDF de la memoria.
     - **Corrige antes de fusionar:**
       - `qmpRIDAA` usa QMP = ΣQI con 1 o 2 artefactos y cita una «excepción de NCh 2485» que nadie ha visto (no tenemos esa norma). La base que sí está en el texto es el **Art. 52 b.d**: se puede usar un **gasto de diseño** distinto del QMP; su mínimo lo justifica el proyectista y su máximo es el gasto instalado, **que debe aceptar en forma expresa el prestador y quedar anotado en el plano**. Separa en el resultado «QMP (Art. 52 b.b)» de «gasto de diseño adoptado (Art. 52 b.d)»; el piso de «los dos artefactos mayores» también es gasto de diseño, no QMP. Cuando el gasto de diseño difiera del QMP, la memoria muestra la justificación, y si es igual al gasto instalado aparece el pendiente «aceptación expresa del prestador — anotar en el plano».
       - `P_MIN_ARTEFACTO_MATRIZ_MCA = 4` no tiene fuente: el propio comentario dice que es «el valor que ya usaba el código», y en el Art. 52 d.a la cifra está en blanco en el texto oficial. Asegúrate con una prueba de que **ningún camino de cálculo usa ese 4 para decidir cumple / no cumple**: es solo INFO «verificar — cifra en blanco en el Art. 52 d.a; depende de NCh 2485».
       - Pérdida de carga en tuberías: el Art. 52 d.a la deja a «fórmulas» elegidas por el proyectista. La fórmula que use el motor se muestra en la memoria con su nombre como **elección del proyectista**, nunca como «fórmula RIDAA».
     - **Pruebas trazables:**
       - Vivienda clase 1 con inodoro, lavatorio, baño lluvia, lavaplatos y lavadero: QI fría = 10 + 8 + 10 + 12 + 15 = 55 L/min → QMP = 1,7391 · 55^0,6891 = 27,52 L/min → medidor 13 mm por QMP (≤ 50) → K = 0,036 · (27,52/3)² = 3,03 m.
       - El ejemplo impreso en el propio Anexo 10-B: 1.000 m² de jardín + 200 m² de techo → Zona I 380 m² y Zona II 560 m², ambos en 100 mm (la pendiente que da el gráfico confírmala contra la imagen del anexo antes de fijarla en la prueba).
       - Uno con 2 artefactos que muestre el pendiente de aceptación del prestador.
   - **GAS** — referencia `gascalc.html`; el motor ya existe en `src/lib/gas/ds66/` y es **más prudente que la maqueta**: no lo reemplaces por ella.
     - **Estado de la fuente, para no prometer lo imposible:** el texto del DS 66 de la BCN trae los artículos, pero **no** las tablas ni las fórmulas: V, VII, VIII, IX, XI, XVI, XVII, XVIII y XIX y las fórmulas f.1, f.2, f.6 y f.7 aparecen como «ver Diario Oficial de 19-07-2007» (págs. 37-38 para las de GLP). Lo dicen la propia maqueta, `glpTablasTranscritas.ts` y el texto que pegó el dueño. Por eso:
       - **los artículos** se cotejan con el DS 66 cuando el dueño lo suba como archivo (ver «Acciones del dueño»); gascalc.html declara cotejados 10.98.2, 49.1.4, 62.5, 63.3.3–63.3.5, 64.1–64.4, 65.1–65.5, 66.1–66.3 y 67 — se re-cotejan uno por uno cuando el archivo llegue;
       - **las tablas** solo se pueden cotejar con las páginas del Diario Oficial; hasta entonces `TABLAS_GLP_CONTRASTADAS` sigue en `false` y todo resultado que dependa de ellas es «estimación de referencia», nunca «cumple».
     - **Lo que el motor del repo ya hace bien y la maqueta no — consérvalo:** no recorta el resultado a 12 cilindros; la temperatura de una comuna que no está en la tabla devuelve `null` («verificar zona»), en vez del 5 °C silencioso de la maqueta; gabinete obligatorio con más de 2 cilindros **o** con tránsito de público (66.1) — la maqueta se contradice (dice > 2 en una pantalla y > 4 en el resumen); velocidad de 40 m/s y corrección por altura (> 10 m, compensable hasta 3,24 kPa) citadas a 45.2.9 d y e.2 con su alcance real.
     - **Qué portar a la interfaz:**
       a. **Los dos métodos de cálculo de cilindros, lado a lado:** vaporización (PIT / Rv de Tabla XVIII, entero superior × 2 uso + reserva) y consumo diario (CMD de Tabla XVII × 0,032, entero superior × 2); se adopta el mayor y se dice cuál dominó. Cada método lleva dentro del resultado la marca «tabla no contrastada con el Diario Oficial».
       b. **Ubicación por tipo** (patio interior, recinto interior, techo, prohibidas) como lista de chequeo con su artículo (64.x), usando las reglas que ya están en `glpDimensionamiento.ts`.
       c. **Tabla XIX con la fila resaltada** según el número de cilindros calculado, más las notas (a) a (e) y las reglas 65.2 a 65.5.
       d. **Esquema SVG del equipo** (regulador a 1,10–1,30 m del radier, válvula de corte general, te de prueba a 1 m), como función pura con prueba; cita el numeral que ya tenga el motor para cada medida, o «verificar» si no lo tiene.
       e. **Tabla de tramos con tramo crítico**, junto al isométrico (punto 1).
     - **Corrige — errores de la maqueta que no deben entrar:**
       - **La pérdida de presión acumulada suma todos los tramos, incluidas las ramas en paralelo.** En la red de ejemplo (tramos 1→2, 2→3, 2→4, 4→5, 4→6, 6→7) suma los seis, cuando lo correcto es acumular **por recorrido** desde el punto de abastecimiento hasta cada artefacto y controlar el más desfavorable. Revisa que el cálculo Renouard de `MemoriaGas` lo haga por recorrido; si no, corrígelo con prueba y anótalo en el informe como error de motor.
       - Muestra velocidad y corrección por altura como criterios aunque nunca las calcula. En ObraPro, o se calculan (con `presion.ts`) o no se muestran.
       - Mezcla «estanque» con «cilindro de 45 kg» y solo admite 15 y 45 kg, aunque el decreto define cilindros tipo 5, 11, 15 y 45 y los estanques son otro equipo. Usa los términos del decreto; con estanque no hay conteo automático: se registran los datos y queda «verificar».
       - Su fórmula de pérdida (`P = 0,0017621 · K · (Δp/L)^0,5 · D^2,5`) y sus criterios de 25 Pa por tramo y 150 Pa en total no están en el texto del decreto (f.1, f.2 y la Tabla VIII están en el Diario Oficial). No los agregues como segundo método: el motor sigue con Renouard, rotulado «fórmula de uso habitual; el DS 66 remite a f.1/f.2», y la admisibilidad queda «verificar» (como ya dice `src/lib/gas/flujo.ts`).
     - **Prueba trazable con el caso por defecto de la maqueta** (rotulada «estimación de referencia, tablas no contrastadas»): El Bosque (5 °C según la tabla transcrita), 68 m² → nivel Medio; cocina 9,3 + calefón 13 L/min 30 + estufa mural chica 3,5 = 42,8 kW; intermitente, cilindro 45 kg. Vaporización: Rv 37 → 42,8/37 = 1,16 → 2 → **4**. Consumo diario: CMD 26,7 kW/día × 0,032 = 0,85 → 1 → 2. Se adoptan **4 cilindros**, gabinete obligatorio (66.1), fila 2–4 de la Tabla XIX (aberturas 2 m; conductores < 380 V 0,3 m y ≥ 380 V 2 m; cámaras 1 m; chispas 2 m). Agrega además la red ramificada de arriba para la pérdida por recorrido, y una comuna fuera de la tabla que dé «verificar zona».
0.D. **Decisión de alcance de especialidades — pedida por el dueño («¿qué especialidad sí tiene que ir? Las otras las quitamos si no son necesarias, la idea es que tenga coherencia»).**
   - **Quedan con verificación real, cotejada artículo por artículo contra la fuente oficial, con «cumple / no cumple / verificar» que el dueño puede mostrar a la SEC, a la ITO o al mandante:** Eléctrico (RIC 01 a 19 + Decreto 8/2019, cotejado en 0.B) y Sanitario (RIDAA, Decreto 50 MOP + Anexos, cotejado en 0.C). **Gas se suma a este grupo** en cuanto el texto del DS 66/2007 quede guardado como archivo del proyecto (ver «Acción del dueño» más abajo: el texto se pegó dos veces en el chat y las dos veces se perdió al compactarse la conversación — hace falta subirlo como adjunto). Mientras tanto Gas sigue con el motor actual y gascalc.html como referencia, sin citar nada como «DS66» que no se haya cotejado. Aun con el texto, las tablas de GLP seguirán «estimación de referencia» hasta tener las páginas del Diario Oficial (ver 0.C).
   - **Estructural (el cálculo) sale del alcance — decisión del dueño, revisada con él directamente.** A diferencia de Gas, Sanitario y Eléctrico —instalaciones interiores que ejecuta y declara gente del propio ciclo de obra—, el cálculo sísmico y el diseño estructural los hace un ingeniero civil con su propio software especializado (ETABS, SAP2000, CYPECAD y similares) y entrega una memoria firmada; ObraPro no genera ese cálculo, lo recibe. Un «predimensionamiento de referencia» dentro de la app, con la advertencia de que no es el cálculo real, no lo usaría ni el ingeniero (tiene su herramienta) ni la constructora (no puede apoyarse en una estimación sin cotejar): es complejidad sin un problema real detrás. Por eso:
     - **No se construye** `motor-nch433-2026` como motor de cálculo ni un paso de «Captura/Cálculo/Revisión» para Estructural. Si ya existe código de `motor-nch433-2026`, no lo borres de golpe: documenta en el informe que queda sin usar y por qué, y bórralo en una oleada posterior si nadie lo reclama.
     - **Lo que ObraPro sí necesita de Estructural** ya está cubierto en otras oleadas, no aquí: recibir la memoria y los planos estructurales firmados como documento (repositorio de la Oleada 10, punto 6) y seguir el permiso de edificación en DOM (Oleada 9B, punto 4). Confirma ahí que el tipo de documento «memoria estructural» está contemplado.
     - **Terreno se mantiene como especialidad propia, separada de Estructural**, porque no es un cálculo de ingeniería sino el registro del dato oficial de un estudio de mecánica de suelos (tensión admisible, tipo de suelo sísmico) que la constructora necesita para presupuestar fundaciones y excavación — no inventa ni calcula una norma, solo la transcribe con su fuente (nombre del informe, fecha, laboratorio).
   - **Térmico sale del alcance de la versión 1.0.** A diferencia de las otras tres especialidades, no hay maqueta de referencia del dueño ni texto oficial (OGUC Título 4 Capítulo 4, NCh 1079 de zonificación, NCh 853 de transmitancia térmica): no hay nada contra qué cotejar, y el propio motor actual ya admite que usa «un U máximo único» sin más respaldo que ese mismo motor. Mantener una pantalla con cifras que no se pueden verificar no es coherencia, es la apariencia de una especialidad completa que no lo es.
     - Retira `flujo-termico` del índice de ingeniería (punto 5) y de la navegación: no aparece como especialidad disponible para ningún proyecto nuevo.
     - **No borres datos:** los estados antiguos (`termico-proyecto`, `memoria-termico`) y cualquier `flujo-termico` ya guardado en Firestore se conservan tal cual, solo sin enlace ni entrada de menú, por si el dueño retoma esto más adelante.
     - Dependencias que mencionan Térmico en oleadas posteriores (p. ej. el envolvente dentro de un resumen de proyecto) se ajustan para no asumir que la especialidad existe.
   - Esto no es borrar trabajo hecho: es dejar de presentar como terminado o verificado algo que hoy no se puede cotejar contra una fuente oficial. Si el dueño trae las normas que faltan, Térmico y el cotejo completo de Estructural vuelven a entrar con el mismo criterio que Gas.
1. **Gas:**
   - **Tipo:** GN de red, GLP con cilindros o GLP con estanque; vivienda o local.
   - **Artefactos:** potencia de placa y tipo A/B/C con su ventilación.
   - **Trazado:** tabla de tramos con el isométrico al lado (abajo si no cabe, nunca superpuesto).
   - **Cálculo:** con el motor actual, más `DimensionamientoGLP` con «estimativo» dentro del resultado. **Retira la tarjeta «Batería / Estanque GLP»**: el método DS 66 es el único.
   - **Revisión:** `VerificacionDS66`.
   - **Documentos:** PDF con la sección 6B de GLP.
   - **Estructura:** parte `MemoriaGas.tsx` (~1.900 líneas) y quita el banner permanente de «fase de validación».
2. **Sanitario:**
   - **Tipo:** vivienda o edificio; red pública o fuente o solución particular. Lo no cubierto se dice en una línea y no se muestra.
   - **Datos:** factibilidad de la empresa sanitaria. Lo que falte queda «verificar».
   - **Artefactos por recinto:** con las tablas de `src/lib/sanitario/ridaa/`.
   - **Redes:** agua potable (fría y caliente) y alcantarillado (colectores, descargas, ventilación y cámaras).
   - **Cálculo:** QMP, medidor, diámetros, presión en el artefacto más desfavorable (con «verificar» mientras `P_MIN_ARTEFACTO_MATRIZ_MCA` no esté confirmada), capacidades y pendientes.
   - **Revisión:** `VerificacionRIDAA`.
   - **Estructura:** parte `MemoriaSanitaria.tsx`.
3. **Térmico: retirado del alcance de la 1.0 — ver decisión 0.D.** No construyas ni migres pantalla nueva para esta especialidad en esta oleada; solo retírala del índice (punto 5) y de la navegación, sin tocar los datos antiguos guardados en Firestore.
4. **Terreno — queda; el cálculo de Estructural sale (ver 0.D).**
   - **Terreno** como especialidad propia: registro del estudio de mecánica de suelos (tensión admisible, tipo de suelo sísmico, laboratorio y fecha del informe) y topografía opcional. Es dato declarado con su fuente, no un cálculo.
   - **Estructural (cálculo, `motor-nch433-2026`, predimensionamiento de losa/viga/pilar/zapata, cualquier `VerificacionNCh433`): no se construye.** La memoria estructural real entra como documento firmado (Oleada 10, repositorio) y su trámite se sigue en el expediente DOM (Oleada 9B).
   - **Estructura:** si la página de ~1.000 líneas mezclaba Terreno con el cálculo estructural, divídela dejando solo Terreno como pantalla propia; lo que era la parte de cálculo estructural se retira junto con sus enlaces.
5. **Índice de ingeniería:**
   - solo las especialidades que el proyecto usa, cada una con estado, paso donde quedó, «Continuar» y pendientes;
   - **Térmico no aparece como opción** para ningún proyecto nuevo (retirado, ver 0.D); si un proyecto antiguo ya tenía `flujo-termico` guardado, muéstralo de solo lectura con el aviso «Especialidad fuera de uso, dato conservado» y sin «Continuar»;
   - **Estructural (el cálculo) tampoco aparece como opción**; si un proyecto antiguo tiene `estructural`/`memoria-estructural` guardado, mismo tratamiento de solo lectura que Térmico. **Terreno sí aparece**, como especialidad normal;
   - un dato de otra especialidad se muestra como «tomado de Terreno» (o la que corresponda), con enlace;
   - fuera de la navegación `estructural/matricial`, `bim` y toda maqueta con `EstadoNoDisponible`.
6. **Pruebas:**
   - E2E en `e2e/ingenieria-guiada/`: un recorrido por especialidad que termina en un PDF sin «DEMO», «N/A» ni id;
   - capturas a 375 y 1440 px en `docs/archivo/capturas-ingenieria-guiada/`.

## OLEADA 4 — Interior del proyecto y tablero de control (rama `feat/interior-proyecto`)

1. **Navegación:** reordena las ~50 subpantallas de `proyectos/[id]/` en 6 grupos fijos: Resumen · Presupuesto · Programación · Compras · Ejecución · Finanzas, más Ingeniería.
   - Una sola navegación interna (pestañas en escritorio, menú en celular), configurada en `src/config/`.
   - Las URL no cambian; lo que sobre, redirige.
2. **Resumen del proyecto** como tablero real:
   - avance físico (partes y avance por partida) vs. financiero (EDP y costos) vs. programado (línea base);
   - margen proyectado y próximos hitos;
   - alertas: OC atrasadas, vencimientos de RR.HH., garantías, permisos DOM y pendientes de ingeniería.
   Cada cifra sale de su servicio dueño. Si falta la línea base o el presupuesto, lo dice y enlaza.
3. **Fuera** las maquetas, «próximamente» y `EstadoNoDisponible` del interior del proyecto.
4. **Pruebas:** unitarias de las cifras y E2E de los grupos a 375 y 1440 px.

## OLEADA 4B — Presupuesto de punta a punta (rama `feat/presupuesto`)

Es el corazón del ERP: de aquí salen compras, EDP, programación y control.

1. **Ciclo único sin reescribir datos:** cubicación (`proyectos/[id]/cubicacion`, `proyectos/cubicaciones`, motor `cubicacionEngine.ts` sin cambiar constantes) → partidas → APU (`apu/`, `apus/`, `catalogo/`, `proyectos/[id]/presupuesto/apu`) → itemizado → pie de presupuesto (gastos generales, utilidad e IVA) → presupuesto general.
   - La cantidad cubicada alimenta la partida.
   - El APU alimenta el precio unitario.
   - Un cambio en un APU muestra qué partidas y qué proyectos afecta, antes de aplicarlo.
2. **Importar** (`presupuesto/importar`): Excel con validación de columnas y vista previa con errores por fila.
3. **Exportar** Excel y PDF de marca del itemizado y del presupuesto completo.
4. **Versiones del presupuesto:** oferta, contrato y modificaciones aprobadas. El presupuesto de contrato queda congelado como base de EDP y de control. Las modificaciones (aumentos y disminuciones de obra) quedan con su respaldo.
5. **Estudio de propuesta** (`proyectos/estudio`): el mismo presupuesto sirve para licitar y, si se adjudica, pasa a contrato sin reescribirse.
6. **Pruebas:** unitarias de totales, pie de presupuesto y propagación de un APU; E2E cubicación → APU → itemizado → PDF.

## OLEADA 5 — Compras de obra (rama `feat/compras-obra`)

Ciclo único: **partida → solicitud de materiales → solicitud de cotización a N proveedores → cuadro comparativo → adjudicación → OC → recepción con guía de despacho → factura del proveedor → cruce de 3 vías → aprobación de pago → CxP**.

1. **Cotización sin cuenta para el proveedor:** enlace firmado con vencimiento, solo para esa cotización, con límite de intentos y sin acceso a otro dato.
2. **Cuadro comparativo:** por ítem y total. La adjudicación queda con su motivo.
3. **OC:** con correlativo por organización. **Desviación en tiempo real** contra la partida y alerta con umbral configurable.
4. **Recepción:** parcial o total, con diferencias.
5. **Facturas recibidas:** importadas desde el proveedor DTE si lo permite; si no, a mano con folio y RUT. El cruce usa `threeWayMatch.ts`.
6. **Radar de precios propio:** precio histórico por insumo desde las OC, visible al armar un APU.
7. **Pruebas:** unitarias y E2E del ciclo completo con el proyecto sembrado.

## OLEADA 6 — Cobranza y finanzas con DTE (rama `feat/finanzas-dte`)

1. **EDP → factura electrónica (33/34) vía OpenFactura.**
   - Valida contra el sandbox lo marcado «no verificado» en `proveedores/openfactura.ts` y documenta cada resultado ahí.
   - Sin credencial de prueba del dueño, deja todo listo con el proveedor simulado y anótalo en «Acciones del usuario». No te detengas por eso.
2. **Notas de crédito y débito (61/56)** con referencia. **Guía de despacho (52)** solo si el proveedor la soporta; si no, «no disponible con este proveedor».
3. **Retenciones de EDP** y devolución al cierre. **Boletas de garantía** con vencimiento y alerta.
4. **CxC y CxP** con antigüedad de saldos. **Conciliación bancaria** por cartola CSV, con el formato documentado por banco.
5. **Flujo de caja** proyectado vs. real, por obra y consolidado.
6. **F29 y libros** desde los documentos reales, con tasas por vigencia; lo no cotejado queda «verificar».
7. **Pruebas:** unitarias y E2E de EDP → factura con el proveedor simulado.

## OLEADA 7 — RR.HH. y trámites legales (rama `feat/rrhh-tramites`)

Haz los puntos 1 y 2 antes que el resto: cambian el imponible, y Previred, LRE y finiquito dependen de él.

1. **Tratos y bonos de producción → liquidación.**
   - Lo ganado y validado (`tratoProduccion.ts`) entra como haber imponible y tributable, con su partida.
   - Sin doble conteo con la imputación de asistencia (`costoManoObra.ts`); con una prueba que lo demuestre.
2. **Semana corrida** (art. 45 del Código del Trabajo; Ley 20.281; Dictamen DT 0110/001 del 08-01-2009). Hoy no existe.
   - **Quién tiene derecho:**
     - trabajadores remunerados exclusivamente por día (sueldo diario, tratos, comisiones u otra remuneración variable);
     - trabajadores con sueldo mensual más remuneración variable, en cuyo caso se calcula **solo sobre la parte variable**.
   - **Qué entra:** las remuneraciones variables de devengo diario.
     - Cada concepto de haber lleva la marca «afecto a semana corrida».
     - Lo excluido por la DT o la jurisprudencia, con la fuente citada.
     - Lo dudoso queda «verificar» y se le muestra a RR.HH. En sept. 2026 la Corte de Valdivia confirmó una multa de 40 UTM por excluir un bono de producción.
   - **Cálculo:** función pura `calcularSemanaCorrida` en `src/lib/domain/hr/`, con método mensual del dictamen:
     - (variable devengado en el mes) ÷ (días que el trabajador **debió** laborar según su jornada, con la distribución de la Ley 21.561 por vigencia) × (domingos y festivos del período);
     - festivos desde el calendario legal por año, con fuente; si falta el año, «verificar»;
     - inasistencias, licencias y días no trabajados solo según dictámenes DT citados; lo demás, «verificar».
   - **Salida:** imponible y tributable, como línea propia en la liquidación, en la columna o código del LRE que indique el suplemento oficial (cotéjalo) y en el imponible de Previred.
   - **Finiquito y feriado:** revisa con la fuente si el promedio de variables debe incluirla y documenta la decisión.
   - **Ficha del trabajador:** marca «remuneración variable sujeta a semana corrida», sugerida si tiene tratos o bonos.
   - **Pruebas con ejemplos manuales:**
     - solo trato;
     - sueldo más trato;
     - mes con festivo;
     - jornada de 5 y de 6 días;
     - mes de 4 y de 5 domingos;
     - sin variable (resultado 0).
3. **Previred.** Coteja las 105 columnas, una por una, contra el layout oficial vigente («Formato largo variable por separador» y «Formato largo fijo por posición», en previred.com). Cada diferencia se corrige con una prueba que cite la columna.
4. **LRE.** Coteja `lreService.ts` y `lreArchivo.ts` contra la plantilla y el suplemento vigentes de Mi DT (dt.gob.cl), con el mismo criterio.
5. **Ciclo laboral, con PDF de marca y correo al trabajador:**
   - contrato y anexos;
   - asistencia con la jornada de la Ley 21.561 por vigencia;
   - liquidación;
   - finiquito con carta de aviso;
   - vacaciones;
   - certificados.
6. **Portal del trabajador:** documentos descargables (requiere el bucket de Storage del dueño), marcaje y solicitudes. E2E con un trabajador de prueba.
7. **Costo de mano de obra por obra,** desde las liquidaciones reales (incluida la semana corrida), alimentando Finanzas y el tablero del proyecto.

## OLEADA 8 — Licitaciones públicas y CRM (rama `feat/licitaciones-crm`)

1. **Perfil de la empresa** (rubros, regiones, montos, mandantes preferidos) → oportunidades filtradas desde la sincronización de Mercado Público existente → alertas diarias por correo.
2. **Ficha de la licitación:**
   - bases analizadas, con cada cita verificada en el servidor y «No verificada» siempre visible;
   - fechas clave en calendario;
   - garantías, visita a terreno y preguntas.
3. **Embudo:** en estudio / postulada / adjudicada / perdida. **«Adjudicada» crea el proyecto** con mandante, monto, plazo y el presupuesto del estudio, sin reescribir nada.
4. **Histórico de adjudicaciones y precios de la competencia,** solo con datos públicos ya sincronizados.
5. **CRM:** clientes, contactos, cotizaciones y propuestas en el mismo embudo. Una sola ficha de cliente y mandante.
6. **Pruebas:** filtros, paso de adjudicada a proyecto y E2E del embudo.

## OLEADA 9 — Programación y control de avance (rama `feat/programacion`)

1. **Gantt real conectado a las partidas:** dependencias y recursos. Ruta crítica con `src/lib/engines/motor-gantt.ts`, sin cambiar su cálculo.
2. **Línea base congelada** vs. programa actual vs. avance real. Curva S física y financiera, y SPI.
3. **`revisarCronograma(cronograma, calendario, fechaCorte)`,** función pura:
   - actividades en domingos o feriados de Chile (tabla por año con fuente legal; año no cargado → «verificar»);
   - picos de avance o dotación con umbrales configurables, declarados como criterio de planificación;
   - secuencias imposibles, ciclos, actividades abiertas, duraciones ≤ 0 y fechas fuera de plazo;
   - holguras.
   Pantalla y PDF.
4. **Lookahead y plan semanal con PPC:**
   - cada restricción con responsable y fecha («sin responsable» si falta el dato);
   - causas de incumplimiento de Last Planner en lista cerrada;
   - lookahead automático los lunes ~08:00 de Chile (cron en `vercel.json`, idempotente por semana, solo borradores, `CRON_SECRET` con comparación de tiempo constante).
5. **Exportar e importar MS Project XML** si se puede sin dependencias pesadas; si no, CSV documentado.
6. **Pruebas:** cada regla con cronogramas hechos a mano.

## OLEADA 9B — Ejecución en terreno y cierre de obra (rama `feat/ejecucion-cierre`)

1. **Parte diario y avance:** revisa que lo hecho por Codex (parte diario con cierre y PDF inmutable) alimente sin doble conteo el avance por partida, el EDP y el tablero.
2. **Calidad** (`proyectos/[id]/calidad`): protocolos e inspecciones por partida, no conformidades con responsable, plazo y cierre, y registro de ensayos. PDF de marca.
3. **SSO** (`proyectos/[id]/sso`, `rrhh/cphs`):
   - charlas, inspecciones, incidentes y la matriz IPER;
   - la IPER y los cortes de clasificación se presentan como criterio del producto, no como umbral legal (ver `CLAUDE.md`);
   - tasas según SUSESO con fuente citada.
4. **Permisos y expediente DOM** (`proyectos/[id]/permisos`, `ejecucion/expediente-dom`): trámites con estado, vencimientos y alertas al tablero. Incluye el seguimiento del permiso de edificación con la memoria y los planos estructurales firmados (externos, recibidos como documento — ver Oleada 10 punto 6; ObraPro no calcula Estructural, ver 0.D de la Oleada 3) como uno de los antecedentes del expediente. Los formularios de la DOM quedan como «verificar formulario vigente».
5. **Subcontratos** (`ejecucion/subcontratos`, `abastecimiento/subcontratos`):
   - contrato, EDP del subcontratista con retenciones y cruce contra avance;
   - control de cumplimiento laboral del subcontratista (F30 y F30-1, Ley 20.123; ver `docs/F30_F30-1.md`) antes de pagarle.
6. **Activos y maquinaria** (`activos/`): inventario, asignación a obra, traslados, mantenciones con vencimiento y costo de equipo imputado a la obra por su servicio dueño.
7. **Cierre de obra** (`proyectos/cierre`, `proyectos/historico`):
   - recepción provisoria y definitiva;
   - liquidación del contrato (último EDP, devolución de retenciones y garantías);
   - lecciones aprendidas;
   - proyecto archivado de solo lectura con su histórico.
8. **Pruebas:** unitarias de cada cálculo y E2E de un cierre completo con el proyecto sembrado.

## OLEADA 10 — Seriedad de documentos y asistentes (rama `feat/seriedad`)

1. **Estándar de documentos.** Sección nueva en `CLAUDE.md` («Estándar de documentos y registros»):
   - cifras calculadas por código;
   - citas con documento, cláusula y página, verificadas en el servidor;
   - documento emitido como snapshot inmutable: correlativo por obra y tipo, hora del servidor, autor y firmante reales (nombre, RUT, cargo), SHA-256 y PDF archivado idéntico;
   - las correcciones son versiones nuevas;
   - ciclo borrador (marca de agua «BORRADOR») → revisado → emitido;
   - auditoría visible de quién y cuándo.
   Agrega un test que falle si un PDF de `src/lib/pdf/documentos/` no usa los componentes de marca.
2. **Asistentes:**
   - **Revisor de contratos:** categorías explícitas: garantías, anticipos, retenciones, personal clave, multas, plazos de recepción y consultas; lo ausente va a «No encontrado».
   - **Expediente:** consulta también las RDI del módulo `rdis` y cita ambas fuentes.
   - **Reuniones:** acta con logo de la empresa, `.ics` y causas del PPC agrupadas.
   - **Reporte del domingo:** SPI semanal y acumulado, y días con parte cerrado.
3. **Panel del gerente:**
   - cartera de obras con SPI y CPI desde `evmService`, costos y EDP;
   - resumen de una página en PDF;
   - escenarios EAC estándar (BAC/CPI; AC + (BAC − EV); AC + (BAC − EV)/(CPI·SPI)), cada uno con su supuesto;
   - borrador para la reunión con el mandante.
4. **Cartas, RDI y observaciones con respaldo:** cada afirmación de hecho con su cita verificada; sin respaldo, se marca y no se emite.
5. **Cruce del EDP contra el avance (ITO y oficina técnica):** función pura por partida que detecta:
   - cobra más de lo ejecutado;
   - cobra más de lo contratado;
   - ejecutado sin cobrar;
   - precio unitario distinto;
   - partida inexistente.
   Cada hallazgo con la diferencia en cantidad y en pesos. Además, observaciones al EDP en borrador, y el EDP emitido lista los partes que lo respaldan.
6. **Repositorio de documentos del proyecto** (`proyectos/[id]/documentacion`, hoy «no construido»):
   - versión vigente única;
   - búsqueda;
   - Storage acotado a la organización;
   - tipos de documento que incluyen explícitamente **memoria de cálculo estructural** y **planos estructurales** (firmados por el ingeniero civil externo), ya que ObraPro no los calcula (ver 0.D de la Oleada 3) — se reciben y archivan aquí, con el mismo control de versión vigente única.
   Es la única fuente del expediente. Los PDF escaneados se leen con el modelo ya configurado (`modeloActual()`), marcados «texto obtenido por reconocimiento: verificar contra el original».
7. **Todos los PDF** pasan a `src/lib/pdf/marca/` (el indicador de jsPDF a 0). **Verificación pública por QR:** vigente o anulado, sin datos personales.

## OLEADA 11 — Seguridad, rendimiento, respaldo y cobro (rama `chore/seguridad-cobro`)

1. **Reglas:** pruebas de Firestore y Storage (`npm run test:rules`, `npm run test:storage-rules`) para cada colección de `DATA_MODEL.md`, con aislamiento entre organizaciones y por rol.
2. **Sesiones:**
   - `verifyIdToken(token, true)` en las rutas sensibles: RR.HH., finanzas, roles y organización;
   - `revokeRefreshTokens` al cambiar el rol de un usuario o sacarlo;
   - propuesta para los límites del proxy en el informe, sin tocar `proxy.ts`.
3. **Rendimiento:** LCP < 2,5 s en 4G simulado, medido por el robot. Paginación e índices donde falten.
4. **Respaldo:** exportación programada de Firestore (comando de `gcloud` para el dueño) y exportación completa por organización (ARCOP).
5. **Cobro de la suscripción con Flow:** planes, prueba gratuita, límites por plan y comprobante.

## OLEADA 11B — Empresa, configuración, reportes y pendientes sueltos (rama `feat/empresa-config`)

1. **Empresa** (`empresa/`): perfil, sucursales, documentos legales con vencimiento, directorio y auditoría. Un solo hogar por dato de la empresa; los PDF lo leen de ahí.
2. **Configuración** (`configuracion/`):
   - equipo, usuarios, roles RBAC con matriz visible de qué puede cada rol, y parámetros maestros;
   - integraciones (DTE, correo) con estado real de conexión, nunca «próximamente».
3. **Reportes y BI** (`reportes/`, `ia/bi`): cartera de obras, margen, flujo, mano de obra y compras desde los servicios dueños; exportar Excel. Nada calculado dos veces.
4. **Aviso a proyectos calculados antes de 0.28.0.** Gas, agua potable y eléctrico guardaron resultados con cálculos ya corregidos.
   - Detecta esos estados por `versionMotor`.
   - Muestra un aviso en el proyecto: «Este cálculo se hizo con una versión anterior del motor; recalcula antes de emitir».
   - No reescribas documentos emitidos.
5. **Cualquier hallazgo «bloquea» de la auditoría que no tenga oleada:** resuélvelo aquí.

## OLEADA 12 — Coherencia a cero, ayuda y puerta de la 1.0 (rama `chore/coherencia-cero`)

1. **Indicadores de coherencia:**
   - llevar a 0 `paginasDashboardSinEncabezado`, `pantallasConMarcadoresDemo`, `coloresTailwindEstaticos` e `importacionesFirestoreEnUi`;
   - llevar a 0 `textoProveedorIaEnUi`, con la política de privacidad como excepción explícita y probada en `scripts/coherencia.mjs`;
   - bajar a la mitad o menos `tsxSobre800Lineas`, `anyExplicitos`, `coloresHexEnTsx`, `sombrasArbitrarias` y `transitionAll`.
   Un módulo por commit, con el baseline actualizado.
2. **Ayuda dentro de la app:**
   - una línea por pantalla con «qué hace y qué sigue»;
   - estados vacíos con el primer paso;
   - el recorrido de introducción (`src/lib/recorrido/pasos.ts`) actualizado al menú final.
3. **Accesibilidad básica:** foco visible, etiquetas, contraste AA y teclado en formularios.
4. **Puerta de la 1.0:**
   - `npm run auditoria` sin hallazgos «bloquea» con los 3 roles;
   - todos los comandos de la regla 3 en verde.
   Si se cumple, versión `1.0.0` con entrada de `CHANGELOG.md` «Lanzamiento». Si no, sube solo la versión MENOR y deja la lista exacta de lo que falta.
5. **Informe final** `docs/archivo/informe-final-1.0.md`:
   - qué se completó por módulo del ciclo de obra;
   - indicadores antes y después;
   - riesgos;
   - todas las «Acciones del usuario» pendientes, juntas y numeradas.

---

## Acciones del dueño (listadas aquí para que las incluyas en tus informes)

- **Antes de empezar o cuanto antes:**
  - Firebase Console → `estudios-mvp` → Authentication → Settings → Authorized domains → agregar `obrapro-chile.vercel.app`, y confirmar que Google está habilitado en Sign-in method;
  - Vercel → Environment Variables → Production → `NEXT_PUBLIC_APP_URL = https://obrapro-chile.vercel.app` → Redeploy;
  - crear el bucket de Storage y alinear `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` con su nombre.
- **Cuando quiera publicar:** `git push && git push --tags`, luego `npx firebase deploy --only firestore:indexes,firestore:rules,storage --project estudios-mvp` (nunca `--force`), y revisar los errores de Vercel 30 min después.
- **Oleada 6:** credencial de prueba de OpenFactura en Configuración → Integraciones.
- **Oleada 7:** subir un Previred y un LRE de prueba a sus plataformas.
- **Ingeniería:**
  - fuente de los límites de licencia SEC;
  - formularios SEC, sanitaria y DOM;
  - conseguir la **NCh 2485** del INN (norma de pago): el RIDAA remite a ella para la presión mínima de diseño, y el propio decreto tiene un vacío en el valor de `P_MIN_ARTEFACTO_MATRIZ_MCA` (confirmado en el texto oficial, no es un error de lectura nuestro) — sin esa norma no se puede fijar la cifra, solo dejarla «verificar»;
  - **el texto del DS 66 (GLP), como archivo adjunto, no pegado en el chat:** se pegó completo dos veces en la conversación con Claude y las dos veces se perdió al compactarse (es una limitación confirmada del chat: solo lo adjuntado como archivo sobrevive). Subirlo en Configuración → Documentos del proyecto, o adjuntarlo directamente en una respuesta, es indispensable para que Gas se cotejé igual que Eléctrico y Sanitario (ver decisión 0.D);
  - **las tablas y fórmulas del DS 66 no están en ese texto** (V, VII, VIII, IX, XI, XVI a XIX; f.1, f.2, f.6, f.7): el decreto las remite al **Diario Oficial del 19-07-2007** (págs. 37-38 para las de GLP). Conseguir esas páginas (la edición de ese día en el sitio del Diario Oficial, o la versión que publique la SEC) es lo único que permite pasar el dimensionamiento GLP de «estimación de referencia» a «cumple»;
  - **para reactivar Térmico (0.D), las tres a la vez, no sirve una sola:** OGUC Título 4 Capítulo 4 (acondicionamiento térmico), NCh 1079 (zonificación climático-habitacional) y NCh 853 (transmitancia térmica); además, si existe, una maqueta de referencia como las de Eléctrico y Gas.
- **Fuera del alcance de la 1.0, por decisión del dueño (0.D):** visor 3D/BIM y cubicación desde modelo IFC (ruta `ingenieria/bim` sin enlaces); **Térmico** como especialidad completa, hasta que el dueño entregue las tres normas de arriba; y **el cálculo de Estructural** (`motor-nch433-2026`, predimensionamiento, NCh 433) de forma definitiva — es trabajo de ingeniero civil con su propio software, ObraPro solo recibe la memoria firmada como documento (Terreno sí se mantiene, es registro de dato, no cálculo).
- **1.0:** dominio `obrapro.cl`, correo verificado en Resend y una obra de prueba completa en producción (licitación → factura).
