# Auditoría responsive

Abre **cada pantalla** del ERP (las descubre sola leyendo `src/app`) en **8 tamaños**: celular de 320, 360, 390 y 430 px, tablet vertical y horizontal, notebook 1366 y escritorio 1920. Con `RESP_OSCURO=1` repite todo en el tema oscuro de la app. Falla si algo se descompagina o deja de funcionar.

| Revisa | Falla cuando | Por qué |
|---|---|---|
| Desborde horizontal | la página se puede arrastrar de lado | es el «se descompaginó» del celular |
| Elementos cortados | algo cruza el borde sin estar dentro de un contenedor con scroll | nombra el elemento culpable, no el contenedor |
| Texto chico | letra bajo 9.5 px | regla del proyecto (CLAUDE.md) |
| Botones táctiles | menos de 24 px en pantalla táctil | mínimo WCAG 2.5.8 (24–44 px queda como advertencia: cuesta con guantes) |
| Peticiones | una llamada responde 4xx/5xx o no responde | una pantalla que «se ve bien» pero no carga datos no está operativa |
| Consola | errores de JavaScript | idem |
| Sesión | una pantalla protegida manda al login | sesión vencida o rol sin permiso |

Advertencias (no fallan, salen en el informe): texto recortado sin «…» y botones de 24–44 px.

## Correr

```powershell
npm run build; npm run start          # en otra ventana: lo que ven los clientes
npm run test:responsive               # pantallas públicas + las que tengan sesión guardada
npm run test:responsive:informe       # informe con captura de cada pantalla en cada tamaño
```

Pantallas con sesión (panel): primero `npx playwright test --project=setup` (usa la cuenta de prueba de `.env.e2e`, igual que los e2e) y después la auditoría; reutiliza `playwright/.auth/e2e-user.json`. Sin esa sesión, esas pantallas salen como «omitidas», no como fallas.

| Variable | Para qué |
|---|---|
| `RESP_BASE_URL` | servidor a revisar (por defecto `http://localhost:3000`). Nunca producción |
| `RESP_PARAMS` | valores de rutas dinámicas: `{"id":"<obra de prueba>"}`. Sin valor, la ruta se omite y se informa |
| `RESP_SOLO` | un módulo: `RESP_SOLO=/portal` |
| `RESP_RUTAS` | lista fija: `RESP_RUTAS=/,/login,/portal/login` |
| `RESP_OSCURO=1` | repetir en tema oscuro (fija el tema en `obrapro:theme`) |
| `RESP_STAFF_STATE` / `RESP_PORTAL_STATE` | otra sesión guardada |
| `RESP_SERVIDOR` | que Playwright levante el servidor: `"npm run start"` |
| `RESP_SALIDA` | carpeta con un JSON por pantalla y tamaño (para comparar antes/después) |
| `RESP_CHROMIUM` | ruta a un Chrome ya instalado (CI o equipos sin descarga) |
| `RESP_IGNORAR_CONSOLA` | regex de errores conocidos y aceptados (úsalo poco) |

En PowerShell las variables van así: `$env:RESP_SOLO='/portal'; npm run test:responsive`.

Consejo: módulo por módulo (`/portal`, luego `/dashboard/rrhh`…). Los informes quedan en `e2e/responsive/informe/` (ignorado por git).

## Cuándo correrla

Antes de cada publicación y después de tocar un layout, una tabla, un modal o la barra lateral. Cómo arreglar cada hallazgo: `ARREGLOS.md`.
