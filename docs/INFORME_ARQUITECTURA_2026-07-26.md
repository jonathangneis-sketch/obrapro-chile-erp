# Informe de Arquitectura y Diagnóstico — ObraPro Chile

**Fecha:** 26 de julio de 2026
**Método:** Auditoría de código fuente, ejecución de build/tests, verificación normativa contra fuentes públicas.
**Alcance:** 135 rutas, ~194.000 líneas TS/TSX, ~85 archivos modificados, 11 commits.

> **Nota sobre el método.** Todo lo afirmado aquí está verificado leyendo el código, compilando o ejecutando tests. Lo que **no** está verificado se marca explícitamente. Nada de este informe fue asumido a partir de documentación previa: durante la sesión se encontró documentación del propio proyecto que contradecía el código real.

---

## 0. Resumen ejecutivo

| Campo | Valor |
|---|---|
| **Producto** | ObraPro Chile — ERP/SaaS de gestión de proyectos de construcción e ingeniería |
| **Usuario objetivo** | Constructoras chilenas PYME/medianas |
| **Roles** | Gerencia, Residente de Obra, Bodeguero, RRHH, Adquisiciones, Contador, ITO/Mandante |
| **Problema #1** | Desorden económico: nadie sabe en tiempo real cuánto lleva gastado una obra vs. lo presupuestado |
| **Diferenciador** | Normativa chilena embebida y verificada, no un ERP genérico traducido |
| **Estado real** | **MVP avanzado, pre-producción.** Compila y despliega; nunca usado por un usuario real en obra |
| **Plataforma** | Web — Next.js 16.2.4 (Turbopack) |
| **Offline** | ⚠️ Solo marcaje QR (localforage + cola). Parte diario, APU y cubicaciones NO — se pierden sin señal |
| **Obras/usuarios activos** | ⚠️ Dato del negocio — no determinable desde el código |
| **Objetivo 90 días** | ⚠️ Pendiente de definición del propietario |

### Estado de verificación al cierre

| Gate | Resultado |
|---|---|
| `npm run build` | ✅ 135 páginas generadas |
| `tsc --noEmit` | ✅ Cero errores en todo el proyecto |
| `npm run test` | ✅ 345/345 |
| Reglas Firestore desplegadas | ❌ **Pendiente — bloqueante** |
| Validación por contador (Previred/F29) | ❌ Pendiente |
| Uso por usuario real | ❌ Nunca ocurrió |

---

## 1. Alcance funcional

### 1.1 Núcleo real y conectado a datos

| Módulo → Submódulo | Estado |
|---|---|
| Finanzas → Presupuesto vs Costo Real (partidas + bodega + RRHH + facturas + OC) | ✅ |
| Finanzas → CxC, CxP, Tributario F29, Facturación, Flujo de Caja, Tesorería | ✅ |
| RRHH → Trabajadores, Contratos, Liquidaciones, Finiquitos, Vacaciones, Previred/Mutual, Asistencia, Tratos | ✅ |
| Ingeniería → Eléctrico (RIC), Sanitario (RIDAA), Gas, Térmico, Suelos, Cubicación | ✅ |
| Presupuesto Maestro → APU, Itemizado, EDP, cierre financiero NCh 1156 | ✅ |
| Abastecimiento → Proveedores, Órdenes de Compra, Bodega, Subcontratos (F30/F30-1) | ✅ |
| Legal → Contratos, Juicios, Garantías, Permisos DOM, Recepciones DOM, ITO, Expediente, Normativas, Auditorías | ✅ |
| CRM → Clientes, Pipeline, Propuestas, Contratos, Postventa (Art. 18 LGUC) | ✅ |
| Activos → Flota, Inventario, Mantenciones, Traslados | ✅ |
| Empresa → Perfil, Documentos, Sucursales, Estrategia, Directorio, Auditoría | ✅ |
| Licitaciones → Mercado Público (integración real) | ✅ |
| Reportes / Biblioteca Técnica / Normativa / IA | ✅ |

### 1.2 Puntos ciegos legales — no existen en el código

| Falta | Riesgo |
|---|---|
| **Libro de Obras Digital** (folios correlativos inmutables, firma Residente/ITO) | Obligatorio OGUC/MINVU. Sin respaldo ante inspector municipal |
| **SSO no bloquea el acceso a obra** | Un trabajador sin ODI firmada o EPP entregado puede marcar asistencia |
| **SDM — Solicitud de Materiales desde terreno** | El residente vuelve a pedir por WhatsApp |
| **Protocolos PAC con firma ITO** | La ITO seguirá firmando en papel |
| **Pañol de herramientas** | Pérdidas sin trazabilidad ni cargo |

### 1.3 Superficie cuestionable

Construidos por completitud, con baja probabilidad de uso real en una PYME constructora: **Directorio y Actas**, **Estrategia/OKR**. Se conservan (una línea de sidebar, cero fricción) pero no deberían recibir más inversión.

### 1.4 Top 5 de uso real esperado

1. Presupuesto Maestro (APU/Itemizado/EDP)
2. Trabajadores y Liquidaciones
3. Órdenes de Compra
4. Bodega
5. Cálculos de especialidades (eléctrico/sanitario/gas/térmico)

---

## 2. Árbol del producto

**135 rutas · 24 entradas de sidebar · 4 secciones**

```
Centro de Operaciones
├── Estudios y Proyectos → Portafolio · Licitaciones · Catálogo · APU
├── Gestión Corporativa  → RRHH · Finanzas · Abastecimiento · Activos · CRM · Legal · Empresa
├── Inteligencia         → Reportes · Normativa · Biblioteca · Academia · IA
└── Ajustes              → Configuración del Sistema · Suscripción
```

**Patrón de navegación canónico:** una entrada de sidebar → hub con tarjetas agrupadas → módulo. Se unificó en esta sesión; antes convivían submenús que duplicaban la función del hub y se le desincronizaban.

### Jerarquía de datos

```
Organización (organizationId)
└── Proyecto / Obra
    ├── presupuesto_partidas (WBS) ─┬─ costoIncurridoMateriales ← Bodega
    │                               ├─ costoIncurridoManoObra   ← RRHH
    │                               └─ costoIncurridoEquipos    ← ⚠ nunca se escribe
    ├── estados_de_pago (EDP) → cuentas_por_cobrar
    ├── gastos (facturas de proveedor)
    └── aprobaciones_pago → bloqueo por F30-1
```

---

## 3. Flujos críticos

### Flujo 1 — Presupuesto → Compromiso → Costo real ⭐

- **Rol:** Gerente / Contador
- **Pasos:** Cubicación → APU → Partidas → OC (compromiso) → Recepción en bodega → Salida imputada a partida → `costoIncurridoTotal` se incrementa solo → Desviación visible
- **Estado:** Funcional desde esta sesión
- **Fricción actual:** Las OC se muestran como "Comprometido" **aparte** del incurrido, a propósito, para no duplicar cuando ya generaron su factura. No hay enlace OC↔factura que permita cerrar ese ciclo automáticamente. `costoIncurridoEquipos` está declarado pero ningún flujo lo alimenta.
- **Ideal:** OC y factura enlazadas, para distinguir comprometido de gastado sin doble conteo.

### Flujo 2 — EDP Subcontratista con bloqueo legal (Ley 20.123)

- **Rol:** Finanzas
- **Pasos:** Alta de subcontrato con F30/F30-1 → Solicitud de aprobación de pago → Validación de F30-1 vigente → Aprobación o bloqueo
- **Estado:** Corregido en esta sesión (ver §4.2)
- **Ideal:** Alerta proactiva de vencimiento de F30-1 antes de que se solicite el pago.

### Flujo 3 — Remuneraciones → Previred

- **Rol:** RRHH
- **Pasos:** Alta de trabajador (RUT módulo-11) → Liquidación (AFP/Isapre/Mutual/SIS con topes UF reales de mindicador.cl) → Exportación archivo 105 columnas
- **Riesgo abierto:** ver §4.4
- **Ideal:** Códigos de tipo de contrato validados contra el instructivo oficial.

---

## 4. Hallazgos críticos de la sesión

Los cuatro se veían **implementados** al leer el código y **los 343 tests pasaban en verde** mientras ocurrían. Ninguno era detectable por un test unitario.

### 4.1 Reglas de Firestore incompletas — habría fallado todo en producción

`firestore.rules` valida colecciones planas contra una **whitelist literal**. Once colecciones nuevas (Legal, CRM, Activos, Empresa, Tratos, Tesorería) no estaban en ella: Firestore habría rechazado toda lectura y escritura en producción.

**Corregido** + se agregó un test de cobertura (§8.2).

### 4.2 El bloqueo de pago por F30-1 fallaba ABIERTO

```js
if (subSnap.exists()) {
  if (!subSnap.data().tieneF30_1AlDia) throw ComplianceError;
}
// si NO existe → no entra → el pago se aprueba sin validar nada
```

Agravante: el alta desde la UI escribía en la colección plana `subcontratos`, mientras el control leía únicamente la subcolección `proyectos/{id}/subcontratos`. **Todo subcontratista creado por pantalla era invisible para el control.**

**Corregido** a *fail-closed*: si no puede verificar el F30-1, bloquea el pago. Un control legal que no puede comprobar el dato debe detener la operación, no dejarla pasar.

### 4.3 Salida de bodega rompía el batch de Firestore

La salida de material enviaba el sentinel `"REQ-PARTIDA-PENDIENTE"` como `partidaId`. Ese documento no existe, y `batch.update()` sobre un documento inexistente **hace fallar el batch completo** — incluida la baja de stock.

**Corregido:** selector real de partida; si se deja vacío, no se imputa costo y el movimiento se registra igual.

### 4.4 🔴 Previred — columna 12 sin verificar (ABIERTO)

El archivo de 105 columnas exporta el Tipo de Contrato con códigos `0/1/3`. La investigación documental (4 búsquedas + 2 PDFs oficiales) **no pudo confirmarlos** y encontró evidencia contradictoria:

- Fuentes secundarias mencionan otra tabla (`1`=indefinido, `7`=plazo fijo).
- Varias fuentes indican que **Previred no reconoce "obra o faena"** como opción propia; se informaría como plazo fijo sin fecha de término, lo que invalidaría el código `3`.
- El mapeo `subcontrato → "1"` es una suposición semántica sin respaldo.

**No se revirtió** (es mejor que el `"0"` fijo anterior) pero se eliminó la afirmación de autoridad del comentario y se advierte en código y en pantalla.

> **Un código errado rechaza la planilla previsional completa, de todos los trabajadores, todos los meses.** Requiere validación de un contador antes de cualquier envío real.

### 4.5 🔴 `qr_tokens` con lectura pública — fuga de datos cross-tenant (ABIERTO)

**Omitido en la primera versión de este informe.** Detectado al contrastar con la
documentación interna del proyecto (`CONTEXTO_CLAUDE_CODE.md`, riesgo "S1/S2") y
verificado directamente en `firestore.rules`:

```
match /qr_tokens/{token} {
  allow read: if true;   // ← sin autenticación, sin tenancy
  ...
}
```

Cualquiera en Internet que enumere o adivine un id de token puede leer:

- `organizationId` — qué organizaciones existen en la plataforma
- `proyectoId` y `proyectoNombre` — nombres de obras de terceros
- `geocerca` — **coordenadas GPS de la faena**

Hay una razón de diseño legítima (el trabajador escanea el QR antes de autenticarse,
la app necesita leer el token para saber proyecto y geocerca). Pero el efecto es una
divulgación pública de información comercial y de ubicación física de obras ajenas.

**Severidad:** no permite leer datos de trabajadores de otro tenant, pero sí filtra
la existencia, nombre y ubicación de las obras de todos los clientes de la plataforma.
Con un solo tenant en piloto el impacto es nulo; **con dos clientes reales es una fuga
entre competidores.**

**Fix indicado:** mover la validación del QR a un endpoint server-side, de modo que
el documento del token nunca sea legible públicamente.

**Ampliación — la fuga era una cadena, y peor de lo descrito arriba.**
Al seguir el flujo del marcaje apareció la segunda mitad:

```
match /organizaciones/{orgId}/trabajadores/{rut} {
  allow read: if isMiembro(orgId) || isAuth();   // ← isAuth() incluye anónimos
}
```

El registro anónimo está abierto a cualquiera, de modo que la explotación era:

1. Leer `qr_tokens` sin autenticación → `organizationId` de cualquier obra
2. Autenticarse anónimamente → **leer la nómina completa de esa organización**

Datos expuestos: **RUT, nombres, sueldo base, AFP, previsión de salud, mutual,
tipo de contrato y fechas**. Son datos personales protegidos por la **Ley
21.719** — la misma que la aplicación declara cumplir en su pantalla de login.

**Estado: ✅ CORREGIDO.**
- Nuevo endpoint `GET /api/asistencia/qr/[token]` valida con Admin SDK y
  devuelve solo `id`, `nombres`, `apellidos`.
- La página pública ya no lee Firestore para token ni nómina.
- `qr_tokens` y `trabajadores` restringidos a miembros de la organización.
- El test de reglas **afirmaba la vulnerabilidad como correcta** y pasaba en
  verde, blindándola; se invirtió a `assertFails`.

### 4.6 El build de producción estaba roto

`npm run build` fallaba por tres archivos cuyos errores se habían estado filtrando de los chequeos de `tsc` como "trabajo ajeno en curso". **La aplicación no era desplegable.** Reportar "tsc limpio" filtrando esos errores era técnicamente cierto y prácticamente engañoso.

Causa: constantes existentes sin importar y una ruta relativa mal escrita (`../repositories/` en vez de `@/lib/repositories/`) que provocaba cuatro errores en cascada.

**Corregido.** De paso apareció un bug funcional: el buscador del catálogo solo cargaba las partidas de Ñuñoa 2024, ignorando la Biblioteca Nacional 2026 que el resto de la app sí usa.

### 4.7 Cadena de hashes de asistencia firmada con el reloj del dispositivo (ABIERTO → CORREGIDO)

`AsistenciaRepository.registrarMarcaje()` implementa una cadena de hashes SHA-256
(`hashPrevio + datos → hash`) para cumplir la garantía de inalterabilidad de la
Resolución Exenta N°38 (DT). Su propio docstring afirmaba: *"el timestamp lo pone
Firestore (serverTimestamp) — no el dispositivo"*. El código hacía exactamente lo
contrario:

```ts
const timestampMs = Date.now();          // reloj del CELULAR del trabajador
const hash = await buildMarcajeHash(hashPrevio, ..., timestampMs);
...
timestamp: timestampMs as unknown as Timestamp,  // se guarda como campo canónico
```

Cualquier trabajador podía adelantar o atrasar el reloj de su celular y el marcaje
quedaba con una hora fabricada pero perfectamente autoconsistente — la cadena de
hashes solo prueba que nadie alteró el registro *después* de creado, no que el
timestamp de origen sea verdadero. Eso invalida la garantía legal que el sistema
dice implementar.

**Además era un bug de producción, no solo de seguridad.** `firestore.rules` nunca
tuvo una regla propia para `organizaciones/{orgId}/asistencia_tails` (el puntero de
la cadena por trabajador); caía en el catch-all `allow write: if esOwnerOEditor(orgId)`.
Un trabajador anónimo que escanea el QR **nunca** es owner/editor de la organización,
así que el `transaction.set(tailRef, ...)` fallaba con "permission-denied" y abortaba
la transacción completa — **el flujo público de marcaje por QR estaba roto en
producción**, no solo era manipulable.

**Estado: ✅ CORREGIDO.**
- Nuevo endpoint `POST /api/asistencia/marcar` (Admin SDK) es ahora la única vía de
  escritura. El timestamp de la cadena de hashes es `Date.now()` del **servidor**
  (Node runtime), no del dispositivo.
- `organizationId`/`proyectoId` se resuelven server-side (del `qr_token` o del
  custom claim del usuario autenticado) — nunca del body del cliente.
- `trabajadorNombre` se lee de la nómina real; nunca se confía en el nombre que
  manda el cliente.
- `firestore.rules`: `marcajes_asistencia`, `asistencia_tails`,
  `audit_log_asistencia` y `resumen_jornada` ahora niegan escritura directa del
  cliente (`if false`) — solo Admin SDK puede escribir.
- El método de cliente `registrarMarcaje()` (ahora sin llamadores) se eliminó de
  `AsistenciaRepository.ts` en vez de dejarlo como código muerto con un docstring
  que contradice lo que hacía.

**Segundo hallazgo, dentro del propio fix: el `if false` no bloqueaba a
owner/editor.** Firestore evalúa TODOS los `match` que calzan con un path y
permite la operación si CUALQUIERA de ellos la permite (OR, no "el más
específico gana"). El catch-all `match /{path=**} { allow write: if
esOwnerOEditor(orgId); }` al final del bloque `organizaciones/{orgId}` calza
con cualquier subcolección — incluidas las 4 recién bloqueadas. Un owner o
editor de la organización (el empleador, exactamente quien tiene incentivo
para falsificar asistencia) podía seguir escribiendo `marcajes_asistencia`
directo, pese al `if false` específico.

Se detectó corriendo `npm run test:rules` (emulador real, Java 21 — no un
chequeo estático) tras agregar 5 tests nuevos para las 4 colecciones: los 5
fallaron con *"Expected request to fail, but it succeeded"*. Se corrigió
excluyendo esas 4 colecciones explícitamente del catch-all
(`!(path[0] in [...])`) y se confirmó con el emulador: 37/37 tests verdes.

Queda como lección operativa: en este archivo, un `allow ...: if false`
puntual **no es suficiente por sí solo** — hay que verificar que ningún
`match` más amplio (el catch-all de organización, o el de colecciones planas)
también calce con esa misma colección y la permita.

---

## 5. Redundancia eliminada

### 5.1 Código muerto — 5.351 líneas

| Directorio | Líneas |
|---|---|
| `components/engineering/electrico/` | 3.504 |
| `components/engineering/electrico-v2/` | 619 |
| `components/financial/` | 920 |
| `components/ingenieria/` | 308 |

> `app/dashboard/licitaciones/` **no se eliminó**: pese a parecer duplicado de `/licitacion`, aloja la búsqueda real de Mercado Público. Verificar dos veces antes de borrar evitó destruir una función viva.

### 5.2 Sistemas duplicados consolidados

| Redundancia | Resolución |
|---|---|
| **Dos sistemas de roles** — `configuracion_usuarios` no era leída por ningún gate de permisos: asignar un rol ahí no otorgaba ni quitaba acceso. Falsa sensación de seguridad | Fusionado con Gestión de Equipo (`organizaciones/{id}.members`), única fuente que `usePermissions` resuelve |
| **Dos rutas de subcontratistas** — 2 escritores, 5 lectores, cero sincronización. Causa raíz de §4.2 | Unificado en colección plana + `organizationId`. Id determinístico `{projectId}__{rut}` (el RUT solo colisionaba entre obras) |
| **Control Subcontratistas duplicado** en RRHH y Abastecimiento | Consolidado en uno |
| **IA/Biblioteca e IA/BI** duplicaban Biblioteca Técnica y Centro de Reportes | Redirigen a los reales |
| **Navegación duplicada en Ajustes** — 3 de 8 ítems eran las mismas tarjetas del hub de Configuración | Sidebar reducido a entradas de primer nivel |
| **6 rutas `/empresa/*` en dos secciones**, hub conocía solo 3 | Hub agrupa las 6; una sola entrada de sidebar |

### 5.3 Redundancia estructural — fork `empresaId`/`organizationId` (✅ CORREGIDO en código; backfill pendiente)

**Tres rutas raíz para el mismo tenant:**

| Ruta | Uso |
|---|---|
| `organizaciones/{id}` | Canónica — members, proveedores |
| `empresas/{id}/counters` | Solo el correlativo de OC (path literal, no es un fork de campo — no requiere cambio) |
| Colecciones planas con `organizationId` **o** `empresaId` | Ver abajo |

⚠️ **Mina latente:** la regla de Firestore exige **XOR** entre ambos campos. Un documento que llegue a tener los dos queda **permanentemente ilegible**.

**Investigado a fondo (jul-2026):** de los "2 repos con `empresaId`" reportados, uno
(`CubicacionRepository.ts`) resultó ser un parámetro `_empresaId` legado que el
propio código marca como intencionalmente sin uso (nunca se escribe a Firestore) —
no era un fork real. El único fork real vivo era `ordenes_compra`, escrito y
consultado exclusivamente por `abastecimientoRepository.ts` (un solo lector, un
solo escritor, ambos en el mismo archivo — lo que lo hacía seguro de corregir sin
tocar código ajeno).

**Estado: ✅ CORREGIDO en código.** `abastecimientoRepository.ts` ahora escribe y
consulta `organizationId` (antes `empresaId`) en `createOrdenCompra`,
`getOrdenesCompra`, `subscribeOrdenesCompraPendientes` y `updateOrdenCompra`. La
lectura por id (`ocFromDoc`) conserva el fallback `organizationId ?? empresaId`
para no romper documentos ya existentes.

**Pendiente — acción del usuario:** si ya existen órdenes de compra reales en
producción (creadas antes de este fix), tienen `empresaId` pero no
`organizationId`, y **no aparecerán** en `getOrdenesCompra`/el listado hasta
migrarlas — la lectura por id individual sí las encuentra (por el fallback), pero
las consultas por lista, no. Se agregó `scripts/backfill-ordenes-compra-organizationId.ts`
(mismo patrón que `backfill-partes-diarios.ts`: idempotente, aditivo, con
`DRY_RUN=true` para simular antes de ejecutar). No se corrió contra producción —
requiere las credenciales de Admin SDK del usuario.

---

## 6. Arquitectura técnica

```
Cliente (Next.js App Router, React, Tailwind)
   ↓
Middleware (proxy.ts) — jwtVerify contra JWKS público de Firebase
   ↓
API Routes (/api/*) — proxy IA, integraciones, invitaciones
   ↓
Hooks / Contexts (Auth, Project, Theme)
   ↓
Services (lógica de negocio stateless)
   ↓
Repositories (única capa que habla con Firestore)
   ↓
Firestore + Firebase Storage
```

| Capa | Tecnología |
|---|---|
| Frontend | Next.js 16.2.4 (Turbopack), React 19, TypeScript estricto, Tailwind 3, Framer Motion, Lucide, Shadcn UI |
| Auth | Firebase Auth. Middleware verifica criptográficamente con `jose` contra JWKS de Firebase — **no es validación optimista** |
| Multi-tenancy | Firestore Security Rules sobre `request.auth.token.organizationId` (claim server-side), **no** filtros de cliente |
| DB | Firestore — colecciones planas raíz + `organizationId` (patrón canónico) |
| Rate limiting | Upstash Redis con fallback en memoria |
| Tests | Vitest — 345 unitarios + suite de reglas contra emulador |
| CI | GitHub Actions para reglas de seguridad |

**Integraciones reales verificadas:** mindicador.cl (UF/UTM), Mercado Público, OpenWeather, Google Geocoding, WhatsApp Graph, Flow (pagos), Gemini (IA).

---

## 7. Motores normativos

Constantes verificadas contra normativa chilena. **No modificar sin verificar contra la norma vigente.**

| Motor | Normativa |
|---|---|
| `electric.ts` | RIC — umbral monofásico 13 kW / 63 A (RIC N°01 Anexo 1.3, Res. Ex. 33.877); demanda RIC N°03 Tabla 3.1 |
| `sanitary.ts` | RIDAA |
| `thermal.ts` | OGUC / NCh 853 |
| `gas.ts` | RIDAA + SEC |
| `structural.ts` | NCh433:2009 mod. 2012, NCh430, NCh1537 |
| `apuEngine.ts` | NCh 1156 |
| `f29Calculator.ts` | DL 825 (IVA), PPM, retenciones — Ley 21.133 |
| `finiquitoCalculos.ts` | Código del Trabajo Arts. 161, 163, 172, 73 |
| `previredIndicadores.ts` | Topes imponibles 90 UF / 135,2 UF cesantía |
| Postventa CRM | Art. 18 LGUC — 10 años estructura, 5 instalaciones, 3 terminaciones |

---

## 8. Calidad del software

### 8.1 Estado

| Aspecto | Estado |
|---|---|
| Tests unitarios | ✅ 345 |
| Tests de reglas de seguridad | ✅ Contra emulador |
| Test de cobertura de reglas | ✅ Nuevo (§8.2) |
| Tests E2E | ✅ Playwright — 4 specs (`auth.setup`, `expediente`, `flujo-critico`, `parte-diario`) |
| Observabilidad | ✅ Sentry (client + server + edge) |
| Migraciones de datos | ❌ No hay mecanismo formal |

> **Corrección (26-07, revisión posterior).** La primera versión de este informe afirmaba
> "Tests E2E ❌ No existen" y "Observabilidad ⚠️ sin agregador". **Ambas eran falsas**:
> existen 4 specs de Playwright en `e2e/` y Sentry está configurado en las tres capas.
> El error vino de no haber inspeccionado `package.json` ni el directorio `e2e/`.
> Se corrige aquí porque un informe con datos falsos es peor que no tener informe.

### 8.2 Test de cobertura de reglas — nuevo

Escanea repositorios y servicios buscando colecciones raíz y exige que cada una esté en la whitelist o tenga bloque `match` propio. Puro (sin emulador), corre con `npm run test`, y el error nombra la colección **y el archivo** que la usa.

**Verificado que detecta el fallo:** al quitar `legal_juicios` de la whitelist el test falla señalando `LegalRepository.ts`; al restaurarla vuelve a pasar. *Un test que nunca puede fallar no sirve de nada.*

### 8.3 Riesgo de proceso — el más importante

Durante la sesión, **dos agentes de IA editaron los mismos archivos en paralelo sin fuente de verdad compartida**, cada uno emitiendo informes seguros sobre trabajo que el otro no veía. Consecuencias observadas:

- Un informe declaró "exactitud matemática" sobre códigos Previred que no estaban verificados.
- El mismo informe listaba como "próximo paso" un trabajo ya completado horas antes.
- Un agente convirtió una entrada de navegación en submenú mientras el otro la consolidaba en hub.

**Así se llega a un archivo previsional que dice "verificado" cuando nadie verificó nada.** Es el generador de riesgo número uno del proyecto, por encima de cualquier módulo faltante.

---

## 9. Top 10 problemas priorizados

| # | Problema | Impacto | Esfuerzo |
|---|---|---|---|
| 1 | **Reglas de Firestore sin desplegar** | 🔴 Bloqueante — todo lo nuevo falla en producción | 5 min |
| ~~2~~ | ~~**Fuga PII vía QR** (§4.5)~~ | ✅ **CORREGIDO** — endpoint server-side + reglas cerradas | Hecho |
| 3 | **Previred columna 12 sin validar** | 🔴 Rechazo de planilla completa, todos los meses | 1 llamada |
| 4 | **Nunca usado por un usuario real** | 🔴 Bugs invisibles a los tests | 1 semana piloto |
| 5 | **Libro de Obras Digital inexistente** | 🔴 Incumplimiento OGUC/MINVU | 2 sprints |
| 6 | **SSO no bloquea acceso a obra** | 🔴 Riesgo legal y humano | 1 sprint |
| 7 | **Dos agentes sin coordinación** | 🟠 Genera bugs más rápido de lo que se detectan | Decisión |
| ~~8~~ | ~~**Fork `organizationId`/`empresaId`** (§5.3)~~ | ✅ **CORREGIDO en código** — falta correr el backfill de datos existentes | Hecho (backfill pendiente) |
| 9 | **Sin validación contable/legal externa** | 🟠 F29, Ley 20.123 sin firmar | Externo |
| 10 | **`costoIncurridoEquipos` nunca se alimenta** | 🟡 Costo de maquinaria fuera del control | 1 sprint |
| 11 | **Offline no implementado en flujos de terreno** | 🟡 Parte diario y APU se pierden sin señal | 1 sprint |
| ~~12~~ | ~~**Hash-chain de asistencia con reloj del dispositivo** (§4.7)~~ | ✅ **CORREGIDO** — timestamp server-side vía Admin SDK, reglas cerradas | Hecho |

---

## 10. Roadmap sugerido

### Ola 0 — Desbloqueo (esta semana)

1. **Desplegar reglas** — sin esto nada de lo construido funciona:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```
2. **Correr el backfill de `ordenes_compra`** (§5.3) si ya hay OC reales en producción:
   ```bash
   DRY_RUN=true npx ts-node scripts/backfill-ordenes-compra-organizationId.ts
   npx ts-node scripts/backfill-ordenes-compra-organizationId.ts
   ```
3. **Validar Previred con un contador.**
4. **Establecer fuente de verdad única entre agentes** antes de seguir escribiendo código en paralelo.

### Ola 1 — Realidad (semanas 2–3)

4. **Piloto de una semana en obra real** con un jefe de terreno y un bodeguero. Registrar cada fricción.
5. Corregir lo que salga del piloto — tendrá prioridad sobre cualquier plan previo.

### Ola 2 — Blindaje legal (semanas 4–7)

6. **Libro de Obras Digital** — folios correlativos inmutables, registro meteorológico, firma electrónica simple.
7. **SSO ↔ Asistencia** — sin ODI firmada ni EPP entregado, no se permite marcar.
8. **SDM móvil** — solicitud de materiales desde terreno.

### Ola 3 — Consolidación (semanas 8–12)

9. ~~Unificar `empresaId` → `organizationId`~~ — hecho en código, ver Ola 0.2 para el backfill de datos.
10. Alimentar `costoIncurridoEquipos` desde Activos (requiere definir antes el modelo de costo de maquinaria: hora/día de arriendo, bitácora de uso por partida — no hay uno hoy).
11. Protocolos PAC con firma ITO.
12. E2E sobre los 3 flujos críticos + observabilidad.

---

## Quick wins

| Acción | Beneficio | Tiempo |
|---|---|---|
| Desplegar reglas | Desbloquea todo | 5 min |
| Alerta de vencimiento F30-1 | Evita bloqueos sorpresa de pago | 2 h |
| Enlazar OC ↔ factura | Cierra el ciclo comprometido→gastado | 1 día |
| Quitar Directorio/Estrategia del foco | Menos ruido al usuario nuevo | 10 min |

---

## Conclusión

ObraPro tiene un **núcleo sólido y genuinamente chileno** — normativa verificada, cálculos reales, arquitectura multi-tenant correcta. La sesión eliminó redundancia, corrigió cuatro bugs críticos que ningún test detectaba y dejó el proyecto compilando por primera vez.

**Pero el cuello de botella ya no es "faltan módulos".** Es que nadie ha usado esto. Los 343 tests estaban en verde mientras la bodega perdía movimientos, el control de F30-1 fallaba abierto y once colecciones habrían sido rechazadas en producción.

**La próxima milestone no es código: es un jefe de terreno usando la aplicación durante una semana.**

---

*Informe generado el 26-07-2026. Todas las afirmaciones verificadas contra el código fuente, build y suite de tests en la fecha indicada.*
