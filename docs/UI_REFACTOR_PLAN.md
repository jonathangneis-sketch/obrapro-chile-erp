# UI/UX ENTERPRISE REFACTOR — ESTUDIOS MVP
> Plan de ejecución. Leer antes de modificar cualquier archivo.

## REGLAS ABSOLUTAS
- NO eliminar funcionalidad, lógica, hooks, APIs, estados, datos
- NO modificar backend, auth, Firebase, rutas, arquitectura
- SOLO mejorar: UI, UX, Design System, colores, sombras, tipografía, animaciones
- Si hay riesgo de romper algo → NO modificar, proponer alternativa

## ORDEN DE EJECUCIÓN

### FASE 1 — Foundation (ejecutar primero)
1. `src/styles/tokens/` → actualizar design tokens
2. `src/app/globals.css` → CSS variables para todos los temas
3. `src/contexts/ThemeContext.tsx` → ThemeProvider con 6 temas
4. `src/components/kernel/ThemeSelector.tsx` → UI de selector de temas

### FASE 2 — Layout Shell
5. `src/components/kernel/Sidebar.tsx` → colapsable desktop, drawer mobile
6. `src/components/kernel/CommandCenter.tsx` → header mejorado
7. `src/app/dashboard/layout.tsx` → aplicar theme variables

### FASE 3 — Dashboard
8. `src/app/dashboard/page.tsx` → KPIs con CyberCard, hover effects
9. `src/components/ui/CyberCard.tsx` → nuevo componente base

### FASE 4 — DataGrid y tablas
10. `src/components/ui/EnterpriseDataGrid.tsx` → sticky headers, 36px rows

### FASE 5 — Aplicar a planillas
11. Herramientas: aplicar nuevos componentes sin tocar lógica

## TEMAS
- Ingeniería Clásica: oscuro #050507 + cyan #00B4D8 (DEFAULT)
- Ocean: primary #00B8D9 secondary #3B82F6
- Emerald: primary #10B981 secondary #34D399
- Royal: primary #7C3AED secondary #A855F7
- Sunset: primary #F97316 secondary #FB7185
- Light Enterprise: sidebar oscura + contenido claro

## TIPOGRAFÍA
- Títulos: Sora (Google Fonts)
- Contenido: Inter
- Números/Código: JetBrains Mono (ya instalado)

## MICROANIMACIONES
- Max 200ms
- Hover: scale(1.02), elevation, glow
- Fade in: 150ms ease-out
- NO animaciones de entrada excesivas
