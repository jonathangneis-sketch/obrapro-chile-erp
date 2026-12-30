# Sistema visual de ObraPro Chile

Este documento describe el sistema visual activo. Sus valores viven en `src/app/globals.css`; los componentes canónicos viven en `src/components/b2b`, `src/components/ui` y `src/components/kernel`. `CLAUDE.md` contiene las reglas de uso.

## Identidad

Interfaz técnica para operación de obras: fondos claros, tinta, grises y un único acento de marca naranja. Desde el 29-dic-2026, por decisión del dueño, el estilo es de esquinas suaves, aire y tipografía limpia (antes era cuadrado y con rótulos en mayúsculas). El tema claro `obrapro-canvas` es el predeterminado; `graphite` es el único tema oscuro. Los colores de estado solo representan estados reales.

## Tokens

- Fondos: `--bg-base`, `--bg-surface`, `--bg-elevated`, `--bg-overlay`.
- Texto: `--text-primary`, `--text-secondary`, `--text-muted`, `--text-inverse`.
- Bordes: `--border-subtle`, `--border-default`, `--border-strong`, `--border-focus`.
- Marca: `--primary` (naranja ObraPro), `--accent` (gris pizarra), `--ink` (tinta).
- Estado: `--status-success`, `--status-warning`, `--status-error`, `--status-info`.
- Tipografía: Sora para títulos, Inter para lectura y cifras (`font-mono` usa Inter con ancho fijo). Los rótulos van en su forma natural, 12 px como mínimo.
- Radios: salen solo de los tokens `--radius-*`: 12 px para botones y campos, 16 px para tarjetas, 24 px para ventanas. El bloque «FORMA» de `globals.css` los aplica por defecto a todo lo que lleva `border`; no escribas radios a mano.
- Sombras: `--shadow-card` apenas perceptible en tarjetas; `--shadow-modal` solo en ventanas y menús flotantes. Sin degradados.
- Vidrio (30-dic-2026, decisión del dueño): clase `vidrio` (y `vidrio-denso` si lleva texto chico) en `src/components/kernel/shell.css`, solo para lo que flota sobre el contenido: barra superior, barra inferior, cajón y menús. Nunca en tarjetas, tablas ni formularios. Queda sólido con «reducir transparencia», contraste alto o modo terreno. No la pongas en un ancestro de algo `position: fixed`: lo atrapa.
- Espacio superior: una sola fila «Volver» y un solo margen. Si el panel lateral ya ofrece ese destino, en escritorio la fila no se muestra (`data-fila-volver`).

## Calma visual (30-dic-2026)

Pedido del dueño: que el celular y todo el ERP no cansen la vista. Reglas para toda pantalla nueva o modificada:

- **Lo normal no se pinta.** Un monto, una categoría o un estado esperado («Activo», «Por cobrar») van en tinta o gris. Los `--status-*` quedan para lo que pide una decisión: vencido, en falla, flujo negativo.
- **Nada late ni salta.** Sin `animate-ping`, `animate-bounce` ni `animate-pulse` sobre colores de estado; el aviso se lee por su texto y su ícono. El latido suave solo en esqueletos de carga. `npm run coherencia` lo mide (`alarmasQueLaten` = 0).
- **Movimiento según la persona.** `MovimientoCalmado` (`MotionConfig reducedMotion="user"`) envuelve la app: con «reducir movimiento» Framer Motion deja de deslizar y escalar.
- **Dedo, no cursor.** En pantalla táctil botones y campos miden 44 px como mínimo (`globals.css`, `@media (pointer: coarse)`). Interruptores y casillas conservan su forma; lo que ya vive dentro de un objetivo grande se marca `data-tactil="libre"`.
- **Saber dónde estoy.** La barra inferior del celular marca el destino actual con tinta, la raya naranja de 2 px (el mismo acento del menú lateral) y `aria-current`.
- **Pocos avisos a la vez.** Como máximo tres avisos flotantes, sin fondos saturados, y en el celular sobre la barra inferior, nunca encima.
- **Una acción principal por pantalla.** Un solo botón de tinta; el resto, contorno o fantasma.

## Componentes

Antes de crear una variante local, revisa `src/components/b2b/index.ts`, `EncabezadoPagina`, `StatusBadge` y los componentes Shadcn. La página `/dashboard/sistema` muestra el catálogo interno vigente. Evita duplicar encabezados, botones, paneles, tablas, etiquetas e indicadores.

## Documentos PDF

Los PDF usan la misma paleta de tinta, papel y naranja, con texto legible al imprimir en escala de grises. Los estilos compartidos y reglas de paginación viven en `src/lib/pdf`. Las tablas deben dividirse entre filas y ningún título de sección debe quedar solo al pie de página.
