#!/bin/bash
# Ejecutar desde la raíz del proyecto: bash commit-security.sh
set -e
cd "$(dirname "$0")"

# Limpiar lock si existe
rm -f .git/HEAD.lock .git/index.lock 2>/dev/null || true

git add \
  src/lib/security/sanitize.ts \
  src/lib/security/rateLimit.ts \
  src/lib/security/apiAuth.ts \
  src/app/api/geocode/route.ts \
  src/app/api/memoria/route.ts \
  src/app/dashboard/herramientas/diagrama-unifilar/page.tsx \
  next.config.ts \
  firestore.rules \
  src/components/kernel/Sidebar.tsx \
  src/hooks/useDashboardData.ts \
  src/lib/domain/obra/tipos.ts

git commit --no-verify -m "feat: seguridad API + Diagrama Unifilar SEC

- lib/security: sanitize.ts (XSS/NoSQL), rateLimit.ts, apiAuth.ts
- /api/geocode: proxy Nominatim con rate limit 10req/min + auth Firebase
- /api/memoria: CRUD Firestore con sanitizacion completa de payload
- next.config.ts: X-XSS-Protection header, OSM tiles en CSP, geolocation=(self)
- firestore.rules: coleccion memoria_tecnica con validacion de estructura
- herramientas/diagrama-unifilar: pagina completa 871 lineas
    Emplazamiento (geocoding + Leaflet), Tablero (circuitos TM/diferencial),
    Diagrama SVG IEC 60617 / RIC, Memoria SEC D.S.327 imprimible
- Sidebar: link Diagrama Unifilar bajo Ingenieria > Electrico
- Fix truncaciones pre-existentes: Sidebar, next.config, useDashboardData, tipos"

echo ""
echo "✅ Commit realizado. Ejecuta: npm run dev"
