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
- Tipografía: Inter en todo el panel, títulos incluidos, desde el 30-dic-2026 (antes Sora en títulos); la jerarquía la dan tamaño y peso. `font-mono` usa Inter con ancho fijo. Los rótulos van en su forma natural, 12 px como mínimo. La portada pública conserva su tipografía.
- Radios: salen solo de los tokens `--radius-*`: 12 px para botones y campos, 16 px para tarjetas, 24 px para ventanas. El bloque «FORMA» de `globals.css` los aplica por defecto a todo lo que lleva `border`; no escribas radios a mano.
- Sombras: dentro del panel `--shadow-card` es el canto y la sombra del vidrio (ver «Escena y vidrio»); `--shadow-modal` solo en ventanas y menús flotantes. Los únicos degradados son los de la luz ambiental de la escena.
- Vidrio de la barra y los menús: clase `vidrio` (y `vidrio-denso` si lleva texto chico) en `src/components/kernel/shell.css`. Queda sólido con «reducir transparencia», contraste alto o modo terreno. No la pongas en un ancestro de algo `position: fixed`: lo atrapa.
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

## Estilo sereno (30-dic-2026)

Pedido del dueño: «pantallas antiestrés, todo estilo Apple». Es un diseño propio de ObraPro inspirado en ese orden (sin marcas, íconos ni tipografías de Apple). Reglas, además de «Calma visual»:

- **Tono, no rayas.** (Desde el 1-ene-2027 el fondo es la escena y las tarjetas son vidrio; ver «Escena y vidrio».) Fondo gris claro (`--bg-base` #F2F2F7) y tarjetas blancas sin borde (`--borde-tarjeta` transparente). `globals.css` quita el borde a toda tarjeta de contenido con fondo `--bg-surface` (clase o `style`) dentro de `#contenido-principal`. Conservan el borde: una tarjeta dentro de otra blanca, la punteada (vacío), la que marca estado o acento y lo que flota. Modo terreno y contraste alto lo devuelven.
- **Títulos grandes.** El `<h1>` de página va solo, sin ícono (`EncabezadoPagina` ya no dibuja `icono`), en `text-display` (o en título si la pantalla tiene dato principal), peso 700 y letra apretada. Títulos de sección (`B2BSectionTitle`) en `text-titulo`.
- **Botón secundario relleno.** `B2BButton variant="outline"` es un relleno gris suave (`--bg-relleno`) sin borde; el principal sigue en tinta y va uno por pantalla.
- **Etiquetas suaves.** `StatusBadge` y `B2BBadge`: cápsula de tono tenue sin borde, 12 px, peso medio.
- **Tablas tranquilas.** Encabezados en gris y peso medio, sin franja de color; filas separadas por una línea fina.
- **Menú y barra superior simples.** Ícono suelto sin caja y una sola línea por sección; la sección activa con relleno gris e ícono naranja. Arriba, el nombre de la empresa y el plan en una línea, sin rótulos ni separadores.
- **Todo a la vista.** Ningún botón «Más» esconde módulos: el hub de RRHH y la ficha de obra muestran todos sus accesos con `MapaAccesos` (`src/components/ui`), ordenados por tema y con una línea que dice qué hay adentro. En el celular es una lista agrupada; con más ancho, tarjetas en columnas. Un área nueva con muchos accesos usa el mismo componente.
- **Menos es más.** Cada pantalla cubre lo que se necesita sin repetir: una cifra aparece una sola vez (si los indicadores de arriba ya la muestran, un panel lateral no la repite), sin «accesos rápidos» que dupliquen el menú del módulo. Lo esencial queda a la vista y lo secundario a un toque, en una lista ordenada.
- **Menús de módulo como lista agrupada.** `PremiumModuleCard` dibuja el título del grupo en gris sobre una lista blanca con filas de ícono, nombre y una línea de apoyo (el `badge`), separadas por una línea fina. Sin cápsulas ni íconos en cajas de color.
- **Pestañas en segmento.** `TabsList`/`TabsTrigger` (`src/components/ui/tabs.tsx`) y los cambios de vista hechos a mano: carril gris (`--bg-relleno`) y la pestaña elegida en blanco con sombra leve. El naranja no rellena pestañas, filtros ni avatares; un filtro elegido va en tinta.
- **Oscuro de verdad.** `graphite` parte en negro (#000) y sube por capas (#1C1C1E, #2C2C2E).

## Escena y vidrio (1-ene-2027)

Pedido del dueño, seis puntos que mandan sobre las reglas anteriores donde choquen:

1. **Jerarquía.** Un dato principal por pantalla, arriba y en `text-display`: prop `dato` de `EncabezadoPagina` (componente `DatoPrincipal`). El título de la página va siempre en tamaño título (20–22 px): display es solo para la cifra. La cifra principal no se repite en los indicadores.
2. **Cuadrícula de 8.** Márgenes, rellenos y separaciones en 8, 16, 24, 32, 40 (`p-2`, `p-4`, `p-6`, `gap-4`…). Nada de `p-3`, `gap-5` ni `mt-1`. Solo el relleno interno de una etiqueta o chip puede ser 2 o 4 px.
3. **Cuatro tamaños de letra.** `text-display` (el dato principal), `text-titulo` (20–22 px), `text-cuerpo` (15 px) y `text-caption` (12 px). Nada de `text-sm`, `text-[11px]` ni `fontSize: 13`. La diferencia la dan el peso y el tono (`--text-secondary`, `--text-muted`).
4. **Imagen completa.** `EscenaObra` (en el layout del panel) pone la obra de fondo, amanecer en claro y noche en oscuro, solo en el Inicio y en los paneles con cifra grande (donde hay `DatoPrincipal`). En listas, tablas y formularios el fondo es liso y suave, sin foto (ajuste del dueño, 1-ene-2027). Las páginas no pintan fondo propio.
5. **Vidrio en capas.** Dentro de `#contenido-principal`, `--bg-surface` es translúcido y toda tarjeta de primer nivel desenfoca la escena con canto de 1 px y sombra suave. Los indicadores van en una sola tarjeta: marca cada uno con `data-kpi` (ya lo hace `B2BKpi`) y la grilla se vuelve un vidrio con divisiones. Lo que se abre encima (menús, globos) va opaco (`--superficie-solida`). Para un contenedor nuevo, clase `vidrio-tarjeta`.
6. **Luz ambiental.** El velo de la escena deja verla arriba y la aclara u oscurece hacia la lectura; el texto directo sobre la escena lleva un halo leve. En oscuro el acento (`--primary` #E9AE72) sale de las luces de la foto.

Modo terreno, contraste alto, «reducir transparencia» e impresión: sin escena ni vidrio, superficies sólidas.

## Componentes

Antes de crear una variante local, revisa `src/components/b2b/index.ts`, `EncabezadoPagina`, `StatusBadge` y los componentes Shadcn. La página `/dashboard/sistema` muestra el catálogo interno vigente. Evita duplicar encabezados, botones, paneles, tablas, etiquetas e indicadores.

## Documentos PDF

Los PDF usan la misma paleta de tinta, papel y naranja, con texto legible al imprimir en escala de grises. Los estilos compartidos y reglas de paginación viven en `src/lib/pdf`. Las tablas deben dividirse entre filas y ningún título de sección debe quedar solo al pie de página.


## Celular: una sola plantilla (1-ene-2027)

En pantallas de hasta 767 px el panel es uno solo, sin foto ni vidrio:

- Fondo liso del tema y tarjetas sólidas con canto de 1 px.
- Encabezado (`EncabezadoPagina`): título, una o dos líneas y las acciones en una grilla de dos botones iguales.
- Formularios en una columna; lo que se toca, 44 px.
- Tablas: tarjetas con cinco datos y «Ver N datos más». Una planilla de verdad (días × personas) lleva `data-tabla="matriz"` y se desliza de lado.
- Indicadores (`data-kpi`) de a dos por fila.
- Lo secundario va en `VerMas`: plegado en celular, siempre abierto desde tablet.
