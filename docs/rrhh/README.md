# Handoff Operativo RRHH & Runbooks

## Levantamiento Local
1. `npm install`
2. `npm run dev` para iniciar el Frontend/NextJS
3. Si vas a modificar base de datos o tests de reglas de seguridad, asegúrate de levantar los emuladores: `firebase emulators:start`

## Variables de Entorno Clave
```
NEXT_PUBLIC_FIREBASE_API_KEY=...
FIREBASE_PRIVATE_KEY=...
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Checklist de QA & PO
- [x] Motor de liquidación testeado (>= 90% coverage)
- [x] Multi-tenant garantizado por diseño en repositorios (Zero Fugas)
- [x] Formato 105 Previred estricto 
- [x] Prevención de cálculos negativos (Sueldo base > 0)

## Runbook: Errores Comunes
**Incidente: Fallo en el cálculo de Seguro de Cesantía**
- **Causa común**: El campo `tipoContrato` del trabajador en Firestore dice "Plazo Indefinido" en vez de "indefinido". 
- **Solución**: Revisar el mapeo en `src/lib/domain/hr/previredIndicadores.ts`. La base de datos debe almacenar el literal `indefinido`.

**Incidente: Fallo en el formato 105 (Rechazo de archivo TXT por Previred)**
- **Causa común**: Cód de AFP incorrecto o largo de cadena inválido.
- **Solución**: Revisar tabla estricta `TASAS_AFP_VIGENTES` en `previredIndicadores.ts` (Validada: auditoría 2026-08).
