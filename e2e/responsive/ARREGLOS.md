# Cómo se arregla cada hallazgo

Con la identidad ObraPro: solo `var(--...)`, sin sombras ni degradados, esquinas rectas, texto ≥ 9.5 px.

## «La página se mueve de lado» / «elementos que se salen»

El reporte nombra el elemento culpable. Las causas, de la más común a la menos común:

| Causa | Arreglo |
|---|---|
| Ancho fijo (`w-[600px]`, `min-w-[...]`, `width: 600`) | `w-full max-w-[600px]`; si es una columna de flex: `min-w-0 flex-1` |
| Hijo de flex/grid que no se encoge (texto largo, RUT, email) | `min-w-0` en el hijo y `break-words` o `truncate` en el texto |
| Fila de botones o KPIs que no baja | `flex flex-wrap gap-2`; o `grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4` |
| Tabla ancha | en móvil, tarjetas (patrón `TablasAdaptables` / `grid-tarjeta` de `globals.css`); si debe seguir siendo tabla: `<div className="overflow-x-auto">` alrededor, nunca la página entera con scroll |
| `w-screen` / `100vw` (incluye la barra de scroll) | `w-full` |
| Imagen o gráfico sin límite | `max-w-full h-auto`; gráficos con contenedor `w-full` y `ResponsiveContainer` |
| Modal o drawer con ancho fijo | `w-full max-w-lg` y en móvil a pantalla completa: `inset-0 sm:inset-auto` |
| Altura con `100vh` en celular (barra del navegador tapa botones) | `min-h-dvh` / `h-dvh` |
| Barra inferior del portal tapando contenido | `padding-bottom: calc(<alto barra> + env(safe-area-inset-bottom))` en el contenido |

## «Texto bajo 9.5 px»

`text-[8px]`, `text-[9px]` → `text-[9.5px]` como mínimo absoluto. En el portal (gente en obra, a pleno sol) la base es 14–16 px.

## «Botones o campos menores a 24 px»

Botones de solo ícono: `min-h-11 min-w-11` (44 px) y el ícono adentro del tamaño que quieras; el área táctil es el botón, no el ícono. Para no cambiar el diseño, agranda el área con padding o un pseudo-elemento, no el ícono.

## «Errores en la consola»

No se silencian. Los típicos: hidratación (`Hydration failed`: fecha u hora calculada distinta en servidor y navegador → calcularla en `useEffect`), `key` faltante en listas, y peticiones que fallan (ver la pestaña Red del informe: un 500 o un índice de Firestore que falta).

## Verificar el arreglo

```bash
RESP_SOLO=/la-ruta npm run test:responsive
```
Debe quedar en verde en los 8 tamaños antes de dar el arreglo por terminado.

## «429» en `/login` o `/api/auth/*`

El proxy deja 10 solicitudes por minuto e IP para `/login` y `/api/auth/*` juntos (una oficina entera comparte esa IP). Nada que no sea un login real debe gastar ese cupo:

- Enlaces a `/login` o a pantallas protegidas desde páginas públicas: `<Link prefetch={false}>` (la precarga cuenta como solicitud).
- No llamar a `/api/auth/session` en cada carga: la cookie solo se borra si este navegador la creó (`src/lib/auth/marcaSesionServidor.ts`) o en el cierre de sesión.
