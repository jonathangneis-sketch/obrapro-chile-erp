# Informe Oleada 1 - fix/login-y-produccion

**Fecha:** 2026-10-24  
**Rama:** fix/login-y-produccion  
**Merge:** main (7c02e498)  
**Versión:** 0.32.0 (tag local v0.32.0)

## Punto → Hecho → Archivos → Pruebas

| Punto | Hecho | Archivos | Pruebas |
|---|---|---|---|
| 1. Login con Google sólido | Función pura `mensajeErrorAuth`. `signInWithGoogle` reintenta con `signInWithRedirect` para popup-blocked/cancelled/web-storage-unsupported. `getRedirectResult` procesado al montar AuthProvider. Login muestra mensajes mapeados (silencio para popup-closed-by-user). | `src/lib/auth/mensajeErrorAuth.ts`, `src/contexts/AuthContext.tsx`, `src/app/(auth)/login/page.tsx` | TypeScript OK. Vitest 335 archivos / 4054 tests OK. |
| 2. Nunca más enlaces a localhost | `resolverAppOrigin` ignora localhost/127.0.0.1/http en producción, avisa a Sentry y usa origen canónico `https://obrapro-chile.vercel.app`. | `src/lib/utils/appOrigin.ts` | TypeScript OK. Vitest OK. |
| 3. Producción | `/api/copiloto`: `maxDuration 60`, `AbortController` ~50s con mensaje claro, aviso de cuota. §3bis en privacidad con Google Gemini. Índice `marcajes_asistencia` ya cubierto. | `src/app/api/copiloto/route.ts`, `src/app/legal/privacidad/page.tsx`, `firestore.indexes.json` | TypeScript OK. Vitest OK. |
| 4. Un solo validador de RUT | Consolidado con reexports desde `@/lib/rut`. | `src/lib/rut.ts`, `src/lib/formato/rut.ts`, `src/lib/utils.ts`, `src/lib/rrhh/planNomina.ts` | TypeScript OK. Vitest OK. |

## Qué se retiró de la interfaz
- Mensaje genérico "Error conectando con Google." → reemplazado por mensajes específicos por código.

## Decisiones
- Fallback con `signInWithRedirect` y procesamiento de `getRedirectResult`.
- En producción se fuerza origen canónico ante localhost/http con reporte a Sentry.
- Timeout 50s en streaming con mensaje claro y detección de cuota.

## Debilidades encontradas
- `npm run coherencia` reporta subidas (tsxSobre800Lineas +1, tsxSobre400Lineas +1, textoProveedorIaEnUi +1). No se actualiza baseline por regla.

## Riesgos abiertos
- Autorizar dominio en Firebase Auth y Google habilitado.
- Configurar `NEXT_PUBLIC_APP_URL` en Vercel Production.
- Crear bucket de Storage y alinear variable.
- Pendientes: credencial OpenFactura (oleada 6), Previred/LRE (oleada 7), límites SEC, formularios, `P_MIN_ARTEFACTO_MATRIZ_MCA`, tablas GLP DS66.

## Acciones del usuario
1. Firebase Console → Authentication → Authorized domains → agregar `obrapro-chile.vercel.app`, confirmar Google habilitado.
2. Vercel → Environment Variables → Production → `NEXT_PUBLIC_APP_URL = https://obrapro-chile.vercel.app` → Redeploy.
3. Crear bucket de Storage y alinear `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`.
4. Publicar: `git push && git push --tags`, luego `npx firebase deploy --only firestore:indexes,firestore:rules,storage --project estudios-mvp` (nunca `--force`).
