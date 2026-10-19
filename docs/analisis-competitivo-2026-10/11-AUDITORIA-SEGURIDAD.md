# 11 — AUDITORÍA DE SEGURIDAD (AppSec)

**ObraPro Chile · ERP de construcción**
**Fecha:** 2026-10-18 · **Alcance:** código del repo `C:\Estudios MVP` (commit `45ddb159`, v0.26.0)
**Auditor:** Oficial de Seguridad (AppSec) · **Método:** revisión estática manual de 154 rutas API, reglas de Firestore/Storage, middleware y librerías.

---

## 1. RESUMEN EJECUTIVO

### Semáforo

| Dimensión                | Estado | Nota                                                                                         |
| ------------------------ | ------ | -------------------------------------------------------------------------------------------- |
| Inyección SQL / NoSQL    | 🟢     | No hay SQL. NoSQL: sin inyección encontrada                                                  |
| XSS                      | 🟢     | 0 usos de `dangerouslySetInnerHTML` con datos de usuario; CSP presente                       |
| Cookies y sesión         | 🟡     | Cookie bien configurada; **dos pilas de verificación de token con revocación inconsistente** |
| IDOR / Control de acceso | 🟠     | Un endpoint RRHH sin restricción de rol (SEC-04); patrón correcto en el 95% de las rutas     |
| Uploads                  | 🟢     | Reglas de Storage con default-deny y validación de tipo/tamaño                               |
| SSRF                     | 🟠     | Un endpoint servidor-side hace `fetch()` a URL controlada por el tenant (SEC-03)             |
| Secretos                 | 🟢     | Ningún secreto commiteado; `serviceAccountKey.json` ignorado y nunca en el historial         |
| Race conditions / TOCTOU | 🟡     | Hash-chain de asistencia **correcto**; gate F30-1 **no atómico** (SEC-06)                    |
| Rate limiting            | 🟡     | Global funciona; falta granularidad por ruta en `portal/*` y `rrhh/*`                        |
| Cumplimiento Ley 21.719  | 🟢     | Política real, con encargado/subencargado, consentimiento y retención                        |

### Veredicto

**¿Es aceptable que esto maneje datos de trabajadores y facturación?**

> **Sí, con una condición bloqueante.**
>
> La arquitectura de seguridad de este proyecto es **sustancialmente mejor que la mediana del mercado chileno** y, en varios puntos (frontera entre las dos identidades ERP/Portal, revocación en el offboarding, PIN de firma con scrypt, hash-chain de asistencia transaccional, default-deny en Storage) es **mejor que el estándar de la industria**. No hay SQL, no hay XSS explotable, no hay secretos filtrados y no hay IDOR de masa.
>
> **El bloqueo es SEC-01.** El endpoint que escribe la cadena de hashes de asistencia acepta una sesión Firebase **anónima** y un `trabajadorId` **elegido por el atacante**, y no comprueba en ningún punto que quien llama _sea_ el trabajador cuyo marcaje se está registrando. Esto no es teórico: el propio cliente del producto llama a `signInAnonymously` en ese flujo. La cadena de hashes —que el producto declara como garantía de inalterabilidad exigida por la **Resolución Exenta N°38 de la Dirección del Trabajo**— puede por tanto ser alimentada con marcas de asistencia fabricadas por terceros. Un registro fabricado es un Discovered finding con consecuencias laborales y litigation.
>
> Mientras SEC-01 no esté cerrado, **no recomiendo** operar esto con liquidaciones reales ni con asistencia que se use como evidencia.

**Totales: 1 CRÍTICO · 3 ALTO · 7 MEDIO · 5 BAJO · 5 INFO** (21 hallazgos).

---

## 2. TABLA DE HALLAZGOS

### 🔴 CRÍTICO

| ID         | Título                                                                                                  | Archivo:línea                                                                                                 | Vector                                                                                                                                                                                                     | Impacto                                                                                                                                                   | Prueba                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Corrección                                                                                                                                                                                                                                                                                                                                                                 |
| ---------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SEC-01** | Marcaje de asistencia acepta identidad anónima y trabajador arbitrario → falsificación de la hash-chain | `src/app/api/asistencia/marcar/route.ts:99,130-170,200-213` · `src/app/marca-asistencia/[token]/page.tsx:203` | Un atacante obtiene token con `signInAnonymously` (público),fotografía un QR de obra válido (o usa uno conocido), envía `metodo:"qr_scan"` con `trabajadorId` = RUT de otra persona y `deviceId` inventado | Se falsifican marcas de entrada/salida en el registro que la app declara inalterable ante la DT. Puede bloquear/cobrar indebidamente a un trabajador real | Ruta 130: en `qr_scan` la org y el proyecto salen del **token QR**, nunca del caller. Ruta 200-213: solo se compara `trabajador.organizationId !== organizationId` y `proyectoId` — **jamás** `auth.uid`/`sesion.trabajadorId`. Línea 179-180: `denyIfReadOnly` está **solo** en la rama `else`. El control antifraude (líneas 150-168) compara `deviceId`, un valor **libre del cliente** (línea 50, 277) guardado en `localStorage` (`page.tsx:286-289`) — se rota borrando el localStorage. `dentroGeocerca` se calcula (219-227) y **nunca se usa para bloquear** | En la rama `qr_scan`, exigir identidad: o (a) `trabajadorId` debe venir del claim del portal (`verificarSesionPortal`), o (b) vincular el marcaje a un **reto OTP/biometría** emitido por el capataz. Rechazar si `dentroGeocerca === false`. Eliminar o hacer de servidor el `deviceId`. Alternativa mínima: **deshabilitar `qr_scan` anónimo** y exigir sesión de portal |

### 🟠 ALTO

| ID         | Título                                                                         | Archivo:línea                                               | Vector                                                                                                                        | Impacto                                                                                                                                                                                                                                        | Prueba                                                                                                                                                                                                                                                                                                            | Corrección                                                                                                                                                                                                                                            |
| ---------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SEC-02** | PIN de firma electrónica sin bloqueo de cuenta (4 dígitos)                     | `src/lib/auth/pinFirma.ts:22,77-85` · 3 rutas `firmar`      | Fuerza bruta del PIN de 4 dígitos desde una sesión de portal válida                                                           | Firma de liquidaciones, contratos de trabajo y finiquitos — actos con consecuencia legal                                                                                                                                                       | `PIN_REGEX = /^\d{4}$/` (línea 22) = 10.000 combinaciones. `pinBloqueado` se **lee** (línea 77) pero **no se escribe en ningún punto del código** (verificado: 0 escrituras en `src/`). `LIMITE_INTENTO_PIN = {maxRequests: 5, windowMs: 300_000}` → 1 intento/min → **~7 días** para agotar el espacio           | Escribir `pinBloqueado: true` tras N fallos (5) con ventana de bloqueo y desbloqueo por RRHH. Subir a 6 dígitos (`/^\d{6}$/`). Registrar el intento fallido en `registrarAuditoria`                                                                   |
| **SEC-03** | SSRF en webhook ERP saliente                                                   | `src/app/api/integraciones/erp-webhook/route.ts:74,120,184` | `config.webhookUrl` (configurado por la organización) se pasa a `fetch()` sin validar esquema ni host                         | El servidor emite peticiones a `http://169.254.169.254/...` (metadata de Vercel/GCP: credenciales de instancia), puertos internos de la red de Vercel, o `file:`. El estado/error se devuelve al llamador → **oráculo de SSRF**                | Línea 184 `fetchWithRetry(config.webhookUrl,…)`; línea 74 `await fetch(url,…)`. `grep` de `webhookUrl` en `src/`: **ninguna validación** en ningún punto. Además línea 133: `body.edp.proyectoId` **nunca se contrasta** con la organización del solicitante                                                      | Allowlist de esquemas (`https:`) + resolución DNS y bloqueo de rangos privados/link-local/metadata (169.254.0.0/16, 10/8, 192.168/16, 127/8, `::1`, `metadata.google.internal`). Validar `proyectoId` contra la org del solicitante antes de reenviar |
| **SEC-04** | Broken access control: escritura en ficha de trabajador sin restricción de rol | `src/app/api/rrhh/trabajadores/[id]/epp/route.ts:28`        | `verificarSesionStaff(req)` **sin** segundo argumento → no se comprueba `rolAplicacion`; además **no** llama `denyIfReadOnly` | Cualquier usuario staff autenticado — incluidos `ITO`, `CLIENTE`, `SUBCONTRATISTA` (todos presentes en el enum `RolObrasPro`) y el rol de tenancy `lector` — **escribe** en la ficha de un trabajador (`seguridad.eppEntregado`, `eppDetalle`) | `apiSession.ts:119`: `if (rolesPermitidos && !rolesPermitidos.includes(...))` — sin lista, **no hay comprobación**. Contraste con el endpoint hermano `src/app/api/rrhh/trabajadores/[id]/route.ts:51`, que sí usa `ROLES_NOMINA`. La línea 37 usa `sesion.organizationId` (tenant OK) pero el rol nunca se exige | `verificarSesionStaff(req, ROLES_NOMINA)` + `denyIfReadOnly(role)`, igual que `[id]/route.ts`                                                                                                                                                         |

### 🟡 MEDIO

| ID         | Título                                                                           | Archivo:línea                                                                                                                       | Vector                                                                                                                                                                                 | Impacto                                                                                                                                                                                                                                     | Prueba                                                                                                                                                                                                                                                                                                                                                      | Corrección                                                                                                                                                                                                     |
| ---------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SEC-05** | Revocación de sesión inconsistente entre dos pilas de verificación               | `src/lib/auth/apiAuth.ts:99-102` · `src/lib/auth/assertAccesoProyecto.ts:48` · `src/app/api/integraciones/erp-webhook/route.ts:120` | `verificarSesionStaff` usa `verifyIdToken(idToken, true)` (Admin, checkRevoked); `verifyRequestAuth` usa `jose.jwtVerify` (JWKS, **sin** revocación)                                   | Tras expulsar a un miembro, su acceso queda bloqueado al instante en rutas `verificarSesionStaff`, pero **permanece hasta ~1 h** (vida del ID token) en las que usan `verifyRequestAuth`                                                    | `apiSession.ts:96` `verifyIdToken(idToken, true)` vs `apiAuth.ts:99` `jwtVerify(token, JWKS,…)`. `assertAccesoProyecto.ts:48` llama `verifyIdToken(idToken)` **sin** `true`. `/api/org/remove:165-168` sí hace `revokeRefreshTokens` + `setCustomUserClaims(null)` — bien hecho, pero la cobertura es desigual                                              | Unificar en `verificarSesionStaff`. Si `verifyRequestAuth` debe seguir en Edge (por coste), reducir el ID token de sesión a vida corta y aceptar el residual documentado. Revisar `assertAccesoProyecto.ts:48` |
| **SEC-06** | TOCTOU en el gate F30-1 (responsabilidad solidaria, Ley 20.123)                  | `src/lib/repositories/SubcontratoRepo.ts:177-227`                                                                                   | `getDoc(ref)` + `getDoc(subcontratos…)` comprueban el cumplimiento; después `updateDoc(ref,…)` aprueba el pago — sin transacción                                                       | Entre la verificación y la escritura, `tieneF30_1AlDia` puede pasar a `false`: un EDP se aprueba con F30-1 vencido                                                                                                                          | Línea 177 `if (nuevoEstado === "vb_finanzas")` → `getDoc` (178, 196-200) → `updateDoc` (227). **No hay `runTransaction`** en el método. El control está bien diseñado (fail-closed en 206-215, líneas 166-176 documentan un fix anterior) pero no es atómico                                                                                                | Envolver lectura de subcontratista + escritura de aprobación en `runTransaction`, con la lectura dentro de la transacción                                                                                      |
| **SEC-07** | Rate limiting ausente en rutas sensibles de `portal/*` y `rrhh/*`                | 60 rutas bajo `src/app/api/portal/**` y `src/app/api/rrhh/**` (ver exhaustive scan)                                                 | Solo existe el bucket global por IP de `src/proxy.ts:128-154` (120 req/min)                                                                                                            | Un usuario autenticado (o anónimo en el caso de asistencia) puede agotar cuota contra liquidación, contratos, finiquitos. `POST /api/asistencia/marcar` —el endpoint de SEC-01— entra en este bucket compartido por IP                      | Scan de las 154 rutas: `portal/*` y `rrhh/*` no contienen ninguna llamada a `checkRateLimit*`. Los `asistentes/*` sí la tienen (vía `crearRutaAsistente`, `src/lib/ai/asistentes/ruta.ts:209`) — falso positivo del escaneo. Existe precedente en el propio repo: `rrhh/trabajadores/[id]/route.ts:66`, `rrhh/liquidaciones/[id]/pagar/route.ts:37`         | Añadir `checkRateLimit` por `sesion.uid` en las rutas mutantes de `portal/*` y `rrhh/*`, reutilizando `RATE_LIMIT_CONFIGS`                                                                                     |
| **SEC-08** | CSP permite `'unsafe-inline'` en `script-src` en producción                      | `next.config.ts:30-32,51`                                                                                                           | Un XSS DOM (no `dangerouslySetInnerHTML`) ejecutaría porque la CSP no lo bloquearía                                                                                                    | Reduce la defensa en profundidad frente a XSS a ~cero                                                                                                                                                                                       | `scriptSrc` en producción (línea 32) conserva `'unsafe-inline'`. El propio archivo (líneas 23-28) documenta que queda sin resolver. **Matiz importante:** `'unsafe-inline'` **no** mitiga el payload `{{constructor.constructor('alert(1)')()}}` de React Server Components, pero sí permite que un `<script>` inyectado por DOM-XSS o extensión se ejecute | Nonces por request vía `src/proxy.ts:207` (ya se genera un `crypto.randomUUID()`), propagados a los scripts inline de Next                                                                                     |
| **SEC-09** | `storage.rules` sin suite de tests                                               | `storage.rules:1-171`                                                                                                               | —                                                                                                                                                                                      | 171 líneas de authorization sin verificación automática; una regresión pasaría inadvertida                                                                                                                                                  | No existe ningún `*storage*test*` en el repo. Contraste: `src/__tests__/firestore.rules.test.ts` tiene **69** casos `it()` y `firestoreRulesCoverage.test.ts` existe                                                                                                                                                                                        | Añadir `@firebase/rules-unit-testing` para Storage replicando la matriz de Firestore                                                                                                                           |
| **SEC-10** | Oráculo de existencia de documentos en la verificación pública                   | `src/app/api/portal/verificar/[id]/route.ts:135-151`                                                                                | Sin `?c=CODIGO`, la ruta responde `{encontrado:true, requiereCodigo:true}` con HTTP 200 si el documento existe, y 404 si no                                                            | Permite enumerar qué liquidaciones/contratos existen. **Mitigación ya presente:** no devuelve datos, RUT enmascarado (`enmascararRut`, línea 51), rate limit 20/min (línea 48) y verificación del código antes de revelar nada (línea 154)  | Líneas 137-151. El diseño es correcto en lo esencial; el riesgo residual es de metadato, no de datos                                                                                                                                                                                                                                                        | Aceptable. Considerar devolver un código genérico uniforme                                                                                                                                                     |
| **SEC-11** | El endpoint público de QR expone RUT + nombre completo de la nómina del proyecto | `src/app/api/asistencia/qr/[token]/route.ts:79-105`                                                                                 | Cualquiera que fotografíe el QR físico de una obra obtiene `organizationId`, `proyectoId`, geocerca y la lista `{id (=RUT), nombres, apellidos}` de **todos** los trabajadores activos | Exposición de datos personales por vía física. El propio archivo (líneas 11-31) documenta que esto ya se corrigió respecto de una fuga mucho mayor (sueldo, AFP, previsión) — el estado actual es una mitigación deliberada, no un descuido | Línea 89 `id: d.id` (el doc ID **es** el RUT), líneas 99-105 respuesta. El token es `crypto.randomUUID()` (`src/lib/repositories/AsistenciaRepository.ts:125`) → **no adivinable**, lo que acota bien el vector                                                                                                                                             | Aceptable por diseño de terminal de obra. Si el modelo de amenaza lo exige, separar la lista de nombres de la validación del token en un flujo con PIN                                                         |

### 🔵 BAJO

| ID         | Título                                                                                  | Archivo:línea                                                                                 | Vector                                                                                                                                                                            | Impacto                                                                                                                                                                                                                           | Corrección                                                                                                           |
| ---------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **SEC-12** | `DOMPurify` es código muerto; la rama server-side de `sanitize()` solo escapa entidades | `src/lib/security.ts:17-40`                                                                   | `sanitize()` server-side (líneas 20-25) solo hace escape de `<>&"'`; la rama cliente (28-35) usa `require("isomorphic-dompurify")` dentro de un `try` con fallback permisivo (38) | **No hay XSS explotable hoy** porque React auto-escapea y no hay `dangerouslySetInnerHTML` con datos de usuario (§3.2). Pero la dependencia `isomorphic-dompurify` está declarada y da una falsa sensación de sanitización activa | Sanitizar server-side con DOMPurify real (`ALLOWED_TAGS: []`), o eliminar `sanitize()` y la dependencia si no se usa |
| **SEC-13** | `legal_docs` acepta `image/*` (incluye `image/svg+xml`)                                 | `storage.rules:113-124` (línea 121)                                                           | Un SVG con script subido por un miembro queda accesible en `firebasestorage.googleapis.com`                                                                                       | Riesgo bajo: origen distinto al de la app, la CSP `img-src` no aplica a documentos, y no hay ruta same-origin que lo sirva inline                                                                                                 | Restringir a `image/jpeg`, `image/png`, `image/webp`                                                                 |
| **SEC-14** | Páginas de privacidad duplicadas                                                        | `src/app/privacidad/` y `src/app/legal/privacidad/`                                           | —                                                                                                                                                                                 | Riesgo de que la política mostrada al usuario diverja de la real (requisito de transparencia, Ley 21.719)                                                                                                                         | Consolidar en una sola ruta y redirigir                                                                              |
| **SEC-15** | `X-XSS-Protection` obsoleto                                                             | `next.config.ts:38`                                                                           | —                                                                                                                                                                                 | Ninguno: los navegadores modernos lo ignoran; puede _empeorar_ la situación en navegadores antiguos                                                                                                                               | Eliminar; la CSP es la control correcta                                                                              |
| **SEC-16** | Fallback `orgPersonalId(uid)` reintroduce el patrón que el tenancy eliminó              | `src/app/api/apus/[id]/route.ts:34,72,151` (`auth.organizationId ?? orgPersonalId(auth.uid)`) | Si un invitado no tiene claim `organizationId`, cae a `org_{uid}` — que el propio `apiAuth.ts:141-147` describe como el bug a evitar                                              | Acota el alcance a recursos huérfanos, pero reintroduce la divergencia de tenant                                                                                                                                                  | Eliminar el fallback                                                                                                 |

### ⚪ INFO

| ID         | Observación                                                                                                                                                                                                                                                                     | Evidencia                                                                                                         |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **SEC-17** | **No existe SQL en el proyecto.** `pg`, `pglite-2`, `pg-gateway`, `pg-pool`, `postgres-*` están en `node_modules` pero **no** en `package.json`; son dependencias transitivas de `firebase-tools` (emuladores). `grep` de `pg                                                   | PGlite                                                                                                            | new Pool | pg.Client | PGlite | @electric-sql`en`src/`: **0 coincidencias**. No hay superficie SQL que auditar | `package.json:19-91` (sin SQL); barrido de `node_modules` |
| **SEC-18** | **Sin inyección NoSQL.** Ninguna ruta pasa input de usuario a `collection()`, `where()` dinámico, `orderBy()` o `FieldPath.documentId()`. Todos los `.collection()` usan constantes o rutas construidas desde `organizationId` derivado del claim. Los operadores son literales | `grep` de `.collection(<variable de body>)`, `FieldPath.documentId`, `orderBy(body…)` → sin hallazgos explotables |
| **SEC-19** | **Sin `eval` / `new Function`** en código de aplicación. `unsafe-eval` aparece solo en la CSP de **desarrollo** (`next.config.ts:31`), correctamente acotado a `NODE_ENV=development`                                                                                           | `next.config.ts:16-32`                                                                                            |
| **SEC-20** | **Sin logging de datos sensibles.** No hay `console.*` con RUT, token, sueldo o liquidación en rutas de producción. Las únicas coincidencias de RUT están en `src/scripts/seed-demo.ts:1183,1210` (script de seed, no desplegado)                                               | `grep` de `console.(log                                                                                           | error    | …)(.*(rut | token  | liquidacion                                                                    | sueldo                                                    | secret)` |
| **SEC-21** | **Sin secretos commiteados.** `scripts/serviceAccountKey.json` existe en disco (2.376 B) pero está en `.gitignore` (líneas 78-87) y **`git log --all -- "*serviceAccountKey*"` devuelve vacío**: nunca estuvo en el historial. Ningún `.env*` está versionado                   | `.gitignore:78-87`; `git ls-files`; `git log --all`                                                               |

---

## 3. ANÁLISIS POR ÁMBITO

### 3.1 Inyección SQL y NoSQL

**SQL: no aplica.** Ver SEC-17. La premisa del encargo ("`package.json` tiene `pg`, `pglite-2`, `pg-gateway` como dependencias") **es incorrecta** y conviene corregirla: ninguna de las tres está en `package.json`. Los paquetes aparecen en `node_modules` únicamente como dependencias transitivas de `firebase-tools` (emulador de Firestore/Storage). No hay una instancia Postgres accesible en el cliente, ni driver, ni cadena de conexión en el código.

**NoSQL (Firestore):** se revisaron los 3 patrones peligrosos que son equivalentes a inyección SQL en NoSQL:

| Patrón                                                        | Riesgo                             | Resultado                                                                                                                                                                                     |
| ------------------------------------------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.collection(req.body.coll)`                                  | Escritura en colección arbitraria  | **No existe.** Todos los `.collection()` usan constantes (`LIQUIDACIONES`, `TRABAJADORES`, `CONTRATOS_TRABAJAO`…) o `ruta(organizationId)` con `organizationId` derivado del claim verificado |
| `.where(campoDinámico, op, valor)`                            | Bypass de filtro                   | **No existe.** Los operadores son literales (`"=="`). Los valores sí vienen del body, lo cual es **correcto y seguro** en parametrización de consultas                                        |
| `FieldPath.documentId(valorNoSanitizado)` / `.orderBy(input)` | Acceso directo a documentos ajenos | **No existe**                                                                                                                                                                                 |

Rutas revisadas en detalle por construir la ruta con template literal: `src/lib/repositories/ResourceAdminRepository.ts:41-75`, `src/lib/services/sii/proveedores/credenciales.ts:122-192`, `src/lib/repositories/LiquidacionAdminRepository.ts:50-342`. Todas parten de `organizationId` **del claim verificado**, nunca del body.

**Conclusión de ámbito: limpio.** El modelo de seguridad correcto para Firestore con Admin SDK es el que el proyecto ya aplica: el tenant se resuelve server-side y se propaga al repositorio, nunca se acepta desde el cliente. La función `withOrganizationId` (`src/lib/auth/apiAuth.ts:210-226`) existe precisamente para impositionforzar esa invariante.

### 3.2 XSS

**`dangerouslySetInnerHTML` — 4 usos en todo `src/`, ninguno con datos de usuario:**

| Ubicación                                       | Contenido                                                    | Veredicto |
| ----------------------------------------------- | ------------------------------------------------------------ | --------- |
| `src/components/ui/PlanillaTecnica.tsx:239-252` | Literal CSS de impresión                                     | ✅ Seguro |
| `src/app/layout.tsx:221`                        | Literal JS de anti-flash (`antiFlashScript`, líneas 180-202) | ✅ Seguro |
| `src/app/layout.tsx:222`                        | `JSON.stringify(jsonLd)` — objeto estático del sitio         | ✅ Seguro |
| `src/app/page.tsx:42`                           | `JSON.stringify(faqJsonLd())` — contenido de FAQ estático    | ✅ Seguro |

Los otros 44 matches del grep están en `auditoria_obrapro/raw/*.js`, que es un volcado de bundle de terceros, no código fuente.

**Renderizado de texto de usuario** (partes diarios, observaciones, contratos, RFI, nombres de tradedores, comentarios): React auto-escapea por defecto y **no hay un solo `dangerouslySetInnerHTML` en la capa de contenido**. No se requiere sanitización para evitar XSS.

**PDF/DOCX:** los motores son `@react-pdf/renderer`, `pdfmake`, `jspdf`, `docx` — todos renderizan a partir de texto plano o de `<Text>`, ninguno interpreta HTML del usuario. `html2canvas` rasteriza el DOM ya escapado. **No hay salida XSS por PDF.**

**`javascript:` / `data:` en `href`/`src`:** existe `isSafeUrl()` (`src/lib/security.ts:131-138`) que valida esquema `http:`/`https:`, aunque **no encontré usos de ella** en rutas `href`. Riesgo residual bajo.

**CSP: existe y es buena** (`next.config.ts:47-74`): `default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `upgrade-insecure-requests`, `block-all-mixed-content`, y —importante— un `img-src` **acotado** que sustituyó a un `https:` wildcard (documentado en `next.config.ts:56-60`). Falta cerrar `'unsafe-inline'` (SEC-08).

**Conclusión de ámbito: el más sólido de todos.** XSS no es un vector plausible aquí.

### 3.3 Cookies y sesión

**Modelo:** Firebase Auth ID token, enviado por el cliente en `Authorization: Bearer` y, para el guard de navegación, en la cookie `__session`.

**Veredicto sobre la pregunta crítica del encargo — "¿se valida el custom claim `organizationId` contra la membresía real?":**

- **En la emisión del claim: SÍ, correctamente.** `src/app/api/auth/claims/route.ts:82-114` lee `organizaciones/{orgId}.members` con Admin SDK y **deniega** el claim si el uid no está. Además acota el `rolAplicacion` por el rol de tenancy (`resolverRolAplicacion`, línea 162) y **rechaza tokens del Portal** (línea 66). Este archivo documenta dos vulnerabilidades críticas ya corregidas (escalada a `SUPER_ADMIN` vía `usuarios/{uid}` escribible por el propio usuario; un trabajador del Portal reclamando identidad de ERP). Es un buen trabajo.
- **En el consumo del claim: NO se revalida.** `verificarSesionStaff` (`src/lib/auth/apiSession.ts:109`) lee `decoded.organizationId` y confía en él. Esto **es aceptable** por diseño (el claim solo lo emite un servidor que ya validó la membresía) **siempre que la revocación sea completa**. Y lo es: `/api/org/remove:165-168` hace `revokeRefreshTokens()` **y** `setCustomUserClaims(null)`, y `verificarSesionStaff` pasa `checkRevoked = true` (línea 96). Un miembro expulsado no puede renovar su token.
- **La grieta es la segunda pila:** las rutas que usan `verifyRequestAuth` (jose/JWKS) no comprueban revocación en absoluto → SEC-05.

**Token de `marca-asistencia/[token]`: NO es adivinable.** Es `crypto.randomUUID()` (`src/lib/repositories/AsistenciaRepository.ts:125` y `src/app/actions/asistenciaActions.ts:36`) — 122 bits de un CSPRNG, usado como ID de documento para lookup O(1). **No es secuencia ni UUID v4 truncado.** Correcto.

**Firmas JWT:** no hay JWT propio. Se valida el token emitido por Google contra el JWKS público de `securetoken@system.gserviceaccount.com` con `jose`, verificando `issuer` y `audience` (`src/lib/auth/verifySession.ts:34-37`, `src/lib/auth/apiAuth.ts:99-102`). **No hay HS256 con secreto débil ni rotación de secreto propia.** La clave privada la tiene Google. Correcto.

**Cookies** (`src/app/api/auth/session/route.ts:62-68`):

| Atributo   | Valor           | Correcto |
| ---------- | --------------- | -------- |
| `httpOnly` | `true`          | ✅       |
| `secure`   | `IS_PRODUCTION` | ✅       |
| `sameSite` | `strict`        | ✅       |
| `maxAge`   | 3.600 s (1 h)   | ✅       |

Además `POST /api/auth/session` **rechaza** tokens del Portal (líneas 54-59) — cierre correcto de la frontera entre las dos aplicaciones.

**CSRF: no requerido en la práctica, y por qué.** Todas las rutas mutantes leen la identidad del header `Authorization: Bearer`, que un formulario HTML cross-site no puede fijar (requiere JS y dispara CORS preflight). La **única** ruta que acepta la cookie como alternativa es `src/app/api/integraciones/erp-webhook/route.ts:112`, y como la cookie es `SameSite=Strict`, un POST cross-site no la envía. `SameSite=Strict` es aquí un control CSRF completo. No hay token CSRF explícito, y **no hace falta**.

**Divergencia de cookies:** `src/app/api/auth/session/route.ts:102-105` borra `__session`, `session_active`, `guest_session`, `local_user_session`, y `src/proxy.ts:193-201` solo borra las dos primeras. Una cookie de sesión huérfana es una molestia, no una vulnerabilidad.

### 3.4 IDOR / Control de acceso

Se recorrieron **las 154 rutas API**, y en particular las **44 con parámetro dinámico de ruta** (`[id]`, `[docId]`, `[reunionId]`, `[compromisoId]`, `[n]`, `[token]`).

**El patrón correcto está bien establecido y bien aplicado.** La arquitectura es: `verificarSesionStaff(ROLES)` / `verificarSesionPortal()` → el `organizationId` sale del claim → se pasa como **argumento al repositorio**, que hace el filtro. Ninguna ruta acepta el tenant desde el body o la URL.

Evidencia de aplicación consistente:

- `src/app/api/portal/liquidaciones/[id]/pdf/route.ts:30-37` — `getLiquidacion(id, sesion.organizationId)` **y** `liq.trabajadorId !== sesion.trabajadorId`, con 404 uniforme para los tres casos de fallo. Es el patrón ideal.
- Idéntico en `portal/liquidaciones/[id]/firmar:64-66`, `portal/contratos/[id]/pdf:23-28`, `portal/contratos/[id]/firmar:58-60`, `portal/finiquitos/[id]/firmar:58-60`, `portal/finiquitos/[id]/pdf:23-27`.
- `src/app/api/rrhh/trabajadores/[id]/route.ts:51,91` — `ROLES_NOMINA` + `getTrabajador(id, sesion.organizationId)`.
- `src/app/api/resources/[id]`, `rrhh/cartas-aviso/[id]`, `rrhh/contratos/[id]/notificar`, `rrhh/vacaciones/[id]/*`, `apus/[id]` — todas org-scoped.
- `src/lib/ai/asistentes/ruta.ts:190-322` — **el wrapper de las ~35 rutas de asistentes** hace la comprobación en 9 capas (sesión → rate limit → solo-lectura → RBAC → zod → `assertAccesoProyecto` → plan → cuota → handler) y devuelve **404 genérico** para no revelar si un proyecto existe en otra empresa (líneas 128-145). Es un diseño de calidad superior al promedio.

**Rutas intencionalmente públicas, correctamente justificadas:**

- `src/app/api/asistencia/qr/[token]/route.ts` — el token es la credencial; el archivo (líneas 11-31) documenta la corrección de una fuga real de nómina completa vía sesión anónima.
- `src/app/api/portal/verificar/[id]/route.ts` — verificación pública de autenticidad, requiere el código impreso y no expone remuneraciones (SEC-10).
- Las 4 rutas `/api/cron/*` — autenticadas con `CRON_SECRET` y comparación en **tiempo constante** (`secretoValido`, fail-closed).

**La excepción es SEC-04** (`rrhh/trabajadores/[id]/epp`): la única ruta `[id]` que llama a `verificarSesionStaff` **sin lista de roles**. Es una inconsistencia aislada con su endpoint hermano, no un patrón.

**Conclusión de ámbito: el control de acceso es el punto fuerte del proyecto.** Un solo endpoint se desvía.

### 3.5 Upload de archivos

Reglas de Storage (`storage.rules`, 171 líneas) con **default-deny explícito** (líneas 57-59) y luego matches acotados. Es la práctica correcta.

| Path                                     | Lectura                                    | Escritura                  | Tipo                        | Tamaño     |
| ---------------------------------------- | ------------------------------------------ | -------------------------- | --------------------------- | ---------- |
| `organizaciones/{orgId}/liquidaciones/*` | ❌ **Denegado a propósito** (líneas 61-79) | ❌                         | —                           | —          |
| `obras/…/parte-diario/*`                 | miembro                                    | miembro + `isValidImage()` | jpeg/png/webp               | 5 MB       |
| `proyectos/{id}/cde/*`                   | miembro del proyecto                       | miembro                    | **sin validación de tipo**  | sin límite |
| `avatars/*`                              | **público**                                | propio UID + imagen        | jpeg/png/webp               | 5 MB       |
| `legal_docs/*`                           | miembro                                    | miembro                    | pdf/doc/docx/xlsx/`image/*` | 20 MB      |
| `cotizaciones/*`                         | miembro                                    | miembro                    | pdf/jpeg/png                | 10 MB      |
| `documentos_empresa/*`                   | miembro                                    | miembro                    | pdf/jpeg/png                | 15 MB      |

**El cierre de liquidaciones es socketnable** (líneas 61-79): esas PDFs los escribe el Admin SDK y se sirven por `/api/portal/liquidaciones/[id]/pdf` con verificación de identidad. Abrirlas a `isMiembro` habría dado la nómina completa a cualquier rol operativo. La regla documenta por qué está cerrada.

**Dos observaciones:**

- `proyectos/{id}/cde/*` (líneas 91-93) es el único match **sin validación de contentType ni de tamaño**. El nombre del path sugiere documentos de construcción (planos, PDFs). Como se sirve desde el bucket (origen distinto), un HTML subido no es XSS same-origin, pero sí es un vector de phishing/pharming creíble para cualquier miembro del proyecto. Recomiendo añadir la misma validación de tipo/tamaño que `legal_docs`.
- `image/*` en `legal_docs` incluye SVG (SEC-13).

**¿Se sirve inline?** Las rutas de descarga fijan `Content-Type` explícito + `X-Content-Type-Options: nosniff` + `Cache-Control: private, no-store` (`portal/liquidaciones/[id]/pdf/route.ts:53-59`, `asistentes/expediente/documentos/[docId]/archivo/route.ts:28-31`). Correcto: sin caché de documentos personales.

**`browser-image-compression`** es una librería de cliente para reducir tamaño antes de subir; no introduce riesgo de servidor.

### 3.6 SSRF

Se identificaron los vectores donde el servidor descarga una URL. Resultado por vector:

| Vector                                                                                             | ¿URL controlada por usuario?                                                             | Veredicto                                                                                  |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `src/app/api/geocode/route.ts:51-59`                                                               | **No** — base hardcodeada a `nominatim.openstreetmap.org`, el input va en `searchParams` | ✅ **No es SSRF.** El patrón correcto: el usuario controla el _parámetro_, no el _destino_ |
| `src/app/api/webhooks/n8n/route.ts:67,96`                                                          | **No** — `N8N_WEBHOOK_URL` de variable de entorno                                        | ✅ No es SSRF                                                                              |
| `src/lib/precios/indicadoresChile.ts:56`, `dtChileService.ts:57-80`, `mercadoPublicoService.ts:37` | No — dominios fijos                                                                      | ✅ No es SSRF                                                                              |
| `src/lib/services/sii/proveedores/openfactura.ts:430`                                              | Base de proveedor + `o.ruta` (allowlist del SDK)                                         | ✅ No es SSRF                                                                              |
| **`src/app/api/integraciones/erp-webhook/route.ts:74,184`**                                        | **SÍ** — `webhookUrl` de la config de la org, sin validar                                | 🔴 **SEC-03**                                                                              |

Existe `isSafeUrl()` en `src/lib/security.ts:131` que valida esquema, pero **no se usa** en el webhook ni en ningún `fetch` saliente. El hallazgo es real y no requiere encadenar nada: una organización configura su webhook y el servidor lo obedece.

### 3.7 Secretos

| Verificación                                | Resultado                                                                                                                                                          |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `scripts/serviceAccountKey.json` commiteado | **NO.** Ignorado en `.gitignore:78-87`; `git log --all -- "*serviceAccountKey*"` → **vacío** (nunca en el historial)                                               |
| `.env*` commiteado                          | **NO.** `.gitignore:34` (`.env*`) y `:104` (`.env*.local`). `git ls-files` solo devuelve `src/env.ts`, que es un módulo de _validación_ de variables, no un secret |
| Claves hardcodeadas en el código            | **NO** encontradas en `src/`                                                                                                                                       |
| Sentry source maps                          | Se.suben solo si hay `SENTRY_AUTH_TOKEN` y se borran tras la subida (`next.config.ts:133-137`) — buena práctica                                                    |

**Este ámbito está limpio.** La gestión de secretos es correcta y es de las cosas mejor hechas del proyecto.

### 3.8 Race conditions y TOCTOU

**Hash-chain de asistencia — CORRECTO.** `src/app/api/asistencia/marcar/route.ts:237-284`:

```
db.runTransaction(async (tx) => {
  const tailSnap = await tx.get(tailRef);        // lee la cola del trabajador
  const hashPrevio = tailSnap.data().hash;
  const hash = sha256(hashPrevio | trabajadorId | tipo | proyectoId | orgId | timestampMs);
  tx.set(docRef, {...});                          // escribe el marcaje
  tx.set(tailRef, { hash, timestamp });           // avanza la cadena
});
```

La lectura del tail y la escritura del nuevo tail están **en la misma transacción de Firestore**, que reintenta ante contención. No hay ventana TOCTOU: dos marcajes concurrentes del mismo trabajador serializan. Además el `timestampMs` es `Date.now()` **del servidor** (línea 243), lo que cierra la manipulación del reloj del dispositivo que el archivo documenta (líneas 19-29) — unWorker ya no puede fabricar la hora y el hash sigue siendo autoconsistente.

**Precisión importante: la cadena es criptográficamente correcta pero su _origen_ no está autenticado.** La integridad posterior al registro está garantizada; la autenticidad del emisor no (SEC-01). La cadena demuestra que nadie alteró el registro _después_; no demuestra que quien lo escribió fuera el trabajador.

**Gate F30-1 — NO atómico.** SEC-06. `src/lib/repositories/SubcontratoRepo.ts:177-227`: verificación con `getDoc`, aprobación con `updateDoc`, sin transacción. El control está bien construido (fail-closed en 206-215) y ya se corrigió un fallo previo donde `if (subSnap.exists())` dejaba el bloqueo abierto (documentado en líneas 166-176), pero la ventana TOCTOU permanece.

**Otros puntos de carrera, revisados y OK:**

- Cuota de IA: `src/lib/ai/asistentes/cuota.ts:109-156` — transaccional, con devolución en `finally` si el handler falla (`ruta.ts:310-318`).
- Correlativos: `src/lib/repositories/ResourceRepository.ts:142-152` y `solicitudesRepository.ts:79-444` — `runTransaction` sobre el documento contador.
- `/api/billing/cancel/route.ts:74` — transaccional.
- `/api/org/invite` usa `crypto.getRandomValues` (línea 209) y `/api/org/invite` usa `randomUUID` (línea 176): tokens de invitación no predecibles.

### 3.9 Rate limiting

Infraestructura presente en tres niveles:

1. **`src/proxy.ts:128-154`** — global. Upstash Redis (sliding window, sobrevive a serverless) con fallback a `Map` in-memory. Buckets: `auth` 10/min, `api` 120/min, `default` 300/min. Cubre todas las rutas `/api` y `/login`.
2. **`src/lib/infrastructure/rateLimiter.ts`** — por usuario y por acción. Amplia cobertura en las rutas sensibles: edición de trabajador (30/min), pago de liquidación, emisión, invitación al portal, aprobación de horas extra, cambio de PIN (5/min), intentos de PIN de firma (5/5min), verificación pública (20/min), leads (5/10min con honeypot).
3. **Vercel Cron** — `CRON_SECRET` con comparación en tiempo constante.

**Cobertura:** las rutas de asistentes la obtienen vía `crearRutaAsistente` (`ruta.ts:209`). Las rutas `portal/*` y `rrhh/*` (60 rutas) **no tienen límite propio** y dependen del bucket global por IP (SEC-07).

**Observación operativa:** `isRateLimitConfigured()` (`src/lib/security/rateLimitRedis.ts`) devuelve `false` si Upstash no está definido, y el fallback `Map` in-memory **no sirve en Vercel** (cada instancia tiene su propio mapa, y las instancias se reciclan). En `.env.local` `UPSTASH_REDIS_REST_URL/TOKEN` están presentes; en `.env.production.local` **no aparecen**. No puedo confirmar el estado real de las variables en el proyecto de Vercel — **es un punto que hay que verificar**, porque si Upstash no estuviera configurado en producción, todo el rate limiting efectivo sería el de 120/min por IP que se puede evadir distribuyendo IPs.

### 3.10 Cumplimiento normativo (Chile)

**Corrección de partida:** el encargo cita la **Ley 19.628**, que fue **derogada y reemplazada por la Ley 21.719** (vigente desde el 2 de diciembre de 2024). La aplicación cita correctamente la norma vigente.

`src/app/legal/privacidad/page.tsx` contiene, verificado:

| Elemento requerido                                | Estado | Línea                                 |
| ------------------------------------------------- | ------ | ------------------------------------- |
| Norma aplicable (Ley 21.719)                      | ✅     | 36                                    |
| Rol de **encargado** del tratamiento definido     | ✅     | 48-53                                 |
| Base de legitimación / **consentimiento expreso** | ✅     | 64-67                                 |
| **Subencargados** y transferencia internacional   | ✅     | 128-138                               |
| **Retención** y seguridad (Google Cloud)          | ✅     | 114                                   |
| Datos de trabajadores y subcontratos scopeados    | ✅     | 51                                    |
| Política archivada en `docs/`                     | ✅     | `docs/archivo/POLITICA_PRIVACIDAD.md` |

**Lo que falta y debería resolverse:**

- **DPA con proveedores que tratan datos personales**: la política _nombra_ a los subencargados pero no hay evidencia en el repo de acuerdos de tratamiento de datos (DPA) firmados con Resend, Anthropic, Google, Vercel. Verificar que existan fuera del repo; documentarlos en el registro de subencargados.
- **Canal de titular de datos**: debe existir una vía para que un trabajador ejerza sus derechos (acceso, rectificación, supresión, portabilidad). La ruta `/portal/mis-datos` sugiere que existe autocuidado, pero no encontré un canal formal de solicitud ARCO.
- **Retención**: verificable en política, pero no encontré un job de borrado/anonización que la haga efectiva en los datos de Firebase Storage y Firestore.
- **Clasificación de datos sensibles**: la app maneja liquidaciones, certificados de salud y datos previsionales. No hay etiqueta de sensibilidad en los documentos que lo formalice, lo que dificulta acreditar "debida diligencia".
- **Reclamo de la DT**: no hay constancia de inscripción ante la Agencia de Protección de Datos Personales.

**DPA con el proveedor DTE:** `src/lib/services/sii/proveedores/credenciales.ts:78` usa `createCipheriv` + `randomBytes(12)` para cifrar credenciales de los proveedores de emisión electrónica. **Las credenciales del proveedor DTE están cifradas en reposo** — eso está bien hecho y es exactamente lo que un contrato con un proveedor de facturación debería exigir.

---

## 4. LO QUE YA ESTÁ BIEN HECHO

Esta sección existe porque el balance importa tanto como los hallazgos. El proyecto no es un ERP al que se le haya añadido seguridad por inercia: hay decisiones de seguridad deliberadas, documentadas y defendibles.

**1. Frontera entre dos identidades (ERP vs Portal del Trabajador).**
Es la pieza de diseño más importante y está resuelta con una idea limpia: el token del trabajador **deliberadamente no lleva `organizationId`** (`src/lib/auth/apiSession.ts:10-29`). Si lo llevara, `isMiembro()` de `firestore.rules` devolvería `true` y el trabajador podría leer la nómina desde la consola del navegador. Hay **tests dedicados** a esta frontera (`src/lib/auth/__tests__/fronteraIdentidades.test.ts`) y el patrón está aplicado de forma consistente en **cinco** lugares distintos: `proxy.ts:188-202`, `auth/session/route.ts:54-59`, `auth/claims/route.ts:66-74`, `apiSession.ts:101-107` y `storage.rules:30-32`. La consistencia entre tres ficheros de reglas distintos (que es donde suelen divergir) es lo que hace que esto funcione.

**2. `firestore.rules`: 56.652 bytes, 69 tests, cobertura automatizada.**
`src/__tests__/firestore.rules.test.ts` (69 casos) y `firestoreRulesCoverage.test.ts`, ejecutables contra el emulador (`npm run test:rules`). Los comentarios del propio rules documentan **cuatro** vulnerabilidades ya corregidas: lectura de nómina vía sesión anónima (`qr_tokens`, línea 234), `|| isAuth()` que abría perfiles (línea 489-502), `allow write: if isAuth()` en `asistencia_tails` (línea 328) y el `empresaId` inexistente en Storage. Un conjunto de reglas con historial documentado de sus propias correcciones es un activo, no un pasivo.

**3. `storage.rules` con default-deny y un cierre deliberado de nómina.**
`match /{allPaths=**} { allow read, write: if false; }` (líneas 57-59) antes de cualquier match. Y el cierre de `liquidaciones/*` (líneas 61-79) está **escrito y comentado** como decisión consciente, con la razón: abrirlo habría dado la nómina completa a cualquier rol operativo. Cerrar el bucket y servir por API verificada es la arquitectura correcta para documentos personales.

**4. Offboarding inmediato y completo.**
`src/app/api/org/remove/route.ts:165-168`: `revokeRefreshTokens()` + `setCustomUserClaims(null)`, más limpieza de `usuarios/`, `users/` y `roles_miembros`. Y valida la **membresía real** del solicitante (líneas 91-101), no su claim, precisamente porque un expulsado conserva el token hasta 1 h. También tiene un fix documentado de un bug de batch atómico (líneas 124-135) que hacía que un invited sin perfil **no quedara removido pese al toast de éxito** en la UI. Ese es un bug de clase "control de seguridad que aparenta funcionar", y lo encontraron y corrigieron ellos mismos.

**5. Hash-chain de asistencia transaccional y con reloj de servidor.**
`asistencia/marcar/route.ts:237-284`. Lee y avanza la cadena dentro de `runTransaction`, y el timestamp es `Date.now()` del servidor. Cerraron explícitamente la manipulación del reloj del dispositivo (líneas 19-29) y el bug de producción que impedía el marcaje por QR (líneas 31-36). **La parte criptográfica de esto está bien hecha** — el defecto es de autenticación del emisor (SEC-01), no de la cadena.

**6. PIN de firma con scrypt, salt por trabajador y comparación en tiempo constante.**
`src/lib/auth/pinFirma.ts:29-45`. El archivo (líneas 6-16) documenta que el PIN **era completamente falso**: se guardaba en `localStorage` y se comparaba en el navegador. Lo movieron al servidor con `scryptSync` + `randomBytes(16)` como salt + `timingSafeEqual`. Enfrentar un espacio de 4 dígitos (SEC-02) es la debilidad; la infraestructura criptográfica es correcta.

**7. CSP real, no decorativa.**
`next.config.ts:47-74` con `object-src 'none'`, `base-uri`, `form-action`, `upgrade-insecure-requests`, `block-all-mixed-content`, y un `img-src` acotado que **sustituyó a un wildcard `https:`** — con el razonamiento documentado en las líneas 56-60, incluyendo la verificación de que `photoURL` de Google era el único host dinámico real. Además `unsafe-eval` acotado a desarrollo (líneas 16-32).

**8. Guard de staging con doble capa.**
`src/proxy.ts:90-121`: Basic Auth + `X-Robots-Tag: noindex` en todas las respuestas de previews, con comparación de credenciales en memoria. Evita fugas de un ERP real en previews.

**9. Verificación pública de liquidaciones bien diseñada.**
`src/app/api/portal/verificar/[id]/route.ts`: requiere el código impreso, **recalcula el hash del contenido** para detectar edición posterior a la emisión (líneas 167-169), enmascara el RUT (línea 51), limita a 20/min, y el texto de la respuesta aclara explícitamente que **no** es validación del SII ni de la DT. Esa última honestidad — negarse a fabricar un sello institucional — es un detalle que revela criterio.

**10. Errores homogéneos que no filtran detalle.**
`src/lib/ai/asistentes/ruta.ts:95-145` devuelve un mismo mensaje para "no existe", "es de otra organización" y "no tiene organización asignada", con el detalle interno going solo a `console.error`. Y `src/app/api/portal/liquidaciones/[id]/pdf/route.ts:32-37` aplica el mismo criterio a los tres casos de fallo de un documento. Impide convertir rutas en oráculos de existencia entre tenants.

**11. Credenciales de proveedor DTE cifradas en reposo.**
`src/lib/services/sii/proveedores/credenciales.ts:78` — `createCipheriv` + `randomBytes(12)` para el IV.

**12. Upstash para rate limiting serverless.**
`@upstash/redis` + `@upstash/ratelimit` configurados, con fallback documentado. Many equipos skip this and deploy with an in-memory `Map` that silently does nothing on Vercel.

**13. El código documenta sus propios errores.**
Un patrón consistente en todo el repo: cada fix de seguridad lleva el "por qué" y el estado anterior. Ejemplos: `auth/claims/route.ts:45-65,118-139`, `asistencia/qr/[token]/route.ts:11-31`, `webhooks/n8n/route.ts:5-23`, `SubcontratoRepo.ts:166-176`, `apiAuth.ts:198-209`. Esto es lo que permite que una auditoría externa como esta sea posible, y es la razón por la que los hallazgos de esta sección son residuales y no estructurales.

---

## 5. PLAN DE REMEDIACIÓN PRIORIZADO

### 🔴 Arreglar HOY — antes de procesar datos reales de trabajadores

| #   | Acción                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Hallazgo |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | **Cerrar el forgery de asistencia.** En `src/app/api/asistencia/marcar/route.ts:130-170`, exigir identidad del trabajador en el camino `qr_scan` (claim de portal, o segundo factor emitido por capataz). Rechazar cuando `dentroGeocerca === false`. Eliminar el `deviceId` como control de seguridad (o derivarlo de servidor). Si el terminal anónimo es un requisito comercial insoslayable, **suspender el uso de `marcajes_asistencia` como evidencia** hasta resolverlo y documentarlo | SEC-01   |
| 2   | **Confirmar en el panel de Vercel que `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` están definidas en producción.** Si no lo están, el rate limiting efectivo es el `Map` in-memory, que no sirve en serverless. Verificar también `CRON_SECRET` (ausente en `.env.production.local`)                                                                                                                                                                                                | §3.9     |
| 3   | **Rotar credenciales expuestas en entornos locales.** `.env.local` y `.env.production.local` contienen claves reales de Anthropic, Gemini, Flow, OpenWeather, Resend, Vercel OIDC y credenciales Firebase Admin. Están correctamente fuera de git, pero si alguno de esos archivos se compartió por un canal no git (Drive, chat, adjunto), **rotar**                                                                                                                                         | §3.7     |

### 🟠 Esta SEMANA

| #   | Acción                                                                                                                                                                                                                                        | Hallazgo |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 4   | **Implementar el bloqueo de PIN de firma.** Escribir `pinBloqueado: true` tras 5 fallos, con desbloqueo vía RRHH y registro en auditoría. Subir el PIN a 6 dígitos (cambiar `pinFirma.ts:22` y la validación del cliente)                     | SEC-02   |
| 5   | **Validar el webhook ERP saliente.** Allowlist de `https:`, resolución DNS con bloqueo de rangos privados/link-local/metadata antes de conectar. Alternativa pragmática: restringir `webhookUrl` a una allowlist de dominios de ERP conocidos | SEC-03   |
| 6   | **`verificarSesionStaff(req, ROLES_NOMINA)` + `denyIfReadOnly()`** en `src/app/api/rrhh/trabajadores/[id]/epp/route.ts:28`                                                                                                                    | SEC-04   |
| 7   | **Unificar la verificación de tokens.** Pasar `checkRevoked = true` en `assertAccesoProyecto.ts:48` y `erp-webhook/route.ts:120`; documentar el residual de `verifyRequestAuth` o migrar esas rutas a `verificarSesionStaff`                  | SEC-05   |
| 8   | **Añadir tests de `storage.rules`** con `@firebase/rules-unit-testing`, replicando la matriz de Firestore. Hoy 171 líneas sin un solo test                                                                                                    | SEC-09   |
| 9   | **Validar tipo y tamaño en `proyectos/{id}/cde/*`** (`storage.rules:91-93`), el único match sin validación                                                                                                                                    | §3.5     |

### 🟡 Este MES

| #   | Acción                                                                                                                                                         | Hallazgo       |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| 10  | **Envolver el gate F30-1 en `runTransaction`** (`SubcontratoRepo.ts:177-227`)                                                                                  | SEC-06         |
| 11  | **Rate limit por usuario en las rutas mutantes de `portal/*` y `rrhh/*`**, reutilizando `RATE_LIMIT_CONFIGS`                                                   | SEC-07         |
| 12  | **Cerrar `'unsafe-inline'` en `script-src`** con nonces por request vía `proxy.ts:207`                                                                         | SEC-08         |
| 13  | **Restringir `legal_docs` a `image/jpeg\|png\|webp`** (quitar SVG) y **eliminar `X-XSS-Protection`**                                                           | SEC-13, SEC-15 |
| 14  | **Sanitizar de verdad en servidor** en `src/lib/security.ts:17-40` o eliminar `sanitize()` y `isomorphic-dompurify` si no se usan                              | SEC-12         |
| 15  | **Consolidar la política de privacidad** en una sola ruta; eliminar el fallback `orgPersonalId(uid)` en `apus/[id]`                                            | SEC-14, SEC-16 |
| 16  | **Verificar y documentar el registro de subencargados** (DPA con Resend, Anthropic, Google, Vercel) y **publicar el canal de derechos ARCO** para trabajadores | §3.10          |
| 17  | **Definir y automatizar la política de retención** con un job de borrado/anonización sobre Firestore y Storage                                                 | §3.10          |
| 18  | **Inscribirse en el registro de la Agencia de Protección de Datos Personales** y etiquetar por sensibilidad los documentos de salud y previsión                | §3.10          |

---

## 6. CONCLUSIÓN

ObraPro Chile tiene una postura de seguridad **sustancialmente correcta**, y en varios mecanismos concretos —frontera de identidades, revocación en el offboarding, default-deny de Storage, hash-chain transaccional, CSP acotada, cifrado de credenciales DTE— **por encima del estándar de la industria**. Los hallazgos de severidad media son residuales y ninguno rompe el aislamiento multi-tenant.

**La concentración de riesgo está en un solo lugar:** el control de _autenticidad del emisor_ de la asistencia. Todo lo demás de esa cadena está bien construido —transaccional, con reloj de servidor, criptográficamente correcto— y sin embargo sirve de poco si cualquiera puede escribirle dentro. Esa es la definición exacta de un control de seguridad que aparenta funcionar, que es la clase de defecto que más caro sale.

Con SEC-01 cerrado, SEC-02/03/04 esta semana y la verificación de las variables de entorno en producción, **sí es aceptable que esto maneje datos de trabajadores y facturación**.

---

_Auditoría de revisión estática. No se ejecutaron pruebas de penetración ni se accedió a sistemas en producción. Las afirmaciones marcadas como "no puedo confirmar" (variables de Vercel, DPAs firmados) requieren verificación operativa._
