#!/bin/bash
# Script de commit: Módulo IA Copiloto ObraPro
# Ejecutar en PowerShell/Terminal del proyecto

cd "$(dirname "$0")"

# Limpiar posibles locks
[ -f .git/index.lock ] && rm -f .git/index.lock
[ -f .git/HEAD.lock  ] && rm -f .git/HEAD.lock

git add \
  src/app/api/copiloto/route.ts \
  src/hooks/useProjectAI.ts \
  "src/app/dashboard/proyectos/[id]/ia/page.tsx"

git commit -m "feat: Copiloto IA con Gemini 2.5 Flash

- POST /api/copiloto: streaming SSE + context builder desde Firestore
  (presupuesto, APUs, partes diarios, RDIs, estados de pago)
- Health Score 0-100 calculado server-side (4 dimensiones)
- 6 acciones rápidas predefinidas (diagnóstico, costos, resumen, etc.)
- Chat streaming en tiempo real (tipo ChatGPT)
- Gauge SVG animado con Framer Motion
- Sidebar ya apuntaba a /proyectos/[id]/ia (badge 'beta')
- Rate limit: 60 req/hora por IP
- Requiere: GEMINI_API_KEY en .env.local (gratis en aistudio.google.com)"

echo "✅ Commit IA Copiloto listo"
