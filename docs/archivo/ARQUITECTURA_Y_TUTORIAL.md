# ObraPro Chile — Arquitectura, Funcionamiento y Tutorial
### Documento maestro · Junio 2026 · basado en evidencia del repositorio

> Este documento explica **qué es** el proyecto, **cómo está construido**, **cómo
> funciona por dentro**, **cómo trabajar en él** (tutorial) y **en qué estado real
> está cada parte**. Es el documento de onboarding técnico que le pasarías a un
> desarrollador nuevo (o a un inversionista que quiere entender el activo).
>
> Para el veredicto de inversión/go-live, ver `AUDITORIA_GO_LIVE.md`.
> Métricas verificadas: **478 archivos** TS/TSX · **~96.000 LOC** · **24 archivos
> de test** · **22 motores de cálculo** · **108 páginas de dashboard**.

---

## 1. Qué es ObraPro

Un **ERP/SaaS vertical para construcción e ingeniería en Chile**. Su foso —lo que
nadie más tiene— son los **motores de cálculo normativo chileno** (eléctrico,
sanitario, gas, térmico, estructural) que generan memorias técnicas válidas según
norma. Alrededor de ese núcleo hay un ERP de gestión de obra: presupuestos, APU,
programación, finanzas, RRHH, control de obra y gestión legal.

**Para quién:** oficinas técnicas, calculistas/especialistas independientes,
constructoras pyme, ITO, contratistas.

---

## 2. Stack tecnológico (verificado en `package.json`)

| Capa | Tecnología |
|---|---|
| Framework | Next.js 16 (App Router) · React 19 · TypeScript estricto |
| UI | Tailwind CSS · Framer Motion · Lucide · Shadcn/Radix |
| Estado | React Context + Zustand (`src/store`, hooks `useXStore`) |
| Backend | Next.js API Routes + Firebase Admin SDK |
| Base de datos | Firebase Firestore (NoSQL documental) |
| Auth | Firebase Auth (Google · Email · Anónimo) + JWT verificado vía JWKS |
| Pagos | **Flow** (pasarela chilena) — `flowService.ts` |
| IA | Anthropic + Google Gemini (gateados por API key) |
| Observabilidad | Sentry (client/server/edge) |
| Tests | Vitest (unit) + Playwright (E2E) |
| CI/CD | GitHub Actions (`.github/workflows/ci.yml`) |
| PDF | jsPDF + generators propios (`lib/services/pdf`) |

---

## 3. El árbol del proyecto (comentado)

```
src/
├── app/                          # App Router — rutas (URLs) y API
│   ├── (auth)/login/             # Login y registro de empresa
│   ├── onboarding/               # Crear organización (1er login)
│   ├── unirse/                   # Aceptar invitación (?token=)
│   ├── privacidad/               # Política de privacidad (pública)
│   ├── terreno/                  # Vista de terreno (mobile-first)
│   ├── dashboard/                # TODO lo protegido (108 páginas)
│   │   ├── page.tsx              #   Centro de Operaciones (home)
│   │   ├── proyectos/[id]/...    #   Ciclo de vida del proyecto
│   │   ├── herramientas/...      #   Motores de especialidad (cálculo)
│   │   ├── finanzas/ crm/ rrhh/  #   Módulos ERP
│   │   ├── control-obra/ legal/  #   Control y gestión legal
│   │   ├── billing/              #   Suscripción (Flow)
│   │   └── configuracion/        #   Equipo, usuarios, roles, integraciones
│   └── api/                      # Endpoints server-side
│       ├── auth/   (claims, session)
│       ├── org/    (invite, join, invite/preview)
│       ├── billing/(checkout, webhook, status)   ← Flow
│       ├── resources/ apus/      (datos de negocio)
│       └── ai/ ia/ gemini/ academia/  (IA + RAG)
├── components/                   # UI por dominio
│   ├── kernel/                   #   Sidebar, DashboardShell, CommandCenter
│   ├── ui/                       #   Primitivos (CyberCard, DataGrid, etc.)
│   ├── engineering/ financial/   #   Componentes de especialidad
│   └── finanzas/ crm/ construccion/ programacion/ ...
├── contexts/                     # Estado global React
│   ├── AuthContext.tsx           #   Sesión + multi-tenant (claims)
│   ├── ProjectContext.tsx        #   Proyecto activo
│   └── ThemeContext.tsx          #   Light/Dark
├── hooks/                        # Lógica reutilizable (useXState, useXStore)
├── lib/
│   ├── engines/                  # ★ MOTORES DE CÁLCULO (núcleo del foso)
│   ├── domain/                   # Lógica de dominio pura (rbac, economia, permisos)
│   ├── services/                 # Lógica de negocio (stateless)
│   ├── repositories/             # Acceso a Firestore (capa de datos)
│   ├── kernel/normativa/         # Constantes normativas chilenas
│   ├── auth/                     # apiAuth (verificación JWT de las API)
│   ├── infrastructure/           # rateLimiter, etc.
│   ├── firebase.ts               # SDK cliente
│   └── firebaseAdmin.ts          # SDK servidor (claims, escrituras privilegiadas)
├── types/                        # Tipos globales (core, finanzas, rrhh, billing...)
├── store/                        # Zustand stores
├── workers/                      # Web Workers (ej. cpm.worker para Gantt)
└── __tests__/                    # Tests unitarios + reglas Firestore
```

---

## 4. Cómo funciona — arquitectura por capas

El flujo de datos es estrictamente en capas (patrón DDD):

```
   Usuario
     │
 ┌───▼─────────────────────────────────────────────┐
 │ UI         app/ + components/                    │  React (pantallas)
 ├──────────────────────────────────────────────────┤
 │ Estado     contexts/ (Auth, Project) + hooks/    │  Sesión, proyecto activo
 ├──────────────────────────────────────────────────┤
 │ Servicios  lib/services/  (stateless)            │  Reglas de negocio
 ├──────────────────────────────────────────────────┤
 │ Repos      lib/repositories/ (base.ts)           │  Acceso a Firestore
 ├──────────────────────────────────────────────────┤
 │ Firestore  (con Security Rules v2)               │  Persistencia + aislamiento
 └──────────────────────────────────────────────────┘

   En paralelo, sin tocar la BD:
   lib/engines/  →  cálculo normativo puro (entra data, sale resultado)
   lib/domain/   →  lógica de dominio pura (rbac, economía, permisos)
```

**Reglas del patrón (de CLAUDE.md):** los componentes NO llaman a Firestore
directo; los servicios son stateless; los repositorios encapsulan la persistencia.
Los motores de cálculo son funciones puras, testeadas, sin efectos de I/O.

### El flujo concreto de una acción (ejemplo: guardar un APU)
1. El usuario edita en la **página** `dashboard/proyectos/[id]/herramientas/apu`.
2. Un **hook/servicio** (`APUService`) toma los datos y llama al **motor**
   `apuEngine` para calcular costos.
3. El resultado se persiste vía **repositorio** (`APURepository` → `base.ts`).
4. `base.ts` lee el `organizationId` del usuario y estampa cada documento con él.
5. **Firestore Rules v2** verifican que el `organizationId` del doc coincida con
   el del usuario antes de permitir la escritura.

---

## 5. Autenticación y multi-tenant (la pieza más crítica)

**Login:** Firebase Auth (Google / email / anónimo). Al iniciar sesión, el cliente
manda el ID Token al servidor (`/api/auth/session`), que lo verifica contra la JWKS
de Google y setea la cookie `__session` (HttpOnly). El middleware `proxy.ts` protege
todo `/dashboard` exigiendo esa cookie.

**Multi-tenant (aislamiento entre empresas):** cada organización es un "tenant".
La tenancy se basa en un **custom claim `organizationId`** dentro del JWT:
- Al crear org (onboarding/registro) o aceptar invitación, una API route server-side
  setea el claim con Admin SDK (`/api/auth/claims`, `/api/org/join`).
- Las **Firestore Rules v2** sólo permiten leer/escribir un documento si
  `request.auth.token.organizationId == documento.organizationId`. Cero `get()` en
  las reglas → no rompe queries de colección.

**✅ Fuente única de tenancy (corregido):** `repositories/base.ts` resuelve el
`organizationId` **desde el custom claim** (la misma fuente que verifican las
reglas), con *fallback* al documento `users/{uid}` solo para sesiones legacy sin
claim. Antes leía únicamente del doc `users` con un comentario desactualizado
("los claims no se usan"), lo que generaba dos fuentes de verdad y riesgo de
permission-denied silencioso si divergían. Ahora el repo y la capa de seguridad
comparten la misma verdad.

**RBAC (roles):** vive en la UI vía `usePermissions()`, que cruza el rol del usuario
(`sesion.rol`: SUPER_ADMIN, ADMIN, ITO, CLIENTE, etc.) contra un mapa `PERMISSIONS`.
Las **reglas de Firestore NO verifican rol**, solo pertenencia a la org. Implicación:
el control por rol es de UI, no de seguridad dura — un usuario técnico podría saltarse
la UI. Aceptable para pyme, a endurecer para enterprise.

---

## 6. Los motores de cálculo (el foso)

En `lib/engines/` (22 motores, con tests en `__tests__`). Son **funciones puras**:
entra un input tipado, sale un resultado + memoria, sin tocar la base de datos.

| Motor | Normativa chilena | Test |
|---|---|---|
| `electric.ts` | RIC (Reglamento Inst. de Corriente) / NCh Elec 4/2003 | ✅ |
| `sanitary.ts` | RIDAA (agua potable domiciliaria) | ✅ |
| `sewer.ts` | RIDAA (alcantarillado) | ✅ |
| `hydraulic.ts` | Hidráulica sanitaria | ✅ |
| `gas.ts` | DS N°66 / norma SEC | ✅ |
| `thermal.ts` | OGUC / NCh853 (térmico, condensación) | ✅ |
| `structural.ts` + `motor-nch433-2026.ts` | NCh433 (sísmico) | ✅ |
| `soilMechanics.ts` | Mecánica de suelos | ✅ |
| `apuEngine.ts` | Análisis de Precios Unitarios | ✅ |
| `cubicacion.ts` / `cubicacionEngine.ts` | Cubicaciones | ✅ |
| `motor-gantt.ts` | Programación CPM (+ `workers/cpm.worker`) | ✅ |
| `coherenciaEngine.ts` | Validación cruzada de coherencia | ✅ |

**Regla de oro:** las constantes normativas NO se tocan sin verificar contra la
norma vigente. Los tests las protegen.

---

## 7. Modelo de datos (Firestore — colecciones reales, de `firestore.rules`)

**Núcleo multi-tenant:** `users`, `organizaciones` (con mapa `members`),
`invitaciones`, `billing_orders`.

**Proyectos:** `proyectos/{id}` con subcolecciones `herramientas`, `partes_diarios`,
`gastos`, `estados_de_pago`, `aprobaciones_pago`, `audit_logs` (inmutables),
`snapshots`.

**Negocio (todas con `organizationId` para aislamiento):** `apus`, `apu_catalogo`,
`resources`, `trabajadores`, `liquidaciones`, `contratos_trabajo`, `finiquitos`,
`asistencia`, `vacaciones`, `sence_capacitaciones`, `estados_pago`,
`cuentas_por_cobrar`, `facturas`, `finanzas_facturacion`, `rdis`, `libro_obras`,
`no_conformidades`, `interferencias_bim`, `curva_avance`, `ordenes_compra`,
`abastecimiento_proveedores`, `bodega_movimientos`, `inventario`,
`activos_maquinaria`, `subcontratos`, `permisos_dom`, `legal_normativas`,
`legal_auditorias`, `expedientes`, `crm_clientes`, `crm_contratos`,
`crm_oportunidades`, `tool_states`, `configuracion_usuarios`.

Patrón de reglas para casi todas: `read/create/update if isAuth() && myOrg(...)`,
`delete: if false` (soft-delete en la app).

---

## 8. Billing (nuevo — pasarela Flow)

Flujo de cobro implementado contra **Flow** (pasarela chilena):
1. `/api/billing/checkout` — verifica sesión, busca el plan en `PLANES`
   (`types/billing.ts`), crea el pago en Flow y guarda la orden en `billing_orders`.
2. Flow redirige al usuario a pagar; al confirmar, llama a `/api/billing/webhook`.
3. `/api/billing/status` consulta el estado; `/dashboard/billing` lo muestra.

**Gating:** requiere `FLOW_API_KEY` + `FLOW_SECRET_KEY`. Sin ellas, `/checkout`
responde 503 ("Pasarela no configurada"). Es decir: el cobro **está construido**,
falta **configurarlo y verificar el ciclo completo en producción**.

---

## 9. Seguridad — estado actual

| Control | Estado |
|---|---|
| Auth JWT real (JWKS de Google) | ✅ |
| Aislamiento multi-tenant por claim | ✅ (reglas v2) |
| Invitaciones (fuga de tokens) | ✅ Cerrada (read:false + preview server-side + rate limit) |
| Rate limiting en endpoints sensibles | ✅ (`join`, `invite/preview`) |
| Audit logs inmutables | ✅ |
| RBAC por rol en reglas | 🟡 Solo en UI, no en reglas |
| Reglas v2 desplegadas en prod | 🔴 Pendiente (proyecto sigue `estudios-mvp`) |
| Pentest externo | 🔴 No realizado |
| Subcolecciones de proyecto | 🟡 Mitigado con `parentProjectBelongsToMyOrg` |

---

## 10. Tutorial — cómo trabajar en el proyecto

### 10.1 Correr en local
```bash
npm install
cp .env.local.template .env.local      # completar credenciales Firebase
npm run dev                            # http://localhost:3000
```
Variables mínimas (cliente): `NEXT_PUBLIC_FIREBASE_*`.
Para API server (claims, billing, invitaciones): `FIREBASE_ADMIN_SDK_KEY`
(o `FIREBASE_PRIVATE_KEY` + `FIREBASE_CLIENT_EMAIL`). Para IA: `ANTHROPIC_API_KEY`
y/o `GEMINI_API_KEY`. Para cobro: `FLOW_API_KEY` + `FLOW_SECRET_KEY`.

### 10.2 Comandos clave
```bash
npm run build      # build de producción (debe pasar limpio antes de commit)
npm run test       # Vitest (unit + reglas)
npm run lint       # ESLint
# Reglas Firestore contra emulador:
firebase emulators:start --only firestore
FIREBASE_EMULATOR_HOST=127.0.0.1:8080 npm run test -- firestore.rules
```

### 10.3 Flujo de un usuario nuevo (cómo funciona de cara al usuario)
1. **Registro** en `/login` (crea empresa) → se crea `organizaciones/org_{uid}`,
   se setea el claim, entra al dashboard.
2. **Crear proyecto** en `Proyectos › Nuevo Proyecto`.
3. Dentro del proyecto: calcular **especialidades** (eléctrico, sanitario…) →
   generar **memoria PDF**; armar **APU** y **Presupuesto**; planificar **Gantt**;
   en ejecución, **Partes Diarios**, **Estados de Pago (EDP)**, control de **gastos**.
4. **Invitar al equipo** en `Configuración › Usuarios` → "Generar link de acceso".
5. **Suscribirse** en `/dashboard/billing` (Flow).

### 10.4 Cómo agregar un módulo nuevo (respetando los patrones)
1. **Tipo** en `src/types/` (interface del dominio).
2. **Motor** en `lib/engines/` si hay cálculo (función pura + test).
3. **Repositorio** en `lib/repositories/` usando `base.ts` (estampa `organizationId`).
4. **Servicio** en `lib/services/` para la lógica de negocio (stateless).
5. **Regla** en `firestore.rules` para la colección nueva (`myOrg`/`myOrgReq`) + test.
6. **Página** en `app/dashboard/...` usando componentes de `kernel/` y `ui/`
   (variables CSS del design system, nunca colores estáticos de Tailwind).
7. **Link** en `components/kernel/Sidebar.tsx` (con permiso).

---

## 11. Estado real por módulo (auditoría resumida)

✅ **Sólido / verificado:** motores de especialidad (con tests), APU, Gantt,
audit logs, auth, multi-tenant por claim, invitaciones (seguro), billing Flow
(construido, falta configurar).

🟡 **Parcial / sin verificar a profundidad:** RRHH/liquidaciones, compras/abastecimiento,
inventario/activos, CRM, reportería, IA (gateada por API key).

🔴 **Ausente:** facturación electrónica SII (DTE/CAF/firma — F29 es solo cálculo),
upload automático a Previred, despliegue a proyecto Firebase de producción.

⚠️ **Riesgo de falsa amplitud:** 108 páginas de dashboard, con scripts
`create_missing_pages.cjs` en `src/scratch/` → muchas pueden ser scaffolds. Requiere
auditoría pantalla por pantalla para certificar cuáles funcionan de extremo a extremo.

⚠️ **Deuda técnica concreta:** RBAC solo en UI (las reglas no verifican rol, solo
pertenencia). *(La doble fuente de verdad de tenancy en `base.ts` ya fue corregida:
ahora resuelve desde el claim con fallback al doc `users`.)*

---

## 12. Glosario chileno (para entender el dominio)

| Sigla | Qué es |
|---|---|
| **RIC** | Reglamento de Instalaciones de Corriente (eléctrico, ex NCh Elec 4/2003) |
| **RIDAA** | Reglamento de Instalaciones Domiciliarias de Agua y Alcantarillado |
| **OGUC** | Ordenanza General de Urbanismo y Construcciones |
| **LGUC** | Ley General de Urbanismo y Construcciones |
| **NCh433** | Norma chilena de diseño sísmico de edificios |
| **DS N°66** | Decreto que regula instalaciones de gas |
| **SEC** | Superintendencia de Electricidad y Combustibles |
| **SII** | Servicio de Impuestos Internos (tributario) |
| **DTE** | Documento Tributario Electrónico (factura electrónica) |
| **CAF** | Código de Asignación de Folios (lo da el SII para emitir DTE) |
| **F29** | Formulario 29 — declaración mensual de IVA |
| **APU** | Análisis de Precio Unitario |
| **EDP** | Estado de Pago |
| **CxC / CxP** | Cuentas por Cobrar / por Pagar |
| **ITO** | Inspección Técnica de Obra |
| **DOM** | Dirección de Obras Municipales |
| **RDI** | Requerimiento / Respuesta de Información (en obra) |
| **NCR** | No Conformidad (calidad, ISO 9001) |
| **Previred** | Plataforma de pago de cotizaciones previsionales |
| **SENCE** | Servicio de Capacitación y Empleo |
| **Libro de Obras** | Bitácora legal obligatoria de la obra (LGUC Art. 144) |
| **Mandante** | El cliente que encarga y paga la obra |
| **Cubicación** | Cuantificación de materiales/partidas a partir de planos |

---

*Documento generado a partir de evidencia directa del repositorio. Lo no verificable
en código se marcó como tal. Para decisiones de inversión, complementar con los logs
reales de CI (`npm run build` / `npm run test`), que corren en la máquina del equipo.*
