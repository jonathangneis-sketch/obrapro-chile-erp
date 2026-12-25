# Prueba de cobros en el sandbox de Flow (paso a paso)

Actualizada el 11-dic-2026 con los cambios de la rama `claude/ola1-cobro-2026-12-11`
(webhook solo con `token`, retorno que confirma el pago, pago por adelantado,
cancelar sin cortar, gracia, cron de recordatorios, Flow fail-closed en producción).

**Hazla en Preview/staging con claves del sandbox. Nunca con las claves reales.**
Criterio de salida: no se cobra a clientes reales hasta que pasen los pasos 6 a 10, 13, 15, 16 y 17.

## Preparación
1. Cuenta en https://sandbox.flow.cl con comercio de prueba. En Vercel (Preview o deploy de prueba):
   `FLOW_API_KEY` y `FLOW_SECRET_KEY` del sandbox, `FLOW_BASE_URL=https://sandbox.flow.cl/api`,
   `NEXT_PUBLIC_APP_URL` con la URL pública HTTPS del deploy (Flow debe poder llamarla),
   `CRON_SECRET`, `ALERTAS_EMAIL` con un correo que leas.
   En **Production**, `FLOW_BASE_URL=https://www.flow.cl/api` es OBLIGATORIA: sin ella (o con una URL de sandbox) el
   cobro se bloquea y llega un correo "Cobros bloqueados: Flow mal configurado en Producción".
2. Dos organizaciones de prueba: A (paga) y B (control). Entra con el dueño de A.
3. Anota el monto del plan Pro y la hora de cada paso.

## Camino feliz
4. Con A gratuita, ve a Suscripción y pagos: "Gratuito" y botón "Suscribirse ahora". Corta la red y recarga:
   debe verse "No pudimos cargar…" (nunca "Gratuito"). En otra pantalla (Copiloto IA) debe verse "No pudimos verificar tu plan" con "Reintentar", sin candado.
5. "Suscribirse ahora" en Pro: redirige a Flow sandbox con el monto exacto.
6. Paga con el medio de prueba. **Vercel → Logs → `/api/billing/webhook`: anota qué parámetros llegaron** (¿solo `token`? ¿viene `s`?).
   También anota el **tipo** (número o texto) de `amount` y de `currency` en la respuesta de `payment/getStatus` (Vercel Logs o consulta manual en el sandbox). El código acepta ambos, pero si `amount` llegara en otro formato (p. ej. con separador de miles) el pago quedaría en `revision_manual`.
   Resultado esperado NUEVO: el plan se activa en ambos casos. Si aparece el aviso "Webhook de Flow rechazado: firma s inválida",
   Flow firma con otros parámetros: hay que ajustar `verifyFlowSignature` (billing/webhook/route.ts).
7. Vuelta a ObraPro: anota si Flow volvió por GET o POST a `/api/billing/retorno` y si caíste en facturación o en login.
   Esperado: facturación, con "Pago confirmado. Tu plan está activo." (o, si Flow aún no lo da por pagado, el cartel "Estamos confirmando tu pago… No pagues de nuevo" hasta 60 s).
8. Verifica la pantalla (Pro, "Activo", "Vigente hasta" ≈ hoy + 1 mes) y en Firebase `subscriptions/{orgA}`
   (`plan`, `estado: active`, `venceEn`, `ultimoPagoOrden`, `cancelaAlVencer: false`) y `billing_orders` (`paid`, `flowStatus: 2`).
9. Con un usuario de A prueba algo exclusivo de Pro (copiloto IA o una liquidación): funciona; en B responde 402/403.

## Casos de borde
10. Idempotencia: reenvía el aviso con el mismo token (`curl -X POST -d "token=<token>" https://<deploy>/api/billing/webhook`).
    `venceEn` no cambia. Con un token inventado: responde 200, no activa nada y llega un aviso "token desconocido" (1 por día).
11. Rechazado: paga con el medio que Flow marca como rechazado. La orden queda `rejected`, el plan no cambia y la pantalla dice que no se completó.
    Intenta reintentar el pago con el mismo enlace de Flow: si lo permite y paga, la orden debe pasar a `paid` (COB-06; no comprobado).
12. Pendiente (transferencia/diferido): la orden queda `pending`, la pantalla muestra "Tienes un pago en curso" sin botones de pago, y el plan se activa solo cuando Flow confirme.
13. Pago doble/adelantado: con A en Pro vigente paga Pro otra vez: `venceEn` = el anterior + 1 mes (no hoy + 1 mes). Pulsa "Suscribirse" dos veces seguidas: el 2º clic devuelve el mismo enlace de pago (no crea otra orden). Con un pago pendiente de otro plan: 409.
    Anota qué pasa al pagar Estudio estando en Pro (COB-13: decisión pendiente del dueño).
14. Abandono: inicia el pago y cierra Flow: orden `pending`, nada se activa. Durante 30 min el checkout reutiliza el enlace; **confirma que el enlace sigue sirviendo**; pasados 30 min crea una orden nueva.
15. Cancelación: cancela en A. Esperado: el plan SIGUE activo hasta `venceEn` ("Cancelado al vencer"), `/api/billing/status` da `planEfectivo: pro` y `cancelaAlVencer: true`. Si pagas de nuevo antes de vencer, la marca se limpia.
16. Vencimiento (cambia `venceEn` en Firebase, solo en el entorno de prueba):
    a) 1 día atrás → "En gracia": sigue Pro, aviso "Venció el … renueva antes del …" y botón "Renovar un mes más".
    b) 5 días atrás (> gracia) → Gratuito, "Vencido"; escrituras de RRHH/Finanzas bloqueadas, lecturas/exportar siguen.
    c) Con la sesión abierta, el token puede conservar `plan: pro` hasta refrescarse (COB-10, no resuelto).
17. Cron: `curl -H "Authorization: Bearer <CRON_SECRET>" https://<deploy>/api/cron/suscripciones` con `venceEn` a +6, +2, +0,5 y −1 días:
    llega un correo por tramo a dueño y administradores (asunto sin nombre de empresa ni personas), más aviso en la campana.
    Repetir la llamada no manda otro (`yaAvisadas`). Sin el encabezado: 401. Una suscripción vencida queda `past_due`.
18. Seguridad: desde un lector/bodeguero, `/api/billing/checkout` y `/api/billing/cancel` dan 403.
19. Documento tributario (boleta/factura): sigue pendiente de decisión del dueño (COB-04).
20. Producción: cambia a claves y `FLOW_BASE_URL=https://www.flow.cl/api` en un solo cambio, haz **un pago real de monto mínimo** con una cuenta propia, confirma activación y reembolsa desde el panel de Flow.
