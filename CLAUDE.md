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

```
src/
├── app/                        # App Router — rutas y páginas
│   ├── dashboard/              # Todas las vistas protegidas
│   │   ├── abastecimiento/     # Órdenes de compra, proveedores, bodega
│   │   ├── activos/            # Maquinaria y flota
│   │   ├── apus/               # Análisis de Precios Unitarios
│   │   ├── billing/            # Suscripción y facturación (Flow)
│   │   ├── configuracion/      # Equipo, roles, parámetros maestros
│   │   ├── crm/                # Clientes, pipeline comercial
│   │   ├── empresa/            # Legal y societario
│   │   ├── finanzas/           # Cuentas por pagar/cobrar, flujo de caja
│   │   ├── ia/                 # Asistente / agente IA
│   │   ├── licitacion/         # Licitaciones
│   │   ├── proyectos/          # Gestión de proyectos (incluye estudio,
│   │   │                       #   cubicación, presupuesto, ingeniería por [id])
│   │   ├── reportes/           # Reportería y BI
│   │   └── rrhh/               # Trabajadores, liquidaciones, Previred
│   └── api/                    # API Routes
├── components/
│   ├── kernel/                 # Componentes base del sistema (usar siempre)
│   │   ├── BaseElements.tsx    # Botones, inputs, badges primitivos
│   │   ├── DashboardShell.tsx  # Layout principal con Sidebar
│   │   ├── Sidebar.tsx         # Navegación lateral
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
│   │   ├── structural.ts, motor-nch433-2026.ts  # Motor estructural (NCh433)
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
| Token | Uso |
|---|---|
| `--bg-base` | Fondo de página |
| `--bg-surface` | Cards y paneles |
| `--bg-elevated` | Elementos elevados |
| `--text-primary` | Texto principal |
| `--text-secondary` | Texto secundario |
| `--text-muted` | Texto terciario |
| `--border-default` | Borde estándar |
| `--border-subtle` | Borde suave |
| `--primary` | Acción principal (Blueprint Blue #2D6BE4) |
| `--accent` | Acento secundario (ObraPro Orange #FF6B2B) |

### 2. Componentes base — no reinventar

Antes de crear un contenedor desde cero, revisar:
- `src/components/kernel/BaseElements.tsx` — botones, badges, inputs
- `src/components/kernel/DashboardShell.tsx` — layout de página
- Componentes Shadcn en `src/components/ui/`

### 3. Tipografía mínima

- Texto mínimo: **9.5px** — el usuario tiene fatiga visual con UI densa
- Preferir jerarquía clara: títulos con `font-display` (Sora), contenido con `font-sans` (Inter), números con `font-mono` (JetBrains Mono)

### 4. Animaciones

- Usar **Framer Motion** para transiciones de entrada (`initial`, `animate`, `exit`)
- No usar `transition` CSS crudo para animaciones de componentes principales
- Duraciones del sistema: `var(--duration-fast)` 100ms · `var(--duration-normal)` 175ms · `var(--duration-slow)` 250ms

### 5. Especialidades — colores semánticos

Cada especialidad tiene su paleta en `src/lib/design-system.ts` (`DS.specialty`):
- `electrico` → azul
- `sanitario` → verde
- `gas` → naranja
- `termico` → violeta

---

## Motores de cálculo — reglas críticas

Los engines en `src/lib/engines/` implementan normativa chilena oficial:

| Motor | Normativa |
|---|---|
| `electric.ts` / `electricUnified.ts` | RIC (Reglamento de Instalaciones de Corriente) |
| `sanitary.ts` | RIDAA (Reglamento de Instalaciones Domiciliarias de Agua) |
| `thermal.ts` | OGUC (Ordenanza General de Urbanismo y Construcción) |
| `gas.ts` | RIDAA + Norma SEC |
| `structural.ts`, `motor-nch433-2026.ts` | NCh433.Of1996 Mod.2009 (DS61/2011), NCh430, NCh1537. El sufijo "2026" en el nombre del archivo NO implementa la revisión NCh433:2026 del INN (aún sin oficializar por decreto MINVU a ago-2026) — ver advertencia en cabecera del archivo. |
| `cubicacionEngine.ts` | NCh204:2020, NCh353:2018, Manual MOP Vol.3, OGUC Art.5.7.5 |

**NUNCA modificar constantes normativas sin verificar contra la norma chilena vigente.**
Los tests en `src/__tests__/` validan estos motores — deben pasar siempre.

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
- **Nunca crear un nuevo documento de "estado del proyecto" / "auditoría final" / "plan maestro" en la raíz del repo o en `docs/`.** Actualizar `CLAUDE.md`/`DATA_MODEL.md` in situ. Si de verdad hace falta un documento nuevo (una auditoría puntual, un plan de un sprint), va directo a `docs/archivo/` desde el día 1 — nunca a la raíz.
- Antes de escribir un `DESIGN.md`, `ARQUITECTURA_*.md`, `AUDITORIA_*.md` nuevo: revisar si ya existe uno vigente. Si existe pero está desactualizado, actualizarlo — no crear un segundo.

---

## Lo que NO hacer

- No usar `bg-white`, `text-black`, `bg-gray-*` ni ningún color estático de Tailwind
- No modificar `src/proxy.ts`
- No cambiar constantes en `src/lib/engines/` sin verificar contra normativa chilena
- No hacer llamadas a Firestore directamente desde componentes UI
- No crear componentes contenedor desde cero si existe uno en `kernel/` o `ui/`
- No commitear con build fallido o tests rotos
