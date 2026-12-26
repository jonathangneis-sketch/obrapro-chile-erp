# Pruebas de punta a punta (Playwright)

Estas pruebas abren un navegador real, recorren ObraPro Chile como lo haría una
persona y avisan si algo se rompió: una pantalla que da 404 o 500, un texto
"Próximamente", un error de permisos o de índices de Firestore, o un formulario
que ya no guarda.

No reemplazan a `npm run test` (Vitest): son un complemento. Vitest ignora esta
carpeta.

## Cómo correrlas (Windows, PowerShell, desde `C:\Estudios MVP`)

```powershell
npm install                          # una sola vez: instala @playwright/test
npx playwright install chromium      # una sola vez: descarga el navegador de pruebas
npm run test:e2e                     # corre todo (levanta `npm run dev` solo si no hay un servidor en :3000)
npm run test:e2e:ui                  # modo visual: ver, pausar y repetir pruebas
npx playwright show-report           # abre el reporte de la última corrida
```

Si ya tienes `npm run dev` corriendo en otra ventana, Playwright lo reutiliza.
La primera corrida es lenta: `next dev` compila cada pantalla la primera vez que
se visita.

Para correr solo una parte:

```powershell
npx playwright test --project=chromium          # solo humo sin credenciales (escritorio)
npx playwright test --project=movil             # solo humo en viewport de teléfono
npx playwright test --project=panel             # solo pruebas autenticadas (corre antes el login)
npx playwright test -g "crear proyecto"         # una prueba por parte del nombre
npx playwright test --headed                    # viendo el navegador
```

## Qué hay y cuándo corre

| Proyecto   | Carpeta        | Necesita cuenta | Qué prueba |
|------------|----------------|-----------------|------------|
| `setup`    | `e2e/setup`    | Sí              | Inicia sesión por la pantalla `/login` y guarda la sesión en `playwright/.auth/e2e-user.json`. |
| `chromium` | `e2e/smoke`    | No              | Landing; `/login` muestra el formulario; credenciales inválidas no entran; `/dashboard` sin sesión redirige a `/login?callbackUrl=`; rutas públicas (`/denuncia-karin`, `/portal`, `/portal/login`, `/privacidad`, `/legal/*`) cargan sin errores graves de consola ni "Hydration failed"; las 11 rutas del menú y 8 pantallas internas redirigen a login sin responder 500. |
| `movil`    | `e2e/smoke`    | No              | Landing y `/login` en un viewport de teléfono (Pixel 7). |
| `panel`    | `e2e/panel`    | Sí              | Recorrido de las 11 rutas del panel con captura de pantalla en tema claro, y 4 flujos críticos con datos `E2E-`. |

Sin `E2E_EMAIL` y `E2E_PASSWORD`, `setup` y `panel` quedan en **skipped** (con el
motivo a la vista) y el resto corre normal.

### Recorrido de las 11 rutas (`e2e/panel/recorrido.spec.ts`)

`/dashboard`, `/dashboard/proyectos`, `/dashboard/licitaciones-estudios`,
`/dashboard/crm`, `/dashboard/abastecimiento`, `/dashboard/rrhh`,
`/dashboard/finanzas`, `/dashboard/reportes/dashboard`, `/dashboard/perfil`,
`/dashboard/empresa`, `/dashboard/configuracion`.

En cada una falla si:

- la respuesta HTTP es 4xx/5xx, la sesión redirigió a `/login`, o aparece una pantalla de error (`Error 404`, `Algo salió mal`, `Error de Módulo`...);
- aparece el texto "Próximamente" o "en construcción";
- la consola trae `permission-denied`, `Missing or insufficient permissions` o `requires an index` (el fallo imprime el texto exacto del error, que en el caso de índices incluye el enlace para crearlo);
- hay una excepción no capturada, un error de hidratación o una respuesta 5xx del propio sitio.

Cada ruta adjunta al reporte una captura de pantalla completa en tema claro
(`captura-<ruta>.png`) y, si los hubo, el listado de errores de consola
(`consola-errores.txt`).

### Responsividad (`e2e/panel/responsive.spec.ts`)

Recorre 41 rutas del panel en 7 anchos (360, 390, 768, 1024, 1366, 1920 y 2560 px) y
falla si la página se desborda horizontalmente o si algo queda cortado fuera del área de
contenido (que tiene `overflow-x-hidden`, así que lo cortado no avisa). Los contenedores
con scroll propio (tablas, kanban, lienzos técnicos) se aceptan. No crea datos. Para
correr solo esto: `npx playwright test --project=panel responsive`. Una ruta nueva bajo
`src/app/dashboard` debe sumarse a la lista `RUTAS`.

### Flujos críticos (`e2e/panel/flujos.spec.ts`)

Cada uno crea un registro por la interfaz y comprueba que aparece en su lista:

1. **Proyecto**: `/dashboard/proyectos/nuevo` y luego búsqueda en `/dashboard/proyectos/portafolio`.
2. **Propuesta CRM**: `/dashboard/crm/nueva` (borrador con una partida) y luego búsqueda en `/dashboard/crm/propuestas`.
3. **Recurso APU**: `/dashboard/apu/recursos/nuevo` y luego el maestro en `/dashboard/apu`.
4. **Trabajador**: `/dashboard/rrhh/trabajadores/nuevo` con un RUT válido aleatorio (rango 90.000.000–99.999.999) y luego búsqueda en el directorio.

Todo lo que crean lleva el prefijo `E2E-` (por ejemplo `E2E-Proyecto-LZ3K9A2F`).
**Las pruebas no borran lo que crean**: cada corrida deja registros nuevos.
Límpialos a mano en el entorno de pruebas filtrando por `E2E-`.

## Variables de entorno

| Variable        | Para qué | Por defecto |
|-----------------|----------|-------------|
| `E2E_EMAIL`     | Correo de la cuenta de pruebas. | (vacío: no corren las pruebas autenticadas) |
| `E2E_PASSWORD`  | Contraseña de esa cuenta. | (vacío) |
| `E2E_BASE_URL`  | Probar contra otro servidor en vez de `localhost:3000`. Con esto no se levanta `npm run dev`. | `http://localhost:3000` |
| `E2E_SETTLE_MS` | Espera, en milisegundos, tras cargar cada ruta para que lleguen las lecturas de Firestore. Súbela si ves falsos negativos. | `3000` |

La forma más cómoda en Windows es crear el archivo `.env.e2e` en la raíz
(`C:\Estudios MVP\.env.e2e`). Git lo ignora porque `.gitignore` excluye `.env*`.

```
E2E_EMAIL=e2e-prueba@tu-dominio.cl
E2E_PASSWORD=la-clave-de-la-cuenta-de-pruebas
```

También sirven las variables de PowerShell, solo para esa ventana:

```powershell
$env:E2E_EMAIL = "e2e-prueba@tu-dominio.cl"
$env:E2E_PASSWORD = "la-clave"
npm run test:e2e
```

La configuración también lee `.env.local` solo para saber si Firebase está
configurado: sin él, el login corre en "modo demo" y la prueba de credenciales
inválidas se omite.

## Cuenta de pruebas y entorno de Firebase de pruebas (NO producción)

Las pruebas autenticadas **crean datos reales** (proyectos, propuestas,
recursos, trabajadores) y hacen login real. Por eso deben apuntar a un proyecto
de Firebase **de pruebas**, jamás al de producción.

Por qué no se usa el emulador de Firebase Auth: `src/proxy.ts` valida el token de
`/dashboard` contra las claves públicas reales de Google, así que un token del
emulador sería rechazado. Hace falta un proyecto Firebase real, separado del de
producción.

Pasos para dejarlo listo:

1. En la consola de Firebase, crea un proyecto aparte (por ejemplo `obrapro-pruebas`) con Authentication (correo/contraseña) y Firestore. Despliega en él las reglas e índices del repo (`firestore.rules`, `firestore.indexes.json`) para que las pruebas midan lo mismo que producción.
2. Crea en ese proyecto el usuario de pruebas en Authentication → Users (correo y contraseña a elección).
3. Haz que `npm run dev` use ese proyecto: pon las claves del proyecto de pruebas en `.env.local` (`NEXT_PUBLIC_FIREBASE_*` y las credenciales de servidor). **Revisa dos veces que no sean las de producción antes de correr.**
4. Entra una vez a mano con esa cuenta y completa el alta de la organización. Si la cuenta no tiene organización activa, el login termina en `/onboarding` y `setup` falla con un mensaje que lo explica.
5. Define `E2E_EMAIL` y `E2E_PASSWORD` (ver arriba) y corre `npm run test:e2e`.

Recomendado: que la cuenta tenga rol con permiso sobre todos los módulos (por
ejemplo Admin) y un plan sin límite bajo de proyectos; si el límite se agota,
el flujo "crear proyecto" falla mostrando el aviso de la aplicación.

## Pruebas contra los emuladores de Firebase (`e2e/emulador`)

Proyecto Playwright `emulador`. Se omiten solas sin `E2E_EMULADOR=1`. Usan cuentas y datos
inventados que escriben **solo** en los emuladores (Auth + Firestore); los ayudantes de
`e2e/support/emulador.ts` se niegan a correr sin `FIRESTORE_EMULATOR_HOST` y
`FIREBASE_AUTH_EMULATOR_HOST`.

Variables que necesita la app (`npm run dev`, que es el único modo que acepta el emulador de
Auth: en producción lo ignora a propósito): `NEXT_PUBLIC_USE_EMULATORS=1`, `SKIP_ENV_VALIDATION=1`,
`NEXT_PUBLIC_FIREBASE_API_KEY` y `NEXT_PUBLIC_FIREBASE_PROJECT_ID` con valores falsos,
`GCLOUD_PROJECT=estudios-mvp`, `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080` y
`FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`.

```bash
firebase emulators:exec --only auth,firestore \
  "node e2e/auditoria/scripts/sembrar-flujos-e2e.mjs && E2E_EMULADOR=1 npx playwright test --project=emulador --workers=1"
```

Notas: con poca memoria conviene levantar `npm run dev` aparte y apuntar `E2E_BASE_URL` a él (la
primera visita a cada pantalla compila y es lenta). Sin el emulador de Storage, el borrado de
documentos de la prueba «confirmación DOM…» falla (el archivo no existe); las liquidaciones sí se
descargan porque el servidor regenera el PDF si no encuentra el archivo.

## Cómo leer el reporte

```powershell
npx playwright show-report
```

Abre el reporte HTML (carpeta `playwright-report/`). Allí:

- Verde = pasó, rojo = falló, gris = omitida (normalmente por falta de credenciales).
- Abre una prueba fallida para ver el mensaje exacto (por ejemplo el texto del error de Firestore o el aviso que mostró la app al guardar), la captura de pantalla del fallo y la **traza** (`trace.zip`): una grabación paso a paso con la página, la red y la consola.
- En el recorrido del panel, cada ruta trae su captura `captura-<ruta>.png` en la sección de adjuntos, pase o falle.
- Para abrir una traza suelta: `npx playwright show-trace test-results\<carpeta>\trace.zip`.

## Límites y avisos

- **Límite de intentos en `/login`**: en desarrollo, `/login` y `/api/auth/*` aceptan 10 solicitudes por minuto por IP (`src/proxy.ts`). Una corrida completa usa unas 7. Si repites la corrida varias veces seguidas, puede aparecer un 429: espera un minuto.
- **Sesión caducada**: la sesión guardada vive en `playwright/.auth/e2e-user.json` y se regenera en cada corrida (el proyecto `setup` siempre vuelve a iniciar sesión). Si cambias de cuenta o de proyecto Firebase, borra esa carpeta.
- **Sin protección de staging**: si defines `STAGING_PASSWORD`, el servidor pide Basic Auth y estas pruebas no lo manejan.
- **Los datos de las pruebas no se borran** (ver arriba).
- **Pruebas antiguas**: los archivos de la raíz de `e2e/` (`*.spec.ts`, `auth.setup.ts`) y de `e2e/tests/` son de una versión anterior (usan textos y selectores que ya no existen, o datos simulados). Ningún proyecto de `playwright.config.ts` los incluye, así que no se ejecutan. Pueden revisarse o retirarse cuando se decida.
- Las pruebas verifican que las pantallas carguen y guarden; no validan cálculos normativos (eso lo cubre Vitest).

## Estructura

```
e2e/
  README.md
  setup/login.setup.ts        login real + guardado de sesión
  smoke/publico.spec.ts       landing, login, rutas públicas
  smoke/proteccion.spec.ts    rutas del panel sin sesión
  panel/recorrido.spec.ts     11 rutas con captura en tema claro
  panel/flujos.spec.ts        4 flujos críticos con datos E2E-
  support/                    entorno, rutas, consola, datos, panel (utilidades)
```
