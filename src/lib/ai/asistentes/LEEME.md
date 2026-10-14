# Asistentes de obra — infraestructura compartida

Guía para los 5 asistentes (`lookahead`, `reuniones`, `reporte-semanal`,
`revisor-contratos`, `expediente`). Todo se importa de un solo lugar:

```ts
import { generarJSON, verificarCitas, crearRutaAsistente /* … */ } from "@/lib/ai/asistentes";
```

**Solo servidor.** El índice carga `pdf-parse`, `firebase-admin` y el SDK de
Gemini. Un componente de cliente que solo necesite tipos o constantes importa
directo de los módulos puros: `@/lib/ai/asistentes/tipos` (`AVISO_IA`,
`EstadoAsistente`, `transicionValida`) o `@/lib/ai/asistentes/citas`
(`Cita`, `CitaVerificada`, `normalizarTexto`). `ruta.ts` carga `planService` y
`assertAccesoProyecto` de forma perezosa, así que importar el índice en un test
de dominio no exige variables de entorno de Firebase.

## Los 11 principios, en una frase por pieza

| Pieza | Para qué | Principio |
|---|---|---|
| `gemini.ts` | Salida JSON validada con zod, reintento con el error, timeout, cliente inyectable | 3, 11 |
| `citas.ts` | Comprobar en el servidor que cada cita existe en la página citada | 2 |
| `documentos.ts` | Texto por página, detección de escaneados, fragmentos, hash, contexto con `[[PÁGINA n]]` | 2, 7 |
| `recuperacion.ts` | BM25 en español + interfaz `Recuperador` (embeddings a futuro) | 7 |
| `seguridad.ts` | Reglas base del prompt, delimitadores anti-inyección, límites de tamaño | 4 |
| `cuota.ts` | Plan con IA + cuota mensual atómica | 5 |
| `ruta.ts` | `crearRutaAsistente`: auth, permisos, proyecto, plan, cuota, rate limit, errores | 5, 6 |
| `tipos.ts` | Estados `borrador→revisado→emitido`, trazabilidad, `ErrorAsistente`, `AVISO_IA` | 6, 9 |

La regla de oro (principio 1): **el código calcula, la IA redacta y clasifica.**
Ningún número (PPC, SPI, días, montos, fechas) sale del modelo; se lo pasas
calculado en `datosCalculados` y le prohíbes añadir cifras.

## Receta completa de una ruta

Este es exactamente el flujo que cubre `__tests__/flujo.test.ts`.

```ts
// src/app/api/asistentes/revisor-contratos/analizar/route.ts
import { z } from "zod";
import {
  CitaSchema, crearRutaAsistente, crearVerificador, esquemaGeminiDesdeZod,
  armarContextoConPaginas, armarMensajeUsuario, construirSistema, exigirTexto,
  extraerPaginasPdf, generarJSON, hashContenido, validarTamano,
  type MetadatosTrazabilidad,
} from "@/lib/ai/asistentes";

export const runtime = "nodejs";   // pdf-parse necesita Node
export const maxDuration = 60;

const VERSION_PROMPT = "revisor-contratos@v1"; // súbela al cambiar prompt o esquema

const Salida = z.object({
  riesgos: z.array(z.object({
    clausula: z.string().describe("Número o título de la cláusula"),
    severidad: z.enum(["alta", "media", "baja"]),
    cita: CitaSchema,                       // OBLIGATORIA en toda afirmación
  })),
  noEncontrado: z.array(z.string()).describe("Cosas pedidas que el documento NO dice"),
});

export const POST = crearRutaAsistente({
  asistente: "revisor-contratos",   // slug: llave de cuota y de rate limit
  permiso: "proyectos",             // clave de PERMISSIONS (rbac/permissions.ts)
  async handler({ req, uid, organizationId, proyectoId, trazabilidadBase }) {
    const archivo = (await req.formData()).get("file") as File;     // el body sigue sin consumir
    const paginas = await extraerPaginasPdf(Buffer.from(await archivo.arrayBuffer()));
    exigirTexto(paginas, archivo.name);                 // PDF escaneado → 422, sin inventar

    const contexto = armarContextoConPaginas(paginas, { documentoId: "doc-1", documento: archivo.name });
    validarTamano(contexto);                            // 413 si excede; nunca trunca en silencio

    const { datos, modelo } = await generarJSON({
      sistema: construirSistema("Eres el revisor de contratos de obra. Clasifica riesgos…"),
      usuario: armarMensajeUsuario({
        consulta: "Identifica riesgos de plazo y multas.",
        // datosCalculados: { …cifras que calculó el CÓDIGO… },
        documentos: [{ etiqueta: archivo.name, texto: contexto }],
      }),
      esquemaGemini: esquemaGeminiDesdeZod(Salida),
      zodSchema: Salida,
    });

    // Verificación en el servidor: la UI muestra "No verificada" si falla.
    const verificador = crearVerificador({ "doc-1": paginas });
    const riesgos = datos.riesgos.map((r) => ({ ...r, cita: { ...r.cita, ...verificador.verificar(r.cita) } }));

    const trazabilidad: MetadatosTrazabilidad = {
      modelo, versionPrompt: VERSION_PROMPT,
      ...trazabilidadBase(),                            // creadoPor, creadoEn
      entradasHash: hashContenido(paginas, VERSION_PROMPT),
    };
    // Persistir como estado "borrador" bajo proyectos/{proyectoId}/… (Admin SDK) y devolver.
    return { estado: "borrador", riesgos, noEncontrado: datos.noEncontrado, trazabilidad };
  },
});
```

Todo error (de las piezas o del handler) sale como `{ error: string, codigo }` con
el status correcto y mensaje en español **sin detalles internos** (ver "Errores").

## `ruta.ts`

```ts
crearRutaAsistente<TBody = undefined>(config: ConfigRutaAsistente<TBody>):
  (req: Request, contexto?: { params?: Promise<Record<string,string>> | Record<string,string> }) => Promise<Response>
```

`config`:

| Campo | Tipo | Notas |
|---|---|---|
| `asistente` | `string` | Slug. Llave de cuota (`porAsistente`) y de rate limit. |
| `permiso` | `string` | Clave de `PERMISSIONS`. Fail-closed: clave desconocida o token sin `rolAplicacion` → 403. |
| `modulo?` | `ModuloPlan` | Módulo de plan extra que debe estar contratado (ej. `"abastecimiento"` si lees solicitudes de compra). 402 si no. |
| `esquemaBody?` | `z.ZodType<TBody>` | Valida el JSON (sobre `req.clone()`); llega como `ctx.body`. Sin esquema el handler lee el body a mano. |
| `proyectoId?` | `(req, params) => string \| undefined` | Por defecto: param de ruta `proyectoId` o `id` → `?proyectoId=` → JSON → form-data. |
| `consumoCuota?` | `number` | Consultas que consume la solicitud (defecto 1). `0` = no consume pero igual exige plan con IA (rutas GET/listados). |
| `soloLectura?` | `boolean` | `true` en GET: el rol `lector` puede usarla. Defecto `false` (lector no genera). |
| `rateLimit?` | `{maxRequests, windowMs}` | Defecto 10 por minuto por usuario+asistente (`RATE_LIMIT_ASISTENTE`). |
| `handler` | `(ctx) => Response \| object` | Un objeto se serializa como JSON 200; un `Response` pasa tal cual. |

`ctx` (`ContextoAsistente<TBody>`): `req` (sin consumir), `uid`,
`organizationId` (**siempre del claim del token**, nunca del body),
`rolAplicacion`, `proyectoId` (ya validado como de tu organización), `plan`,
`body`, `cuota` (`EstadoCuota | null`), `consumirCuotaExtra(n)` y
`trazabilidadBase()` → `{ creadoPor, creadoEn }`.

Orden y códigos: sesión **401** → rate limit **429** → lector **403**
(`solo_lectura`) → rol **403** (`sin_permiso`) → body/proyectoId **400** →
proyecto de otra org o inexistente **404** (mismo mensaje en ambos casos, no
revela existencia) → módulo **402** → plan sin IA **402** (`plan_sin_ia`) →
cuota agotada **429** (`cuota_agotada`) → handler.

La cuota se consume **antes** del handler (dos solicitudes simultáneas no pasan
el tope). Si el handler lanza un `ErrorAsistente` donde el usuario no recibió
nada (`ia_timeout`, `ia_no_disponible`, `salida_invalida`, `ia_no_configurada`;
ver `err.reembolsaCuota`), se **devuelve** automáticamente. Si tu handler hace
varias llamadas al modelo, usa `await ctx.consumirCuotaExtra(n)` antes de cada
tanda extra.

Si necesitas el manejo de errores fuera de `crearRutaAsistente` (p. ej. un cron):
`errorAResponse(err, "etiqueta-log")`.

## `gemini.ts`

```ts
generarJSON<T>(o: {
  sistema: string; usuario: string;
  esquemaGemini: Schema;            // responseSchema de Gemini
  zodSchema: z.ZodType<T>;          // validación autoritativa
  temperatura?: number;             // se recorta a [0, 0.2]; defecto 0.1
  timeoutMs?: number;               // por llamada al proveedor; defecto 60 000
  reintentosValidacion?: number;    // defecto 1, máximo 2
  modelo?: string;
  retry?: RetryOptions;             // fallas transitorias (429/503/red) vía withRetry
}): Promise<{ datos: T; modelo: string; intentos: number; tokensEntrada?: number; tokensSalida?: number }>

esquemaGeminiDesdeZod(schema: z.ZodType): Schema   // deriva el responseSchema desde zod
modeloActual(): string                              // env GEMINI_MODEL o "gemini-2.5-flash"
setClienteParaTests(cliente: ClienteLLM | null)     // inyección; null restaura el real
```

- Modelo: env `GEMINI_MODEL`; default `gemini-2.5-flash` (el del copiloto;
  `gemini-1.5-flash`, que usan `analizar-bases` y `/api/ai`, está retirado).
- Si la salida no valida, hace **un** reintento mandando al modelo el error de
  validación y su respuesta previa; si falla de nuevo →
  `ErrorAsistente("salida_invalida")`.
- Usa `.describe("…")` en los campos de zod: pasa a `description` del esquema y
  es la mejor forma de instruir al modelo por campo. Gemini solo admite un
  subconjunto de JSON Schema; `esquemaGeminiDesdeZod` descarta `minLength`,
  `pattern`, `format`, etc. (zod los sigue aplicando al validar), convierte
  `.nullable()` en `nullable: true` y `z.enum`/`z.literal` en `enum`.
  Prefiere `.nullable()` a `.optional()` cuando "no está en el documento" sea una
  respuesta válida de un campo.

**Tests (obligatorio, nunca red):**

```ts
import { setClienteParaTests, type ClienteLLM } from "@/lib/ai/asistentes";
const cliente: ClienteLLM = { generar: async (s) => ({ texto: JSON.stringify({ /* salida */ }) }) };
beforeEach(() => setClienteParaTests(cliente));
afterEach(() => setClienteParaTests(null));
```

`s` (la `SolicitudLLM`) trae `sistema`, `usuario`, `temperatura`, `modelo`, etc.:
sirve para afirmar que el prompt lleva los delimitadores y que no se filtran datos.
Sin cliente inyectado y sin `GEMINI_API_KEY`, `generarJSON` lanza
`ia_no_configurada` antes de cualquier red.

## `citas.ts`

```ts
type Cita = { documentoId: string; documento: string; pagina: number; cita: string }
const CitaSchema: z.ZodObject<…>                  // úsalo dentro de tus esquemas de salida
type ResultadoVerificacion = {
  verificada: boolean;
  coincidencia?: "exacta" | "aproximada"; diferencias?: number;
  motivo?: "vacia" | "trivial" | "documento_inexistente" | "pagina_inexistente"
         | "no_aparece" | "otra_pagina" | "negacion_omitida";
  paginaEncontrada?: number;                      // si motivo = "otra_pagina"
  extracto?: string;                              // texto REAL del documento (para la UI)
}
type CitaVerificada = Cita & ResultadoVerificacion

verificarCita(cita: Cita, paginas: PaginaTexto[]): ResultadoVerificacion
verificarCitas<T extends Cita>(items: T[], documentos: Map<string, PaginaTexto[]> | Record<string, PaginaTexto[]>): (T & ResultadoVerificacion)[]
crearVerificador(documentos).verificar(cita)      // para citas anidadas (item.cita) y muchos items: tokeniza cada página una vez
resumirVerificacion(items): { total; verificadas; noVerificadas; todasVerificadas }
normalizarTexto(texto): string                    // minúsculas, sin tildes (conserva ñ), una sola separación
```

Qué se acepta y qué no:

- Se ignoran mayúsculas, tildes, espacios múltiples, saltos de línea, puntuación
  y los guiones de corte de línea del PDF (`cons-\ntrucción` = `construcción`).
- Mínimo **4 palabras**; menos es `trivial` (no verificable), aunque aparezca.
- Tolera 1 palabra de diferencia (8–14 palabras) o 2 (≥15). Más o menos palabras
  cuenta igual que una sustituida.
- **Cifras y negaciones no se toleran**: cambiar `30` por `60`, quitar `no`,
  `3,5` ≠ `35`, o recortar la cita justo después de un `no/sin/ni` →
  no verificada (`negacion_omitida`).
- Cita real en **otra página** → `verificada:false`, `motivo:"otra_pagina"` y
  `paginaEncontrada` (la UI puede ofrecer corregirla; no la des por buena).
- Una cita exacta puede cruzar de la página p a la p+1 (debe empezar en p).
- `...`, `…` o `[...]` separan fragmentos; cada uno ≥3 palabras y todos deben
  aparecer en esa página.
- Verifica contra el **texto original** de la página (no el sanitizado).

Regla de UI: `verificada:false` se muestra como **"No verificada"**, nunca se
oculta ni se presenta como cierta. Un informe con citas no verificadas no puede
pasar de `borrador` a `revisado` sin que el usuario lo vea (usa
`resumirVerificacion`). Cada hallazgo que el documento no respalda va en una
lista `noEncontrado`, no se rellena.

## `documentos.ts`

```ts
extraerPaginasPdf(buffer: Buffer | Uint8Array, o?: { maxPaginas?: number; maxBytes?: number }): Promise<PaginaTexto[]>
detectarEscaneado(paginas, o?): { escaneado; parcial; totalPaginas; paginasConTexto; paginasSinTexto: number[]; promedioCharsPorPagina }
exigirTexto(paginas, nombreDocumento?): ResultadoEscaneo   // lanza documento_escaneado (422) si no hay texto
fragmentar(paginas, maxChars): Fragmento[]                 // {id:"p3-0", pagina, orden, texto}; nunca cruza páginas
agruparPaginas(paginas, maxChars): PaginaTexto[][]         // lotes de páginas consecutivas para varias llamadas al modelo
hashContenido(contenido: string | Buffer | Uint8Array | PaginaTexto[], ...sal: string[]): string  // SHA-256 hex
armarContextoConPaginas(paginas, { documentoId?, documento? }?): string
```

- `extraerPaginasPdf` devuelve **una entrada por página** (las vacías con
  `texto:""`), numeradas desde 1, conservando saltos de línea. Topes: 15 MB y 300
  páginas (`entrada_muy_grande`, 413); PDF dañado o con contraseña →
  `documento_ilegible` (422).
- ⚠ pdf-parse (pdf.js 1.x) con un `Buffer` de Node falla de forma intermitente
  (`bad XRef entry` en las primeras llamadas del proceso) o, peor, devuelve
  páginas vacías porque traga los errores por página. `extraerPaginasPdf` copia a
  un `Uint8Array` plano antes de parsear: **no llames a `pdf-parse` directamente**.
- Escaneado = menos del 20 % de las páginas con ≥40 caracteres útiles. `parcial`
  = hay páginas sin texto (planos, láminas): avísalo y exclúyelas de las
  respuestas. No hay OCR: di "requiere OCR", no inventes.
- Clave de caché: `hashContenido(paginas, VERSION_PROMPT, …parámetros)`; guárdala
  como `entradasHash` y, si coincide con un resultado previo, no vuelvas a pagar.
- `armarContextoConPaginas` produce `[[DOCUMENTO id · nombre]]` y `[[PÁGINA n]]`
  por página y neutraliza cualquier `[[`/`]]` del texto (un documento no puede
  falsificar marcadores). Para varios documentos, concatena un bloque por
  documento y pásalos como `documentos: [{etiqueta, texto}, …]` a
  `armarMensajeUsuario`.
- Para pruebas con PDF real: `__tests__/pdfHelper.ts` (`crearPdfReal`) genera PDFs
  válidos y deterministas sin librerías. (jsPDF produce de vez en cuando un xref
  que pdf.js 1.x rechaza.)

## `recuperacion.ts`

```ts
interface Recuperador {
  indexar(items: { id: string; texto: string }[]): void | Promise<void>;
  buscar(consulta: string, k: number, o?: { terminosExtra?: string[]; pesoExtra?: number }): { id: string; score: number }[] | Promise<…>;
}
class RecuperadorBM25 implements Recuperador       // k1=1.5, b=0.75, en memoria, determinista
seleccionarPaginas<T extends PaginaTexto>(consulta: string, paginas: T[], presupuestoChars: number,
  o?: { terminosExtra?: string[]; orden?: "entrada" | "relevancia" }): (T & { score: number })[]
seleccionarPaginasCon(recuperador, consulta, paginas, presupuestoChars, o?): Promise<…>   // cualquier Recuperador, p. ej. embeddings
terminos(texto): string[]    // términos de búsqueda (sin stopwords, con raíz); raiz(palabra)
```

- Español: sin tildes, stopwords básicas, stemming ligero (plural/género/
  `-ación`, `-mente`, `-ador`…), y los códigos `NCh 433` / `NCh433` / `RIC 07`
  se encuentran entre sí.
- `seleccionarPaginas` toma páginas por relevancia hasta el presupuesto; **no
  corta una página a la mitad** (así las citas siguen verificables) salvo que
  ninguna quepa. Es genérica: pasa objetos `{ documentoId, documento, pagina,
  texto }` de todo el expediente y los campos extra vuelven intactos. Sin
  coincidencias léxicas no devuelve nada (di "no encontré esto en el expediente").
- **Expansión de consulta** (asistente `expediente`): primero pide al modelo
  sinónimos técnicos chilenos con `generarJSON` (`{ terminos: string[] }`) y
  pásalos como `terminosExtra` (pesan 0.6).
- **Embeddings a futuro:** implementa `Recuperador` (por ejemplo indexando
  vectores en `indexar` y devolviendo similitud en `buscar`) y pásalo a
  `seleccionarPaginasCon`. No hay otro cambio en los asistentes. No se
  implementó aquí porque no se puede probar contra el proveedor sin llamadas reales.

## `seguridad.ts`

```ts
SISTEMA_BASE: string                              // reglas inviolables (datos ≠ instrucciones, no inventar, "no encontrado", cita textual…)
construirSistema(instruccionesPropias: string): string   // SISTEMA_BASE + las tuyas
envolverDocumento(texto, etiqueta): string        // <<<DOCUMENTO ETIQUETA>>> … <<<FIN DOCUMENTO ETIQUETA>>>
armarMensajeUsuario({ consulta?, datosCalculados?, documentos? }): string
sanitizarConsulta(consulta, maxChars = 2000): string     // lanza solicitud_invalida / entrada_muy_grande
validarTamano(texto, maxChars = 100_000, nombre?): void  // lanza entrada_muy_grande (413)
MAX_CHARS_CONTEXTO, MAX_CHARS_CONSULTA
```

Siempre `construirSistema(...)`, nunca un prompt de sistema propio sin las reglas
base. Todo texto de documento, transcripción o pregunta del usuario va por
`armarMensajeUsuario`/`envolverDocumento` (pasa por `sanitizeParaLLM` y no puede
cerrar el bloque). El modelo no tiene herramientas ni acceso a más datos que los
que le entregas; no le pases datos de otras obras ni de otras organizaciones.

## `cuota.ts`

```ts
exigirPlanIA(plan): void                                   // 402 plan_sin_ia
consumirCuotaIA({ organizationId, plan, asistente, uid, cantidad = 1, ahora? }): Promise<EstadoCuota>   // 402 / 429
devolverCuotaIA({ organizationId, asistente, uid, cantidad?, mes? }): Promise<void>   // best-effort, nunca lanza
leerEstadoCuota(organizationId, plan, ahora?): Promise<EstadoCuota>                   // no consume (hub / UI)
estadoCuotaParaJSON(e): { plan; mes; usado; limite: number|null; restante: number|null }
claveMes(fecha?): string                                    // "2026-10" en America/Santiago
type EstadoCuota = { plan; mes; usado; limite; restante }   // limite/restante = Infinity sin tope
```

- Límite = `planLimits(plan).iaConsultasMes` (free/estudio: sin IA; pro: 500;
  enterprise: ∞). Se cuenta por **solicitud de generación del usuario**, no por
  reintento interno.
- `Infinity` **no viaja en JSON** (queda `null`): al responder al cliente usa
  `estadoCuotaParaJSON` y trata `null` como "sin tope".
- Colección: `organizaciones/{orgId}/uso_ia/{yyyy-mm}` (ver `DATA_MODEL.md`).
  Solo el servidor escribe; las reglas lo bloquean al cliente.
- En la mayoría de las rutas **no la llames tú**: `crearRutaAsistente` ya
  consume y devuelve. Úsala directo solo en procesos sin request de usuario
  (p. ej. el cron del reporte semanal: `consumirCuotaIA({ organizationId, plan, asistente: "reporte-semanal", uid: "cron" })`
  con el plan de `getActivePlan`).
- Tests: `setRepositorioUsoParaTests(repoEnMemoria)` (ver `__tests__/cuota.test.ts`
  y `ruta.test.ts`).

## `tipos.ts`

```ts
type EstadoAsistente = "borrador" | "revisado" | "emitido"
transicionValida(desde, hacia): boolean     // borrador→revisado→emitido; revisado→borrador al editar; emitido es final
interface MetadatosTrazabilidad { modelo: string|null; versionPrompt: string|null; creadoPor: string; creadoEn: string; entradasHash: string }
const AVISO_IA = "Generado con ayuda de IA; verifique cada cita antes de firmar. No constituye asesoría legal."
interface PaginaTexto { pagina: number; texto: string }
class ErrorAsistente extends Error { codigo; status; detalleInterno?; reembolsaCuota }
```

Lanza `new ErrorAsistente(codigo, "mensaje apto para el usuario", { detalleInterno })`
desde cualquier handler: el mensaje llega al usuario, `detalleInterno` solo al log.
Códigos: `no_autenticado 401`, `sin_permiso 403`, `solo_lectura 403`,
`proyecto_no_encontrado 404`, `solicitud_invalida 400`, `plan_sin_ia 402`,
`modulo_no_incluido 402`, `cuota_agotada 429`, `demasiadas_solicitudes 429`,
`entrada_muy_grande 413`, `documento_ilegible 422`, `documento_escaneado 422`,
`ia_no_configurada 503`, `ia_timeout 504`, `ia_no_disponible 502`,
`salida_invalida 502`, `error_interno 500`.

Pon `AVISO_IA` en toda pantalla y PDF con salida de IA. En la UI el producto se
llama "Asistente" (nunca Gemini/Claude/GPT); el proveedor solo vive en el servidor.

## Persistencia (lo que cada asistente debe respetar)

- Datos del asistente bajo `proyectos/{proyectoId}/…` (Admin SDK desde la ruta;
  `proyectoId` ya viene validado en `ctx`). Documentos < 1 MiB: el texto de las
  páginas va en subcolección, no en el documento principal.
- Guarda siempre `estado`, `trazabilidad` (`MetadatosTrazabilidad`), las citas
  **ya verificadas** (con `verificada`/`extracto`) y `noEncontrado`.
- **Regla comodín de Firestore:** `proyectos/{proyectoId}/{path=**}` permite
  escribir a cualquier owner/editor de la organización desde el navegador, sin
  chequear plan ni rol de aplicación. Eso significa que un cliente con el SDK
  podría editar un resultado ya guardado (p. ej. poner `verificada:true` a mano).
  Si el asistente necesita que esos campos sean confiables, agrega un bloque
  `match /proyectos/{proyectoId}/<coleccion>/{id}` estricto (escritura `false`
  para el cliente; solo el servidor escribe, el usuario edita vía tu API) y su
  test en `src/__tests__/firestore.rules.test.ts` (OR entre reglas: el comodín
  no se "anula" con un `match` más específico; hay que excluirlo como se hizo
  para `uso_ia` en el catch-all de `organizaciones/{orgId}/…`).
- Antes de nombrar una colección, revisa `DATA_MODEL.md`: **`expediente_docs` ya
  existe** como colección legal de nivel organización (`organizationId` +
  `creadoEn`); la del asistente `expediente` es otra cosa
  (`proyectos/{id}/expediente_docs`) y conviene un nombre distinto o documentar
  la diferencia.
- La regla de cuota ya está en `firestore.rules`; no la repliques.

## Pruebas manuales / límites conocidos

- No hay OCR. No hay audio. No se llama a Gemini en ningún test: todas las
  pruebas inyectan un `ClienteLLM`. La integración real (cuota de la API key,
  `responseSchema` con esquemas grandes) solo se puede confirmar con una llamada
  real en un entorno con `GEMINI_API_KEY`.
- Los tests de reglas de Firestore (`firestore.rules.test.ts`) necesitan el
  emulador (`npm run test:rules`); no corren en `vitest run`.
- Las rutas existentes (`/api/licitaciones/analizar-bases`, `/api/ai`) **no** usan
  estas piezas todavía; el revisor de contratos las evoluciona sin romperlas.
  Ojo: `analizar-bases` pasa un `Buffer` directo a `pdf-parse` (ver el aviso en
  `documentos.ts`).
