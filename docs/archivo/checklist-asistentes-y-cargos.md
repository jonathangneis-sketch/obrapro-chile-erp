# Checklist — Asistentes y Copiloto IA (verificación 2026-11-05)

> El original vivía en `claude/checklist-asistentes-y-cargos.md` del proyecto de
> Claude. Ese archivo no existe en este repositorio (no hay carpeta `claude/`),
> así que esta copia se reconstruyó desde los cinco puntos que enumera el prompt
> de la ficha de obra y cada uno se verificó contra el código real, con evidencia.
> Rama: `feat/ficha-obra-full`.

## 1. Cifras calculadas por código, no por el modelo ✅

Regla de oro documentada en `src/lib/ai/asistentes/LEEME.md`: «el código calcula,
la IA redacta y clasifica». Ningún número (PPC, SPI, días, montos, fechas) sale
del modelo: se pasa calculado en `datosCalculados` vía
`armarMensajeUsuario({ datosCalculados })` (`seguridad.ts`) y el prompt base
(`SISTEMA_BASE`) prohíbe añadir cifras. El reporte semanal calcula su curva S en
`src/lib/domain/asistentes/reporteSemanal/curvaS.ts`; el lookahead en
`src/lib/domain/asistentes/lookahead/` + `lookaheadClient.ts`.

## 2. Citas verificadas en el servidor ✅

`citas.ts`: `verificarCita`/`crearVerificador` comprueban en el servidor que cada
cita existe en la página citada (tolerancias acotadas; cifras y negaciones no se
toleran). Regla de UI: `verificada:false` se muestra como «No verificada», nunca
oculta; un informe con citas no verificadas no pasa de `borrador` a `revisado`
sin que el usuario lo vea (`resumirVerificacion`).

## 3. Flujo borrador → revisado → emitido ✅

`tipos.ts`: `EstadoAsistente = "borrador" | "revisado" | "emitido"` con
`transicionValida` (revisado→borrador al editar; emitido es final). Las rutas
persisten con `estado`, `trazabilidad` (modelo, versión de prompt, hash de
entradas) y citas ya verificadas.

## 4. Cuota con devolución en caso de error ✅

`ruta.ts` consume la cuota antes del handler (dos solicitudes simultáneas no
pasan el tope) y la **devuelve automáticamente** si el handler lanza un
`ErrorAsistente` donde el usuario no recibió nada (`ia_timeout`,
`ia_no_disponible`, `salida_invalida`, `ia_no_configurada` → `reembolsaCuota`),
vía `devolverCuotaIA` (`cuota.ts`, best-effort, nunca lanza). Límites por plan:
`planLimits(plan).iaConsultasMes`.

## 5. Sin marca de ningún proveedor de IA en la interfaz ✅

`npm run coherencia` → `textoProveedorIaEnUi: 0`. En la UI el producto se llama
«Asistente» (nunca Gemini/Claude/GPT); el proveedor solo vive en el servidor.
`AVISO_IA` se exige en toda pantalla y PDF con salida de IA.

## Modelo único configurado centralmente ✅ (con un hallazgo cerrado)

- **Copiloto de la obra**: `CopilotoProyecto.tsx` → `useProjectAI` →
  `POST /api/copiloto`, que importa `modelosCandidatos`/`modeloActual` de
  `@/lib/ai/asistentes/gemini` (env `GEMINI_MODEL`, default `gemini-2.5-flash`).
  Sin modelo fijo en el componente ni en la ruta.
- **Asistentes de obra**: todas las rutas usan `crearRutaAsistente` →
  `generarJSON` → `modeloActual()`. Cubierto.
- **Hallazgo corregido**: `src/app/api/ia/copilot/route.ts` (ruta de
  herramientas de IA: revisor de memoria, inspector SEC, cubicaciones,
  presupuesto, NCR, DOM; gate Pro con test propio) tenía
  `model: "claude-haiku-4-5-20251001"` fijo contra la API de Anthropic. Ningún
  componente la consume hoy (solo comentarios en `useProGate.ts`/`billing.ts` y
  su test de gate). El identificador pasó a `ANTHROPIC_MODEL` con el valor actual
  como default — mismo patrón que `GEMINI_MODEL` en `gemini.ts`: configurable sin
  tocar código, sin cambiar el proveedor de esa ruta legacy. Migrarla al cliente
  central de Gemini queda fuera de este checklist: exige probar streaming y
  esquemas reales contra el proveedor, que no se pueden validar en tests con
  cliente inyectado.

## Límites conocidos (no inventados)

- No hay OCR ni audio; PDF escaneado → 422 `documento_escaneado`.
- La integración real con el proveedor (cuota de la API key, `responseSchema`
  con esquemas grandes) solo se confirma con una llamada real en un entorno con
  `GEMINI_API_KEY`; todos los tests inyectan un `ClienteLLM`.
- `/api/licitaciones/analizar-bases` sigue fuera de estas piezas (documentado en
  el LEEME).
