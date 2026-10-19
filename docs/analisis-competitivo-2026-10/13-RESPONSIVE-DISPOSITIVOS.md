# 13 — RESPONSIVIDAD Y EXPERIENCIA EN DISPOSITIVOS

**ObraPro Chile** · Auditoría de código, 19-oct-2026
Alcance: `src/**`, `.next/**` (artefactos del último build), `public/**`, `package.json`, `next.config.ts`.

> **Convención de etiquetas**
> `[CÓDIGO: ruta:línea]` — evidencia en el código fuente.
> `[MEDIDO: valor]` — número obtenido de un artefacto de build o del sistema de archivos.
> `[HIPÓTESIS]` — inferencia razonada, **no medida**. Requiere validación en dispositivo real.

---

## 0. RESUMEN EJECUTIVO

La app **funciona en escritorio**. En móvil **funciona a ratos**. En faena **no funciona**, y no por la calidad del CSS sino por tres hechos estructurales:

1. **La PWA no existe.** No hay service worker, no hay `sw.js`, no hay registro de SW en el código. `next-pwa` está en `package.json` pero **nunca se ejecuta**, porque el build corre con Turbopack y la librería solo sabe hablar con webpack.
2. **La cola offline es código muerto.** `smartSave` —el único punto de entrada que encola mutaciones— tiene **cero consumidores**. La cola nunca se llena. El sincronizador que sí está cableado siempre procesa 0 ítems.
3. **El login del trabajador en faena descarga 468 KB gzip de JavaScript** antes de poder escribir su RUT. La ruta más ligera del producto entero pesa 1.365 KB sin comprimir.

Lo que sí está bien —y conviene preservar— es el sistema de container queries: `@container/main` con la tabla→tarjeta a 767 px y la compresión de espaciado a 479 px es una solución de diseño responsivo genuinamente buena, no un parche.

---

## 1. ESTADO DE LA RESPONSIVIDAD

### 1.1 El sistema de breakpoints

**`tailwind.config.ts` es código muerto.** `[CÓDIGO: tailwind.config.ts:11-18]` declara un breakpoint custom `xs: '360px'`, pero:

- No existe directiva `@config` en `src/app/globals.css` (verificado: solo `@import "tailwindcss"`, `@import "tw-animate-css"`, `@import "shadcn/tailwind.css"`). En Tailwind v4 la config JS solo se carga mediante `@config`.
- `[MEDIDO: @media (min-width:360px) → 0 ocurrencias en el CSS compilado]`. El único `360px` que existe es la utilidad `.min-w-\[360px\]`, que no es un breakpoint.
- `[MEDIDO: @media min-width presentes en el CSS compilado]` → `40rem`(640), `48rem`(768), `64rem`(1024), `80rem`(1280), `96rem`(1536), más `1024px`, `768px`, `640px`, `420px`. Es decir, **la escala por defecto de Tailwind v4**, en rem.

Conclusión: el bloque `theme.screens` de `tailwind.config.ts` no se aplica. `[MEDIDO: `xs:` como breakpoint se usa 0 veces]` — las 2 coincidencias de `xs:` en el código son la _variante_ `xs` de `cva` en `button.tsx:25` e `input-group.tsx:73`, no el breakpoint. **Nadie depende del breakpoint que el config declara.**

Lo mismo aplica a `fontFamily` y `boxShadow` del config JS: la verdad está en el `@theme` de CSS.

### 1.2 Tokens de diseño — sí existen, pero en CSS, y `DESIGN.md` los contradice

El sistema real vive en `src/app/globals.css`:

- `[CÓDIGO: globals.css:33-97]` — bloque `@theme` de Tailwind v4 con: colores de compatibilidad, `--font-sora/inter/jetbrains`, **todos los `--radius` en 0** (esquinas rectas, explícito y documentado), **todas las `--shadow` en `none`**, duraciones y easings.
- `[CÓDIGO: globals.css:103+]` — tema claro `obrapro-canvas` (`#F4F4F0` / tinta `#050505` / acento naranja `#F97316`).
- `[CÓDIGO: globals.css:161+]` — tema oscuro `graphite`.
- `[CÓDIGO: globals.css:26-31]` — dos `@custom-variant`: `dark` y `theme-dark`/`theme-light` por `data-mode`.

**[`CÓDIGO: DESIGN.md:5-36]` está desactualizado y contradice la implementación.** Dice «OLED dark mode», «fondo #050505 por defecto», «Safety Orange #FF4500 o Electric Cyan», "90% negro/gris". El código hace lo contrario: tema **claro por defecto**, acento **#F97316**, superficies blancas. Quien lea `DESIGN.md` (declarado «única fuente de verdad») y escriba código nuevo va a romper el sistema.

`src/styles/tokens/` existe pero contiene **3 archivos TS triviales** (`shadows.ts` 497 B, `spacing.ts` 469 B, `typography.ts` 496 B) — residuo, no el sistema.
`src/lib/theme/` tiene 4 archivos funcionales (`ThemeProvider.tsx`, `persistTheme.ts`, `_definitions.ts`, `index.ts`). Ese sí es el sistema de tema en runtime.

### 1.3 Container queries y `clamp()` — sí hay, y funcionan

Esto es lo mejor del repositorio a nivel responsivo:

- `[CÓDIGO: dashboard/layout.tsx:64]` — el contenedor de contenido lleva `@container/main`, con un comentario que explica el porqué: _"A 1024 px de ventana el menú lateral deja 754 px útiles, menos que una tablet vertical, y los breakpoints de ventana (`lg:`) armaban 4 columnas en ese espacio."_ Es una decisión de diseño correcta y bien argumentada.
- `[CÓDIGO: globals.css:612-685]` — `@container main (max-width: 767px)`: cada `<table>` se dibuja como tarjetas (filas `display:block`, celdas `display:flex` con `::before { content: attr(data-label) }`), **ganandole a `min-w-[860px]` y `whitespace-nowrap`** justamente porque está fuera de `@layer`.
- `[CÓDIGO: TablasAdaptables.tsx:12-35]` + `[CÓDIGO: dashboard/layout.tsx:66]` — un `MutationObserver` global etiqueta cada celda con `data-label` en tiempo de ejecución. invading todas las tablas del panel sin tocar 148 páginas. Es un hack brillante y wasteful (re-etiqueta en cada mutación del árbol), pero es lo que hace que 148 rutas se vean bien en móvil.
- `[CÓDIGO: globals.css:728-737]` — `@container main (max-width: 479px)`: comprime `p-6`→1rem, `p-8/p-10`→1.25rem, `gap-6`→1rem, etc.
- `[CÓDIGO: globals.css:595-603]` — fix de iOS: bajo 1023 px todos los `input/select/textarea` suben a `16px` para evitar el zoom automático de Safari.
- `[MEDIDO: `clamp(` → 3 en fuente, 6 en CSS compilado]`: `globals.css:713` (h1 del panel), `landing.css:175` y `:180` (hero).
- `[MEDIDO: `@container` → 16 reglas compiladas]`. Container queries adicionales en `VistaReporte.tsx:128`, `CivilCalculator.tsx:46`, `EmpresaCompliancePanel.tsx:81`, `PlanillaTecnica.tsx:69`, `TablaResultados.tsx:38`.

**Veredicto:** no hay CSS atómico extra más allá de Tailwind (que ya lo es), pero hay un sistema de container queries coherente y maduro.

### 1.4 Offenders de ancho fijo

| Patrón                                | `[MEDIDO]` ocurrencias | Peores valores                                                                                       |
| ------------------------------------- | ---------------------- | ---------------------------------------------------------------------------------------------------- |
| `min-w-[Npx]`                         | 98 archivos            | `860px`×7, `760px`×7, `720px`×5, `1100px`×4, `900px`×4, `960px`×3, `1200px`×3, `1000px`×2, `700px`×2 |
| `w-[Npx]` fijo                        | 62 ocurrencias         | `1600px`×2, `1200px`×3, `1150px`×1, `1100px`×8, `980px`×1, `960px`×3, `860px`×7                      |
| `overflow-x-auto` / `-scroll`         | 92 archivos            | —                                                                                                    |
| `whitespace-nowrap`                   | 115 archivos           | —                                                                                                    |
| `grid-cols-4..12`                     | 82 ocurrencias         | —                                                                                                    |
| `grid-cols-*` con override responsive | **255 ocurrencias**    | ✅                                                                                                   |

Lectura honesta: **los grids están bien tratados** (255 overrides responsive contra 82 grids anchos). **Las tablas son el problema**: 98 `min-w-[Npx]` + 115 `whitespace-nowrap` + 92 `overflow-x`. La red de seguridad de `TablasAdaptables` las salva en el panel, pero **solo dentro de `#contenido-principal`** y **solo si la tabla no lleva `data-tabla="matriz"`**. Las tablas fuera del panel (landing, legal, portal) no tienen esa red.

### 1.5 Tipografía — el hallazgo de accesibilidad más grave

Verificado el reporte del Delegate. `[MEDIDO]` sobre `src/**/*.tsx`:

| Clase              | Ocurrencias |
| ------------------ | ----------- |
| `text-[8px]`       | 1           |
| `text-[8.5px]`     | 4           |
| `text-[9px]`       | 1           |
| **`text-[9.5px]`** | **144**     |
| `text-[10px]`      | 598         |
| `text-[10.5px]`    | 66          |
| `text-[11px]`      | 413         |
| `text-[11.5px]`    | 20          |
| `text-[12px]`      | 288         |
| `text-[12.5px]`    | 45          |
| `text-[13px]`      | 435         |
| `text-[13.5px]`    | 9           |

- **`[MEDIDO]` Total bajo 12 px: 1.301 ocurrencias en 196 archivos distintos.**
- **`[MEDIDO]` Tamaño mínimo presente en el codebase: 8 px.**

`text-[9.5px]` y `text-[13px]` no existen en la escala de Tailwind: son valores improvisados. `text-[13px]` con 435 usos sugiere que alguien compensó un `text-xs` deemed "muy grande". El resultado es una escala tipográfica **inventada, no diseñada**, con cinco tamaños distintos por debajo del umbral de 12 px.

Relevancia en faena: un maestro de obra de 45 años, con guantes y a pleno sol, leyendo texto de 9,5 px en un celular de gama baja con densidad ~260 ppi, **no lo va a poder leer**. Esto no es un detalle menor de auditoría: es la razón por la que el producto no se usa en terreno.

Contraplínea justa: el código **sí respeta** el zoom por pellizco (`[CÓDIGO: layout.tsx:66-71]` — sin `maximumScale`, sin `userScalable:false`, con `viewportFit:"cover"`), lo cual es WCAG 1.4.4 correcto y está comentado como decisión deliberada.

---

## 2. TOUCH TARGETS Y ERGONOMÍA DE TERRENO

### 2.1 El componente Button base viola WCAG 2.5.5 en los 8 tamaños

`[CÓDIGO: src/components/ui/button.tsx:22-34]`

| Variante `size` | Clase    | Pixels    | ¿44×44? |
| --------------- | -------- | --------- | ------- |
| `xs`            | `h-6`    | **24 px** | ❌      |
| `icon-xs`       | `size-6` | **24 px** | ❌      |
| `sm`            | `h-7`    | **28 px** | ❌      |
| `icon-sm`       | `size-7` | **28 px** | ❌      |
| `default`       | `h-8`    | **32 px** | ❌      |
| `icon`          | `size-8` | **32 px** | ❌      |
| `lg`            | `h-9`    | **36 px** | ❌      |
| `icon-lg`       | `size-9` | **36 px** | ❌      |

**Ninguno de los ocho tamaños alcanza los 44×44 px de WCAG 2.5.5. El más grande es 36 px.** Como `default` es el tamaño por defecto (`button.tsx:37-39`), **todo el producto hereda un área táctil de 32 px de alto**. Sumado al refuerzo `[MEDIDO: h-8 ×42 usos, h-9 ×46 usos, py-1 ×239 usos, py-1.5 ×100 usos]`, la superficie táctil del ERP está sistemáticamente por debajo del estándar.

Esto no se arregla con CSS: hay que cambiar el contrato del componente y auditar los overrides queDEPEND de alturas pequeñas.

### 2.2 Lo que sí está bien

- `[CÓDIGO: shell.css:14]` — `--bottom-nav-h: 76px`. La barra de navegación móvil **sí** cumple 44 px con holgura.
- `[CÓDIGO: dashboard/layout.tsx:64]` — `pb-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom))]`: el contenido no queda oculto bajo la barra, y respeta el notch del iPhone. `[CÓDIGO: shell.css:12]` `--shell-header-h: 72px`.
- `[CÓDIGO: dashboard/layout.tsx:38]` — `h-[100dvh]` en vez de `100vh`: correcto en móviles con barra de direcciones colapsable.
- `[CÓDIGO: Sidebar.tsx:756-758]` — la barra inferior es `fixed inset-x-0 bottom-0`, zona de pulgar inferior. **One-handed use correcto**: lo que el usuario toca constantly está abajo. El menú lateral es un cajón (`width: min(300px, 86vw)`, `shell.css:26`) que en móvil no compite por el centro de la pantalla.

### 2.3 Formularios en móvil — conteo de tipos de input

`[MEDIDO]` en `src/**/*.tsx`:

| Patrón            | Cantidad |
| ----------------- | -------- |
| `type="number"`   | 178      |
| `type="text"`     | 159      |
| `<select>` nativo | 195      |
| `autoComplete=`   | **20**   |
| `inputMode=`      | **9**    |
| `type="tel"`      | **6**    |

Ratio: **20 `autoComplete` contra 337 inputs tipados**. Prácticamente ningún campo declara semántica de autocompletado, lo que en móvil significa que el usuario escribe el RUT, el nombre y el correo **a mano, cada vez**.

`inputMode` en 9 lugares es irrelevante junto a 178 `type="number"` — pero `type="number"` en móvil es en realidad razonable (teclado numérico), aunque suele traer spinners yallow entering letters. **`type="tel"` en 6 lugares** para un ERP chileno con cobertura de Leading/teléfono fijo/móvil es insuficiente.

Los 195 `<select>` nativos son **una buena noticia**: abren el picker del sistema, que es accesible y funciona bien con guantes. Es mejor que un combobox custom.

`[HIPÓTESIS]` los formularios de faena probablemente se rompen con el teclado virtual porque el shell es `h-[100dvh] overflow-hidden` (`dashboard/layout.tsx:38,43,50`) — no hay scroll de documento, todo vive dentro de contenedores con `overflow-y-auto`. En iOS el teclado reduce el viewport visual; hay que verificar que el campo enfocado quede visible. **No pude medir esto sin un dispositivo real.**

### 2.4 Zonas de pulgar

`[HIPÓTESIS]` El shell cumple la convención (navegación abajo, contenido arriba, drawer lateral). Pero con botones de 32 px, la tasa de error de toque en un usuario con guantes es presumiblemente muy alta. No medible sin prueba de campo.

---

## 3. RENDIMIENTO REAL EN MÓVIL

### 3.1 First Load JS por ruta — `[MEDIDO]`

Fuente: `.next/diagnostics/route-bundle-stats.json` (artefacto del build, 174 rutas). Los gzip los calculé comprimiendo los chunks referenciados.

| Ruta                                       | Sin comprimir  | **gzip**       |
| ------------------------------------------ | -------------- | -------------- |
| `/login`                                   | 1.385,3 KB     | **418,8 KB**   |
| `/portal/login`                            | 1.532,7 KB     | **467,9 KB**   |
| `/` (landing)                              | 1.812,9 KB     | **531,2 KB**   |
| `/dashboard/proyectos`                     | 1.760,9 KB     | **543,2 KB**   |
| `/dashboard/proyectos/[id]/presupuesto`    | 3.305,2 KB     | **1.002,2 KB** |
| **`/dashboard/proyectos/[id]/cubicacion`** | **3.971,6 KB** | **1.046,1 KB** |

Distribución sobre las 174 rutas:

- `[MEDIDO]` media **1.800,7 KB**, mediana **1.770,7 KB**
- `[MEDIDO]` mínimo **1.365,3 KB** — la ruta más ligera del producto
- `[MEDIDO]` máximo **3.971,6 KB**
- **`[MEDIDO]` las 174 rutas superan 1 MB sin comprimir.** 15 superan 2 MB, 3 superan 3 MB.
- `[MEDIDO]` suma de todos los First Load: **305,97 GB** (irrelevante en la práctica, pero indica que cada navegación cliente arrastra el marco completo).

**Lo que esto significa en faena:** el trabajador que abre `/portal/login` en un Android de gama baja con 4G degradado descarga **468 KB gzip** antes de poder escribir su RUT. A 1,5 Mbps efectivos, son ~2,5 s de transferencia solo, más parseo y ejecución en un Cortex-A53. **La pantalla de login más simple del producto cuesta lo mismo que una app nativa pequeña.**

### 3.2 Los 5 chunks más pesados — `[MEDIDO]` + identificación

Total: `[MEDIDO] 291 chunks, 16,08 MB` en `.next/static/chunks`.

| #   | Chunk              | Tamaño         | Librería                                   | Cómo lo identifiqué                                                        |
| --- | ------------------ | -------------- | ------------------------------------------ | -------------------------------------------------------------------------- |
| 1   | `243-ssej6bnar.js` | **2.214,9 KB** | **Handsontable 18.1.1 + HyperFormula 3.4** | 1.326 ocurrencias de `handsontable`, 393 de `hyperformula`                 |
| 2   | `0g1xvx8ek8r2j.js` | **1.215,6 KB** | **`@react-pdf/renderer`**                  | Primitivas PDF (`Canvas`, `Document`, `Svg`, `TSpan`) + lector zip/deflate |
| 3   | `2rhln_c_8sc-1.js` | **909,1 KB**   | **ExcelJS**                                | 4 marcadores `exceljs`, estructura `ExcelJS.Workbook`                      |
| 4   | `2_9p4t4j00qpi.js` | **607,1 KB**   | **dhtmlx-gantt**                           | 16 marcadores `dhtmlx`                                                     |
| 5   | `1vsw2gyn5impu.js` | **395,3 KB**   | **docx / jszip**                           | 1 cada uno                                                                 |
| —   | `21fu4ibb8sjzw.js` | 384,3 KB       | jspdf + html2canvas                        | (6º, menciono por completitud)                                             |

### 3.3 ¿Están lazy o en el grafo estático?

| Librería                            | Estado             | Evidencia                                                                                                                                                                                                                                                                                                        |
| ----------------------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `exceljs`                           | ✅ **LAZY**        | `[CÓDIGO: lib/domain/asistentes/lookahead/importacionExcel.ts:41]` `await import("exceljs")`                                                                                                                                                                                                                     |
| `dhtmlx-gantt`                      | ✅ **LAZY**        | `[CÓDIGO: components/programacion/GanttView.tsx:24]` `dynamic(() => import("./DhtmlxGantt"), { ssr: false })`                                                                                                                                                                                                    |
| `jspdf` + `jspdf-autotable`         | ✅ **LAZY**        | `[CÓDIGO: hooks/useElectricalPdf.ts:107-108]` `await import(...)`, con comentario explícito _"Carga jsPDF de forma diferida (lazy import) para no penalizar el bundle inicial"_                                                                                                                                  |
| `@react-pdf/renderer`               | ✅ **Server-only** | Todos sus consumidores estáticos están en `src/app/api/**/route.ts` (`reporte-semanal/pdf`, `contratos/pdf`, `certificados/antiguedad`, `certificados/cotizaciones`). No entra al bundle cliente.                                                                                                                |
| **`handsontable` + `hyperformula`** | ❌ **STÁTICO**     | `[CÓDIGO: app/dashboard/proyectos/[id]/cubicacion/page.tsx:31]` → `import { CubicacionGrid } from "@/components/cubicacion/CubicacionGrid"` → `[CÓDIGO: components/cubicacion/CubicacionGrid.tsx:4-7]` importa `@handsontable/react`, `handsontable/registry`, el CSS y `hyperformula` **en el grafo estático**. |

**Consecuencia medida:** ese chunk de 2.214,9 KB aparece en `firstLoadChunkPaths` de `/dashboard/proyectos/[id]/cubicacion`. Es la diferencia entre 1.760,9 KB (baseline) y 3.971,6 KB — es decir, **el 56 % de esa ruta es una librería de spreadsheet que se descarga antes de que el usuario vea una sola celda.**

**Este es el fix de mayor impacto individual del informe y es un cambio de dos líneas.**

### 3.4 `"use client"` excesivo

`[MEDIDO]` 307 de 476 archivos `.tsx` (64,5 %) empiezan con `"use client"` en las primeras 5 líneas.

Contraste: `[CÓDIGO: dashboard/layout.tsx:1]` es Server Component, y `global-error.tsx`, `not-found.tsx`, `sitemap.ts`, `robots.ts` también. La arquitectura **intenta** ser RSC-first. Pero 64,5 % de cliente en un ERP de 148 rutas indica que la frontera se perdió: `DashboardShell`, `Sidebar`, `CommandCenter`, `ToastProvider`, `NotificationProvider`, `WorkspaceProvider`, `SubscriptionProvider`, `ProjectProvider`, `AuthProvider`, `ThemeBootstrap`, `GlobalBreadcrumbs` — **todo el shell del ERP es cliente**, envuelto alrededor de páginas que en su mayoría solo necesitan datos.

### 3.5 Imágenes — `next/image` no se usa **nada**

| Métrica                        | `[MEDIDO]` |
| ------------------------------ | ---------- |
| `import ... from "next/image"` | **0**      |
| `<img>` crudos en todo `src`   | **2**      |
| `loading="lazy"`               | **0**      |
| `decoding="async"`             | **0**      |

`[CÓDIGO: next.config.ts:80-87]` configura `images.remotePatterns` solo para `images.unsplash.com` — sin `deviceSizes`, sin `formats` (webp/avif), sin `minimumCacheTTL`.

`[MEDIDO] public/ pesa 6,3 MB`, con archivos sueltos:

| Archivo                          | Peso           |
| -------------------------------- | -------------- |
| `hero_bg.png`                    | **1.006,5 KB** |
| `isometric_building_process.png` | **951,2 KB**   |
| `construction-bg.jpg`            | **923,7 KB**   |
| `login-bg.jpg`                   | **885,3 KB**   |
| `feature_blueprint_tablet.png`   | **799,2 KB**   |
| `legal_dashboard.png`            | 533,8 KB       |
| `mobile_app.png`                 | 506,0 KB       |
| `hero_dashboard.png`             | 484,6 KB       |

`login-bg.jpg` pesa **885 KB** y se sirve en la pantalla de login del trabajador en faena. Sin `next/image`, sin `srcset`, sin formato moderno: **el móvil baja 885 KB de JPEG para pintar un fondo.**

### 3.6 Core Web Vitals — el premise del Delegate era incorrecto

**`web-vitals` NO es dependencia directa.** `[CÓDIGO: package.json:19-92]` no lo lista. Solo aparece en `package-lock.json:28376` como dependencia transitiva (de `@sentry/nextjs`).

**Cero instrumentation dedicada.** `[MEDIDO]` 0 coincidencias de `web-vitals`, `onCLS`, `onINP`, `onLCP`, `onFID`, `webVitals` en `src/**`.

`[CÓDIGO: src/instrumentation-client.ts:12-46]` es **exclusivamente Sentry**: `tracesSampleRate: 0.1` en producción, `enabled: NODE_ENV === "production"`, `replaysOnErrorSampleRate: 1.0`, `replaysSessionSampleRate: 0.05`.

Respuesta honesta: el SDK de Sentry v10 captura Web Vitals (LCP/CLS/INP) como spans mediante su `browserTracingIntegration` por defecto, **pero solo en producción y al 10 % de muestreo**, y en el repositorio no hay ningún umbral, ni alerta, ni dashboard configurado. `[HIPÓTESIS]` en la práctica **nadie está mirando los Core Web Vitals de este producto**. No es que el código esté muerto — es que el control es inexistente.

### 3.7 SSR / streaming

| Métrica                                     | `[MEDIDO]`                                                         |
| ------------------------------------------- | ------------------------------------------------------------------ |
| `page.tsx` en `src/app`                     | **173**                                                            |
| `loading.tsx`                               | **3** — `dashboard/`, `dashboard/billing/`, `dashboard/proyectos/` |
| `<Suspense>` en todo `src`                  | **6**                                                              |
| HTML pre-renderizados en `.next/server/app` | **121**                                                            |

**Verificado el dato del Delegate: 3 `loading.tsx` y ~6 `Suspense` en 173 páginas.** Eso es 1,7 % y 3,5 % respectivamente.

Lo que salva la situación: `[MEDIDO]` 121 de las 174 rutas están **pre-renderizadas estáticamente** (existen `.html` + `.rsc` + `.meta` con `x-nextjs-prerender: 1`). El TTFB inicial es bueno en rutas estáticas. Pero la navegación cliente entre rutas del ERP no tiene ninguna señal de carga, y con 1,8 MB por ruta el parseo del chunk dominate la percepción.

`[CÓDIGO: dashboard/layout.tsx:38]` — `h-[100dvh] overflow-hidden`: **no hay scroll de documento**, todo el scroll ocurre dentro de contenedores internos. Sin `loading.tsx` a nivel de página, la navegación cliente a una ruta pesada muestra la pantalla anterior congelada hasta que el chunk baja y parsea.

---

## 4. PWA / OFFLINE — **NO FUNCIONA**

Esta es la sección más importante del informe, y la respuesta es inequívoca.

### 4.1 No existe service worker

- `[MEDIDO] public/sw.js → NO EXISTE.`
- `[MEDIDO] Archivos workbox-*.js → 0 en todo el repo (excluyendo node_modules).`
- `[MEDIDO] Referencias a serviceWorker / navigator.serviceWorker / workbox en src/** → 0.`

### 4.2 Por qué: `next-pwa` no engancha con Turbopack

`[CÓDIGO: next.config.ts:1,5-14,125]` — la app envuelve su config con `withPWAInit({ dest: "public", ... })` de `@ducanh2912/next-pwa`.

`[MEDIDO] node_modules/@ducanh2912/next-pwa/dist/index.js:1` importa `workbox-webpack-plugin`. Toda la librería (líneas 720-862) manipula `webpack`, `webpackContext`, `EntryPlugin`, `webpackConfig`. **Cero soporte de Turbopack.**

`[MEDIDO]` El build **sí corre con Turbopack**:

- `.next/build-manifest.json` → `"chunkLoadingGlobal": "TURBOPACK"`
- `.next/framework.json` → `{"name":"Next.js","version":"16.3.3"}`
- `.next/build/` contiene `[turbopack]_runtime.js`, `[turbopack-node]_transforms_postcss_ts_*`, `pool_entry-[turbopack-node]_*`

**`[CÓDIGO: next.config.ts:96-107]`** — el hook `webpack(config, { isServer })` que hace el fallback de `fs/path/stream/crypto` para ExcelJS **es código muerto**: Turbopack no lo invoca.

**`[CÓDIGO: package.json:8]`** — `"build": "next build"`, y Next 16 usa Turbopack por defecto. El resultado: el plugin de next-pwa se registra en la config pero **nunca se ejecuta**. Por eso no hay `sw.js`.

**Verificación: el análisis previo acertó en los dos puntos.** No hay `sw.js`, y next-pwa no engancha con Turbopack. Lo CONFIRMO con evidencia de artefactos de build, no por inferencia.

### 4.3 ¿Es instalable?

`[CÓDIGO: public/manifest.json]` — **el manifest está bien hecho**: `display: "standalone"`, `lang: "es-CL"`, `theme_color: "#2D6BE4"`, `background_color`, iconos 192 y 512 **presentes y existentes**, un shortcut a `/dashboard/proyectos`. `[CÓDIGO: layout.tsx:123]` lo enlaza con `manifest: "/manifest.json"`. También hay `apple-touch-icon.png` (7,1 KB) y `appleWebApp` configurado (`layout.tsx:125-129`).

**Pero:** desde Chrome 89 en Android, la instalación de una PWA **exige un service worker con un handler `fetch`**. Sin SW, **Chrome y Edge no muestran el prompt "Agregar a pantalla de inicio"**, y el banner de instalabilidad queda bloqueado indefinidamente.

**Veredicto: el manifest está listo, pero sin service worker la app NO es instalable en Android.** En iOS el usuario puede usar "Compartir → Añadir a pantalla de inicio" y eso **sí funciona** (iOS no exige SW para el home screen). O sea: iOS = instalable, Android = no.

### 4.4 La cola offline está desconectada del mundo

`[CÓDIGO: src/lib/services/offlineQueueService.ts]` (12.343 B) está **bien escrita**: `localforage`/IndexedDB, store `sync_queue`, `MAX_RETRIES`, resolución de org, `syncAvancePartida` especializado, contadores `{synced, failed, abandoned}`.

El problema no es la implementación. Es el cableado:

| Símbolo                             | Consumidor                                           | Estado                                                                   |
| ----------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------ |
| `processOfflineQueue`               | `[CÓDIGO: components/kernel/DashboardShell.tsx:260]` | ✅ **cableado**                                                          |
| `clearOfflineQueue`                 | `[CÓDIGO: contexts/AuthContext.tsx:537]`             | ✅ **cableado** (pero **descarta** acciones pendientes al cerrar sesión) |
| `getQueueLength`                    | `[CÓDIGO: DashboardShell.tsx:254]`                   | ✅ cableado                                                              |
| **`smartSave`** (línea 253)         | **NINGUNO**                                          | ❌ **código muerto**                                                     |
| **`addToOfflineQueue`** (línea 174) | Solo `smartSave` (líneas 285, 289)                   | ❌ **inalcanzable**                                                      |

**`[MEDIDO]` `smartSave` tiene 0 consumidores en todo el repositorio** (verificado sobre `src/`, `tests/`, `e2e/`, `scripts/`; las únicas otras coincidencias están en documentos de auditoría previos).

Cadena deRotura:

```
Ningún componente llama smartSave()
        ↓
smartSave nunca llama addToOfflineQueue()
        ↓
sync_queue nunca recibe una entrada
        ↓
processOfflineQueue() siempre procesa { synced: 0, failed: 0, abandoned: 0 }
        ↓
El badge de "N acciones pendientes" en DashboardShell nunca muestra nada
```

**El sistema offline no está "incompleto": está architecturalmente desconectado.** La infraestructura está construida y probada (`src/__tests__/offlineQueueService.clearOfflineQueue.test.ts` tiene 9 casos), simplemente nadie la invoca.

Extra: `[CÓDIGO: hooks/useNetworkStatus.ts:5]` también tiene **0 consumidores** — otro hook muerto.

### 4.5 Background Sync

`[MEDIDO]` 0 referencias a `BackgroundSync` / `workbox-background-sync` en `src/**`. No existe. Y no puede existir: sin service worker no hay cola de requests a nivel de red.

### 4.6 Estrategia de caché

`[CÓDIGO: next.config.ts:11-13]` — `workboxOptions: { disableDevLogs: true }`. Eso es **todo**. No hay `runtimeCaching`, ni `NetworkFirst`, ni `CacheFirst`, ni `NetworkOnly`, ni `backgroundSync`.

Para un ERP con datos que cambian, `NetworkFirst` para APIs/navegación y `StaleWhileRevalidate` para estáticos sería lo correcto. **Nada de eso está escrito.**

**Conclusión de la sección 4:** la app es una PWA solo en el `manifest.json`. Sin service worker, sin caché, sin cola, sin sync. **El maestro de obra en faena, sin señal, no puede registrar un avance. La app tampoco arranca offline. Y en Android no se puede instalar.**

---

## 5. VEREDICTO POR DISPOSITIVO

### (a) Celular gama baja Android en 4G — **3 / 10**

468 KB gzip para el login, en un procesador que tiene que parsear eso antes de pintar un formulario. `[HIPÓTESIS]` LCP > 6 s. Sin SW: no se puede instalar, no hay caché, sin señal **la app no abre**. Botones de 32 px. Texto de 9,5 px ilegible. Es el escenario del usuario objetivo y es el peor.

### (b) Celular gama media — **5 / 10**

El CSS responsivo **funciona**: container queries, tabla→tarjeta, barra inferior de 76 px,Drawer lateral, `100dvh`, safe-area. Un usuario con un Xiaomi Redmi Nota decente va a poder navegar el ERP sin scroll horizontal. Pero sigue pagando 468-543 KB gzip por ruta, los botones de 32 px molestan, y **si pierde señal, se queda parado**.

### (c) Tablet — **7 / 10**

El mejor escenario móvil. Es la única clase de dispositivo donde los `min-w-[860px]` y los grids de 4-6 columnas tienen sentido, y donde 76 px de barra inferior no desperdicia pantalla. La lógica del container query (contenido de 754 px a 1024 px de ventana) está diseñada exactamente para este caso. Le resta puntos el peso del bundle.

### (d) Escritorio — **8 / 10**

Donde el producto se siente bien. Tablas anchas tienen sentido, los grids caben, el sidebar completo con etiquetas funciona, los data-URI. La descomposición RSC es razonable y 121 rutas pre-renderizadas dan TTFB bajos. Resta: 64,5 % de `"use client"` anula buena parte de la ventaja del SSR, y 1,8 MB por ruta se nota en máquinas de oficina de gama media. **Es la única clase de dispositivo donde la nota es alta, y es la que usa el dueño, no el usuario de faena.**

### (e) Pantalla de faena (sol directo, guantes) — **1 / 10**

El peor caso, y es el que define el producto. Sol directo: contraste al límite, y el tema por defecto es claro con `--text-muted: #606f86` sobre `#F4F4F0` — insuficiente bajo reflectancia. Guantes: botones de 32 px son casi imposibles de acertar; WCAG pide 44 px y la norma para guantes de faena pide más. `[HIPÓTESIS]` Botones de 24 px (`size-xs`) son inoperables. Texto de 9,5 px a pleno sol: ilegible. **Y sin señal, que es el estado normal de una faena, no hay nada que mostrar.** Nota 1 porque el producto **no cumple su propósito declarado en el escenario para el que existe**.

---

## 6. PLAN DE MEJORA PRIORIZADO

Esfuerzo: **S** ≤ 1 día · **M** 2-5 días · **L** > 1 semana

| #      | Acción                                                                                                                                                                                                                               | Esf.  | Impacto                                                                                                            | Evidencia que la justifica                                                                                                 |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| **1**  | **`dynamic()` sobre `CubicacionGrid`** en `cubicacion/page.tsx:31`, con `{ ssr: false, loading: <skeleton> }`                                                                                                                        | **S** | **🔴 2.215 KB fuera del First Load.** Baja esa ruta de 3.971,6 → ~1.760 KB (−56 %)                                 | `[CÓDIGO: app/dashboard/proyectos/[id]/cubicacion/page.tsx:31]`                                                            |
| **2**  | **Cablear `smartSave`** en los 4 tipos de acción que la cola ya soporta (`avance_partida`, etc.), empezando por el formulario de **avance de partida**                                                                               | **M** | **🔴 Convierte código muerto en la función que justifica el producto en faena**                                    | `[CÓDIGO: lib/services/offlineQueueService.ts:253]` — 0 consumidores                                                       |
| **3**  | **Service worker real.** Instalar `@serwist/next` (fork maintained de next-pwa con soporte Turbopack) o escribir un `sw.ts` propio con Workbox. Configurar `NetworkFirst` para navegación/API, `StaleWhileRevalidate` para estáticos | **L** | **🔴 Pasa de "no instalable" a instalable + cache + posible BackgroundSync.** El mayor salto de valor percibido    | `[MEDIDO]` no hay `sw.js`; `@ducanh2912/next-pwa` solo habla webpack; build corre Turbopack                                |
| **4**  | **Borrar el piso de tipografía a 12 px.** Regla de ESLint que prohíba `text-[Npx]` con N<12; migrar los 1.301 usos. Sustituir `text-[13px]` por la escala de Tailwind                                                                | **L** | **🔴 Accesibilidad real en el escenario de uso.** 196 archivos afectados                                           | `[MEDIDO]` 1.301 ocurrencias <12 px; mínimo 8 px                                                                           |
| **5**  | **Botones a 44×44 px en móvil.** Cambiar `button.tsx` a `h-11`/`size-11` como `default`, con `size-9` solo bajo `md:`. Auditar los ~430 overrides `h-8`/`h-9`/`py-1`                                                                 | **M** | **🔴 WCAG 2.5.5. Sin esto, guantes y dedos gruesos fallan**                                                        | `[CÓDIGO: components/ui/button.tsx:22-34]` — ningún tamaño llega a 44 px                                                   |
| **6**  | **Migrar imágenes a `next/image`.** Los 8 PNG/JPEG de `public/` (6,3 MB) → `next/image` o WebP + AVIF. Prioridad: `login-bg.jpg` (885 KB) y `hero_bg.png` (1.006 KB)                                                                 | **M** | **🟠 −1,5 MB en las rutas públicas.** Hoy no hay ni un solo `next/image`                                           | `[MEDIDO]` `next/image` = 0; `loading="lazy"` = 0; `public/` = 6,3 MB                                                      |
| **7**  | **`loading.tsx` en las 15 rutas > 2 MB** y `Suspense` en los paneles de datos lentos. Sin scroll de documento, hoy la navegación cliente se ve congelada                                                                             | **M** | **🟠 Percepción de velocidad.** Especialmente en `/dashboard/proyectos/[id]/*`                                     | `[MEDIDO]` 3 `loading.tsx` y 6 `Suspense` en 173 páginas; 121 rutas pre-renderizadas                                       |
| **8**  | **`autoComplete` e `inputMode` en los 337 inputs.** Regla: todo input con `name` lleva `autoComplete`; RUT → `inputMode="numeric"`, teléfono → `type="tel"`                                                                          | **S** | **🟠 Menos fricción por usuario, por sesión. Es la conversión directa**                                            | `[MEDIDO]` 20 `autoComplete` vs 337 inputs                                                                                 |
| **9**  | **Borrar `tailwind.config.ts`** o convertirlo con `@config`. Y **reescribir `DESIGN.md`** para que describa la identidad real (canvas claro + graphite, #F97316) en vez de «OLED dark / Safety Orange»                               | **S** | **🟡 Deja de emitir señales falsas.** Cero riesgo, evita Bugs futuros                                              | `[MEDIDO]` `@media (min-width:360px)` = 0 en el CSS compilado; `[CÓDIGO: DESIGN.md:5-36]` contradice `globals.css:103-190` |
| **10** | **Core Web Vitals reales.** Añadir `web-vitals` como dependencia directa y reportar LCP/INP/CLS a Sentry con umbrales (LCP<2,5s, INP<200ms, CLS<0,1). Considerar subir `tracesSampleRate` de 0,1 a 0,5                               | **S** | **🟡 Convierte "no lo miramos" en "lo miramos". Sin esto no se puede defender ninguna de las acciones anteriores** | `[MEDIDO]` `web-vitals` no es dep directa; 0 imports en `src/**`; `instrumentation-client.ts` es solo Sentry               |

### Acciones que explícitamente **no** son prioritarias

- **No** reescribir el sistema de container queries. Funciona.
- **No** tocar `TablasAdaptables`. Es caro en CPU (re-etiqueta en cada mutación) pero resuelve 148 rutas; optimizarlo es prematuro.
- **No** empujar a `framer-motion` a lazy global. Los 104 imports estáticos pesan, pero framer-motion está en `3fhv3ius6bh1p.js` (130,9 KB) dentro del First Load de todas las rutas. **[MEDIDO]** es el tercer chunk más grande del First Load typical — vale una pasada, pero es la acción #11, no una de las diez.

---

## 7. LO QUE NO PUDE AFIRMARSE SIN DISPOSITIVO REAL

Marca honesta de los límites de esta auditoría:

1. **[HIPÓTESIS]** Tiempos reales de LCP/INP/CLS. Medí bytes, no milisegundos. Los números de Web Vitals requieren un dispositivo con `4G` throttling de DevTools o un móvil real.
2. **[HIPÓTESIS]** Comportamiento del teclado virtual sobre el shell `h-[100dvh] overflow-hidden`. Necesita iOS y Android físicos.
3. **[HIPÓTESIS]** Tasa de error de toque real con guantes. Necesita prueba de campo.
4. **[HIPÓTESIS]** Legibilidad de `--text-muted: #606f86` sobre `#F4F4F0` bajo sol directo. Necesita medición de contraste con luxómetro o foto calibrada.
5. **[NO MEDIDO]** Quéprite del SW de Sentry: si el equipo realmente mira el dashboard de Sentry y si hay alertas. Escribí "nadie mira" como inferencia sobre el repositorio; podría haber un dashboard externo.
6. **[NO MEDIDO]** Comportamiento con `cacheStorage` de HTTP de Vercel en producción, que puede enmascarar parte del problema offline. Las mediciones de red ausencia de SW son de cliente.
