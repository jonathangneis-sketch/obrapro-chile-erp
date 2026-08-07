# Núcleo Operacional y Costo Real — Diseño

**Estado:** Propuesto para revisión

## Objetivo

Convertir ObraPro en la fuente confiable de la operación de una obra: que cada compra, recepción, consumo, avance y pago tenga un propietario, una evidencia, una aprobación y un efecto contable/operacional trazable.

Esta primera entrega no declara reemplazo de SII, Previred ni contabilidad certificada. Construye la base de datos y los flujos que esas integraciones necesitan para ser correctas.

## Alcance

### Incluido

1. Separación estricta entre datos globales de organización y datos de proyecto.
2. Flujo de abastecimiento: solicitud → cotización → orden de compra → aprobación → recepción parcial/conforme → inventario de obra → factura de proveedor → cuenta por pagar → pago programado.
3. Trazabilidad por partida/WBS: presupuesto, comprometido, recibido, devengado, pagado y costo incurrido.
4. Aprobaciones, reversas, evidencias y bitácora de auditoría para operaciones financieras y de bodega.
5. Panel de salud de datos que impida declarar una obra "sin riesgos" si faltan responsables, contrato, presupuesto o calendario.
6. Pruebas de dominio, integración, permisos y recorridos E2E del flujo crítico.

### Excluido deliberadamente

- Emisión certificada de DTE, firma digital, CAF, RCV y F29 declarable.
- Archivo Previred productivo, REL y finiquito electrónico.
- Contabilidad general completa y conciliación bancaria automática.
- Nuevas calculadoras de ingeniería, Academia, funciones IA o rediseño de landing.

## Principios no negociables

- Una entidad tiene un único hogar canónico.
- La UI nunca calcula ni decide una transición regulada; llama a un caso de uso de dominio.
- Ningún documento aprobado se edita: se anula o se genera una versión/reversa auditada.
- Toda acción con efecto financiero exige rol, organización, proyecto, fecha, actor y motivo.
- Un dato desconocido se representa como `sin_datos`; no como cero, verde o "sin riesgo".
- Las integraciones externas serán adaptadores; el dominio no dependerá de una API SII, banco o Previred.

## Límite Global / Proyecto

| Global: organización | Proyecto: obra |
|---|---|
| Empresa, sucursal, usuarios y roles | Ficha técnica, contrato, mandante, ITO, responsables |
| Proveedores, trabajadores, activos y catálogo de recursos | Asignaciones de personas, equipos y proveedores |
| Políticas de aprobación, cuentas bancarias y plan contable futuro | WBS, presupuesto base, cronograma y centro de costo |
| Documentos corporativos | OC, recepciones, movimientos de bodega, partes diarios, EDP |

Los recursos, proveedores y trabajadores no se duplican dentro de una obra. El proyecto conserva una asignación/versionado contextual y registra los hechos que ocurrieron en él.

## Modelo de estados

### Orden de compra

`BORRADOR → ENVIADA → APROBADA → PARCIALMENTE_RECIBIDA → RECIBIDA → CERRADA`

Puede pasar a `ANULADA` solo antes de una recepción. Cualquier cambio posterior requiere una OC rectificatoria o una devolución documentada.

### Recepción

`BORRADOR → CONFORME | CON_OBSERVACIONES → CONTABILIZADA → ANULADA`

Una recepción conforme actualiza inventario y costo recibido una única vez. La anulación requiere crear un movimiento inverso y conservar la recepción original.

### Factura proveedor

`BORRADOR → PENDIENTE_VALIDACION → VALIDADA → PROGRAMADA_PAGO → PAGADA | RECHAZADA | ANULADA`

En esta entrega, "factura" es un documento operacional interno respaldado por PDF/XML adjunto; no implica que ObraPro haya emitido o aceptado un DTE ante el SII.

## Flujo de datos

1. El residente crea una solicitud imputada a una o más partidas.
2. Abastecimiento convierte la solicitud en OC con proveedor y recursos por `recursoId`.
3. Un aprobador distinto del solicitante autoriza la OC; el sistema crea el compromiso por partida, idempotente por `ordenId + partidaId`.
4. Bodega registra recepción por línea, cantidad y guía. El sistema crea inventario/movimiento de entrada y actualiza el costo recibido.
5. Finanzas asocia una factura a una o más recepciones. No puede exceder cantidades ni montos autorizados sin excepción aprobada.
6. La validación de factura crea CxP y un evento de devengo; el pago crea el evento pagado. La contabilidad completa se conectará sobre esos eventos en una entrega posterior.
7. El tablero muestra presupuesto, comprometido, recibido, devengado, pagado y proyección; no mezcla IVA, margen o importes sin una etiqueta explícita.

## Componentes y fronteras

- `src/lib/domain/procure-to-pay/`: tipos, estados, transiciones y validadores puros.
- `src/lib/services/`: casos de uso transaccionales; único lugar autorizado para afectar presupuesto, bodega y CxP en conjunto.
- `src/lib/repositories/`: acceso Firestore y consultas; no contiene reglas de negocio.
- `src/app/api/`: autenticación, autorización y adaptadores HTTP; no contiene cálculos de costo.
- `src/components/`: formularios y vistas; no llama Firestore directamente.
- `src/lib/audit/`: eventos inmutables y correlación de operaciones.

## Seguridad y aprobación

- Solicitud: residente, jefe de terreno o abastecimiento autorizado.
- Aprobación de OC: aprobador con monto máximo y sin ser el solicitante.
- Recepción: bodega/encargado de recepción; exige guía, fecha y responsable.
- Validación de factura: finanzas; exige proveedor, referencia a OC/recepción y evidencia adjunta.
- Pago: tesorería; exige validación financiera y, sobre umbral configurable, doble aprobación.
- Todas las reglas se aplican server-side; Firestore niega escrituras directas de transiciones críticas.

## Errores y excepciones

- Datos maestros incompletos: operación bloqueada con lista accionable.
- Cantidad o monto superior a OC: bloqueo; solo excepción con aprobador, motivo y auditoría.
- Duplicado/reintento: idempotencia por clave de negocio y respuesta con operación existente.
- Falta de conectividad: se permiten borradores locales; aprobar, recibir, validar factura y pagar requieren sincronización confirmada.
- Error parcial: usar transacción/batch; nunca dejar inventario actualizado sin el evento de costo asociado.

## Calidad y pruebas

- Unitarias: transiciones, topes, prorrateos, IVA operacional, reversas e idempotencia.
- Integración: una operación genera exactamente los documentos/eventos esperados y no duplica costos al reintentar.
- Reglas Firebase/API: roles, segregación de funciones, tenancy y denegación de escritura directa.
- E2E: solicitud a pago con recepción parcial; rechazo por sobre-recepción; factura sin respaldo; anulación/reversa.
- Datos de prueba: organización y obra aisladas; jamás usar el proyecto de simulación para una prueba de producción.

## Criterios de salida de la entrega

1. Una compra completada se puede rastrear desde su partida hasta recepción, factura y pago.
2. El costo por partida no se duplica ante reintentos, recepción parcial o reapertura.
3. Ningún usuario puede aprobar su propia OC ni pagar una factura sin validación.
4. El tablero distingue sin ambigüedad presupuesto, compromiso, recepción, devengo y pago.
5. La obra no puede activarse sin ficha, responsables, presupuesto aprobado y cronograma.
6. Las pruebas de dominio, reglas y E2E pasan en CI; un piloto reconcilia los resultados con bodega y finanzas reales.

## Riesgos y decisiones pendientes

- Definir matriz de poderes por monto, organización y tipo de gasto con gerencia/contador.
- Elegir proveedor DTE y banco para la siguiente entrega; no acoplar esta fase a una marca.
- Validar con contador el tratamiento de IVA/devengo y con usuarios de bodega la recepción en terreno.
- Resolver las migraciones/backfills de colecciones legadas antes de escribir nuevos hogares de datos.

