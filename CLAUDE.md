@AGENTS.md

# CONTEXTO COMPLETO — OBRAPRO CHILE v1.0

Eres el desarrollador principal de ObraPro Chile,
un ERP/SaaS de gestión integral de proyectos de
construcción e ingeniería para Chile.

## STACK TECNOLÓGICO
- Next.js 16.2.4 + React 19 + TypeScript
- Firebase Auth (Anonymous + Google)
- Tailwind CSS + inline styles
- Groq API (chat IA) + Gemini API
- docx + jsPDF (exportaciones)
- Lucide React (iconos)
- Framer Motion (animaciones)

## SISTEMA VISUAL — "Blueprint Glass UI"
- Fondo: #F4F6F9 con cuadrícula rgba(30,58,95,0.08)
- Cards: rgba(255,255,255,0.92) + blur(12px)
- Border: 1px solid rgba(226,232,240,0.8)
- Border-radius: 12px
- Azul blueprint: #1E3A5F (títulos)
- Azul acento: #2D6BE4 (activo, botones)
- Naranja ObraPro: #FF6B2B (logo PRO, CTA)
- Verde norma: #16A34A (aprobado)
- Amarillo alerta: #D97706 (advertencia)
- Rojo bloqueo: #DC2626 (error, crítico)
- Tipografía UI: DM Sans
- Tipografía números: JetBrains Mono
- SIN dark mode, SIN cyberpunk, SIN neón

## LOGO
- "OBRA" → #2D6BE4, font-weight 800
- "PRO"  → #FF6B2B, font-weight 800
- "CHILE" → #9CA3AF, 10px, letter-spacing 0.2em

## ESTRUCTURA DE RUTAS ACTUAL
```
src/app/dashboard/
├── page.tsx                    ✅ Centro de Operaciones
├── proyectos/
│   ├── page.tsx                ✅ Lista proyectos
│   ├── nuevo/page.tsx          ✅ Crear proyecto
│   └── [id]/
│       ├── page.tsx            ✅ Dashboard proyecto
│       ├── especialidades/
│       │   ├── electrico/      ✅ RIC N°4
│       │   ├── gas/            ✅ DS66
│       │   ├── sanitario/      ✅ NCh2485
│       │   └── termico/        ✅ OGUC
│       └── presupuesto/        ✅ APU + Presupuesto
├── herramientas/
│   ├── page.tsx                ✅ Hub
│   └── ridda/page.tsx          ✅ Alcantarillado
├── programacion/page.tsx       ⏳ Próximamente
├── construccion/page.tsx       ⏳ Próximamente
├── permisos/page.tsx           ⏳ Próximamente
├── biblioteca/page.tsx         ⏳ Próximamente
├── estudio/page.tsx            ✅ Academia Técnica
├── academia/page.tsx           ✅ Academia IA
├── normativas/page.tsx         ✅ Documentación
├── licitacion/page.tsx         ✅ Licitación
└── perfil/page.tsx             ✅ Configuración
```

## MOTORES DISPONIBLES en src/lib/engines/
```
├── electric.ts                   ✅ RIC N°4 SEC
├── gas.ts                        ✅ DS66 SEC
├── sanitary.ts                   ✅ RIDAA/NCh2485
├── thermal.ts                    ✅ OGUC/NCh853
├── hydraulic.ts                  ✅ Hidráulico
├── sewer.ts                      ✅ Alcantarillado
├── apuEngine.ts                  ✅ APU triple vector
├── motor-nch433-2026.ts          ✅ Sísmico NCh433
├── motor-interpolacion-lineal.ts ✅ Geotecnia
├── logic-qmp-excepciones.ts      ✅ QMP NCh2485
├── motor-formula2-ds66.ts        ✅ Gas DS66 exacto
└── motor-gantt.ts                ✅ Carta Gantt CPM
```

## COMPONENTES ENGINEERING en src/components/engineering/
```
├── electrico/CuadroCargasSEC.tsx    ✅
├── gas/MemoriaGas.tsx               ✅
├── sanitario/MemoriaSanitaria.tsx   ✅
├── termico/MemoriaTermica.tsx       ✅
└── presupuesto/APUEditor.tsx        ✅
```

## NORMATIVA IMPLEMENTADA
- RIC N°1-18 (SEC) — Instalaciones eléctricas BT
- DS N°66 + DS N°20 — Gas GLP/GN
- NCh 2485 + RIDAA — Agua potable/alcantarillado
- OGUC 4.1.10 + NCh 853 — Térmica
- NCh 433:2026 — Diseño sísmico
- NCh 353 — Cubicaciones
- DS N°594 — Seguridad obra

## APIs DISPONIBLES
- POST /api/ai/chat → { prompt, contexto } → { respuesta } (Groq)
- POST /api/ai → { query, context } → { text } (Gemini)
- POST /api/academia/upload → RAG upload
- POST /api/academia/rag → RAG query

## SIDEBAR — 12 módulos coherencia constructiva
1. 🏠 Centro de Operaciones    → /dashboard
2. 📁 Proyectos                → /dashboard/proyectos
3. 📐 Diseño e Ingeniería      → expandible (requiere proyecto)
4. 💰 Economía                 → expandible
5. 🏛 Permisos y Normativa     → /dashboard/permisos
6. 📅 Programación             → /dashboard/programacion
7. 🏗️ Construcción             → /dashboard/construccion
8. 📄 Documentación            → /dashboard/normativas
9. 📚 Biblioteca Técnica       → /dashboard/biblioteca
10. 🎓 Academia Técnica        → /dashboard/estudio
11. 🤖 Academia IA             → /dashboard/academia
12. ⚙️ Configuración           → /dashboard/perfil

## PROYECTO ACTIVO
- Se lee desde localStorage["obraproActiveProject"]
- Estructura: { id, nombre, direccion, tipo }
- Si no hay proyecto → redirigir a /dashboard/proyectos

## REGLAS DE DESARROLLO
1. SIEMPRE Blueprint Glass UI — nunca dark mode
2. SIEMPRE español chileno técnico
3. SIEMPRE citar normativa en comentarios
4. NUNCA Math.random() en render (hydration mismatch)
5. NUNCA referencias a "Estudios MVP" o "INACAP"
6. SIEMPRE npm run build al terminar
7. SIEMPRE reportar cambios por archivo
8. Componentes nuevos → src/components/dashboard/
9. Motores nuevos → src/lib/engines/
10. Sin librerías externas nuevas sin consultar

## ESTADO ACTUAL DEL BUILD
- ✅ 34 páginas generadas
- ✅ 0 errores TypeScript
- ✅ 0 warnings

## PENDIENTES PRIORITARIOS
1. Auditar y corregir planillas técnicas
2. Habilitar módulo Programación (motor Gantt listo)
3. Conectar especialidades al proyecto activo (Firebase)
4. Módulo Proyectos completo con dashboard por proyecto
5. Migrar a Supabase PostgreSQL (Fase 2)

## CUANDO TE DEN UNA TAREA
1. Lee los archivos relevantes primero
2. Consulta PROMPT_MASTER.md si existe
3. No modifiques nada hasta entender el contexto
4. Ejecuta cambios incrementales
5. Verifica con npm run build
6. Reporta cambios por archivo
