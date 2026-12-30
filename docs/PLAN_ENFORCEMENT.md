# Enforcement de planes — qué está cerrado y qué no

Última actualización: septiembre 2026.

Este documento existe porque el problema que estamos corrigiendo no fue una
falta de código, sino una falta de correspondencia: el catálogo comercial
prometía módulos exclusivos de Pro que ningún control verificaba. Cualquiera que
agregue una capacidad de pago debería poder responder acá, en una línea, dónde
se verifica.

## El principio

Son dos preguntas distintas y no hay que confundirlas:

| Pregunta | Quién responde | Falla con |
|---|---|---|
| ¿Puede **esta persona**? | RBAC — `PERMISSIONS` / `rolAplicacion` | 403 |
| ¿Lo contrató **esta empresa**? | Plan — `PLAN_LIMITS.modulos` | 402 |

Un 403 lo arregla el administrador de la cuenta. Un 402 no lo arregla nadie sin
pasar por caja. Devolver 403 cuando el problema es el plan manda a la gente a
pedirle a su administrador algo que el administrador no puede darle.

## Regla transversal: se bloquea escritura, nunca lectura

Una organización que baja de plan, o cuya suscripción vence, sigue viendo y
exportando lo suyo. Liquidaciones, contratos y finiquitos son documentos
laborales que la Dirección del Trabajo puede exigir; retenerlos detrás de un
cobro sería indefendible además de riesgoso. Lo que se corta es seguir
**operando** el módulo sin pagarlo.

## Dónde está cerrado hoy

| Capacidad | Dónde se verifica | Estado |
|---|---|---|
| Máximo de proyectos | `/api/projects` vía `planLimits().maxProyectos` | Cerrado |
| Copiloto IA | `/api/ia/copilot` vía `planLimits().ia` | Cerrado |
| Módulo RRHH (escritura) | `firestore.rules` → `planHabilitaEscritura()` + rutas `/api/rrhh/*` vía `verificarModuloDelPlan()` | Cerrado |
| Módulo Finanzas (escritura) | `firestore.rules` → `planHabilitaEscritura()` | Cerrado |
| Abastecimiento y Activos (escritura) | `firestore.rules` → `planHabilitaEscritura()` | Cerrado |

El candado en `firestore.rules` es el que importa: `RRHHDocumentosRepository` y
`FinanzasRepository` escriben a Firestore **directo desde el navegador** con el
SDK cliente. Un control puesto solo en la UI o en las rutas de API no cerraría
nada, porque esas rutas no son el único camino a la data.

Las reglas leen el plan desde el custom claim `plan`, que estampa
`/api/auth/claims`. Se eligió el claim y no un `get()` a `subscriptions/{orgId}`
dentro de las reglas porque las reglas se evalúan en cada operación: un `get()`
por documento se cobra y se paga en latencia.

## Lo que NO está cerrado

Anotado a propósito, para que nadie lo venda como cerrado:

- ~~`maxUsuarios` no se verifica~~ (desactualizado): desde sep-2026 lo aplica
  `cupoUsuariosService.ts` en `/api/org/invite` y `/api/org/invitations`. Desde
  el 30-dic-2026 los invitados de solo lectura (tenancy `lector`) no ocupan cupo.
- **Adicionales publicados** (`ADICIONALES` en `types/billing.ts`): ninguno se
  cobra ni se cuenta en la app.
- **Tope de 5 obras de Constructora**: rige para suscripciones `pro` con
  `ofertaPlanes`; las anteriores conservan ilimitados (`limitesDeSuscripcion`).
- **`iaConsultasMes`** no se mide. El acceso a IA es booleano; el volumen no se
  cuenta.
- **`ssoCorporativo`, `auditoria`, `multiOrg`** están en `true` para Enterprise
  y **no existen como funcionalidad**. Antes de firmar un contrato Enterprise
  que los incluya, hay que construirlos.
- **Cobro por dotación de `pro`**: el modelo está declarado
  (`modeloCobro: "dotacion"`) pero `precioPorTrabajadorCLP` está en 0, así que
  el checkout cobra solo la base. Falta el conteo de dotación y su cobro.
- **Renovación automática**: no existe. El webhook activa por 30 días fijos
  (`setMonth(+1)`) y nadie avisa antes del vencimiento; al vencer,
  `getActivePlan()` degrada a `free` en silencio.
- **Subcolecciones de proyecto** (`proyectos/{id}/gastos`, `edps`, …) no están
  sujetas a plan, a propósito: el control económico de una obra es parte del
  proyecto, no del módulo Finanzas de la empresa.

## Antes de desplegar cambios a `firestore.rules`

Las reglas no se pudieron verificar con el emulador en el entorno donde se
escribieron (la descarga del jar del emulador está bloqueada por red). **Correr
esto antes de desplegar:**

```bash
npx firebase emulators:exec --only firestore --project demo-obrapro \
  "npx vitest run src/__tests__/firestore.rules.test.ts --exclude '**/node_modules/**'"
```

Nótese que `vitest.config` **excluye** ese archivo del run normal: los tests de
reglas no corren en CI a menos que se los invoque así. Si el emulador no está
disponible, las reglas no están verificadas — no desplegar a ciegas.

## Al agregar una colección o un módulo

Hay tres lugares que deben quedar sincronizados. No hay forma de que el
compilador lo garantice, así que queda anotado:

1. `src/types/billing.ts` → `ModulosPlan` y el catálogo.
2. `src/lib/domain/billing/moduloAcceso.ts` → `MODULO_POR_COLECCION`.
3. `firestore.rules` → `moduloDeColeccion()` y `planIncluyeModulo()`.

`firestore.rules` es el único de los tres que cierra el acceso directo desde el
navegador. Si se agrega solo a los dos primeros, el candado no existe.

## Nota de despliegue: el claim ausente deja pasar

`planIncluyeModulo()` en las reglas trata un claim `plan` ausente como
permisivo. Es deliberado y temporal: al desplegar, los tokens ya emitidos aún no
tienen el claim, y cerrar de golpe dejaría sin escribir a clientes que pagaron
hasta que su token rote (hasta 1 hora). Una vez confirmado que
`/api/auth/claims` estampa `plan` en todos los flujos de login, cambiar ese
`true` por `false` lo vuelve fail-closed.

Este criterio vale para un límite **comercial**. Para uno de seguridad, jamás.
