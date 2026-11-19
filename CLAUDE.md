# ObraPro Chile — CLAUDE.md

> Eres el desarrollador senior principal. Este archivo es tu fuente de verdad.
> Léelo completo antes de tocar cualquier archivo.

---

## Identidad del proyecto

**ObraPro Chile** es un ERP/SaaS de gestión integral de proyectos de construcción e ingeniería para el mercado chileno. Es una plataforma de **Centro Operacional de Ingeniería** — densa, profesional, orientada a usuarios técnicos.

- Stack: Next.js 16+ (App Router) · React 19 · TypeScript estricto · Tailwind CSS 3+ · Firebase (Firestore + Auth)
- UI: Framer Motion · Lucide React · Shadcn UI
- Tests: Vitest · `npm run test`
- Build: `npm run build` — debe pasar limpio antes de cualquier commit

---

## Arquitectura de carpetas

> Verificado contra el filesystem real el 2026-08-13 (auditoría en
> `docs/archivo/AUDITORIA_CRITICA_2026-08-13.md`). Antes de esta fecha esta
> sección documentaba módulos que nunca existieron (`biblioteca`, `construccion`,
> `estudio`, `herramientas`, `normativas`, `perfil`, `permisos`, `programacion`
> como rutas de `dashboard/`) y omitía la mitad de los módulos reales.
>
> Revisado de nuevo el 2026-09-10 contra el filesystem: desde agosto se
> crearon de verdad `construccion/` y `perfil/` (la nota de arriba las daba por
> inexistentes, hoy existen), y faltaban en la lista `apu/`, `catalogo/` y
> `licitaciones-estudios/`. Corregido arriba. Total real hoy (30-sep-2026): 142 páginas de
> dashboard y 94 rutas de API.

```
src/
├── app/                        # App Router — rutas y páginas
│   ├── dashboard/              # Todas las vistas protegidas
│   │   ├── abastecimiento/     # Órdenes de compra, proveedores, bodega
│   │   ├── activos/            # Maquinaria y flota
│   │   ├── apu/                # APU: creación y catálogo de recursos
│   │   ├── apus/               # APU: listado y detalle por [id]
│   │   ├── billing/            # Suscripción y facturación (Flow)
│   │   ├── catalogo/           # Catálogo de partidas
│   │   ├── configuracion/      # Equipo, roles, parámetros maestros
│   │   ├── crm/                # Clientes, pipeline comercial
│   │   ├── empresa/            # Legal y societario
│   │   ├── finanzas/           # Cuentas por pagar/cobrar, flujo de caja
│   │   ├── ia/                 # BI (la raíz redirige a reportes/dashboard; chat y biblioteca se retiraron)
│   │   ├── licitacion/         # Licitaciones
│   │   ├── licitaciones-estudios/  # Licitaciones y estudios (ruta del menú)
│   │   ├── perfil/             # Mi cuenta
│   │   ├── proyectos/          # Gestión de proyectos (incluye estudio,
│   │   │                       #   cubicación, presupuesto, ingeniería por [id])
│   │   ├── reportes/           # Reportería y BI
│   │   └── rrhh/               # Trabajadores, liquidaciones, Previred
│   └── api/                    # API Routes
├── components/
│   ├── kernel/                 # Componentes base del sistema (usar siempre)
│   │   ├── BaseElements.tsx    # StatusBadge, HUDFrame, DataMetric y tarjetas técnicas (los botones y KPI canónicos están en components/b2b)
│   │   ├── DashboardShell.tsx  # Layout principal con Sidebar
│   │   ├── Sidebar.tsx         # Navegación lateral (se dibuja desde src/config/navegacion.ts, fuente única)
│   │   ├── CommandCenter.tsx   # Paleta de comandos
│   │   └── ThemeSelector.tsx   # Selector de temas
│   ├── ui/                     # Shadcn UI components
│   ├── dashboard/, academia/, apus/, catalogo/, construccion/, empresa/,
│   │   engineering/, finanzas/, import/, layouts/, licitaciones/,
│   │   programacion/, rrhh/   # Componentes por dominio/especialidad
├── lib/
│   ├── engines/                # Motores de cálculo normativo (NO modificar constantes)
│   │   ├── electric.ts         # Motor eléctrico (RIC)
│   │   ├── sanitary.ts         # Motor sanitario (RIDAA)
│   │   ├── thermal.ts          # Motor térmico (OGUC)
│   │   ├── gas.ts              # Motor gas (RIDAA/SEC)
│   │   ├── cubicacionEngine.ts # Motor de cubicaciones (NCh204/353, MOP Vol.3)
│   │   ├── apuEngine.ts        # Motor APU
│   │   ├── motor-gantt.ts      # Motor programación
│   │   └── (+ ~20 motores adicionales sin UI propia — ver DATA_MODEL.md)
│   ├── services/               # Lógica de negocio (servicios stateless)
│   ├── repositories/           # Acceso a Firestore (capa de datos)
│   ├── domain/                 # Tipos y lógica de dominio pura
│   ├── auth/                   # verifySession.ts y utilidades de sesión
│   ├── security/, compliance/, core/, adapters/, ai/, data/, electrico/,
│   │   events/, export/, finance/, import/, infrastructure/, pdf/, precios/,
│   │   shared/, theme/, workers/   # Dominios de soporte (ver código, no
│   │   duplicar esta lista aquí — cambia con frecuencia)
│   ├── design-system.ts        # Tokens DS (colores, tipografía, radios)
│   └── firebase.ts             # Configuración Firebase
├── types/                      # Tipos globales TypeScript
├── contexts/                   # React Contexts (Auth, Project, Theme)
├── hooks/                      # Custom hooks
└── proxy.ts                    # Middleware de autenticación (NO modificar)
```

Estado operativo vivo (tests pasando, conteo de motores, LOC): ver
`docs/engineering/MASTER_STATE.md` — ese archivo, no uno de `docs/archivo/`,
es la referencia de estado día a día. `docs/archivo/` es histórico y varios
documentos ahí contradicen el código actual; no tratarlos como vigentes sin
verificar.

---

## Reglas de diseño — OBLIGATORIAS

### 1. Variables CSS — jamás colores estáticos de Tailwind

```tsx
// ❌ PROHIBIDO
<div className="bg-white text-black border-gray-200">

// ✅ CORRECTO
<div style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)', borderColor: 'var(--border-default)' }}>
// o con clases utilitarias que mapeen a variables CSS del sistema
```

**Variables disponibles en `globals.css`:**

| Token              | Uso                                                                                                                                 |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `--bg-base`        | Fondo de página                                                                                                                     |
| `--bg-surface`     | Cards y paneles                                                                                                                     |
| `--bg-elevated`    | Elementos elevados                                                                                                                  |
| `--text-primary`   | Texto principal                                                                                                                     |
| `--text-secondary` | Texto secundario                                                                                                                    |
| `--text-muted`     | Texto terciario                                                                                                                     |
| `--border-default` | Borde estándar                                                                                                                      |
| `--border-subtle`  | Borde suave                                                                                                                         |
| `--primary`        | Naranja ObraPro #F97316: único acento. Solo marca de ítem activo, punto del logo y un subrayado por sección; no como relleno grande |
| `--accent`         | Gris pizarra (secundario neutro)                                                                                                    |
| `--ink`            | Tinta #050505 para botones y bloques negros con texto blanco                                                                        |

### 2. Componentes base — no reinventar

Antes de crear un contenedor desde cero, revisar:

- `src/components/b2b/` — `B2BButton`, `B2BKpi`, `B2BPanel`, `B2BBadge`, `B2BInput`, `B2BTable` (canónicos)
- `src/components/kernel/BaseElements.tsx` — `StatusBadge` y tarjetas técnicas
- `src/components/kernel/DashboardShell.tsx` — layout de página
- Componentes Shadcn en `src/components/ui/`

### 2b. Espaciado y componentes canónicos (oct-2026)

Un solo ritmo visual. `npm run coherencia` mide los desvíos (`modalesHechosAMano`, `botonesCrudos`, `panelesConRellenoSuelto`, `tarjetasAMano`) y solo pueden bajar.

| Pieza | Componente | Regla |
| ----- | ---------- | ----- |
| Modal / panel lateral | `B2BModal` (`variante="centro" \| "lateral"`, `tamano` sm/md/lg/xl) | Cabecera y pie `px-5 py-4`, cuerpo `p-5`; foco, Escape y scroll los da @base-ui. Nunca `fixed inset-0` a mano. |
| Botón | `B2BButton` (`tamano` sm 32 px · md 40 px · lg 48 px · icono 40 px; `variant` primary/outline/ghost/peligro; `cargando`) | Acciones de formularios y pies de modal siempre con este botón. |
| Tarjeta / sección | `B2BPanel relleno="compacto" \| "normal" \| "amplio"` (12 px · 16→20 px · 24 px) | No escribir `p-4`/`p-5` sueltos en `className`. |

### 3. Tipografía mínima

- Texto mínimo: **9.5px** — el usuario tiene fatiga visual con UI densa
- Preferir jerarquía clara: títulos con `font-display` (Sora), contenido con `font-sans` (Inter), números con `font-mono` (JetBrains Mono)

### 4. Animaciones

- Usar **Framer Motion** para transiciones de entrada (`initial`, `animate`, `exit`)
- No usar `transition` CSS crudo para animaciones de componentes principales
- Duraciones del sistema: `var(--duration-fast)` 100ms · `var(--duration-normal)` 175ms · `var(--duration-slow)` 250ms

### 5. Identidad ObraPro y especialidades

- Identidad ObraPro: tinta, papel y grises con el naranja como único acento (ver `docs/archivo/` y `src/lib/pdf/marca/tokens.ts`). No usar azul, violeta ni verde como decoración; los `--status-*` son solo para estados reales.
- Las especialidades se distinguen por rótulo e ícono, no por color de marca.

---

## Coherencia del código — guardia automática

- `npm run coherencia` mide las incoherencias registradas en `coherencia.base.json`.
- Cada indicador solo puede bajar. `npm run coherencia -- --actualizar` escribe un baseline nuevo únicamente cuando ningún indicador aumenta; nunca uses una actualización para aceptar una regresión.
- El guardia corre en pre-commit, CI y antes del build. Si falla, corrige el origen y conserva el umbral.
- El test de medición vive en `scripts/coherencia.test.mjs`; las exclusiones de tests, código generado y tokens se mantienen explícitas en el script.
- Las pantallas nuevas usan `EncabezadoPagina`, componentes `src/components/b2b` y variables CSS; dinero, fechas, RUT, teléfonos y unidades salen de `src/lib/formato/`.
- Los documentos PDF usan `@react-pdf/renderer` y las piezas de `src/lib/pdf/marca/`; no se agregan generadores jsPDF nuevos. Portada, membrete, pie, numeración, títulos protegidos, tablas y datos faltantes siguen ese sistema.
- El vocabulario de producto es chileno (EDP, cubicación, ITO, mandante, obra, RDI/consulta, OGUC y NCh). Un dato ausente se muestra como «Sin registro» y ninguna interfaz presenta funciones de muestra como disponibles.

## Correo y avisos de sistema (desde 18-nov-2026)

- **Todo correo sale por `src/lib/services/email/transporteResend.ts`.** No
  importar `resend` en ningún otro archivo: ahí viven los reintentos, la
  bitácora `correos_salientes` y el aviso cuando un correo no sale. Cada módulo
  arma su mensaje y llama `enviarPorResend(mensaje, { etiqueta, evento, … })`
  (o la fachada `enviarEmail`). El remitente se resuelve con `remitente()`.
- **Toda tarea programada corre con `ejecutarCronVigilado`**
  (`src/lib/services/cronVigilado.ts`), con un presupuesto menor que su
  `maxDuration`. Las fallas parciales se informan con `avisarFalla`
  (`src/lib/services/avisoFallos.ts`): una alerta por origen y día y correo a
  `ALERTAS_EMAIL`. Ningún cron responde 500 sin avisar.
- Proveedor: si están `SMTP_HOST`, `SMTP_USER` y `SMTP_PASS` (opcionales
  `SMTP_PORT`, 465 por defecto, y `SMTP_FROM`), todo sale por SMTP
  (`transporteSmtp.ts`; pensado para Gmail con contraseña de aplicación, sin
  dominio propio). Si no, por Resend.
- Variables: `RESEND_API_KEY`, `RESEND_FROM_EMAIL` (debe ser de un dominio
  VERIFICADO en Resend; `onboarding@resend.dev` solo entrega al dueño de la
  cuenta), `ALERTAS_EMAIL`. `RESEND_FROM_LIQUIDACIONES` y `RESEND_FROM_REPORTES`
  son opcionales, con respaldo en `RESEND_FROM_EMAIL`.
- Estado del correo en producción: `GET /api/salud/correo` (SUPER_ADMIN/ADMIN).

## Motores de cálculo — reglas críticas

Los engines en `src/lib/engines/` implementan normativa chilena oficial:

| Motor                                   | Normativa                                                                                                                                                                                                                                  |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `electric.ts` / `electricUnified.ts`    | RIC (Reglamento de Instalaciones de Corriente)                                                                                                                                                                                             |
| `sanitary.ts`                           | RIDAA (Reglamento de Instalaciones Domiciliarias de Agua)                                                                                                                                                                                  |
| `thermal.ts`                            | OGUC (Ordenanza General de Urbanismo y Construcción)                                                                                                                                                                                       |
| `gas.ts`                                | RIDAA + Norma SEC                                                                                                                                                                                                                          |
| `cubicacionEngine.ts`                   | NCh204:2020, NCh353:2018, Manual MOP Vol.3, OGUC Art.5.7.5                                                                                                                                                                                 |

**NUNCA modificar constantes normativas sin verificar contra la norma chilena vigente.**
Los tests en `src/__tests__/` validan estos motores — deben pasar siempre.

### Estándar de diseño y trazabilidad

- Los cálculos son funciones puras y deterministas: no leen fecha ni azar por dentro; una fecha relevante se recibe como parámetro.
- Cada regla tiene una sola fuente. Si dos módulos necesitan el mismo cálculo o requisito, uno delega en el módulo dueño.
- Las cifras legales que cambian con el tiempo se resuelven por fecha de vigencia, nunca con una constante sin vigencia.
- Renta mínima, topes imponibles y tasas AFP se leen de `parametros_legales` (cron `/api/cron/parametros-legales`, fuente Previred); los valores de `previredIndicadores.ts` son solo el respaldo. El cron falla cerrado: lectura incompleta o fuera de rango = alerta, nunca escritura.
- Cada resultado conserva su unidad, redondeo declarado, fuente y numeral; la memoria muestra el paso a paso suficiente para reproducirlo.
- Un dato faltante, una tabla no cotejada o un método fuera de alcance se etiqueta `verificar`; nunca se interpreta como cumplimiento.
- Los tests incluyen ejemplos manuales trazables a una norma o referencia técnica y pruebas de invariantes (límites, monotonía, conservación y datos inválidos).
- Cada estado guardado conserva la versión del motor que lo produjo (`versionMotor`); las migraciones no reescriben documentos legales emitidos.
- **Registro de vigencias (`src/lib/normativa/registroVigencias.ts`)**: Ninguna norma legal (ley, decreto, pliego RIC, norma chilena u ordenanza) entra al repo sin su ficha en `registroVigencias.ts`. Cada norma declara su identificador, tipo, denominación oficial, organismo emisor, vigencia, última verificación, URL oficial y artículos citados. Si una norma no ha sido contrastada contra el texto consolidado oficial de la BCN, su estado debe ser `'verificar'`. Todas las memorias técnicas en react-pdf deben incluir en su pie la leyenda trazable de vigencia normada.

### Estado resumido de motores (corte 0.31.0)

| Motor / dominio      | Estado que debe comunicarse                                                                                                                                          |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RIC N°02–19          | Hay verificadores y captura persistida por pliego; los bloques sin datos quedan `verificar`. Tablas degradadas y secciones sin el impreso oficial siguen pendientes. |
| Gas / DS 66          | Renouard BP corregido y versionado; dimensionamiento de cilindros GLP es estimativo hasta cotejar las tablas del Diario Oficial del 19-07-2007.                      |
| Agua / RIDAA         | Hazen-Williams corregido; longitudes equivalentes y selección comercial siguen simplificadas si no hay tabla oficial disponible en el repositorio.                   |
| Térmico / CEV        | No afirmar cumplimiento OGUC por zona sin las tablas legibles; CEV se muestra como estimación de referencia.                                                         |
| SSO                  | Fórmulas de tasas con referencia a SUSESO OD N°585; matriz IPER y cortes de clasificación son heurísticos del producto, no umbrales legales.                         |
| Varillas             | Búsqueda de área/peso es geométrica; espaciamiento requiere cotejo de NCh 430/DS 60 y queda `verificar`.                                                             |

El archivo `claude/auditoria-motores-ingenieria.md` no está presente en este repositorio; esta tabla resume lo que se pudo comprobar en el código y deja explícitos los vacíos de fuente.

---

## Autenticación y middleware

`src/proxy.ts` — **NO modificar**.

Cookies de sesión reconocidas:

1. `__session` — Firebase ID Token (la única que el middleware valida)
2. `session_active` — Google OAuth
3. `guest_session` — Firebase Anonymous Auth (demo/dev)

Verificación criptográfica real: el middleware llama `verifyFirebaseToken()`
(`src/lib/auth/verifySession.ts`), que ejecuta `jwtVerify` (librería `jose`)
contra el JWKS público de Firebase (`securetoken@system.gserviceaccount.com`).
Si `__session` falta o el JWT no verifica, se redirige a `/login` y se
eliminan las 3 cookies. No es una verificación "optimista" — corregido
2026-07 tras auditoría (este archivo decía lo contrario del código real).
No agregar validación adicional en el middleware.

---

## Patrones arquitectónicos

### Separación de capas

```
UI (components/) → Hooks/Context → Services (lib/services/) → Repositories (lib/repositories/) → Firestore
```

- Los componentes no llaman a Firestore directamente
- Los servicios son stateless
- Los repositorios encapsulan toda la lógica de persistencia

### Contrato de datos — LEER `DATA_MODEL.md` antes de crear colecciones

Tres niveles: **global** (`catalogo/*`, `indicadores/*`), **organización**
(colecciones planas raíz + campo `organizationId` — patrón canónico) y
**proyecto** (`proyectos/{id}/...`). Reglas duras: un solo hogar por entidad,
documentos legales como snapshots inmutables, `organizationId` server-side,
ids determinísticos con clave natural, estados en minúscula, campos camelCase.
Entidades canónicas: `Trabajador` (`@/types/rrhh`, colección `trabajadores`) y
`LiquidacionSueldo` (`@/lib/domain/hr/remuneracionesTypes`, colección
`liquidaciones_sueldo` vía `HRRepository`).

### Asistentes de obra (IA)

Cinco asistentes bajo `/dashboard/proyectos/[id]/asistentes` (catálogo único en
`src/config/asistentes.ts`; infraestructura común en `src/lib/ai/asistentes/`,
ver su `LEEME.md`). Reglas que no se negocian:

- El código calcula toda cifra; el modelo solo redacta o clasifica sobre cifras ya calculadas.
- Toda cita a un documento se verifica en el servidor contra su texto; «No verificada» nunca se oculta.
- Lo generado nace como borrador → revisado → emitido; nada se envía solo.
- Las colecciones `asistente_*` y `organizaciones/{id}/uso_ia` se escriben solo desde el servidor (Admin SDK).
- La cuota mensual se consume justo antes de llamar al modelo y se devuelve si falla.
- Sin marca de IA en la interfaz; el modelo se configura con `GEMINI_MODEL`.

### TypeScript

- Tipos globales en `src/types/`
- No usar `any` — si el tipo es desconocido, usar `unknown` y narrowing
- Preferir interfaces sobre tipos para objetos de dominio

### Imports

- Usar paths absolutos desde `src/` (`@/components/...`)
- No imports relativos con más de 2 niveles (`../../`)

---

## Comandos clave

```bash
npm run dev          # Servidor de desarrollo
npm run build        # Build de producción (debe pasar limpio)
npm run test         # Vitest — correr antes de hacer commit
npm run lint         # ESLint
npm run status       # Reporte de estado del proyecto
```

> **Importante:** `npm run build` y `npm run test` corren en la máquina del usuario, no en el sandbox de Claude. Verificar resultados reales antes de asumir que el build pasa.

---

## Disciplina de documentación

- **Un solo lugar para "cómo está construido"**: este archivo (`CLAUDE.md`).
- **Un solo lugar para "cómo son los datos"**: `DATA_MODEL.md`.
- **Un solo lugar para "qué cambió y cuándo"**: `CHANGELOG.md`.
- **Nunca crear un nuevo documento de "estado del proyecto" / "auditoría final" / "plan maestro" en la raíz del repo o en `docs/`.** Actualizar `CLAUDE.md`/`DATA_MODEL.md` in situ. Si de verdad hace falta un documento nuevo (una auditoría puntual, un plan de un sprint), va directo a `docs/archivo/` desde el día 1 — nunca a la raíz.
- Antes de escribir un `DESIGN.md`, `ARQUITECTURA_*.md`, `AUDITORIA_*.md` nuevo: revisar si ya existe uno vigente. Si existe pero está desactualizado, actualizarlo — no crear un segundo.

---

## Versionado y publicación de versiones

Desde 2026-09-10 el proyecto lleva número de versión de verdad. Antes decía
`1.0.0` en `package.json` sin que significara nada: sin etiquetas en git y sin
registro de qué entraba en cada despliegue, era imposible saber qué hay
realmente corriendo en producción.

**Un solo lugar para "qué cambió y cuándo": `CHANGELOG.md`.** Ese archivo manda.

- `PARCHE` (0.9.**1**) → se arregló algo roto, sin agregar nada.
- `MENOR` (0.**9**.0) → funcionalidad nueva que no rompe lo anterior.
- `MAYOR` (**1**.0.0) → reservado para el lanzamiento comercial real.

Estamos en `0.9.x` a propósito: `1.0.0` significa "lanzado y estable", y hasta
que el Portal del Trabajador funcione en producción y la facturación al SII
esté operativa, no lo estamos.

**El número en `package.json`, la etiqueta de git y el `CHANGELOG.md` dicen
siempre lo mismo.** Si se desincronizan, se perdió la trazabilidad.

```bash
npm run build && npm run test     # ambos en verde, sin excepciones
# subir el numero en package.json y escribir la entrada en CHANGELOG.md
git add -A
git commit -m "release: 0.9.1 — descripcion corta de que cambio"
git tag v0.9.1
git push && git push --tags       # Vercel despliega solo al recibir el push
```

**Nunca desplegar con cambios sin confirmar en git.** Los despliegues en Vercel
vienen apareciendo marcados como `gitDirty`, es decir se publicó código que no
estaba guardado en el repositorio. Cuando eso pasa el repo deja de describir lo
que hay en producción y se pierde la posibilidad de volver atrás.

### Una sola carpeta, una sola verdad

`C:\Estudios MVP` es el proyecto. Punto. No hay una segunda carpeta "buena",
ni una versión de respaldo que también cuente, ni un clon en otra máquina que
sea igual de válido. Si un cambio no está en `C:\Estudios MVP`, no existe.

Cualquier copia que exista fuera de ahí —un espacio de trabajo en la nube, una
carpeta de respaldo, un clon para probar algo— es **temporal y desechable**.
Un cambio hecho en una copia que no vuelve a esta carpeta en la misma sesión de
trabajo es un cambio perdido: el 2026-09-10 se trabajó medio día sobre una copia
en la nube mientras el servidor local seguía sirviendo la versión vieja, y el
problema solo se notó al mirar el navegador.

**Esto vale para cualquier herramienta, no solo para Claude.** Este proyecto se
toca con más de una IA (Claude, Antigravity, y lo que se sume después) y con
Claude Code corriendo localmente además de la sesión en la nube. El 2026-09-10
el registro de Vercel mostró 10 de los últimos 14 despliegues a producción
marcados `gitDirty` — código desplegado que no estaba guardado en el
repositorio. No fue un caso aislado de una herramienta: viene pasando desde
antes. Tres despliegues de un cambio de seguridad (roles y Firestore Rules)
quedaron `BLOCKED` y nunca llegaron a producción, y nadie volvió a intentarlo.

**Regla, para cualquier IA o persona que toque este repo:**

1. Todo el trabajo pasa por `C:\Estudios MVP`. Ninguna otra carpeta, en ningún
   equipo ni en la nube, es una fuente válida de verdad.
2. Ningún despliegue a producción sin pasar antes por `git commit` en `main`.
   Si el despliegue queda marcado `gitDirty` en Vercel, algo se saltó esta regla
   — revisar qué quedó sin guardar antes de seguir.
3. Antes de tocar código, `git status` y `git pull` — para saber si otra
   herramienta dejó cambios sin confirmar o commits que no se han visto.
4. Toda funcionalidad nueva entra por el flujo normal: código → build/test en
   verde → commit → entrada en `CHANGELOG.md` → push a `main` → Vercel
   despliega solo.
5. Si un despliegue queda `BLOCKED`, no se abandona: se revisa por qué y se
   resuelve, o se documenta acá por qué se decidió no insistir.
6. Si dos herramientas trabajan el mismo día, que quede dicho qué tocó cada
   una — aunque sea una frase en el chat de la otra herramienta. La carpeta es
   una sola; el criterio de qué se guarda también tiene que serlo.
7. **Al abrir este proyecto en cualquier editor o IA (Antigravity incluida),
   la carpeta que se abre tiene que ser exactamente `C:\Estudios MVP`.** No un
   clon, no una copia con nombre parecido, no un workspace que la herramienta
   haya creado por su cuenta en otro lado. Si una herramienta guarda su
   configuración o caché en una carpeta propia (por ejemplo `~/.antigravity`),
   eso es aparte y no es el proyecto — el código y los cambios reales van
   siempre en `C:\Estudios MVP`.

### El producto no lleva marca de ninguna IA

Ninguna herramienta con la que se construye este software puede aparecer en lo
que el usuario ve, y menos en un documento que puede llegar a un ITO, a la DOM
o a la SEC. Nada de "Antigravity", "ChatGPT", "Copilot", "Claude" ni "Gemini"
en memorias PDF, tooltips, descripciones de temas o textos de la interfaz.

La columna "Elaboró" de una memoria de ingeniería lleva el profesional real que
la firma —nombre, RUT y registro— como ya lo hace `ElectricalMemoGenerator`; si
ese dato no está disponible todavía, cae en "ObraPro Chile", nunca en el nombre
de la herramienta que generó el archivo.

Sí es legítimo que aparezca el proveedor de IA en el código de servidor y en
variables de entorno (`GEMINI_API_KEY`, `/api/copiloto`): eso es una dependencia
técnica, no una marca colándose en el producto.

---

## Lo que NO hacer

- No usar `bg-white`, `text-black`, `bg-gray-*` ni ningún color estático de Tailwind
- No modificar `src/proxy.ts`
- No cambiar constantes en `src/lib/engines/` sin verificar contra normativa chilena
- No hacer llamadas a Firestore directamente desde componentes UI
- No crear componentes contenedor desde cero si existe uno en `kernel/` o `ui/`
- No commitear con build fallido o tests rotos
