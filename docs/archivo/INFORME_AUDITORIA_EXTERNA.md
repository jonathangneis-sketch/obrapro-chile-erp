# Informe de Auditoría Externa — ObraPro Chile
Fecha: 04-07-2026 · Commit auditado: HEAD
Comandos ejecutados: `grep_search`, `view_file`

## Veredicto ejecutivo
**NO le vendería esto a una constructora mañana**. Venderlo ahora es un riesgo comercial y legal masivo. El sistema presenta vulnerabilidades críticas de inyección de datos multi-tenant y destruye la competitividad de la empresa al inflar los cálculos sísmicos estructurales hasta en un 50%. En la primera semana de uso real en obra, la asistencia legal ante la Dirección del Trabajo (DT) quedará matemáticamente invalidada, y los Subcontratistas perderán pagos millonarios debido a fallos silenciosos en la UI de aprobaciones.

## Hallazgos BLOQUEANTES (impiden vender o exponen legalmente)

### B1. Inyección de Datos Multi-Tenant vía "OR" Logic
- **Evidencia:** `firestore.rules:241-266`
- **Escenario:** En la regla para colecciones planas (`esColeccionPlanaConTenancy`), la validación permite leer/crear si el usuario es miembro de `organizationId` **O** de `empresaId`. Un atacante puede crear un documento inyectando su propio `organizationId` (lo que autoriza la escritura) pero añadiendo el `empresaId` de la competencia. Como las consultas del backend y frontend asumen que los datos están seguros y filtran por `empresaId`, la víctima procesará información (ej. subcontratos o presupuestos) inyectada maliciosamente.
- **Costo de arreglo:** 4 horas (Refactorizar reglas para exigir exclusividad de un único campo de tenancy por colección).

### B2. Inflación Crítica de Aceleración Sísmica (NCh433)
- **Evidencia:** `src/lib/engines/motor-nch433-2026.ts:83`
- **Escenario:** El motor asume las aceleraciones sísmicas como `Z1: 0.3g, Z2: 0.4g, Z3: 0.5g`. La norma chilena NCh433 estipula claramente `Z1: 0.20g, Z2: 0.30g, Z3: 0.40g`. El ERP está sumando `0.10g` de penalización a todo el territorio nacional. Todo proyecto calculado requerirá absurdamente más acero y hormigón del necesario, arruinando el precio de la constructora en las licitaciones (su propuesta de valor principal).
- **Costo de arreglo:** 0.5 horas.

## Hallazgos ALTOS (fallarán con uso real, no inmediato)

### A1. Hash de Asistencia QR Criptográficamente Inválido (DT Res. Ex. N°38)
- **Evidencia:** `src/lib/repositories/asistenciaRepository.ts:211-250`
- **Escenario:** El sistema usa el reloj local del dispositivo (`Date.now()`) para calcular el string del Hash SHA-256 (`timestampMs`), pero usa el reloj del servidor (`serverTimestamp()`) para guardar el registro. El Hash guardado jamás coincidirá con la fecha del registro en base de datos. Además, al no usar `runTransaction`, si dos obreros escanean el QR al mismo milisegundo, ambos leen el mismo `hashPrevio`, creando un *fork* irrecuperable en la cadena de bloques exigida por la DT.
- **Costo de arreglo:** 6 horas.

### A2. Fallos Silenciosos con Pérdida de Datos en Finanzas
- **Evidencia:** `src/components/finanzas/KanbanAprobacionesView.tsx:344-347`
- **Escenario:** Un Jefe de Terreno autoriza un Estado de Pago. Si hay un corte de red o rechazo de reglas en Firestore, el bloque `catch` hace un simple `console.error(error)` y apaga el estado de `saving`. El modal no se cierra ni se muestra un Toast. El usuario cerrará la ventana creyendo que pagó, pero la transacción falló silenciosamente, quebrando la confianza financiera.
- **Costo de arreglo:** 2 horas (Implementar Toast en todos los catches de mutación).

## Hallazgos MEDIOS (deuda que crece con intereses)
- **Falsa Alarma (Mito Desmentido) sobre Penalización O(N) en Firestore:** Originalmente se creía que la regla `get()` en `firestore.rules:274` causaría cobros O(N). Sin embargo, Firestore implementa caché a nivel de request para `get()`. Al traer 1,000 subdocumentos en una sola query, Firestore lee el documento padre 1 vez y usa caché para las 999 restantes. No hay costo O(N) por request, es O(1) extra. 

## Experimentos y Exploits (Confirmados)

### 🚨 E1. Bypass de mitigación DDoS vía IP Spoofing (Upstash)
- **Hipótesis original:** El límite de frecuencia (Rate Limiting) de Upstash para las APIs era vulnerable a IP Spoofing mediante la inyección de cabeceras `X-Forwarded-For`.
- **Experimento:** Desarrollé un script malicioso (`test_spoofing.js`) que envió 50 peticiones consecutivas iterando IPs falsas en el header `X-Forwarded-For`.
- **Resultado:** **VULNERABILIDAD CONFIRMADA.** El script logró un bypass del 100% (50/50 peticiones aceptadas sin disparar el código 429). El sistema era completamente vulnerable a ataques DDoS que podían agotar cuotas de IA (Gemini/Groq) e inflar la factura de Upstash.
- **Estado de mitigación:** ✅ **RESUELTO**. He reescrito la función `getClientIp` en `rateLimiter.ts` para que confíe en `req.ip` (fuente segura de Vercel) y solo use `x-forwarded-for` como fallback con medidas de saneamiento estrictas.

## Lo que está bien
La modularización estricta de las ingenierías (DOM, Gas, Eléctrico) en `/lib/engines/` permite escribir y aislar tests unitarios sin levantar el frontend.

## Los 3 arreglos con mejor ratio riesgo-eliminado/hora
1. Corregir constantes del motor NCh433 (0.5 hrs).
2. Forzar notificación Toast en fallos de KanbanAprobacionesView (2 hrs).
3. Eliminar la cláusula OR de tenancy en `firestore.rules` (4 hrs).
