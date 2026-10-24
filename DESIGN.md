# Sistema visual de ObraPro Chile

Este documento describe el sistema visual activo. Sus valores viven en `src/app/globals.css`; los componentes canónicos viven en `src/components/b2b`, `src/components/ui` y `src/components/kernel`. `CLAUDE.md` contiene las reglas de uso.

## Identidad

Interfaz técnica para operación de obras: papel, tinta, grises y un único acento de marca naranja. El tema claro `obrapro-canvas` es el predeterminado; `graphite` es el único tema oscuro. Los colores de estado solo representan estados reales.

## Tokens

- Fondos: `--bg-base`, `--bg-surface`, `--bg-elevated`, `--bg-overlay`.
- Texto: `--text-primary`, `--text-secondary`, `--text-muted`, `--text-inverse`.
- Bordes: `--border-subtle`, `--border-default`, `--border-strong`, `--border-focus`.
- Marca: `--primary` (naranja ObraPro), `--accent` (gris pizarra), `--ink` (tinta).
- Estado: `--status-success`, `--status-warning`, `--status-error`, `--status-info`.
- Tipografía: Sora para títulos, Inter para lectura y JetBrains Mono para cifras y datos técnicos.
- Radios: cero en los tokens de interfaz; `--radius-full` queda reservado para avatares y puntos de estado. La separación se resuelve con bordes y contraste de superficie.
- Sombras: ninguna; los diálogos usan un borde de contorno.

## Componentes

Antes de crear una variante local, revisa `src/components/b2b/index.ts`, `EncabezadoPagina`, `StatusBadge` y los componentes Shadcn. La página `/dashboard/sistema` muestra el catálogo interno vigente. Evita duplicar encabezados, botones, paneles, tablas, etiquetas e indicadores.

## Documentos PDF

Los PDF usan la misma paleta de tinta, papel y naranja, con texto legible al imprimir en escala de grises. Los estilos compartidos y reglas de paginación viven en `src/lib/pdf`. Las tablas deben dividirse entre filas y ningún título de sección debe quedar solo al pie de página.
