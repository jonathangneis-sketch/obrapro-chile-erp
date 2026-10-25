# Informe de publicación 0.34.4 — 25 de octubre de 2026

## Resultado

Producción quedó publicada y verificada en **https://obrapro-chile.vercel.app**.

| Verificación | Resultado |
| --- | --- |
| `npm run build` (Next 16.4.3) | ✅ compila |
| `npx tsc --noEmit` | ✅ sin errores |
| `npx vitest run` | ✅ 4062 pruebas en 337 archivos |
| `npm run lint` | ✅ 0 errores (1066 avisos) |
| `npm run coherencia` | ✅ sin regresiones |
| Deploy Vercel | ✅ `READY` (target production) |
| Alias `obrapro-chile.vercel.app` | ✅ apunta al deploy nuevo |
| `/`, `/login`, `/portal/login`, `/legal/privacidad` | ✅ HTTP 200 |
| Cabeceras del middleware (CSP, X-Frame-Options) | ✅ presentes en producción |
| `/api/org/mis-organizaciones` sin sesión | ✅ HTTP 401 |
| `/api/copiloto`, `/api/auth/session` por GET | ✅ HTTP 405 (ruta existe) |
| Consola del navegador en `/login` | ✅ 0 mensajes, sin error boundary |
| `npm ci` limpio desde el lockfile | ✅ 1628 paquetes |

## Qué estaba roto y se corrigió

1. **`npm test` no arrancaba.** `vitest.config.ts` se cargaba como CommonJS y no
   podía importar `vite-tsconfig-paths` (ESM). Se renombró a `.mts`.
2. **`npm run build` no compilaba.** 43 rutas de asistentes fallaban con TS2344
   porque el segundo parámetro del handler era opcional. Se resolvió con
   sobrecargas en `crearRutaAsistente` y se movió `aWorkspaceResumen` fuera de
   `route.ts`.
3. **Herramientas que quedaban «cargando» para siempre.** `useEstadoHerramienta`
   no apagaba `cargando` si la carga fallaba, y un `setTimeout(0)` podía
   encenderlo después de terminar. Corregido con prueba de regresión.
4. **Dependencias fantasma.** 47 paquetes se importaban sin estar declarados
   (`recharts`, `jose`, `resend`, `stripe`, `exceljs`, `docx`, `jszip`,
   `handsontable`, tipografías, etc.). Un `npm install` limpio los podaba y el
   build fallaba. Se declararon con las versiones exactas del lockfile.
5. **`npm install` en Vercel fallaba con ERESOLVE.** Conflicto real de peers
   (`stagehand` exige `dotenv@16`/`zod@3`). Se agregó `.npmrc` con
   `legacy-peer-deps=true`, que es como se instaló históricamente el proyecto.
6. **El deploy fallaba con `ENOENT .next/server/proxy.js`.** El empaquetador de
   Vercel aún no reconoce `proxy.ts` de Next 16. Se renombró a
   `src/middleware.ts` (Next 16 acepta ambas y prohíbe tenerlas juntas) y la
   función pasó a llamarse `middleware`. La lógica de WAF, rate limiting y
   sesión no cambió.
7. **Vercel bloqueaba el deploy por vulnerabilidad.** Next
   `16.0.0-canary.18` → `16.4.3` estable. Build, tipos y las 4062 pruebas siguen
   verdes.

## Versión y trazabilidad

- `package.json` y `package-lock.json`: **0.34.4**
- Etiqueta local: **v0.34.4**
- Entrada en `CHANGELOG.md`: sí
- Commits: `fix/build-verde`, `fix/deps-reproducibles` y los ajustes de deploy.

## Acciones del usuario (no puedo hacerlas yo)

1. **Firebase Auth → dominios autorizados:** confirmar que
   `obrapro-chile.vercel.app` está en la lista. Si el ingreso con Google
   devuelve `auth/unauthorized-domain`, agregarlo en
   Firebase Console → Authentication → Settings → Authorized domains.
2. **`NEXT_PUBLIC_APP_URL`:** confirmar que apunta a
   `https://obrapro-chile.vercel.app` (existe en Production, pero no se puede
   leer su valor desde aquí).
3. **GitHub:** `main` local está adelante de `origin/main`; no hice `push` (regla
   del proyecto). Si quieres que los despliegues automáticos desde GitHub queden
   sincronizados, hay que publicar esos commits.
4. **Credenciales pendientes de las oleadas 6–7** (OpenFactura, Previred/LRE) y
   límites de licencia SEC siguen sin cargarse.

## Alcance real

Esta publicación deja **la base estable, compilando y desplegada**. No significa
que las 12 oleadas del `PROMPT_MAESTRO_OPENCODE.md` estén terminadas: las
oleadas 4 a 12 (interior de proyecto, abastecimiento, finanzas/DTE, remuneraciones,
licitaciones, obra/terreno, documentación, seguridad y empresa) siguen
pendientes de implementación real. Lo que se corrigió aquí es la deuda que
impedía siquiera publicar.
