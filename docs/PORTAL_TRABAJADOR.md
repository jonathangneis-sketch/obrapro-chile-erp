# Portal del Trabajador y emisión de liquidaciones

**Fecha:** ago-2026 · **Estado:** implementado y verificado
**Módulos:** RRHH · Liquidaciones · Portal · Auth · Storage

---

## 1. Qué problema resuelve

La liquidación de sueldo tenía tres agujeros:

1. **El PDF se generaba en el navegador** (`jsPDF` dentro de
   `dashboard/rrhh/liquidaciones/page.tsx`) y solo se descargaba al disco de quien apretaba el
   botón. No quedaba archivado, no tenía sello de integridad y **el trabajador nunca lo recibía**.
2. **`/api/rrhh/notificar` mentía**: respondía `200 OK` con "se notificó exitosamente a N
   trabajadores" sin enviar ningún correo (ya estaba neutralizado con un `501`).
3. **El portal era una simulación**: el login guardaba el RUT en `localStorage` sin validar
   contraseña — escribir el RUT de un compañero bastaba para ver sus liquidaciones. El botón
   "Firmar" cambiaba el estado en memoria con un `setTimeout` y una IP escrita a mano.

---

## 2. Decisiones de arquitectura

### 2.1 La cuenta del trabajador NO es un usuario del ERP

|                          | Staff del ERP                              | Trabajador (portal)                          |
| ------------------------ | ------------------------------------------ | -------------------------------------------- |
| Claims                   | `organizationId`, `role`, `rolAplicacion`  | `portal:true`, `portalOrgId`, `trabajadorId` |
| ¿En `.members` del org?  | Sí                                         | **No**                                        |
| ¿Lee Firestore directo?  | Sí, bajo las Rules                         | **Nunca** — solo vía `/api/portal/*`          |
| Instancia de Auth        | app principal                              | app secundaria `portal-trabajador`            |

**Por qué el claim se llama `portalOrgId` y no `organizationId`:** `isMiembro()` en
`firestore.rules` compara contra `organizationId`. Si el trabajador tuviera ese claim podría leer
desde la consola del navegador la **nómina completa** (`trabajadores`: RUT, sueldos, AFP,
previsión) y todo lo que ese helper protege — la misma fuga que las reglas ya corrigieron dos veces
por la vía de las sesiones anónimas.

Como refuerzo, `isAuth()` ahora excluye explícitamente los tokens de portal, de modo que cualquier
regla futura basada en `isAuth()` los deje fuera por defecto (fail-closed).

**Instancia de Auth separada:** si el portal usara `@/lib/firebase`, entrar al portal cerraría la
sesión del ERP en ese navegador y viceversa — cotidiano en una obra donde se comparte el equipo.

### 2.2 Dos hashes, no uno

| Hash            | Qué es                                                | ¿Impreso en el PDF?                              |
| --------------- | ----------------------------------------------------- | ------------------------------------------------ |
| `contenidoHash` | SHA-256 del payload canónico de los datos             | **Sí**, como código legible `XXXX-XXXX-XXXX-XXXX` |
| `pdfHash`       | SHA-256 de los bytes del archivo                      | **No** — imposible: escribirlo cambia los bytes   |

El payload canónico **excluye** `estado`, `firmadaEn`, `notificadaEn` y `pdfStoragePath`: que el
trabajador firme no debe invalidar el código impreso en el papel que acaba de firmar.

### 2.3 Sin sello "SII"

El diseño original traía un sello *"Documento Verificado · SII"*. Según
`docs/audit/12_INTEGRATION_MAP.md` la integración con el SII es un **mock**, y además una
liquidación de sueldo **no es un DTE** — el SII no la valida ni con integración real. El sello dice
*"Firmado electrónicamente por ObraPro ERP… No constituye una validación del Servicio de Impuestos
Internos ni de la Dirección del Trabajo"*, y el QR apunta a la verificación propia del sistema.

### 2.4 Nada de URLs firmadas de Storage

El PDF se sirve por `/api/portal/liquidaciones/[id]/pdf`, que re-verifica identidad en cada
descarga. Una URL firmada es un **permiso portable**: quien la reciba (reenvío de correo, historial
del navegador en un equipo compartido, log de un proxy) abre la liquidación sin sesión.

`storage.rules` cierra explícitamente `organizaciones/{orgId}/liquidaciones/{file}` con
`allow read, write: if false` — el Admin SDK no pasa por las reglas, así que el flujo funciona
igual. Abrirlo a `isMiembro(orgId)` daría a cualquier miembro (incluido un rol operativo sin acceso
a nómina) la remuneración de todos sus compañeros.

### 2.5 Generador de QR propio, sin dependencias

El QR se genera con `src/lib/utils/qrMatrix.ts` (implementación de ISO/IEC 18004 en modo byte) y se
dibuja como **rectángulos SVG** dentro del PDF.

- La alternativa era el paquete `qrcode` de npm, que arrastra `pngjs`, `dijkstrajs`, `encode-utf8` y
  `yargs` para producir un único código de ~75 caracteres.
- Dibujarlo como vectores en vez de incrustar un PNG lo mantiene nítido a cualquier zoom y a
  cualquier resolución de impresora — que es de lo que depende que una cámara lo lea desde el papel.
- `matrizARectangulos()` fusiona módulos contiguos: el QR de una liquidación pasa de ~700 nodos a
  354, sin ninguna diferencia visual.

---

## 3. Flujo completo

```
RRHH: Liquidaciones → "Emitir y enviar"
  ↓ POST /api/rrhh/liquidaciones/[id]/emitir      (verifica rol de nómina)
  ↓ liquidacionEmisionService
  ├─ valida: ¿ya firmada? → 409, no se re-emite
  ├─ contenidoHash = SHA-256(payload canónico)    → código XXXX-XXXX-XXXX-XXXX
  ├─ renderiza PDF (react-pdf, Node) con QR → /portal/verificar/{id}?c=CODIGO
  ├─ pdfHash = SHA-256(bytes)
  ├─ sube a Storage: organizaciones/{org}/liquidaciones/{id}.pdf
  ├─ persiste pdfStoragePath + hashes + estado "emitida"
  ├─ envía correo (Resend) con PDF adjunto + enlace al portal
  │    └─ solo si el envío se acepta → escribe notificadaEn
  └─ registra en audit_log

Trabajador: correo → /portal/login (Firebase Auth real)
  ↓ /portal → GET /api/portal/liquidaciones   (filtra por su claim trabajadorId)
  ├─ ve el desglose de haberes y descuentos
  ├─ descarga el PDF (streaming autenticado)
  └─ "Declarar recibida conforme" → POST .../firmar
       └─ fecha + IP del servidor, transacción anti-doble-firma, audit_log

Cualquiera con el papel: escanea el QR
  ↓ /portal/verificar/{id}?c=CODIGO   (público, sin sesión)
  ├─ código correcto + hash recalculado calza → "Documento auténtico"
  ├─ código correcto pero hash no calza       → "Los datos no coinciden"
  └─ muestra periodo, empresa, RUT enmascarado, si fue firmado. Nunca montos.
```

---

## 4. Archivos

### Nuevos

| Archivo | Rol |
| --- | --- |
| `src/lib/utils/qrMatrix.ts` | Generador de QR sin dependencias (**probado contra vectores de referencia**) |
| `src/lib/domain/hr/liquidacionVerificacion.ts` | Payload canónico + código de verificación (**puro, probado**) |
| `src/lib/services/pdf/generators/LiquidacionPdfDocument.tsx` | Documento PDF: dona de resumen, sparkline de histórico, sello y QR |
| `src/lib/services/pdf/liquidacionPdfService.ts` | Render server-side, hashes, subida a Storage |
| `src/lib/repositories/LiquidacionAdminRepository.ts` | Firestore server-side (Admin SDK) |
| `src/lib/services/liquidacionEmisionService.ts` | Caso de uso: emitir + notificar + auditar |
| `src/lib/services/portalTrabajadorService.ts` | Alta/baja de cuentas de portal |
| `src/lib/services/email/liquidacion.ts` | Correo de liquidación (Resend) |
| `src/lib/services/email/portalTrabajador.ts` | Correo de activación de cuenta |
| `src/lib/auth/apiSession.ts` | `verificarSesionStaff` / `verificarSesionPortal` |
| `src/lib/utils/appOrigin.ts` | Origen público sin host-header injection |
| `src/lib/firebasePortal.ts` | Instancia de Auth aislada del portal |
| `src/hooks/usePortalSession.ts` | Sesión + `authFetch` del portal |
| `src/components/portal/PortalHeader.tsx` | Cabecera y navegación del portal |
| `src/components/rrhh/PortalAccesoCard.tsx` | Habilitar/revocar portal desde la ficha |
| `src/app/portal/verificar/[id]/page.tsx` | Verificación pública (destino del QR) |
| `src/__tests__/qrMatrix.test.ts` | 12 pruebas del generador de QR |
| `src/__tests__/liquidacionVerificacion.test.ts` | 13 pruebas del núcleo determinístico |

### Rutas API

| Ruta | Quién | Qué hace |
| --- | --- | --- |
| `POST /api/rrhh/liquidaciones/[id]/emitir` | staff (SUPER_ADMIN, ADMIN, RRHH, CONTADOR) | Genera el PDF oficial, lo archiva y lo envía |
| `GET /api/rrhh/liquidaciones/[id]/pdf` | staff | Descarga **el mismo** PDF que recibió el trabajador |
| `POST` / `DELETE /api/rrhh/trabajadores/[id]/portal` | staff | Habilita / revoca el portal |
| `GET /api/portal/liquidaciones` | trabajador | Sus liquidaciones (sin borradores) |
| `GET /api/portal/liquidaciones/[id]/pdf` | trabajador | Streaming autenticado del PDF |
| `POST /api/portal/liquidaciones/[id]/firmar` | trabajador | "Recibí conforme" — fecha e IP del servidor |
| `GET /api/portal/perfil` | trabajador | Sus datos (cuenta bancaria enmascarada) |
| `GET /api/portal/verificar/[id]?c=CODIGO` | público | Verificación del documento impreso |

### Modificados

`remuneracionesTypes.ts` (`pdfStoragePath`, `pdfHash`, `contenidoHash`, `emitidaEn`) ·
`types/rrhh.ts` (`portalUid`, `portalEmail`, `portalInvitadoEn`) · `firebaseAdmin.ts`
(`adminStorage()`) · `portal/login`, `portal/page`, `portal/layout` · `dashboard/rrhh/liquidaciones`
(botón "Emitir y enviar", columna **Entrega**, eliminado el jsPDF del cliente) ·
`dashboard/rrhh/trabajadores/[id]` (tarjeta de portal) · `firestore.rules` · `storage.rules` ·
`.env.example`

---

## 5. Criterios de seguridad aplicados

- **Nunca se reporta un envío que no ocurrió.** Si Resend falla o falta la clave, `notificadaEn`
  **no** se escribe y la UI dice *"emitida, pero NO se pudo avisar al trabajador"*.
- **La firma es única.** Transacción que rechaza la segunda firma: un doble clic no debe reescribir
  la fecha original y destruir la evidencia.
- **Una liquidación firmada no se re-emite.** Para corregir, se emite un documento nuevo.
- **404 uniforme** para "no existe" / "otra empresa" / "otro trabajador": la ruta no es un oráculo.
- **Sin enumeración de cuentas** en login ni en recuperación de contraseña.
- **El correo de invitación nunca lleva una contraseña**, solo un enlace de un solo uso.
- **El enlace de activación no entra a la bitácora** — quien la leyera podría tomar la cuenta.
- **IP del servidor** para la firma; el cliente no elige su propia IP.
- **Rate limiting**: emisión 30/min por usuario, invitación 20/min, firma 20/min, verificación
  pública 20/min por IP.
- **Cuenta bancaria enmascarada** en el portal (solo últimos 4 dígitos).
- **Un correo de staff del ERP no sirve para el portal** (pisarle los claims lo expulsaría de su
  organización), y **un correo ya asignado a otro trabajador se rechaza**.
- **`revocar()`** deshabilita la cuenta y revoca refresh tokens: la sesión abierta en el teléfono
  deja de funcionar de inmediato.
- **El trabajador finiquitado conserva acceso** a su historial; se bloquea el alta solo para
  "inactivo" y "suspendido".

---

## 6. Verificación realizada

Ejecutada sobre una instalación limpia con `npm ci` (versiones exactas de `package-lock.json`):

- **TypeScript:** `tsc -p tsconfig.json --noEmit` → **0 errores en todo el proyecto**.
- **Pruebas:** `vitest run` → **698 de 700 pasan**. Los 2 fallos son anteriores a este trabajo (ver
  sección 8).
- **Generador de QR:** además de los vectores de referencia del test, se comprobó que **36 códigos
  (9 textos × 4 niveles de corrección) se decodifican correctamente con un lector real** (`jsQR`),
  incluyendo la selección automática de máscara.

La comparación contra la implementación de referencia detectó **dos errores propios** que un test de
"no lanza excepción" no habría visto — en ambos el QR se generaba sin error y era ilegible:

1. El recorrido en zigzag saltaba mal la columna del patrón de tiempo y dejaba la columna 0 sin
   escribir.
2. La tabla de bloques de corrección del nivel H estaba desplazada desde la versión 8.

---

## 7. Puesta en marcha

```bash
# 1. No hay dependencias nuevas que instalar.

# 2. Variables en .env.local (ver .env.example, secciones 6 y 6.b)
NEXT_PUBLIC_APP_URL="https://tu-dominio.cl"   # de aquí sale el QR impreso: no dejar en localhost
RESEND_API_KEY="..."                          # sin esto no sale ningún correo
RESEND_FROM_LIQUIDACIONES="ObraPro <liquidaciones@obrapro.cl>"
LIQUIDACION_EMAIL_ADJUNTAR_PDF="true"

# 3. Desplegar reglas (cambiaron firestore.rules y storage.rules)
npx firebase deploy --only firestore:rules,storage

# 4. Pruebas
npm test
```

---

## 8. Hallazgos anteriores a este trabajo

Detectados durante la verificación. **Dos ya corregidos, dos pendientes de decisión.**

### Corregidos

**`organizationId` inexistente en dos pantallas de RRHH** — `dashboard/rrhh/asistencia/page.tsx` y
`dashboard/rrhh/contratos/page.tsx` hacían `const { organizationId } = useAuth()`, pero
`AuthContextType` nunca expuso esa propiedad a nivel raíz: la tenancy vive en `sesion.organizationId`.
El destructuring devolvía `undefined`, el `if (!organizationId) return` cortaba siempre y **ambas
pantallas se quedaban cargando para siempre**, sin error visible en consola. Corregido a
`sesion?.organizationId`.

### Pendientes de decisión (no se tocaron: requieren saber dónde vive el dato)

**Colección `recursos` sin regla en Firestore** — `firestoreRulesCoverage.test.ts` falla porque
`APURepository.ts` y `lib/import/importer.ts` escriben en la colección `recursos`, mientras
`firestore.rules` solo autoriza `resources` (que usan `ResourceRepository.ts` y
`api/auth/delete-account`). Es el mismo patrón de "hogar partido" que ya está documentado para
`users` / `usuarios` en `AuthContext.tsx`. **En producción Firestore rechaza esas operaciones.**
Decidir cuál es la colección canónica antes de tocar nada.

**Firma XML del SII rota** — `src/workers/__tests__/signInvoice.test.ts` falla con
`digestAlgorithm is required`. `signInvoice.advanced.ts` llama a `sig.addReference(xpath, [transforms])`
con la firma antigua de `xml-crypto`; la versión instalada (v6) exige pasar `digestAlgorithm` en un
objeto de opciones. Es deriva de API de la dependencia. Se deja sin tocar por ser código de firma
tributaria: conviene arreglarlo con la documentación de `xml-crypto` v6 a la vista y un caso de
prueba real.
