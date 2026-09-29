# Diseño canvas — guía para migrar pantallas del ERP

Esta guía define el lenguaje visual oficial de ObraPro (el "diseño canvas") y
las reglas para llevar cualquier pantalla del ERP a ese lenguaje. Es la
referencia para personas y para agentes. Pantallas de referencia ya migradas:
`src/app/dashboard/page.tsx` (Centro de Operaciones),
`src/app/dashboard/rrhh/page.tsx` (hub RRHH) y
`src/app/dashboard/rrhh/trabajadores/[id]/page.tsx` (ficha del trabajador).

## 1. Principios

1. **Papel, tinta y un solo acento.** Fondo de página `var(--bg-base)` (papel
   #F4F4F0), superficies `var(--bg-surface)`, texto `var(--text-primary)`
   (tinta #050505) y un único color de acento: `var(--primary)` (naranja).
   No hay azul, índigo, violeta, cian, rosa ni turquesa como acento.
2. **Esquinas rectas.** Todos los radios del tema valen 0. `rounded-full`
   solo para puntos de estado, avatares redondos existentes e interruptores.
3. **Sin adornos.** Nada de degradados, `backdrop-blur`, desenfoques
   decorativos, "glass", sombras grandes (`shadow-lg/xl/2xl`) ni emojis.
4. **Etiquetas en mono.** Etiquetas y títulos de sección en
   `font-mono text-[10px] font-bold uppercase tracking-widest`; cifras en mono.
5. **Nada inventado.** Si un dato no existe se muestra "—". Nunca un valor
   por defecto que parezca real ("Chilena", "AFP", "0.00000000").
6. **Solo tokens.** Ningún color hex ni clase de paleta de Tailwind
   (`text-zinc-500`, `bg-blue-50`…). Todo color sale de `var(--…)`.

## 2. Kit (`@/components/b2b`)

| Necesidad | Componente |
|---|---|
| Título de página | `B2BHeader` o el patrón de encabezado de la ficha |
| Tarjeta / panel | `B2BPanel` (`marcas` solo en paneles "instrumento") |
| Título de sección numerado | `B2BSectionTitle numero="01" titulo="…"` |
| Indicador | `B2BKpi` |
| Dato etiqueta/valor | `B2BDato` |
| Botón | `B2BButton` (`primary` tinta, `outline`, `ghost`) |
| Input / select | `B2BInput`, `B2BSelect` |
| Estado | `B2BBadge` (`ok`, `aviso`, `alerta`, `neutro`, `pro`, `plan`) |
| Tabla | `B2BTable` (apila filas como tarjetas en celular) o `<div className="overflow-x-auto">` + `<table>` |
| Pestañas | `@/components/ui/tabs` (ya en canvas; no pasarle clases de color) |

Encabezado de panel estándar:
`<div className="border-b border-[var(--border-subtle)] px-5 py-4"><B2BSectionTitle … /></div>`

## 3. Tabla de reemplazo de colores

Neutros (slate, gray, zinc, neutral, stone — cualquier variante `hover:`,
`focus:`, `group-hover:` conserva el prefijo):

| Clase original | Reemplazo |
|---|---|
| `text-*-950/900/800` | `text-[var(--text-primary)]` |
| `text-*-700/600` | `text-[var(--text-secondary)]` |
| `text-*-500/400` | `text-[var(--text-muted)]` |
| `text-*-300/200/100/50` sobre fondo oscuro | ver "islas oscuras" |
| `bg-white` | `bg-[var(--bg-surface)]` |
| `bg-*-50` / `bg-*-100` | `bg-[var(--bg-subtle)]` (o `--bg-elevated` si es un campo) |
| `bg-*-200` | `bg-[var(--border-subtle)]` |
| `border-*-100/200` | `border-[var(--border-subtle)]` |
| `border-*-300/400` | `border-[var(--border-default)]` |
| `border-*-500..900`, `border-black` | `border-[var(--text-primary)]` |
| `bg-black`, `bg-*-900/950` en botón o bloque de tinta | `bg-[var(--ink)]` + `text-white` |
| `divide-*` | `divide-[var(--border-subtle)]` |
| `placeholder:text-*` | `placeholder:text-[var(--text-muted)]` |
| `ring-*` de foco | `ring-[var(--primary)]` |

Acentos (blue, indigo, violet, purple, sky, cyan, teal, fuchsia, pink):

| Uso | Reemplazo |
|---|---|
| Acento de marca, enlace, ícono destacado, tab/botón activo | `var(--primary)` |
| Estado "informativo" | `var(--status-info)` |
| Fondo tenue de acento (`bg-blue-50`, `bg-indigo-500/10`) | `bg-[var(--primary-muted)]` |

Estados semánticos (se conserva el significado):

| Original | Reemplazo |
|---|---|
| red, rose | `var(--status-error)` |
| green, emerald, lime | `var(--status-success)` |
| amber, yellow, orange de advertencia | `var(--status-warning)` |
| Fondo tenue de estado (`bg-red-50`, `bg-emerald-500/10`) | `bg-[var(--status-error)]/10` (etc.) |

Hex sueltos: `#050505`→`--text-primary` (o `--ink` si es fondo),
`#F97316`/`#FF6B2B`/`#f59e0b` de marca→`--primary`, `#E2E8F0`→`--border-subtle`,
`#64748B`→`--text-muted`, `#475569`→`--text-secondary`, `#fff`→`--bg-surface`.
En objetos `style={{…}}` o props de gráficos se usa el string `"var(--token)"`.

## 4. Islas oscuras

Paneles con fondo `bg-zinc-900`, `bg-slate-900`, `bg-black`, etc. que
contienen texto claro se convierten a panel claro (`B2BPanel` o
`bg-[var(--bg-surface)] border border-[var(--border-default)]`) y su texto a
los tokens de texto normales. Excepción: un bloque de tinta deliberado (banda
de total, CTA) queda en `bg-[var(--ink)] text-white`.

## 5. Variantes `dark:`

Se eliminan. Los tokens ya cambian con el tema; una clase `dark:` con color
fijo es justamente lo que rompe los temas.

## 6. Responsive (no negociable)

- Grillas: `grid-cols-1` base y columnas extra con `sm:`/`md:`/`lg:`.
- Tablas: envueltas en `overflow-x-auto` o `B2BTable`.
- Anchos fijos > 360px: `w-full max-w-[…]`.
- Modales y drawers: `max-h-[90dvh] overflow-y-auto`.
- Texto largo (nombres, emails): `min-w-0` + `truncate` o `break-words`.

## 7. Lo que NO se toca al migrar

Lógica, datos, handlers, textos de negocio, nombres de props y exports,
imports de servicios. Solo clases, estilos y estructura de presentación.
Se respeta el fin de línea del archivo (CRLF o LF).
