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

## Estado actual (25-nov-2026) — léelo antes de empezar

- **Versión:** `package.json` sigue en `0.34.8`; el `CHANGELOG.md` tiene varias entradas «[Sin publicar]» (Partes 20 a 27). Subir la versión y etiquetar es un paso pendiente (ver «Versionado»).
- **Partes 20–23 (publicadas):** correo con transporte único (`transporteResend.ts`, SMTP opcional por Gmail), bitácora `correos_salientes`, `avisarFalla` + `ejecutarCronVigilado` en los cinco cron, pantalla Configuración → Correo y avisos (`/api/salud/correo`), indicadores con tope de tiempo, corrección automática del rollup de costos bloqueada (`CORRECCION_HABILITADA = false`).
- **Parte 24 (local, sin publicar):** campana de notificaciones con servidor — colección `notificaciones`, `notificar()` (`src/lib/services/notificaciones/`), `GET/POST /api/notificaciones`, `NotificationContext` hidratado desde el servidor; primer evento: `vencimientos_rrhh` (cron).
- **Parte 25 (local, sin publicar):** `indicadores-chile` tolerante a fallas de mindicador.cl (3 intentos; UF y UTM obligatorios; dólar/euro/IPC opcionales con `faltantes`), relleno de «ayer» corregido (`valorVigente`); valores legales reconfirmados el 25-nov (tasas AFP sin cambio, `UTM_VIGENTE` = 72.440).
- **Parte 26 (local, sin publicar; salida de la auditoría del 25-nov):** Next.js 16.4.3 → 16.4.6 (la 16.4.3 está en el rango de 7 avisos de seguridad y `next build` terminaba con `SecurityFatalError`); cancelar y pagar el plan exigen dueño o administrador (`src/lib/auth/gestionPlan.ts`); reglas de Firestore: `trabajadores` solo para SUPER_ADMIN/ADMIN/RRHH/CONTADOR/GERENTE_PROYECTO/JEFE_TERRENO y `organizaciones/{org}/config` solo servidor; el webhook de Flow responde 500 y avisa si no puede procesar un pago; `/api/rrhh/vencimientos` exige rol de nómina; `verifyRequestAuth` rechaza cuentas de portal y `gemini/chat` y `ai/audit` exigen organización. **Hay que desplegar las reglas** (`desplegar-reglas-firestore.bat`) para que rijan en producción. Pendiente conocido de esa parte: el sueldo y los datos bancarios siguen dentro de la ficha `trabajadores` que lee JEFE_TERRENO y GERENTE_PROYECTO; lo correcto es sacarlos a una subcolección solo-nómina.
- **Parte 27 (local, sin publicar; segunda tanda de la auditoría):** `createTask` ya no simula encolados (`ColaNoDisponibleError` → 503 + aviso); errores de proveedores no se reenvían al navegador; reglas: el usuario no escribe su propio `rolAplicacion` en `usuarios`/`users` y las organizaciones solo se crean con id propio; `avisarFalla` en DTE secundario, Previred y eliminar cuenta. **También exige desplegar reglas.**
- **Parte 28 (local, sin publicar):** +40 pruebas en rutas de dinero y RRHH (`pagar`, `emitir`, `firmar`, `finance/invoices`); sin cambios de comportamiento.
- **Parte 29 (local, sin publicar; datos de personal):** la ficha `trabajadores` (sueldo, AFP, banco) pasa a ser solo de nómina en `firestore.rules` (SUPER_ADMIN, ADMIN, RRHH, CONTADOR); jefe de terreno y gerente de proyecto usan `GET /api/rrhh/dotacion` (lista blanca: id, nombre, cargo, obra, estado) y `GET /api/finanzas/nomina-proyectada` (una cifra). El QR de asistencia ya no entrega la nómina: el trabajador escribe su RUT y `POST /api/asistencia/qr/[token]/identificar` lo confirma. Importar nómina ya no pisa la ficha de otra organización con el mismo RUT (`conflictos`). Errores de correo crudos y el 403 de vacaciones de otra organización cerrados. Módulo de depreciación (`domain/finanzas/depreciacion.ts`, sin pantalla, tabla SII en «verificar»). ~540 pruebas nuevas en total. **También exige desplegar reglas.**
- **Parte 30 (local, sin publicar):** `domain/hr/dj1887.ts`, cálculo anual por trabajador de la DJ 1887 (sin archivo SII, sin actualización por IPC, sin pantalla); falta el documento de formato del SII y los factores de actualización.
- **Ola 1 legal (11-dic-2026, rama `claude/ola1-legal-2026-12-11`, local, sin publicar):** cesantía de 11 años (trabajador 0 %, empleador 0,8 %; antigüedad desde la fecha de ingreso al primer día del período, `antiguedadServicio.ts`), SIS por período (1,79 % desde rem. noviembre 2026) sin doble conteo con la reforma (el 3,5 % ya lo incluye), calendario completo de la cotización del empleador de la Ley 21.735 (1 % ago-2025, 3,5 % ago-2026, 4,25 % ago-2027 … 8,5 % ago-2033), tope de mutual adicional (DS 110 hasta 3,4 % + DS 67 hasta 6,8 %), escala de la Ley 21.122 por fecha de contrato, UF del finiquito = último día del mes anterior al pago, tabla de asignación familiar (solo tabla), UTM por período (enero 2027 $73.239 del SII) y avisos visibles cuando falta el ingreso mínimo de enero 2027 (decreto pendiente, a más tardar 15-ene-2027) o se arrastran parámetros de otro mes. **Ley 21.719 rige desde el 15-oct-2027 (Ley 21.855, D.O. 23-nov-2026), no desde el 1-dic-2026.** Previred layout v101: solo el campo 93 (tipo de jornada); los campos 92, 94 y 95 siguen pendientes de especificación verificable (el archivo declara de menos la reforma y la pantalla lo avisa). Detalle y estado verificado/no verificado de cada dato: `docs/legal/ola1-legal-2026-12-11.md`.
- **Verificado en la nube sobre este árbol (Parte 30):** tsc 0, eslint 0 errores (≈819 avisos de deuda), suite 6730 pruebas (1 omitida), reglas de Firestore 162/162, coherencia sin regresiones, `next build` completo. Variables de entorno en `docs/VARIABLES_ENTORNO.md`.
- **Pendientes del dueño** (nadie más puede hacerlos): `SMTP_USER` y `SMTP_PASS` en Vercel (Production) y luego Redeploy; ejecutar `desplegar-reglas-firestore.bat`; decidir sobre el posible hueco de UF/UTM del 19 al 24-nov en `indicadores_economicos_chile`; reconfirmar las tasas AFP de diciembre contra Previred y subir `UTM_VIGENTE` en enero cuando el SII publique la UTM de enero (`UTM_VIGENTE` ya está en 72.802).
- **Backlog técnico:** webhook de Resend (entregado/rebotado) y lista de supresión; más eventos de notificación (adicionales de obra, checklist de seguridad, vigencias, CPI/SPI); preferencias y baja de un clic; que mano de obra y equipos escriban en `cost_ledger` antes de habilitar la conciliación; los cron de Previred y vigencias dependen de fuentes externas intermitentes.
- **Cómo se publica:** nunca desde la nube. Se arma un commit local verificado y el dueño (o Claude con su autorización expresa) corre el `.bat` de publicación, que revisa árbol limpio, `git pull --ff-only`, `npm test` y recién ahí hace `push`. Verificar el despliegue en Vercel después.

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
└── middleware.ts               # Middleware de autenticación (NO modificar; antes proxy.ts)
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
| Modal / panel lateral | `B2BModal` (`variante="centro" \| "lateral"`, `tamano` sm/md/lg/xl) | Cabecera y pie `px-6 py-4`, cuerpo `p-6` (cuadrícula de 8); foco, Escape y scroll los da @base-ui. Nunca `fixed inset-0` a mano. |
| Botón | `B2BButton` (`tamano` sm 32 px · md 40 px · lg 48 px · icono 40 px; `variant` primary/outline/ghost/peligro; `cargando`) | Acciones de formularios y pies de modal siempre con este botón. |
| Tarjeta / sección | `B2BPanel relleno="compacto" \| "normal" \| "amplio"` (16 px · 16→24 px · 24→32 px) | No escribir `p-4`/`p-6` sueltos en `className`. |

### 3. Tipografía mínima

- **Desde el 1-ene-2027 el panel usa solo cuatro tamaños** (`text-display`, `text-titulo`, `text-cuerpo`, `text-caption` = 12 px) y la cuadrícula de 8 puntos; la escena de obra y el vidrio en capas mandan sobre reglas anteriores que choquen. Ver «Escena y vidrio» en `DESIGN.md`.

- Texto mínimo: **9.5px** — el usuario tiene fatiga visual con UI densa
- Preferir jerarquía clara por tamaño y peso: en el panel todo va en Inter (títulos incluidos desde el 30-dic-2026; `globals.css` traduce `font-display`/`font-sora` a Inter dentro del panel), números con `font-mono` (Inter con ancho fijo)

### 4. Animaciones

- Usar **Framer Motion** para transiciones de entrada (`initial`, `animate`, `exit`)
- No usar `transition` CSS crudo para animaciones de componentes principales
- Duraciones del sistema: `var(--duration-fast)` 100ms · `var(--duration-normal)` 175ms · `var(--duration-slow)` 250ms

### 5. Identidad ObraPro y especialidades

- Identidad ObraPro: tinta, papel y grises con el naranja como único acento (ver `docs/archivo/` y `src/lib/pdf/marca/tokens.ts`). No usar azul, violeta ni verde como decoración; los `--status-*` son solo para estados reales.
- Las especialidades se distinguen por rótulo e ícono, no por color de marca.

### 6. Bitácora de responsive design y reglas permanentes (nov-2026)

Historia: el 8-nov-2026 se midió el panel completo (150 pantallas) en 360, 768 y 1366 px: 0 desbordes laterales, 0 elementos cortados, 0 letra bajo 9.5 px; lo único que fallaba eran áreas táctiles chicas. Se corrigió con `@media (pointer: coarse)` en `globals.css`, enlaces con `min-h-6`/`BackLink`, letra mínima 9.5 px, y dos indicadores nuevos en `coherencia` (`textoBajo95px` = 0, `cuadriculasSinColapsoMovil` = 33, solo pueden bajar). El 9-nov se integró el «diseño calmado» (143 archivos): esqueletos de carga (`EsqueletoPagina`), `PantallaError`, errores con `mensajeErrorUsuario`, botones naranja sólidos pasados a tinta. Las medidas detalladas están en `claude/estado-responsive-2026-11-08.md` y `claude/estado-diseno-calmo-2026-11-08.md` del proyecto, y el método en `e2e/responsive/LEEME.md` y `ARREGLOS.md`.

**Reglas permanentes (valen para toda pantalla nueva o modificada):**

- Se diseña de 320 px hacia arriba; ninguna pantalla puede desplazarse de lado. Anchos con `w-full max-w-*`, nunca `w-[600px]` fijo; hijos de flex/grid con texto largo llevan `min-w-0` y `truncate` o `break-words`; nunca `w-screen`/`100vw`; en celular `min-h-dvh`/`h-dvh`, no `100vh`.
- Tablas: en celular pasan a tarjetas (patrón `TablasAdaptables` / `grid-tarjeta` de `globals.css`); si deben seguir siendo tabla, `overflow-x-auto` alrededor de la tabla, nunca de la página.
- Grillas de 3 o más columnas siempre con base `grid-cols-1` o `grid-cols-2` y salto con `sm:`/`lg:`.
- Texto mínimo 9.5 px (portal del trabajador: 14–16 px, se usa a pleno sol). Áreas táctiles mínimas 24 px (WCAG 2.5.8); botones de solo ícono `min-h-11 min-w-11` (44 px).
- Modales y paneles laterales: `B2BModal` (en celular a pantalla completa), nunca `fixed inset-0` a mano. Barras inferiores: `padding-bottom` con `env(safe-area-inset-bottom)`.
- Cargando = `EsqueletoPagina`; error = `PantallaError`/`B2BErrorState` con `mensajeErrorUsuario`; jamás `e.message` crudo en pantalla. Dato sin valor = neutro («Sin registro»/«Sin datos aún»), nunca con color `--status-*`.
- Enlaces a `/login` o pantallas protegidas desde páginas públicas: `<Link prefetch={false}>` (el proxy deja 10 solicitudes por minuto e IP en `/login` y `/api/auth/*`).
- Antes de publicar un cambio de layout, tabla, modal o barra lateral: `npm run build && npm run start` y `npm run test:responsive` (8 tamaños de 320 a 1920 px; `RESP_OSCURO=1` para el tema oscuro). Cómo arreglar cada hallazgo: `e2e/responsive/ARREGLOS.md`.
- Calma visual (30-dic-2026, ver `DESIGN.md`): lo normal no se pinta, nada late (`alarmasQueLaten` = 0), táctil de 44 px, máximo tres avisos flotantes y una acción principal por pantalla.
- Sin medir todavía: `ingenieria/electrico`, `ingenieria/termico`, `abastecimiento/oc`, portal del trabajador y tema oscuro con sesión real.

### 7. Sistema visual vigente

`DESIGN.md` y `src/app/globals.css` son la fuente: papel, tinta y grises con el naranja `--primary` como único acento; tema claro `obrapro-canvas` (por defecto) y `graphite` (oscuro); Inter en títulos, lectura y cifras (estilo sereno del 30-dic-2026: tarjetas sin borde sobre fondo gris, títulos grandes sin ícono; ver `DESIGN.md`); esquinas suaves y sombras mínimas, siempre desde los tokens (decisión del dueño del 29-dic-2026; antes era cuadrado). Componentes canónicos: `src/components/b2b`, `EncabezadoPagina`, `StatusBadge`; catálogo vivo en `/dashboard/sistema`. **No existe en el repo ni en los documentos del proyecto un sistema llamado «Blueprint Glass UI»**: si alguien lo pide, preguntar de dónde sale antes de implementar algo, y no mezclarlo con este sistema (desde el 30-dic-2026, por decisión del dueño, hay vidrio solo en lo que flota —barras, cajón y menús— con la clase `vidrio` de `shell.css`; el contenido va siempre sólido).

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
- **Un cron que recorre todas las organizaciones usa `recorrerOrganizaciones`**
  (`src/lib/services/recorrerOrganizaciones.ts`, 31-dic-2026): páginas de 200,
  8 a la vez, y el avance del día en `cron_estado/{origen}`; una segunda entrada
  diaria en `vercel.json` sigue donde quedó la primera (Hobby solo permite una
  corrida al día por entrada). Nunca `collection("organizaciones").get()` entero.
  Avisos de configuración que afectan a muchas organizaciones van en UN
  `avisarFalla` resumen por corrida, no uno por organización.
- Proveedor: si están `SMTP_HOST`, `SMTP_USER` y `SMTP_PASS` (opcionales
  `SMTP_PORT`, 465 por defecto, y `SMTP_FROM`), todo sale por SMTP
  (`transporteSmtp.ts`; pensado para Gmail con contraseña de aplicación, sin
  dominio propio). Si no, por Resend.
- Variables: `RESEND_API_KEY`, `RESEND_FROM_EMAIL` (debe ser de un dominio
  VERIFICADO en Resend; `onboarding@resend.dev` solo entrega al dueño de la
  cuenta), `ALERTAS_EMAIL`. `RESEND_FROM_LIQUIDACIONES` y `RESEND_FROM_REPORTES`
  son opcionales, con respaldo en `RESEND_FROM_EMAIL`.
- Estado del correo en producción: `GET /api/salud/correo` (SUPER_ADMIN/ADMIN ven
  el estado de su empresa; la configuración técnica solo `OPERADORES_PLATAFORMA`).
- **Diseño de los correos (dic-2026):** todo correo se arma con `renderCorreo`
  (`plantillaCorreo.ts`); nunca HTML propio. Íconos en `public/marca/correo/`
  (`node scripts/generar-iconos-correo.mjs`). Correos de cuenta en
  `correosCuenta.ts`; aviso de inicio de sesión en `avisoInicioSesion.ts`
  (cookie `op_dispositivo`, colecciones `dispositivos_panel` y
  `avisos_inicio_sesion`, enlace firmado `enlaceSeguridad.ts`). Los resúmenes
  diarios llevan `claveDelDia(...)` para no duplicarse.
- **Notificaciones dentro de la aplicación (campana):** se crean SOLO con
  `notificar()` (`src/lib/services/notificaciones/notificar.ts`), dirigidas a
  una audiencia por rol (`{ roles: [...] }`) o por uid, con una `claveUnica`
  que evita duplicados del día. Se leen por `GET /api/notificaciones` y las
  marca leídas `POST` (por usuario). El navegador las hidrata en
  `NotificationContext` (cada 3 min solo con la pestaña a la vista, y al volver a ella). La bandeja pide a Firestore solo lo del usuario con `audiencia array-contains-any` (`rol:X`, `uid:Y`; índice compuesto en `firestore.indexes.json`) y cada aviso lleva `expiraEn` (90 días) para la política TTL. Nunca escribir ni
  leer `notificaciones` desde el cliente: las reglas la cierran. Eventos hoy
  cableados: `vencimientos_rrhh` (cron).

## Normas y valores legales con su versión (fuente: `registroVigencias.ts`)

Regla: ninguna norma entra al repo sin su ficha en `src/lib/normativa/registroVigencias.ts` (identificador, organismo, vigencia, última verificación, URL oficial y artículos citados); si no se contrastó contra el texto oficial queda en `verificar`. Los valores numéricos legales (UF/UTM de respaldo, tasas AFP, topes, IMM, SIS, mutual) viven en `src/lib/domain/hr/previredIndicadores.ts` y su vigencia en `vigenciaIndicadores.ts`: `vigenciaIndicadores.test.ts` **falla cuando un valor pasa su plazo de revisión** (tasas AFP y UTM de respaldo: cada 31 días), lo que bloquea `npm test` y toda publicación. Reconfirmar contra la fuente oficial (Previred, SII, BCN, DT) y mover `verificadoEl`; nunca mover la fecha sin verificar.

Tabla generada del registro (25-nov-2026): id | denominación | versión | organismo | estado | última verificación | próximo cambio.

| `ds-92-1983` | Reglamento de Instaladores Eléctricos y de Electricistas de Recintos de Espectáculos Públicos | DS N°92/1983 | Ministerio de Minería / SEC | vigente | 2026-11-01 | — |
| `ds-8-2019` | Reglamento de Seguridad de las Instalaciones de Consumo de Energía Eléctrica | DS N°8/2019 | Ministerio de Energía | vigente | 2026-11-01 | — |
| `ric-01-19` | Pliegos Técnicos Normativos RIC N°01 a RIC N°19 (Reglamento de Seguridad de Instalaciones de Consumo) | Res. Exenta N°33.877/2020 | Superintendencia de Electricidad y Combustibles (SEC) | vigente | 2026-11-01 | — |
| `ds-44-2024` | Reglamento sobre gestión preventiva de los riesgos laborales | DS N°44/2024 | Ministerio del Trabajo y Previsión Social | verificar | 2026-12-30 | — |
| `ley-21830` | Reajuste del Ingreso Mínimo Mensual, asignaciones familiar y maternal, y subsidio familiar | Ley N°21.830 | Ministerio del Trabajo y Previsión Social | vigente | 2026-11-01 | 2027-01-01: Reajuste por IPC mayo-diciembre 2026; decreto a más tardar el 15-01-2027. |
| `ley-21735` | Reforma al Sistema de Pensiones y creación del Fondo Previsional de Seguridad Social | Ley N°21.735 | Ministerio del Trabajo y Previsión Social | vigente | 2026-12-11 | 2027-08-01: Sube la cotización del empleador de 3,5% a 4,25% (rem. de agosto 2027); luego cada agosto hasta 8,5% en 2033. |
| `ley-21561` | Modifica el Código del Trabajo con el objeto de reducir la jornada laboral ordinaria a 40 horas semanales | Ley N°21.561 | Ministerio del Trabajo y Previsión Social | vigente | 2026-11-01 | 2028-04-26: La jornada ordinaria baja de 42 a 40 horas semanales. |
| `ley-21719` | Regula la protección y el tratamiento de los datos personales y crea la Agencia de Protección de Datos Personales | Ley N°21.719 | Ministerio de Hacienda | por_entrar_en_vigencia (15-oct-2027, Ley 21.855, D.O. 23-nov-2026) | 2026-12-11 | — |
| `oguc-ds-47-1992` | Ordenanza General de Urbanismo y Construcciones (OGUC) | DS N°47/1992 | Ministerio de Vivienda y Urbanismo (MINVU) | vigente | 2026-11-06 | — |
| `ridaa-ds-50-2002` | Reglamento de Instalaciones Domiciliarias de Agua Potable y de Alcantarillado (RIDAA) | DS N°50/2002 | Ministerio de Obras Públicas (MOP) | verificar | 2026-11-01 | — |
| `ds-66-2007` | Reglamento de Instalaciones Interiores y Medidores de Gas | DS N°66/2007 | Ministerio de Economía, Fomento y Reconstrucción / SEC | vigente | 2026-11-06 | — |
| `nch-853-2007` | Acondicionamiento térmico - Envolvente térmica de edificios - Cálculo de resistencias y transmitancias térmicas | NCh853:2007 | Instituto Nacional de Normalización (INN) | derogada | 2026-11-06 | — |
| `nch-853-2021` | Acondicionamiento térmico - Envolvente térmica de edificios - Métodos de cálculo | NCh853:2021 | Instituto Nacional de Normalización (INN) / declarada oficial por MINVU | vigente | 2026-11-06 | — |
| `nch-1079-2008` | Arquitectura y construcción - Zonificación climático habitacional para Chile y recomendaciones para el diseño arquitectónico | NCh1079:2008 | Instituto Nacional de Normalización (INN) | verificar | 2026-11-01 | — |
| `nch-2485-2000` | Instalaciones domiciliarias de agua potable - Diseño y cálculo | NCh2485:2000 | Instituto Nacional de Normalización (INN) | verificar | 2026-11-01 | — |
| `nch-1105-1999` | Ingeniería sanitaria - Alcantarillado de aguas residuales - Diseño y cálculo de redes | NCh1105:1999 | Instituto Nacional de Normalización (INN) | verificar | 2026-11-01 | — |

Valores legales verificados el 2026-11-25: tasas AFP (Previred, remuneraciones noviembre 2026: Capital 11,44 · Cuprum 11,44 · Habitat 11,27 · PlanVital 11,16 · ProVida 11,45 · Modelo 10,58 · Uno 10,46), UTM diciembre 2026 $72.802 (SII, verificada el 2026-12-02; antes 72.440). NCh2485 (agua potable) está integrada con sus cifras citadas (§5.6.1, §5.6.2, §4.1.1, §5.3) pero figura `verificar` en el registro; DS66 Tabla VIII y CEV grados-día siguen `verificar` por falta de la fuente.

---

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

`src/middleware.ts` (antes `proxy.ts`; no existe `src/proxy.ts`) — **NO modificar**.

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

### Registros de prevención con firma por QR (dic-2026)

Colección raíz `sesiones_firma/{id}` (+ `firmas`, `archivos`), sin regla propia a
propósito: el cierre por defecto la deja solo para el servidor. No se negocia:

- No existe ruta para editar ni borrar un registro. Un error se anula, con motivo.
- El QR nunca entrega la lista de la cuadrilla; confirma a UNA persona por su RUT.
- `textoSellado` define la huella: un campo nuevo del registro se agrega ahí con
  una `version` nueva, porque cambia la verificación de lo ya sellado.
- El texto que se acepta al firmar se versiona (`VERSION_CONSENTIMIENTO`).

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

## Subagentes y modelo (Claude Code)

- Modelo del proyecto: `opusplan` (`.claude/settings.json`): Opus planifica y revisa, Sonnet ejecuta.
- `.claude/agents/mecanico.md` (`model: haiku`): tareas mecánicas y de bajo riesgo — inventarios con grep, codemods ya documentados en `scratch/codemods/`, renombres, correr `npm run coherencia`/`lint`/`typecheck`, actualizar tablas de documentación. No toca motores, reglas, `middleware.ts`, variables de entorno ni lógica de negocio.
- `.claude/agents/revisor.md` (`model: opus`): revisión de solo lectura de cambios o módulos (seguridad multi-tenant, reglas de Firestore, errores, normativa, diseño). Entrega hallazgos priorizados con archivo y línea; no edita.
- `.claude/agents/probador-rutas.md` (`model: sonnet`): escribe pruebas Vitest de rutas API sin cobertura (401/403, aislamiento de organizacion, cuerpo no JSON, errores sin `e.message`); comprueba que cada prueba falla al romper la proteccion; reporta bugs con `ruta:linea`.
- `.claude/agents/privacidad-personal.md` (`model: opus`): revision de solo lectura de datos de personal (ficha de nomina, portal, QR, Ley Karin, ARCOP): campos de mas por rol, aislamiento, retencion, logs. Las citas legales van con `verificar` si no estan en `registroVigencias.ts`.
- `.claude/agents/verificador-final.md` (`model: opus`): compuerta esceptica antes de publicar; veredicto LISTO / NO LISTO / LISTO CON RESERVAS segun tsc, lint, coherencia, vitest, reglas y build ejecutados por el, no por lo que otro afirme.
- `.claude/agents/disenador-ui.md` (`model: opus`): compuerta de acabado de pantallas (solo lectura): PASS/HOLD con evidencia contra las reglas de diseño, responsive y accesibilidad.
- `.claude/agents/normativa-chile.md` (`model: sonnet`): verifica UTM, AFP, IMM y normas contra fuentes oficiales y prepara el cambio y las pruebas; no publica.
- Equipo, flujo por ramas y PR, horario de oficina y barandas: `docs/equipo/EQUIPO-NUBE.md`; cómo conectar GitHub y los agentes: `docs/equipo/GUIA_GITHUB.md`. Inspiración de los agentes: `.claude/agents/NOTICE.md`.
- Usar subagentes para trabajo acotado y paralelo; las decisiones de publicación, Vercel, Firestore y credenciales las confirma siempre el dueño.

---

## Lo que NO hacer

- No usar `bg-white`, `text-black`, `bg-gray-*` ni ningún color estático de Tailwind
- No modificar `src/middleware.ts`
- No cambiar constantes en `src/lib/engines/` sin verificar contra normativa chilena
- No hacer llamadas a Firestore directamente desde componentes UI
- No crear componentes contenedor desde cero si existe uno en `kernel/` o `ui/`
- No commitear con build fallido o tests rotos

### Nunca hacer esto (lista consolidada, nov-2026)

**Datos y normativa**
- Nunca inventar una cifra normativa, un plazo legal ni una fuente: sin texto oficial queda `verificar`. Nunca mover un `verificadoEl` sin haber leído la fuente.
- Nunca borrar ni reescribir datos de producción (Firestore) desde un script o un cron «para corregir»; la conciliación del `cost_ledger` está bloqueada a propósito (`CORRECCION_HABILITADA = false`) hasta que mano de obra y equipos escriban en él.
- Nunca guardar el cuerpo de los correos en la bitácora, ni datos personales sensibles en el cuerpo de una notificación (el detalle va tras el enlace con sesión).

**Seguridad y secretos**
- Nunca leer la ficha completa de `trabajadores` (sueldo, AFP, banco) desde el navegador con un rol que no sea de nómina: lo de obra pasa por `/api/rrhh/dotacion` (lista blanca) y los totales por `/api/finanzas/nomina-proyectada`. Un campo nuevo en la ficha NO sale al navegador salvo que se agregue a `proyectarDotacion`.
- Nunca entregar en una ruta pública (QR de asistencia, portal) una lista de personas: se identifica a UNA persona que ya escribió su RUT, con tope por IP aplicado antes de consultar.
- Nunca escribir con `merge` en un documento cuyo id es global (el RUT) sin comprobar que su `organizationId` es el de quien escribe.
- Nunca imprimir, copiar a archivos, commits o chat valores de variables de entorno, claves, contraseñas de aplicación ni tokens; solo sus nombres. Nunca copiar secretos de Production a Preview.
- Nunca desplegar reglas de Firestore/Storage ni cambiar permisos o configuración de seguridad sin que el dueño lo ordene y lo ejecute (`desplegar-reglas-firestore.bat`).
- Nunca leer o escribir `notificaciones`, `correos_salientes` ni `alertas_sistema` desde el cliente: solo por rutas API con `verificarSesionStaff` (el Admin SDK salta las reglas, así que la sesión es la única barrera). La organización sale del token, nunca de la petición.
- Nunca dar al trabajador del portal el claim `organizationId` (usa `portalOrgId`); nunca devolver errores crudos (`e.message`, `String(error)`) en una respuesta de API.
- Nunca importar `resend` ni `nodemailer` fuera de `src/lib/services/email/`; nunca enviar correos reales desde pruebas ni desde Preview.

**Publicación y git**
- Nunca publicar (`git push`, Redeploy, `vercel deploy`) sin la orden expresa del dueño; nunca `push --force` ni `reset --hard` sobre trabajo ajeno; no usar `--no-verify` salvo en la rutina de publicación, que ya corrió las pruebas.
- Nunca commitear con build, tipos o tests en rojo, ni subir un indicador de `coherencia.base.json` (solo pueden bajar). Nunca mezclar dos partes no relacionadas en un mismo commit.
- Nunca dejar un cron sin `ejecutarCronVigilado` ni responder 500 sin avisar con `avisarFalla`.
- Nunca exportar desde un `route.ts` nada que no sea un método HTTP o su configuración (`runtime`, `maxDuration`, `dynamic`…): rompe `next build` aunque `tsc` suelto pase. Las funciones auxiliares van a `src/lib/`. Para detectarlo, correr `tsc --noEmit` DESPUÉS de un `next build` (usa los tipos de `.next/types`).
- Nunca dejar una ruta de plan o de dinero (`billing/*`) abierta a cualquier miembro: exigir `puedeGestionarPlan` y sesión con revocación. Nunca tomar el origen de un pago de la cabecera `Origin`.
- Nunca guardar credenciales o cabeceras de integraciones en una subcolección del comodín `organizaciones/{org}/**`: el comodín da lectura a todo miembro. Las que guardan secretos van a una colección cerrada al cliente (como `integraciones` o `config`).
- Nunca simular un éxito: una función que no pudo hacer su trabajo (encolar, enviar, guardar) lanza o devuelve el fallo; jamás una respuesta «ok» con datos inventados (`simulated-task-…`, `mock-…`).
- Nunca guardar en `usuarios/{uid}` ni `users/{uid}` un campo que otorgue privilegios (`rolAplicacion`): el perfil lo escribe el propio usuario. Los roles viven en `roles_miembros` (servidor).
- Nunca subir `next` (ni dependencias del servidor) sin correr `npm audit`, tipos, lint, pruebas y `next build`; una versión dentro de un aviso de seguridad hace fallar el build.

**Código y diseño**
- Nunca tocar `src/middleware.ts` ni constantes de `src/lib/engines/` sin verificar la norma. Nunca crear documentos de estado/auditoría en la raíz (van en `docs/archivo/` o aquí).
- Nunca colores estáticos de Tailwind ni hex en `.tsx`; nunca esquinas redondeadas, sombras ni degradados; nunca `fixed inset-0` a mano ni `w-[Npx]` fijo; nunca letra bajo 9.5 px.
- Nunca `any`, `as unknown as`, `@ts-ignore` ni `eslint-disable` sin justificación escrita; nunca llamar a Firestore desde componentes de UI.
