# Veredicto — 5 preguntas, respuestas con evidencia

> **Fecha:** 19 de octubre de 2026
> **Informes:** 10-paridad · 11-seguridad · 12-migración · 13-responsive · 14-bitaq
> **Nota:** el material de El Gimnasio de Ingenieros promete **11 cosas**. Resultado: **5 Assistants funcionan, 3 apps están incompletas, 3 promesas no existen.**

---

## RESUMEN EJECUTIVO — LA TABLA

| Lo que muestra el marketing               | Veredicto                                              | Riesgo                                                   |
| ----------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------- |
| Asistente 01 Planner de Lookahead         | 🟢 **FUNCIONA** (837 líneas de motor, PDF+XLSX)        | "Exporta P6 o Project" es **falso** — P6 solo se importa |
| Asistente 02 Secretario de Reuniones      | 🟢 **FUNCIONA** (PPC en `ppc.ts:76-82`)                | No transcribe audio                                      |
| Asistente 03 Reporte del Domingo          | 🟢 **FUNCIONA** (con Vercel Cron)                      | Usa **Gemini**, no Claude                                |
| Asistente 04 Revisor de Contratos         | 🟢 **FUNCIONA** (44 tests, citas verificadas)          | —                                                        |
| Asistente 05 Cerebro del Expediente       | 🟢 **FUNCIONA** (BM25 + cita verificada, 40 tests)     | —                                                        |
| App 01 Parte diario desde el celular      | 🟡 **PARCIAL** — sin PDF, sin foto comprimida, sin GPS | **Bug grave** + 0 tests                                  |
| App 02 Panel fotográfico                  | 🔴 **NO EXISTE**                                       | Cero código. Prospecto recibe 404                        |
| App 03 Calculadora de metrados (estribos) | 🟠 **RUTA SÍ, MOTOR NO**                               | **Peor riesgo: el nombre coincide, la capacidad no**     |
| App 04 Tablero de restricciones           | 🟢 **FUNCIONA**                                        | Estados reales ≠ los del marketing                       |
| App 05 Control de valorización            | 🟡 **OTRO CONCEPTO**                                   | "Detracción 4%" → **grep: 0 resultados**                 |
| Matriz de cargos (5 roles)                | 🔴 **NO EXISTE**                                       | Es el eje del posicionamiento por rol                    |

**Los 5 asistentes son lo más sólido del repo: 1.137 tests en 52 archivos, todos en verde.** Ninguno devuelve datos falsos. Eso es difícil de construir y casi nadie en Chile lo tiene.

---

## 1. ¿LO TENES IMPLEMENTADO? — Sí a medias, y el marketing va por delante

### Lo que SÍ y es excelente

Los **5 asistentes de IA** funcionan de verdad: motor determinista propio, cliente Gemini real (`gemini.ts:70-100`, `gemini-2.5-flash`), persistencia en 5 colecciones Firestore, **1.137 tests pasando**. El Revisor de Contratos cita cláusula y página verificables; el Cerebro del Expediente usa BM25 con verificación de citas. Eso es ingeniería real.

### Lo que NO — y aquí está tu riesgo reputacional

**App "Panel fotográfico" = cero líneas de código.** Es una app entera de tu top-5. Cualquier prospecto que deslice ese carrusel y la busque recibe 404.

**"Detracción 4%" y "Neto que entra a tu cuenta"** — `grep detracci` → **0 resultados**. El producto calcula EDP con retención de garantía 10%, pero no detracción. **Afirmar una tasa legal que el sistema no calcula es exactamente lo que un mandante detecta en la primera factura.**

**La calculadora de estribos no existe.** No hay parser de `1@.05, 8@.10, rto@.25`. Lo que hay (`CivilEngine.ts:590`) hace espaciado uniforme y devuelve **solo kg** — no m³, no m² de encofrado, no esquema. Existe un módulo llamado "estribos" que hace otra cosa. **Nombre coincide, capacidad no.**

**"Exporta P6 o Project"** invierte la dirección real: P6 se **importa**, no se exporta. Un planner se traba en el último clic.

**Matriz de cargos: no existe.** Hay RBAC real de 11 roles **de empresa**, pero `RESIDENTE`/`SUPERVISOR`/`PLANNER` no existen y `oficina_tecnica` solo aparece en código muerto. Es el eje de tu posicionamiento por rol y no está en ninguna forma.

### El bug que más te cuesta credibility

`parte-diario/page.tsx:85` — el acumulado **físico** se rellena con el **costo**:

```
// temporal, asumiendo incurrido físico
```

Y el % de avance se calcula sobre eso. Además todo trabajador nace "presente" (`:73`) y con especialidad `"General"` (`:87`). **Con 0 tests.**

### Sobre "Claude"

El carrusel dice "Claude" en todos los asistentes. Realidad: el endpoint **vivo** (`/api/copiloto`) usa **Gemini 2.5 Flash**. Hay integración Anthropic real (`/api/ia/copilot/route.ts:168`, `claude-haiku-4-5`) pero **está muerta, sin callers**, y depende de `ANTHROPIC_API_KEY` que probablemente no está. Tu propia política de privacidad ya declara que se envía a Anthropic.
→ **Decisión de branding, no de código.** Lo barato: cambiar "Claude" por el nombre real en el carrusel.

**Mitigación recomendada: reescribir el material, no construir las 3 apps faltantes.** El producto es _materialmente mejor_ que el discurso en 5 de 11 puntos.

---

## 2. SEGURIDAD — Un crítico, tres altos

**Veredicto: la arquitectura es sustancialmente superior a la mediana del mercado chileno.** No hay SQL explotable, no hay XSS explotable, no hay secretos commiteados, no hay IDOR de masa en 154 rutas. En cinco mecanismos estás por encima del estándar: frontera identidades ERP/Portal, revocación real en offboarding, default-deny de Storage, hash-chain transaccional con reloj de servidor, PIN con scrypt y sal por trabajador.

### 🔴 SEC-01 — CRÍTICO: la hash-chain se puede falsificar

`src/app/api/asistencia/marcar/route.ts:142-143`

```ts
organizationId = tokenData.organizationId as string;
proyectoId = tokenData.proyectoId as string;
```

La organización y el proyecto salen **del token QR**, nunca del llamador. Y línea 170: `rolUsuario = "trabajador"` — **nunca compara `auth.uid` con `trabajadorId`.**

El propio producto usa `signInAnonymously` en ese flujo. Un atacante obtiene token anónimo público, fotografía un QR de obra (que devuelve **RUT y nombre de toda la nómina**) y **registra marcajes por terceros**. El único control antifraude compara `deviceId`, que **lo elige el cliente** (`localStorage`): se rota borrando el localStorage. `dentroGeocerca` se calcula y nunca bloquea.

**La cadena es criptográficamente correcta pero su emisor no está autenticado.**

Esto es lo más grave del análisis completo, por una razón que va más allá del bug: **la hash-chain de asistencia es el activo que le ibas a vender a la DT para el expediente de autorización.** Un fosowhose emisión se puede forjar no es un foso.

### 🟠 Los otros tres altos

| ID     | Ubicación                                       | Problema                                                                                                                              |
| ------ | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| SEC-02 | `lib/auth/pinFirma.ts:22,77`                    | PIN de **4 dígitos**, 5 intentos/5min ≈ **7 días** para agotar 10.000. `pinBloqueado` se lee pero **nunca se escribe** (0 escrituras) |
| SEC-03 | `api/integraciones/erp-webhook/route.ts:74,184` | **SSRF**: `webhookUrl` del tenant sin validar esquema ni host → metadata `169.254.169.254`                                            |
| SEC-04 | `api/rrhh/trabajadores/[id]/epp/route.ts:28`    | `verificarSesionStaff` sin lista de roles: `ITO`/`CLIENTE`/`SUBCONTRATISTA` escriben en la ficha del trabajador                       |

**Totales: 1 crítico · 3 altos · 7 medios · 5 bajos · 5 informativos.**

### Tus preguntas específicas

- **Inyección SQL:** **no hay SQL.** `pg`/`pglite-2` son transitivas de `firebase-tools`, cero usos en `src/`. Pero sí se auditó **NoSQL** (Firestore): `.where()` con input directo, `FieldPath` sin sanitizar, colecciones dinámicas. Sin hallazgos explotables.
- **XSS:** `isomorphic-dompurify` está en uso. **No hay CSP** configurado — eso sube la gravedad de cualquier XSS futuro.
- **Cookies/manipulación:** sesión robusta, JWT firmado, claims revalidados contra membresía real, revocación de refresh tokens en offboarding. Secretos per-tenant en Secret Manager.

---

## 3. MIGRACIÓN — Hoy, no. Y hay una bomba

De ~16 entidades que una constructora necesita el día 1, **3 tienen importador y 11 no tienen ninguna forma de carga masiva.**

**Sí se puede importar:** Presupuesto **CSV** (no .xlsx) · Cronograma .xlsx (el mejor del repo: dry-run, auto-mapeo, historial de versiones, tests) · Variables de liquidación CSV (buen manejo de errores por fila, pero atado a **un solo mes**).

**No existe:** carga masiva de **trabajadores** (solo formulario único) · APU · proveedores · subcontratos · proyectos · gastos históricos · histórico de liquidaciones · cubicaciones desde Presto · fotos masivas · planos (uno a la vez).

> Los `scripts/backfill-*.cjs` de la raíz **no son producto**. Son migraciones de esquema interno con credenciales de admin. Un cliente no puede ejecutarlos.

### 🔴 El importador de presupuesto es una bomba

`useImportadorPresupuesto.ts:69-83` **borra todo primero**, inserta en chunks de 400 **sin rollback**, y escribe `avancePct: 0` y `costoIncurridoTotal: 0`.
**Reimportar a mitad de obra destruye el avance y los costos reales**, y deja huérfanos los IDs de partes diarios y EDPs. Esto se arregla antes de que lo use un cliente, no después.

### El alta de organización tiene dos caminos que se contradicen

`/login` escribe `nombre+rut+tipoCuenta`; `/onboarding` escribe `nombre+perfil` **sin RUT**, con `batch.set` sin merge que **sobrescribe**. El wizard de 4 pasos pide solo un nombre: es un recomendador de plan, no un onboarding de datos. **El panel vacío del día 1 solo ofrece "Crear primer proyecto".**

**Máximo riesgo de churn:** sin carga masiva de trabajadores no puedes dar de alta una constructora, porque asistencia, liquidaciones y costos de mano de obra dependen de ella.

### 🎁 Hallazgo desperdiciado

`src/lib/import/importer.ts` — **287 líneas bien escritas** (dedup, validación, errores por fila, lotes por lotes) — **es código muerto**. Nada lo importa. **Es el mayor retorno por esfuerzo de todo el plan.**

### Plan de migración propuesto: ~32 días senior

Fase 0 (3d) unificar alta + pedir RUT con validación · Fase 1 (12d) **trabajadores** + revivir `importer.ts` (3d) + reparar presupuesto (4d) + proyectos (2d) · Fase 2 (8d) histórico · Fase 3 (9d) planos/fotos.
Más un **Reporte de Migración** (hash SHA-256, totales comparativos, errores por fila con hipervínculo) como **argumento de venta**: responde "¿cómo sé que no pierdo nada?"

---

## 4. RESPONSIVIDAD — El peor veredicto del análisis

| Dispositivo           | Nota     | Razón                                                                    |
| --------------------- | -------- | ------------------------------------------------------------------------ |
| Android gama baja 4G  | **3/10** | 468 KB gzip solo para el login; sin SW no se instala ni abre sin señal   |
| Celular gama media    | **5/10** | El CSS responsivo funciona; botones de 32 px y el peso lo castigan       |
| Tablet                | **7/10** | El mejor escenario móvil                                                 |
| Escritorio            | **8/10** | Único escenario donde se siente bien — y es el del dueño, no el de faena |
| **Pantalla de faena** | **1/10** | El producto no cumple su propósito declarado                             |

### Los 3 problemas graves

1. **Bundle.** **174 rutas superan 1 MB** de First Load JS. Máximo **3.971,6 KB** (`/dashboard/proyectos/[id]/cubicacion`). Causa concreta: `cubicacion/page.tsx:31` importa `CubicacionGrid` estáticamente arrastrando Handsontable+HyperFormula (**2.214,9 KB**). ExcelJS, dhtmlx-gantt y jsPDF **sí** están bien en `await import()`. **El fix son dos líneas.**
2. **La PWA no existe.** Sin `public/sw.js`, sin workbox, sin una sola referencia a `serviceWorker` en `src/`. Causa confirmada con artefactos: el build corre con **Turbopack** y `@ducanh2912/next-pwa` importa `workbox-webpack-plugin` exclusivamente — **el plugin se registra y nunca se ejecuta.** El `manifest.json` está impecable, pero sin SW Android no muestra el prompt de instalación.
3. **La cola offline está desconectada.** `smartSave` tiene **cero consumidores** y es el único que llama a `addToOfflineQueue`. `processOfflineQueue` —sí cableado— siempre procesa **0 ítems**.

### Y dos datos que duelen

- **1.301 ocurrencias de texto bajo 12 px en 196 archivos**; mínimo **8 px**. Ninguno de los 8 tamaños de `button.tsx` alcanza los 44×44 px de WCAG 2.5.5 (el mayor es 36).
- **Los Core Web Vitals no los mira nadie**: `web-vitals` no es dependencia directa y tiene **0 imports**. `instrumentation-client.ts` es solo Sentry.
- `tailwind.config.ts` es **código muerto** (sin `@config`). `next/image` se usa **0 veces**. 307/476 `.tsx` son `"use client"`.

---

## 5. BITAQ — Sí existe. Es chilena. Y tiene 12 días de vida

**BITAQ = plataforma chilena de bitácora digital / libro de obra.** La opera **QOVEX** (agencia de una persona, Moisés Ríos) bajo MOARI GROUP SpA. Nació **hace ~12 días** (primer post 7-oct-2026, 6 likes). **Desde US$10/mes** por 5 usuarios, proyectos y clientes ilimitados, en USD y PayPal. 59 funciones declaradas, **1 solo testimonio**. PHP + PWA, fotos en el **Google Drive del cliente**.

### Veredicto: sirve como **referencia de UX**. No como integración, partner, cliente ni adquisición.

**3 razones:**

1. **Se autoexcluye del mercado regulado.** Sus términos dicen textualmente que su PDF _"No reemplaza al Libro de Obras oficial exigido por la normativa o la municipalidad"_. Tú tienes DOM, Ley 20.123, Ley 21.718 y `libroobra`. En construcción regulada, BITAQ no es opción.
2. **Gana en 5 dimensiones donde tú tienes hueco real.** La más valiosa: **portal del mandante por código+QR** — tú tienes `/portal` pero es **del trabajador**, no del mandante. También: offline-first real, dictado por voz, fotos selladas con GPS.
3. **Demasiado pequeño.** 1 desarrollador, ~12 días, ~1–30 clientes. Migrar su base completa serían ~1–2 clientes ≈ **$80.000 CLP ARR**.

**Acción concreta: copiar patrones, no arquitectura.** Construir `/portal-cliente/[codigo]`, dictado por voz en el parte diario, y sellado GPS de fotos. Todo barato, todo ausente hoy. **No** integrar, **no** asociarse, **no** competir por precio.

---

## PRIORIDAD — Lo que hay que hacer ANTES de mostrar esto a un cliente

| #   | Qué                                                                                                            | Esfuerzo | Por qué primero                                               |
| --- | -------------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------- |
| 1   | **Arreglar SEC-01** (auth del `trabajadorId` en el flujo QR)                                                   | 0,5–1 d  | Vulnerabilidad real **y** mata el foso de la DT               |
| 2   | **Quitar del marketing lo que no existe** (panel fotográfico, estribos, detracción 4%, "Exporta P6", "Claude") | 2–4 h    | Un 404 o una tasa incorrecta en una reunión cuesta el cliente |
| 3   | **Arreglar el bug del parte diario** (`:85` costo en acumulado físico)                                         | 1–2 h    | Es el número que el residente mira todos los días             |
| 4   | **Carga masiva de trabajadores + revivir `importer.ts`**                                                       | 4–5 d    | Sin esto no se puede dar de alta una constructora             |
| 5   | **Arreglar el importador de presupuesto** (no borrar, dry-run, rollback)                                       | 3–4 d    | Hoy destruye datos si se usa mal                              |
| 6   | **`dynamic()` en cubicacion + service worker con Turbopack**                                                   | 2–3 d    | −2,2 MB y hace instalable la app                              |
| 7   | **Unificar `/login` y `/onboarding`**, pedir RUT con validación                                                | 2–3 d    | Hoy hay dos caminos que se pisan                              |
| 8   | **SEC-02/03/04**: PIN de 6+ dígitos con bloqueo real, validar `webhookUrl`, roles en EPP                       | 2–3 d    | Altos conocidos                                               |
