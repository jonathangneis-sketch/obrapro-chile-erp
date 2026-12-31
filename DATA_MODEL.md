# ObraPro Chile — Contrato de Datos (Firestore)

> Fuente de verdad de la topología de colecciones. Toda colección nueva debe
> encajar en uno de los tres niveles. Si no encaja, la discusión es de diseño,
> no de implementación.

## Regla de oro

**El nivel de un dato lo define su dueño y su ciclo de vida:**

| Pregunta                           | Respuesta | Nivel            |
| ---------------------------------- | --------- | ---------------- |
| ¿Es igual para todas las empresas? | Sí        | **Global**       |
| ¿Sobrevive al proyecto?            | Sí        | **Organización** |
| ¿Nace y muere con la obra?         | Sí        | **Proyecto**     |

## Niveles

### 1. Global (plataforma)

Datos de referencia compartidos. Solo lectura para tenants; escritura por
admin/Cloud Functions.

- `catalogo/*` — catálogos maestros (APU de referencia, recursos)
- `indicadores/*` — UF, UTM, sueldo mínimo, códigos AFP/Previred con vigencia
- Constantes normativas que **no cambian por decreto** (RIC, NCh433) viven en
  código, en `src/lib/engines/` — no en Firestore.
- `leads` — solicitudes de demo de la landing pública (oct-2026). Es la
  excepción a "solo lectura para tenants": **ningún cliente la lee ni la
  escribe** (no hay regla propia y el catch-all final de `firestore.rules`
  `match /{document=**}` lo niega todo; solo el Admin SDK). Se escribe únicamente
  desde `POST /api/leads` vía `LeadsRepository` (server-only), con validación zod,
  rate limit por IP y honeypot. Sin `organizationId`: quien pide una demo todavía
  no es cliente. Id determinístico = sha256 del correo normalizado (truncado a 32
  caracteres), así reenviar el formulario actualiza el mismo documento.
  Campos: `email`, `empresa`, `nombre` (nullable), `mensaje` (nullable),
  `origen` (`hero|nav|precios|cierre|otro`), `estado`
  (`nuevo|contactado|descartado`), `solicitudes` (contador de envíos),
  `creadoEn`, `ultimaSolicitudEn` (Timestamp). No hay pantalla que los lea: se
  consultan desde la consola de Firebase hasta que exista un aviso o un panel.

- `correos_salientes` — bitácora de correos del sistema (Parte 20, 18-nov-2026).
  Una fila por intento, escrita SOLO por el servidor desde
  `services/email/transporteResend.ts` (Admin SDK; ningún cliente escribe).
  La leen SUPER_ADMIN y ADMIN de la organización dueña del correo; las filas
  con `organizationId: null` (avisos del sistema, recuperación de clave,
  invitaciones) no se leen desde el cliente. Campos: `evento`, `etiqueta`,
  `destinatario` (varias direcciones separadas por coma si el mensaje fue uno
  solo para todas), `destinatarioTipo` (`trabajador|usuario|externo|sistema`),
  `asunto`, `remitente`, `organizationId` (nullable), `entidadRef` (nullable,
  p. ej. `liquidaciones_sueldo/{id}`), `claveIdempotencia` (nullable),
  `conAdjunto`, `estado` (`pendiente|enviado|fallido`), `intentos`,
  `proveedorId` (nullable), `motivo` (`sin_clave|destinatario_invalido|
  remitente_de_prueba|rechazado|error_proveedor|credencial_invalida`, nullable), `ultimoError`
  (≤500 caracteres), `creadoEn`, `actualizadoEn`, `enviadoEn` (ISO). **No guarda
  el cuerpo del correo.** `enviado` = Resend lo aceptó; entregado/rebotado
  requieren el webhook de Resend (pendiente).
- `alertas_sistema/{origen}-{YYYY-MM-DD}` — avisos de los automatismos, una por
  origen y día (`previred`, `indicadores`, `licitaciones`, `vencimientos-rrhh`,
  `reporte-semanal`, `correo`). La escribe `avisoFallos.ts` vía
  `crearAlertaSistema`; la lee solo SUPER_ADMIN.
- `notificaciones/{AAAAMMDDinvertido}_{hash}` — campana de la aplicación
  (Parte 24, 20-nov-2026). Campos: `organizationId`, `evento`, `titulo`
  (≤120), `cuerpo` (≤400), `tipo` (`info|warning|success|error`), `enlace`
  (ruta interna o null), `audienciaRoles[]` y `audienciaUids[]` (a quién va),
  `leidaPor[]` (uids que ya la leyeron), `creadaEn` (ISO). El id lleva
  `99999999 − AAAAMMDD` primero: ordenar por id da lo más nuevo sin índice
  compuesto, y el hash de la `claveUnica` evita duplicados del mismo día. La
  escribe SOLO `notificar()` y la lee SOLO `/api/notificaciones` (Admin SDK);
  las reglas la cierran al cliente.
- `accesos_panel/{hash}` — historial de accesos al panel. Desde dic-2026 el id es
  determinístico (uid + `auth_time` + navegador): las renovaciones del token no
  agregan filas. Campos nuevos: `dispositivo` («Computador Windows · Chrome»),
  `ubicacion` (aproximada, de Vercel), `dispositivoId`, `authTime`. Solo Admin SDK.
- `dispositivos_panel/{uid}_{dispositivoId}` — navegadores en que el usuario ya
  inició sesión (dic-2026). `dispositivoId` es la cookie HttpOnly
  `op_dispositivo`. Campos: `uid`, `dispositivoId`, `familia`
  (tipo|sistema|navegador), `descripcion`, `primeraVez`, `ultimaVez` (ISO). Se
  crea con `create()` para que dos pestañas no avisen dos veces. Solo Admin SDK.
- `avisos_inicio_sesion/{hash(uid, auth_time)}` — correos «¿Fuiste tú?»
  enviados (dic-2026). Campos: `uid`, `email`, `organizationId`, `dispositivo`,
  `ubicacion`, `creadoEl`, `estado` (`enviado|protegiendo|protegido`),
  `protegiendoDesde`, `protegidoEl`, `adminAvisadoEl`. Lo usa el enlace firmado
  de «No fui yo» para actuar una sola vez. Solo Admin SDK (la regla final de
  `firestore.rules` lo cierra al cliente).

### 2. Organización (tenant)

**Patrón canónico: colecciones planas en raíz + campo `organizationId`**
(decisión 03-07-2026; cubierto por `esColeccionPlanaConTenancy()` en rules).

- `trabajadores` — esquema canónico `Trabajador` de `@/types/rrhh` (FORK 1 resuelto)
  Lectura y escritura desde el cliente solo para SUPER_ADMIN, ADMIN, RRHH, CONTADOR, GERENTE_PROYECTO y JEFE_TERRENO (reglas, nov-2026). La ficha trae sueldo y datos bancarios; separarlos a una subcolección solo-nómina queda pendiente.
- `liquidaciones_sueldo` — `LiquidacionSueldo` de `@/lib/domain/hr/remuneracionesTypes`,
  id determinístico `${trabajadorId}_${periodo}`, vía `HRRepository` (FORK 2 resuelto;
  la colección `liquidaciones` quedó deprecada)
- `asistencia_diaria` — id `${trabajadorId}_${fecha}`, vía `HRRepository`
- `contratos_trabajo`, `finiquitos`, `vacaciones`, `sence_capacitaciones`
- `rrhh_produccion` — producción (trato) por trabajador: `RegistroProduccion` de
  `@/lib/domain/hr/registroProduccion`, id `${organizationId}_${trabajadorId}_${fecha}_${clave}`,
  vía `RegistroProduccionRepository`. El monto lo calcula el código (cantidad × precio). Solo lo
  `validado` entra a la liquidación; `liquidacionId` lo marca como pagado (las reglas impiden editar
  lo liquidado y borrar lo validado).
- `finiquitos` guardan el documento legal como snapshot inmutable. Los campos opcionales
  `pagosPendientes` (concepto + monto), `diasCompensacionHorasExtraPendientes`,
  `montoCompensacionHorasExtraPendientes` y `reservaDerechos` registran las sumas
  adeudadas y reservas individualizadas al otorgarlo (Arts. 32 inc. 4°, 63 bis,
  73 y 177 inc. 3° del Código del Trabajo). Finiquitos históricos sin estos campos
  se leen sin migrarlos ni reescribirlos.
- `rrhh_ausencias` — licencias médicas y permisos legales (`AusenciaRRHH` de
  `@/lib/domain/hr/ausencias`): `tipo`, `fechaInicio`/`fechaFin` (YYYY-MM-DD,
  inclusive), `dias` (hábiles o corridos según el tipo), `folioLicencia`,
  `tipoLicencia` (1-7, DS 3/1984), `estado` `registrada|anulada` (no se borran).
  Dato de salud: mismas reglas de rol que la nómina. La liquidación descuenta la
  licencia y el permiso sin goce y guarda `diasLicencia`, `diasPermisoSinGoce` y
  `diasPermisoPagado`. `vacaciones` solo descuenta saldo de feriado si `tipo` es
  de vacaciones (o no tiene tipo).
- `trabajadores.aniosTrabajoPrevios` (0-10) y `aniosTrabajoPreviosRespaldo`:
  años acreditados con otros empleadores para el feriado progresivo (Art. 68).
- Finanzas: `finanzas_facturacion` (facturas emitidas y recibidas; `origen` distingue
  factura real, CxP provisoria de recepción de OC `recepcion_oc`, obligaciones de
  nómina `nomina` — estas dos últimas nunca entran al Libro de Compras — y borradores
  de factura de venta creados desde un EDP aprobado `edp`, cuyo `estadoDTE` queda
  ausente hasta que el usuario confirma la emisión electrónica),
  `finanzas_notas_dte` (notas de crédito/débito DTE 61/56, campo `ambito`
  `compras|ventas` derivado de la factura referenciada; nunca se borran, solo se
  anulan), `cuentas_por_cobrar`, `finanzas_cuentas_bancarias`,
  `finanzas_movimientos_bancarios`. Los Libros de Compras y Ventas NO son colección:
  se calculan al vuelo (`@/lib/domain/finanzas/libroComprasVentas`).
- **Antigüedad de saldos y proyección de caja** (nov-2026).
  `@/lib/domain/finanzas/agingSaldos` agrupa CxC/CxP pendientes en tramos
  (corriente, 1–30, 31–60, 61–90 y más de 90 días) usando el vencimiento explícito
  o, si falta, la emisión + 30 días corridos (Ley 21.131). Los documentos sin fecha
  válida se informan aparte y nunca se descartan; las pantallas de CxC y CxP muestran
  ese aging. En flujo de caja, la nómina estimada sin CxP real se marca
  `esProyectado: true` **solo en memoria** (no se persiste): el gráfico separa el
  saldo con documentos reales del saldo que incluye la estimación, y la tabla marca
  la fila como «Estimada».
- **Perfil de empresa en `organizaciones/{orgId}`** (oct-2026). Además de
  razón social, RUT, giro y domicilio: `representanteLegal`, `rutRepresentanteLegal`,
  `cargoRL`, `organismoLey16744` (`achs|museg|ist|isl`), `tasaCotizacionAdicional`
  (texto, "1,70"), `cajaCompensacion` (clave de la CCAF o vacío) y `logoDocumento`
  (PNG/JPEG en base64, ≤ 350.000 caracteres, procesado en el navegador al subirlo).
  Todos los documentos exportables leen el membrete con
  `empresaDocumentoDesdeOrganizacion` (`@/lib/pdf/marca/empresaDocumento`); ninguno
  arma el nombre o el logo de la empresa por su cuenta.
- **Facturación electrónica (DTE) vía proveedor externo certificado** (oct-2026).
  ObraPro NO firma ni envía al SII: delega en un proveedor (hoy OpenFactura/Haulmer;
  código en `src/lib/services/sii/proveedores/`, orquestación idempotente en
  `src/lib/services/sii/emisionDte.ts`). Cada organización conecta SU cuenta:
  - **Integración**: `organizaciones/{orgId}/integraciones/{proveedor}` (id
    `openfactura`). Campos: `tipo: "proveedor_dte"`, `proveedor`, `ambiente`
    (`sandbox|produccion`), `apiKeyCifrada` (AES-256-GCM, clave de servidor
    `INTEGRACIONES_SECRET_KEY`, atada a `orgId|proveedor`), `apiKeyHint`
    (`••••abcd`), `codigoSucursalSII?`, `updatedAt`, `actualizadoPor`. Solo ADMIN
    (las reglas ya la restringen). Se escribe y descifra SOLO en el servidor
    (Admin SDK, rutas `/api/integraciones/proveedor-dte`); la API key jamás viaja
    al cliente ni a logs, y nunca se guarda en texto plano — por eso el listado que
    hace la pantalla de Integraciones con el SDK de cliente solo ve texto cifrado.
  - **Campos nuevos en `finanzas_facturacion` y `finanzas_notas_dte`** (todos
    opcionales; ausentes en documentos registrados a mano). Tipo: `CamposDTE` en
    `@/types/finanzas`.

    | Campo                                                                                 | Significado                                                                                                                                                                                          |
    | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
    | `folioDTE`                                                                            | Folio asignado por el proveedor (CAF del emisor). Solo existe si el DTE se emitió.                                                                                                                   |
    | `urlPdfDTE`                                                                           | Ruta autenticada de ObraPro (`/api/integraciones/sii-dte/pdf?documento=…&id=…`); el PDF se sirve con el token del usuario.                                                                           |
    | `estadoDTE`                                                                           | `emitiendo` (reclamado / resultado incierto, sin folio confirmado) · `pendiente` (emitido y enviado al SII) · `aceptado` · `rechazado` · `error` (rechazo del proveedor antes de emitir; sin folio). |
    | `trackIdDTE`                                                                          | Token de seguimiento del proveedor.                                                                                                                                                                  |
    | `tipoDTE`                                                                             | 33, 34, 56 o 61.                                                                                                                                                                                     |
    | `proveedorDTE`, `ambienteDTE`                                                         | Proveedor y ambiente con que se emitió (`sandbox` = sin validez tributaria).                                                                                                                         |
    | `rutEmisorDTE`, `dteEmitidoEn`, `dteEstadoProveedor`, `dteError`, `dteAjusteRedondeo` | Auditoría de la emisión. `dteAjusteRedondeo` = ±1 CLP cuando el total pedido no es alcanzable con IVA 19% redondeado.                                                                                |
    | `dteIdempotencyKey`, `dteReclamadoEn`                                                 | Clave enviada al proveedor (`Idempotency-Key`) y reclamo (lease 90 s) que impide emitir dos veces.                                                                                                   |
    | `receptorDTE` (solo facturas)                                                         | Snapshot inmutable del receptor (rut, razón social, giro, dirección, comuna): las NC/ND lo reutilizan.                                                                                               |
    | `descripcionDTE`                                                                      | Descripción de la línea emitida (para reintentos).                                                                                                                                                   |

  - **Archivos del DTE**: subcolección `{coleccion}/{id}/dte_archivos/emision`
    (`pdfBase64`, `xmlBase64`). Sin `match` en las reglas → ningún cliente la lee;
    solo el servidor (ruta `…/sii-dte/pdf`).
  - **Reglas de negocio**: la factura emitida desde ObraPro se crea en el servidor
    con id `dte_{hash}` (clave de idempotencia del formulario); `numeroFactura`
    pasa a ser el folio real. Un DTE `emitiendo`/`error`/`rechazado` no entra al
    Libro de Ventas. El total del DTE manda sobre el monto tecleado. Una nota NC/ND
    solo se emite electrónicamente sobre una factura de VENTA emitida desde
    ObraPro (con `folioDTE`); las notas de compra las emite el proveedor del
    tercero. Anular en ObraPro NO anula el DTE ante el SII: se hace con una nota
    de crédito. Si la emisión es incierta (timeout) el documento queda `emitiendo`
    y se reintenta con la MISMA clave.
  - **EDP aprobado → borrador de factura**: `edpFacturacionActions.ts` crea el
    documento `finanzas_facturacion/dte_edp_{projectId}_{edpId}` en una transacción
    (idempotente: dos clics no duplican), marca el EDP `facturado` y guarda el
    borrador completo en `borradorDTE`. **No emite**: `estadoDTE` queda ausente y
    `numeroFactura` es `EDP-{n}`. La emisión es un segundo paso explícito del
    usuario desde el mismo modal o desde Facturación (botón «Emitir DTE»), que
    llama a `/api/integraciones/sii-dte` con `facturaId` y la misma clave.
  - **Retención de garantía del EDP**: `montoRetencionGarantia` se descuenta del
    líquido, no de la base de IVA. La devolución al cierre se registra manualmente
    desde el EDP (roles de facturación) en `retencionDevuelta`,
    `fechaDevolucionRetencion` (YYYY-MM-DD) y `devueltaPor` (UID), con
    `devolverRetencionEdpAction` (transaccional e idempotente). ObraPro no fija
    plazos ni genera el acta: solo deja el hecho auditado.
- **Cuota mensual de IA de los Asistentes de obra** (oct-2026):
  `organizaciones/{orgId}/uso_ia/{yyyy-mm}` (el id es el mes calendario en hora de
  Chile, `America/Santiago`). Es el medidor del límite `iaConsultasMes` de
  `planLimits(plan)` (`Infinity` = sin tope; los planes con `ia:false` ni llegan a
  contar). Campos: `mes` (`"2026-10"`), `consultas` (total del mes; es lo que se
  compara con el límite), `porAsistente` (`{ lookahead: n, reuniones: n,
"reporte-semanal": n, "revisor-contratos": n, expediente: n }`), `actualizadoEn`
  (ISO 8601) y `ultimoUid`. Una consulta = una solicitud de generación del usuario
  (no cada reintento interno de validación); si el modelo falla, la consulta se
  devuelve. Lo escribe SOLO el servidor (`src/lib/ai/asistentes/cuota.ts`: Admin
  SDK, transacción + `FieldValue.increment`, así dos solicitudes simultáneas no
  pasan el tope). Reglas: lectura solo para miembros con `rolAplicacion`
  `SUPER_ADMIN`/`ADMIN`, escritura `false` para todo cliente (bloque propio
  `match /uso_ia/{mes}` y exclusión del catch-all de subcolecciones de
  organización; si el cliente pudiera escribirlo, un owner/editor reiniciaría su
  cuota desde la consola). No es un documento legal: no hay snapshot inmutable.
- `crm_*`, `legal_*`, `activos_maquinaria`, `configuracion_*`, …
- CRM comercial: `crm_clientes`, `crm_oportunidades` (pipeline) y `crm_propuestas`
  (cotizaciones). Estados de propuesta en el vocabulario del dominio
  (`EN_PREPARACION|ENVIADA|APROBADA|RECHAZADA`); "vencida" no se guarda, se deriva de
  `fechaValidez`. `CRMRepository` normaliza al leer las dos formas históricas del
  documento (cotizador: `cliente{}`/`precioVenta`; registro rápido: `clienteNombre`/
  `montoTotal`). Antes de sep-2026 el código usaba `propuestasComerciales` y
  `oportunidadesComerciales`, que las reglas de Firestore nunca autorizaron.
- Colecciones legales: `legal_garantias`, `legal_contratos`, `legal_auditorias`,
  `legal_juicios`, `legal_normativas`, `permisos_dom`, `recepciones_dom`,
  `ito_informes`, `expediente_docs` — todas con `organizationId` + `creadoEn`.
  Campo `urlDocumento` (nullable) apunta a la URL de Firebase Storage del adjunto
  escaneado. Servicio de adjuntos: `storageService.uploadLegalDoc()` →
  ruta `legal_docs/{orgId}/{tipo}/{docId}.ext` (storage.rules v3, ago-2026).
- Motor de alertas de vencimiento: `alertasVencimientoService.ts` (lógica pura,
  sin side effects). Umbrales: 7 días (crítico) · 15 días (urgente) · 30 días (próximo).
  Canal de notificación (Resend) pendiente — ver docs/archivo/MAPA_DEUDA_TECNICA_Y_BACKLOG.md §Ola 2.

### 3. Proyecto

Subcolecciones bajo `proyectos/{projectId}/...`:

- `partes_diarios/{YYYY-MM-DD}` — Reporte Diario de Obra (RDO), un documento por
  fecha local de Chile. La escritura se realiza por
  `PUT /api/proyectos/{id}/partes-diarios/{fecha}` con transacción: sustituye el
  borrador y aplica solo la diferencia entre `avance[].cantidadHoy` anterior y
  nuevo a `presupuesto_partidas/{partidaId}.cantidadEjecutada`. En la misma
  transacción se sincroniza `presupuesto_partidas/{partidaId}.avancePct` con
  `cantidadEjecutada / cantidad × 100` (acotado 0–100; se omite si la partida no
  tiene cantidad de contrato). `cantidadEjecutada` es el datum que leen EDP y el
  reporte semanal; `avancePct` es el que leen EVM y la curva S, así que ambos
  salen del mismo guardado. Repetir el mismo
  guardado no duplica avance; quitar o reducir una línea revierte la diferencia.
  Estados `borrador → cerrado`; el cierre asigna número por proyecto, snapshot
  de obra y empresa, responsable (`uid`, nombre, RUT, cargo), hora de servidor,
  SHA-256 del contenido y del PDF. El cliente no puede cambiar ni borrar estos
  documentos; cierre y correcciones pasan por API. Las correcciones se agregan
  como documentos en `partes_diarios/{fecha}/anotaciones/{id}` con motivo, texto,
  firma y fecha, sin reescribir el reporte cerrado. Cada borrador incluye
  `organizationId`, `creadoEn/creadoPor` estables y `actualizadoEn/actualizadoPor`.
  Los roles cliente leen por obra o mediante
  `collectionGroup` filtrado por organización, pero no escriben directamente.
  `clima.fotos` guarda solo ruta Storage (`ruta`), bytes, dimensiones, hora de
  captura y leyenda; se comprimen como JPEG con lado máximo de 1920 px y calidad
  inicial 0,8. Una subida que no alcance a asociarse a un borrador puede dejar
  un objeto huérfano en `obras/{organizationId}/{proyectoId}/parte-diario/`.
  La asistencia acepta `sin_registro`, `presente`, `ausente` y `licencia`;
  trabajadores sin dato cargado conservan `sin_registro` y no se infieren como
  presentes. Las fotos son de solo creación desde cliente; reemplazo y borrado
  quedan bloqueados por Storage Rules. El PDF inmutable vive bajo esa ruta y
  conserva hash y snapshot de la empresa;
  debe identificarse por antigüedad y reconciliarse con rutas referenciadas antes
  de cualquier borrado automatizado. El RDO es operativo y no sustituye al Libro
  de Obras oficial.

- `presupuesto_partidas` (con contadores `costoIncurrido*` alimentados
  atómicamente por asistencia — `writeBatch` + `increment`). Servicio
  canónico: `presupuestoMaestroService.ts` (+ `itemizadoService.ts` para el
  detalle por ítem) — son los únicos con múltiples consumidores reales hoy
  (auditoría ago-2026: 6 y 3 importadores respectivamente, frente a 1-2 del
  resto). `presupuestoMaestroBridge.ts` y `apuItemizadoBridge.ts` son
  capas de puente explícitas hacia el canónico, `APUService.ts` es la capa
  de dominio de APU — ninguna es una alternativa, no crear features nuevas
  contra ellas sin pasar por el canónico. (`presupuestoService.ts` —
  autodeclarado "legacy, por eliminar" en su propia cabecera, con la
  colección `presupuestos` marcada igual — quedó sin ningún importador tras
  el barrido de código muerto de ago-2026 y se eliminó, 05-ago-2026.)
- `cubicaciones` — Estimaciones y cubicaciones. Usan el motor normativo de 20 especialidades.
- `hormigonados` — un documento por camión o entrega de hormigón (guía, partida,
  m³, cono, aceptado/rechazado). Las probetas van en `probetas.{id}` y su fecha
  de ensayo y estado se derivan (`domain/calidad/hormigones.ts`), no se guardan.
- `protocolos_calidad` — inspección de una partida con `puntos[]`; el estado se
  deriva (`domain/calidad/protocolos.ts`). Aprobado: `aprobadoPor`,
  `aprobadoPorNombre`, `aprobadoEn`. En ambas, `noConformidades.{itemId}` guarda
  el número de la NC creada desde esa probeta o punto. Se escriben desde el
  navegador sin transacción (funcionan sin señal) con
  `CalidadTerrenoRepository.ts`.
- `cronograma`, `plan_semanal`, `subcontratos`, `estados_de_pago`,
  `aprobaciones_pago`, `sso_*`, `bodega`, `asistencia`, `audit_logs`, …
- `estados_de_pago` (EDP): se CREA solo con la Server Action `crearEdpAction`
  (`src/app/actions/edpActions.ts`, Admin SDK) en una transacción que numera con
  el contador `contadores/edp` (`{ ultimo }`, sembrado con el mayor `numeroEdp`
  existente), rechaza si el EDP anterior sigue en borrador/enviado cobrando
  partidas y recalcula los montos con `calcularMontosEdp`. `origen` distingue
  `avance` (líneas desde las partidas) de `manual` (neto digitado). Avanzar el
  flujo y aprobar siguen siendo escrituras del cliente (`edpService.aprobarEDP`).
  `guardarBorradorEDP` y `addEstadoDePago` quedan `@deprecated`.
- `planillas_electricas` — Planilla Eléctrica SEC (esquema `PlanillaElectricaSEC`
  de `@/lib/domain/electric/secPlanillaTypes`, vía `PlanillaElectricaRepository`,
  ago-2026, Fase 1 de `docs/ARQUITECTURA_PLANILLA_ELECTRICA_SEC.md`). Cubierta
  por el catch-all `match /proyectos/{proyectoId}/{path=**}` — sin reglas
  propias. Documento por proyecto (TE1-TE5/TM/TC): tableros, alimentadores,
  tierra, cargas especiales (IRVE/Solar FV). Fase 1 = solo tipos + CRUD +
  store; el motor de cálculo y la migración de la UI existente
  (`electrico/page.tsx`) quedan para Fase 2+ — ver el doc de arquitectura.
- `checklists_seguridad/{YYYY-MM-DD}` — checklist SSO de inicio de jornada, uno
  por día y obra. Guarda `respuestas`, `hayAlerta`, `noCumplen`, responsable y
  `eventos[]`. Cada ítem «no cumple» deja un `EventoChecklistSeguridad`
  (`tipo: "sso_checklist_no_cumple"`, ítem, acción correctiva, fecha,
  responsable y `leido: false`) listo para que un panel de notificaciones lo
  consuma; guardar el checklist no envía ningún aviso automático.
- `charlas_seguridad/{id}` — charla de seguridad: fecha, hora, tema, relator,
  duración, partida opcional, `asistentes[]` (solo `id` y `nombre` de la
  dotación), `externos[]` (nombre y empresa) y `dotacionTotal` al registrar
  (null si no se pudo leer). Es registro de asistencia, no firma.
- `ast/{id}` — análisis seguro de trabajo: fecha, tarea, partida, responsable,
  participantes, `pasos[]` (paso, peligro, control) y `estado`
  (`borrador`/`cerrado`, con `cerradoPor`, `cerradoPorNombre`, `cerradoEn`).
  Ambas se escriben desde el navegador con `prevencionService` (regla comodín);
  la pantalla no edita un AST cerrado, pero las reglas todavía no lo impiden.
- `herramientas/mecanica-suelos` — estado del estudio geotécnico del proyecto,
  guardado por `estadoHerramientaService` con historial. `tensionAdmisibleKNm2`,
  `referenciaInforme`, `fechaInforme` (ISO `YYYY-MM-DD`) y
  `profesionalResponsable` se transcriben del informe profesional; la zapata lee
  esa misma tensión desde este documento y no mantiene un campo duplicado. Los
  resultados SPT y de asentamiento son de referencia y no generan por sí solos
  capacidad admisible ni declaración de cumplimiento.
- `herramientas/datos-proyecto-ing` — datos comunes de ingeniería, ingresados una sola
  vez: propietario, dirección, comuna, región, rol, destino, superficie, pisos y
  profesionales. Se precargan desde la ficha del proyecto sin pisar lo que el usuario
  escribió. Todas las especialidades y sus PDF leen de aquí.
- `herramientas/flujo-electrico` (y, a medida que migren, `flujo-gas`,
  `flujo-sanitario`, `flujo-termico`, `flujo-estructural`) — estado del flujo guiado:
  paso actual, pasos visitados, plantilla elegida, clase de licencia (A–E, DS 92),
  si la instalación tiene alimentadores (`""`/`"no"`/`"si"`, define tipo F/G vs D/E),
  distribuidora, tipo y tensión del empalme. `verificacion-ric` suma `sembrado` (se sembró con el cuadro de cargas).
- `herramientas/{herramienta}` conserva `versionMotor` (nombre y versión
  semántica del motor que guardó el estado) junto con `actualizadoEn` y
  `actualizadoPor`. Los avisos descartados por especialidad se registran en
  `herramientas/{herramienta}/alertas_motor/{tipoAviso}` con `descartadoPor` y
  `descartadoEn`; descartar un aviso no modifica el resultado guardado.

- `presupuestos/{id}/historialPrecios` — trazabilidad append-only de modificaciones
  en precios unitarios de partidas (Oleada 4). Campos: `partidaId`, `precioAnterior`,
  `precioNuevo`, `fecha` (ISO-8601), `usuarioId`, `motivo` (mínimo 5 caracteres de
  justificación contractual) y `respaldoUrl?` (enlace al PDF de respaldo o adenda).
  **Invariante de integridad:** nadie edita ni borra documentos de esta subcolección
  (`allow update, delete: if false`). Solo se muta vía Firebase Admin SDK o create directo.
  El presupuesto vigente se deriva determinísticamente aplicando el historial cronológico
  sobre las partidas base.
- `proyectos/{id}/adicionales` — registro de obras extraordinarias y adicionales pactados
  con el mandante (Oleada 4). Campos: `numero` (entero secuencial positivo), `descripcion`,
  `montoNeto` ($ CLP), `fechaPactada` (ISO-8601), `estado` (`solicitado` | `aprobado` | `rechazado`),
  `actaPdfUrl?` y `aprobadoPor?`.
  **Regla de gobernanza:** los adicionales solo pueden pasar a estado `aprobado` si el
  usuario autenticado posee rol `administrador` o `director_obra` (`SUPER_ADMIN`, `ADMIN` o
  `GERENTE_PROYECTO`). Un adicional aprobado no puede ser eliminado desde el cliente.
  Solo los adicionales en estado `aprobado` computan al monto neto total contractual de la obra.
- `proyectos/{id}/certificados_obra` — certificados de especialidades (TE1, TC6, dotación de
  agua y alcantarillado, ascensores, otros), vía `certificadosObraService`. Campos: `tipo`,
  `especialidad`, `numero?`, `emisor?`, `fechaEmision?`, `fechaVencimiento?`, `partidaId?`,
  `partidaNombre?`, `organizationId`, `creadoPor`, `creadoEn`, `actualizadoEn`. El estado
  (pendiente, vigente, por vencer, vencido) no se guarda: se deriva de las fechas.

**Obra de ejemplo (30-dic-2026):** `proyectos/obra_ejemplo_{organizationId}` con
`esEjemplo: true` (también en sus `presupuesto_partidas` y su EDP N° 1). La crean y
borran solo `POST/DELETE /api/projects/ejemplo` (Admin SDK). Es ejemplo solo si
tiene la marca Y ese id (`esProyectoEjemplo`): así nadie saca una obra real del cupo
poniéndole la marca. No consume cupo, queda fuera de los indicadores y reportes, y
las acciones de EDP (flujo, facturación, cobro, devolución de retención) la rechazan.

**Excepción pragmática documentada:** `proyectos/{id}` vive en raíz (no bajo
`organizaciones/`) con campo `organizationId`. Migrar sus ~27 puntos de uso no
paga el costo. Es la segunda raíz de agregado del sistema y la única excepción.

## Colecciones de servidor y otras no descritas antes (barrido 05-dic-2026)

> Cada entrada se verificó con `grep` en `src/`. Los campos son solo los que el
> código escribe hoy; si la colección crece, actualiza esta sección. "Admin SDK"
> = solo el servidor (rutas `/api`, acciones de servidor, cron, workers). Las
> colecciones sin `match` propio en `firestore.rules` quedan cerradas al cliente
> por el catch-all final (`match /{document=**}`).

### Facturación de planes (Flow), solo Admin SDK

El plan efectivo de una organización sale siempre de aquí, en el servidor
(`planService.getActivePlan`), nunca del cliente. Sin `match` en las reglas.

- `subscriptions/{orgId}`: una por organización. Escriben el webhook de Flow
  (`/api/billing/webhook`, al confirmar el pago), `/api/billing/cancel` y
  `/api/billing/status` (marca `past_due` al detectar vencimiento). Leen esas
  mismas rutas y `planService`. Campos (`Suscripcion` en `src/types/billing.ts`):
  `orgId`, `plan` (`free|estudio|pro|enterprise`), `estado`
  (`active|trialing|past_due|cancelled`), `ciclo` (opcional), `flowCommerceOrder`,
  `flowToken`, `activadoEn`, `venceEn`, `creadoEn`, `actualizadoEn` (ISO) y, al
  cancelar, `cancelledAt` (server timestamp). Sin documento, con estado distinto
  de `active` o con `venceEn` pasado, el plan efectivo es `free`.
  - `subscriptions/{orgId}/cancellations/{autoId}`: bitácora de cancelaciones,
    escrita en la misma transacción que la cancelación. Campos: `uid`,
    `planAnterior`, `reason`, `comment`, `cancelledAt`.
- `billing_orders/{commerceOrder}`: una orden por cada clic de pago. La crea
  `/api/billing/checkout` en estado `pending`; el webhook la busca por
  `flowToken` y la pasa a `paid` o `rejected` (una orden ya resuelta no se
  reprocesa). Campos: `commerceOrder`, `orgId`, `uid`, `plan`, `amount`,
  `flowToken`, `estado`, `creadoEn` y, al procesar, `flowStatus`, `procesadoEn`,
  `motivo` (p. ej. `monto_o_orden_no_coincide`).

### Registros de prevención con firma por QR, solo Admin SDK

- `sesiones_firma/{id}`: actividad que firma una cuadrilla (`SesionFirma` en
  `@/lib/domain/prevencion/firma/tipos`). `estado`: `abierta` → `cerrando` →
  `cerrada`, o `anulada`. `token` es la llave del QR; `cierre` guarda faltantes,
  huella y PDF. Nunca se edita ni se borra.
- `sesiones_firma/{id}/firmas/{rut}` y `firmas/no-{rut}`: firma o negativa. El RUT
  como id impide la firma duplicada. Solo `copia` cambia después.
- `sesiones_firma/{id}/archivos/{documento|sellado}-{n}`: PDF en partes de 900 kB.
- `accidentes_obra/{id}`: accidentes de una obra (`AccidenteObra` en
  `@/lib/domain/prevencion/accidentes`), con `organizationId` y `proyectoId`. No se
  borra: se corrige o se anula y todo queda en `historial`. Los `ant-…` son copias
  de los que estaban en `proyectos/{id}/herramientas/sso` (`data.accidentes`), que
  no se modifica. Lo lee también el reporte semanal.

### Facturación electrónica (DTE), solo Admin SDK

- `invoices/{autoId}` (raíz): la lee y escribe `FinanceRepository`
  (`src/lib/finance/financeRepository.ts`), usado por `/api/finance/invoices`.
  Guarda el cuerpo recibido más `organizationId` (inyectado en servidor) y
  `createdAt`. No es la factura contable del módulo de finanzas, que vive en
  `finanzas_facturacion` (ver "Facturación electrónica" más arriba). Sin `match`.
- `tenants/{tenantId}/invoices/{invoiceId}`: hogar que usa el worker de DTE
  (`src/workers/invoiceProcessor.ts`) para registrar el desenlace: `status`
  (p. ej. `ERROR`), `errorRazon`, `errorDetalle`, `actualizadoEn`. Es un tercer
  camino de facturas (deuda: unificar con `finanzas_facturacion`).
- `{coleccion}/{id}/dte_archivos/emision`: PDF y XML del DTE, ya descrita arriba;
  la escribe `emisionStoreFirestore.ts`.

### Integraciones, marcadores de cron y alertas, solo Admin SDK

- `integration_logs/{autoId}`: bitácora de cada envío de un EDP facturado al ERP
  del cliente. La escribe `/api/integraciones/erp-webhook` (si falla el log, el
  envío no se aborta). Campos: `evento` (`EDP_FACTURADO`), `organizationId`,
  `webhookNombre`, `webhookUrl`, `intento`, `statusCode`, `exito`, `errorMsg`,
  `payload` (el EDP completo), `timestamp`, `_uid`. Ninguna pantalla la lee hoy.
- `cron_plazos_legales/{orgId}_{AAAA-MM-DD}` y
  `cron_vencimientos_rrhh/{orgId}_{AAAA-MM-DD}`: marcadores de idempotencia diaria
  de `/api/cron/plazos-legales` y `/api/cron/vencimientos-rrhh`. Se escriben solo
  tras un envío exitoso, para no duplicar el correo si el cron corre dos veces el
  mismo día. Campos del primero: `organizationId`, `dia`, `enviadoEn`, `casos`.
- `cron_cobranza/{orgId}_{AAAA-MM-DD}`: marcador de idempotencia del aviso
  semanal de facturas emitidas vencidas (`/api/cron/cobranza`). Se escribe solo
  tras un correo exitoso. Campos: `organizationId`, `dia`, `enviadoEn`, `facturas`.
- Cobro de un EDP (dic-2026): `registrarCobroEdpAction` deja en una transacción la
  factura (`estado: "Pagada"`) o la CxC (`estadoCobranza: "cobrado"`), su hermana y
  el EDP (`estadoPago: "pagado"`, `fechaPago`) con los mismos valores. Las CxC
  nuevas traen `montoRetencionGarantia` y `montoLiquidoAPagar` (opcionales: las
  antiguas no los tienen y se cobran por el total); `fechaPagoEstimada` (opcional)
  no la escribe ninguna pantalla todavía.
- `alertas_sistema/{origen}-{AAAA-MM-DD}`: ya descrita en el nivel Global; la
  escriben `avisoFallos.ts` y `parametrosLegalesAdminService.ts`
  (constante `COL_ALERTAS_SISTEMA`).

### RRHH

- `contratos_anexos/{autoId}` (plana, con `organizationId`): anexos de contrato.
  Los crea `POST /api/rrhh/contratos/anexos` solo si el contrato
  (`contratos_trabajo/{contratoId}`) pertenece a la organización de la sesión;
  `/api/rrhh/contratos/anexos/[id]` genera el PDF y agrega `pdfStoragePath`,
  `pdfHash`, `contenidoHash`, `codigoVerificacion`, `pdfGeneradoEn`,
  `pdfGeneradoPor`. Campos de origen: `organizationId`, `trabajadorId`,
  `contratoId`, `tipo`, `fechaModificacion` y opcionales `cargoAnterior`,
  `cargoNuevo`, `funcionesNuevas`, `sueldoBaseAnterior`, `sueldoBaseNuevo`,
  `bonoColacionNuevo`, `bonoMovilizacionNuevo`, `jornadaNueva`,
  `horasSemanalesNuevo`, `horarioNuevo`, `lugarNuevo`, `fechaTerminoNuevo`,
  `clausulaLibre`. Escribe solo el servidor.
- `portal_trabajadores`: **solo se lee** (en `/api/rrhh/notificar`, por
  `trabajadorId`, para sacar el `correo` antes de caer a `trabajadores/{id}.correo`).
  En `src/` ninguna ruta la escribe: si no la puebla un proceso externo, esa
  consulta siempre vuelve vacía. No usarla para datos nuevos del portal.

### Licitaciones, proyectos y obra

- `organizaciones/{orgId}/oportunidades_seguimiento/{licitacionId}`: seguimiento
  PRIVADO de cada organización sobre una licitación (Admin SDK). Lo lee
  `getSeguimientos` y lo escriben `licitacionesSeguimiento.ts` (lista blanca:
  `etapaLocal`, `tareas`, `foro`, `garantias`, `pagos`, `notasInternas`,
  `estudioOferta`, `preparacion`, `experiencia`, `responsableTecnico`,
  `responsableEconomico`, `responsableLegal`) y `adjudicarLicitacion`
  (`licitaciones.ts`), que además fija `etapaLocal: "Adjudicadas"`,
  `proyectoRefId`, `centroCostoRefId` y `fechaAdjudicacion`. `proyectoRefId` nunca
  viene del cliente: su presencia impide adjudicar dos veces.
- `organizaciones/{orgId}/historico_licitaciones/{codigo}`: histórico de
  licitaciones de obra de Mercado Público (id = código con `/` cambiado por `_`).
  Lo escribe `historicoLicitacionesService.ts` (Admin SDK): `codigo` + `registro`
  + `guardadoEn`, o `codigo` + `descarte` + `guardadoEn`. El estado de la ingesta
  vive en `organizaciones/{orgId}/integraciones/historico-mp` (cursor, contadores,
  `ultimaCorrida`, `ultimoError`).
- `centros_costo/{autoId}` (plana): la crea en servidor `adjudicarLicitacion`
  junto con el proyecto, en una transacción. Campos: `proyectoId`,
  `organizationId`, `nombreCosto`, `presupuestoAprobado`, `saldoDisponible`,
  `gastosTotales`, `estado` (`Abierto`), `origenLicitacionId`, `fechaApertura`.
  Sin `match` en las reglas: solo Admin SDK.
- `apus/{apuId}/detalles/{detalleId}`: líneas (recursos) de cada APU. Las escriben
  `/api/apus` y `/api/apus/[id]` (el servidor recalcula `costoDirecto` desde ellas);
  lee `APURepository`.
- `proyectos/{id}/observaciones_terreno/{autoId}`: punchlist de terreno (nivel
  Proyecto). Crea y lista el portal del trabajador (`/api/portal/observaciones`,
  `estado: "abierta"` al crear) y también `ObservacionTerrenoRepository`. Campos
  (`src/types/observaciones.ts`): `organizationId`, `proyectoId`, `descripcion`,
  `ubicacion`, `fotoUrl`, `estado` (`abierta|en_proceso|resuelta|cerrada`),
  `prioridad` (`baja|media|alta|critica`), `asignadoA`, `creadoPor`, `creadoEn`,
  `resueltoPor`, `resueltoEn`.
- `proyectos/{id}/sso_accidentes/{autoId}`: sin uso. Ninguna pantalla la escribía;
  los accidentes viven en `accidentes_obra`.
- `proyectos/{id}/plan_semanal/{tarjetaId}`: tarjetas Lean (`TarjetaLean`), ya
  descritas en el Asistente 01. Las crean `leanService` (cliente) y
  `lookaheadService` (servidor, id determinístico).

## Reglas transversales

1. **Un solo hogar por entidad.** Prohibido crear una colección nueva para una
   entidad que ya existe en otra ruta.
2. **Documentos legales = snapshots inmutables.** Liquidaciones, finiquitos y
   contratos copian nombre/RUT/sueldo al momento de emisión (deliberado, no es
   denormalización accidental). Nunca re-derivar desde `trabajadores`.
3. **`organizationId` se inyecta server-side** (custom claim del JWT, patrón
   `HRRepository`/`getOrganizationId`) — nunca se acepta del cliente en escrituras.
4. **Naming:** colecciones `snake_case` en español, campos `camelCase`,
   estados en minúscula (`"activo"`, `"emitida"`), fechas `Timestamp` de
   Firestore o ISO-8601 string (documentar cuál en el tipo).
5. **Ids determinísticos** cuando la entidad tiene clave natural
   (RUT para trabajador, `trabajadorId_periodo` para liquidación) — hace las
   escrituras idempotentes.
6. **Acceso solo vía `src/lib/repositories/`** — los componentes UI jamás
   llaman a Firestore directo (regla de CLAUDE.md).

## Deuda estructural conocida

### ✅ Resuelta

(vacío — D1 se movió abajo, quedó a medio resolver, ver 05-ago-2026)

### 🟡 Pendiente de backfill

- **D1** — `organizaciones/{orgId}/trabajadores` (RRHHRepo) duplicaba el hogar
  de trabajadores. **Código migrado** `8b5b3cc` (04-ago-2026):
  `RRHHRepository` lee/escribe la colección plana `trabajadores/` con
  `where(organizationId)`. **Corregido 05-ago-2026**: el commit `8b5b3cc`
  había dejado sin migrar `api/asistencia/qr/[token]/route.ts` y
  `api/asistencia/marcar/route.ts`, que seguían leyendo exclusivamente la
  subcolección legada — cualquier trabajador dado de alta desde el
  23-jul-2026 (vía el CRUD real, `RRHHDocumentosRepository`) era invisible
  para el marcaje por QR. Ambos endpoints ya leen de `trabajadores/`.
  Backfill script correcto: `scripts/backfill-trabajadores-organizacion-a-plana.ts`
  (la referencia previa a `backfill-users-a-usuarios.ts` era un error — ese
  script es de identidad de usuario, no de trabajadores). **Pendiente real**:
  correr el backfill contra producción (requiere credenciales del owner) y
  desplegar el índice compuesto `trabajadores: organizationId ASC + apellidos
ASC` ya declarado en `firestore.indexes.json` (`firebase deploy --only
firestore:indexes`) — sin ese índice, `RRHHRepo.listTrabajadores` falla en
  producción con `FAILED_PRECONDITION`.

- **D2** — `organizaciones/{orgId}/recursos` (`ResourceRepository`, `presupuestoService`)
  → camino canónico futuro: `recursos/` plana con `organizationId`.
  **Bloqueado** por backfill de datos en producción. Ver `@deprecated-path`
  en `ResourceRepository.ts` y `presupuestoService.ts`.

### 📋 Documentado / baja prioridad

- **D3** — `obras/{empresaId}/proyectos/{id}/partidas` (parte-diario) — tercer
  naming para partidas → consolidar hacia `proyectos/{id}/presupuesto_partidas`
  cuando se migre parte-diario a backend real.
- **D4** — `organizaciones/{orgId}/proyectos` duplica `proyectos/` raíz → eliminar
  cuando se limpie el código legado de creación de proyectos.
- **D5** — Campo `proyectoId` en trabajador limita a 1 obra sin historial →
  futura subcolección `asignaciones` (desde/hasta).
- **D6** — `previred-mutual/page.tsx` calcula cotizaciones desde `sueldoBase`
  mientras no haya liquidaciones emitidas → banner honesto agregado `b9a2814`
  (04-ago-2026). Conectar a liquidaciones reales cuando exista emisión masiva.

## Motores de cálculo sin UI (roadmap explícito, no "en limbo")

Estos motores en `src/lib/engines/` son código real y probado (tienen test
suite propia) pero **ningún componente/página los importa hoy** —
verificado ago-2026. Se documentan aquí en vez de dejarlos sin registro,
para que quede claro que es trabajo de ingeniería aprovechable, no código
muerto candidato a borrar:

- `soilMechanics.ts` — clasificación USCS y módulos históricos de Terzaghi /
  percolación aún sin contraste oficial; SPT se normaliza con Youd et al. (2001)
  y asentamiento por capas con Schmertmann (1970). `mecanica-suelos/page.tsx`
  consume el motor y comparte la tensión transcrita del informe con la zapata.
- `cev.ts` — Calificación Energética de Vivienda (OGUC 4.1.10 / NCh853).
  Candidato: módulo térmico, como complemento al cálculo de transmitancia
  ya cableado.
- `condensation.ts` — punto de rocío / condensación intersticial (método de
  Glaser). Mismo candidato que `cev.ts`.
- `motor-interpolacion-lineal.ts` — utilidad genérica de interpolación,
  sin dominio propio; probablemente deba consumirse desde otro motor
  (ej. tablas normativas) en vez de tener su propia pantalla.
- `analisisMatricial.ts` + `linalg.ts` — solver de rigidez 2D validado
  numéricamente. Bloqueado por la construcción de un editor visual de
  nodos/elementos (`estructural/matricial/page.tsx` hoy declara
  explícitamente que falta esa UI, ver `EstadoNoDisponible`) — es el de
  mayor esfuerzo de los cinco, no un simple cableado de formulario.

Ninguno se cablea en esta pasada — es trabajo de UI nuevo, no limpieza de
deuda. Prioridad sugerida si se retoma: `cev`/`condensation` (menor
esfuerzo, forms simples) antes que el editor matricial.

## Asistente 01 · Lookahead de 4 semanas — `proyectos/{id}/asistente_lookahead/{fecha}_{N}s`

Snapshot opcional del cálculo del día (id determinístico: fecha en
America/Santiago + semanas de la ventana, p. ej. `2026-10-14_4s`; un snapshot
por día y ventana, se sobrescribe). **Escritura solo desde el servidor**
(Admin SDK, `/api/asistentes/lookahead/snapshot`); las reglas ya cubren
`proyectos/{id}/asistente_*`. El cálculo en sí NO se persiste: es una función
pura (`src/lib/domain/asistentes/lookahead/lookaheadEngine.ts`) sobre datos que
ya existen, y se recalcula en cada GET.

Campos: `fecha`, `semanas`, `versionMotor`, `resultado` (el `ResultadoLookahead`
completo; si supera ~700 KB se guarda sin el detalle y `resultadoOmitido=true`),
`resumen` (`texto`, `accionesSugeridas`, `estado` borrador|revisado|emitido,
`generadoConIA`, `trazabilidad{modelo,versionPrompt,creadoPor,creadoEn,entradasHash}`,
`cifrasNoRespaldadas`, `editadoPor`, `editadoEn`) o `null`, `guardadoPor`, `guardadoEn`.

Fuentes que lee (no crea colecciones nuevas):

- Cronograma: `herramientas/programacion` (`NodoGantt`, preferido) o, si no existe,
  `cronograma` (`TareaGantt`); cruce con partidas por `presupuesto_partidas`.
  Hay dos cronogramas independientes en el repo; si ambos existen se usa el primero y se avisa.
- Materiales: `solicitudes_materiales` + `ordenes_compra` (por `partidaId`).
- Planos / diseño: `rdis` (vínculo por actividad o partida si el registro lo trae).
- Cuadrillas: `plan_semanal` (`TarjetaLean`).
- Permisos: `herramientas/expediente-dom` + `tramites_dom`.
- Importación de cronograma desde Excel (P6 / MS Project): escribe en
  `herramientas/programacion` por `estadoHerramientaService` (con historial);
  `partidaId` guarda el NOMBRE de la actividad (la pantalla Programación lo muestra así).
- Tarjetas creadas desde una restricción: `proyectos/{id}/plan_semanal/{id determinístico}`
  con `tareaGanttId: "sin-vincular"` y `origen{asistente:"lookahead",actividadId,restriccionId,tipo}`.

Sin dato estructurado hoy: responsable por restricción en `rdis`, vínculo
`rdis` → actividad/partida, y fecha comprometida de planos. El motor lo declara
como `dato_faltante` / "responsable no registrado" en vez de suponerlo.

## Asistente 02 · Secretario de reuniones — `proyectos/{id}/asistente_reuniones/{reunionId}` y `proyectos/{id}/asistente_compromisos/{compromisoId}`

Dos colecciones bajo `proyectos/{id}/asistente_*` (las reglas ya las cubren:
**escritura solo desde el servidor**, Admin SDK, rutas `/api/asistentes/reuniones/**`).
Dominio puro en `src/lib/domain/asistentes/reuniones/`; repositorio
`ReunionesAdminRepository`.

`asistente_reuniones/{uuid}`: `titulo`, `fecha` (YYYY-MM-DD, Chile), `hora`, `lugar`,
`tipo` (coordinacion_semanal|cliente|subcontratistas), `asistentes[{nombre,cargo,empresa,email,presente}]`,
`agenda[ItemAgenda]` (se recalcula por código; los ítems `manual:*` se conservan),
`transcripcion` (solo el resumen: formato, nombre, nº de segmentos, hablantes, `hash`,
advertencias), `acta` (asistentes, acuerdos, compromisos, riesgos, causasPropuestas,
noEncontrado; cada ítem con `cita{segmento,cita,verificada,motivo?}` verificada por el
servidor), `ppc` (foto CONFIRMADA: semana, planificadas, cumplidas, ppc, tarjetas,
causas confirmadas, pareto), `estado` borrador|revisado|emitido, `trazabilidad`
(modelo, versionPrompt, entradasHash), `envios[]` (correos enviados), auditoría
(`creadoPor/En`, `revisadoEn`, `emitidoEn/Por`, `actualizadoEn`), `organizationId`.
El texto completo de la transcripción vive aparte, en
`asistente_reuniones/{id}/transcripcion/segmentos` (`{segmentos:[{n,inicio?,hablante?,texto}]}`),
para que el documento principal no crezca; el segmento `n` es la «página» citable.

`asistente_compromisos/{reunionId}_{itemId}` (los del acta; id determinístico, re-guardar el
acta no duplica) o `{uuid}` (manuales): `reunionId|null`, `descripcion`, `responsable`,
`fechaCompromiso|null`, `estado` **abierto|cumplido**, `cumplidoEn/Por`, `nota`,
`origen` acta|manual, `actaItemId`, `cita`. **`vencido` NO se guarda**: se calcula por código
(fecha < hoy en Chile y sigue abierto; sin fecha nunca vence). Los compromisos del acta solo
existen mientras el acta está `revisado`/`emitido`; volver a borrador retira los abiertos.

Reglas: el PPC es SIEMPRE cumplidas ÷ planificadas sobre `plan_semanal` (tarjetas cuyo
`fechaFinPropuesta` cae en la semana lunes–domingo; cumplida = `TERMINADA`; sin
planificadas → `null`, no 0 ni 100). La IA solo propone causas (taxonomía fija: materiales,
mano_de_obra, equipos, diseno_rfi, permisos, coordinacion, clima, previos, otras); quedan
registradas al confirmarlas una persona. La fecha de un compromiso la resuelve el código
desde el plazo dicho; si es ambigua queda `null`. El correo de seguimiento es un borrador
y solo se envía con confirmación explícita y acta revisada. Lee, sin escribir:
`plan_semanal`, `cronograma`, nombre del proyecto y datos de la organización.
Sin audio: la entrada es texto (.txt/.vtt/.srt/.docx/pegado).

## Asistente 05 · Cerebro del expediente — `proyectos/{id}/asistente_expediente_docs`, `…_chats`, `…_cache`

**No confundir con `expediente_docs`** (raíz, expediente LEGAL de la organización): son
cosas distintas. Las cuatro rutas siguientes son **solo-servidor** (regla `asistente_*`;
escribe el Admin SDK desde `/api/asistentes/expediente/**`). Dominio puro en
`src/lib/domain/asistentes/expediente/`; repositorio `expedienteRepository.ts`.

- `asistente_expediente_docs/{docId}` — `docId = doc_` + 20 hex del SHA-256 del archivo
  (mismo archivo = mismo id = duplicado rechazado). Campos: `organizationId`, `tipo`
  (especificacion|plano|memoria|consulta|norma|otro), `titulo`, `nombreArchivo`, `grupoId`
  (`tipo:titulo-normalizado`, clave de versionado), `version` (etiqueta libre: "1", "Rev. B"),
  `vigente` (la versión más alta del grupo; solo ésta se consulta por defecto; se recalcula
  al subir y al borrar), `hash`, `bytes`, `paginas`, `paginasConTexto`, `paginasSinTexto[]`,
  `paginasRecortadas[]`, `paginasSospechosas[]` (texto dirigido a la IA: alerta, no bloqueo),
  `estadoTexto` con_texto|parcial|sin_texto (**sin_texto = escaneado, requiere OCR; se guarda
  pero queda excluido de las respuestas**), `storagePath`, `creadoPor`, `creadoEn`.
- `asistente_expediente_docs/{docId}/paginas/{n}` — `{pagina, texto, recortada, caracteres}`.
  Una por página con texto (las vacías no se guardan). El texto se recorta a 900 KiB UTF-8
  (límite de 1 MiB de Firestore) y `recortada:true` lo avisa. El texto es el original: las
  citas se verifican contra él.
- `asistente_expediente_chats/{uid}` — una conversación por persona y obra:
  `{id, mensajes[], actualizadoEn}`; se guardan solo los últimos 12 mensajes (y ≤ 700 KB).
  Cada respuesta guarda sus citas YA verificadas (`verificada`, `extracto`, `motivo`),
  `noEncontrado`, `seguimientoSugerido`, `alcance` (documentos consultados y excluidos) y
  `modelo`. Lectura/escritura concurrente sin transacción: dos preguntas simultáneas del
  mismo usuario pueden perder un mensaje del historial.
- `asistente_expediente_cache/{sha256}` — respuesta ya verificada. Clave = SHA-256 de
  (modo, consulta normalizada, id+hash de cada documento consultado, historial, presupuesto,
  `VERSION_PROMPT`): al subir/borrar un documento la clave cambia sola. `expiraEn` (ISO,
  30 días) se respeta al leer; `expiraTtl` (Timestamp) permite activar una política TTL de
  Firestore sobre ese campo (no está activada; sin ella las entradas vencidas quedan).
- Storage: `proyectos/{id}/asistente_expediente/{docId}.pdf` (original). Cerrado a todo
  cliente por el "default deny" de `storage.rules`; se sirve por
  `/api/asistentes/expediente/documentos/{docId}/archivo`.

Reglas: el código recupera (BM25 + términos extra de la expansión de consulta), empaqueta
dentro de 60 000 caracteres y verifica; el modelo solo propone sinónimos de búsqueda (ve
únicamente la pregunta) y redacta afirmaciones con cita. Sin coincidencias léxicas no se
llama al modelo. Límites por defecto: 4 MB por archivo (tope de cuerpo de Vercel; ajustable
con `EXPEDIENTE_MAX_BYTES` hasta 15 MB), 300 páginas por documento, 40 documentos y 2 000
páginas con texto por obra. Cuota: 1 consulta por pregunta o comparación que use el modelo;
un acierto de caché, la falta de documentos y las validaciones previas no consumen. Sin
embeddings: `Recuperador` (`src/lib/ai/asistentes/recuperacion.ts`) es el punto de extensión.

## Asistente 04 · Revisor de contratos — `proyectos/{id}/asistente_contratos/{revisionId}`

**Un solo hogar: bajo el proyecto** (decisión: no existe `organizaciones/{org}/revisiones_contrato`;
una licitación previa a la obra se revisa dentro del proyecto/estudio que la contiene). Solo-servidor
(regla `asistente_*`; Admin SDK desde `/api/asistentes/contratos/**`). Dominio puro en
`src/lib/domain/asistentes/contratos/`; repositorio `contratosRepository.ts`; servicio
`revisorContratosService.ts`. El análisis de bases de Licitaciones (`licitaciones/{id}`) no se toca.

- `asistente_contratos/{rev_<16 hex>}` — `titulo`, `estado` (borrador|revisado|emitido),
  `documentos[{id:"d1".., nombre, rol(bases|tdr|contrato|expediente|adenda|consultas), origen(pdf|texto),
hash, paginas, paginasConTexto, escaneado, paginasSinTexto[], excluido, motivoExclusion, caracteres}]`
  (máx. 8; **un PDF escaneado queda registrado y `excluido:true`: sin OCR no se lee**), `analizada`,
  `cacheKey` (SHA-256 de documentos + `VERSION_PROMPT`), `hashEntradas`, `analizandoDesde` (bloqueo
  anti doble clic, 6 min), `trazabilidad` (modelo, versionPrompt, creadoPor, creadoEn, entradasHash)
  y el análisis: `riesgos[]` (categoria, clausula, titulo, descripcion, severidad alta|media|baja,
  accionSugerida, impacto{tipo,descripcion,penalidadId}, `cita{documentoId,documento,pagina,cita,
verificada,extracto,motivo}`, `estado` pendiente|revisado|descartado, `editado`), `conflictos[]`
  (`citaA` y `citaB`), `noEncontrado[]` (con `posiblesApariciones`), `penalidades[]` (parámetros
  extraídos + `impacto` **calculado por el código** + `incluidaEnTotales`), `datosContrato`, `impacto`
  (resumen), `resumenVerificacion`, `advertencias[]`, `cobertura`. Las citas no verificadas se guardan
  con `verificada:false` y se muestran como «No verificada». Tamaño: ≤ 40 riesgos, 15 conflictos,
  12 penalidades: muy por debajo de 1 MiB.
- `asistente_contratos/{id}/paginas/{docId}_{n:0000}` — `{documentoId, pagina, texto}` (texto original; las
  citas se verifican contra él; los textos pegados se parten en secciones de ~3.000 caracteres).
- `asistente_contratos/{id}/resultado/base` — análisis tal como salió del modelo, sin ediciones
  humanas, con su `cacheKey`: una revisión con los mismos documentos y la misma versión de prompt lo
  reutiliza sin llamar al modelo (la consulta de cuota se devuelve).

Límites: 8 documentos y 400 páginas por revisión; 4 MB por archivo (tope de cuerpo de Vercel); sobre
300.000 caracteres se envía una selección léxica de páginas y la cobertura parcial queda declarada
(`cobertura`, `advertencias`). Cuota: 1 consulta por análisis solicitado (sin consumo en caché, en
validaciones previas ni en fallas del modelo). El informe PDF (`/api/asistentes/contratos/pdf`) se genera
al pedirlo, no se archiva.

### Asistente 03 · Reporte del domingo — `proyectos/{id}/asistente_reportes/{yyyy-Www}` y `_config`

Solo-servidor (Admin SDK desde `/api/asistentes/reporte-semanal/**` y el cron
`/api/cron/reporte-semanal`). Dominio puro en `src/lib/domain/asistentes/reporteSemanal/`; servicio
`reporteSemanalService.ts`; repositorio `ReporteSemanalAdminRepository.ts`. Un documento por proyecto y
semana ISO (id = clave natural `yyyy-Www`, semana lunes-domingo en America/Santiago); el cron solo
crea (`crear` es create-only, idempotente) y **solo borradores**.

- `ReporteSemanalDoc`: `clave`, `proyectoId`, `organizationId`, `semana{inicio,fin,...}`, `estado`
  (borrador|revisado|emitido), `origen` (manual|cron), `version`, `cifras` (**snapshot inmutable** de los
  números de la semana: avance real vs. programado, curva S, partidas atrasadas, metrados, incidencias,
  fotos y `faltantes[]`), `cifrasHash` (SHA-256 de `cifras`; `integridadOk` se calcula al leer, no se
  guarda), `resumen{texto, puntosAtencion[], origen (ia|plantilla), editado, iaNoUsada{motivo}}`,
  `trazabilidad`, `revisadoPor/En`, `emitidoPor/En`, `envios[]` (máx. 20: destinatarios, quién, cuándo,
  resultado), `creadoEn`, `actualizadoEn`. Solo el `resumen` es editable; las `cifras` no. El texto
  con IA se valida contra las cifras (cualquier número no presente se rechaza y cae a la plantilla).
- `proyectos/{id}/asistente_reportes/_config` — `envioHabilitado`, `envioAutomatico`, `destinatarios[]`,
  más quién/cuándo lo activó (`automaticoPor`, `actualizadoPor/En`). El correo está apagado por
  defecto; el envío manual exige reporte revisado y confirmación; el cron nunca envía salvo activación
  explícita guardada por un usuario con permiso «configuracion».
- Fuentes leídas (solo lectura): `presupuesto_partidas`, `herramientas/programacion`, `partes_diarios`
  (solo `fecha` y `avance` en la consulta histórica; de la semana, además `clima.fotosUrls`),
  `plan_semanal`, `rdis`, `no_conformidades` (raíz y subcolección), `sso_accidentes`. Las fotos se
  **cuentan** y solo se guardan enlaces `https://` (máx. 12); las incrustadas `data:`/`blob:` no entran al
  snapshot (`fotos.sinEnlace`), para no acercarse a 1 MiB.
- No es documento legal ni se firma; sí se conserva inmutable (`cifras` + hash) para poder reconstruir
  lo que se informó. El PDF (`/api/asistentes/reporte-semanal/pdf`) se genera al pedirlo, no se archiva.
