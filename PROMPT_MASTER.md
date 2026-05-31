# PROMPT MAESTRO — ESTUDIOS MVP
> Pégalo al inicio de cada sesión de Claude (CLI o Desktop)

## IDENTIDAD DEL PROYECTO
Nombre: Estudios MVP — Portal de Ingeniería Civil Chile
Ruta: C:\Users\jonat\OneDrive\Desktop\Estudios MVP
Stack: Next.js 16.2.4 · React 19 · TypeScript · Tailwind CSS v4 · Firebase · Framer Motion · jsPDF · shadcn/ui
Fuente: Outfit / JetBrains Mono
Colores marca: engineering-navy (#1B365D) · engineering-red (#E20613) · engineering-cyan (#0ea5e9)

## ESTILO VISUAL — REGLA ABSOLUTA
El layout principal es OSCURO (bg-slate-950). Todo nuevo componente debe usar:
  - Cards:    bg-white/5   border-white/10   rounded-2xl
  - Hover:    hover:bg-white/8  hover:border-white/20
  - Texto:    text-slate-100 / text-slate-400 / text-slate-600
  - Acento:   text-engineering-red  |  bg-red-500/10  border-red-500/20
  - NUNCA:    bg-white · border-slate-100 · text-engineering-navy (son light mode)
  - KPIs:     bg-white/5 border border-white/10 rounded-2xl p-4
  - Botón CTA: bg-engineering-red hover:bg-red-600 text-white rounded-2xl font-black uppercase tracking-widest

## MOTORES DE CÁLCULO (src/lib/engines/)
  electric.ts      → RIC N°01-19 (SEC Chile)
  gas.ts           → DS N°66 Renouard + simultaneidad
  hydraulic.ts     → Hazen-Williams NCh 2485
  sanitary.ts      → QMP método cinético
  sewer.ts         → Manning alcantarillado + cotas
  condensation.ts  → Glaser/Magnus NCh 1973
  thermal.ts       → NCh 853:2021
  apuEngine.ts     → APU NCh 1156 + leyes sociales 20%
  cubicacion.ts    → Hormigón/albañilería/techumbre NCh 353
  structural.ts    → Pre-dim NCh 430/433/DS61 (con disclaimer legal)
  soilMechanics.ts → USCS/Terzaghi/SPT NCh 1508

## PLANILLAS UI (src/app/dashboard/herramientas/)
  /electrico        → Cuadro cargas + F1/F2 + empalme SEC + PDF
  /gas              → Renouard + simultaneidad + ventilación Art.70
  /sanitario        → QMP + dotación RIDDA + estanque + bomba + ACS
  /termico          → U + condensación + carga kW + etiqueta MINVU A++…G
  /alcantarillado   → UEH + CI cotas + Manning + fosa séptica
  /cubicaciones     → Medición con plantillas tipológicas
  /apu              → APU detallado mat+MO+herramientas
  /presupuesto      → Cierre CD+GG+Utilidad+IVA 19%
  /estructural      → Pre-dim losa/viga/pilar/zapata/sismo + DISCLAIMER
  /mecanica-suelos  → USCS/Terzaghi/SPT/asentamiento/percolación

## PATRÓN DE CADA PLANILLA (obligatorio)
  1. Header con Link href="/dashboard/herramientas" + botón Exportar PDF funcional
  2. KPI strip (4-5 tarjetas bg-white/5)
  3. Tabla de datos con inputs inline editables
  4. Sección "Memoria de Cálculo" expandible (fórmulas + referencias normativas)
  5. Footer normativo con todas las normas aplicadas
  PDF cast: (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140

## ERRORES A EVITAR (ya ocurrieron)
  - NUNCA: seccionessecciones (typo), parentId (usar padreId en Tablero)
  - NUNCA: crear middleware.ts Y proxy.ts al mismo tiempo (conflicto Next.js)
  - NUNCA: (doc as jsPDF & { lastAutoTable }) → usar (as unknown as ...)
  - NUNCA: mezclar bg-white en dashboard oscuro
  - SIEMPRE: npm run build antes de commitear
  - SIEMPRE: git pull antes de arrancar si hay cowork activo
  - SIEMPRE: usar Python para escribir archivos grandes (evita truncamiento del Write tool)

## FIREBASE
  Colección proyectos: { userId, nombre, tipo, region, fase, especialidades[], actualizadoEn }
  Auth: Google OAuth · cookies: session_active, guest_session, __session
  Protección rutas: src/middleware.ts (Next.js oficial) — NO usar proxy.ts

## COWORK — PROTOCOLO DE SINCRONIZACIÓN
  Si hay dos Claude trabajando (CLI + Desktop):
    1. ANTES → git pull
    2. AL TERMINAR → git add -A && git commit -m "feat: ..."
    3. Remote GitHub es el punto de sync

## NOTEBOOKLM — CUADERNOS ACTIVOS
  Excel para Constructores → https://notebooklm.google.com/notebook/0f591ead-7305-4644-9b7e-2cfdd2ecc55f
  Estudios MVP            → https://notebooklm.google.com/notebook/78de744d-9484-4e35-a847-59e43d7678f9
  Usar para: dudas normativas, validar cálculos, consultar planillas Excel de referencia.
  API: @google/generative-ai → ruta /api/gemini/chat → componente CourseTutor.tsx

## ESTADO ACTUAL (2026-05-31)
  Build: ✅ 0 errores TypeScript · 29+ rutas generadas
  middleware.ts: ✅ protege /dashboard (eliminar proxy.ts si aparece)
  MemoriaPreview: ✅ conectado en 8 planillas (onClick + modal + secciones reales)
  Planillas completas: electrico, gas, sanitario, termico, mecanica-suelos, estructural, agua-alcantarillado, cubicacion
  Pendiente: gh repo create estudios-mvp --private --source=. --push
  Pendiente: conectar params.id en planillas de proyecto (proyecto hardcodeado)
  Pendiente: herramientas/alcantarillado, /apu, /estructural, /mecanica-suelos (en sidebar pero sin página en /herramientas/)

## CHECKLIST NUEVA PLANILLA
  □ ¿Motor existe en src/lib/engines/? Si no → crearlo primero
  □ Ruta: src/app/dashboard/herramientas/<nombre>/page.tsx
  □ "use client" · imports · estilo HUD oscuro
  □ PDF funcional con autoTable + cast correcto
  □ MemoriaPreview conectado (useState + onClick + secciones dinámicas)
  □ Link de vuelta a /dashboard/herramientas
  □ Agregar tarjeta en herramientas/page.tsx
  □ Agregar ítem en Sidebar.tsx → HERRAMIENTAS_CHILDREN[]
  □ npm run build → 0 errores → git commit
