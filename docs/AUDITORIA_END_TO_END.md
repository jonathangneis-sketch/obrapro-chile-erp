# Auditoría end-to-end: ¿está ObraPro listo para varias empresas y equipos?

Revisión del 23-sep-2026. Respuesta corta: **no todavía** — no por el diseño
(eso ya se está parejando), sino por tres huecos estructurales que sí importan
cuando hay más de una empresa y más de una persona por empresa usando el
sistema: aislamiento entre organizaciones, permisos dentro de una misma
organización, y dos flujos legales (DTE y F30-1) que hoy son simulacros.

Cada hallazgo de abajo está verificado leyendo el código real en
`C:\Estudios MVP` (no es una suposición), con la ruta exacta.

## 1. Aislamiento entre empresas (multi-tenant) — inconsistente

El patrón correcto existe (`organizationId` en cada documento, headers,
repos), pero no está aplicado parejo:

- **`src/app/api/finance/invoices/route.ts`**: el propio código dice
  *"Autenticación Básica (Simulada para validación Zod por ahora)"* — solo
  revisa que exista un header `Authorization: Bearer ...`, nunca valida que
  el token sea real. Y el `organizationId` se lee del **body** que manda el
  cliente, sin verificar que esa persona pertenezca a esa organización. Hoy,
  cualquiera que mande una request con cualquier texto como Bearer puede
  crear facturas en la organización que quiera, con solo adivinar o probar
  IDs. Esto es exactamente el tipo de hueco que rompe la promesa de "cada
  empresa ve solo lo suyo".
- El sistema usa el **Admin SDK de Firebase** en el servidor (`adminDb()`),
  que **no pasa por las Firestore Security Rules** — esas reglas solo
  protegen accesos directos desde el navegador. Es decir, la seguridad real
  para todo lo que pasa por `/api/*` depende 100% de que cada endpoint
  verifique el `organizationId` a mano. Ya sabemos que al menos uno no lo
  hace, y ya encontramos (durante la migración de diseño) un bug real de
  `organizationId` mal guardado en cubicación — mismo tipo de problema.
- **El test que debería probar esto — `firestore.rules.test.ts` — no corre.**
  Necesita el emulador de Firestore con Java 21+, y la máquina tiene
  Java 11. `npm run test:rules` falla al intentar levantar el emulador. En
  la práctica, nunca se ha verificado automáticamente que las reglas de
  aislamiento entre organizaciones funcionen.

**Antes de sumar una segunda empresa real al sistema**, esto debería
cerrarse: revisar los 90 endpoints de `/api` uno por uno (16 de 90 ni
siquiera importan un helper de autenticación — varios son legítimos,
como cron jobs, pero al menos `finance/invoices` no debería estar en esa
lista), e instalar Java 21 para poder correr el test de reglas de verdad.

## 2. Permisos dentro de una misma empresa (RBAC) — no existe

Para "equipos de trabajo" (varias personas por empresa con distintos roles:
dueño, administrador, jefe de obra, trabajador) se necesita RBAC real.

- La pantalla `app/dashboard/configuracion/roles-rbac/page.tsx` tiene, en su
  propio comentario de cabecera: *"cero `useState`, cero `onClick`, cero
  repositorio"*. Es una maqueta visual, no está conectada a nada.
- De los 90 endpoints de API, **solo 1** (`org/remove`) revisa un rol antes
  de actuar. El resto asume que cualquier persona autenticada que pertenece
  a la organización puede hacer cualquier cosa dentro de ella.

Esto significa que hoy no hay forma de, por ejemplo, dar acceso a un
trabajador de terreno para cargar asistencia sin también darle acceso a
ver sueldos, aprobar pagos o editar la configuración de la empresa. Para
que "varias empresas con sus equipos" funcione de verdad, esto hay que
construirlo — no es un ajuste chico, es una pieza que falta.

## 3. Facturación electrónica (DTE/SII) — 100% simulada

`src/lib/services/sii/dteProvider.ts` lo dice en su propio comentario:
*"En entornos de desarrollo donde no hay certificado .p12 real o llave API,
este módulo devuelve un 'Mock' perfecto de una emisión real."* Sin la
variable `DTE_PROVIDER_KEY`, genera un XML con una firma falsa
(`FirmaFalsa123`) y un PDF de relleno. Y si esa variable SÍ está configurada,
el código que llamaría a un proveedor real (SimpleAPI/Haulmer) está
**comentado**, y la función termina con
`throw new Error("Implementación real pendiente")`.

En plata: hoy ObraPro no puede emitir una factura electrónica real
reconocida por el SII. Cualquier empresa que intente facturar de verdad
desde el sistema no va a poder — y si no se avisa claramente en la UI que es
un modo de prueba, el riesgo es que alguien crea que emitió una factura
válida cuando no fue así.

## 4. Pago de suscripción (Stripe) — roto para Chile

Ya lo conversamos: el checkout usa Stripe, que no soporta bien cuentas de
negocio chilenas, y el webhook actual no otorga acceso después del pago
(`billing.test.ts` falla por esto, no por config de ambiente). Sigue
pendiente tu decisión: volver a Flow o arreglar Stripe.

## 5. F30-1 (cumplimiento laboral de subcontratistas) — gate que nunca vence

Ya documentado en `docs/F30_F30-1.md`: es una casilla booleana que se marca
una vez y listo, cuando en la realidad el certificado es mensual. Pendiente
de decisión tuya (qué período exigir, cómo hacer la transición).

## 6. Otros huecos de datos encontrados de paso (durante la migración de diseño)

Estos no son bugs de diseño, son de lógica/datos, y los agentes de
migración los reportan pero no los tocan (no era su tarea). Hasta ahora,
solo mirando 6 de 18 grupos:

- Pantalla de "Avance Físico" de un proyecto: completamente simulada (no
  lee datos reales).
- Asistencia de trabajadores: por defecto marca "presente" en vez de
  mostrar "sin datos".
- Varias fechas legales (vencimientos, plazos) se leen con `new Date()`
  sobre strings `"YYYY-MM-DD"`, lo que en Chile puede correr el día hacia
  atrás por la zona horaria UTC.
- `TabContratos.tsx`: una sección completa de "Anexos" tiene datos
  fijos/inventados (folio "77", montos, fechas) que no vienen de ningún
  estado — se ve como dato real y no lo es.
- Texto con doble-encoding UTF-8 roto ("dotaciÃƒÂ³n") en la grilla de
  trabajadores — cosmético pero se nota poco profesional.
- El hub de Finanzas de un proyecto no tiene ningún enlace a F30/F30-1.

Quedan 12 de 18 grupos por revisar — la lista de bugs va a crecer. Te la
paso completa cuando termine la migración.

## 7. Respaldo de datos (PITR) — apagado

Point-in-time recovery de Firestore sigue OFF (ya lo sabíamos). Sin esto,
un `delete` o un bug que borre datos de una organización no tiene forma de
revertirse. Con clientes reales pagando, este es de los primeros que yo
encendería, incluso antes de RBAC — porque un dato perdido no se recupera
ni con el mejor RBAC del mundo.

## Qué priorizaría, en orden

1. **PITR encendido** — es una casilla en la consola de Firebase, no
   requiere código, y es la red de seguridad para todo lo demás.
2. **Cerrar `finance/invoices`** y auditar los otros 15 endpoints sin auth
   — riesgo directo de un tenant tocando datos de otro.
3. **Instalar Java 21** localmente para poder correr `test:rules` de verdad
   y confirmar (o encontrar más huecos en) el aislamiento entre orgs.
4. **RBAC real** — al menos 2-3 roles (dueño/admin, jefe de obra,
   trabajador) antes de invitar equipos grandes a una organización.
5. **Decidir DTE**: si el plan es facturar de verdad pronto, hay que
   contratar un proveedor (SimpleAPI/Haulmer) y terminar la integración; si
   no es urgente, al menos marcar claramente en la UI que hoy es modo
   simulado, para que nadie confíe en un folio falso.
6. Flow vs Stripe, y F30-1 con vencimiento — ambos ya documentados,
   esperando tu decisión.
7. Diseño (en curso) y los bugs de datos encontrados de paso — importantes,
   pero ninguno de estos arriesga plata o datos de otra empresa, así que van
   después.
