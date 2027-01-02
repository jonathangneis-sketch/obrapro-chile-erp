# Registro de cambios — ObraPro Chile

Todo cambio que llega a producción queda escrito acá, con su número de versión.
Si algo se rompe, este archivo dice qué entró y cuándo.

**Cómo leer los números** (`MAYOR.MENOR.PARCHE` — por ejemplo `0.9.3`):

| Parte                  | Cuándo sube                                                        | Ejemplo                                       |
| ---------------------- | ------------------------------------------------------------------ | --------------------------------------------- |
| **PARCHE** (0.9.**3**) | Arreglaste algo que estaba roto, sin agregar nada nuevo            | Se corrige el error del Portal del Trabajador |
| **MENOR** (0.**9**.0)  | Agregaste funcionalidad nueva que no rompe lo anterior             | Se agrega cobro anual                         |
| **MAYOR** (**1**.0.0)  | Cambio grande que rompe compatibilidad, o el lanzamiento comercial | Salida a producción con clientes pagando      |

**Estamos en `0.x` a propósito.** En la industria, `1.0.0` significa "lanzado y
estable". El `1.0.0` queda reservado para el día que ObraPro salga a vender de
verdad, con el Portal del Trabajador funcionando y la facturación al SII
operativa. Hasta entonces subimos `0.9.1`, `0.9.2`, `0.9.3`…

**La regla de oro:** el número en `package.json`, la etiqueta en git y lo escrito
acá tienen que decir siempre lo mismo. Si no coinciden, algo se hizo a mano y se
perdió la trazabilidad.

---

## [Sin publicar] - Auditoría, etapa 2: RR.HH., apoyo, prevención y reglas (2027-01-02)

- **Asignación familiar:** se paga en la liquidación (individual, cierre masivo e importación CSV) como haber no imponible con el tramo y las cargas de la ficha, los mismos que van a Previred; proporcional a los días remunerados. Desde enero 2027 usa la tabla 2026 y avisa que falta el decreto del reajuste. El aviso de Previred dice el monto pagado a declarar.
- **Cierre masivo:** los borradores incluyen las horas extra aprobadas en Asistencia; avisa las pendientes de aprobar y si no se pudieron leer.
- **RR.HH.:** asistencia lista solo activos o con licencia; Previred estima con la tasa de mutual del perfil de la empresa; los plazos de Ley Karin descuentan los feriados nacionales; asistencia y cumpleaños muestran los errores de carga.
- **Apoyo:** traslado sin tarifa por hora avisa que no se imputó costo; centro de activos, guías, valorizado y CRM muestran «—» y el error en vez de ceros; la propuesta desde el embudo se carga con IVA; F30 vencido ya no sale «Vigente»; el Kardex exporta el historial completo; «Seguridad de la cuenta» la abre cualquier miembro; reportes muestra «—» sin avance.
- **Prevención:** los indicadores cuentan solo los accidentes del período y excluyen los de trayecto (DS 67); el guardado que falla por permisos se avisa; la matriz IPER pide plazo, fecha de revisión y riesgo residual y marca los vencidos.
- **Reglas de Firestore (requieren `desplegar-reglas-firestore.bat`):** el perfil de la empresa lo cambia solo el dueño o un administrador; los contadores de folio de OC, solicitudes y cotizaciones solo avanzan de a 1 dentro del año y no se borran.

## [Sin publicar] - Auditoría, etapa 1: seguridad y datos (2027-01-02)

- **Avisos internos y logs:** ya no los lee ninguna cuenta desde el navegador (antes cualquier dueño de empresa, por ser SUPER_ADMIN, leía los de todas). Solo servidor.
- **Fechas del trabajador:** editar la ficha guarda fecha de ingreso y nacimiento como fecha, no como texto. El finiquito y la liquidación leen también las fichas ya guardadas como texto. Script `scripts/fechas-trabajadores-texto.ts` (simula por defecto) para dejarlas parejas.
- **EPP desde la ficha de RR.HH.:** la entrega se guarda (la ruta rechazaba la lista de chequeo con error 400) y cierra la alerta «EPP pendiente».
- **Estados de pago:** se pueden **anular** en Borrador o Enviado, con motivo, usuario y fecha; no se borran. Un EDP anulado no bloquea el siguiente ni suma en los totales.
- **Expulsar a un miembro:** si no se pueden borrar sus permisos la ruta ya no responde éxito; reintenta, avisa y un segundo intento termina de cerrar el acceso.
- **Reglas de Firestore (requieren `desplegar-reglas-firestore.bat`):** no se borran OC aprobadas, contratos de trabajo vigentes, gastos pagados, aprobaciones de pago visadas ni usos de equipo; los adicionales de obra los escribe solo el servidor.

## [Sin publicar] - Auditoría, etapa 2: finanzas (2027-01-02)

- **IVA crédito (cambia cifras):** solo la factura electrónica afecta da crédito fiscal. Boletas, vouchers, facturas exentas, boletas de honorarios y «otro» ya no suman IVA crédito en el Libro de Compras ni en el F29, aunque se hayan guardado con IVA. Empresas con boletas ya registradas verán un IVA crédito menor (el correcto). El formulario de gastos deja de separar IVA en esos documentos.
- **Notas de crédito/débito con DTE fallido o rechazado** ya no cuentan en los libros, el F29 ni los saldos de CxC/CxP.
- **Facturas con DTE fallido o rechazado** ya no se muestran como cobrables en CxC, cobros vencidos ni flujo de caja; si eran de un EDP, el EDP vuelve a figurar por cobrar.
- **CxC:** si no cargan los estados de pago o las notas, la pantalla lo avisa (antes seguía en silencio con cifras incompletas).
- **Tesorería:** ingresos y egresos del mes y el gráfico se cuentan por fecha de pago, no de emisión. La cartola calza también el líquido de una factura de EDP (total menos retención).
- **Notas sobre factura exenta (DTE 34):** sin IVA; la anulación total precarga el monto vigente completo.
- **EDP manual:** respeta la configuración económica de la obra; una obra exenta no cobra IVA.
- **Inicio de Finanzas:** «Vencidas» muestra por separado lo vencido por cobrar y por pagar.


## [Sin publicar] - Auditoría, etapa 2: obra y control económico (2027-01-02)

- **Costo de obra:** el material recibido sin partida ya no se cuenta dos veces (al recibirlo y al salir de bodega); entra al costo cuando se consume.
- **Ficha de obra:** «Margen proyectado» pasa a llamarse «Desviación de costo al término» (es lo que calcula); el total con adicionales se muestra como «Contrato vigente» sobre el precio de contrato.
- **Presupuesto maestro:** no se puede borrar una partida con avance, costo o cantidad facturada; importar, crear y borrar avisan si fallan; PDF y Excel esperan la configuración económica.
- **APU nuevo:** los equipos se guardan y el rendimiento diario actualiza la mano de obra.
- **Plan semanal:** el PPC se calcula por semana y muestra «—» sin compromisos.
- **Parte diario:** el clima usa las coordenadas de la obra (antes siempre Santiago).
- **Ejecución:** si falla el cálculo de valor ganado se muestra el error en vez de 0 %; el avance queda entre 0 y 100 %.
- **Consolidado de presupuestos:** «sobrepasadas» compara costo incurrido más comprometido contra lo presupuestado.
## [Sin publicar] - Celular: una sola plantilla, móvil primero, menos información (2027-01-01)

- En celular (hasta 767 px) no hay foto ni vidrio: fondo liso del tema y tarjetas sólidas con canto de 1 px.
- Encabezado igual en todas las pantallas: las acciones van en una grilla de dos botones del mismo tamaño.
- Formularios en una columna y todo lo que se toca mide 44 px.
- Tablas anchas: cada tarjeta muestra cinco datos y «Ver N datos más». La matriz de asistencia se desliza de lado.
- Indicadores de a dos por fila, también los hechos a mano (`data-kpi`).
- Letra escrita a mano (en línea o `text-[13px]`) llevada a los cuatro tamaños; botones principales naranjos o grises hechos a mano, al botón de tinta.
- `VerMas`: lo secundario plegado en celular (ficha de obra: indicadores de control, costo y ficha técnica; Inicio: lo que está al día).
- Menús de módulos (RRHH, Finanzas, Obras): en celular solo el nombre.
- `B2BBotonEnlace`: enlace con la forma del botón canónico.

## [Sin publicar] - La foto de obra solo con cifra grande; títulos a tamaño título (2027-01-01)

Ajuste del dueño sobre el rediseño del mismo día:

- La foto de obra se ve solo en el Inicio y en los paneles con cifra grande
  (Proyectos, Capital Humano, Finanzas, CRM, Licitaciones, Activos y
  Abastecimiento). En listas, tablas y formularios el fondo es liso y suave.
- El título de todas las páginas va en tamaño título (20–22 px); el tamaño
  display queda solo para la cifra grande.
- Sin cambios de datos ni de funciones. El portal del trabajador no cambia.

## [Sin publicar] - Rediseño del panel: escena de obra, vidrio y cuatro tamaños de letra (2027-01-01)

Pedido del dueño, seis puntos en orden, sin cambiar datos ni funciones:

1. **Jerarquía:** un dato principal arriba y en grande (`DatoPrincipal`, prop
   `dato` de `EncabezadoPagina`) en Inicio (cartera contratada), Capital Humano
   (trabajadores activos), Finanzas (por cobrar), CRM (pipeline activo),
   Licitaciones (monto pipeline), Activos (flota operativa) y Abastecimiento
   (OC por aprobar). La cifra ya no se repite en los indicadores de abajo. En
   las demás pantallas el título es el protagonista.
2. **Cuadrícula de 8 puntos:** márgenes, rellenos y separaciones del panel en
   múltiplos de 8 (427 archivos). Solo el relleno interno de etiquetas y chips
   conserva 2 y 4 px.
3. **Cuatro tamaños de letra:** `text-display`, `text-titulo` (20–22 px),
   `text-cuerpo` (15 px) y `text-caption` (12 px) reemplazan los 40 tamaños
   que había (9,5 a 72 px).
4. **Imagen completa:** la obra de fondo a toda la ventana (`EscenaObra`,
   `public/escena/`, hecha con la foto propia `public/images/construction-bg.jpg`).
5. **Vidrio en capas:** las tarjetas de primer nivel son vidrio (desenfoque,
   canto de 1 px, sombra suave); los indicadores sueltos se juntan en una sola
   tarjeta con divisiones finas (`data-kpi`).
6. **Luz ambiental:** amanecer en el tema claro y noche de verdad en el oscuro,
   con la luz cálida de la foto como acento (`--primary` #E9AE72 en oscuro).

- Sin emojis en la interfaz: los que quedaban (integraciones, licitaciones,
  contratos, gas) pasan a texto o a ícono fino.
- Modo terreno, contraste alto, «reducir transparencia» e impresión quedan con
  superficies sólidas y sin escena.

## [Sin publicar] - Presupuesto: orden de partidas y nombres de capítulo (2027-01-01)

- Las partidas se ordenan por números: «10.1» ya no aparece antes que «2.1».
- El importador reconoce las filas de título (solo código y nombre) y guarda el
  nombre del capítulo. Antes las rechazaba como error.
- «Costo directo por capítulo» y el Excel usan el nombre del archivo. En un
  presupuesto importado sin títulos dicen «Capítulo N»: ya no le ponen los nombres
  NCh 1156, que solo aplican a partidas creadas en ObraPro.

## [Sin publicar] - Seguridad: revisión final (2026-12-31)

- Permisos en la base de datos más estrictos para subcontratos, códigos QR de asistencia, comité paritario, seguimiento de licitaciones y visaciones de pago. Requiere publicar `firestore.rules` después de la aplicación.
- Previred y LRE: un «;» o un salto de línea escrito en un texto ya no corre las columnas.
- Límite de uso también para formularios enviados a las páginas; licitaciones exige cuenta registrada.
- Pantalla bloqueada: se puede «Cerrar sesión». Antes de cerrar, se avisa si hay cambios que no se pudieron enviar.
- Catálogo de recursos: el bodeguero sigue creando y editando; quien no tiene permiso ve las acciones deshabilitadas.

## [Sin publicar] - Seguridad: dependencias con fallas conocidas y limpieza (2026-12-31)

- jsPDF 3 → 4.2.1 (aviso crítico) y jspdf-autotable 5.0.9. `dependenciasSeguras.test.ts` vigila las versiones mínimas en `package-lock.json`.
- node-forge 1.7.0 (firma de facturas; verificación de certificados).
- papaparse 5.7.2 (lectura de CSV).
- Resend 4 → 6.51 (arrastraba `html-to-text`/`domutils` vulnerables).
- firebase: `@grpc/grpc-js` forzado a 1.14 (override). No se sube a firebase 13: su Firestore exige Node 24.
- Transitivas al día: `parse5`, `es-toolkit`, `postcss-selector-parser`, `semver`, `minimatch`.
- ExcelJS: `unzipper` forzado a 0.12.5 (override). `npm audit` sugiere bajar a ExcelJS 3.4: no se hace. Webpack ignora el `@aws-sdk/client-s3` que unzipper pide solo para leer desde S3 (`next.config.ts`).
- `uuid` 11.1.1 forzado donde lo traen exceljs y la cadena de firebase-admin (evita subir firebase-admin a 14).
- Se quita `puppeteer` (solo lo usaba `scripts/debug-browser.cjs`, que entraba con una cookie de invitado que ya no existe). `ws` 8.23.4.
- jsdom 26 → 29.1.1 (`parse5` con aviso).
- Vitest 3 → 4.1 y Vite 5 → 7.3 (avisos críticos de las herramientas de prueba). Ahora los hilos se limitan con `--maxWorkers`, no con `poolOptions`; la cobertura declara `include` para seguir contando archivos sin pruebas.
- Limpieza: fuera 8 hooks que ninguna pantalla importaba (incluido el viejo simulador de plan `usePlanLimits`).
- Limpieza: componentes `ui/label|select|table`, tokens de estilo, 2 stores y tipos sin uso.
- Limpieza: servicios, repositorios y librerías sin uso (entre ellos `HealthCheckService`, `ssoService`, repos antiguos y los esquemas SQL); fuera la variable `N8N_SYNC_WEBHOOK`, que ya nadie leía.
- Limpieza: andamiaje de entidades financieras que nunca se conectó (el Cost Ledger vivo no cambia).
- Paquetes sin uso fuera: `@dnd-kit/*`, `react-hook-form` y `@hookform/resolvers`, `ai`, `pdfmake`, `glob`.
- Paquetes de desarrollo sin uso fuera: Testing Library, `@eslint/eslintrc`, `@vitejs/plugin-react`, `@types/jszip|uuid`.
## [Sin publicar] - Seguridad: claves de terceros, validación, límites, cabeceras y PIN (2026-12-31)

- Las claves de integraciones (OpenWeather, Google Maps, Mercado Público, WhatsApp) se guardan cifradas y solo por el servidor; la pantalla muestra la clave enmascarada. Requiere `INTEGRACIONES_SECRET_KEY`. Publicar primero la aplicación y después `firestore.rules`.
- Las sesiones anónimas se rechazan por defecto en las rutas; solo entran al marcaje por QR.
- Creación de APU y recursos con lista blanca de campos; más validación en Ley Karin, marcaje y cancelación de plan; montos de gastos y aprobaciones de pago con tipo y rango en las reglas.
- Límite de uso en acciones de servidor, invitaciones, memorias, PDF del portal y webhook ERP.
- El QR de asistencia se genera en el equipo (antes pasaba por un tercero y la CSP lo bloqueaba). La CSP ya no incluye unpkg.com y suma `frame-ancestors 'none'`.
- Los CSV neutralizan los textos que Excel ejecutaría como fórmula.
- `.env.example` completo y `.vercelignore` nuevo.
- Un PIN de 4 dígitos sigue marcando asistencia, pero para firmar hay que cambiarlo por uno de 6.

## [Sin publicar] - Seguridad: sesiones anónimas, roles por endpoint y claves de prueba (2026-12-31)

- Los scripts de desarrollo leen sus claves de variables de entorno (`TEST_ACCOUNTS_PASSWORD` y `DEMO_USER_PASSWORD`).
- Una sesión anónima ya no puede crear organizaciones, pedir claims ni la cookie del panel, invitar, ni usar las rutas de personal. El marcaje por QR sigue igual.
- Escritura por rol (antes solo se excluía «lector»): parte diario según Control de Obra, rutas de IA según su módulo, recursos y n8n (Proyectos), webhook ERP (Finanzas), análisis de bases (Licitaciones), QR de asistencia y comité paritario (RR.HH.).
## [Sin publicar] - Sesiones que caducan (2026-12-31)

- Panel: entra el bloqueo por inactividad (ver «Bloqueo de sesión por inactividad» más abajo), corregido: el primer clic tras suspender el equipo ya no revive una sesión vencida, sin señal no se bloquea por un token vencido, una reautenticación en otra pestaña se reconoce, la cookie de la demo no lo apaga y «Crear contraseña» está también en Mi perfil (antes solo lo veían los administradores).
- Portal del trabajador: la sesión vence a los 15 minutos sin uso y a las 12 horas de haber entrado (el servidor aplica el mismo máximo). Sin señal, o con marcas por enviar antes de las 12 horas, no se cierra: queda solo Asistencia.
- Servidor: rutas y acciones rechazan por defecto las sesiones revocadas (`verifyRequestAuth` y `verificarIdToken`); la caché de 60 s es por ingreso, no por persona.
## [Sin publicar] - Seguridad de la base de datos: permisos por rol y PIN de firma protegido (2026-12-31)

- **Terreno y seguridad:** AST cerradas, charlas, checklists, accidentes antiguos y el historial de herramientas ya no se editan ni se borran desde el navegador.
- **Dinero:** pagos a subcontratistas, gastos, partidas y el certificado F30-1 se escriben según el rol; el visto bueno de Finanzas solo lo da Administración, Gerencia o Contabilidad. Borrar obras: solo administración.
- **Lectura:** clientes y subcontratistas invitados ya no leen lo financiero ni lo de personal. Las sesiones anónimas (marcaje QR) no escriben desde el navegador.
- **Archivos:** el lector no sube archivos; del control documental solo borra Administración o Gerencia.
- **PIN de firma:** el hash sale de la ficha del trabajador a `pin_firmas` (solo servidor). Los PIN existentes siguen funcionando y se trasladan al usarlos.
- **Portal y correos:** la firma de feriados exige que estén aprobados; el aviso de liquidación exige que trabajador y liquidación coincidan y sean de la empresa.
- **Publicar:** primero la aplicación y después las reglas (`firestore.rules` y `storage.rules`).

## [Sin publicar] - Estilo sereno en todo el ERP: menos es más (2026-12-31)

- Menús de módulo (abastecimiento, activos, configuración, empresa, finanzas, perfil, proyectos) como lista agrupada: título gris, filas con ícono, nombre y una línea de apoyo, sin cápsulas (`PremiumModuleCard`).
- Finanzas: el panel lateral pasa a «Vencimientos próximos», sin repetir las cifras de arriba ni los accesos del menú; solo los vencidos o por vencer en 3 días llevan aviso.
- Pestañas y cambios de vista en segmento gris con la elegida en blanco (`tabs.tsx`, CRM, catálogo); filtros elegidos en tinta (APU por capítulo, Filtros de licitaciones).
- Sin naranja ni color de relleno decorativo: avatar del perfil, indicadores de APU, estado vacío de órdenes de compra y KPI de licitaciones en gris neutro (solo «En cobranza» queda en rojo si hay vencidas).
- Abastecimiento y activos: los títulos de los gráficos ya no se parten letra por letra en pantallas medianas.
- Catálogo de recursos: «Nuevo recurso» con el botón canónico.
## [Sin publicar] - Ver los documentos antes de bajarlos y portal del trabajador sin códigos que no entiende (2026-12-31)

**Para quién:** trabajadores en el portal, RR.HH. y quien genere un PDF en el panel.

- **Vista previa:** liquidaciones, contratos, anexos, finiquitos, certificados y documentos de la empresa se abren dentro de ObraPro. «Descargar» queda en el mismo visor. Funciona en Chrome de Android y en Safari de iPhone, que no muestran PDF dentro de la página (pdf.js, versión «legacy», cargado solo al abrir el primer documento). Visor único dentro de `B2BModal`, montado en el layout raíz: `src/components/documentos/VisorDocumento.tsx` y `src/lib/documentos/visorDocumento.ts`.
- **Leer y firmar en el mismo lugar:** si el documento espera firma, «Firmar con mi PIN» va al pie de la vista previa.
- **Panel:** `descargarPdf()` abre la vista previa (certificados, costos y cotizaciones por obra, lookahead); también la liquidación y el finiquito oficiales de RR.HH. y el reporte semanal.
- **Código de verificación:** sale de la tarjeta de liquidación del portal y del aviso al marcar asistencia. En el historial queda plegado como «Comprobante por si reclamas tus horas», con una frase en simple.
- **Dependencia nueva:** `pdfjs-dist` 6.5.
- Pruebas: almacén del visor, visor (respaldo si pdf.js no puede, cerrar, acción de firma) y tarjeta de liquidación.

## [Sin publicar] - Todo a la vista: accesos sin botón «Más» (2026-12-30)

- **Pedido del dueño:** «los botones que dicen Más, mostrar todo ahí mismo para que sepamos dónde está la información, didáctico y práctico, con coherencia».
- **Hub de RRHH y ficha de obra:** ya no hay botón «Más». Todos los módulos se ven de una vez, ordenados por tema (RRHH: personas y contratos, jornada, sueldos y cotizaciones, cumplimiento legal, equipo; obra: terreno, compras y cobros, oficina técnica, permisos, asistentes), cada uno con una línea que dice qué hay adentro.
- **Mismo componente en ambos:** `MapaAccesos` (`src/components/ui/MapaAccesos.tsx`); en el celular es una lista agrupada, con más ancho tarjetas en columnas. Los datos (`grupo` y `descripcion`) viven en `src/lib/rrhh/accesos.ts` y `src/lib/proyectos/accesosObra.ts`, con pruebas que exigen tema y descripción en cada acceso.

## [Sin publicar] - Documentos del CDE con enlace de sesión, plan semanal conectado al Gantt y plazo de obra (2026-12-30)

- **Documentos del CDE:** cada archivo guardaba un enlace de descarga permanente; quien lo tuviera podía bajarlo para siempre, aunque ya no fuera de la empresa. Ahora se guarda la ruta y, al abrirlo, `GET /api/proyectos/[id]/cde/[docId]` revisa la sesión y la obra y entrega un enlace firmado de 5 minutos. Los documentos antiguos se abren igual (la ruta sale de su enlace guardado sin pedirlo).
- **Plan semanal ↔ carta Gantt:** las tarjetas se vinculaban a la colección `cronograma`, que la pantalla Programación no usa, y el avance nunca llegaba a la carta. Ahora las tareas salen del Gantt de Programación (o de `cronograma` en obras antiguas) y el promedio de las tarjetas se escribe en el avance de esa tarea con control de versión.
- **Ficha de obra:** el «Día X de N» contaba un día menos; ahora el plazo cuenta el primer y el último día (`plazoDeObra`).

## [Sin publicar] - Estilo sereno: pantallas más tranquilas y ordenadas (2026-12-30)

- **Pedido del dueño:** «que las pantallas sean antiestrés, todo estilo Apple». Diseño propio inspirado en ese orden; reglas en `DESIGN.md` («Estilo sereno»).
- **Tarjetas sin borde:** fondo gris claro (#F2F2F7) y tarjetas blancas que se separan por el tono. `globals.css` quita el borde a las tarjetas de contenido de todo el panel (clases y `style`); quedan con borde las anidadas, las de estado, las vacías y lo que flota. Modo terreno y contraste alto lo devuelven.
- **Tipografía:** títulos en Inter (antes Sora), de 28 a 36 px y peso 700; el título de página ya no lleva ícono. Títulos de sección de 20 px.
- **Componentes:** botón secundario con relleno gris suave sin borde; etiquetas de estado de 12 px sin borde (antes 10 px en mayúsculas); encabezados de tabla en gris sin franja; indicadores con aviso marcan solo el ícono y la nota, sin marco naranja.
- **Menú lateral:** íconos sueltos sin caja y una línea por sección (sin la descripción debajo); activo con relleno gris e ícono naranja. **Barra superior:** empresa y plan en una línea, sin rótulos ni separadores.
- **Tema oscuro:** fondo negro y capas #1C1C1E / #2C2C2E; texto secundario más legible.

## [Sin publicar] - Accidentes que no se borran y plazo de la DIAT (2026-12-31)

- **No se borran:** antes un botón eliminaba el accidente sin preguntar ni dejar rastro. Ahora se corrige o se anula con un motivo, y el historial guarda quién, cuándo y qué decía antes. Los datos pasaron a `accidentes_obra`, que solo escribe el servidor.
- **Accidentes anteriores:** se copian solos al abrir Prevención, sin tocar el original.
- **Plazo de la denuncia:** se pide cuándo se enteró la empresa y se ve cuánto queda de las 24 horas para la DIAT o la DIEP. ObraPro no la envía: se anota que se presentó.
- **Accidente grave o fatal:** el aviso decía «notificar SEREMI e ISL». Según SUSESO se avisa de inmediato a la Inspección del Trabajo y a la SEREMI de Salud, y se suspende la faena afectada. No aplica al trayecto.
- **Reporte semanal:** leía los accidentes de un lugar donde ninguna pantalla los guardaba y siempre decía cero. Ahora usa la misma lista.
- **Quién ve el relato:** administración, RR.HH., gerencia de proyecto y jefatura de terreno. El resto ve solo los totales.
- **Compilación:** sin caché en disco, el pico de memoria baja de 5,6 a 3,9 GB. Vercel cortaba a veces la compilación por falta de memoria.
- **Sin despliegues aparte:** no cambia `firestore.rules` ni índices.

## [Sin publicar] - Prevención: registros que la cuadrilla firma con un QR (2026-12-30)

- **Nuevo en Prevención → Firmas:** charla, capacitación, información de riesgos, entrega de EPP, acuse de reglamento y acta de comité. Se crea el registro, se muestra un QR y cada persona lee y firma con el dedo en su teléfono, sin cuenta.
- **Quién firma:** la dotación de la obra viene marcada; se agregan personas de subcontrato con su RUT. Quien no está en la lista firma igual y queda señalado. Se puede dejar escrito que alguien no quiso firmar.
- **Cierre:** si falta gente hay que explicar por qué, y sus nombres quedan en el PDF. El PDF se sella con una huella SHA-256 y un QR de verificación pública que muestra los RUT enmascarados. Después nadie puede cambiarlo ni borrarlo, tampoco desde Firestore.
- **Después del cierre:** cada persona recibe por correo solo su constancia, y el EPP entregado se descuenta de Bodega. Si un correo o el stock fallan, se ve y se reintenta.
- **Protecciones:** tope de 100 personas fuera de la lista por registro; quien encuentra una firma a su nombre puede avisar que no es suya; si el cierre se corta, se repite o se anula; el PDF adjunto sigue disponible después de cerrar.
- **Sin despliegues aparte:** no cambia `firestore.rules` ni índices.
- El movimiento de stock pasó de `bodegaActions.ts` a `bodegaMovimientoStock.ts`, con las mismas reglas, para usarlo en ambos lados.
- El aviso de cookies no aparece en las pantallas públicas de firma, donde tapaba el botón.

## [Sin publicar] - Google puede mostrar la página en producción (2026-12-30)

- `src/middleware.ts` reconocía producción solo por el dominio `obrapro.cl`; con la app en `obrapro-chile.vercel.app` agregaba `X-Robots-Tag: noindex` a todas las respuestas, así que Google no mostraba la landing aunque `layout.tsx` y `robots.ts` ya lo permitían. Ahora usa `VERCEL_ENV === "production"` (o el dominio). Las vistas previas y el entorno local siguen con noindex y con la contraseña de staging si está configurada. Cambio en archivo protegido, autorizado por el dueño.

## [Sin publicar] - Empresas de prueba fuera de las tareas programadas (2026-12-30)

- Las tareas programadas de vencimientos de RR.HH., plazos legales, cobranza y garantías saltan las empresas de prueba que viven en la base real (la del script de datos de ejemplo y la cuenta «Test Empresa», listadas en `config/organizacionesPrueba.json`) y cualquier empresa con `esPrueba: true` (`lib/org/organizacionPrueba.ts`). Dejan de llenar los registros de producción con avisos y fallas de correo. No se borra ningún dato.
- `seed-demo.ts` marca la empresa que crea con `esPrueba: true`.

## [Sin publicar] - Errores ocultos: asistencia, QR de documentos, parte diario y permisos (2026-12-30)

- **Asistencia** (`POST /api/asistencia/marcar`): registrar la asistencia de otra persona (capataz o manual) exige SUPER_ADMIN, ADMIN, RRHH, GERENTE_PROYECTO o JEFE_TERRENO; antes bastaba con no ser lector, así que un CLIENTE o un BODEGUERO podía crear marcas en la cadena de la Res. Ex. N°38. El registro manual exige motivo (máx. 500 caracteres). Si la bitácora o el resumen de jornada fallan después de guardar, responde con el marcaje y no con 500, para que el teléfono no reintente y duplique la marca.
- **Verificación pública** (`/portal/verificar`): el QR de la carta de aviso (art. 162) y del anexo de contrato respondía «Documento no encontrado»; ahora se verifican contra el código guardado. El código de una liquidación escrito sin guiones o con espacios ya no se rechaza.
- **Parte diario**: si se borra del presupuesto una partida que tenía avance, el parte se puede guardar (antes quedaba bloqueado con 409) y la partida no se vuelve a crear como documento vacío. «Cerrar y emitir PDF» guarda antes de cerrar, así se firma lo que se ve. Borrar la fecha o escribir una futura ya no deja la página caída.
- **Adicionales de obra**: sacar de «aprobado» un adicional exige el mismo rol que aprobarlo; el estado se valida y el aprobador se borra al revertir.
- **Crear obras** (`POST /api/projects`): solo los roles que escriben en Proyectos, y con sesión no revocada (antes bastaba con no ser lector).
- **Permisos de lectura**: el radar de precios de compra queda para compras y presupuestos; el seguimiento y el análisis de bases de licitaciones, para el equipo de licitaciones. El puente a n8n rechaza sesiones sin organización (como la anónima del QR).
- **Fechas en PDF**: la fecha de firma y la hora de cierre del parte diario se imprimen en hora de Chile (antes, después de las 21 h salía el día siguiente o el ISO en UTC).
- **Centro de reportes**: «Fuerza laboral (Top 10)» muestra solo personal activo, de mayor a menor sueldo base.

## [Sin publicar] - Obra de ejemplo con un clic y correo de RR.HH. sin trabas (2026-12-30)

- **Obra de ejemplo** (`POST/DELETE/GET /api/projects/ejemplo`): una empresa sin obras la carga desde el Centro de operaciones y ve presupuesto (12 partidas), avance físico y un estado de pago aprobado sin cargar datos. Datos ficticios armados por `armarObraEjemplo` (puro) con la misma función de EDP que usa `crearEdpAction`. Una por empresa, id `obra_ejemplo_{organizationId}` y marca `esEjemplo`; se borra con un clic con todas sus subcolecciones.
- **Aislada**: no ocupa cupo del plan (`proyectoConsumeCupo`), no suma en el Centro de operaciones, el portafolio ni los reportes, no recibe el reporte semanal, y sus estados de pago no se envían, aprueban, facturan ni cobran (no crean cuentas por cobrar ni DTE). La marca sola no basta: exige también el id determinístico, que el navegador no puede crear.
- **Correo de RR.HH. sin razón social ni RUT**: si la empresa todavía no tiene RUT, el Perfil de empresa guarda el correo de RR.HH. y los datos de contacto (con formato validado) y avisa que falta la identificación. Un RUT escrito se sigue validando y un RUT guardado no se puede borrar; el RUT sigue cambiándose solo por `PUT /api/org/rut` (`validacionPerfil.ts`).

## [Sin publicar] - Calma visual en celular y en todo el panel (2026-12-30)

- Barra inferior del celular: marca dónde está la persona (tinta, raya naranja y `aria-current`) e íconos que dicen lo que hacen (casa, casco, menú).
- En pantalla táctil, botones y campos de 44 px como mínimo (antes 24 px).
- Ninguna alarma late ni salta: se quitaron 20 animaciones de parpadeo en avisos rojos y ámbar y los cuadros que saltaban al cargar. Nuevo indicador `alarmasQueLaten` en `npm run coherencia` (= 0).
- Framer Motion respeta «reducir movimiento» del sistema (`MovimientoCalmado`).
- Avisos flotantes: máximo tres, sin fondos saturados y, en el celular, sobre la barra inferior. El texto de los avisos ya no queda negro sobre negro en el tema oscuro.
- Colores fijos fuera de la identidad cambiados por variables: asistencia, directorio de personal, catálogo de recursos y reporte de asistencia (18 colores menos). Las categorías de recursos y el estado «Activo» van neutros.
- Inicio: «Por cobrar» y «Por pagar» van en tinta; el rojo queda para un flujo del mes negativo.

## [Sin publicar] - Correos de seguridad y avisos con el diseño nuevo (2026-12-30)

- **Aviso «¿Fuiste tú?» de inicio de sesión**, con el diseño que pidió el dueño: cuenta, organización, equipo legible («Computador Windows · Chrome»), ubicación aproximada y hora de Chile, botones «Sí, fui yo» / «No fui yo», acciones de seguridad y aviso al administrador. Ya no muestra la IP ni el user-agent crudos.
- **Sin avisos repetidos**: cada navegador lleva la cookie HttpOnly `op_dispositivo` y los equipos conocidos viven en `dispositivos_panel`; solo avisa un inicio de sesión recién hecho (`auth_time` de los últimos 10 minutos), con el correo verificado, como máximo 5 al día por cuenta y uno por inicio de sesión (`avisos_inicio_sesion`, id determinístico). Las renovaciones del token ya no llenan `accesos_panel`. El registro corre después de responder (`after`).
- **«No fui yo»** (`/seguridad/acceso` + `POST /api/auth/no-fui-yo`): enlace firmado (HMAC, 72 h); abrirlo no hace nada; al confirmar, cierra todas las sesiones, reemplaza la contraseña por una aleatoria, manda el correo para crear otra y avisa al administrador (campana y correo). «Avisar al administrador» solo avisa.
- **Plantilla única rediseñada** (`plantillaCorreo.ts`) para todos los correos: insignia, titular, tarjeta de detalle con íconos PNG (`public/marca/correo/`, `scripts/generar-iconos-correo.mjs`), botones de ancho completo, lista de acciones, recuadro de aviso, celular y modo oscuro. Invitaciones y actas de reunión dejan su HTML propio.
- **Verificación de correo y recuperación de contraseña**: correo propio con el diseño nuevo (`/api/auth/verificar-correo`); si el remitente no entrega a todos (remitente de pruebas de Resend o sin clave), lo manda Firebase en vez de perderse.
- **Remitente y respuestas**: `CORREO_RESPONDER_A` (Reply-To), `RESEND_FROM_SEGURIDAD`, el nombre «OBRA PRO» delante de una dirección suelta y texto plano en todos los correos.
- **Sin duplicados en los resúmenes del cron** (vencimientos de RR.HH., plazos legales, cobranza, suscripción): clave de idempotencia por día.
- **Correo y avisos**: el administrador de una empresa ya no ve la configuración interna de la plataforma ni errores crudos del proveedor; eso queda para `OPERADORES_PLATAFORMA`.
- Sin reglas nuevas que desplegar: las colecciones nuevas quedan cerradas por la regla final de `firestore.rules`.

## [Sin publicar] - Procesos coherentes paso a paso (2026-12-30)

- **Avance de partidas:** el primer parte diario suma al avance puesto a mano. Antes una partida en 40 % bajaba a 5 % y el estado de pago cobraba de menos. Lo ya facturado no cambia.
- **Parte diario por rol:** ITO y presupuesto ya pueden abrirlo; antes decía «No se pudo cargar». La asistencia explica que su rol no ve la lista de trabajadores, y quien es de solo lectura no ve botones de guardar. Bodega sigue sin entrar a esta sección, con su aviso.
- **Sueldos por pagar:** la cuenta de una liquidación en borrador se ve como «Borrador» y no se paga hasta emitirla. Pagar en RR.HH. salda la cuenta en Finanzas y al revés; antes quedaba pendiente y se contaba dos veces. El costo de la obra se mantiene igual.
- **Plan contratado:** la nómina proyectada y crear la factura desde un estado de pago ahora verifican que el plan incluya Finanzas.
- **Órdenes de compra recibidas en parte:** no se pueden anular, y la reversa del compromiso devuelve solo el saldo pendiente. Antes, anular una OC de $10 millones con $4 millones recibidos dejaba el comprometido en -$4 millones y mostraba plata disponible que no existía.
- **Contrato y ficha dicen lo mismo:** al quedar vigente un contrato, la ficha toma su tipo, sueldo y fecha de término. Un plazo fijo por vencer ahora avisa; antes no salía ninguna alerta. Firmar en el portal apaga la alerta de contrato sin escriturar. El anexo avisa que la ficha se corrige aparte.
- **Cierre de nómina:** avisa quién terminó en el mes y no tiene su última liquidación; antes esos días no llegaban a Previred ni al Libro de Remuneraciones. **Finiquito masivo:** usa la misma UF que el individual, así el mismo trabajador no sale con dos montos.
- **Finiquitos en Finanzas:** al crear un finiquito, su total queda en Cuentas por pagar y en el flujo de caja. Antes no aparecía en ninguna pantalla de dinero.
- **Plan vencido:** se siguen viendo y descargando liquidaciones, finiquitos, contratos, anexos, cartas de aviso, comprobantes de vacaciones, denuncias Ley Karin y solicitudes de datos personales. Crear o modificar sigue exigiendo el plan.
- **Asistencia para la Dirección del Trabajo:** el libro en XML lleva el RUT de cada trabajador, y el CSV sale en hora de Chile de 24 horas con el código de verificación completo.
- **Roles:** una cuenta antigua sin rol guardado ya no ve botones de administrador que el servidor le negaba. «Emitir DTE» aparece solo para quien puede emitir.
- **Cupo de usuarios:** también se revisa al aceptar la invitación; si no hay lugar, la invitación sigue disponible. **Registro:** los textos dicen lo que pasa de verdad (sin activación automática de módulos, sin cobro automático, plan Empresa con cotización).
- **F29:** con IVA a favor ahora se ve igual lo que hay que pagar (PPM y retenciones), y se avisa el impuesto único retenido a los trabajadores, que no está sumado. En la obra queda como referencia, sin una tasa de PPM inventada y con la tasa de honorarios del año.
- **Costo real de la obra:** la ficha y el CPI ahora suman los subcontratos, servicios y fletes facturados sin orden de compra. Una obra con 45 de materiales y 35 de subcontratos decía 45 % usado; dice 80 %. Sale «Pagado», que siempre marcaba cero.
- **Plan semanal:** «Vincular a tarea del Gantt» ahora muestra las tareas de Programación; antes la lista salía siempre vacía. La ayuda aclara que el avance sale del parte diario.
- **Ficha de obra:** nuevo botón «Editar datos» para corregir nombre, mandante, estado, inicio, plazo, precio del contrato sin IVA y meta de costo. Una obra que venía de una licitación quedaba «Sin fechas» para siempre.
- **Ley Karin:** una denuncia por el canal público también avisa en la campana; antes, si el correo fallaba, la empresa no se enteraba.
- **Licitación ganada:** al crear la obra se avisa que el precio es el estimado por el mandante y dónde poner el de tu oferta.
- **Órdenes de compra en UF o dólares:** el presupuesto ya no las suma como si fueran pesos; dice cuántas quedaron sin contar. La factura en pesos de esas compras ahora sí llega al costo de la obra.

## [Sin publicar] - Normativa: paso a enero 2027 (2026-12-30)

Cifras y normas leídas en su fuente oficial el 30-12-2026 (las URL están junto a cada valor en el código).

- **Enero 2027 no usa valores de diciembre en silencio**: si el 1 de enero aún no está el dato del día, la UTM es la de enero ($73.239, SII) y no la de diciembre; el cron ya no guarda como oficial la UTM o la UF anteriores cuando mindicador.cl va atrasado (pasa al SII); desde las 21:00 del 31 de diciembre «hoy» sigue siendo el 31 en Chile. Las liquidaciones de diciembre dan lo mismo.
- **Valores aún no publicados, con aviso claro**: ingreso mínimo de enero (decreto a más tardar el 15-01-2027; mientras tanto $553.553) y topes imponibles 2027 (mientras tanto 90 y 135,2 UF). El aviso no se apaga si la página de Previred de enero todavía trae el monto de diciembre, y se ve también en Previred / Mutual.
- **Un valor viejo no tapa a uno nuevo**: al cargar el ingreso mínimo o los topes nuevos en el código, la versión de Previred del mes anterior ya no los reemplaza.
- **Historial por período**: UTM de los doce meses de 2026 y tope provisorio de enero 2026 (89,9 y 135,1 UF). Las leyes sociales del APU usan el ingreso mínimo del período.
- **Previred v101 completo desde agosto 2026**: el archivo declara la cotización del empleador de la reforma (0,1 % en el campo 28, expectativa de vida en el 94 y rentabilidad protegida en el 95); ya no hay que declararla aparte. También corrige campos que iban vacíos o mal: tipo de línea, movimiento, tramo, Fonasa (64 y 70), Isapre (80 y 81), Caja de Compensación (83, 84 y 90), ISL (71) y los que no aplican, ahora en 0. El total calza al peso con la liquidación y con la cuenta por pagar.
- **Archivo Previred incompleto, dicho por trabajador**: con licencia médica (falta la RIMA), Isapre, cargas, trabajo pesado o 65 años o más, la pantalla lista qué falta y el archivo se llama `_INCOMPLETO`. Los períodos anteriores a agosto 2026 no cambian.
- **Aviso por correo de valores legales por actualizar**: el cron de parámetros legales avisa el día del cambio y cada lunes hasta que se carguen.
- **Finiquito masivo**: el tope de 90 UF usa la UF del último día del mes anterior al pago (Dirección del Trabajo), igual que el individual; antes usaba la del mes de término.
- **Cobro a organismos públicos**: la carta de reclamo citaba «Ley 21.634, art. 27» y cobraba 1 UF por factura. La ley (19.983, modificada por la 21.131) fija una comisión del 1 % del saldo y 30 días desde la recepción de la factura.
- **Citas corregidas**: pago de cotizaciones, art. 22 de la Ley 17.322 (no el 19); registro de contratos en la DT, art. 9 bis del Código del Trabajo (no la Ley 20.123).
- **Registro de normas**: enlaces, fechas y organismos errados del DS 92, DS 8, DS 66, RIDAA (apuntaba al Código del Trabajo) y Leyes 21.561, 21.719 y 21.735; se agrega la Ley 21.131.
- Los valores de emergencia de UF y UTM (37.900 y 66.000, rotulados «agosto 2026» sin serlo) son ahora los del 31-12-2026.
- **Desde el 15 de enero `npm test` falla a propósito** hasta cargar el ingreso mínimo, los tramos de asignación familiar y los topes de enero.

## [Sin publicar] - Planes con una métrica cada uno (2026-12-30)

- Planes renombrados sin cambiar sus IDs: «Estudio» pasa a Profesional OGUC y «Pro» a Constructora; Enterprise pasa a Empresa. Precios base sin cambio.
- Cada plan muestra una sola métrica y la landing publica adicionales con precio (se contratan con un ejecutivo; el checkout no los cobra).
- Los invitados de solo lectura (ITO, mandante, subcontratista) ya no ocupan cupo de usuarios, y Constructora no tiene tope de usuarios internos.
- Constructora trae 5 obras activas para contratos nuevos; quien ya pagaba Pro conserva proyectos ilimitados (campo `ofertaPlanes` en la suscripción). Detalle en `docs/precios/planes-2026-12-30.md`.

## [Sin publicar] - Cubicación, parte diario y compras en terreno (2026-12-30)

- **Cubicación:** la planilla no se veía y podía congelar la pantalla al cambiar la partida o el nombre. Ahora se ve completa, también en el celular, y deshacer un borrado de filas repone los datos en el total.
- **PDF del parte diario:** muestra la dirección de la obra; antes decía "Sin registro". Los partes ya cerrados no cambian.
- **Parte diario:** al recargar ya no se cuenta dos veces lo avanzado en el día. Si el acumulado supera la cantidad del presupuesto se avisa, sin impedir guardar. Reabrir un parte antiguo conserva a quien ya no está en la obra. "Todos presentes" marca Presente. Las pestañas ya no se enciman en el celular.
- **Compras de la obra:** sale el panel "Requerimientos cubicados", que siempre aparecía vacío.
- **Ficha de obra:** ya no dice "Obra al día" cuando no se pudieron revisar los vencimientos laborales.

## [Sin publicar] - El Parte diario abre con cualquier plan (2026-12-30)

- **Parte diario:** en una empresa cuyo plan no incluye Capital Humano, el parte no abría. Ahora abre: clima, avance, fotos y novedades funcionan, y la pestaña Asistencia explica que la lista de trabajadores viene con ese módulo. Si no hay conexión o falla otra cosa, sigue sin abrirse para no pisar lo guardado.
- **Asistencia guardada:** si la empresa bajó de plan, abrir y volver a guardar el parte conserva la asistencia que ya tenía. Se ve, pero no se edita.
- **Directorio y matriz de asistencia de la obra:** decían "No hay personal" cuando en realidad no se pudo leer la lista. Ahora dicen si falta el módulo o si falló la carga.
- **Charlas y AST:** sin el módulo ya no aparece un error en rojo; se explica y se escriben los nombres a mano.
- El módulo pagado sigue cerrado en el servidor.

## [Sin publicar] - Cifras de obra coherentes entre pantallas (2026-12-30)

- **SPI:** lo planificado se pesa por el monto de cada partida, igual que el avance real (antes por días). Una obra atrasada podía decir 1,25 «Al día»; ahora dice 0,85. Las partidas sin tarea en la Carta Gantt quedan fuera de los dos lados y se informa su monto; sin tareas enlazadas a partidas no hay SPI. Ficha, Ejecución y reporte semanal usan el mismo cálculo y el mismo umbral.
- **Carta Gantt:** al editar una tarea se elige su partida del presupuesto; antes solo quedaba enlazada al importar.
- **CPI y margen:** suman el costo directo de la obra sin partida asignada (p. ej. sueldos), sin gastos generales, y muestran ese monto. Si el rol no puede leer el libro de costos, no se muestra CPI.
- **% de costo de la ficha:** se compara con la meta de costo o, sin meta, con el costo directo de las partidas; ya no con el precio de venta.
- **Reporte semanal:** las partidas atrasadas se miden en días hábiles, igual que la Carta Gantt; antes subestimaba el atraso.
- **Cotizaciones:** un proveedor sin evaluación dice "Sin calificar", no "3.0 / 5".
- **Inicio:** la tarjeta de personal dice "Marcaron asistencia hoy", que es lo que cuenta.
- **Modo oscuro:** la Carta Gantt y la planilla de Cubicación usan los colores de la app.
- **Cuentas por cobrar:** el total es lo exigible hoy; la retención de garantía va aparte. Calza con Flujo de caja. Cada estado de pago muestra la obra y su mandante.
- **«En obra hoy»** cuenta el marcaje o el parte diario del día.
- **Presupuesto:** se puede corregir la cantidad de una partida con APU (no bajo lo ya cobrado); el avance se recalcula. Los montos sobre $100.000 millones ya no se enciman.
- **Correo de «nuevo inicio de sesión»:** uno por equipo nuevo, no dos.
- **Menores:** período de la liquidación sin desfase, campo Sexo legible, textos grises sobre fondo oscuro o gris, íconos de la Carta Gantt (`data:` solo en `font-src`).

## [Sin publicar] - Portada con pantallas reales y Gantt más legible (2026-12-29)

- **Portada:** muestra la Gantt, el control de costos y el portal con capturas reales de una obra de ejemplo, siempre rotuladas. Salen la ficha de texto, la franja de módulos y la sección de acceso anticipado, que repetían lo mismo; el aviso de acceso anticipado queda en el cierre.
- **Gantt:** se abre en la escala que deja ver la obra completa (días, semanas o meses) y se puede cambiar. En semanas y meses el nombre va al lado de la barra. Las tareas no críticas van en gris, no en azul. Arrastrar sigue avanzando de a un día.
- **Indicadores:** una cifra grande ya no se parte en dos líneas.
- **Presupuesto:** la tarjeta "Desviación" mostraba en realidad lo que queda por gastar; ahora se llama "Saldo por gastar". La desviación proyectada sigue en Análisis.
- **Celular:** las etiquetas de estado ya no se cortan a mitad de palabra en las tablas.

## [Sin publicar] - Diseño nuevo: esquinas suaves y tipografía limpia (2026-12-29)

- El dueño pidió dejar el estilo cuadrado. Tarjetas, botones, campos, ventanas, portal y portada pasan a esquinas suaves, borde fino y sombra apenas perceptible. El naranja sigue siendo el único acento.
- Los rótulos dejan las mayúsculas espaciadas y suben a 12 px como mínimo. Las cifras usan Inter con ancho fijo.
- La forma se decide en un solo lugar (`globals.css`), sin tocar pantalla por pantalla.

## [Sin publicar] - Calidad, prevención y "Por resolver hoy" (2026-12-29)

- Calidad: registro de camiones de hormigón con sus probetas y fechas de ensayo, y protocolos de inspección por partida. Prevención: charlas y AST. Todo se puede registrar sin señal.
- Inicio: "Por resolver hoy" reúne cobros vencidos, compras por aprobar, stock crítico, plazos de RR.HH. y probetas. Lee menos: cada 5 minutos y solo con la pestaña a la vista.
- Permisos: certificados de instalaciones (TE1, TC6 y otros) con vencimiento. Maquinaria: propia o arrendada.
- El DS N°40 figuraba como vigente en dos textos: lo reemplazó el DS N°44.

## [Sin publicar] - Cuentas antiguas: el rol se renueva solo al entrar (2026-12-28)

- **Dueños sin permisos en su propia empresa:** las cuentas creadas antes de los roles por módulo nunca recibían su rol, y se les negaba nómina, finanzas y CRM. Con el control de APU publicado este mismo día, tampoco podían editar APU. Ahora se corrige solo al entrar.

## [Sin publicar] - Bloqueo de sesión por inactividad (2026-12-30)

- **En computador:** tras 30 minutos sin uso, y como máximo cada 12 horas, el panel se bloquea completo y pide la contraseña de la misma cuenta. No cierra la sesión ni borra lo pendiente de sincronizar. En celular no se aplica: en obra sin señal no se podría abrir.
- **Cuentas que entran con Google:** el bloqueo se activa recién cuando crean su contraseña en Mi perfil o en Configuración → Seguridad.

## [Sin publicar] - Registro: cuidar los datos de quien ya tiene cuenta (2026-12-28)

- **Registros de terreno:** unirse a otra empresa, o usar otra cuenta desde la invitación, espera a que se envíe lo pendiente. Antes se podía perder.
- **Corte de conexión:** si no se pudo leer la cuenta, el inicio ofrece reintentar en vez de invitar a crear otra empresa.

## [Sin publicar] - Portal del trabajador y RR.HH. (2026-12-29)

- "Crear mi PIN" no hacía nada en el portal: ahora se puede crear y firmar.
- Las marcas sin señal que se rechazan quedan a la vista con su motivo. La liquidación del portal muestra bonos y descuentos y suma el total. Cambiar la clave pide la actual.
- Con el contrato terminado se conservan los documentos, pero no se marca ni se piden vacaciones. Un recontratado recupera su portal en la ficha nueva.
- Las vacaciones pedidas avisan en la campana. Se avisa el RUT repetido, la dirección del portal se copia, y los documentos imprimen el RUT real.

## [Sin publicar] - Registro sin callejones: invitaciones con correo y clave (2026-12-28)

- **Invitaciones:** aceptar una invitación ya no exige cuenta de Google. Se puede entrar o crear la cuenta con correo y contraseña, pedir otro correo de confirmación y cambiar de cuenta.
- **Razón social:** la que se escribe al registrarse queda guardada en la ficha de la empresa. Las empresas ya creadas deben completarla en Empresa.
- **Sin empresa:** quien dejó el registro a medias ahora puede retomarlo desde el inicio.

## [Sin publicar] - APU y órdenes de compra: escribir exige el rol (2026-12-28)

- **Antes bastaba ser editor de la empresa:** un bodeguero podía cambiar los APU, o alguien de RR.HH. crear órdenes de compra, sin pasar por la pantalla. Ahora las reglas de Firestore y `/api/apus` piden los mismos roles que ya ven esas pantallas. Leer no cambia.
- **Falta un paso manual:** las reglas rigen recién cuando se despliega `firestore.rules`.

## [Sin publicar] - Varias empresas por cuenta: el cambio de empresa se guarda (2026-12-28)

- **El selector de empresas funciona:** al elegir otra, la página recargaba y volvía a la anterior. Ahora la elección queda guardada, tras comprobar en el servidor que la persona pertenece a esa empresa.
- **El rol es el de cada empresa:** el rol de una ya no se aplica en otra (sesión, lista de equipo, cambio de rol y correos de administración).
- **Salir de una empresa no afecta a las otras:** quitar a alguien, o cambiarle el rol, ya no lo saca de la empresa donde está trabajando. Sí debe volver a iniciar sesión.
- **Sin pérdida de datos de terreno:** no se puede cambiar de empresa con registros sin sincronizar.

## [Sin publicar] - Un registro incompleto ya no tumba la pantalla (2026-12-28)

- Recorrido de 149 pantallas con datos de prueba, en computador y celular. Los buscadores toleran campos ausentes (`contieneTexto`), igual que el auditor del presupuesto, maquinaria y el constructor de APU.
- **APU y leyes sociales:** un APU nuevo parte con el valor por defecto (antes 0 %, mano de obra sin leyes sociales), cambiar el porcentaje recalcula filas y total, y se avisa si queda en 0 %. Los APU ya guardados en 0 % no se modifican solos: hay que revisarlos.
- "Nuevo Proyecto" aparece solo para quien puede crear obras; el copiloto sin clave y el mapa explican el problema en palabras simples.

## [Sin publicar] - Empresas nuevas y planes (2026-12-29)

- El tope del plan se avisa antes de llenar el formulario. El registro recomienda un plan que sí trae lo que la empresa necesita y permite empezar gratis.
- Un RUT repetido al registrarse ya no salta a crear la empresa sin RUT.

## [Sin publicar] - Crear cuenta desde la portada (2026-12-29)

- "Crear cuenta gratis" es el botón principal del primer pantallazo, la barra y el menú del celular; la demo queda como segunda opción. Los enlaces con aspecto de botón ya no quedan con letra negra sobre negro.

## [Sin publicar] - El panel lateral funciona completo (2026-12-28)

- Con el panel angosto (siempre dentro de una obra) cada sección abre sus destinos en un menú al costado; antes no hacía nada. El menú de la cuenta trae cerrar sesión y tema, y en celular ya no se abre detrás del cajón.
- "PRO" y el aviso de plan aparecen solo si el plan no incluye el módulo. Un APU se abre desde Precios Unitarios; Oportunidades, Propuestas y Cubicaciones quedan enlazadas. Panel y buscador usan los mismos nombres.

## [Sin publicar] - El vínculo del teléfono con el trabajador vence a las 16 horas (2026-12-27)

- **Marcaje por QR (`src/lib/auth/vinculoQr.ts`):** hasta ahora, una vez que un trabajador escribía su PIN, ese teléfono quedaba atado a él sin plazo: un teléfono prestado o perdido seguía marcando a su nombre y uno compartido quedaba para el primero que lo usó. Ahora el vínculo vence a las 16 horas (una jornada larga con colación); al día siguiente el teléfono pide el PIN de nuevo. Los vínculos antiguos sin fecha se tratan como vencidos (piden el PIN una sola vez). La pantalla ya muestra siempre el campo del PIN y el mensaje real del servidor, así que no cambia el flujo. Las 16 horas son un criterio de producto, no un plazo legal; se cambian en `VIGENCIA_VINCULO_MS`.
- **Pruebas:** `src/lib/auth/__tests__/vinculoQr.test.ts` (7), con el borde exacto de la vigencia, documentos sin fecha y sesión libre.

## [Sin publicar] - Desbloqueo de PIN de firma por RR.HH., con bitácora (2026-12-27)

- **`POST /api/rrhh/trabajadores/[id]/desbloquear-pin`:** el contador de intentos del PIN es compartido entre el marcaje por QR y la firma de documentos, así que quien conoce el RUT de un compañero podía mantenerlo bloqueado sin que nadie en la empresa pudiera levantarlo. Ahora los roles de nómina (SUPER_ADMIN, ADMIN, RRHH, CONTADOR) con el módulo RRHH contratado pueden desbloquearlo. Solo pone en cero los dos contadores (no toca ni muestra el PIN, el hash ni la sal), responde 404 igual si el trabajador no existe o es de otra organización, y deja constancia en la bitácora (`trabajador` / `pin_desbloqueado`: quién, rol, IP) ANTES de desbloquear: si la bitácora falla, no desbloquea.
- **Ficha del trabajador:** botón «Desbloquear PIN de firma» en la tarjeta del Portal del Trabajador (`PortalAccesoCard`).
- **Pruebas:** 11 nuevas en la ruta (roles, módulo, tope, aislamiento entre organizaciones, orden bitácora → escritura, error sin filtrar). Se comprobó rompiendo a propósito el aislamiento y el orden: las pruebas fallan.
- **Reglas de Firestore (`firestore.rules`) — HAY QUE DESPLEGARLAS:** `pinIntentosFallidos`, `pinBloqueadoHasta` y `pinUltimoIntentoFallido` pasan a `camposPortalTrabajador()`: un rol de nómina ya no puede ponerlos en cero (ni fijarlos) desde el navegador saltándose la bitácora; solo el servidor los escribe. Pruebas de ataque nuevas en `firestore.rules.ataques.test.ts` (fallan con la regla anterior). Reglas: 2.095 pruebas en verde. **Desplegar con `desplegar-reglas-firestore.bat`; no se desplegó.**
- **Freno por trabajador:** máximo 3 desbloqueos por trabajador al día (además del tope por usuario), para que nadie pueda repetir «4 intentos, desbloquear, 4 más»; el botón se muestra siempre (el PIN sirve también para marcar por QR y sobrevive a revocar el portal).
- **Sigue pendiente (requiere decisión del dueño o despliegue de reglas):** el hash y la sal del PIN llegan al navegador de nómina con la ficha (sacarlos a una colección solo servidor, lo que cierra también lo anterior); la lectura de `audit_log` es más amplia que nómina y algunas entradas llevan el RUT; no hay plazo de retención de `audit_log` (verificar con la Ley 21.719); App Check o `custom token` para el login del portal; política del GPS.

## [Sin publicar] - Carta Gantt en días hábiles (2026-12-29)

- Fechas, holguras y ruta crítica salen de un solo cálculo con días hábiles y feriados de Chile. Dependencias FC, CC, FF y CF con desfase, hitos, línea base y exportación a XML de Project.
- Sin duraciones inventadas: lo supuesto se marca. Agregar, borrar y enlazar tareas se guarda. Feriados 2027 corregidos (21-jun y 17-sep).

## [Sin publicar] - PIN de firma que bloquea de verdad, topes en el marcaje por QR y accesibilidad de esa pantalla (2026-12-27)

- **Bloqueo del PIN (`src/lib/auth/pinFirma.ts`):** tras vencer un bloqueo, cada fallo reiniciaba el contador en 1 y nunca se limpiaba `pinBloqueadoHasta`, así que el PIN no volvía a bloquearse; además la lectura y la escritura del contador eran separadas y los intentos simultáneos no bloqueaban. Ahora leer, comparar y contar van en una transacción, el bloqueo vencido se limpia y, si no se puede leer o escribir, responde 503 (falla cerrada). El mensaje de bloqueo ya no promete un desbloqueo por RR.HH. que no existe. Pruebas nuevas en `src/lib/auth/__tests__/pinFirma.test.ts` (14; contra el código anterior fallaban 5).
- **Marcaje por QR (`/api/asistencia/marcar`):** tope de intentos de PIN por IP (60/min) y por trabajador (10/min), antes de calcular scrypt; el QR rechaza con 404 las fichas `inactivo`, `finiquitado` y `suspendido`.
- **Cambio de PIN (`/api/portal/perfil/pin`):** un 503 al verificar el PIN actual ya no se informa como «Tu PIN actual no coincide».
- **Pantalla pública de marcaje (`src/app/marca-asistencia/[token]`):** el tipo de marcaje expone su selección (`aria-pressed` y un ícono, no solo color), los errores y estados se anuncian (`role="alert"`/`status`, `aria-invalid`, `aria-describedby`), vuelve el foco visible, las etiquetas quedan asociadas a sus campos y el RUT admite la K en el teclado. Los errores del servidor (PIN incorrecto, bloqueado, demasiados intentos) se muestran en vez de «Toca Marcar nuevamente».
- **Pendiente conocido (no incluido):** RR.HH. no tiene cómo desbloquear un PIN (el contador compartido permite sostener un bloqueo a quien tenga el QR y el RUT de un compañero); el hash del PIN sigue en la ficha `trabajadores` que lee nómina; los topes del login del portal se pueden rodear llamando directo a Firebase (evaluar App Check); el vínculo de sesión del QR no vence; el GPS lo declara el cliente.

## [Sin publicar] - APU: leyes sociales una sola vez y con respaldo legal (2026-12-29)

- Un APU creado con el asistente cobraba las leyes sociales dos veces al reutilizarlo. Se corrige al recalcular y se avisa en pantalla.
- Calculadora del mínimo legal con su artículo de ley. Se retiraron del sistema y del PDF los porcentajes atribuidos a CChC, ONDAC y MINVU sin respaldo.

## [Sin publicar] - Corrección de hooks React 19 y limpieza de ESLint (2026-12-08)

- **React 19 (`react-hooks/static-components` 41 → 0):** se extrajeron `SectionTitle` y `Label` a nivel de módulo en `src/app/dashboard/rrhh/trabajadores/nuevo/page.tsx` para evitar el desmontaje y remontaje de encabezados y etiquetas en cada tecla.
- **Variables sin usar (`@typescript-eslint/no-unused-vars` 3 → 0):** se conectó `<ModalConciliacion>` con `confirmarConciliacion` en `src/app/dashboard/finanzas/tesoreria/page.tsx` (antes la conciliación CSV calculaba coincidencias sin mostrar el modal) y se eliminó la desestructuración con variable sin uso en `FiniquitoMasivoModal.tsx`.
- **Hooks y compilador React 19:** `react-hooks/exhaustive-deps` 11 → 0, `react-hooks/immutability` 3 → 0 (`ProjectPickerModal`, `useEstadoHerramienta`, `useSincronizadorOffline`), `react-hooks/preserve-manual-memoization` 4 → 1 (`mantenciones`, `facturacion`, `CivilCalculator`) y `react-hooks/set-state-in-effect` 135 → 87 (-48 casos mecánicos pasados a estado derivado, `claveCarga` con cancelación o `useSyncExternalStore` en `ThemeToggle`), sin agregar `eslint-disable` (`eslintDisable` se mantiene en 52).
- **Verificación:** `tsc --noEmit -p tsconfig.verificar.json` 0 errores, `npm run lint` 0 errores (212 → 103 avisos, -51,4 %), `node scripts/coherencia.mjs` 0 regresiones, `vitest` 20/20 archivos (283/283 pruebas en verde).

## [Sin publicar] - Auditoría de Server Actions y suite E2E emulador (6 flujos) (2026-12-08)

- **Seguridad en Server Actions (`src/app/actions/`):**
  - Se rechazaron cuentas del Portal del Trabajador (`portal: true`) en todas las Server Actions de staff (`asistenciaActions`, `cphsActions`, `historicoLicitaciones`, `leyKarinActions`, `licitaciones`, `licitacionesSeguimiento`, `onboardingActions`, `profileActions` y `trazabilidadPreciosActions`).
  - Se bloqueó el rol `lector` en escrituras pendientes: `sincronizarMercadoPublico`, `ingestarHistoricoMercado`, `generarFacturaDesdeEdpAction`, `devolverRetencionEdpAction`, `updateEstadoDenunciaAction`, `registrarCambioPrecioAction`, `crearAdicionalAction` y `cambiarEstadoAdicionalAction`.
  - `registrarCambioPrecioAction` y `obtenerHistorialPreciosAction` ahora exigen roles de presupuesto/obra (excluyendo `CLIENTE`/`SUBCONTRATISTA`); `saveActaPDFAction` exige URL `https://` y hash no vacío; `updateEstadoDenunciaAction` acota `medidasResguardo` a 4000 caracteres.
  - Se verificó que ninguna Server Action devuelva `e.message` crudo al navegador y se agregaron 10 pruebas unitarias en `src/app/actions/__tests__/auditoriaSeguridad.test.ts`.
- **Suite E2E en emulador (`e2e/emulador/flujos-criticos.spec.ts`, `e2e/auditoria/scripts/sembrar-flujos-e2e.mjs`):** ampliada de 3 a 6 flujos críticos (100 % en emulador): (4) alta de trabajador RRHH con RUT válido único y verificación en directorio, (5) confirmación destructiva en DOM con `B2BConfirmModal` sin `window.confirm` (Cancelar no borra, Eliminar sí borra) en documentación de obra, y (6) flujos públicos en 320 px (`/portal` validando RUT inválido en español y `/denuncia-karin` sin desbordes horizontales).
- Verificación: `tsc --noEmit -p tsconfig.verificar.json` 0 errores, `npm run lint` 0 errores, `node scripts/coherencia.mjs` 0 regresiones, `vitest run src/app/actions` 85/85 pruebas verdes.

## [Sin publicar] - Encabezados canónicos, cero marcadores demo y capa PDF de APU (2026-12-08)

- **Cero marcadores demo en dashboard (`pantallasConMarcadoresDemo` 1 → 0):** en `src/app/dashboard/abastecimiento/cotizaciones/page.tsx` se alineó la columna y ayuda de ítem sin ofertar («No disp.» / «no disponible») a «Sin cotizar», consistente con el resto de la pantalla.
- **Capa PDF desacoplada (`importacionesJsPdfFueraCapaPdf` 3 → 2):** se extrajo la generación jsPDF de `src/app/dashboard/proyectos/[id]/presupuesto/apu/page.tsx` al servicio dedicado `src/lib/services/pdf/apuResumenPdfService.ts` (con pruebas unitarias en `apuResumenPdfService.test.ts`), eliminando la última importación directa de `jspdf` desde una página UI y usando `formatCLP` y tokens de `src/lib/pdf/marca/tokens.ts`.
- **Encabezados canónicos (`paginasDashboardSinEncabezado` 24 → 19):** se auditaron las 24 rutas pendientes (17 ya delegaban en componentes con `EncabezadoPagina`, 2 delegan en vistas con tokens hex reservados). Se migraron las 5 rutas reales sin encabezado canónico: `presupuesto/apu` (migrado a `BackLink` + `EncabezadoPagina`), `cubicacion` (`EncabezadoPagina`), `dashboard/presupuestos` + `EstudioEjecucionModule` (sin duplicar `<h1>`), `finanzas/f29` + `F29ConsolidadoView` (sin duplicar `<h1>`) y `presupuesto/itemizado` (convertida a redirección de servidor `redirect()`).
- Verificación: `node scripts/coherencia.mjs` 0 regresiones, `tsc --noEmit -p tsconfig.verificar.json` 0 errores, `npm run lint` 0 errores (212 avisos), `vitest` 5/5 archivos (60/60 pruebas verdes).

## [Sin publicar] - Migración de colores hex fijos a tokens CSS (2026-12-08)

- **Tokens CSS sin hex (`coloresHexEnTsx` 338 → 72, -78,7 %):** se migraron los 12 archivos UI con más colores hex fijos a variables semánticas del tema (`var(--bg-*)`, `var(--text-*)`, `var(--border-*)`, `var(--primary)`, `var(--accent)`, `var(--status-*)`, `var(--ink)`) y mezclas `color-mix(in srgb, var(--...) X%, transparent)`, garantizando contraste WCAG AA en modo claro (`obrapro-canvas`) y oscuro (`graphite`), sin agregar `rounded*`, `transition-all` ni colores Tailwind estáticos: `marca-asistencia/[token]/page.tsx` (73 → 0), `BaseElements.tsx` (54 → 0), `TabReporteGlobal.tsx` (21 → 0), `PlanillaTecnica.tsx` (17 → 0), `ClimaTab.tsx` (15 → 0), `SubcontratosView.tsx` (15 → 0), `unirse/page.tsx` (14 → 0), `integraciones/page.tsx` (12 → 0), `ejecucion/page.tsx` (12 → 0), `MatrizAsistenciaView.tsx` (12 → 0), `roles-rbac/page.tsx` (11 → 0) e `IperTab.tsx` (10 → 0).
- Verificación: `node scripts/coherencia.mjs` 0 regresiones (`coloresHexEnTsx` 338 → 72, `coloresTailwindEstaticos: 0`, `clasesRounded` 1077 → 1076, `tarjetasAMano` 274 → 273), `tsc --noEmit -p tsconfig.verificar.json` 0 errores, `npm run lint` 0 errores (212 avisos), `vitest` 7/7 archivos (44/44 pruebas verdes).

## [Sin publicar] - Parche Zod 4.6.7 y limpieza de lint tanda 2 (2026-12-07)

- **Seguridad (`zod` `4.4.3` → `4.6.7`):** actualizado `zod` directo (`^4.6.7`) para cerrar la vulnerabilidad alta `GHSA-mrhx-c7xc-m3w5` en `node_modules/zod` sin cambios mayores en Next/React/Firebase/Tailwind (`gemini.test.ts` 24/24 y `asistentes` 160/160 en verde; `next build` completo en verde). El conteo global de `npm audit` se mantiene en 49 (3 críticas, 21 altas, 25 moderadas; 33 en producción) porque `@langchain/*` 0.3.x y `chromium-bidi` (dev) aún anidan copias internas de `zod` 3.x.
- **Limpieza de avisos ESLint (-53,5 %):** bajaron de 458 a 213 avisos (0 errores) sin alterar lógica ni pruebas: `@typescript-eslint/no-explicit-any` 169 → 1 (-168, quedando solo el archivo excluido en paralelo), `@typescript-eslint/no-unused-vars` 78 → 3 (-75) y `@typescript-eslint/no-unused-expressions` 2 → 0 (-2).
- **Coherencia:** 0 regresiones; `anyExplicitos` bajó de 127 a 6 (-95,3 %) y `clasesRounded` de 1079 a 1077.
- Verificación: `tsc --noEmit -p tsconfig.verificar.json` 0 errores, `npm run lint` 0 errores (213 avisos), `node scripts/coherencia.mjs` 0 regresiones, `vitest` 100 % en verde sobre todo lo modificado y `next build` completo en verde.

## [Sin publicar] - Higiene CSS y transiciones específicas (2026-12-07)

- **Coherencia CSS (`transitionAll` 172 → 40):** se reemplazaron 132 usos de `transition-all` en 65 archivos `.tsx` (páginas del dashboard, onboarding, unirse y componentes compartidos) por transiciones específicas de Tailwind v4 (`transition-colors` 88, `transition-opacity` 19, `transition-transform` 15, `transition-[width]` 8, `transition-[opacity,transform]` 2), sin cambiar lógica ni layout. Los 40 usos restantes corresponden únicamente a 5 archivos reservados para trabajo en paralelo (`TrabajadorFormDrawer.tsx`, `FiniquitoFormModal.tsx`, `FiniquitoMasivoModal.tsx`, `ContratoFormModal.tsx` y `perfil/page.tsx`).
- Verificación: `node scripts/coherencia.mjs` 0 regresiones (`transitionAll` 172 → 40), `tsc --noEmit -p tsconfig.verificar.json` 0 errores, `npm run lint` 0 errores (458 avisos), `vitest` 20/20 archivos (137/137 pruebas verdes).

## [Sin publicar] - Arquitectura sin Firestore en UI (2026-12-07)

- **Capas UI sin `firebase/firestore` (`importacionesFirestoreEnUi` 10 → 0):** se eliminaron las 10 importaciones directas de `firebase/firestore` que quedaban en archivos `.tsx` (`perfil/page`, `rrhh/asistencia/page`, `rrhh/cphs/page`, `rrhh/trabajadores/nuevo/page`, `DirectorioPersonalView`, `EstadosPagoView`, `ContratoFormModal`, `FiniquitoFormModal`, `FiniquitoMasivoModal` y `TrabajadorFormDrawer`), conservando intactos el comportamiento y los tipos estrictos.
- **Nuevas piezas de capa de datos y utilidades:** `PerfilUsuarioRepository` + `perfilUsuarioService` para lectura y guardado de `usuarios/{uid}` desde la pantalla de perfil, y `src/lib/utils/firestoreTimestamp.ts` (`TimestampLike`, `timestampDesdeFecha`, `timestampAhora`, `timestampADate`) para desacoplar fechas de `firebase/firestore` en la UI.
- **Baseline de coherencia y pruebas:** `coherencia.base.json` actualizado con `importacionesFirestoreEnUi: 0` y 7 pruebas unitarias nuevas en `firestoreTimestamp.test.ts` y `perfilUsuarioService.test.ts`.
- Verificación: `tsc --noEmit -p tsconfig.verificar.json` 0 errores, `npm run lint` 0 errores (458 avisos, sin avisos nuevos), `node scripts/coherencia.mjs` 0 regresiones (`importacionesFirestoreEnUi: 0`), `vitest` 46/46 en pruebas relacionadas y `coherencia.test.mjs`.

## [Sin publicar] - Pruebas API de asistentes (Lookahead y Reuniones) (2026-12-06)

- **Asistentes (Reuniones):** `POST /api/asistentes/reuniones/[reunionId]/transcripcion` ahora responde 400 (`solicitud_invalida`) ante un cuerpo `multipart/form-data` malformado en lugar de lanzar 500.
- **Pruebas de rutas API:** cobertura completa de las 3 rutas de Lookahead (`lookahead`, `snapshot`, `tarjetas`) y las 13 rutas de Reuniones (`reuniones`, `[reunionId]`, `estado`, `agenda`, `transcripcion`, `acta`, `acta/generar`, `correo`, `correo/enviar`, `pdf`, `ppc`, `compromisos`, `compromisos/[compromisoId]`): 37 pruebas nuevas cubriendo 401 sin sesión, 402 plan sin IA, 403 roles, 400 entrada/JSON malformado, aislamiento multi-tenant y flujos completos sobre `dbMemoria` (con soporte `create`).
- Verificación: `tsc --noEmit -p tsconfig.verificar.json` 0 errores, `npm run lint` 0 errores, `node scripts/coherencia.mjs` sin regresiones, vitest 37/37 verdes en `lookahead` y `reuniones`.

## [Sin publicar] - Grillas adaptables 320 px (2026-12-06)

- **Diseño adaptable desde 320 px:** `cuadriculasSinColapsoMovil` bajó de 31 a 2 (se mantienen solo el calendario mensual de 7 días —con celdas compactas en móvil— y el teclado numérico PIN de 3 columnas). Se agregó colapso móvil en tablas de presupuesto maestro, análisis Pareto, portafolio, RR.HH. (certificados, cumpleaños, vacaciones, vencimientos, hub), ficha de obra, asistentes (contratos, expediente, lookahead), parte diario, memoria/circuitos eléctricos y accesos del portal del trabajador, manteniendo intacto el diseño de escritorio.

## [Sin publicar] - Calidad Gemini/Zod y sombras arbitrarias (2026-12-06)

- **IA (`gemini.ts`):** `esquemaGeminiDesdeZod` y `normalizarEsquemaGemini` ahora soportan campos `nullable` tanto en formato `anyOf: [T, { type: "null" }]` (Zod 4.4) como en formato `type: [T, "null"]` (Zod 4.6+), incluyendo objetos anidados, arreglos, enums y uniones multi-tipo; pruebas unitarias ampliadas en `gemini.test.ts`.
- **Coherencia visual (`sombrasArbitrarias` 11 → 0):** se eliminaron las 11 sombras decorativas arbitrarias (`shadow-[...]`) en 9 vistas/componentes (`configuracion/equipo`, `crm/pipeline`, `finanzas/facturacion`, `finanzas/presupuestos`, `proyectos/[id]/abastecimiento/aprobaciones`, `proyectos/[id]/finanzas`, `rrhh/previred-mutual`, `APUCanvas`, `DataBridgeButton`), reemplazándolas por bordes del sistema (`border-[var(--border-default)]`).

## [Sin publicar] - Dependencias seguras y limpieza de lint (2026-12-06)

- **Dependencias (`npm audit fix` sin `--force`):** bajaron las alertas de seguridad de 80 (6 críticas, 34 altas, 37 moderadas, 3 bajas) a 49 (3 críticas, 21 altas, 25 moderadas, 0 bajas) actualizando solo `package-lock.json` sin cambios mayores en `package.json` (Next, React, Firebase y Tailwind intactos). Se mantuvo `zod` en `4.4.3` porque `4.6.7` cambia el formato JSON Schema de campos `nullable` y rompe `esquemaGeminiDesdeZod`.
- **Limpieza de avisos ESLint (-44 %):** bajaron de 821 a 458 avisos (0 errores) sin alterar lógica ni pruebas: `@typescript-eslint/no-unused-vars` 356 → 78 (-278), `@typescript-eslint/no-explicit-any` 248 → 169 (-79), directivas `eslint-disable` sin usar 4 → 0, `react/no-unescaped-entities` 1 → 0 y `no-unused-expressions` 3 → 2.
- **Coherencia:** 0 regresiones; bajaron `anyExplicitos` (163 → 127), `eslintDisable` (58 → 55) e `importacionesFirestoreEnUi` (11 → 10).
- Verificación: `tsc --noEmit -p tsconfig.verificar.json` 0 errores, `npm run lint` 0 errores (458 avisos), `node scripts/coherencia.mjs` 0 regresiones, `vitest` y `next build` en verde.
- Pendiente de decisión del dueño: actualizaciones mayores de seguridad (`jspdf` 3→4, `langchain` 0.3→1.x, `firebase-admin` 13→14, `exceljs`, `glob`, `vitest` 3→5, `vite` 5→8, `puppeteer` 24→26), reemplazo de `xlsx` (sin parche oficial) y adaptar `esquemaGeminiDesdeZod` para subir `zod` a `4.6.7+`.

## [Sin publicar] - Confirmaciones destructivas con B2BConfirmModal y pruebas DOM (2026-12-06)

- **Diálogo de confirmación canónico (`B2BConfirmModal`):** nuevo componente sobre `B2BModal` y `B2BButton` (variantes `peligro`/`primary`, cancelar en `outline`, estado `cargando` que bloquea doble clic y cierre accidental, foco y tecla Escape).
- **Migración completa de `window.confirm` / `confirm` en la interfaz (14 confirmaciones en 12 pantallas/componentes):** sesiones activas, documentación del proyecto, notas de crédito/débito, facturación, órdenes de compra (lista y detalle), proveedores, subcontratos, cotizaciones, pie de presupuesto, memoria de gas y memoria sanitaria.
- **Documentación del proyecto:** al llegar los documentos de la suscripción se cancela el temporizador de carga inicial para evitar que la lista vuelva al estado «Cargando documentos».
- **Pruebas DOM nuevas:** `B2BConfirmModal.test.tsx`, `ActiveSessionsPanel.test.tsx` y `confirmacion.dom.test.tsx` verifican apertura en DOM sin `window.confirm`, cancelación sin efectos, confirmación efectiva y bloqueo por `cargando`.

## [Sin publicar] - Auditoría visual/DOM y flujos E2E en emulador (2026-12-06)

- **Áreas táctiles en móvil (`globals.css`, `B2BButton.tsx`, `Sidebar.tsx`, `ley-karin/page.tsx`):** se envolvió el piso `@media (pointer: coarse)` en `@layer base` para que deje de aplastar utilidades `min-h-10`/`min-h-11` de Tailwind v4 a 24 px; `B2BButton` (`md`/`icono`), pestañas de Ley Karin y botones de cerrar/tema/salir del menú lateral alcanzan 44 px en pantallas táctiles.
- **Accesibilidad y contraste (`Sidebar.tsx`, `CookieNotice.tsx`):** foco visible por teclado en todos los enlaces y acordeones del menú lateral, `aria-label` en botones de ícono del pie del menú, y reemplazo del botón naranja del aviso de cookies por `B2BButton` con contraste AA y esquinas rectas.
- **Estabilidad en Presupuesto Maestro (`PanelPresupuestoMaestro.tsx`):** resguardo numérico en el total de partidas (`Number(p.cantidad) || 0`) para evitar `NaN` y error de cierre financiero si una partida viene incompleta.
- **Pruebas E2E en emulador (`e2e/emulador/flujos-criticos.spec.ts`, `e2e/auditoria/scripts/sembrar-flujos-e2e.mjs`, `playwright.config.ts`):** proyecto Playwright `emulador` (sin datos reales) con 3 flujos críticos en verde: inicio de sesión y creación de obra, emisión de estado de pago en borrador y marcaje de asistencia por QR con RUT y PIN.

## [Sin publicar] - Pruebas de rutas API sin cobertura y cierre de fugas (2026-12-06)

- **Seguridad multi-tenant (`/api/copiloto`):** cuando el proyecto no existe o pertenece a otra organización, la ruta ahora corta y responde 404 antes de leer `partes_diarios` o `estados_de_pago` (antes tragaba el error y continuaba leyendo esas subcolecciones sin filtro de organización). También responde 400 ante cuerpo JSON `null` o arreglo.
- **Validación (`/api/academia/upload`):** cuerpo no multipart/form-data o campo `file` que no es un archivo ahora responden 400 (antes 500 o 415).
- **Cobertura de rutas API (+87 pruebas en 14 archivos):** `copiloto`, `ai`, `ia/sugerir-partidas`, `academia/rag`, `academia/upload`, `geocode`, `integraciones/openweather`, `mercadopublico`, `memorias/gas`, `memorias/sanitario`, `memorias/termico`, `dev/seed-rrhh`, `proyectos/[id]/partes-diarios/[fecha]` y `proyectos/[id]/partes-diarios/[fecha]/pdf` (comprobando 401, roles/planes, 400, camino feliz y aislamiento multi-tenant; `asistentes/cuota`, `leads` y `cron/reporte-semanal` ya contaban con pruebas).

## [Sin publicar] - Parte 41 · Pruebas de rutas API, acciones de bodega y pendientes seguros (2026-12-06)

- **Pruebas de rutas API (+78 pruebas en 12 rutas):** cobertura de autenticación, roles, validación de JSON, aislamiento entre organizaciones y errores sin fugas en `org/invitations`, `org/invitations/revoke`, `org/invite/preview`, `org/remove`, `projects`, `apus`, `resources`, `webhooks/n8n` y 4 rutas de `proyectos/[id]/partes-diarios` (historial, consolidado PDF, anotaciones y cierre).
- **Correcciones mínimas detectadas por pruebas:** `POST /api/projects` ahora rechaza cuentas del portal del trabajador (403); `POST /api/org/invitations` responde 400 (en vez de 500) ante body no JSON.
- **Bodega (mensajes en producción):** las 6 Server Actions de `bodegaActions` pasan al patrón `{ ok, error }` (como `edpActions`) para conservar los mensajes en español en producción en vez del texto genérico en inglés de Next.js.
- **Seguridad y fechas:** encabezados `Content-Disposition` saneados con `nombreArchivoSeguro` en 7 rutas restantes (`dt`, `lre`, `partes-diarios/pdf`, `cartas-aviso`, `contratos/anexos`, `contratos/generar`, `rat`); `ModalNuevaTareaPlanSemanal` usa `fechaISOChile()` en lugar de UTC.

## [Sin publicar] - Reglas de seguridad Firestore y Storage (2026-12-06)

- **H5 (`cubicaciones`):** excluida del comodín `proyectos/{id}/{coleccion}/**` (lectura y escritura) para que el OR de Firestore no anule la restricción de rol; escritura exigiendo `esOwnerOEditor` y rol de proyectos (`PRESUPUESTADOR`, `GERENTE_PROYECTO`, `JEFE_TERRENO`, `ADMIN`, `SUPER_ADMIN`), `ITO` solo lectura.
- **H6 (`estados_de_pago`):** excluida también de `update`/`delete` del comodín; `delete` y `create` bloqueados al cliente; `update` acotado a roles autorizados, EDPs en `borrador`/`enviado` y únicamente campos de transición de estado (`flujoEstado`, `aprobadoPor`, `aprobadoEn`, `_ts`), sin alterar montos ni números.
- **H7/H8 (datos de personal y asistencia):** `vacaciones`, `rrhh_tratos`, `rrhh_produccion`, `documentos_empresa` y `asistencia_diaria` movidas a `esColeccionSensibleConRol` (conservando la inmutabilidad de `rrhh_produccion` liquidado/validado); `marcajes_asistencia` y `resumen_jornada` restringidos a nómina y jefaturas de obra; `asistencia_tails` cerrado al cliente.
- **H9 (`storage.rules`):** `legal_docs`, `documentos_empresa` y `cotizaciones` exigen `esOwnerOEditor` (y rol de aplicación en `legal_docs`/`documentos_empresa`) para subir y borrar; `lector` ya no puede escribir ni eliminar.
- **H2 (`storage.rules`):** habilitada la subida de fotos de «Levantar observación» en `obras/{empresaId}/{proyectoId}/observaciones/{fileName}` para `esOwnerOEditor` (imágenes ≤ 5 MB, solo creación).
- **Verificación:** 170/170 pruebas de Firestore Rules (+8 nuevas), 21/21 de Storage Rules (+5 nuevas), cobertura de colecciones, tipos, lint y coherencia en verde.

## [Sin publicar] - Parte 40 · Pagos, IA, cubicación y documentación (2026-12-06)

- **Pagos (Flow):** un pago pendiente (status 1) ya no se marca como cancelado ni cierra la idempotencia, así que el aviso posterior de "pagado" activa el plan. Una firma inválida o ausente sigue descartándose pero deja alerta. El webhook residual de Stripe ya no traga el error.
- **IA:** el copiloto, el asistente de IA, el chat de la Academia y el análisis de bases descuentan la cuota mensual del plan (antes solo los frenaba el límite por hora). El chat limita y sanea el texto. Sin clave configurada, el asistente responde 503 sin mostrar instrucciones internas. El copiloto avisa al modelo cuando su contexto quedó incompleto.
- **Cubicación:** la barra mostraba la merma multiplicada por 100 (20 % como "2.000 %"); las unidades m² y ml del cálculo paramétrico se guardaban como m³.
- **Obra activa:** en /proyectos/[id]/... la obra de la dirección web manda de inmediato (presupuesto y permisos podían leer y guardar en otra obra).
- **Copiloto:** lee el parte diario real (clima, avance, asistencia y novedades) en vez de campos que ya no existen.
- **Documentación:** `.env.example` nuevo; VARIABLES_ENTORNO.md y DATA_MODEL.md completados.
- Pruebas nuevas: webhook de Flow (5 estados), cuota de IA, hook de obra activa, LRE, Dirección del Trabajo, rrhh/notificar y asistencia/marcar. Verificación: tsc 0 errores, lint 0 errores, coherencia sin regresiones, vitest 7.184 verdes.
- Pendiente de decisión del dueño: renovación y vencimiento de suscripciones, firma de Flow en sandbox, plan Pro para chat de la Academia y análisis de bases.

## [Sin publicar] - Parte 38 · Tanda 3 del equipo: API, servicios y pantallas (2026-12-05)

- **Seguridad de datos:** editar un APU o un recurso ya no permite cambiar su organización desde el cuerpo de la solicitud (lista blanca de campos). La respuesta pública de cotizaciones del proveedor pasó a Admin SDK con validación del token del enlace (antes las reglas la bloqueaban). Facturación y DTE ahora exigen el módulo de finanzas del plan.
- **Alertas que no se tapan:** dos organizaciones o dos denuncias distintas el mismo día ya no se esconden entre sí (alerta por origen + organización + día). Sin correo de RRHH, el cron de vencimientos ahora deja alerta y no duplica el correo si corre dos veces. Una sola regla para elegir el destinatario de RRHH.
- **Automatizaciones:** el cron de licitaciones ya no responde "éxito" cuando falló; el reporte semanal funciona con solo SMTP; si el límite de intentos cae al respaldo en memoria, se avisa. El enlace de invitación ya no se escribe en el log.
- **Fechas:** PDF de contrato, carta de aviso, anexos, EVM, abastecimiento, programación y nombres de Excel usan hora de Chile.
- **Pantallas:** facturación ya no asume plan "gratuito" si falla la carga; flujo de caja y cuentas por pagar avisan cuando una carga parcial falló; 7 pantallas muestran error con Reintentar en vez de lista vacía; se quitaron mensajes técnicos crudos en ~20 lugares; completar una mantención actualiza `ultimaMantencion`.
- **PDF:** nombres de archivo saneados en memorias, partes diarios y asistentes.
- Verificación: tsc 0 errores, lint 0 errores, coherencia sin regresiones, vitest completo en verde.

## [Sin publicar] - Parte 37 · Tanda 2 del equipo de agentes (2026-12-05)

- **RRHH (plan):** 20 rutas de RRHH que no revisaban si el plan incluye el módulo ahora lo revisan (responden 402 si no).
- **Abuso:** límite de intentos en aprobar/rechazar vacaciones, cartas de aviso, anexos, importar nómina, PDF de finiquito y liquidación, y en el portal (ARCOP, observaciones, solicitudes, perfil, asistencia).
- **Cartas de aviso:** la causal se valida contra la lista legal y el cliente ya no puede marcarla como firmada. Acceso al portal por RUT responde 404/409/400 según el caso en vez de un 400 genérico.
- **Previred:** liquidación, archivo Previred, resumen previsional, costo empleador y la pantalla Previred-Mutual leen el MISMO tope vivo del período (antes algunos usaban 90/135,2 UF fijos). No cambió ninguna cifra.
- **Estados de pago desde avance:** respetan IVA 0 cuando la configuración lo dice y no cobran más de lo contratado; el exceso queda marcado como advertencia.
- **Finiquito masivo:** no deja generar mientras no cargó la UF.
- **Automatización nueva:** cron diario `plazos-legales` (lun–vie ~08:15) que avisa a RRHH de denuncias Ley Karin y solicitudes ARCOP por vencer o vencidas, sin datos personales en el correo; si no hay correo de RRHH, alerta crítica.
- Verificación: tsc 0 errores, lint 0 errores, coherencia sin regresiones, vitest 6.995 pruebas verdes.

## [Sin publicar] - Parte 36 · Primeros arreglos del barrido total (2026-12-05)

- **Permisos:** registrar, ver o cambiar el estado de un adicional de obra ahora exige rol de gestión (antes bastaba pertenecer a la organización, incluso como cliente o subcontratista). El adicional siempre nace "solicitado"; el cliente ya no puede mandarlo como "aprobado".
- **Ley Karin:** el formulario público de denuncias ahora avisa a RRHH por correo (antes solo lo hacía el portal). Si no hay correo configurado o el envío falla, queda una alerta crítica del sistema en vez de solo un mensaje en consola.
- **Facturación electrónica:** la fecha de emisión por defecto del DTE (factura de estado de pago y XML) usa hora de Chile; pasadas las 20:00 podía salir con fecha del día siguiente.
- **PDF:** nombres de archivo de finiquito, liquidación y DTE se sanean antes de ir en la cabecera.
- **EPP:** cuerpo inválido responde 400 (antes 500) y se valida el detalle.
- Pruebas nuevas: permisos de adicionales (4) y aviso de denuncia (3). Informes del barrido en el proyecto: `claude/informe-barrido-coherencia-2026-12-05.md`.

## [Sin publicar] - Parte 35 · Equipo de agentes y flujo por GitHub (2026-12-05)

- Subagentes nuevos `disenador-ui` y `normativa-chile`; `verificador-final` y `privacidad-personal` reforzados; `.claude/agents/NOTICE.md` reconoce la inspiración (agency-agents, MIT).
- `AGENTS.md`: sección «Code Review Rules» (para Codex y otros revisores) con las reglas críticas de ObraPro.
- `.github/CODEOWNERS` reescrito: cuentas reales (el dueño) en rutas de seguridad, dinero, cifras legales, pruebas y CI; antes nombraba usuarios genéricos (@CEO, @Claude, @Antigravity).
- Plantilla de PR actualizada, plantilla de issue «Tarea para un agente», `scripts/crear-etiquetas.sh`.
- `docs/equipo/`: `EQUIPO-NUBE.md` (equipo, flujo, horario, barandas), `GUIA_GITHUB.md` (5 pasos) y plantillas de flujo para Claude y OpenCode **sin activar** (`*.yml.ejemplo`).
- `EQUIPO.md` apunta al flujo vigente.

## [Sin publicar] - Parte 34 · UTM de respaldo de diciembre (2026-12-02)

- `UTM_VIGENTE` 72.440 → 72.802 (UTM de diciembre 2026, tabla UTM-UTA 2026 del SII, consultada el 2026-12-02). `utm_fallback` verificado el 2026-12-02 en `vigenciaIndicadores.ts`; pruebas actualizadas.
- Pendiente: reconfirmar tasas AFP de diciembre (Previred) y subir la UTM en enero.

## [Sin publicar] - Parte 33 · Piloto del agente probador-rutas (2026-11-30)

- 6 archivos `__tests__/route.test.ts` nuevos (102 pruebas): `auth/delete-account`, `auth/revocar-sesiones`, `auth/accesos`, `auth/actividad`, `org/members`, `email/enviar`. Cada protección se rompió a propósito (43 mutaciones, las 43 hicieron fallar alguna prueba).
- `auth/delete-account`: un cuerpo JSON `null` responde 400 (antes 500).
- `auth/revocar-sesiones`: token inválido, vencido o revocado responde 401 (antes 500 «reintenta»). La pantalla de sesiones solo muestra `data.error`, no depende del código.
- Observaciones sin cambiar (decide el dueño): `delete-account` acepta tokens del portal; una purga parcial responde `ok: true` pero avisa como crítica.

## [Sin publicar] - Parte 32 · Pruebas de rutas sensibles y agentes (2026-11-29)

- 9 archivos `__tests__/route.test.ts` nuevos (142 pruebas): `auth/claims`, `org/members/role`, `org/invite`, `portal/perfil/pin`, `portal/contratos/[id]/firmar`, `rrhh/ley-karin` (+`[id]`), `rrhh/derechos-arcop` (+`[id]`).
- Correcciones halladas por las pruebas: cuerpo no JSON responde 400 (no 500) en `auth/claims`, `ley-karin/[id]` y `derechos-arcop/[id]`; `portal/perfil/pin` responde 423 con el mensaje de bloqueo.
- Subagentes nuevos en `.claude/agents/`: `probador-rutas`, `privacidad-personal`, `verificador-final`.

## [Sin publicar] - Parte 31 · Auditoría de las 178 pantallas (2026-11-26)

Recorrido automático con navegador real y emuladores de Firebase, con cuatro roles
(SUPER_ADMIN, JEFE_TERRENO, portal del trabajador) y axe-core (WCAG 2 A/AA).
Resultado base: ninguna pantalla rota, sin «Próximamente», sin desbordes.

- **RouteGuard decide en el render**: antes montaba un instante la página vedada,
  que disparaba sus consultas (permission-denied) antes de redirigir. Con jefe de
  terreno, pantallas con errores de consola: 91 → 7 (las restantes son 404/503
  esperados de enlaces inválidos o servicios externos sin clave en local).
- Inicio: el panel «Finanzas y Tesorería», el KPI de cobro, «Facturas vencidas» y los
  accesos rápidos se ocultan si el rol no tiene ese módulo; `useFinanzasDashboard`
  no consulta facturas sin permiso. Ficha de obra: no pide vencimientos de RRHH a
  roles sin RRHH.
- Empresa: auditoría, directorio y estrategia pasan al módulo `empresa`
  (SUPER_ADMIN/ADMIN); antes eran públicas y mostraban pantallas vacías con errores.
- APU inexistente: aviso «no existe o no tienes acceso» en vez de pantalla en blanco.
- Marcación por QR: el reloj ya no provoca error de hidratación.
- Accesibilidad: 150 hallazgos corregidos (campos sin etiqueta, selects y botones sin
  nombre, regiones con scroll sin foco, listas de definición mal formadas) en ~35
  pantallas. Pendiente: contraste del naranja de marca y textos atenuados (67
  pantallas) — decisión de diseño.
- Pruebas: `RouteGuard.test.tsx` (5) y `permissions.test.ts` (+1). 6736 pruebas OK.

## [Sin publicar] - Parte 30 · DJ 1887: cálculo anual por trabajador (2026-11-25)

- `domain/hr/dj1887.ts` (17 pruebas): agrega las liquidaciones emitidas/pagadas de un
  año en el cuadro «montos anuales sin actualizar» del F1887 (renta neta = imponible
  menos AFP, salud y cesantía; IUSC retenido; renta no gravada; monto por mes con su
  sigla) y un CSV de REVISIÓN para que contabilidad cuadre las cifras.
  Fuente: instructivo SII del F1887, suplemento 2026, leído con extracción automática
  (sin contrastar por una persona).
- **No genera el archivo de importación del SII**: el instructivo no trae columnas,
  largos ni separador; hace falta el documento de formato. **No actualiza por IPC**
  (factores no incluidos; se pasan como parámetro y, sin ellos, `actualizado=false`).
  Renta exenta, rebaja de zonas extremas, 3 % del préstamo y accesorias de enero a
  abril salen en 0 con aviso. Sin pantalla ni ruta todavía.

## [Sin publicar] - Parte 29 · Datos de personal: sueldo cerrado, QR sin nómina, fuga entre organizaciones (2026-11-25)

- **La ficha del trabajador (sueldo, AFP, banco, dirección) ya es solo de nómina.**
  `firestore.rules`: `trabajadores` pasa de 6 roles a SUPER_ADMIN, ADMIN, RRHH y
  CONTADOR. GERENTE_PROYECTO y JEFE_TERRENO ya no la leen desde el navegador.
  Lo que necesitaban lo entrega el servidor con lista blanca:
  - `GET /api/rrhh/dotacion[?proyectoId]`: nómina ve la ficha completa; los otros
    dos roles reciben solo id, nombre, cargo, obra y estado (`proyectarDotacion`).
  - `GET /api/finanzas/nomina-proyectada`: UNA cifra (`totalMensual`,
    `trabajadoresActivos`, `sinSueldo`) para el Flujo de Caja, que antes sumaba la
    ficha de cada trabajador en el navegador.
  - Pantallas migradas: ficha de obra, asistencia de hoy, directorio y matriz de
    asistencia de la obra, parte diario y flujo de caja.
  - Se eliminó `FinanzasRepository.getTrabajadoresActivos` (leía la ficha entera).
  - Reglas: 162 pruebas (GERENTE_PROYECTO y JEFE_TERRENO pasan a «rechazado»).
- **El QR de asistencia ya no entrega la nómina.** `GET /api/asistencia/qr/[token]`
  devolvía RUT y nombre de todos los trabajadores de la obra a quien fotografiara
  el QR de la faena. Ahora el trabajador escribe su RUT y
  `POST /api/asistencia/qr/[token]/identificar` devuelve solo id y nombre de esa
  persona (404 idéntico si no existe, es de otra obra o está inactiva; tope por IP
  aplicado antes de consultar). Se quitó la lista alternativa de la pantalla.
- **Importar nómina ya no pisa la ficha de otra empresa.** El RUT es el id global
  del documento y la carga escribía con `merge` y el `organizationId` de quien
  importaba: si la empresa B importaba un RUT que la A ya tenía, la ficha de A
  (sueldo, banco, portal) pasaba a B. Ahora se lee el lote antes de escribir, se
  saltan las fichas ajenas y se informa `conflictos` sin decir de quién son.
- Otras filtraciones cerradas: `contratos/[id]/notificar` y `finiquitos/[id]/notificar`
  ya no reenvían al navegador el error crudo del proveedor de correo; las
  solicitudes de vacaciones de otra organización responden 404, no 403 (el 403
  confirmaba que el id existía).
- Depreciación de activos fijos (`domain/finanzas/depreciacion.ts`, 59 pruebas):
  lineal y acelerada, tabla de vidas útiles del SII (Res. Ex. N°43/2002, secciones
  A y B). Registrada en `registroVigencias` como «verificar»: se cargó con lectura
  automática y falta el cotejo humano. Aún sin pantalla.
- ~340 pruebas nuevas de rutas de RRHH, DTE, contratos, vacaciones y finiquitos.

## [Sin publicar] - Parte 28 · Pruebas de rutas de dinero y RRHH (2026-11-25)

Sin cambios de comportamiento ni de pantalla: solo pruebas nuevas (+40) sobre rutas
que movían dinero o datos de personal sin ninguna.

- `rrhh/liquidaciones/[id]/pagar` (9): roles de nómina, módulo del plan, límite de
  solicitudes, organización desde el token, auditoría con el actor, 404/409 y 500
  sin filtrar el error.
- `rrhh/liquidaciones/[id]/emitir` (11): mismos candados; ignora una organización
  enviada en el cuerpo; correo fallido sigue siendo 200 y se informa.
- `portal/liquidaciones/[id]/firmar` (9): el PIN se verifica contra el trabajador de
  la sesión; la fecha y la IP las pone el servidor; no se firma un borrador ni la
  liquidación de otro trabajador.
- `finance/invoices` (11): solo SUPER_ADMIN, ADMIN y CONTADOR; el tenant sale del
  token; validación de monto, IVA y retención.
- Informe de brechas contra software de referencia: `claude/informe-brechas-referentes-2026-11-25.md` (proyecto).

## [Sin publicar] - Parte 27 · Seguridad: éxitos falsos, errores crudos, escalada de rol y avisos (2026-11-25)

Segunda tanda de la auditoría del 25-nov-2026. Sin cambios de pantalla.

- **`/api/v1/finance/invoices` ya no dice «ok» si no encoló.** `createTask` devolvía
  una tarea inventada (`simulated-task-…`) cuando faltaban credenciales de GCP o la
  cola fallaba, y la ruta respondía 202; además caía a una URL de worker de
  ejemplo y a un proyecto `mock-project`. Ahora lanza `ColaNoDisponibleError`, la
  ruta responde 503 y avisa con `avisarFalla`.
- **Errores del proveedor ya no llegan al navegador:** `ia/copilot` (cuerpo del
  error de Anthropic), `rrhh/notificar` (`String(err)` por liquidación),
  `integraciones/openweather` y `integraciones/erp-webhook` (errores de red como
  `ENOTFOUND`, que permitían explorar qué hosts existen). Se registran en el log.
  `salud/correo` ya no da un 500 mudo si Resend o la bitácora fallan.
- **Reglas de Firestore (hay que desplegarlas):** `usuarios/{uid}` y `users/{uid}`
  no permiten que el propio usuario escriba `rolAplicacion` (un editor antiguo se
  hacía ADMIN/RRHH/CONTADOR y refrescaba su token); y `organizaciones/{id}` solo se
  crea con un id propio (`org_{uid}` o `empresa_{uid}_{marca}`), lo que impide
  reservar el `org_{uid}` de otra persona antes de su primer ingreso. Reglas: 148 → 162 pruebas.
- **Avisos en caminos de dinero y datos personales (`avisarFalla`):** emisión de
  DTE (PDF/XML o auditoría que no se guardan tras emitir, inyectado como
  `deps.avisarFalla`), Previred (la obligación no queda en Finanzas) y eliminar
  cuenta (un borrado que falla deja el derecho al olvido incompleto).

## [Sin publicar] - Parte 26 · Seguridad: plan, reglas de nómina, webhook de cobro y Next.js (2026-11-25)

Salida de la auditoría de seguridad del 25-nov-2026. Sin cambios de pantalla.

- **Next.js 16.4.3 → 16.4.6** (y `eslint-config-next`). La 16.4.3 está en el rango
  afectado por 7 avisos de seguridad (`npm audit`), y `next build` terminaba con
  `SecurityFatalError` tras generar las páginas. Es un cambio menor, sin ruptura;
  el build vuelve a cerrar limpio.
- **Cancelar y pagar el plan exigen dueño o administrador** (`/api/billing/cancel`
  y `/api/billing/checkout`). Antes bastaba un token válido: un lector o un
  bodeguero podía bajar el plan de la empresa a gratuito y cortar las escrituras
  de RRHH y finanzas. Ahora verifican sesión de staff con revocación
  (`verificarSesionStaffPorIdToken`) y el rol (`gestionPlan.ts`). El pago ya no
  toma la URL de retorno de la cabecera `Origin`.
- **Reglas de Firestore (hay que desplegarlas con `desplegar-reglas-firestore.bat`):**
  `trabajadores` (sueldo, AFP, datos bancarios) deja de ser legible por cualquier
  miembro: ahora SUPER_ADMIN, ADMIN, RRHH, CONTADOR, GERENTE_PROYECTO y
  JEFE_TERRENO (quienes la usan hoy desde el navegador); también la ruta antigua
  anidada, que el comodín de subcolecciones dejaba abierta. `organizaciones/{org}/config`
  (credenciales del webhook del ERP) queda solo para el servidor. Reglas: 128 → 148 pruebas.
- **Webhook de Flow:** si falla la base o la consulta a Flow, responde 500 (Flow
  reintenta) y avisa con `avisarFalla`; antes respondía 200 y el cliente quedaba
  pagado sin plan activo. El vencimiento de un mes ya no desborda (31-ene + 1 mes
  era 3-mar).
- **`/api/rrhh/vencimientos`** exige rol de nómina (antes, cualquier miembro veía
  las alertas de toda la nómina). **Rutas de IA** (`verifyRequestAuth`): rechazan
  cuentas del portal; `gemini/chat` y `ai/audit` exigen una cuenta con organización.
- **Corrección de la Parte 25:** `valorVigente` se exportaba desde el `route.ts`
  del cron, lo que Next no permite (rompía el build real aunque `tsc` suelto
  pasara). Se movió a `src/lib/services/indicadores/valorVigente.ts`.

## [Sin publicar] - Parte 25 · Indicadores tolerantes a fallas de la fuente (2026-11-25)

- **El cron de indicadores falló todos los días del 19 al 24-nov**, siempre por
  un indicador distinto de mindicador.cl (uf y utm sin responder en 8 s,
  «euro → HTTP 500», «ipc → fetch failed»). La fuente es intermitente y el cron
  exigía los cinco a la vez: casi cualquier día fallaba alguno y no se guardaba
  nada. Ahora cada indicador se reintenta 3 veces; **UF y UTM son obligatorios**
  (de ellos dependen los topes imponibles y el impuesto único) y, si fallan solo
  dólar, euro o IPC, el día se guarda con lo que llegó y `faltantes` lo anota
  para completarlo en la corrida siguiente. Sin UF o UTM no se guarda y el aviso
  dice cuáles faltaron.
- Hoy y el relleno de ayer corren a la vez (en serie no cabían los reintentos
  en el presupuesto de 45 s).
- **Error corregido:** el relleno de «ayer» guardaba los valores de HOY (tomaba
  siempre la primera entrada de la serie). Ahora se toma el valor vigente a la
  fecha pedida (`valorVigente`): sirve para los diarios y para los mensuales.
- 10 pruebas (antes 4).
- **Valores legales reconfirmados (25-nov):** el control de vigencia
  (`vigenciaIndicadores`) volvió a vencer: las tasas AFP y la UTM de respaldo se
  revisan cada 31 días y llevaban 34, y eso bloquea `npm test` y por lo tanto
  cualquier publicación. Se leyeron las fuentes oficiales: las siete tasas AFP de
  `previred.com/indicadores-previsionales` (remuneraciones noviembre 2026) coinciden
  con las del código; la UTM de noviembre 2026 es $72.440 (SII, tabla UTM-UTA
  2026, y Previred) y reemplaza al respaldo de octubre ($72.151). Diciembre 2026
  = $72.802: subir `UTM_VIGENTE` al empezar diciembre.

## [Sin publicar] - Parte 24 · Notificaciones dentro de la aplicación con servidor (2026-11-20)

- **La campana ya no es solo del navegador.** Hasta hoy el centro de
  notificaciones vivía en el `localStorage` de cada usuario y nada del sistema
  podía avisarle algo. Ahora hay una colección `notificaciones` (escrita solo
  por el servidor con `notificar()`, leída solo por `/api/notificaciones`),
  dirigida por rol, con «leída» por usuario y sin duplicados del mismo día.
- `NotificationContext` trae las del servidor cada 60 s y al volver a la
  pestaña; las locales siguen funcionando. «Marcar todas» y «limpiar» marcan
  como leídas las del servidor (son de todo el equipo, no se borran).
- Primer evento cableado: el cron de vencimientos de RR.HH. deja el aviso para
  SUPER_ADMIN/ADMIN/RRHH, **incluso si la organización no tiene correo
  configurado** (antes esa organización se omitía por completo).
- `firestore.rules`: `notificaciones` cerrada al cliente (+ prueba). Requiere
  `desplegar-reglas-firestore.bat`, pero la campana funciona sin ello (todo pasa
  por la API).
- Pendiente: más eventos (adicionales de obra, checklist de seguridad,
  vigencias, alertas CPI/SPI), preferencias por usuario y baja de un clic.

## [Sin publicar] - Parte 23 · Indicadores con tope de tiempo (2026-11-19)

- **El cron de indicadores ya no se queda colgado.** El 19-nov la corrida se
  agotó a los 45 s esperando a mindicador.cl (el aviso nuevo de la Parte 20 lo
  detectó y llegó por correo). Cada consulta tiene ahora un tope de 8 s y un
  reintento; si igual falla, el aviso dice qué indicador no respondió. El día
  que falte lo rellena la corrida siguiente (backfill de 1 día).
- Primeras pruebas del cron de indicadores (4).
- Verificado en producción el 19-nov: el cron de Previred volvió a leer los
  parámetros (el respaldo por IA rotó de modelo tras 12 s y la lectura pasó la
  validación), por primera vez desde el 14-nov.

## [Sin publicar] - Parte 22 · Correo por Gmail (SMTP) sin dominio propio (2026-11-19)

- **Alternativa gratuita a Resend.** Si están `SMTP_HOST`, `SMTP_USER` y
  `SMTP_PASS`, el transporte único envía por SMTP (`services/email/transporteSmtp.ts`,
  `nodemailer` 10.3.1) en vez de Resend. Con una cuenta de Gmail y una
  contraseña de aplicación los correos llegan a cualquier destinatario sin
  comprar un dominio. El remitente conserva el nombre visible («ObraPro RRHH»)
  con la dirección de la cuenta. Mismos reintentos (solo fallas transitorias),
  bitácora y avisos; nuevo motivo `credencial_invalida`.
- `/api/salud/correo` y Configuración → Correo y avisos muestran el proveedor
  (SMTP / Resend / ninguno) y no exigen dominio cuando se usa SMTP.

## [Sin publicar] - Parte 21 · Pantalla de correo y freno a la conciliación (2026-11-19)

- **Configuración → Correo y avisos** (`/dashboard/configuracion/correo`):
  muestra lo que responde `/api/salud/correo` — si el remitente es el de
  pruebas, si el dominio está verificado, si hay `ALERTAS_EMAIL`, cuántos
  correos de la organización salieron o no en 7 días y el último fallo.
- **Corrección automática del rollup de costos bloqueada.** Antes de
  programarla se encontró que `CostLedgerReconciliationService.reconcileAndFixDrift`
  igualaba `costoIncurridoTotal` a la suma del `cost_ledger`, pero la mano de
  obra y los equipos suben ese total sin pasar por el ledger: corregir habría
  borrado ese costo de cada partida. Ahora lanza un error explicativo
  (`CORRECCION_HABILITADA = false`) y no se programa.

## [Sin publicar] - Parte 20 · Correo y avisos que no fallan en silencio (2026-11-18)

- **Una sola puerta para el correo.** Había siete lugares que hablaban directo
  con Resend (liquidación, invitación, portal del trabajador, reporte semanal,
  actas de reunión, restablecer contraseña y `enviarEmail`). Ahora todos pasan
  por `services/email/transporteResend.ts`: reintenta hasta 3 veces solo ante
  fallas transitorias (límite de tasa, 5xx, red), nunca ante un rechazo, y
  nunca lanza.
- **Bitácora `correos_salientes`.** Cada correo deja una fila (pendiente →
  enviado/fallido, intentos, motivo, id del proveedor) escrita con Admin SDK.
  No guarda el cuerpo (Ley 21.719). No sabe si el correo llegó a la bandeja:
  eso requiere el webhook de Resend, que aún no existe.
- **El remitente de pruebas se detecta y se nombra.** Producción enviaba desde
  `onboarding@resend.dev`, que solo entrega al dueño de la cuenta de Resend: a
  trabajadores y usuarios no les llegaba nada. El 403 se clasifica como
  `remitente_de_prueba` y el aviso dice cómo arreglarlo.
- **Ningún cron falla en silencio.** Los cinco cron corren con
  `ejecutarCronVigilado`: presupuesto de tiempo menor que `maxDuration` (para
  avisar antes de que Vercel corte, como pasó el 13-nov con Previred), y aviso
  por excepción, por indicadores no cargados y por obras/organizaciones que
  fallaron. Un solo `avisarFalla` deja una alerta por origen y día en
  `alertas_sistema` y escribe a `ALERTAS_EMAIL`.
- **`GET /api/salud/correo`** (SUPER_ADMIN/ADMIN): clave presente, remitente,
  si es el de pruebas, si el dominio está verificado en Resend, si hay
  `ALERTAS_EMAIL`, resumen de 7 días de la bitácora de SU organización y la
  lista de problemas en castellano. Nunca devuelve la clave.
- **Reglas:** `correos_salientes` solo la escribe el servidor; la leen SUPER_ADMIN
  y ADMIN de la organización dueña del correo (4 pruebas nuevas, 127/127).
- **Cambio de comportamiento:** en el reporte semanal, una excepción con un
  destinatario ya no corta el envío a los demás; se cuenta como un fallo más.
  Restablecer contraseña sigue respondiendo éxito aunque el envío falle (para
  no delatar qué correos tienen cuenta); el fallo queda en la bitácora y avisa.

## [Sin publicar] - Oleada 4 (2026-11-01)

- **Migración total de memorias técnicas a `@react-pdf/renderer` — Bloque C (Oleada 4):**
  migración de los 5 generadores de memoria restantes a la arquitectura declarativa de `@react-pdf/renderer` basada en `DocumentoObraPro`:
  1. `AlimentadorMemoGenerator` (RIC N°03): cálculo de alimentadores y conductores bajo norma SEC, tabla de caída de tensión y verificación de capacidad de transporte.
  2. `GroundingMemoGenerator` (RIC N°06): cálculo y verificación de puesta a tierra de protección y servicio, sin inventar datos no declarados.
  3. `SanitarioMemoGenerator` (RIDAA DS N°50): agua potable (fórmula Hunter / Gastos instalados), alcantarillado gravitacional y cámaras de inspección, cuadro por tramos y verificación obligatoria.
  4. `GasMemoGenerator` (SEC DS N°66/2007): red en baja presión (fórmula de Renouard BP), caudal máximo simultáneo (QMS), equipos de cilindros GLP y advertencias de estimación contrastada.
  5. `TermicoMemoGenerator` / `ThermalMemoGenerator`: unificación de los dos generadores térmicos paralelos en una única implementación canónica `TermicoPdfDocument.tsx` conforme a OGUC Art. 4.1.10 y NCh 853, soportando cálculo DDD v2 y motor legacy.
  Todas las memorias conservan su fachada canónica (`toBuffer`, `toBlob`, `output`, `save`, `getNumberOfPages`), branding oficial de ObraPro, numeración `Pág. X de Y`, advertencias de borrador y firmas legales sin inventar datos ausentes. Se reduce `archivosImportanJsPdf` de 13 a 7.
- **Responsive y Modo Terreno de Alto Contraste para Obra — Bloque D (Oleada 4):**
  implementación del tema `[data-modo="terreno"]` en `src/app/globals.css` para visualización bajo luz solar directa y operación en faena con guantes:
  - Ratio de contraste >= 7:1 (AAA) con superficies limpias y texto reforzado (`#000000` / `#FFFFFF`).
  - Área táctil mínima reforzada >= 48 px en botones, selectores, campos y controles interactivos.
  - Tipografía mínima >= 11 px en toda la interfaz de terreno.
  - Supresión de bordes decorativos tenues, transparencias bajas y sombras difusas bajo luz exterior.
  - Hook reactivo `useModoTerreno()` con persistencia en `localStorage` y componente `BotonModoTerreno` (`B2BButton`).
- **Presupuesto y Obras — trazabilidad append-only de precios unitarios y adicionales (Oleada 4):**
  se implementa el modelo de trazabilidad inmutable para cambios de precio unitario en
  `presupuestos/{id}/historialPrecios` y adicionales pactados en `proyectos/{id}/adicionales`.
  El cálculo de presupuesto vigente y monto total proyectado se ejecuta mediante funciones
  puras deterministas (`calcularPresupuestoVigente`, `calcularTotalConAdicionales`). El acceso
  y mutación backend se centraliza en `TrazabilidadPreciosRepository` mediante Firebase Admin SDK
  y Server Actions con validación estricta de tenancy. Las reglas de seguridad de Firestore
  impiden edición o borrado de la auditoría de precios y restringen la aprobación de adicionales
  exclusivamente a usuarios con rol administrador o director de obra (`SUPER_ADMIN`, `ADMIN`,
  `GERENTE_PROYECTO`). Se incorporan los componentes `ModalHistorialPrecios` (`B2BModal`) y
  `TablaAdicionalesObra` en la vista de ejecución física de proyectos.
- **Deuda técnica y coherencia visual — Bloque A (Oleada 4):**
  reducción de deuda técnica en la línea base de coherencia: `botonesCrudos` reducidos a 568
  (meta $le 580$), `tarjetasAMano` reducidas a 375 (meta $le 376$), `anyExplicitos` reducidos a 171
  (meta $le 173$), `panelesConRellenoSuelto` = 0 y componentes compactados bajo 400 líneas
  manteniendo el baseline en verde.

## [Sin publicar] - Oleada 3 (2026-10-29)

- **Eléctrico — formato apaisado y encabezados de doble fila para el Anexo 18.4 (RIC N°18):**
  se actualiza la generación de la Memoria Explicativa Eléctrica en `@react-pdf/renderer`
  para renderizar la sección del Anexo 18.4 en páginas horizontales dedicadas (`size="LETTER" orientation="landscape"`),
  permitiendo que las tablas de 17 columnas (Figura 18.4.2) y los cuadros 18.4.1 a 18.4.5 calcen
  exactamente en el ancho imprimible de 720 pt sin reducir la tipografía bajo 6.5 pt ni desbordar
  márgenes. Los encabezados de tabla implementan la estructura oficial de dos filas: celdas simples
  de altura completa (28 pt) y grupos («PROTECCIONES», «CANALIZACIÓN», «POTENCIA», «PARTIDA»,
  «CONDUCTORES», «ALIMENTADOR») divididos con celda padre superior e hijos inferiores, eliminando
  repeticiones y concatenaciones en el flujo de texto. Se unifica la jerarquía tipográfica (título nivel 1
  con subtítulo nivel 2 y protección contra títulos huérfanos `minPresenceAhead={30}`), se retira el artefacto
  de muestra del repositorio redirigiendo las salidas de prueba a `os.tmpdir()` mediante la variable
  `GENERAR_MUESTRA_PDF === "1"`, y se erradica el tipado `any` en los extractores de prueba.
- **Ingeniería — optimización responsive a 360 px y 390 px:** se corrigen detalles de
  presentación móvil en el flujo guiado de ingeniería: tipografía mínima en fichas de circuito
  elevada a 9.5 px canónico (`text-[9.5px]`), área táctil accesible en el resumen de pendientes
  de la barra fija, tablas contenidas en scroll horizontal (`overflow-x-auto`) y suite de
  pruebas automatizadas para pantallas angostas.
- **Diseño y coherencia — eliminación total de paneles con relleno suelto:** se migran los
  últimos paneles con clases de relleno sueltas (`B2BKpi`, `CubicacionMateriales`,
  `PasoCalculoElectrico`) al relleno canónico de `B2BPanel` (`relleno="normal"`), reduciendo el
  indicador `panelesConRellenoSuelto` a 0 en la línea base de coherencia visual.
- **Eléctrico — memoria explicativa técnica migrada a `@react-pdf/renderer`:** la memoria
  explicativa eléctrica (RIC N°18) se migra íntegramente de jsPDF a `@react-pdf/renderer` con el
  sistema de marca canónico de ObraPro (`src/lib/pdf/marca/`). Mantiene la fidelidad normativa de los
  numerales 6.2.2 a 6.2.6, cuadros completos del Anexo 18.4 (18.4.1 a 18.4.5), diagrama unilineal
  esquemático con cajetín reglamentario, simbología RIC 6.3.9 y firmas de instalador y propietario.
  Incorpora numeración de página canónica «Pág. X de Y» y cintillo de advertencia («BORRADOR TÉCNICO ·
  no es e-Declarador · verificar en sec.cl») en todas las páginas, conservando la regla de honestidad
  estricta: datos faltantes se rotulan «Sin registro» o «Por declarar», sin inventar valores.
  máquina de escribir y el texto todo en mayúsculas: ahora usa tipografía proporcional, texto en
  minúsculas normales, encabezado y portada sobrios (antecedentes del emplazamiento, propietario
  e instalador en una tabla) y títulos de sección en formato de título. El índice nombra las cinco
  figuras del Anexo 18.4 (faltaba la 18.4.3), el cuadro resumen de cargas ya no queda pegado al de
  calefacción y se corrige «cierro» → «cierre». Las cifras, los cuadros y las salvedades
  («Por declarar», «Sin registro») no cambian.
- **Eléctrico — licencia del instalador por clase (DS 92/1983 arts. 6° y 7°):** nuevo módulo
  único `lib/electrico/licenciaInstalador.ts` con los 8 tipos de instalación (A, B, C1, C2,
  D, E, F, G) y qué clase (A, B, C, D, E) puede proyectar, ejecutar o dirigir cada uno; la
  clase D solo alcanza tipos F y G (alumbrado hasta 10 kW y calefacción/fuerza hasta 5 kW, sin
  alimentadores) y la clase E solo ejecuta. Reemplaza el tope único en kW (D 10 / C 100 /
  B 500) que no estaba cotejado y que no es lo que dice el decreto. La evaluación considera la
  potencia por categoría (alumbrado y enchufes / climatización y fuerza), la tensión del
  empalme (media tensión = tipo A), el riesgo de explosión o incendio y espectáculos (tipo C,
  desde el tipo de proyecto) y si hay alimentadores (nuevo campo `alimentadores` en el flujo).
  Lo que la app no sabe queda «por verificar» con la clase mínima y máxima posibles; nunca
  «alcanza» apoyado en un supuesto. El paso «Tipo» muestra el cuadro clase × tipo y los
  supuestos; los avisos de las memorias usan la misma evaluación. Gas y Sanitario siguen con
  `licenciaSEC.ts` (sus licencias no son las del DS 92). El texto del decreto es el publicado
  por la SEC: falta cotejarlo con la versión consolidada vigente (BCN).
- **Tratos por trabajador → liquidación:** nueva colección `rrhh_produccion` (cantidad ×
  precio calculado por el código, validación del jefe de obra, marca de liquidado) y panel
  «Tratos del período» en la liquidación que arma los haberes imponibles y la semana corrida
  (Art. 45 CT; lo dudoso queda «verificar»). Lo liquidado no vuelve a pagarse. Pantalla de carga y
  validación en Tratos y producción. El cierre masivo de nómina también incluye los tratos
  validados, pero NO calcula la semana corrida (se confirma en cada liquidación). Requiere
  desplegar reglas de Firestore.
- **Recepción de OC con control:** además de no aceptar más de lo pendiente, ahora
  se registran rechazos (con motivo) y excedentes (con justificación escrita). Si
  hay novedades, el folio de la guía de despacho es obligatorio. La foto de la guía
  se sube a Storage (solo creación) y todo queda en `proyectos/{id}/recepciones_oc`,
  que solo escribe el servidor. Requiere desplegar reglas de Firestore y Storage.
- **CPI / SPI en el resumen de la obra:** índices de costo y plazo con alerta bajo el
  umbral de gestión (5 %, criterio de gestión, no norma) y valor ganado.
- **Checklist de seguridad diario** (pestaña en Prevención): lista de referencia de
  inicio de jornada; registra, avisa y exige acción correctiva si algo no cumple, sin
  bloquear. Marco: D.S. 44; ítems a validar con el prevencionista (verificar).
- **Parámetros legales automáticos:** el cron diario `/api/cron/parametros-legales`
  lee la tabla oficial de Previred (renta mínima, topes imponibles y tasas AFP),
  la valida (rangos, suma de tasas, salto máximo respecto del mes anterior, tope
  en pesos contra la UF) y guarda la versión del mes en
  `parametros_legales/previred-YYYY-MM`. La liquidación individual y el cierre
  masivo la toman sin desplegar código; sin versión usable (hasta 2 meses de
  arrastre) caen a los valores del código. Si la página cambia de forma o un
  valor no pasa la validación NO escribe nada: deja una alerta en
  `alertas_sistema` y envía un correo a `ALERTAS_EMAIL` (opcional). Reglas de
  Firestore: ambas colecciones solo las escribe el servidor. El motor
  `calcularLiquidacionCompleta` acepta `topeImponibleUF` y `topeCesantiaUF`.
- **RR.HH. — semana corrida (Art. 45 CT):** `calcularSemanaCorrida` (función
  pura, `src/lib/domain/hr/semanaCorrida.ts`) con la fórmula de la Dirección del
  Trabajo (Ord. 6555/2015, dictamen 0110/001): lo variable devengado ÷ días que
  debió laborar × domingos y festivos. Cubre solo por día y sueldo mensual con
  variable (solo sobre lo variable). Lo dudoso queda `verificar`: calendario de
  festivos sin confirmar, inasistencias, festivo en sábado de jornada de 5 días
  y conceptos de carácter dudoso (no entran a la base; se informa el monto si
  entraran). Sugerencia de clasificación de conceptos por nombre.
- **RR.HH. — tratos a la liquidación:** `prepararVariablesLiquidacion`
  (`variablesLiquidacion.ts`) arma las líneas de haber imponible con los
  registros de producción validados del período y la semana corrida sobre ellos.
  Sin doble conteo: registros repetidos, ya liquidados, sin validar o de otro
  período/trabajador quedan fuera, y recalcular no duplica líneas. Aún no está
  conectado a la pantalla de liquidación ni existe el registro de producción por
  trabajador y período (hoy el trato es por contratista y su monto es acumulado).
- **Eléctrico:** caída de tensión acumulada por recorrido, unilineal del tablero
  (RIC 18 6.3.15) con descarga DXF/SVG, cubicación de materiales (6.2.5),
  declaración de tierra de servicio, memoria PDF numerada (6.2.2–6.2.6) y
  cuadro de cargas Anexo 18.4.
- **Gas:** la pérdida de presión se acumula por recorrido (antes sumaba ramales
  en paralelo), métodos de cilindros GLP, Tabla XIX y esquema de equipo. El GLP
  sigue como estimación de referencia hasta cotejar el Diario Oficial.
- **Sanitario:** QMP separado del gasto de diseño (RIDAA Art. 52 b.b/b.d),
  cuadro de cálculo por tramos (b.e) como función pura, y la presión mínima
  desde la matriz queda en «Verificar» (cifra en blanco en el RIDAA; NCh 2485).
- **Cuadro por tramos de agua (RIDAA Art. 52 b.e)** editable en el paso Cálculo
  de Sanitario (nodos desde/hasta, acumulación por recorrido) y como capítulo 4.1
  de la memoria PDF; lo que falta se lista y no se completa por defecto.
- **Vigencia normativa** en la trazabilidad de cada especialidad: texto vigente,
  fecha de la última revisión (2026-10-29) y lo que no se pudo confirmar.
- **Revisión de Sanitario y Gas:** ahora evalúa la red guardada del proyecto
  (antes corría con listas vacías); sin red lo dice.
- **Trazabilidad normativa** común en la Revisión de las tres especialidades:
  artículos cotejados y pendientes por falta de fuente; con pendientes el
  resultado nunca es «Cumple».
- **Persistencia sin carreras:** el estado de las herramientas se guarda en una
  transacción (versión, historial y auditoría juntos) con control de versión;
  el autoguardado nunca lanza dos escrituras a la vez y un guardado viejo ya no
  borra el respaldo de cambios posteriores; si otra sesión guardó entre medio,
  se avisa y se elige qué versión conservar. La cola offline se vacía una sola
  vez (también entre pestañas) y sus escrituras son idempotentes.
- **Offline y red lenta:** service worker v2 con espera de red acotada (3,5 s),
  precarga de navegación, precache tolerante, topes de caché, activos públicos
  disponibles sin señal y limpieza de páginas al cerrar sesión; manifest con
  `id`, color de tema coherente e íconos `any`/`maskable` separados.
- **Consistencia visual:** kit canónico `B2BModal`, `B2BButton` (tamaños fijos,
  `peligro`, `cargando`) y `B2BPanel relleno`; 30 modales migrados, 102 paneles
  con relleno normalizado y cuatro indicadores nuevos en `npm run coherencia`.
- Térmico se archiva en `docs/archivo/descartado-termico/`; el cálculo
  estructural sale del alcance (solo se recibe la memoria firmada).

---

## [0.34.8] - 2026-10-26

- **La IA dejó de depender de un solo modelo.** Cuando `gemini-3.8-flash`
  responde 404/429/500/502/503, devuelve texto vacío, falla la red o deja la
  conexión colgada, el ERP prueba automáticamente el siguiente modelo de una
  cadena centralizada. Primero los `lite` verificados (~2 s) y después los
  `flash` completos, para responder rápido en vez de esperar a que Google
  recupere capacidad. Un 400/401/403 no rota de modelo: ahí el problema es la
  solicitud o la credencial, no la saturación.
- **Un modelo saturado ya no bloquea la pantalla.** `/api/ai` aplica un timeout
  de 12 s por modelo. El copiloto usa el mismo reloj solo hasta el primer
  contenido: una vez iniciado el stream no se corta una respuesta válida.
- **El fallback cubre todos los puntos de entrada.** `/api/ai`, `/api/copiloto`,
  `/api/gemini/chat` y el análisis de bases de licitación usan la misma cadena.
  El análisis de bases guarda además el modelo que realmente respondió, no el
  que se intentó primero.
- **Los errores siguen siendo del ERP, no del proveedor.** Una respuesta 200
  pero vacía se trata como fallo y se prueba el siguiente modelo; si ninguno
  responde, el usuario recibe el 503 accionable en español y nunca el mensaje
  crudo de Google. `generarJSON` ya no reintenta tres veces contra el mismo
  modelo antes de rotar: es más rápido pasar al siguiente.
- **Verificación:** `tsc --noEmit`, ESLint, build de producción y la suite
  completa (348 archivos, 4.114 pruebas) en verde. Prueba real con la cuenta
  semilla: `/api/ai` respondió 200 en 6,5 s citando RIC N°04 y el copiloto
  respondió 200 en 10,2 s con 37 chunks, sin errores ni `[DONE]` faltante.

## [0.34.7] - 2026-10-26

- **«Circuitos» dejó de ser una tabla rota.** El paso reutilizaba la tabla
  histórica de la memoria eléctrica: trece columnas y 1.200 px mínimos dentro
  de una columna de ~400 px, con la fila vacía fuera del área visible. Ahora
  cada circuito es una ficha apilable (identificación, entradas y resultado del
  motor), el estado vacío explica qué falta y ofrece «Cargar plantilla» o
  «Circuito en blanco». Los circuitos incompletos muestran ayuda en vez de un
  resultado inventado y las cifras de potencia/demanda quedan en «—» hasta que
  exista al menos un circuito completo.
- **La fase de un circuito se guardaba como texto.** El `<select>` entregaba
  `"1"`/`"3"` y las comparaciones `phases === 3` —incluida la que decide si el
  tablero es trifásico— nunca se cumplían. Se normaliza en el único punto de
  escritura y en la construcción de la entrada del motor.
- **El Asistente IA Normativo ya tiene pantalla propia.** `/dashboard/ia`
  redirigía en silencio a Reportes. La nueva vista consulta `/api/ai` con el
  JWT de la sesión, muestra el plan real, especialidades y sugerencias, y
  comparte con el copiloto el mismo lenguaje visual, el Markdown seguro y el
  bloqueo por plan.
- **El Copiloto IA del proyecto dejó de consumir una consulta al abrirse.** El
  gauge de salud se calcula con `action: "health_score"` sobre datos reales del
  ERP, sin gastar una llamada a Gemini. La pantalla se reescribió con el mismo
  estándar del asistente global: estados 401/403/429 accionables, cancelación
  sin burbujas vacías y un panel de plan coherente.
- **El gate de IA ahora es server-side.** `/api/ai` y `/api/copiloto` validan
  el JWT, aplican rate limit y verifican el feature `ia` del plan antes de
  llamar al proveedor; la organización se deriva del token, no del body.
- **El stepper distingue un paso bloqueado.** Un paso visitado con
  prerrequisitos requeridos pendientes se muestra con candado en vez de
  aparentar que está listo.
- **Equipo carga miembros e invitaciones en paralelo** y mantiene el
  encabezado visible mientras espera, en lugar de dejar la pantalla sin título
  durante varios segundos.
- **El login dejó de rebotar entre `/login` y `/dashboard`.** `signInWithEmail`
  ahora espera la cookie `__session` antes de navegar y devuelve si quedó lista;
  si el `POST /api/auth/session` falla, no se navega y se muestra un mensaje
  claro (el usuario ya está autenticado en Firebase, reintentar no vuelve a
  pedir la contraseña). `/login` solo auto-redirige con la cookie confirmada y
  nunca con `callbackUrl`, que es justamente la señal de que el proxy rechazó
  la sesión. Además, la ruta emite una marca legible `session_active` —sin
  valor de autenticación— para que el cliente pueda comprobarla sin leer la
  cookie HttpOnly.
- **El copiloto ya no corta respuestas válidas a los 30 s.** `streamGemini`
  usaba `AbortSignal.timeout(30_000)` sobre el mismo stream: una consulta que
  tardaba 35 s llegaba como «The operation was aborted due to timeout» en
  inglés. Ahora hay un solo reloj (50 s, bajo `maxDuration`), la cancelación del
  cliente se propaga al proveedor y los 503/429 se reintentan con backoff.
- **La IA distingue una saturación del proveedor de un error del ERP.** `/api/ai`
  y `/api/copiloto` reintentan fallos transitorios y, si persisten, responden
  503 con «El servicio de IA está temporalmente saturado. Intenta de nuevo en
  unos minutos.» en vez de un 500 genérico o del mensaje crudo en inglés.
- **Los formularios de login y registro declaran `method="post"`.** Sin el
  atributo, un envío nativo (por ejemplo, antes de hidratar) podía exponer las
  credenciales en la URL.
- Se corrigió el import de `package.json` que webpack marcaba como export
  nombrado no soportado a largo plazo y se tipó el error del stream del copiloto
  sin `any`.

## [0.34.6] - 2026-10-25

- **El build limpio de Vercel fallaba al tipar jsPDF.** `@types/jspdf@1.x`
  —obsoleto: jsPDF 3 trae sus propios tipos— se fusionaba con la declaración
  del paquete y hacía que `new jsPDF()` se tipara como el namespace del módulo
  (`Argument of type 'import("jspdf")' is not assignable...`). En local pasaba
  por la caché incremental de TypeScript; en Vercel, que compila desde cero,
  rompía el type check y abortaba el deploy. Se elimina la dependencia
  obsoleta y se verificó con `npm ci` + build limpio.

## [0.34.5] - 2026-10-25

Ingreso con Google en producción.

- **Firebase Auth no autorizaba el dominio de producción.** Solo estaban
  `localhost` y los dominios de Firebase, así que el SDK devolvía
  `auth/unauthorized-domain` antes de llegar a Google. Se agregaron
  `obrapro-chile.vercel.app` y los alias del proyecto a `authorizedDomains`
  (PATCH 200 verificado).
- **Cuentas que ya tienen contraseña.** Si el correo de Google pertenece a una
  cuenta con contraseña, Firebase responde
  `auth/account-exists-with-different-credential`. Ahora el formulario precarga
  ese correo y, al ingresar la contraseña, vincula Google automáticamente a la
  misma cuenta (`src/lib/auth/google.ts`). Solo vincula si el correo coincide;
  si la vinculación falla, el ingreso igual se completa.
- Mensajes de error más precisos (`src/lib/auth/mensajeErrorAuth.ts`) y pruebas
  de los helpers nuevos.

## [0.34.4] - 2026-10-25

- **Next 16.0.0-canary.18 → 16.4.3 (estable).** Vercel rechaza desplegar
  versiones con vulnerabilidades conocidas. La actualización no cambia código de
  producto; solo se ajusta la prueba del WAF al módulo `middleware`.
  Build, `tsc` y las 4062 pruebas pasan.

## [0.34.3] - 2026-10-25

Arregla el empaquetado en Vercel.

- **El deploy fallaba con `ENOENT .next/server/proxy.js`.** El build compilaba,
  pero el empaquetador de Vercel todavía no reconoce la convención `proxy.ts` de
  Next 16: busca el fuente `middleware.*` para asociar la función y no encuentra
  la salida. Se renombra `src/proxy.ts` a `src/middleware.ts` (Next 16 acepta
  ambas y prohíbe tenerlas juntas) y la función pasa a llamarse `middleware`.
  La lógica de rate limiting, WAF y sesión es idéntica.

## [0.34.2] - 2026-10-25

Deja el proyecto instalable y desplegable desde cero.

- **Dependencias declaradas.** 47 paquetes se importaban en el código pero no
  estaban en `package.json`: solo existían por *hoisting* del lockfile
  (`recharts`, `jose`, `resend`, `stripe`, `exceljs`, `docx`, `jszip`,
  `handsontable`, `xml-crypto`, `zod`-adyacentes, tipografías, etc.). Un
  `npm install` limpio los podaba y el build fallaba con «Module not found».
  Ahora se declaran con las versiones exactas del lockfile original.
- **`.npmrc` con `legacy-peer-deps`.** Existe un conflicto real de peers:
  `@langchain/community → @browserbasehq/stagehand` exige `dotenv@16` y
  `zod@3`, mientras la app usa `dotenv@17` y `zod@4`. Sin esto, el `npm install`
  de Vercel falla con `ERESOLVE`.
- **Tipos de pruebas.** `@types/jest` llegaba por hoisting; se reemplaza por
  importaciones explícitas desde `vitest` y se actualizan las firmas de
  `vi.fn`/`Mock` al API de Vitest 3.
- **Timeout de pruebas de firma.** La generación de RSA 2048 y P12 en memoria
  supera los 5 s por defecto bajo carga paralela; se fija en 20 s.

## [0.34.1] - 2026-10-25

Arreglos que dejan el proyecto compilando y con la suite de pruebas en verde.

- **`npm test` no arrancaba.** `vitest.config.ts` se cargaba como CommonJS y no
  podía importar `vite-tsconfig-paths` (paquete ESM). Se pasó a
  `vitest.config.mts`. Las 4062 pruebas corren.
- **`npm run build` no compilaba.** El generador de tipos de Next 16 rechazaba 43
  rutas de asistentes porque el segundo parámetro del handler era opcional. Se
  resolvió con sobrecargas en `crearRutaAsistente` y se movió
  `aWorkspaceResumen` fuera de `route.ts` (una ruta solo puede exportar handlers).
- **Herramientas que quedaban «cargando» para siempre.** Si la carga remota
  fallaba, `useEstadoHerramienta` nunca apagaba `cargando`; además un
  `setTimeout(0)` podía volver a encenderlo después de terminar. Corregido con
  prueba de regresión.
- **Bloqueo de intentos del login** extraído a `src/lib/auth/intentosLogin.ts`
  con pruebas (la página superaba las 800 líneas).
- **Coherencia:** la política de privacidad queda exceptuada del indicador de
  proveedor de IA por obligación legal, y `tsxSobre400Lineas` se corrige a 121
  (ya medía 121 al fijar el baseline: era un error de medición).

## En desarrollo — Recorrido de introducción y guardia de coherencia

Recorrido de introducción en la primera visita al panel (7 pasos, repetible desde
el menú de la cuenta, `data-recorrido` como contrato de anclas, nunca arranca solo
en navegadores automatizados). Se guarda en `usuarios/{uid}.preferences.recorridoIntro`.

El guardia `npm run coherencia` ahora normaliza rutas de Windows: antes
`paginasDashboardSinEncabezado` y `pantallasConMarcadoresDemo` medían 0 en Windows por
comparar con `/`. El baseline se recalibró a los valores reales (47 y 32), junto con
`tsxSobre800Lineas` 42 y `tsxSobre400Lineas` 120, que crecieron con el reformateo de la
Fase 1 de coherencia. Son deuda declarada que solo puede bajar.

## En desarrollo — Ingeniería guiada (piloto Eléctrico)

El módulo Eléctrico pasa de pestañas por norma a un flujo por pasos: Tipo → Datos →
Circuitos → Cálculo → Revisión → Documentos, con barra de resumen fija y pendientes que
llevan al paso donde se resuelven. Los datos comunes del proyecto (propietario, dirección,
rol, destino, superficie, profesionales) se ingresan una sola vez y alimentan los PDF.

- Un estado por especialidad (`herramientas/flujo-electrico`) y datos comunes
  (`herramientas/datos-proyecto-ing`), ambos por `estadoHerramientaService`.
- Límites por clase de licencia SEC en una sola constante (`licenciaSEC.ts`), todos con
  `verificado: false`: la pantalla dice «verificar con la SEC» y no bloquea en silencio.
- El cuadro de cargas parte vacío (antes traía 3 circuitos y datos de ejemplo) y las filas
  vacías ya no cuentan como 1 W.
- La Verificación RIC se siembra con los datos reales del proyecto; lo no declarado queda
  «verificar» o «no cumple», nunca «cumple» por un valor de referencia.
- Los PDF eléctricos dejan de imprimir «N/A», «XXXXXX» y nombres de instalador de relleno:
  muestran «Sin registro».

## En desarrollo — Reporte Diario de Obra

El guardado reemplaza la escritura cliente con una transacción server-side que
aplica deltas de avance sin duplicarlos. El RDO ya usa la subcolección de obra,
con lectura transversal por organización, edición de borradores por fecha local
de Chile y fotos JPEG con metadatos. No se han corregido acumulados de datos
reales ni se ha desplegado ningún cambio de reglas. La dotación no cargada se
mantiene como «Sin registro»; las Storage Rules bloquean sobrescritura y borrado
de fotos o PDF archivados y tienen pruebas dedicadas con el emulador.

## [0.31.0] — 2026-10-23

**Parte 0 · Documentos RRHH:** contrato y carta de aviso completan menciones de la Ley 21.327 (arts. 9 bis y 10 N°2 CT), compensación de horas extra con feriado (art. 32 inc. 4°), pago electrónico a solicitud (art. 54 inc. 2°) y deducciones permitidas (art. 58). La carta declara cotizaciones para las causales del art. 159 N°4–6; el finiquito incorpora reserva de derechos (art. 177 inc. 8°) y ejemplares.

**Parte 0 · Estructural y GLP:** `structural.ts` calcula elementos de hormigón con ACI 318 y cargas mayoradas, incluido peso propio; la base chilena es NCh 430 con las enmiendas del DS N°60/2011. Se retiró el cálculo sísmico que no implementaba NCh 433. Se agrega dimensionamiento de equipos GLP conforme al DS N°66/2007, arts. 62–66; las Tablas XVI–XIX, la fórmula f.7 y las temperaturas por comuna permanecen marcadas sin contrastar con el Diario Oficial.

**Parte A · RRHH:** los finiquitos registran pagos pendientes, días y montos de compensación de horas extra y reservas individualizadas como snapshot al otorgarse (arts. 32 inc. 4°, 63 bis, 73 inc. 2° y 177 CT); los documentos históricos no se reescriben. La jornada máxima del LRE se resuelve por fecha conforme a la Ley N°21.561. El enlace de vigencia apunta al minisitio oficial de la Dirección del Trabajo.

**Parte B · Térmico y CEV:** transmitancia y condensación comparten la biblioteca de conductividades y resistencias superficiales; capas sin μ conocido quedan en «verificar». La pantalla y el motor CEV identifican sus resultados como estimaciones de referencia. Las exigencias y la zonificación comunal que dependen de tablas no legibles de OGUC art. 4.1.10 siguen pendientes de cotejo y no se presentan como verificación normativa.

**Parte C · Mecánica de suelos:** se incorporan correcciones SPT según Youd et al. (2001) y asentamiento por capas con el método de Schmertmann (1970), identificado como método de literatura. La zapata consume la tensión admisible declarada en el informe geotécnico, sin volver a ingresarla; resultados de referencia y firma profesional se advierten en pantalla.

**Parte D · Hidráulica y gas:** el RIDAA (DS MOP N°50/2002) no contiene en la transcripción vigente la tabla de longitudes equivalentes buscada; se conserva la simplificación hidráulica con su alcance declarado. En gas, el +20 % se identifica como supuesto de diseño, queda visible en la memoria y puede reemplazarse por longitud equivalente real. El dimensionamiento de baterías de cilindros usa el módulo común DS N°66/2007.

**Parte E · Estructural:** el motor sísmico identifica la norma vigente como NCh 433.Of1996 Mod.2009 y DS N°61/2011; exige seleccionar y confirmar la zona según el emplazamiento en vez de inferirla por región. Las pantallas de cálculo indican que son predimensionamientos y requieren revisión y firma profesional (LGUC art. 17; DS N°10/2018). No se activan extensiones ACI que dependan de texto oficial no disponible.

**Parte F · Resultados antiguos:** gas, agua y electricidad guardan la versión del motor; las memorias y el panel de proyectos alertan resultados anteriores a 0.28.0 o sin versión verificable. El aviso puede descartarse por proyecto y especialidad y registra quién y cuándo lo descartó.

**Parte G · Formularios RIC:** la verificación captura declaraciones de subestaciones, emergencia, autogeneración, atmósferas explosivas, instalaciones especiales, recarga VE, distribución, mantenimiento y puesta en servicio. Datos incompletos quedan «verificar». Las tablas degradadas RIC N°08 Tabla 8.3, N°11 Tabla 6.4.3, N°13 Tabla 13.3 y N°15 Tabla 15.1, y las secciones RIC N°11 7–15 y 17–22, no se codifican como comprobadas sin el impreso oficial.

**Parte H · Estándar de motores:** `CLAUDE.md` fija reglas de determinismo, fuentes normativas únicas y vigencia, trazabilidad, unidades, redondeo, tratamiento de datos faltantes y pruebas de invariantes; incluye el estado observado de cada motor.

**Parte I · Verificación:** typecheck, lint (0 errores), suite Vitest (326 archivos / 3.973 pruebas), build de producción y auditoría responsive (72 rutas aprobadas; 1.336 omitidas por sesión o exclusión) completados.

## [0.30.1] — 2026-10-22

Parche normativo y de exportación: corrección del reparto legal Fonasa/CCAF (febrero 2026), verificación RIDAA y traspaso completo de redes de agua potable, alcantarillado y cámaras al PDF de la memoria sanitaria, y codificación de pliegos especiales RIC (Parte C).

**Salud (RRHH)**

- Reparto CCAF / Fonasa corregido a 4,2% / 2,8% desde febrero 2026 (Decreto 18 de 2026). Actualizado en código, registro de vigencia (`vigenciaIndicadores.ts`), perfil de empresa y modal de liquidación.

**Ingeniería Sanitaria**

- Memoria PDF incluye la sección de verificación contra el RIDAA (DS N°50) con chequeos normativos visibles y conclusiones renumeradas.
- Traspaso completo de redes: las secciones de agua potable, alcantarillado y cámaras de inspección en el PDF ahora vuelcan los resultados reales calculados en pantalla (`redAPResult`, `sewerResults`, `camaraResults`).

**Pliegos RIC especiales (Parte C)**

- Textos oficiales de la SEC incorporados en `docs/normativa/ric/`.
- Pliegos RIC especiales codificados desde el texto oficial de la SEC (Res. Ex. N°33.877/2020 y versión 2024 del RIC N°15). Cada módulo cita el numeral del pliego; un dato que el proyectista no declara queda «verificar», nunca «cumple».

- Nuevos verificadores en `src/lib/electrico/pliegos/`: RIC N°08 (emergencia),
  N°09 (autogeneración sin inyección), N°11 (centros asistenciales, recintos
  educacionales, húmedos/mojados/piscinas/fuentes, baños, provisionales),
  N°12 (ambientes explosivos), N°13 (subestaciones), N°15 (recarga de
  vehículos eléctricos), N°16 (subsistemas de distribución), N°17 (operación y
  mantenimiento) y N°19 (puesta en servicio, Tablas 19.1 y 19.2.1).
- `verificarProyectoRIC` acepta bloques opcionales por pliego (`pliegos`) y
  agrega avisos «verificar» cuando el tipo de instalación o la potencia los
  activan (MT, local de reunión, ambiente explosivo, > 300 kW). `resumenHallazgos`
  informa `porVerificar`.
- Corrección: el RIC N°15 sí existe y está vigente (versión 2024). El catálogo
  de licencias SEC lo citaba como inexistente y atribuía a RIC N°13 y N°18
  materias que no tratan (generación distribuida, fotovoltaicas).
- `ricRules.ts`: los textos de RIC N°11, 12 y 13 ahora citan numerales; los
  destinos «estacionamiento» activan por defecto la regla de RIC N°12 (Anexo
  12.2: garajes con más de 5 vehículos y talleres) como hipótesis a confirmar.
- Tests: `pliegosEspeciales.test.ts` (32).
- Pendiente de cobertura: RIC N°11 secciones 7–15 y 17–22 (grúas, ascensores,
  data center, agrícolas, cercos, minería, flotantes, muelles, eventos,
  teatros, lugares públicos, letreros, deportivos, inteligentes); las tablas del
  PDF con maquetación degradada (RIC N°08 Tabla 8.3, N°11 tabla de baños,
  N°13 Tabla 13.3) deben confrontarse con el impreso.

## [0.12.0] — 2026-10-01

Control financiero automatizado, pasada de diseño sobre todo el módulo de
Finanzas y auditoría en profundidad de los 11 módulos del panel principal.
Desplegado en producción el 2026-10-01 (commit `3689ef9`).

**Control financiero**

- La recepción de una OC en bodega imputa el costo INCURRIDO en el CostLedger y
  crea la cuenta por pagar provisoria (`origen: "recepcion_oc"`). La factura real
  del proveedor, asociada a la OC, reemplaza a la provisoria.
- 3-way match Factura ↔ OC ↔ Recepción con badge en Cuentas por Pagar.
- Notas de Crédito/Débito (`/dashboard/finanzas/notas`) con validación contra el
  monto vigente de la factura y colección `finanzas_notas_dte` (reglas, plan y
  retención documental registrados).
- Libros de Compras y Ventas (`/dashboard/finanzas/libros`) con exportación CSV.
  Excluyen CxP provisorias y obligaciones de nómina.
- Se eliminó la cuenta por pagar duplicada que generaban dos suscriptores por cada
  liquidación.
- Avisos por correo de finiquito y contrato al trabajador, con botón explícito en
  RRHH y endpoints propios.

**Correcciones**

- Emisión de DTE desde Facturación: dejaba de enviar emisor inventado, RUT
  receptor de prueba y folio aleatorio; ahora usa el perfil de la empresa, el RUT
  validado del cliente y un folio entero obligatorio. Además enviaba el total con
  IVA como neto (el DTE salía 19% más caro que la factura registrada).
- Las obligaciones de nómina (sueldo líquido, Previred) quedan marcadas
  `origen: "nomina"`.

**Diseño**

- Hub, panel de alertas, Cuentas por Pagar/Cobrar, Facturación, Presupuestos,
  Tributario, F29, Tesorería, Flujo de Caja y Kanban migrados a tokens del
  sistema (`--status-*`); sin colores Tailwind estáticos ni hex de estado.
- Hub con KPIs reales (antes eran números fijos). Error boundary compartido
  (`ModuleErrorBoundary`). Tesorería responsive.
- Eliminados `FinanceModuleCard` (sin uso) y la página "Control Center"
  (marcador "Próximamente" expuesto).

**Navegación y rutas (auditoría de cierre, sep-2026)**

- Rutas muertas y cascarones reconectados a pantallas reales o eliminados:
  `ia` → Reportes, `crm/clientes|embudo` → Pipeline, `crm/cotizaciones` →
  Propuestas. Sin pantallas "Próximamente" ni 404 en el menú. CRM, Licitaciones
  y Centro de Abastecimiento vuelven a mostrarse en el menú.
- Retiradas las acciones y APIs de maqueta (`/api/email/enviar`,
  `/api/ia/sugerir-partidas` responden 501 explícito) y los toasts que
  simulaban éxito; `alert()` reemplazado por notificaciones.

**Correcciones de datos / servidor** (causa raíz: repositorios con SDK de
cliente invocados desde el servidor, o colecciones sin regla en Firestore)

- CRM: propuestas y cotizaciones sin reglas de Firestore (se denegaban todas);
  lectura normalizada de las dos formas históricas de propuesta y editor manual
  de ítems. **Requiere desplegar `firestore.rules`.**
- CPHS (comités paritarios) usaba `organizacionId` y no tenía regla; cierre de
  periodos de RRHH tampoco estaba autorizado.
- APU y maestro de recursos: `/api/apus` y `/api/resources` usan Admin SDK
  (antes fallaban sin sesión); el servidor calcula `costoDirecto` y el índice
  `recursosIds` al crear un APU.
- RRHH: PDF/generación/aviso de contratos y finiquitos por Admin SDK.
- Ley Karin: consulta pública de estado por Admin SDK con código aleatorio.
- Creación de proyecto desde el cliente (la acción de servidor fallaba).

**Diseño**

- 185 archivos del dashboard migrados de colores Tailwind estáticos a tokens
  del design system (`--bg-*`, `--text-*`, `--status-*`). Las páginas públicas
  (landing, auth) conservan su paleta propia a propósito.

**Panel principal — pasada de profundidad (oct-2026)**

- Proyectos: los documentos existían en tres formas y cada pantalla leía una; un
  proyecto recién creado salía en $0 o invisible. Normalizador único
  (`vistaProyecto`), avance real desde partidas, "Nuevo proyecto" por
  `POST /api/projects` (aplica el límite de plan) y mapa solo con coordenadas reales.
- Dashboard, Portafolio, Cierre, Estudio, Histórico: KPIs reales (se quitaron los
  inventados), CLP/UF/fechas con formato chileno, errores visibles.
- Licitaciones: guardado de seguimiento fallaba en silencio (`undefined` en Admin
  SDK); proyecto adjudicado nace con el modelo de dominio; intereses de mora corregidos.
- CRM: sin índice compuesto faltante, IVA del PDF (mostraba "$19"), oportunidad
  vinculada se actualiza al aceptar/rechazar propuesta, RUT validado.
- Finanzas: KPIs del hub salían siempre en 0 (comparación de tipo exacta); F29 cuadra
  con Libros; NC/ND aplicadas en CxC/CxP; flujo de caja sin doble conteo de nómina;
  conciliación con formato de cartola chileno; API de facturas con sesión real.
  La emisión DTE simulada se retiró (501 explícito).
- Abastecimiento: movimientos de bodega transaccionales; KPI "Comprometido" corregido.
- RRHH: asistencia sin índices inexistentes; hub legible en temas oscuros; fechas sin
  desfase de un día (`fechaChile`).
- Equipo/Organización/Mi Cuenta: roles con autoridad server-side (`roles_miembros`),
  cambio de rol, cupo del plan, perfil con RUT validado, Parámetros de solo lectura
  con las constantes reales, correo con reautenticación, eliminación de cuenta segura.
- Reglas: `integraciones` solo ADMIN; `proyectos` no se crea desde el cliente.
- Diseño: `--text-muted` cumple contraste AA (≥4.5:1) en los 10 temas; hover de
  bloques invertidos legible en temas oscuros.
- **Requiere desplegar `firestore.rules` e `firestore.indexes.json`.**

---

## [0.30.0] — 2026-10-22

Cierre de la auditoría normativa de las especialidades. Esta entrada declara
**también lo que quedó sin hacer**, porque es lo que impide que alguien firme
una memoria creyendo que se verificó algo que no se verificó.

**Parte A — Las pestañas de verificación guardan por proyecto**

- `VerificacionRIC`, `CortocircuitoRIC`, `VerificacionRIDAA` y
  `VerificacionDS66` guardaban todo en `useState`: el proyectista llenaba
  treinta campos, cambiaba de pestaña y los perdía. Ahora van a
  `proyectos/{id}/herramientas/{id}` (mismo servicio que el resto de las
  memorias), con autoguardado y paracaídas en LocalStorage.
- Cuatro ids nuevos en `HerramientaId`: `verificacion-ric`,
  `cortocircuito-ric`, `verificacion-ridaa`, `verificacion-ds66`.
- `VerificacionRIC` y `CortocircuitoRIC` reciben `projectId`; en modo
  herramienta suelta siguen funcionando en memoria.
- Migración real: un documento guardado con la forma anterior (el
  `ProyectoRIC` suelto, sin envoltorio) se reconoce y se convierte; si falta
  un campo, se completa con el valor inicial en vez de romper la pantalla.

**Parte D — Las verificaciones llegan al PDF que se firma**

- `ElectricalMemoGenerator`: nueva sección 5 «Verificación contra los pliegos
  técnicos normativos RIC», con una fila por exigencia (pliego, numeral,
  exigencia, detalle, estado). Las filas «No cumple» van visibles.
- Si **no** hay verificación registrada, el PDF lo declara: «NO SE REGISTRO
  UNA VERIFICACIÓN… este documento NO afirma cumplimiento normativo». Una
  memoria no puede callarse lo que no se verificó.
- `MemoriaElectrica` lee el estado guardado de la pestaña de verificación y lo
  recalcula con `verificarProyectoRIC`, para que el PDF diga exactamente lo
  que dice la pantalla (expediente SEC en ZIP y descarga suelta).
- `GasMemoGenerator`: nota **obligatoria** en la sección 8 mientras la bandera
  `LIMITES_PERDIDA_VERIFICADOS_CONTRA_TABLA_VIII` siga en `false`. Declara
  que la pérdida de carga admisible (120/150 Pa) no pudo contrastarse con la
  Tabla VIII del DS N°66 (imagen del Diario Oficial del 19-07-2007, no
  disponible en el texto de la BCN) y que la discrepancia 1,0 vs 1,4 mbar sigue
  pendiente. El valor que trae el cálculo no es verificación de cumplimiento.

**Parte E — Valores legales de RR.HH. verificados contra la fuente oficial**

- Los nueve valores del registro de vigencia se comprobaron uno por uno el
  2026-10-22. **Dos estaban equivocados**:
  - Tasa del SIS: 1,62 % → **1,78 %** (boletín de Previred de octubre 2026).
  - UTM de respaldo: 71.721 (septiembre) → **72.151** (octubre 2026, tabla
    UTM-UTA del SII). El fallback congelado iba una UTM atrasada.
- Confirmados sin cambio: IMM $553.553 (DT, Ley 21.830), topes 90 UF y
  135,2 UF, las siete tasas de AFP, cesantía, salud 7 %, mutual básica 0,93 %
  (ISL) y los tramos del impuesto único de segunda categoría (SII).
- Trazabilidad: la URL del impuesto único en el registro estaba rota (404) y
  se corrigió a `…/impuesto_2da_categoria/impuesto2026.htm`. La URL declarada
  para la jornada (dt.gob.cl) también devolvió 404, así que **su fecha no se
  movió**: no se puede afirmar que se revisó.

**Parte F — Estructural y mecánica de suelos: decir la verdad en pantalla**

- La advertencia de que el cálculo es pre-dimensionamiento existía solo como
  comentario en la cabecera del motor. Ahora hay un aviso con `B2BPanel` en la
  pantalla de Ingeniería Estructural: el resultado es de referencia, el
  período fundamental T* es una estimación empírica y no un análisis modal
  (Art. 6.2.4), y el proyecto ejecutivo lo firma un ingeniero civil
  estructural habilitado (DS N°10/2018, LGUC Art. 17).
- La tarjeta del módulo Estructural decía «NCh 433:2026» como si esa revisión
  rigiera. No está oficializada por decreto supremo MINVU: el motor implementa
  la NCh433.Of1996 Mod.2009 (DS61/2011). Corregido el rótulo, el badge de la
  pantalla y la malla de formación.

**Quedó SIN hacer en 0.30.0**

- **Parte B** (aviso de proyectos con cálculos anteriores a 0.28.0, con
  descarte por proyecto y auditoría): no implementado.
- **Parte C** (pliegos RIC N°01, N°04, N°08, N°09, N°11, N°12, N°13, N°15,
  N°16, N°17 y N°19): no implementado. El índice oficial de los 19 pliegos se
  confirmó en la SEC (Resolución Exenta N° 33.877/2020, Diario Oficial
  12-01-2021, CVE 1877968) y los textos se descargaron y extrajeron, pero no
  se codificó ningún pliego nuevo.
- **Parte D, tramo sanitario**: la tabla de chequeos del RIDAA todavía no
  llega al PDF de la memoria sanitaria. El eléctrico y la nota del gas, sí.
- **Parte F, PDF estructural**: no hay generador de PDF estructural, así que no
  hay dónde poner el descargo.

---

## [0.29.0] — 2026-10-22

Ingeniería sanitaria y de gas verificada contra el RIDAA (DS MOP 50) y el
DS MINECON 66.

**Agua potable y alcantarillado (RIDAA)**

- Nuevo `src/lib/sanitario/ridaa/`: Anexos 3 (gasto instalado), 4 (consumos), 5 (UEH por clase), 6-A (descargas verticales), 6-B (colectores horizontales), 7 (ventilación) y 10-B (escurrimiento), más reglas de los Arts. 52, 55-56, 84, 87-99, 103 y 105. Es la fuente única para los cuatro motores sanitarios.
- Corregido: el QMP usaba la suma de los dos mayores QI para 3 o más artefactos; ahora aplica QMP = 1,7391·QI^0,6891 (Art. 52 b). La tabla de QI no coincidía con el Anexo 3 (inodoro 6 en vez de 10 L/min, etc.).
- Corregido: selección de medidor por consumo y por QMP (el mayor) y pérdida K = 0,036·(QMP/C)².
- Corregido: capacidades de alcantarillado desde el Anexo 6-B (antes tabla propia); pendientes 3-15 % con justificación para 1-3 %; no se admite reducción de diámetro aguas abajo; distancia entre cámaras.
- Dotaciones diarias según Anexo 4.
- Nuevo panel «Verificación contra el RIDAA» en la memoria sanitaria.
- 34 pruebas nuevas (`ridaaSanitario.test.ts`). Se reemplazó el test 5 de `sanitary.test.ts` (asumía una regla QMP→m³/día que el Art. 52 c.b no establece).

**Gas (DS 66)**

- Nuevo `src/lib/gas/ds66/`: clases de presión, material según presión, reguladores, velocidad sobre la presión de abastecimiento directo, prueba de hermeticidad (78.3.5), cilindros de GLP (Arts. 62-64) y recintos (Art. 70).
- Corregido: factores de simultaneidad inventados (100/75/50/25 %) reemplazados por 1,0 por defecto, con factor explícito opcional.
- Corregido: citas normativas erróneas en validadores, memoria en pantalla y PDF.
- La pérdida de carga admisible (120/150 Pa) sigue **sin verificar**: la Tabla VIII del DS 66 es una imagen del Diario Oficial y no está en el texto de la BCN. Marcado con `LIMITES_PERDIDA_VERIFICADOS_CONTRA_TABLA_VIII = false`.
- Nuevo panel «Verificación contra el DS N°66» en la memoria de gas. 18 pruebas nuevas (`ds66Gas.test.ts`).

**Pendiente de confirmar**: presión mínima en artefacto con abastecimiento desde matriz (se mantiene 4 m.c.a., marcado); filas con error de imprenta en los Anexos 6-B (secundaria Ø50) y 7 (Ø175), tratadas de forma conservadora.

**Build**

- `tsconfig.json` ya no incluye `.next/dev/types/**/*.ts` en el typecheck. Los
  tipos de rutas que genera `next dev` se escriben de forma no atómica y un
  `next dev` corriendo (o un borrado de `.next` mientras escribe) los deja
  truncados: el `npm run build` fallaba con errores de sintaxis en
  `routes.d.ts`/`validator.ts` — archivos generados, ajenos al código — y en
  rutas que nadie había tocado. El proyecto no usa ninguno de esos tipos
  (`RouteContext`, `PageProps`, `AppRouteHandlerRoutes`), y `.next/types` —que
  genera el propio build— sigue incluido. El build de producción dejó de
  depender de un servidor de desarrollo ajeno.

## [0.28.0] — 2026-10-22

Ingeniería: el módulo eléctrico se contrastó línea por línea con los 19 pliegos
RIC vigentes (Decreto N°8/2019, Res. Ex. SEC N°33.877/2020) y se corrigieron
errores de cálculo en eléctrico, agua potable y gas que daban resultados
favorables sin serlo.

**Errores de cálculo corregidos**

- **Gas:** la pérdida de carga de Renouard en baja presión subestimaba ~11,5
  veces (coeficiente 20160 «mm c.a.» dividido por 10,197). Ahora
  `ΔP[mbar] = 23200·d·L·Q^1,82 / D^4,82`, contrastado con Darcy-Weisbach.
  Las redes de gas calculadas antes de esta versión deben recalcularse.
- **Agua potable:** la pérdida de carga usaba un coeficiente mal escalado (~10⁶
  veces menor), por lo que la presión residual casi nunca bajaba y todas las
  redes «cumplían». Ahora Hazen-Williams con diámetro interior real del tubo.
- **Eléctrico:** un circuito monofásico en un tablero trifásico se auditaba a
  380 V (corriente subestimada 42 %); la demanda de la Tabla 3.1 se aplicaba a
  la fuerza (reducía el empalme); el conductor de tierra se calculaba como S/2
  sobre 16 mm² en vez de la regla del Anexo 6.7; el factor de ocupación de
  ductos usaba 53/31/33 % en vez de 50/33/33 % (Tabla 4.21); la tabla de
  empalmes trifásicos se cortaba en 160 A; el factor de agrupamiento contaba el
  conductor de tierra; el desequilibrio de fases se calculaba por índice.

**Eléctrico — capa normativa de los pliegos** (`src/lib/electrico/pliegos/`)

- Tablas oficiales: 4.4 (capacidad de corriente 70/90 °C, métodos A1–F), 4.6,
  4.7, 4.17/4.19/4.21 (tuberías), Anexo 1.3 (empalmes hasta 1000 A / 612 kW),
  Tablas 3.1 y 3.2 (demanda y simultaneidad), RIC N°07 (motores), Anexo 6.7
  (conductor PE), RIC N°06 (límites 20/80/5 Ω), Anexo 10.1 (iluminación).
- Alimentadores con secciones hasta 240 mm², mínimo 4 mm², separación de
  fuerza/alumbrado y selección de empalme normalizado.
- Cortocircuito por impedancias (IEC 60909 simplificado) con verificación de
  poder de corte, disparo magnético y esfuerzo térmico del cable.
- Verificador de proyecto contra los pliegos (N°02, 03, 05, 06, 10, 14, 18) con
  cita de numeral.
- Dos pestañas nuevas en Ingeniería Eléctrica: «Cortocircuito» y «Verificación RIC».

**Otras especialidades**

- Térmico: método combinado ISO 6946 para elementos heterogéneos, cámaras de aire,
  puentes térmicos lineales y riesgo de condensación superficial.
- Puesta a tierra: límite de servicio 20/80 Ω según condiciones, protección
  R ≤ V_S/I0 y subestación MT 5 Ω, con numeral citado.

**Pendiente conocido:** estructural sigue siendo un predimensionamiento
simplificado; el límite de presión de gas de DS N°66 (1,0 vs 1,4 mbar según
fuente) debe confirmarse con el instalador SEC.

---

## [0.27.1] — 2026-10-21

Correcciones que salieron de recorrer el ERP completo con una empresa ficticia
(registro, panel, ~145 pantallas, alta de trabajador, portal por RUT y
liquidaciones), corriendo ObraPro con Firebase local.

**Errores que afectaban a empresas reales**

- **Alta de trabajador sin correo ni teléfono**: la pantalla «Registrar nuevo
  trabajador» guardaba el contacto dentro de un objeto `contacto` que nadie lee.
  El trabajador quedaba sin correo, teléfono ni dirección y sus liquidaciones
  nunca se le enviaban. Ahora se guarda donde lo lee toda la app; además se
  agregó el campo **correo personal** (no existía en el alta) y la profesión.
- **La empresa pagada seguía como «gratis» en el token**: el plan solo se
  estampaba en la sesión al registrarse, así que tras contratar, las reglas de
  Firestore bloqueaban RR.HH., finanzas y abastecimiento («PERMISSION_DENIED»).
  `/api/billing/status` ahora re-estampa el plan vigente y el panel refresca la
  sesión solo.
- **La cabecera decía «Admin (Personal)» en vez del nombre de la empresa**: el
  navegador no puede listar organizaciones (las reglas lo impiden) y caía al
  espacio personal. Nuevo `GET /api/org/mis-organizaciones` (Admin SDK).
- **Subcontratos y Aprobaciones de pago no cargaban** (permission-denied): la
  consulta no filtraba por organización.
- **Cupo de inicio de sesión agotado navegando**: cada carga de página hacía
  `POST /api/auth/session`, que comparte el límite de 10/min por IP con el
  login. Abrir ~10 pantallas en un minuto (o una oficina detrás de la misma IP)
  daba 429 y dejaba una fila por página en el registro de accesos. Ahora solo
  se envía cuando el token cambia (o cada 40 min, y siempre en `/login`).
- Errores técnicos de Firestore ya no se muestran tal cual al usuario
  (`mensajeErrorUsuario`).
- El menú lateral tenía un nombre y correo personales escritos como respaldo.

**Seriedad del producto**

- Fuera de la vista lo que no existe: el plan Enterprise ya no ofrece funciones
  «(próximamente)»; Integraciones oculta las que están en desarrollo; la ficha
  de obra ya no enlaza Calidad ni Documentación (pantallas «aún no disponible»)
  y el hub de Ingeniería ya no muestra BIM. Un test impide volver a enlazar una
  pantalla en construcción desde la ficha.
- Baldosas de la ficha de obra: «Presupuesto» ya no se corta letra a letra.

**Pruebas con Firebase local**

- La app se conecta a los emuladores de Auth, Firestore y Storage con
  `NEXT_PUBLIC_USE_EMULATORS=1`, **solo fuera de producción** (doble candado:
  bandera + `NODE_ENV`). `npm run emuladores` y `e2e/emuladores.env.example`.
  Permite probar el ERP completo con datos ficticios sin cuentas reales.

---

## [0.27.0] — 2026-10-21

Acceso seguro con RUT, liquidaciones al correo real de la ficha y endurecimiento
del panel de empresas (Parte C detrás de bandera).

**Portal del trabajador — entrada solo con RUT**

- El login del portal pide **RUT + contraseña**, sin correo. El RUT se valida con
  el dígito verificador (módulo 11) antes de tocar Firebase: un RUT inválido
  responde 400 sin gastar un intento de acceso.
- `/api/portal/login` resuelve la cuenta por RUT: cuenta el límite por cuenta
  sobre el correo sintético canónico y luego busca la ficha por RUT, usando su
  correo de portal real si ya tiene uno vinculado. El correo resuelto nunca se
  expone al cliente; el mensaje de error es siempre «RUT o contraseña
  incorrectos.»
- **Bloqueo progresivo por RUT**: 10 fallos en 15 minutos bloquean los intentos
  durante 15 minutos (colección `portal_bloqueos`, solo Admin SDK). El conteo va
  por RUT canónico y no depende de que la cuenta exista, así que no sirve para
  averiguar qué RUT están registrados. Al bloquearse, si la ficha tiene un
  correo real, se le avisa. Un fallo durante el bloqueo no lo extiende.
- **Registro de accesos del portal** (`portal_accesos`): resultado (entró,
  clave incorrecta, bloqueado), hora, IP truncada y dispositivo, con el RUT
  enmascarado. RR.HH. los ve en la ficha del trabajador («Últimos accesos al
  portal»).
- **«¿Olvidaste tu contraseña?» por RUT** (`/api/portal/recuperar`): el
  trabajador escribe su RUT y el enlace de un solo uso se envía al correo REAL de
  su ficha, nunca a uno que mande quien llama. La respuesta es siempre la misma
  (exista o no el RUT, tenga o no correo) y hay límite por IP y por RUT. Sin
  correo registrado, la pantalla indica pedir el restablecimiento a RR.HH.

**RUT — un solo validador en todo el ERP**

- `src/lib/rut.ts` es la fuente única (cuerpo de 7-8 dígitos, rechazo de todos
  los dígitos iguales, dígito verificador módulo 11). Los validadores que había
  repartidos (`utils`, `planNomina`, `security/rut`, `abastecimientoService`,
  `dtChileService`) delegan en él.
- `InputRut` es el campo único de RUT: formatea mientras se escribe, marca el
  dígito verificador incorrecto y se usa en el alta de trabajador y en el
  registro de empresa.

**Liquidaciones al correo real**

- `correoDeTrabajador` fija una sola regla de destinatario: correo personal →
  correo de empresa → correo de portal **solo si es real**. El correo sintético
  `@portal.obrapro.cl` nunca es destinatario. Antes iba primero, así que la
  liquidación de un trabajador habilitado por RUT se enviaba a una dirección que
  no existe, Resend la aceptaba y `notificadaEn` quedaba marcado sin que nadie
  reintentara.
- Las rutas de vacaciones (aprobar/rechazar) usaban el mismo orden defectuoso;
  ahora usan la regla única. Contratos y finiquitos ya la usaban.
- `habilitarPorRut` valida el RUT con el validador único: un RUT con el DV malo
  ya no crea una cuenta que el login nunca podría canjear.
- **Estado de entrega persistido** (`envioCorreo` en la liquidación): enviada,
  sin correo registrado o error con su motivo. La tabla de liquidaciones lo
  muestra («Sin correo registrado», «Error al enviar») en vez de un genérico
  «Emitida sin avisar». `notificadaEn` sigue escribiéndose solo si el proveedor
  aceptó el envío.
- **Enviar todas** (`/api/rrhh/liquidaciones/emitir-lote`): emite y avisa las
  liquidaciones de un periodo de a tramos de 20, en serie y con pausa (Resend
  admite ~2 correos/s). Es idempotente: lo ya avisado y lo firmado se omite, así
  que repetirlo tras un corte no duplica correos. Un fallo no detiene al resto.
- **Pre-cierre**: avisa qué trabajadores activos no tienen correo real y por lo
  tanto no recibirán su liquidación por correo.
- **`npm run correo:prueba -- tu@correo.cl`**: envía una liquidación ficticia
  para comprobar Resend y el dominio remitente antes de la nómina real.

**Panel de empresas — endurecimiento (Parte C)**

- **Contraseña**: `validarClavePanel` exige mínimo 10 caracteres con letra y
  número, y rechaza las claves obvias, el mismo carácter repetido, el correo y
  el RUT. La misma función valida en la pantalla y en el servidor; antes vivía
  suelta en el login con mínimo 8 y sin control en el servidor.
- **Correo verificado en el servidor** (`emailVerificado.ts`): se exige en
  `verificarSesionStaff`, `verificarSesionStaffPorIdToken`, `assertAccesoProyecto`
  y las rutas de `/api/org` que gestionan membresía. Google queda exento (ya
  viene verificado).
- **Revocación de sesiones** (`verificacionRevocada.ts`): se comprueba con
  `checkRevoked`, cacheado por uid 60 s. La ventana de un token revocado que
  todavía pasa una ruta sensible baja de 60 minutos a 60 segundos sin pagar una
  consulta de red en cada request.
- **RUT único de empresa**: el alta de organización pasa al servidor
  (`/api/org/crear`); el RUT se valida y se guarda normalizado, y su unicidad se
  comprueba en una transacción sobre un documento reclamo
  (`rut_empresas/{rut compacto}`), porque Firestore no tiene índices únicos.
- **Registro de accesos** (`/dashboard/configuracion/seguridad`): hora, IP y
  dispositivo de cada acceso al panel, con aviso por correo la primera vez que
  aparece un equipo. La huella no depende de la IP.
- **Segundo factor TOTP detrás de `NEXT_PUBLIC_MFA_TOTP=1`**: la política (roles
  `SUPER_ADMIN`, `ADMIN` y `RRHH`; 7 días de gracia) es una función pura y
  testeada. Encenderlo requiere activar Identity Platform y el proveedor TOTP en
  la consola de Google Cloud.

**Pantallas sin restos de demo**

- «Entrar como invitado» ya no abre una sesión muerta cuando el acceso anónimo
  está desactivado en Firebase: muestra un mensaje claro.
- Estados de pago: «Generar desde avance» lleva a la creación real del EDP.
- Cubicación: se quitaron tres botones deshabilitados «Próximamente».
- Se eliminó la página `proyectos/gantt-demo`, que estaba publicada en
  producción con datos de ejemplo.

**Requiere desplegar `firestore.rules` e `firestore.indexes.json`** (colecciones
`rut_empresas`, `accesos_panel`, `portal_bloqueos` y `portal_accesos` solo Admin
SDK; índice compuesto `accesos_panel` por `uid` + `fecha`).

---

## [0.26.4] — 2026-10-21

Falla en producción: el historial de marcas del portal del trabajador
(`GET /api/portal/asistencia`) respondía 500 mientras el índice compuesto de
`marcajes_asistencia` no existía o se estaba construyendo.

**Portal del trabajador**

- Si Firestore responde `FAILED_PRECONDITION` (falta índice), la ruta lee las
  marcas sin `orderBy` (tope 1.000) y las ordena en memoria. Deja un aviso en
  el registro para que se despliegue `firestore.indexes.json`. El índice sigue
  siendo el camino normal.
- `?limite=` se respeta también en ese respaldo.
- Dos tests nuevos en `route.test.ts`.

**Eventos de dominio y remuneraciones**

- **`eventBus` y `ComplianceGate` sin campos `undefined`:** se filtran con
  `sinUndefined` antes de llamar a `setDoc` en `domain_events`. Anteriormente,
  liquidar o activar a un trabajador sin obra asignada (`obraId` o `proyectoId`
  indefinido) arrojaba un error de Firebase en consola: «Unsupported field value:
  undefined (found in field context.obraId / payload.obraId)».
- Test de regresión `eventBus.sinUndefined.test.ts`.

---

## [0.26.3] — 2026-10-21

Falla en producción: no se podía cerrar la nómina de un trabajador sin obra
asignada.

**RR.HH.**

- **`HRRepository` ya no escribe campos `undefined`:** `saveLiquidacion` y las
  dos escrituras de asistencia pasan por `sinUndefined` antes del `batch.set`.
  Antes, un `proyectoId` vacío hacía fallar todo el guardado con «Unsupported
  field value: undefined» (`liquidaciones_sueldo/{trabajadorId}_{periodo}`).
- Test de regresión `HRRepository.sinUndefined.test.ts`.

---

## [0.26.2] — 2026-10-20

Cierre de brechas de seguridad críticas identificadas en auditoría: revocación
de refresh tokens al cerrar sesión, verificación estricta de correo en
aceptación de invitaciones a organizaciones y protección contra ataques de
temporización (timing attacks) en la autenticación de todos los endpoints de
cron jobs.

**Seguridad y Sesiones**

- **Revocación de tokens en logout (`DELETE /api/auth/session`):** al cerrar sesión
  se invoca `adminAuth().revokeRefreshTokens(decoded.uid)` para invalidar
  cualquier sesión activa previa del usuario, mitigando riesgos de secuestro o
  reutilización de tokens.
- **Validación de identidad en invitaciones (`POST /api/org/join`):** se verifica
  que el correo del usuario autenticado coincida estrictamente con `emailInvitado`,
  impidiendo que un token de invitación sea canjeado por un tercero no autorizado.
- **Timing-safe en Cron Jobs (`src/lib/infrastructure/apiError.ts`):** se
  centraliza la validación de `CRON_SECRET` mediante `verificarSecretoCron()` usando
  `crypto.timingSafeEqual`, previniendo ataques de análisis de tiempo en los endpoints
  `/api/cron/indicadores-chile`, `/api/cron/mercado-publico/licitaciones`,
  `/api/cron/reporte-semanal` y `/api/cron/vencimientos-rrhh`.

---

## [0.26.1] — 2026-10-20

Tres fallas que estaban rompiendo funciones en producción: el historial de
asistencia del portal y los documentos de RR.HH. no cargaban por índices de
Firestore que nunca se crearon, la IA (asistente técnico, academia, copiloto y
análisis de bases de licitación) estaba caída porque el modelo estaba escrito a
mano con nombres que Google retiró, y el login del portal no tenía límite de
intentos propio. Se fusionan las ramas `fix/ia-modelo-e-indices` y
`fix/responsive`.

**Firestore — índices que faltaban (producción estaba fallando)**

- `marcajes_asistencia` (trabajadorId ↑, timestamp ↓): el historial de asistencia
  del Portal del Trabajador respondía `FAILED_PRECONDITION` (63 errores en Vercel).
- `liquidaciones_sueldo` (organizationId ↑, trabajadorId ↑, periodo ↓): los
  documentos del trabajador en RR.HH. fallaban igual (2 errores en Vercel).
- **Requiere desplegar `firestore.indexes.json`** (`npx firebase deploy --only
firestore:indexes`).

**IA — un solo modelo configurable**

- `/api/ai`, `/api/gemini/chat` (academia), `/api/copiloto` y el análisis de bases
  de licitación tenían el modelo escrito a mano (`gemini-1.5-flash`, `1.5-pro`,
  `2.5-flash`). Google los retiró para proyectos nuevos (404) y la variable
  `GEMINI_MODEL` no los afectaba: las cuatro funciones estaban caídas aunque la
  variable de Vercel estuviera bien.
- Ahora todas usan `modeloActual()`; el valor por defecto pasa a
  `gemini-3.8-flash` y se cambia desde `GEMINI_MODEL` en Vercel.
- Test de regresión: ningún archivo fuera de `lib/ai/asistentes/gemini.ts` puede
  nombrar un modelo Gemini escrito a mano.

**Login y pantallas**

- Login roto por 429: cada visita anónima mandaba `DELETE /api/auth/session` y los
  enlaces a `/login` se precargaban, gastando el cupo de 10/min por IP del proxy.
  Ahora el `DELETE` solo sale si este navegador creó la cookie (o al cerrar sesión)
  y los enlaces a `/login` no se precargan.
- Auditoría responsive automática (`npm run test:responsive`): ninguna pantalla
  pública se descompagina de 320 a 1920 px. Selector de tema en modo oscuro, áreas
  táctiles de 44 px, cubicación en celular y barra lateral a 9.5 px.

---

## [0.26.0] — 2026-10-17

Experiencia de marcación de asistencia en terreno 10/10 en el Portal del
Trabajador (botón táctil grande, reloj en vivo en hora chilena, apertura de cámara
y foto de comprobación en obra sin bloqueo por GPS), aviso claro de PIN de firma
bloqueado, y motor nativo FIEBDC-3 (.bc3) de ObraPro para importación y
descomposición de presupuestos y cubicaciones estándar de la industria.

**Portal del Trabajador y Asistencia en Terreno**

- Marcación táctil inmediata: botón grande y claro con la acción siguiente
  (Entrada, Colación, Salida) ubicado en el primer plano de la pantalla, pensado
  para uso con una sola mano o guantes en faena.
- Reloj en vivo oficial: segundero y hora oficial de Chile en tiempo real
  (`HH:mm:ss`) para certeza total del trabajador al registrar su jornada.
- Foto en obra con apertura de cámara: botón rápido para abrir la cámara del
  celular (selfie o faena con EPP) con compresión automática en cliente
  (~30-50 KB) que adjunta la evidencia visual al comprobante sin consumir datos.
- Marcación no bloqueante por ubicación: si el trabajador no tiene señal GPS,
  desactiva la geolocalización o se encuentra fuera del radio de 80 m de la obra
  (subterráneos, galpones o faenas remotas), la marca se registra exitosamente.
- Trazabilidad y auditoría RR.HH.: las marcas fuera de geocerca o sin coordenadas
  se anotan con su advertencia y distancia real en `motivoManual` con
  `dentroGeocerca: false`, permitiendo al departamento de personal revisar y validar
  sin perjudicar el registro de jornada del trabajador.
- Bloqueo de PIN de firma: tras 5 intentos fallidos, el portal informa con
  claridad el bloqueo (código HTTP 423) e instruye contactar a RR.HH. o al
  administrador de la obra para el restablecimiento seguro de la clave.

**Presupuestos y Cubicaciones**

- Motor nativo FIEBDC-3 de ObraPro (`bc3Engine.ts`): importador y analizador de
  archivos de intercambio estándar (.bc3) FIEBDC-3/2020.
- Soporta registros `~V` (cabecera y codificación), `~C` (conceptos, naturalezas:
  Mano de Obra, Materiales, Maquinaria, Subcontratos, Partidas y Capítulos),
  `~D` (descomposiciones y rendimientos de APUs), `~T` (textos y especificaciones)
  y `~M` (mediciones y líneas de detalle de cubicación).
- Estructuración automática del árbol EDT/WBS jerárquico, cálculo de costo directo
  y compatibilidad inmediata con el gestor de proyectos y presupuestos de ObraPro.

**Documentación Laboral**

- Anexos de contrato (Art. 5 Código del Trabajo) y Cartas de aviso de término de
  contrato (Art. 162 CT) con generación de PDF server-side integrada.

---

## [0.25.0] — 2026-10-15

Portal del Trabajador rehecho de punta a punta: una sola identidad ObraPro en
todas las pantallas, sin errores de fecha y con lo que un trabajador necesita
en la obra. Pensado para el celular (probado a 360, 820 y 1366 px).

**Identidad y coherencia**

- Todas las páginas usan un mismo kit (`src/components/portal/ui.tsx`): papel,
  tinta y grises; naranjo solo como marca; esquinas rectas, sin sombras, sin foto
  de fondo; texto de lectura en tipo oración y acción principal en tinta.
- Menú: barra inferior Inicio · Asistencia · Pagos · Documentos · Más, y menú
  lateral agrupado en escritorio. «Más» lista todo lo demás.
- Fechas centralizadas (`src/lib/portal/fechas.ts`, hora de Chile): se acabó el
  «Invalid Date» en Inicio, Asistencia y Documentos, y la caída de Historial.

**Qué hay para el trabajador**

- Inicio: jornada de hoy, última liquidación, vacaciones y firmas pendientes.
- Asistencia con estado del día y qué hacer si no puede marcar; Historial con
  comprobante por marca (hora, obra, código de verificación).
- Solicitudes: saldo de vacaciones, pedir vacaciones, y **Licencias y permisos**
  (nuevo, desde `rrhh_ausencias`; no se muestran notas internas).
- Remuneraciones por año con el detalle de lo ganado y descontado, PDF y firma.
- Documentos: por firmar, contratos y anexos, finiquitos, **certificados de
  antigüedad y de cotizaciones** (PDF con logo de la empresa), seguridad (ODI y
  EPP) y documentos de la empresa (reglamento interno y póliza de mutual).
- **En caso de accidente** (nuevo): paso a paso según la Ley 16.744 con la mutual
  de la empresa y teléfonos verificados en los sitios oficiales (15-oct-2026).
- Perfil, Mi empresa, Ley Karin, Mis datos y Derechos sobre mis datos con el mismo
  lenguaje claro.

**Correcciones de fondo**

- «Firma electrónica avanzada» pasa a **firma electrónica simple (Ley 19.799)**,
  que es lo que realmente es.
- Cambiar el PIN de firma ahora exige el PIN actual (antes bastaba tener la
  sesión abierta en el celular).
- «Mis datos» mostraba siempre 0 liquidaciones (argumentos invertidos) y la
  asignación familiar vacía.
- El QR de los PDF de contrato siempre decía «no encontrado»; ahora se verifica.
- El comprobante de feriado apuntaba a una ruta de personal que el trabajador no
  podía abrir.
- Las rutas de Storage nunca salen del servidor; las respuestas del portal van
  sin caché; el perfil valida lo que se guarda.
- El GET de asistencia ya no entrega coordenadas GPS.
- En el Historial se quitó una cita legal que no pude verificar.

**Sin validar con datos reales:** documentos de seguridad (ODI/EPP) y copia
escaneada del contrato (ningún proceso del repo los sube hoy, pueden salir
«no disponibles»); teléfono de Mutual de Seguridad (1407 y 02 2779 4778) sacado de
una página oficial antigua, confirmar en el sitio actual; certificados: el de
antigüedad lleva la línea de firma en blanco, igual que en el panel; recuperar
contraseña usa un correo interno, por eso el portal indica pedirla a RR.HH.
Pendiente: asistencia sin señal (cola de marcas) y revisión en un celular real.

## [0.24.0] — 2026-10-14

Cinco asistentes de obra, un centro de asistentes dentro de cada proyecto y
limpieza de la identidad visual (temas, componentes sobrantes, enlaces rotos).
Regla común: el código calcula las cifras; la IA solo redacta o clasifica, y
toda cita a un documento se comprueba contra su texto. Todo lo que genera la IA
nace como borrador y pasa por revisado y emitido; nada se envía solo.

**Asistentes de obra** (`/dashboard/proyectos/[id]/asistentes`)

- Centro de asistentes con el uso de IA del mes y acceso a los cinco; ítem
  «Asistentes» en el menú de la obra (el antiguo «Asistente IA» pasó a «Copiloto IA»).
- **Lookahead de 3 a 6 semanas**: cruza cronograma, compras (solicitudes y OC),
  consultas de diseño (RDI), cuadrillas y permisos. «Lista» significa «sin
  restricciones registradas», no «verificada en terreno». Funciona con cualquier
  plan; solo el resumen redactado exige plan con IA. Importa cronogramas desde
  Excel (formatos tipo MS Project y P6), exporta Excel y PDF y crea tarjetas en
  el Plan semanal desde una restricción.
- **Secretario de reuniones**: agenda armada con los datos de la obra (incluye
  las restricciones abiertas del Lookahead), acta con citas verificadas contra
  la transcripción (.txt, .vtt, .srt, .docx o texto pegado; no transcribe
  audio), compromisos con seguimiento, PPC semanal calculado por el sistema,
  correo en borrador y PDF del acta.
- **Reporte del domingo**: informe semanal con curva S, SPI, PPC, partidas
  atrasadas, fotos e incidencias; borrador automático los domingos desde las
  18:00 hora de Chile (cron, exige `CRON_SECRET`); PDF y envío por correo apagado
  por defecto.
- **Revisor de contratos**: riesgos con cláusula y página, multas calculadas por
  código, conflictos entre documentos y lo que no está; informe en PDF. Máximo
  4 MB por archivo, 8 documentos y 400 páginas por revisión; PDF escaneado
  queda excluido (no hay OCR).
- **Cerebro del expediente**: preguntas y comparaciones sobre los PDF de la obra
  con cita verificada, versionado de documentos y chat por usuario. Sin
  embeddings: búsqueda léxica (BM25) con sinónimos.
- Infraestructura común (`src/lib/ai/asistentes/`): salida estructurada,
  verificación de citas, cuota mensual por organización (`uso_ia`), defensa
  contra instrucciones ocultas en documentos y reintento con devolución de
  cuota si el modelo falla.
- Reglas de Firestore: `asistente_*` y `uso_ia` solo se escriben desde el
  servidor. La regla comodín de `proyectos/{id}/{coleccion}` ahora excluye
  `asistente_*` desde dentro (con reglas en OR, un bloque aparte no restringía).

**Identidad y limpieza**

- Solo dos temas (ObraPro claro y Grafito); los temas antiguos guardados se
  convierten solos. Sin sombras ni esquinas redondeadas por defecto; el estado
  «info» pasa a gris.
- Se eliminaron 55 archivos sin uso (componentes huérfanos, maquetas, capturas,
  la ruta `licitacion/`) y 7 reportes de junio pasaron a `docs/archivo/`.
- El centro de Proyectos ya no tiene enlaces a páginas inexistentes
  (alertas/reportes/recursos); se quitó la tarjeta «Supervisión Global» (no tenía
  datos) y las etiquetas BI/Pro.
- Se quitaron del menú de la obra «Calidad» y «Documentación» (eran páginas
  «no disponible») y la mención del proveedor de IA en el Copiloto.
- `analizar-bases` de Licitaciones lee los PDF por página con el mismo lector
  de los asistentes: las bases ya analizadas se vuelven a analizar una vez.

**Sin validar contra servicios reales** (solo con simulaciones y emulador):
modelo de IA real, envío de correo, cron en Vercel, exports reales de P6/MS
Project, revisión visual de los PDF, y los asistentes con documentos reales.
Antes de ofrecerlos a clientes hay que probar cada uno con una obra real.

**Variables de entorno necesarias:** `GEMINI_API_KEY` (y opcional `GEMINI_MODEL`),
`CRON_SECRET`, clave de Resend para correos.

## [0.23.0] — 2026-10-14

Rediseño del panel y de la página pública con la identidad ObraPro: tinta,
papel y grises, con el naranja como único acento. Sin colores por sección, sin
etiquetas CORE/PRO y sin afirmaciones que el producto no cumple.

**Menú y barra del panel**

- Menú plano de 11 ítems (Inicio · Comercial · Obras · Administración) con una
  sola fuente: `src/config/navegacion.ts`. Lo usan el menú lateral, la barra
  inferior móvil y el buscador ⌘K. El rol oculta ítems; el plan los muestra con
  candado y lleva a Facturación.
- "Maquinaria y activos" aparece por primera vez en el menú (el módulo existía
  sin entrada).
- El buscador del menú, que no hacía nada, ahora abre ⌘K. El usuario del pie
  viene de la sesión (antes decía "Jonathan Orellana" para todos).
- Barra superior que cabe a 360 px; menú móvil con Escape, foco atrapado y sin
  scroll de fondo; riel de obra con pestañas horizontales en teléfono y altura
  correcta en tablet; app a ventana completa (sin marco decorativo).
- Se quita el correo del dueño escrito en el código de verificación de email.

**Landing y login**

- Nueva landing sobria con tokens propios (`landing.css`, `--lp-*`) que no
  depende del tema guardado del ERP; Sora real (reemplaza a Outfit).
- Contenido honesto: sin SII, uptime, backups, firma avanzada, testimonios,
  teléfono ni dirección no verificados; precios desde `CATALOGO_PLANES`.
- El formulario de demo ahora guarda los contactos de verdad: `POST /api/leads`
  (zod, límite de uso, honeypot) → colección `leads` (ver `DATA_MODEL.md`).
- Login: sin avisos duplicados, aceptación de Términos en el registro, enlaces
  al Portal y de vuelta al inicio, etiquetas accesibles.
- Se eliminan componentes sin uso (Navbar, MetricsStrip, SocialProof,
  Integrations, GlassCard, PageBackground, AuthLayout, WorkspaceSwitcher).

**Pendiente conocido:** `e2e/tests/landing.spec.ts` busca textos de la landing
anterior; nadie lee aún los contactos de `leads` (falta aviso por correo).

---

## [0.22.0] — 2026-10-14

RRHH etapa 2, primera parte: licencias médicas, permisos legales y feriado
progresivo, conectados a la liquidación de sueldo.

- **Licencias y permisos** (RRHH → Licencias y permisos, nueva pantalla):
  licencia médica con folio y tipo (DS 3/1984), permisos del Art. 66 por
  fallecimiento (Ley 21.441: hijo 10 días corridos, cónyuge 7 corridos, hijo en
  gestación 7 hábiles, padre/madre/hermano 4 hábiles), nacimiento (Art. 195,
  5 días), matrimonio o AUC (Art. 207 bis, 5 hábiles) y permisos con o sin goce.
  Propone la fecha de término legal, avisa si se exceden los días legales y no
  deja registrar dos ausencias que se crucen. No se borran: se anulan.
- **Liquidación**: el modal y el cierre masivo descuentan los días de licencia
  (los paga la COMPIN, la Isapre, la CCAF o la mutual) y de permiso sin goce;
  colación y movilización se pagan por los días remunerados. La liquidación
  guarda los días de licencia y permiso y el PDF los muestra. Un mes completo
  de licencia ya no genera borrador.
- **Feriado progresivo (Art. 68)**: la ficha del trabajador registra los años
  acreditados con otros empleadores (tope 10) y el saldo de vacaciones suma un
  día por cada 3 años nuevos sobre los 10.
- **Correcciones**: la pantalla de Vacaciones consultaba con el id del proyecto
  y salía vacía; ahora lee por organización. El saldo de feriado ya no descuenta
  solicitudes que no son de vacaciones. Feriados nacionales 2027 cargados.
- Reglas de Firestore: `rrhh_ausencias` solo para SUPER_ADMIN, ADMIN, RRHH y
  CONTADOR (dato de salud, Ley 21.719). **Requiere desplegar las reglas.**

## [0.21.0] — 2026-10-13

Diseño unificado de extremo a extremo: todas las pantallas del panel se leen y
se comportan igual, en celular, tablet y escritorio.

- **Un solo encabezado de página** (`EncabezadoPagina`): sección, ícono, título
  en mono mayúsculas, descripción en Inter, regla inferior y acciones a la
  derecha (bajan a ancho completo en celular). Reemplaza ~85 encabezados
  distintos: héroes gigantes, palabras en cursiva serif de colores, cajas
  "eyebrow", barras sticky y blobs decorativos. `B2BHeader` pasó a ser un alias.
- **Un solo botón "Volver"**: `BackLink` y el retorno global dibujan lo mismo
  (alto táctil de 44 px).
- **Texto mínimo de 9.5 px** en todo el panel (había ~120 usos de 6–9 px).
- Filtros y buscadores a ancho completo en celular; el encabezado de las tablas
  de datos puede saltar de línea (memorias de gas y sanitario).
- Reglas de Firestore: la regla general de la organización permite consultas de
  listado en subcolecciones (proveedores, documentos de empresa, sucursales).
  **Requiere desplegar las reglas** (`firebase deploy --only firestore:rules`).
- Auditoría automática (148 rutas × 360/820/1366 px): sin scroll horizontal, sin
  elementos fuera de pantalla y sin controles superpuestos.

## [0.20.0] — 2026-10-08

Documentos con la identidad de ObraPro y el logo de cada empresa.

- **Logo de la empresa en todo lo que se exporta.** En Empresa › Perfil hay un nuevo
  bloque «Logo para documentos»: se sube una vez (PNG, JPG, WEBP o SVG) y aparece solo en
  liquidaciones, contratos, finiquitos, comprobantes de feriado, certificados, reportes,
  memorias técnicas, presupuestos y APU. Al subirlo se recortan los bordes vacíos, se ajusta
  el tamaño y se guarda como PNG (`organizaciones.logoDocumento`).
- **Sistema de documentos ObraPro** (`src/lib/pdf/marca/`): Sora, Inter y JetBrains Mono
  incrustadas (OFL), tinta negra y naranja ObraPro, membrete con el logo, secciones
  numeradas, tablas de montos, bloque destacado, firmas, sello de verificación y pie con la
  marca y «Pág. X de Y». Versión jsPDF del mismo membrete y pie para memorias y presupuestos.
- **Liquidación**: haberes imponibles y no imponibles separados con sus totales, días
  trabajados, horas extra en horas y valor hora, período y líquido en palabras. Sale sin el
  costo empleador (es información interna). Antes imprimía el ID de la obra en vez del nombre.
- **Finiquito**: período trabajado, antigüedad, última remuneración y UF del tope;
  declaración de cotizaciones (Art. 162 inc. 5°); consulta al Registro de Deudores de
  Pensiones de Alimentos (Ley 21.389); espacio para reserva de derechos. La advertencia decía
  que la ratificación solo hacía falta con indemnización por años de servicio: el Art. 177 la
  exige siempre (ante ministro de fe o en el portal de la DT).
- **Contrato**: redactado en cláusulas (PRIMERO… NOVENO) con todas las menciones del Art. 10;
  lo no pactado queda como línea para completar, nunca con un valor inventado.
- **Comprobante de feriado**: decía que los días hábiles se cuentan de lunes a sábado; para
  el feriado el sábado es siempre inhábil (Art. 69). Imprimía el uid de quien aprobaba.
- **Certificados de antigüedad y de cotizaciones** y **reportes de cotizaciones/costos por
  obra**: pasan de texto plano jsPDF (cada uno de otro color) al diseño ObraPro. El
  certificado de cotizaciones decía «efectivamente pagadas»; el sistema solo conoce lo
  descontado en las liquidaciones, así que ahora lo dice y remite a los certificados de las
  instituciones.
- **Memorias técnicas, presupuesto y APU**: membrete y pie ObraPro con el logo. El APU del
  presupuesto se exportaba con fondo negro a página completa; el presupuesto y la memoria
  genérica usaban azul marino y rojo, y la memoria llevaba una marca de agua «DOCUMENTO
  OFICIAL» que no podía respaldar. Las memorias que se guardaban con `doc.save()` directo no
  recibían el pie con el descargo profesional; ahora todas lo llevan.

Los PDF ya emitidos no cambian: son documentos firmados o archivados. El diseño nuevo aplica a
lo que se genere desde esta versión.

---

## [0.19.0] — 2026-10-08

RRHH, etapa 1 de cumplimiento legal: lo que se calculaba o imprimía mal en finiquitos,
liquidaciones, contratos y asistencia, más los datos del empleador que faltaban.

**Finiquitos**

- Indemnización por término de obra o faena (Ley 21.122): 2,5 días por mes (fracción sobre
  15 días cuenta), con base y tope del Art. 172, para contratos desde el 1-1-2019 de un mes o más.
- La indemnización por años de servicio exige al menos un año trabajado; las causales del
  Art. 160 por numeral, 161 inc. 2° y 163 bis están completas; aviso previo donde corresponde
  (161, 161 inc. 2°, 163 bis) con el recordatorio de la carta del Art. 162.
- Feriado pendiente en días hábiles, también en el finiquito masivo, el PDF, el LRE y el portal.

**Liquidaciones** (`lib/domain/hr/parametrosLiquidacion.ts`, con pruebas)

- Se descuenta el plan Isapre pactado en UF (antes: 7% a todos). La rebaja de salud en el
  impuesto único se topa en el 7% de 90 UF (criterio SII); el exceso se descuenta pero tributa.
- Hora extra con la jornada pactada (parcial incluida) y tope de la Ley 21.561 del período.
- Gratificación topada con el ingreso mínimo vigente EN EL PERÍODO.
- Cierre masivo e importación CSV: días según ingreso/término dentro del mes (antes siempre 30),
  colación y movilización del contrato vigente, y mutual/CCAF de la empresa.
- CCAF: la afiliación ya no suma 0,6% al costo empresa (ese 0,6% sale del 7% de salud del
  trabajador Fonasa).

**Contratos** (`lib/domain/hr/contratoReglas.ts`, con pruebas)

- El formulario guardaba solo parte de lo que pedía: ahora persiste funciones, lugar de trabajo,
  jornada (tipo, horas, días, horario, colación), forma y período de pago, lugar y fecha de
  celebración. Validación de jornada (máximo legal, parcial ≤ 30 h, colación ≥ 30 min, ≤ 10 h
  diarias, horario que calce) y de plazo (plazo fijo con término; > 1 año solo profesionales; > 2
  años nunca).
- Guardar un contrato fallaba con cualquier campo opcional vacío (Firestore rechaza `undefined`).
- El PDF imprimía "40 horas", "08:00 a 18:00" y "60 minutos" fijos: ahora usa lo pactado, agrega
  lugar y fecha, fecha de nacimiento, RUT del representante, plazo y gratificación (Art. 10), y
  cita el D.S. 44/2024 en vez del D.S. 40.
- Se elimina la falsa regla "90 días de plazo fijo = indefinido": la alerta ahora detecta lo que
  dice el Art. 159 N°4 (sigue trabajando tras el vencimiento, segunda renovación, presunción de
  12 meses en 15). Escrituración: 15 días (5 solo obra/faena o menos de 30 días).

**Asistencia** (`lib/domain/hr/jornadaDiaria.ts`, con pruebas)

- Horas ordinarias del día según la jornada del trabajador (días pactados, jornada parcial,
  calendario Ley 21.561) en vez de 8,4 h fijas para todos; anomalías por más de 2 h extra
  (Art. 31), colación insuficiente y marcajes sin conexión. Un solo cálculo para QR y portal.
- El portal aceptaba la hora del teléfono con hasta 24 h de antigüedad (y horas futuras): ahora
  solo hasta 12 h, nunca futura ni anterior al último marcaje, y guarda la hora de recepción.
- La fecha del marcaje es la civil de Chile (con UTC, lo marcado después de las 21:00 caía al día
  siguiente). `obtenerMaxHorasSemana` tenía el calendario de la Ley 21.561 corrido dos años.

**Empresa y seguridad**

- Perfil de empresa: RUT del representante legal, organismo de la Ley 16.744, cotización
  adicional diferenciada y Caja de Compensación; las liquidaciones los usan.
- `firestore.rules`: liquidaciones, periodos cerrados, contratos, finiquitos y exportaciones del
  LRE vuelven a ser legibles solo por SUPER_ADMIN, ADMIN, RRHH y CONTADOR (desde 154bd82 las leía
  cualquier miembro). **Requiere desplegar `firestore.rules`.**

---

## [0.18.0] — 2026-10-07

Ficha de obra: una sola vista por proyecto, pensada para el celular del jefe de obra.

- `/dashboard/proyectos/{id}/resumen` (la portada de cada obra) se rehízo:
  - **3 indicadores**: avance físico (y plazo consumido), % del presupuesto usado según el Cost
    Ledger, y personal en obra hoy (marcas de asistencia de ESA obra contra trabajadores asignados).
  - **Requieren acción**, calculado (`lib/domain/proyectos/fichaObra.ts`, con pruebas): documentos
    laborales vencidos del personal de la obra, plazo vencido, sobre presupuesto o costo adelantado al
    avance, atraso contra el plazo, NCR y RDI abiertas, OC por aprobar, trabajadores sin marca hoy y
    días sin parte diario. Lo crítico primero; cada alerta lleva a la pantalla donde se resuelve.
  - **En terreno**: 8 botones grandes (parte diario, asistencia, plan semanal, bodega, prevención,
    calidad, aprobar OC, presupuesto) + «Más» con oficina técnica y administración (13 módulos).
  - **Costo real vs presupuesto**: gastado, comprometido y pagado, con barra contra el avance físico y
    desglose por categoría (mano de obra, materiales, subcontratos, equipos, indirectos).
  - Ficha técnica plegable. Si una fuente no se puede leer (p. ej. el rol no ve costos) se dice; no se
    muestra un cero falso.
- Menú del proyecto: «Resumen» pasa a «Ficha de obra», y el ítem activo era naranja sobre naranja
  (ilegible): ahora es negro con texto blanco, como el resto del sistema.
- El «Volver» de la ficha llevaba a la misma ficha (el proyecto redirige a /resumen): ahora vuelve a
  la lista de obras.
- `obtenerFechaUltimoParteDiario()` en `parteDiarioService`.

## [0.17.1] — 2026-10-07

Cobro de suscripciones reparado (y las pruebas de nuevo en verde, 1545/1545).

- **Nadie podía pagar un plan.** El 2026-09-21 el inicio de pago se cambió de Flow a Stripe, pero
  producción nunca tuvo claves de Stripe (solo las de Flow) y el webhook que activa la suscripción es
  el de Flow. Todo cliente que elegía Pro/Estudio/Enterprise recibía "No se pudo crear la sesión de
  pago con Stripe", y en el alta ni siquiera se le creaba la empresa. `/api/billing/checkout` vuelve a
  Flow (con el límite de intentos que se había agregado) y acepta `idToken` o `token`.
- Alta (onboarding): primero se crea la empresa y después se abre el pago; si la pasarela falla, el
  usuario entra igual y puede pagar desde Suscripción.
- `billing.test.ts` detectaba exactamente este error y se estaba saltando con `git commit --no-verify`.
  Ya pasa: el filtro previo al commit (Husky) no necesita saltarse más.

## [0.17.0] — 2026-10-07

Logo oficial de ObraPro en todo el sistema.

- Nuevo componente `ObraProLogo` (`src/components/ui/ObraProLogo.tsx`) con tres variantes: completo
  (isotipo «OP» + «OBRA PRO» + «CONSTRUCCIÓN & GESTIÓN»), logotipo (sin lema) e isotipo. El logo es el
  original vectorizado (`public/marca/*.svg`) y se pinta con el color del texto, así sirve en tema
  claro, oscuro y sobre fondos negros sin archivos aparte.
- Reemplaza los logos provisorios (hexágono «Enterprise OS», cuadrado naranja «OP», ícono de capas) en:
  barra superior del panel, menú lateral y menú del celular, barra superior móvil (isotipo), login,
  onboarding, portada pública y su pie, encabezado y login del Portal del Trabajador.
- Íconos nuevos con el isotipo: favicon, íconos de la app instalable (192/512), ícono de iPhone
  (apple-touch-icon) e imagen para compartir en redes (og-image).
- Se quitó un segundo encabezado «OBRA PRO ×» que aparecía duplicado dentro del menú del celular.

## [0.16.2] — 2026-10-07

Revisión completa del panel en 7 tamaños de pantalla (360, 390, 768, 1024, 1366, 1920 y 2560 px)
sobre 138 rutas, con datos de prueba en emuladores de Firebase.

- En celular, el encabezado oculto de las tablas-tarjeta seguía ensanchando su contenedor y dejaba
  una barra de scroll lateral vacía (Inicio, Propuestas CRM, Bodega Central, Finiquitos, CxC, CxP).
  Ahora se oculta del todo; cada celda ya lleva su etiqueta.
- Las páginas con `max-w-7xl mx-auto` dejaban de estirarse dentro del panel y tomaban el ancho de su
  texto más largo (Directorio de Trabajadores quedaba 8 px más ancho que el celular). La raíz de cada
  página ocupa ahora el 100 % y sigue centrada.
- Resultado de la revisión: ninguna ruta con contenido cortado, pantallas de error ni errores de
  ejecución. Quedan con scroll lateral a propósito las barras de pestañas y las planillas técnicas
  (Flujo de Caja, Presupuesto, Cubicación, memorias de Gas/Sanitario/Térmico, kanban CRM).

## [0.16.1] — 2026-10-07

- Espaciado compacto en celular: bajo 480 px de contenido, los paneles con `p-6`/`p-8`/`gap-6` fijos
  pasan a 16-20 px, así el contenido gana ancho útil en todo el panel (regla global en globals.css).

## [0.16.0] — 2026-10-07

Celular sin información cortada y títulos con la identidad ObraPro.

- **Tablas como tarjetas en el celular.** Cuando el contenido mide menos de 768 px, cada fila de
  cualquier tabla del panel se dibuja como tarjeta "ETIQUETA ... valor": se ve todo sin deslizar de lado.
  Afecta a las ~80 tablas del panel de una vez (`TablasAdaptables` + regla en globals.css). Las planillas
  tipo matriz (Flujo de Caja, Gantt) se excluyen con `data-tabla="matriz"` y siguen con scroll.
- Vencimientos y Certificados (listados armados con grillas) pasan a filas apiladas en celular.
- **Títulos unificados.** Todo `<h1>` del panel queda en mono, mayúsculas, peso 800 y tamaño que
  escala con el ancho; encabezados de tabla en mono mayúsculas. Nuevo `EncabezadoPagina` (ícono cuadrado,
  título, descripción y línea sólida) aplicado a Vencimientos, Certificados, Derechos ARCOP y
  Cotizaciones por Obra.
- Se corrigió `sistemaDiseno.test.ts`, que fallaba desde 0.14.0 por radios sueltos en el inicio del Portal
  (ahora `pt-radio-grande` / `pt-radio-medio`).

## [0.15.1] — 2026-10-07

Un solo botón "Volver" por pantalla.

- Se quitó la franja de migas de pan ("RRHH › Vencimientos y Cumplimiento") que aparecía
  debajo del botón Volver en Vencimientos, Certificados, Derechos ARCOP y Cotizaciones por Obra,
  y las migas dentro del encabezado de Libros de Compras y Ventas y Notas de Crédito y Débito.
  Queda solo el botón Volver global de arriba (misma regla que ya tenía el resto del panel).

## [0.15.0] — 2026-10-07

### Cambiado

- **Centro de Operaciones de RRHH rediseñado, una sola pantalla para celular, tablet y escritorio.** Franja de 3 indicadores (Activos, Sin marcaje, Alertas), panel «Requieren acción» con las 3 alertas más urgentes, grilla de accesos directos (3 por fila en celular, 4 en tablet, 6 en escritorio ancho), botón «Más» que abre el resto de los módulos y «Próximos vencimientos». En escritorio las alertas pasan a una columna lateral. Estilo cuadrado de ObraPro.
- Si la lectura de vencimientos o asistencia falla, se dice «N/D» o «no se pudo verificar» (nunca un cero ni un «sin alertas» falso).

### Interno

- Los accesos viven en `src/lib/rrhh/accesos.ts`, con pruebas que verifican que ninguna página de RRHH queda sin acceso desde el hub.
- El panel `HrAlertsPanel` y las tarjetas `PremiumModuleCard` dejan de usarse en el hub de RRHH (siguen en el repositorio; borrarlos queda a criterio del equipo).

## [0.14.0] — 2026-10-07

### Agregado

- **Inicio del Portal del Trabajador pensado para el celular.** Saludo compacto, aviso de documentos por firmar, resumen deslizable (última liquidación, vacaciones, por firmar), botón grande «Marcar asistencia» y una grilla de 10 accesos directos con globos de pendientes. Todo lo importante queda a la vista sin deslizar mucho.
- La barra inferior del portal pasa a 5 botones (Inicio, Asistencia, Pagos, Documentos, Perfil), con texto de 11 px y botones de 64 px de alto.
- Cerrar sesión a un toque al final del inicio en el celular.

### Interno

- Los accesos del portal viven en `src/lib/portal/accesos.ts`, con pruebas que verifican que cada uno apunta a una página que existe.
- `.pt-redondo` permite bordes redondeados solo en el inicio del portal; el resto del producto conserva el estilo recto.

## [0.13.2] — 2026-10-07

### Corregido

- **Botón «Volver» del panel.** Toda página de `/dashboard` vuelve ahora a una página que existe: tres rutas (`apu/recursos/nuevo`, `construccion/parte-diario` y aprobaciones de abastecimiento del proyecto) apuntaban a un padre sin página y terminaban en 404.
- Se eliminaron los botones «Volver» duplicados en abastecimiento, RRHH y empresa, y se agregó en `proyectos/portafolio` y `construccion/parte-diario`, que no tenían.
- El botón dice a dónde lleva («Volver a Recursos Humanos», «Volver al Panel»…) y mide 44 px de alto en móvil.

### Interno

- La decisión de a dónde apunta el botón vive en `src/lib/navegacion/volver.ts`, con pruebas que recorren todas las páginas del panel.

## [0.13.1] — 2026-10-07

Ajuste de pantallas: el panel completo se adapta a cualquier tamaño, de teléfono
(360 px) a monitor de 2560 px, sin desbordes ni contenido cortado.

**La causa de fondo**

- El menú lateral de 270 px deja solo ~688 px de contenido en una laptop de 1024 px,
  menos que una tablet vertical, pero las páginas medían la _ventana_ (`lg:` armaba
  4 columnas en ese espacio). El área de contenido pasa a ser `@container/main` y las
  páginas usan variantes de contenedor (`@xl:`, `@4xl:`…) que miden el espacio real.
  Dentro de un proyecto el riel de módulos quita otros 240 px: ese contenedor también
  se mide.

**Correcciones**

- **Siete módulos expulsaban a todos los roles** (Licitaciones y Estudios, Reportes y
  BI, APU, APUs, Presupuestos, Licitación, Construcción): el `RouteGuard` usaba el nombre
  de la carpeta como clave de permisos y esas carpetas no tenían clave, así que ni un
  SUPER_ADMIN entraba. Nueva tabla de alias `moduloDeRuta()` y test que recorre las
  carpetas reales del panel.
- Barra superior: entre 1024 y 1279 px no cabía y cortaba al usuario; el popover de
  notificaciones (340 px fijos) se salía en teléfono. La suscripción decía "PRO · Activa"
  para todos, también al plan gratuito: ahora muestra el plan real.
- Navegación inferior móvil: respeta los permisos del rol (mostraba RRHH y Finanzas a
  todos y luego expulsaba), marca la sección activa y respeta el área segura del iPhone.
  Los cajones laterales y las bandejas fijas quedaban _debajo_ de esa barra y sus botones
  eran inalcanzables: ahora van por encima.
- ~100 páginas: `min-h-screen`/`100vh` (creaban scroll fantasma), tablas sin scroll
  horizontal, cabeceras con botones que no envolvían, grillas de 3 a 12 columnas en
  teléfono, modales sin alto máximo ni scroll, paneles de ancho fijo, pestañas que se
  aplastaban, montos CLP que se salían de su tarjeta.
- Componentes compartidos: tablas B2B, KPI, cabeceras, `Dialog` (un `max-w-*` de la
  página perdía contra el `sm:max-w-sm` base), pestañas, rejillas de datos, planillas
  técnicas, `BentoGrid`, `Sheet` (quedaba bajo la barra móvil) y avisos.
- Accesibilidad: se vuelve a permitir el zoom con pellizco (estaba bloqueado); los
  campos suben a 16 px solo en iOS para evitar el zoom automático al enfocar.
- Nueva prueba `e2e/panel/responsive.spec.ts` (41 rutas × 7 anchos).

**Verificado**: `tsc` limpio, 1520 tests, `next build` en verde, y las 7 páginas públicas
sin desborde a 6 anchos. **No se miró el panel autenticado en un navegador**: corre
`npx playwright test --project=panel responsive` contra un proyecto Firebase de pruebas.

**Pendiente (no es de pantallas)**

- Textos de 7 a 9 px bajo el mínimo de 9.5 px (hay ~110 en componentes de ingeniería).
- Colores fijos (hex/rgba) que quedaron en algunas pantallas.
- La pantalla de IA muestra "Gemini 2.5 Flash", contra la regla de no exponer marcas de IA.

---

## [0.13.0] — 2026-10-01

Segunda pasada: RRHH, Abastecimiento, pruebas de punta a punta y facturación
electrónica por proveedor certificado.

- **Facturación electrónica (SII) vía proveedor externo**: capa `ProveedorDTE` con
  adaptador OpenFactura (Haulmer), emisión idempotente de facturas afectas/exentas y
  notas de crédito/débito, estado y PDF, API key por organización cifrada y solo
  server-side. Se activa únicamente si la organización configura su proveedor en
  Configuración → Integraciones; sin él responde 409 con instrucciones. Requiere la
  variable `INTEGRACIONES_SECRET_KEY` (32 bytes). **Debe probarse en sandbox con una
  API key real antes de usar en producción** (ver DATA_MODEL.md y el informe).
- Abastecimiento: recepción de OC transaccional con asientos en el Cost Ledger,
  correlativos de OC/solicitud/cotización sin huecos, adjudicación atómica, Escudo
  Financiero (desviación vs presupuesto), compra directa, "declarar desierta",
  selector de partida, neto/IVA por moneda, activos con imputación de costo real.
- RRHH: bandeja de denuncias Ley Karin (antes nadie las veía), derechos ARCOP con
  respuesta real, pago de liquidaciones, finiquito atómico, libro de asistencia DT
  con datos reales, Previred y costos por obra desde liquidaciones reales,
  autenticación en las pantallas que llaman a `/api/rrhh/**`.
- Pruebas de punta a punta con Playwright (`npm run test:e2e`, ver `e2e/README.md`).
- Reglas: campos de integridad del DTE solo escribibles por el servidor;
  `denuncias_karin` y `roles_miembros` solo Admin SDK.

**Pendiente (manual)**

- Borrar código sin enlaces: `dashboard/construccion`, `proyectos/gantt-demo`,
  `proyectos/[id]/compras`, `components/abastecimiento/PanelAbastecimientoProyecto.tsx`,
  `src/app/(finanzas)`, `src/components/finance`.
- Emisión al SII de NC/ND (hoy solo se registran).

---

## [0.11.0] — 2026-09-20

Auditoría del motor de remuneraciones y finiquitos contra las fuentes
oficiales (Superintendencia de Pensiones, Dirección del Trabajo, SII).
Siete defectos reales corregidos, todos verificados con casos ejecutados.

### Agregado

- **Cotización de la reforma previsional (Ley 21.735)** — 3,5% del
  imponible, 100% cargo del empleador, obligatoria desde las
  remuneraciones de agosto de 2026. No existía en ninguna parte del
  código: el costo empleador venía subestimado en ese 3,5%.
- **`vigenciaIndicadores.ts`** — registro con la fecha de verificación y
  la fuente oficial de cada valor legal, más un test que falla cuando
  alguno se vence. El envejecimiento silencioso de un valor legal ahora
  es un build rojo, no una liquidación mal calculada.

### Corregido

- **Finiquito: fracción de año mal redondeada** (Art. 163) — una fracción
  de 6 meses y días no sumaba el año. Le quitaba un mes completo de
  indemnización al trabajador.
- **Finiquito: feriado proporcional** valorizaba días hábiles al precio
  del día corrido — ~30% menos de lo que corresponde según la DT.
- **Finiquito: base indemnizatoria** usaba solo el sueldo base en vez de
  la remuneración del Art. 172; ahora se informa y el resultado declara
  cuál base usó. El aviso previo sustitutivo dejó de sumarse siempre.
- **Costo empleador no aplicaba los topes imponibles** — sobrestimaba
  todo sueldo sobre 90 UF.
- **UTM de respaldo** estaba en $66.000; la vigente es $71.721.
- **Cita legal del IMM** apuntaba a la Ley 21.751 (derogada); los
  $553.553 los fija la Ley 21.830.

---

## [0.10.1] — 2026-09-18

Auditoría de landing, legal y precios contra el código real (no contra el
HTML de producción, que estaba desactualizado). Parche — arregla cosas
rotas, no agrega funcionalidad nueva.

### Corregido

- **Escalera de precios invertida**: `pro` ($29.990) quedó por debajo de
  `estudio` ($39.990) después de subir `estudio` por benchmark de mercado —
  nadie subió `pro` en consecuencia. Ahora `pro` = $119.990 (`types/billing.ts`).
- **Enterprise vendía 3 features no construidas** (SSO/SAML, bitácora de
  auditoría, integración SAP/Softland) en su lista de `features` pública —
  el propio código ya las marcaba `NO CONSTRUIDO` en `limits`. Se sacan de
  la lista visible; las flags técnicas quedan igual para cuando se construyan.
- **`/api/org/invite` no verificaba el tope de usuarios del plan** — se
  agregó el chequeo (en paralelo con otro trabajo en curso sobre el mismo
  archivo) y se sumó el conteo de invitaciones pendientes, no solo miembros
  aceptados.
- **SEO bloqueado en producción real, no solo en preview**: `layout.tsx` y
  `robots.ts` comparaban `NEXT_PUBLIC_APP_URL` contra `obrapro.cl` — dominio
  que aún no se compra. Como el tráfico real corre en `*.vercel.app`, la
  comparación daba `false` SIEMPRE y el sitio quedaba `noindex` en
  producción. Ahora usan `VERCEL_ENV === "production"`. `og-image.png` (no
  existía) se agrega a `public/`.
- **`Integrations.tsx` vendía SII, SAP, Softland, BIM 360 y MS Project** sin
  evidencia en el código (la CSP no lista ningún dominio del SII). Se
  reemplaza por lo que sí exporta el sistema: Previred, Libro de
  Remuneraciones DT, Excel/CSV/PDF.
- **`WorkerPortal.tsx` prometía un "canal de denuncias" para Ley Karín**
  que contradice la pantalla real (`portal/ley-karin`, que deriva a la DT y
  no recibe denuncias). Copy corregido para decir lo que el producto
  realmente hace.
- **`Security.tsx` afirmaba "infraestructura aislada con redundancia
  geográfica"** sin que exista (PITR de Firestore sigue apagado). Reemplazado
  por lo verificable: cifrado, RBAC, aislamiento probado con tests.
- **Cifra sin fuente** ("80% de los sobrecostos...") y CTA "Solicitar Demo
  VIP" reemplazados en `Hero.tsx` / `FinalCTA.tsx`.
- **Footer**: "Soporte y Ayuda" apuntaba a un toast de "próximamente" en vez
  de un canal real — ahora es `mailto:` directo.
- **Términos** seguía reservándose el derecho a "entrenar IA" con datos de
  proyectos, sin evidencia de un pipeline de entrenamiento (solo inferencia
  vía API externa). Se borra esa cláusula.
- **Privacidad prometía un botón "Eliminar Cuenta y Datos"** en
  Configuración → Perfil de Empresa que no existe en el código
  (`dashboard/empresa/perfil/page.tsx` solo tiene "Guardar Cambios"). Se
  reemplaza por el canal real (solicitud por correo, con confirmación antes
  de un borrado irreversible) y se agrega la sección de subencargados de
  tratamiento (Anthropic, para análisis de licitaciones) que la ley exige
  declarar y que no estaba en ningún documento.
- **Next.js 16.3.0 → 16.3.3**: parcha RCE no autenticado crítico en la API
  de optimización de imágenes AVIF (agosto 2026, GHSA-2xp9-vwfh-vxw4). El
  segundo CVE de ese release es exclusivo de Windows y no aplica a Vercel.

## [0.10.0] — 2026-09-16

Dos frentes de la misma auditoría: automatizar los indicadores económicos
(UF/UTM) que hasta ahora se tecleaban a mano, y llevar el módulo de
licitaciones a paridad real con competidores (LicitaLab, LicitaBien) en vez
de la analítica IA decorativa que tenía.

### Agregado

- **UF y UTM se actualizan solas, todos los días** (`/api/cron/indicadores-chile`,
  nuevo cron diario). Fuente: mindicador.cl / Banco Central, historizada en
  `indicadores_economicos_chile/{YYYY-MM-DD}` (Admin SDK, solo lectura desde
  el cliente). Reemplaza la UF "de hoy" traída en vivo en cada pantalla y el
  formulario manual de `configuracion/parametros` — que además tenía un bug
  (ver Corregido) que hacía que ni siquiera guardara bien lo que se tecleaba
  ahí.
- **Análisis IA real de las bases de una licitación**
  (`POST /api/licitaciones/analizar-bases`, `licitacionBasesAiService.ts`). El
  usuario sube el PDF de bases (descargado de mercadopublico.cl — la API
  pública de Mercado Público no expone los adjuntos, verificado contra su
  Diccionario de Datos oficial); el servidor extrae el texto (`pdf-parse`) y
  llama a Gemini con `responseSchema` forzando JSON estructurado: resumen
  ejecutivo, red flags, checklist de habilitantes y criterios de evaluación,
  con validación estricta de la forma de la respuesta antes de guardar nada.
  Cachea por hash del texto para no volver a pagar la llamada con el mismo
  PDF. Nuevo rate limit `BASES_IA` (5/min).
- `CopilotoDrawer.tsx` ("Auditor IA") tiene ahora un control real de subida y
  muestra el análisis real, con fecha de generación y botón "volver a
  analizar".
- Extraído `sanitizeParaLLM` (`src/lib/ai/sanitizeUserInput.ts`) desde
  `/api/ai/route.ts` para que cualquier ruta que arme un prompt con texto
  externo use el mismo filtro anti prompt-injection, no uno reinventado.
- **Catálogo de `documentos_empresa` ahora distingue F30 de F30-1**
  (`src/types/documentosEmpresa.ts`). El tipo `"f30"` existente en realidad
  correspondía al F30-1 (certificado por obra/faena/servicio, Ley 20.123) —
  se corrigió su descripción para dejarlo claro — y se agregó un tipo nuevo
  `"f30_general"` para el F30 propiamente dicho (prontuario general de la
  empresa, Dirección del Trabajo), que no se trackeaba como documento
  aparte. El resto del pipeline (repositorio, `storage.rules`, cálculo de
  estado, la pantalla de Documentos de Empresa) es genérico sobre el tipo,
  así que no requirió más cambios.

### Corregido

- **La UTM del impuesto único estaba 100% hardcodeada y nadie la pasaba
  nunca** (`previredIndicadores.ts`, `UTM_VIGENTE = 66000`, "referencial
  agosto 2026"). Ningún llamador real pasaba `valorUtm` explícito: toda
  liquidación emitida por el sistema usaba ese número fijo, sin que nadie lo
  supiera ni lo actualizara. Ahora se resuelve automáticamente desde el
  indicador histórico del período.
- **Tabla de tramos del impuesto único (Art. 43 LIR): el tramo superior tenía
  el corte mal** — 150 UTM / rebaja 30,82 en vez de 310 UTM / rebaja 38,82.
  Afectaba a cualquier trabajador con renta imponible sobre ~150 UTM. Test de
  regresión agregado (`previredIndicadores.test.ts`).
- **Liquidaciones, finiquitos y el archivo Previred de un período pasado
  usaban la UF de HOY, no la del período** — al recalcular la nómina de un
  mes anterior, el tope imponible (90 UF / 135,2 UF) se aplicaba con el valor
  del día del clic, no el del mes que se estaba cerrando. Corregido en
  `LiquidacionFormModal`, `liquidaciones/page`, `FiniquitoFormModal`,
  `FiniquitoMasivoModal`, `previred-mutual/page`, `costos-por-obra/page` y
  `PreviredService.generarArchivoCSV`.
- **`configuracion/parametros` guardaba mal los cambios**:
  `ConfiguracionRepository.saveParametros` llamaba `addDoc` también al
  "actualizar", creando un documento nuevo cada vez en vez de sobrescribir el
  existente. Corregido a `updateDoc`. Además `getParametros` nunca era
  llamado por ningún cálculo real: el UF/UTM que alguien tecleaba ahí no
  llegaba a ninguna liquidación. Esos dos campos se sacaron del formulario
  (ahora de solo lectura, automáticos); quedan editables solo sueldo mínimo,
  IVA, tasa mutual y SIS, que sí no tienen una fuente en vivo.
- **La pestaña "Análisis LIA" no analizaba nada**: `resumenIA` y `redFlags`
  mostraban un texto plantilla genérico cuando el campo real venía vacío (que
  era siempre), y el checklist de "Habilitantes" era una lista estática
  hardcodeada que ni siquiera leía la licitación — se mostraba como si fuera
  IA sin serlo. Ahora, sin bases subidas, se muestra un estado vacío honesto
  en vez de contenido inventado.
- **Cron de sincronización de licitaciones sin autenticación**
  (`/api/cron/mercado-publico/licitaciones`): cualquiera podía invocar el GET
  público y disparar llamadas a la API de Mercado Público + escrituras batch
  en Firestore. Se agregó el mismo patrón `CRON_SECRET` que ya usan
  `vencimientos-rrhh` e `indicadores-chile`.
- **Pipeline de sincronización de licitaciones duplicado**: esa misma ruta
  usaba `mercadoPublicoService` + `LicitacionRepository`, que escriben en
  `oportunidades` — una colección huérfana que ninguna pantalla lee —
  mientras el pipeline real (`mercadoPublicoSyncService`, con retry/backoff,
  dead-letter y dedup) es al que apunta el botón de sincronización manual de
  la UI y escribe en `licitaciones`. Se consolidó todo a
  `mercadoPublicoSyncService`; los archivos viejos quedan marcados
  `@deprecated` en el código, no se borraron.
- **Tres bugs de seguridad/tenancy encontrados en la misma auditoría**:
  `actions/licitaciones.ts` (las tres Server Actions eran de acceso abierto
  sin verificar sesión, y `pasarAEjecucionE2E` creaba proyectos/centros de
  costo huérfanos sin `organizationId`), `actions/cphsActions.ts` (IDOR: se
  verificaba el token pero no que el CPHS/acta perteneciera a la organización
  del token — código sin ruta de acceso hoy, corregido igual), y
  `/api/org/invite` (un editor podía invitar a alguien con rol `owner` o
  `SUPER_ADMIN`, escalando privilegios; y el perfil de un usuario invitado se
  sobrescribía antes de que aceptara la invitación).
- **`itemizadoService.reenviarAlPresupuesto` borraba el avance físico
  registrado**: cada resincronización del itemizado mandaba `avancePct: 0`
  sin condición, y con `{ merge: true }` un valor explícito (aunque sea 0)
  sobrescribe el existente. Ahora solo se inicializa en 0 la primera vez.
- **`firestore.rules` no tenía regla explícita para `licitaciones`** (cerraba
  por el fallback "denegar todo" — no explotable hoy porque nada la lee vía
  SDK cliente, pero sí frágil). Se agregó `allow read: if isAuth(); allow
write: if false;`, más reglas de denegación explícita para
  `licitaciones_dead_letter` y la colección huérfana `oportunidades`.

### Pendiente conocido (no entra en esta versión)

- `RemuneracionesEngine.ts` tiene una tercera copia duplicada (con el mismo
  bug de tramos) del cálculo de impuesto único — código muerto confirmado,
  candidato a borrar en una limpieza posterior.
- La API de mindicador.cl es la única fuente de indicadores hoy. La CMF
  (regulador financiero chileno) tiene una API oficial equivalente que
  requiere una API key gratuita — quedaría como respaldo si mindicador.cl
  fallara de forma sostenida.
- El modelo de datos de `licitaciones` sigue mezclando catálogo público
  (`objeto`, `monto`, `resumenIA`...) con seguimiento privado por
  organización (`etapaLocal`, `tareas`, `foro`, `notasInternas`) en el MISMO
  documento: dos organizaciones que siguen la misma licitación pública ven y
  pisan las notas de seguimiento de la otra. Requiere separar en una
  subcolección por organización — fuera de alcance de este parche.
- El checklist de "Admisibilidad" (pestaña separada del Auditor IA) sigue
  siendo un checklist genérico de referencia, no ligado a las bases reales —
  ahora lo dice explícitamente en la UI.
- PDFs de bases escaneados sin capa de texto (sin OCR) no se pueden analizar
  — el endpoint lo detecta y devuelve un error claro, sin fallback de OCR.
- "Adjuntos Privados" (subida de planos/AutoCAD en `CopilotoDrawer`) y
  "Notas Internas" (sin handler de guardado) siguen siendo decorativos —
  quedan para una iteración futura.
- Requiere `npm install` (se agregó `pdf-parse` + `@types/pdf-parse`) y
  `GEMINI_API_KEY` configurada (ya lo está para `/api/ai` y
  `/api/gemini/chat`, se reutiliza la misma variable).

## [0.9.0] — 2026-09-10

Primera versión numerada bajo este sistema. Antes de esta fecha el proyecto
decía `1.0.0` en `package.json` sin que ese número significara nada: no había
etiquetas en git ni registro de qué entraba en cada despliegue.

### Agregado

- **Catálogo único de planes** (`src/types/billing.ts`). Antes existían **tres**
  tablas de precios distintas y contradictorias: la landing pública mostraba
  "Piloto / Profesional / Corporativo" en UF, el checkout real cobraba
  "Gratuito / Estudio / Pro / Enterprise" en pesos, y el onboarding mostraba un
  tercer juego donde el plan Pro aparecía a $49.990 cuando el sistema cobraba
  $29.990. El cliente veía un precio al registrarse y otro al pagar. Ahora las
  tres pantallas leen del mismo archivo.
- **Candado de plan por módulo** (`src/lib/domain/billing/moduloAcceso.ts`,
  `src/lib/auth/moduloGuard.ts`, `firestore.rules`). Hasta ahora el acceso a
  Capital Humano y Finanzas dependía solo del rol del usuario, nunca del plan
  contratado: una organización en plan gratuito podía operar nómina,
  liquidaciones, cuentas por cobrar y tesorería completas. El candado vive en
  `firestore.rules` —y no solo en la interfaz— porque esos módulos escriben a
  Firestore directo desde el navegador, así que un control en la UI no habría
  cerrado nada.
- **Criterio explícito: se bloquea escribir, nunca leer.** Una empresa que baja
  de plan sigue viendo y exportando sus liquidaciones, contratos y finiquitos.
  Son documentos laborales que la Dirección del Trabajo puede exigir; retenerlos
  detrás de un cobro sería indefendible.
- **El plan viaja en el token** (`src/app/api/auth/claims/route.ts`) para que las
  reglas de Firestore no tengan que consultar la suscripción en cada operación.
- Tests del candado (`src/__tests__/moduloPlanGate.test.ts`) — 6 casos.
- `docs/PLAN_ENFORCEMENT.md`: qué está cerrado, qué no, y qué verificar antes de
  desplegar reglas.

### Cambiado

- Precio del plan **Estudio**: $19.990 → **$39.990**. A $19.990 quedaba muy por
  debajo de todo el mercado local comparable (GestraCOO ~2,5 UF por usuario,
  Nubox completo ~4 UF, Defontana PyME desde $30.000) sin que ese descuento
  comprara nada a cambio.
- Modelo de cobro del plan **Pro**: de precio plano por organización a **cobro
  por dotación**, siguiendo el modelo de Buk, que es el que el comprador chileno
  de este rubro ya conoce. El monto por trabajador está en cero hasta que se
  defina, así que por ahora se cobra solo la base.
- La landing ahora muestra los cuatro planes (antes escondía el gratuito) y en
  pesos chilenos, no en UF.
- **Landing sin cifras ni testimonios inventados** (`Hero.tsx`, `MetricsStrip.tsx`,
  `SocialProof.tsx`). El sitio mostraba "+200 Constructoras activas", "ERP v3.1",
  una franja de 10 logos de empresas que no existen y tres testimonios firmados
  con nombre, cargo y empresa de personas que no existen. Para un producto que
  recién va a lanzar, eso es más riesgo que beneficio: si un comprador serio lo
  nota, desconfía del resto de la página. Se reemplazó por mensajes verificables
  sobre el alcance real del producto ("de la primera partida a la entrega",
  normativa NCh/RIC/RIDAA realmente incorporada) y una sección honesta de acceso
  anticipado en vez de prueba social falsa.
- **Sin marca de otras herramientas de IA en el producto.** Las memorias de gas
  y térmica firmaban la columna "Elaboró" de la tabla de revisiones como
  "Sistema Antigravity V3" — el nombre de una herramienta de IA, impreso en un
  documento de ingeniería que puede llegar a un ITO o a la DOM. La de gas es la
  que un usuario podía generar de verdad. Además el tooltip de la barra lateral
  decía "como ChatGPT" y el tema Graphite se describía como "inspirado en Vercel
  y GitHub Copilot". El generador de gas ahora acepta un campo `profesional`
  opcional y cae en "ObraPro Chile" solo si no viene: el objetivo es que la
  memoria se firme con el profesional real, su RUT y su registro, como ya lo
  hace `ElectricalMemoGenerator`.
- **La memoria térmica ahora guarda por proyecto** (`useThermalPersistence.ts`,
  nuevo). Era la única de las cuatro especialidades grandes cuyo estado vivía
  solo en memoria: recargar la página borraba todo el trabajo. Guarda en la
  misma ubicación de Firestore y con el mismo `HerramientaId`
  (`termico-proyecto`) que Gas, Sanitaria y Eléctrica, con autoguardado
  debounced y respaldo local. De paso corrige que el store era global y no por
  proyecto: al pasar del proyecto A al B se veían los elementos del A.

### Pendiente conocido (no entra en esta versión)

- **Producción tiene un error activo desde el 6 de agosto**: `firebase-admin` no
  carga en las funciones de Vercel (`ERR_REQUIRE_ESM` vía `jwks-rsa` → `jose@6`).
  Tumba el Portal del Trabajador completo y `/api/billing/status`. Es lo primero
  que hay que arreglar.
- La facturación electrónica al SII no puede salir a producción: falta conectar
  la firma digital (el worker existe y está testeado, no está enchufado) y
  corregir el tratamiento neto/bruto en boletas.
- Tope de usuarios por plan declarado pero no verificado.
- SSO corporativo, bitácora de auditoría y multi-organización se anuncian en
  Enterprise sin existir.
- Sin renovación automática ni aviso de vencimiento de suscripción.
- **El botón de Copiloto IA del formulario de propuestas no llama a ninguna IA**
  (`PropuestaForm.tsx`, `handleSimularIA`). Espera dos segundos con un
  `setTimeout` e inserta cuatro partidas con precios fijos inventados —hormigón
  H30 a $120.000/m³, acero A36 a $1.800/kg—, las marca `fuente: "IA"` y avisa
  "Partidas sugeridas por Inteligencia Artificial". Esas partidas entran en una
  propuesta real que se guarda y se puede enviar al cliente. El endpoint de
  verdad ya existe (`/api/copiloto`) y `useProjectAI` sabe consumirlo: hay que
  conectarlo o esconder el botón hasta conectarlo.
- **Gas no soporta tubería multicapa y la norma ya lo exige.** El Decreto
  N°13/2026, que modifica el DS 66, rige desde el 9 de septiembre de 2026 y
  reconoce la multicapa con alma de aluminio para gases combustibles. El tipo de
  material del motor es cerrado (`Cobre Tipo L | Cobre Tipo K | Acero Sch 40 |
PE SDR 11`) en `domain/gas/types.ts` y `domain/gas/validators.ts`. No basta
  con agregar el string: los diámetros salen de `DIAMETROS_CANERIAS` filtrada
  por material, y el decreto exige que la pérdida de carga venga del manual del
  fabricante, más validar certificación para gas combustible, fittings del mismo
  fabricante y prohibición de usarla como conexión directa a artefacto.
- **`motor-nch433-2026.ts` no implementa la NCh 433:2026.** El nombre del archivo
  dice 2026; su propia cabecera dice que implementa NCh433.Of1996 Mod.2009
  (DS61/2011). La norma 2026 es oficial desde agosto de 2026 y rige desde febrero
  de 2027: incorpora `Tg` (período de vibración del suelo) además de `Vs30`, y
  obliga al sondaje de 30 m sin permitir degradar categoría. `Tg` no aparece en
  ninguna parte del código. O se renombra el archivo a lo que implementa, o se
  implementa lo que el nombre promete — pero no puede quedar prometiendo de más.
- **El registro de normas está desactualizado** (`src/lib/data/normativaChilena2026.ts`):
  dice `NCh 433:2009 mod.2012`, `DS N°66/2007 (mod.2013)` y `NCh 853:2007`,
  cuando las vigentes son NCh 433:2026, DS 66 mod. Decreto 13/2026 y NCh 853:2021.
  Como ese archivo declara qué norma usa cada motor, actualizarlo tiene que ser
  parte obligatoria de cualquier cambio normativo.
- **Dos generadores de memoria térmica en paralelo.** `ThermalMemoGenerator.ts`
  es el que usa la interfaz real; `TermicoMemoGenerator.ts` solo lo llama
  `/api/memorias/termico`, que no invoca nadie desde el frontend. Lo mismo pasa
  con `/api/memorias/gas` y `/api/memorias/sanitario`, y con `useGasStore.ts`
  (208 líneas que no importa ningún componente). Es código muerto que conviene
  borrar: mientras exista, puede reactivarse sin que nadie lo note.
- **Mecánica de Suelos y Topografía no guardan nada** y no están conectadas a
  `WedgeSyncService`, que existe, funciona y escribe de verdad en los APUs. Las
  calculadoras entregan el número correcto y alguien lo copia a mano.

---

## Hoja de ruta a 1.0.0

Cada bloque de trabajo es una versión. No se empieza el siguiente sin cerrar el
anterior: subir el número en `package.json`, escribir acá qué entró, confirmar en
git y etiquetar. El orden no es un capricho — cada bloque depende del anterior.

**0.9.1 — Producción de pie.** Arreglar la carga de `firebase-admin` en Vercel
(`ERR_REQUIRE_ESM`) y verificarlo en un despliegue de preview antes de promover a
producción. Enseguida, hacer que Sentry avise de verdad: el error del 6 de agosto
estuvo un mes activo, con 27 ocurrencias, y nadie se enteró. Va primero porque
mientras el Portal del Trabajador responde error, todo lo demás es decoración.

**0.9.2 — Lo que se vende, existe.** SSO corporativo, bitácora de auditoría y
multi-organización se anuncian en el plan Enterprise y no existen: se construyen
o se sacan del catálogo. Definir el precio por trabajador del plan Pro, que hoy
está en cero. Hacer valer el tope de usuarios por plan, declarado en el catálogo
y verificado en ninguna parte.

**0.9.3 — SII de verdad.** Conectar la firma digital al flujo de facturación (el
worker existe y está testeado, falta enchufarlo), corregir el tratamiento
neto/bruto en boletas y agregar los tipos de documento exentos. Es una promesa
explícita del plan Pro: hoy se vende "Sincronización SII" y no puede emitir.

**0.9.4 — Instalable y sin señal.** Corregir el `start_url` del manifiesto, que
apunta a una ruta que no existe, y verificar el ciclo completo de instalación y
trabajo sin conexión en Android, iPhone y PC. Está construido y nunca se ha visto
funcionando de punta a cabo, porque el PWA está desactivado en desarrollo.

**0.9.5 — Que aguante gente.** Poner `limit()` a las consultas que hoy traen
colecciones completas (97 sin tope contra 19 con tope) y revisar los listeners en
vivo. En Firestore cada documento leído se paga: una consulta sin tope con cien
clientes es una cuenta sorpresa. Sacar la cuenta de Vercel del plan Hobby, que
prohíbe el uso comercial.

**1.0.0 — Lanzamiento.** Cuando lo de arriba esté cerrado y verificado, no antes.

Después de 1.0.0 viene el modo mantenimiento, que es el objetivo. Pero
mantenimiento no significa dejar de mirar: significa que cuando algo se rompa, la
alerta llegue el mismo día. Sin eso, "mantenimiento" es exactamente lo que pasó
el 6 de agosto.

---

## Cómo publicar una versión nueva

1. Terminar el trabajo y confirmar que `npm run build` y `npm run test` pasan.
2. Subir el número en `package.json` según la tabla de arriba.
3. Escribir acá qué cambió, en español y en frases que se entiendan dentro de
   seis meses. No "fix bug" — decir qué estaba roto y para quién.
4. Confirmar los cambios en git y etiquetar:
   ```bash
   git add -A
   git commit -m "release: 0.9.1 — arregla carga de firebase-admin en Vercel"
   git tag v0.9.1
   git push && git push --tags
   ```
5. Vercel despliega solo al recibir el push a `main`.
6. Revisar en Vercel que el despliegue quedó `READY` y que no aparecieron
   errores nuevos en runtime.

> **Nunca desplegar con cambios sin confirmar en git.** Los despliegues actuales
> aparecen marcados como `gitDirty` en Vercel, lo que significa que se publicó
> código que no estaba guardado en el repositorio. Cuando eso pasa, el repo deja
> de ser el registro de lo que hay en producción y se pierde la posibilidad de
> volver atrás.
