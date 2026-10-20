# 16 — Portal del Trabajador: qué falta para que quede 100 % operativo

> Auditoría de código (oct-2026). Cada punto dice **qué se verificó** (archivo y
> comportamiento) y **qué se hizo**. Los pendientes están ordenados por el daño
> real al cliente: primero lo que rompe la confianza o la ley, después lo que
> rompe la operación diaria en obra.

---

## 1. Lo que YA estaba bien (verificado, no supuesto)

| Área                      | Evidencia                                                                                                                                                                        |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identidad aislada         | `firestore.rules` excluye a las cuentas de portal (`!('portal' in request.auth.token)`): un token de trabajador no puede leer la nómina desde la consola.                        |
| Sesión real               | `usePortalSession` usa Firebase Auth (instancia secundaria `portal-trabajador`), no `localStorage`. El RUT no es la contraseña.                                                  |
| Aislamiento por inquilino | `verificarSesionPortal` exige `portal`, `portalOrgId` y `trabajadorId`; el `organizationId` sale del token, nunca del cuerpo.                                                    |
| Firma con PIN real        | `pinFirma.ts`: `scrypt` + salt por trabajador, `timingSafeEqual`, 6 dígitos para PIN nuevos, bloqueo de 15 min tras 5 intentos, fail-closed. Cambiar un PIN exige el PIN actual. |
| Marcaje auditado          | `/api/portal/asistencia`: cadena de hashes SHA-256 con _tail_, hora del servidor, geocerca informativa, cola de comprobantes de correo.                                          |
| Vacaciones reales         | `/api/portal/solicitudes` calcula el saldo con el mismo motor que RR.HH. (`saldoFeriado`), no un número inventado.                                                               |
| Derechos ARCOP            | `derechosArcop.ts` + panel de RR.HH. con plazo de 30 días y aviso por correo.                                                                                                    |
| Documentos                | Contratos, finiquitos, liquidaciones, certificados (antigüedad y cotizaciones) y sus PDF.                                                                                        |
| Verificación pública      | `/portal/verificar/[id]` valida un documento impreso sin sesión.                                                                                                                 |
| Cobertura de tests        | 30 rutas `/api/portal/*` con tests propios.                                                                                                                                      |

**Conclusión:** el portal no estaba "a medias". Estaba bien construido en lo
funcional y con huecos graves en lo que hace que una cuenta sea segura.

---

## 2. Lo que estaba ROTO y se corrigió en esta tanda

### 2.1 La clave inicial se derivaba del RUT — **crítico**

`habilitarPorRut` usaba `rutLimpio.substring(0, 6)` como contraseña. El RUT
está en la ficha, en el contrato y en la credencial de la obra: **cualquiera
que supiera el RUT de un compañero podía entrar y ver sus liquidaciones**.
La tarjeta de RR.HH. incluso lo anunciaba: "clave inicial de 6 dígitos (los
primeros 6 números del RUT)".

Corregido:

- `src/lib/auth/claveInicial.ts`: clave inicial **aleatoria** de 8 caracteres
  (alfabeto sin `0/O/1/I/l`, con al menos una letra y un dígito).
- `src/lib/portal/clave.ts`: política de contraseña (largo, letra + número, y
  que **no** sea el RUT ni una clave obvia).
- La tarjeta de RR.HH. ya no promete lo que no ocurre.

### 2.2 El portal prometía un cambio de clave que no existía — **crítico**

La tarjeta decía _"Se le pedirá cambiar esta clave al ingresar por primera
vez"_. No existía ni la pantalla ni el endpoint: la clave que conocía RR.HH.
quedaba vigente **para siempre**.

Corregido:

- `POST /api/portal/clave` (nuevo): valida la política, cambia la contraseña,
  limpia el claim `debeCambiarClave`, revoca las sesiones abiertas y audita
  (nunca escribiendo la contraseña).
- `/portal/cambiar-clave` (nueva pantalla), enlazada desde «Más».
- `usePortalSession` lee el claim del token y expone `debeCambiarClave`.
- `PortalGuard` (nuevo) centraliza las tres reglas de sesión del portal.

### 2.3 El cambio de clave se exigía solo en la pantalla — **alto**

Si el bloqueo estaba en el navegador, bastaba llamar a
`/api/portal/liquidaciones` a mano para saltarlo. Ahora **el servidor** es el
que manda: `verificarSesionPortal` responde 403 con `debeCambiarClave` a todas
las rutas del portal, salvo la que cambia la clave. Las cuentas antiguas (sin
claim) también se bloquean: si son sintéticas, su clave pudo derivarse del RUT.

### 2.4 Habilitar el acceso dejaba la cuenta anterior VIVA — **alto**

`invitar` (correo) y `habilitarPorRut` sobrescribían `portalUid` pero **no
deshabilitaban la cuenta anterior**: quedaban dos identidades activas de la
misma persona, con claims `{ portal, trabajadorId }`, viendo los mismos
documentos. Y «revocar» solo deshabilitaba la última: el acceso revocado no
se revocaba.

Corregido en `portalTrabajadorService.ts`:

- `cerrarCuentaAnterior()`: deshabilita y revoca la cuenta previa antes de
  publicar la nueva vinculación. Si no se puede cerrar, la operación falla
  (fail-closed).
- Re-invitar una cuenta revocada ahora la **rehabilita** (antes generaba el
  enlace de activación y la dejaba deshabilitada: el trabajador no podía
  entrar aunque RR.HH. lo creyera resuelto).

### 2.5 Revocar no soltaba el vínculo de la ficha — **medio**

`revocar` deshabilitaba la cuenta en Firebase Auth pero dejaba `portalUid` en
la ficha: la tarjeta de RR.HH. seguía diciendo «Habilitado» con el acceso ya
cortado. Ahora `desvincularCuentaPortal()` (en el repositorio, no a mano)
limpia el vínculo. La cuenta de Auth **no** se borra: las firmas ya firmadas
siguen apuntando a ese uid.

### 2.6 Una denuncia Ley Karin no avisaba a nadie — **alto (legal)**

`POST /api/portal/ley-karin` guardaba la denuncia en la colección correcta y
generaba el token de seguimiento, pero **no notificaba a RR.HH.** La Ley
21.719 exige accionar dentro de 3 días hábiles: un aviso que llega un día
después ya come un día de plazo.

Corregido: `src/lib/services/email/leyKarin.ts` + `notificarDenunciaKarinRecibida`,
con el mismo orden de destinatarios que usa el resto del proyecto
(`emailRrhh → emailContacto → emailAdmin`). Si no hay correo configurado, se
avisa por log (nunca en silencio). El envío se movió a
`src/lib/services/email/enviarEmail.ts`, compartido por todos los correos.

### 2.7 Recuperación de contraseña que no llevaba a ningún lado — **medio**

Las cuentas por RUT usan el correo sintético `rut@portal.obrapro.cl`, que no
es un buzón: el enlace de recuperación se iba a la nada. Ahora la pantalla de
login dice la verdad: **la clave de una cuenta por RUT la restablece RR.HH.**
El enlace de Firebase se sigue usando para las cuentas con correo real.

---

## 3. Lo que falta (pendientes reales, con su coste)

Ordenado por daño. El estado de cada punto va en la columna «Pendiente»: los
marcados «RESUELTO» ya no son trabajo abierto.

> **Actualización 19-10 (segunda tanda):** P2, P3 y P6 quedaron **resueltos** (ver
> «3.1»). Siguen pendientes P1 (operación manual), P5, P7 y P8.
>
> **Actualización 19-10 (tercera tanda):** P4 queda **resuelto** (ver «3.2»).
>
> **Actualización 19-10 (cuarta tanda):** P5 queda **resuelto** (ver «3.3»). Siguen pendientes P1 (operación manual), P7 y P8.

| #   | Pendiente                                                 | Por qué importa                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Coste                   |
| --- | --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| P1  | **Rotar las claves ya creadas**                           | Las cuentas habilitadas antes de esta tanda siguen con la clave derivada del RUT. El bloqueo nuevo obliga a cambiarla, pero un atacante que se adelante puede tomar la cuenta. Hay que presionar «Restablecer clave» en cada ficha.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Operación manual, 1 día |
| P2  | **Marcaje sin señal (cola offline)** — RESUELTO           | Se implementó la cola de persistencia local en `src/lib/portal/colaOffline.ts` (IndexedDB prioritario con fallback transparente a `localStorage`/memoria y orden FIFO estricto), el hook `useSincronizadorOffline.ts` con sincronización automática al recuperar cobertura y backoff ante fallos transitorios, y el cableado en `MarcarAsistencia.tsx` + `/portal/asistencia` que permite marcar sin conexión (código local `OFF-XXXX`) y sincronizar de forma desatendida.                                                                                                                                                                                                                                                 | 1 sprint                |
| P3  | **Notificación huérfana** — RESUELTO                      | _Corregido el 19-10: la primera versión de este documento exageró el hueco._ Verificado leyendo el código: las **liquidaciones sí se notifican solas** (`liquidacionEmisionService.emitirYNotificar`, con el correo del trabajador y el PDF adjunto), y contrato y finiquito tienen su propia función cableada (`notificarContratoCreado`, `notificarFiniquito`) con botón explícito de RR.HH. `notificarDocumentoParaFirmar` era una función **genérica y duplicada** que nunca se conectó: se **eliminó** (código muerto) y `SIN_LLAMADOR_CONOCIDO` quedó vacía.                                                                                                                                                          | 1 día                   |
| P4  | **Cancelación ARCOP para el trabajador** — RESUELTO       | La Ley 21.719 promete cinco derechos. El portal entrega Acceso y Portabilidad, y tramita Rectificación, Oposición **y ahora Cancelación**. El comentario del código afirmaba que había un botón «Eliminar Cuenta y Datos», pero estaba en el perfil del ERP (borra la cuenta del usuario de la constructora, no la del trabajador): el portal no tenía ninguna vía de Cancelación. Se resolvió metiendo Cancelación en la misma cola de solicitud formal (mismo plazo de 30 días, misma bandeja de RR.HH.), porque para un trabajador la supresión choca con obligaciones legales de conservación y decide el Responsable del Tratamiento, no el sistema. La pantalla advierte **antes** de pedirlo qué no se puede borrar. | 0,5 sprint              |
| P5  | **Aviso de plazo y seguimiento en Ley Karin** — RESUELTO  | La pantalla `/portal/ley-karin` desglosa de forma estructurada los plazos perentorios en días hábiles (3 días hábiles para medidas cautelares de resguardo y derivación/inicio de investigación; 30 días hábiles de investigación interna) y proporciona una herramienta interactiva de consulta de estado por código de seguimiento (`KARIN-AAAA-XXXXX`), informando la etapa procesal, las fechas y los plazos legales aplicables con aislamiento multitenant.                                                                                                                                                                                                                                                            | 2 días                  |
| P6  | **El acceso al portal sobrevive al finiquito** — RESUELTO | `RRHHDocumentosRepository.crearFiniquito` deja al trabajador «inactivo» en una escritura atómica, pero la cuenta de portal **sigue viva**. **No se puede resolver revocando en el mismo acto** — el finiquito se entrega y se firma _por el portal_, así que cortarle el acceso el mismo día impide firmar. Se resolvió con **revocación manual asistida**: no se toca el portal al emitir el finiquito y la ficha de RR.HH. muestra el aviso (`avisoPortalFiniquito`) que explica por qué y qué hacer después.                                                                                                                                                                                                             | decisión + 2 días       |
| P7  | **Riesgo de fuerza bruta en el login**                    | El login va por el SDK cliente de Firebase (sin límite propio). Las APIs sí tienen rate limit.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | 2 días                  |
| P8  | **Pruebas de las pantallas del portal**                   | Las rutas API están bien cubiertas; las pantallas (React) no tienen tests de render ni de flujo. El guard de sesión es código nuevo sin cobertura de UI.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | 1 sprint                |

### 3.1 Resueltos en esta tanda (19-10, segunda pasada)

**P2 — marcaje sin señal (cola offline).**

- `src/lib/portal/colaOffline.ts`: almacenamiento local persistente con IndexedDB + fallback a `localStorage` y memoria volátil en SSR. Orden FIFO por `timestampOfflineMs`, fotos comprimidas y geolocalización satelital preservadas.
- `src/hooks/useSincronizadorOffline.ts`: escucha online/offline, drena la cola contra `POST /api/portal/asistencia` respetando `timestampOffline`, descarta errores 4xx definitivos y reintenta con backoff en fallas de red.
- `src/components/portal/asistencia/MarcarAsistencia.tsx` + `src/app/portal/asistencia/page.tsx`: captura el marcaje de inmediato sin señal o tras fallo de fetch en obra, entrega comprobante provisional `OFF-XXXX`, previene peticiones GET fallidas en offline y muestra banner visual de sincronización. Tests unitarios en `colaOffline.test.ts`.

**P3 — notificación huérfana.** `notificarDocumentoParaFirmar` era una función
genérica, sin llamador, **duplicada** por las dos específicas que sí están
cableadas:

- contrato → `notificarContratoCreado` (POST `/api/rrhh/contratos/[id]/notificar`)
- finiquito → `notificarFiniquito` (POST `/api/rrhh/finiquitos/[id]/notificar`)

No tenía hogar real, así que se **eliminó** (junto con `htmlDocumentoParaFirmar`
y `NotificacionDocumentoParams`, que solo existían para alimentarla). En
`src/__tests__/cableado.test.ts`, `SIN_LLAMADOR_CONOCIDO` quedó vacía: a partir
de ahora **cualquier** notificación sin llamador hace fallar la suite, sin lista
de excepciones que la tape.

**P6 — el portal sobrevive al finiquito.** Se implementó la **opción 2
(revocación manual asistida)**:

- `src/lib/rrhh/portalFiniquito.ts` — `avisoPortalFiniquito({ estado, tienePortal })`
  (función pura, con tests): devuelve el aviso solo si el trabajador está
  «inactivo»/«finiquitado» **y** conserva portal.
- `PortalAccesoCard` muestra ese aviso en la ficha de RR.HH.
- **No se revoca nada automáticamente.** El trabajador entra a leer el
  finiquito, revisa las causales (Art. 159/160/161 CT) y firma con su PIN. RR.HH.
  revoca con el botón «Revocar acceso» que ya existía, cuando el documento está
  firmado o ratificado. Sin lecturas extra en Firestore por request y sin jobs
  de fondo.

### 3.2 Resuelto en esta tanda (19-10, tercera pasada)

**P4 — Cancelación ARCOP para el trabajador.**

El defecto: la política de privacidad promete cinco derechos ARCOP a los
trabajadores, pero el portal solo cubría cuatro. Acceso y Portabilidad se sirven
en `/portal/mis-datos`; Rectificación y Oposición se tramitan en
`/portal/derechos-arcop`. **Cancelación no tenía ninguna vía en el portal**: el
«Eliminar Cuenta y Datos» que el código daba por existente es
`POST /api/auth/delete-account`, y borra la cuenta del usuario de la
constructora, no la del trabajador.

Por qué NO se puso un botón de borrado inmediato: para un trabajador la
supresión casi nunca es incondicional. La Ley 21.719 admite conservar los datos
necesarios para cumplir una obligación legal del responsable —el mismo criterio
que ya documenta `retencionDocumental.ts`—: nómina y cotizaciones (Art. 54 CT),
contrato (Art. 9 CT), finiquito (Art. 177 CT), asistencia (Art. 33 CT) y
documentos tributarios (Art. 200 Código Tributario). Borrarlos a pedido del
titular dejaría a la empresa sin cómo acreditar que pagó sueldos y destruiría la
prueba que protege al propio trabajador. Decidir qué se conserva es del
Responsable del Tratamiento, no del sistema.

Lo implementado:

- `DERECHOS_CON_SOLICITUD` (`src/lib/domain/legal/derechosArcop.ts`) ahora es
  `["rectificacion", "cancelacion", "oposicion"]`. El motor de plazo
  (`calcularPlazoArcop`), las etiquetas (`LABEL_DERECHO`) y la bandeja de RR.HH.
  ya estaban parametrizados por `DerechoArcop`, así que Cancelación entra a la
  misma cola de 30 días sin motor nuevo.
- `explicarCancelacionTrabajador()` (función pura, con tests): el texto que se
  le muestra al titular **antes** de pedirlo, con las normas de conservación
  explícitas — no después, cuando ya esperaba otra cosa.
- `/portal/derechos-arcop`: tercera opción «Borrar mis datos», con la
  explicación como aviso visible.
- Panel de RR.HH. (`/dashboard/rrhh/derechos-arcop`): nota específica para
  Cancelación («Acoger» no borra solo: hay que decir en la respuesta qué se
  conserva y con qué fundamento).

El docstring de `derechosArcop.ts` que afirmaba la existencia del botón en el
portal se corrigió: queda dicho qué hacía realmente ese botón y por qué no
servía para el trabajador.

### 3.3 Resuelto en esta tanda (19-10, cuarta pasada)

**P5 — Plazos y seguimiento en Ley Karin.**

El defecto: la pantalla `/portal/ley-karin` derivaba a la Dirección del Trabajo
y al canal interno pero no informaba con claridad los plazos legales perentorios
que obligan al empleador (dejando al trabajador en la incertidumbre sobre qué
esperar tras denunciar), ni entregaba ninguna vía para consultar el estado de una
denuncia hecha con su código de seguimiento (`KARIN-AAAA-XXXXX`).

Lo implementado:

- **Desglose normativo de plazos legales (Ley N° 21.643):**
  - **3 días hábiles:** plazo perentorio para la adopción obligatoria de medidas
    de resguardo inmediatas hacia la víctima (Art. 211-B inc. final Código del
    Trabajo).
  - **3 días hábiles:** decisión obligatoria de remitir los antecedentes a la
    Inspección del Trabajo o abrir investigación interna reservada (Art. 211-C
    Código del Trabajo).
  - **30 días hábiles:** plazo máximo legal para concluir la investigación interna.
  - **2 días hábiles:** remisión de las conclusiones del informe a la DT.
  - **Garantías fundamentales:** reserva absoluta y prohibición total de represalias.
- **Herramienta interactiva de consulta de estado:**
  - `GET /api/portal/ley-karin?token=...`: valida el formato del token, consulta
    la colección canónica `denuncias_karin` y devuelve el estado público (`recibida`,
    `en_investigacion`, `resuelta`), tipo de denuncia y fecha, con aislamiento
    multitenant estricto (no expone denuncias de otra empresa).
  - Consulta desatendida de denuncias propias no anónimas asociadas al trabajador
    de la sesión.
  - En la pantalla `/portal/ley-karin`, formulario con `CampoTexto` y tarjetas
    visuales que explican la etapa procesal y el plazo legal en curso.
- **Tests unitarios:**
  - `src/app/api/portal/ley-karin/__tests__/route.test.ts` con cobertura de consulta
    de token válido, rechazo de formato inválido y aislamiento multitenant.

---

## 4. Dependencias externas (no son código)

- **Correo**: `RESEND_API_KEY` debe estar configurada. Sin ella, los avisos se
  registran en el log y el flujo sigue; **nadie recibe el correo**.
- **Correo RR.HH. por organización**: `emailRrhh` (o `emailContacto`/`emailAdmin`)
  debe estar en la ficha de la organización. Sin eso, las denuncias Ley Karin y
  las solicitudes ARCOP quedan registradas pero nadie es notificado (queda en
  el log).
- **Correo real del trabajador**: sin correo, la cuenta vive con el RUT y la
  recuperación la hace RR.HH.

---

## 5. Cómo verificar esta tanda

```bash
npx tsc --noEmit                 # 0 errores
npm run lint                     # 0 errores (1077 warnings preexistentes)
npx vitest run                   # 273 archivos · 3533 tests verdes
npm run build                    # compila
```

Tests nuevos que fijan el comportamiento:

- `src/lib/portal/clave.test.ts` — política de contraseña y claim de cambio.
- `src/app/api/portal/clave/__tests__/route.test.ts` — endpoint de cambio.
- `src/lib/auth/__tests__/sesionPortalClave.test.ts` — el bloqueo es del servidor.
- `src/__tests__/portalTrabajadorService.test.ts` — alta, restablecimiento,
  cierre de la cuenta anterior y revocación (este servicio **no tenía ningún
  test** antes).
- `src/app/api/portal/ley-karin/__tests__/route.test.ts` — el aviso a RR.HH. se
  manda al registrar la denuncia, y la denuncia se guarda igual si el aviso
  falla.
- `src/lib/rrhh/portalFiniquito.test.ts` — el aviso de P6 solo aparece cuando
  corresponde (término **y** portal vivo), y nunca en estados activos.
- `src/__tests__/cableado.test.ts` — `SIN_LLAMADOR_CONOCIDO` ahora **vacía**: la
  suite falla si aparece una notificación sin llamador (fue lo que detectó el
  código muerto de P3).

Tests de P4 (Cancelación ARCOP para el trabajador):

- `src/lib/domain/legal/__tests__/derechosArcop.test.ts` — `DERECHOS_CON_SOLICITUD`
  incluye `cancelacion` y deja fuera Acceso/Portabilidad; `explicarCancelacionTrabajador`
  nombra las normas de conservación y el plazo.
- `src/app/api/portal/derechos-arcop/__tests__/route.test.ts` — el POST acepta
  `cancelacion` y sigue rechazando `acceso`/`portabilidad`.
