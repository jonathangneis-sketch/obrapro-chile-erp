# ObraPro — Design System & Brand Identity

Este documento es la **única fuente de verdad** para el estilo visual y el sistema de diseño de ObraPro. Todos los agentes y desarrolladores deben seguir estas reglas para mantener la calidad de nivel agencia (Agency-Tier).

## 1. Identidad Central: "Dark Tech / Industrial"
ObraPro no es un software contable aburrido. Es una plataforma de "Ingeniería de Precisión".
El estilo visual debe transmitir:
- Solidez (como el acero y el concreto).
- Precisión tecnológica (como un plano arquitectónico o una terminal de comandos).
- Gama alta (OLED dark mode).

## 2. Paleta de Colores (Tema: `obrapro-industrial`)

No uses colores genéricos de Tailwind (`blue-500`, `gray-100`). Usa siempre variables semánticas.

- **Fondo Base (`--bg-base`):** OLED Black o un Grafito extremadamente oscuro (`#050505`).
- **Superficies (`--bg-surface`):** Gris acero oscuro para las tarjetas (`#111111` a `#171717`).
- **Acento Primario (`--primary`):** Gris Metálico / Acero (`#3f3f46` o `#52525b`), usado para bordes y estados inactivos.
- **Acento Secundario (`--accent`):** *Safety Orange* (`#FF4500` o `#FF6B00`) o *Electric Cyan* (`#00E5FF`). Este es el color de "peligro/atención" en las obras, y debe usarse esporádicamente para botones principales o halos de luz.

## 3. Tipografía
Menos texto, más contraste.
- **Títulos:** Masivos, peso `bold` o `black`, interlineado apretado (`leading-none` o `leading-tight`). Letra: `Sora` o la tipografía *display* configurada.
- **Cuerpo / UI:** Extremadamente legible, gris medio (nunca blanco puro), peso `medium`. Letra: `Inter`.
- **Datos Técnicos:** Siempre usar `font-mono` para números, dinero, metros cuadrados y fechas.

## 4. UI y Coreografía
- **Double-Bezel:** Las tarjetas y botones deben sentirse como hardware pulido. Usa un borde exterior tenue y un resplandor interior sutil (`box-shadow: inset 0 1px ...`).
- **Motion:** Las animaciones deben tener físicas reales. En `framer-motion`, usar siempre `ease: [0.32, 0.72, 0, 1]`. Entradas rápidas, salidas pesadas.
- **Glows:** Usa destellos radiales (`radial-gradient`) muy difuminados en el fondo (con opacidades del 10%) para romper el negro total.

## 5. Anti-Patrones (NO HACER ESTO)
- ❌ No uses texto genérico "Lorem Ipsum".
- ❌ No uses modo claro por defecto a menos que se solicite específicamente.
- ❌ No satures de colores arcoíris. El 90% de la pantalla debe ser negro/gris; solo el 10% lleva color.
- ❌ No uses iconos de stock baratos. Si usas `lucide-react`, usa `strokeWidth={1.5}` para que se vean refinados.
