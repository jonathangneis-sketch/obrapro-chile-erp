# Auditoría ficha de obra — 14 módulos

**Fecha:** 2026-11-02  
**Rama:** feat/ficha-obra-full  
**Base:** fcd83601 (main, Oleada 4)  
**Método:** lectura real de archivos + git grep (sin suponer nada)

---

## resumen — 210 líneas

| Aspecto | Estado |
|---------|--------|
| Servicios reales | ✅ conectado — `useFichaObra`, `useIndicadoresEVM`, `evmService`, `leerDesviacionEVM` |
| Botones sin acción | ninguno (todos son `Link`) |
| Datos undefined | ✅ todos guardados con `?? "—"` o condicionales |
| Texto mock | ninguno |
| Cálculos en componente | ⚠️ `fmtIndice`: `v.toFixed(2).replace(".",",")` — debería usar `src/lib/formato/` |
| Diseño B2B | ⚠️ mixto — usa `B2BBadge`, `EncabezadoPagina`, `FranjaKpi` pero Link de emergencia con clases inline extensas |

**Prioridad:** Baja — funcional, solo pulido de formato y link de error.  
**Notas:** CPI/SPI/ValorGanado ya conectados. Avance físico, financiero y programado presentes. Falta: margen proyectado, próximos hitos del Gantt, alertas de OC atrasadas/garantías.

---

## cubicacion — 412 líneas

| Aspecto | Estado |
|---------|--------|
| Servicios reales | ⚠️ parcial — conectado a servicios pero con TODOs |
| Botones sin acción | por confirmar en detalle |
| Datos undefined | por verificar |
| Texto mock | ⚠️ contiene TODOs/FIXMEs |
| Cálculos en componente | ⚠️ usa `toLocaleString` |
| Diseño B2B | ❌ no usa B2BButton |

**Prioridad:** Media  
**Notas:** 412 líneas (supera el límite de 400). Necesita refactor de botones y formato.

---

## presupuesto — 55 líneas (hub de sub-rutas)

| Aspecto | Estado |
|---------|--------|
| Servicios reales | ✅ es un hub de navegación |
| Botones sin acción | ninguno |
| Datos undefined | N/A |
| Texto mock | ninguno |
| Cálculos en componente | ninguno |
| Diseño B2B | ❌ no usa B2BButton (solo Links) |

**Prioridad:** Baja  
**Notas:** `presupuesto/itemizado/page.tsx` documentado: antes tenía MOCK_ITEMIZADO hardcodeado, ya corregido según comentario en código.

---

## programacion — 17 líneas

| Aspecto | Estado |
|---------|--------|
| Servicios reales | ✅ usa `GanttView` real (motor-gantt.ts + CPM) |
| Botones sin acción | N/A |
| Datos undefined | N/A |
| Texto mock | ninguno — comentario explica que antes era mock (auditoría 4-ago-2026) |
| Cálculos en componente | ninguno |
| Diseño B2B | N/A (delega a GanttView) |

**Prioridad:** Baja — ✅ ya corregido. Solo verificar que GanttView guarda línea base.

---

## ingenieria — hub 168 líneas + tarjeta y configuración extraídas

| Aspecto | Estado |
|---------|--------|
| Servicios reales | ✅ el hub lee metadatos por disciplina; las sub-rutas montan los flujos reales (eléctrico, gas, sanitario, térmico) |
| Enlace roto | ✅ corregido: Cubicaciones apuntaba a `/ingenieria/cubicacion` (ruta inexistente) y ahora abre `/proyectos/{id}/cubicacion` |
| Persistencia | ✅ eléctrico `electrico`; gas `flujo-gas` + `gas-proyecto`; sanitario `flujo-sanitario` + `sanitario-proyecto`; térmico `termico-proyecto`, todos vía `useEstadoHerramienta`/`useThermalPersistence` |
| PDF | ✅ eléctrico incluye BOM (`rawAudit.bom`); gas/sanitario/térmico tienen generador React-PDF. El paso «Documentos» de gas/sanitario llama por GET a una API que solo expone POST y cae al generador local sin BOM: la tarjeta ahora dice «Exportable desde el paso Red/Agua•Alcantarillado» en vez de afirmar que el BOM va en esa descarga |
| Firma digital | ❌ no implementada: los PDF se generan, pero no se firman criptográficamente |
| Cálculos en componente | ✅ el hub no calcula; los motores viven en `src/lib/` y no se tocaron |
| Diseño B2B | ✅ `EncabezadoPagina`, `B2BPanel`, `B2BBadge`; se eliminaron los 5 hex muertos de `accent` y los campos de estado sin uso |
| Tamaño | ✅ página 168 líneas; `ModuleCard` 97 y `modulos.ts` 125 |

**Sub-rutas:**
- `bim/page.tsx` — 24 líneas, `EstadoNoDisponible` honesto (no hay visor IFC)
- `electrico/page.tsx` — 15 líneas, delega a `FlujoElectrico`
- `gas/page.tsx` — 14 líneas, delega a `FlujoGas`
- `sanitario/page.tsx` — 14 líneas, delega a `FlujoSanitario`
- `termico/page.tsx` — 36 líneas, delega a `MemoriaTermica`

**Prioridad:** Media — el hub quedó cerrado; la deuda restante es el PDF del
paso «Documentos» de gas/sanitario (usar POST autenticado y BOM real) y la
firma digital, que no existe. Los motores en `src/lib/engines/` no se tocaron.

---

## ejecucion — 367 líneas

| Aspecto | Estado |
|---------|--------|
| Servicios reales | ✅ conectado (reemplazó datos mock según comentario en código) |
| Botones sin acción | ninguno detectado |
| Datos undefined | ✅ manejados |
| Texto mock | ninguno |
| Cálculos en componente | ⚠️ `kpis.spi.toFixed(2)`, `kpis.cpi.toFixed(2)`, `(realActual - planeadoActual).toFixed(1)` |
| Diseño B2B | ✅ usa B2BButton; ⚠️ colores hex directos presentes |

**Prioridad:** Baja — solo pulido de formato y quitar hex.

---

## ejecucion/parte-diario — avance y datos

| Aspecto | Estado |
|---------|--------|
| Conexión a curvaS | ✅ el parte escribe `presupuesto_partidas.cantidadEjecutada`; la misma transacción sincroniza `avancePct`, que es lo que leen EVM y la curva S |
| Conexión a lookahead | ❌ no implementada: el parte no copia jornada, restricciones ni maquinaria al lookahead (el panel lo declara) |
| Cálculos en componente | ✅ `AvanceTab` usa `formatNumeroDecimal`; los deltas siguen en `avanceParteDiario.ts` |
| Diseño B2B | ✅ `B2BButton`, `B2BPanel`, `B2BBadge`, `B2BInput` y tokens; sin hex ni radios |
| Tamaño | ✅ página 359 líneas; navegación y avance extraídos bajo 400 |

**Prioridad:** Alta — resuelto el riesgo de dos avances distintos: EDP y reporte
semanal leen `cantidadEjecutada`; EVM y curva S leen `avancePct`, y ahora ambos
salen de la misma transacción al guardar el parte.

---

## plan-semanal — 657 líneas

| Aspecto | Estado |
|---------|--------|
| Servicios reales | ✅ usa B2BButton, conectado a servicios (lookahead detectado) |
| Botones sin acción | por verificar |
| Datos undefined | por verificar |
| Texto mock | ⚠️ contiene TODOs |
| Cálculos en componente | por verificar |
| Diseño B2B | ✅ usa B2BButton |

**Prioridad:** Media — 657 líneas (supera 400). TODOs a revisar.

---

## asistentes — 19 líneas (hub) + sub-rutas ~30 líneas c/u

| Aspecto | Estado |
|---------|--------|
| Servicios reales | ✅ delega a `HubAsistentes` |
| Botones sin acción | N/A |
| Diseño B2B | ❌ page.tsx no usa B2BButton (pero sub-rutas delegan a componentes) |

**Sub-rutas:** expediente, lookahead, reporte-semanal, reuniones, revisor-contratos (~30 líneas cada una, delegando a componentes).  
**Prioridad:** Baja — páginas thin, la lógica está en los componentes.

---

## sso — 978 líneas ⚠️ MAYOR DEUDA

| Aspecto | Estado |
|---------|--------|
| Servicios reales | ✅ conectado (KPIs SUSESO: IF, IG, IIF) |
| Botones sin acción | por verificar |
| Datos undefined | por verificar |
| Texto mock | ninguno detectado |
| Cálculos en componente | ❌ `toFixed` múltiples veces (L564, L571, L578, L586, L608, L873, L877, L881), `toLocaleString("es-CL")` L890 |
| Diseño B2B | ❌ no usa B2BButton; colores hex directos presentes |

**Prioridad:** Alta — 978 líneas (el más largo), mayor violación de identidad visual y formato.  
**Notas:** El módulo SSO cita Ley 16.744, DS 594, DS 76/2006, SUSESO OD 585. Verificar que las tasas IF/IG/IIF se calculen en el dominio (no inline). Hallazgos "no cumple" deben dejar evento listo para el sistema de notificaciones.

---

## bodega — 402 líneas

| Aspecto | Estado |
|---------|--------|
| Servicios reales | ✅ conectado |
| Botones sin acción | por verificar |
| Datos undefined | por verificar |
| Texto mock | ninguno |
| Cálculos en componente | ⚠️ `toFixed(2)` en L247 y L314 |
| Diseño B2B | ❌ no usa B2BButton |

**Prioridad:** Media — 402 líneas (en el límite). Migrar botones y formato.

---

## compras — 28 líneas (hub)

| Aspecto | Estado |
|---------|--------|
| Servicios reales | ✅ delega a `PanelAbastecimientoProyecto` |
| Botones sin acción | N/A |
| Diseño B2B | ❌ no usa B2BButton |

**Prioridad:** Baja — página thin que delega correctamente.

---

## abastecimiento/aprobaciones — 10 líneas en page.tsx (componente propio)

> El archivo leído muestra lógica real en la primera sección: usa `subscribeOrdenesCompraPendientes`, `abastecimientoApplicationService`, `formatearMonto`. Usa Shadcn `Card`, `Badge`, `Button` (no B2B).

| Aspecto | Estado |
|---------|--------|
| Servicios reales | ✅ conectado a repository real |
| Botones sin acción | por verificar |
| Datos undefined | por verificar |
| Texto mock | ninguno detectado |
| Cálculos en componente | ⚠️ usa `formatearMonto` del servicio (OK) pero sin `src/lib/formato/` |
| Diseño B2B | ❌ usa Shadcn `Button` en vez de `B2BButton` |

**Prioridad:** Media — migrar a B2BButton.

---

## permisos — 680 líneas

| Aspecto | Estado |
|---------|--------|
| Servicios reales | ✅ usa `tramitesService`, `useProyectoActivo`, `useAuth` |
| Botones sin acción | por verificar |
| Datos undefined | por verificar |
| Texto mock | ninguno detectado |
| Cálculos en componente | por verificar |
| Diseño B2B | ❌ no usa B2BButton; usa `motion` (Framer Motion, OK) |

**Prioridad:** Media — 680 líneas, revisar qué trámites están realmente integrados vs. lista manual.

---

## finanzas/page.tsx — 86 líneas (hub)

| Aspecto | Estado |
|---------|--------|
| Servicios reales | es hub de navegación |
| Diseño B2B | ❌ no usa B2BButton; usa `rounded-2xl` (clasesRounded); `shadow-xl` con valor arbitrario |

**Sub-rutas:**
- `finanzas/edp/page.tsx` — 19 líneas, delega a `EstadosPagoView` ✅ (antes era MOCK, ya corregido)
- `finanzas/aprobaciones/page.tsx` — 10 líneas
- `finanzas/f29/page.tsx` — 10 líneas
- `finanzas/gastos/page.tsx` — 10 líneas

**Prioridad:** Media — hub necesita quitar `rounded-*` y sombras arbitrarias.

---

## ia/page.tsx — 19 líneas

| Aspecto | Estado |
|---------|--------|
| Servicios reales | ✅ delega a `CopilotoProyecto` |
| Modelo IA hardcodeado | ❌ ningún `gemini-X` hardcodeado en `src/components/ia/` (grep limpio) |
| Diseño B2B | N/A (delega totalmente) |

**Prioridad:** Baja — página thin, lógica en CopilotoProyecto.

---

## Hallazgos transversales

### EDP → DTE (factura electrónica)
**Resultado:** No existe una conexión directa EDP→generación DTE 33/34 con el nombre `generarFacturaDesdeEdp` ni similares.  
Lo encontrado:
- `src/lib/domain/finanzas/libroComprasVentas.ts:181` — trata EDPs facturados en el libro de ventas (downstream, no upstream)
- `src/lib/services/finanzasApplicationService.ts:505` — orquesta "EDPs facturados + facturas emitidas" para reportes, no genera la factura
- `src/types/core.ts:44` — `cantidadFacturada?: number` en el tipo proyecto
- `src/__tests__/edpAprobacion.test.ts` — prueba estado `"facturado"` como estado final, pero no hay función que lo alcance desde UI
- `src/scripts/diagnostico-edps.ts` — herramienta de diagnóstico, no de producción

**Conclusión:** La conexión EDP aprobado → borrador de factura electrónica → emisión con confirmación **NO EXISTE**. Es el mayor hueco de Bloque 3.

### Modelos IA hardcodeados
`git grep "gemini-"` en `src/components/ia/` → **sin resultados**. `CopilotoProyecto.tsx` no tiene modelo hardcodeado ✅

### TODOs/mocks en páginas de la ficha
- `ejecucion/expediente-dom/page.tsx:83` — TODO número expediente municipal (input pendiente)
- `ejecucion/page.tsx:60` — comentario que documenta datos mock ya reemplazados (OK)
- `presupuesto/itemizado/page.tsx:6` — comentario que documenta MOCK_ITEMIZADO ya reemplazado (OK)

### Cálculos de formato manual en componentes (deben ir a `src/lib/formato/`)
| Archivo | Línea | Uso |
|---------|-------|-----|
| `resumen/page.tsx` | 105 | `v.toFixed(2).replace(".",",")` (índices EVM) |
| `ejecucion/page.tsx` | 84–86, 185–186 | `kpis.spi.toFixed(2)`, `toFixed(1)` |
| `ejecucion/parte-diario/components/AvanceTab.tsx` | 263 | `.toFixed(1)` |
| `sso/page.tsx` | 564, 571, 578, 586, 608, 873, 877, 881, 890 | múltiples `toFixed` y `toLocaleString("es-CL")` |
| `bodega/page.tsx` | 247, 314 | `toFixed(2)` en stock |

### Pantallas con MAYOR DEUDA (orden de prioridad para los bloques)
1. **`sso/page.tsx`** — 978 líneas, múltiples toFixed, colores hex, sin B2BButton, sin evento de alerta por hallazgo
2. **`ejecucion/parte-diario`** — punto de origen de avance; riesgo de desincronización con curvaS y lookahead
3. **`ingenieria/`** — colores hex, sin B2BButton, verificar que motores guarden resultado y citen norma
4. **Bloque 3 (Finanzas)** — conexión EDP→DTE completamente ausente

### Identidad visual — resumen de deuda
- `clasesRounded`: `finanzas/page.tsx` (hub) usa `rounded-2xl`, `rounded-none` en un place
- `sombrasArbitrarias`: `finanzas/page.tsx` usa `shadow-xl shadow-[color:color-mix(...)]`
- `coloresHexEnTsx`: presentes en `ejecucion/page.tsx` y `ingenieria/page.tsx`
- `botonesCrudos`: `abastecimiento/aprobaciones` usa Shadcn `Button` en vez de `B2BButton`
- `tarjetasAMano`: `finanzas/page.tsx` construye tarjetas con `p-6 @md:p-8` sueltos

---

## Estado de implementación (2026-11-02, rama `feat/ficha-obra-full`)

- **Bloque 1 — Resumen**: tablero con avance físico/financiero/programado,
  margen proyectado y alertas de obra (`2947d9b0`).
- **Bloque 2.4 — Abastecimiento**: cotización pública por token y radar de
  precios históricos de OC (`b72e6a51`).
- **Bloque 3.1 — EDP → DTE**: borrador DTE 33/34 desde EDP aprobado, idempotente,
  con emisión al SII como segundo paso explícito (`8a42fbdf`). Corrige el
  hallazgo «conexión EDP→DTE completamente ausente».
- **Bloque 3.2 — Retenciones de garantía**: resumen de retenido/devuelto/pendiente,
  KPI «Retención por devolver» y registro manual auditado de la devolución al
  cierre (`retencionDevuelta`, `fechaDevolucionRetencion`, `devueltaPor`).
  No fija plazos ni genera el acta: exige respaldo documental y confirmación.
- **Bloque 3.3 — Antigüedad de saldos y caja real**: `agingSaldos` clasifica CxC y
  CxP pendientes en tramos (corriente, 1-30, 31-60, 61-90, +90 días), con el
  vencimiento explícito o emisión + 30 días (Ley 21.131) y un grupo separado para
  documentos sin fecha válida. Flujo de caja separa la nómina estimada
  (`esProyectado`, solo en memoria) de las obligaciones reales en el gráfico y en
  la tabla. La conciliación bancaria CSV ya existía en Tesorería
  (`cartolaCsv.ts`): se auditó el calce por monto y dirección; no requirió cambios.
- **Bloque 4 — SSO**: la página de 978 líneas quedó en 287 y se dividió en
  `SsoHeader`, `SsoDashboardTab` y `SsoMemoriaTab` (todos bajo 400 líneas). Usa
  `EncabezadoPagina`, `B2BPanel`, `B2BKpi`, `B2BField`, `B2BInput` y `B2BButton`;
  los colores pasaron a tokens (`--primary`, `--status-*`, `--text-*`) y las
  tasas/días usan `formatNumeroDecimal`/`formatNumeroCL` en vez de `toFixed` y
  `toLocaleString`. La clasificación IF se rotula como orientativa interna, no
  como categoría normativa. Se retiró el anuncio de una exportación PDF “Sprint
  3C” que no existe: la memoria se muestra en pantalla y la firma/PDF quedan
  declarados como no implementados. El checklist SSO ahora persiste un
  `EventoChecklistSeguridad` por cada ítem que no cumple (`eventos[]`,
  `leido: false`) para que un panel de notificaciones lo consuma; guardar no
  envía ningún aviso automático. No se tocaron los motores de cálculo.
- **Bloque 5 — ejecución / parte diario**: la página quedó en 359 líneas y la
  navegación/contenido se extrajo a `ParteDiarioNavegacion.tsx` (bajo 400).
  `AvanceTab` usa `B2BPanel`, `B2BButton`, `B2BBadge` y `B2BInput`, tokens en vez
  de hex, y `formatNumeroDecimal` en vez de `toFixed`. Se corrigió el flujo de
  datos: el parte escribía `presupuesto_partidas.cantidadEjecutada`, pero la
  página releía `metradoEjecutado` (campo que nadie escribe) y EVM/curva S leen
  `avancePct` (que nadie actualizaba). Ahora la transacción del parte aplica el
  delta sobre `cantidadEjecutada` y sincroniza `avancePct` con
  `calcularAvancePctDesdeMetrado` (misma relación que declara
  `types/programacion.ts`), acotado a 0–100 y sin tocar el motor EVM. El
  lookahead sigue sin recibir los datos operativos del parte: el panel lo dice
  explícitamente y no se inventó una integración.
- **Bloque 6 — ingeniería**: el hub de 429 líneas quedó en 168; `ModuleCard`
  (97) y la configuración de módulos (125) se extrajeron. Se corrigió un enlace
  roto: la tarjeta «Cubicaciones» apuntaba a `/ingenieria/cubicacion`, ruta que
  no existe, y ahora abre `/proyectos/{id}/cubicacion`. Se eliminaron los cinco
  hex muertos (`accent`) y los campos de estado que nadie leía; la tarjeta PRO
  usa `B2BBadge`. `ProyectosResultadosAntiguos` pasó de estilos inline a tokens
  y usa `B2BLoadingState`/`B2BEmptyState`. Se verificó la persistencia de los
  cuatro flujos: eléctrico (`electrico`), gas (`flujo-gas` + `gas-proyecto`),
  sanitario (`flujo-sanitario` + `sanitario-proyecto`) y térmico
  (`termico-proyecto`), todos con `useEstadoHerramienta` o
  `useThermalPersistence`. Los generadores PDF de gas/sanitario incluyen el BOM
  cuando se exportan desde la herramienta, pero el paso «Documentos» llama por
  GET a una API que solo acepta POST autenticado y termina usando el generador
  local sin BOM: se corrigió el texto para no afirmar lo contrario y queda como
  deuda. No hay firma digital de PDF. No se tocaron los motores de cálculo.
- **Build**: `src/app/globals.css` ahora usa `@import "tailwindcss" source(none)`
  + `@source "../**/*.{ts,tsx}"`; el auto-scan de Tailwind v4 subía a carpetas
  hermanas y rompía el build con `Cannot read properties of undefined (reading 'kind')`.
  Además se corrigió la codificación UTF-8 de `edpFacturacionActions.ts`, que había
  quedado en ANSI al anexar la acción de devolución de retención y rompía webpack.

### Responsive — límite de esta sesión

`npm run test:responsive` no pudo validar las pantallas protegidas de Finanzas:
no existe `.env.e2e` ni `playwright/.auth/e2e-user.json`, y no se deben inventar
credenciales ni crear usuarios en la base real. Las rutas afectadas
(`/dashboard/finanzas/edp`, `/dashboard/finanzas/facturacion`,
`/dashboard/finanzas/cxc`, `/dashboard/finanzas/cxp`,
`/dashboard/finanzas/flujo-caja`) quedan **sin auditoría visual automatizada**
en esta sesión; el resto de las compuertas (tsc, Vitest, ESLint, coherencia y
build) sí se ejecutaron.

Para el Bloque 4 (SSO) se montó una ruta temporal pública
(`/login/sso-preview`) con `SsoHeader`, `SsoDashboardTab` y `SsoMemoriaTab` y
datos representativos: pasó 16/16 en los 8 tamaños (320-1920 px), claro y
oscuro. La ruta se eliminó antes del commit; la pantalla real sigue necesitando
sesión para una auditoría visual completa.

Para el Bloque 5 (parte diario) se usó una ruta temporal pública
(`/login/parte-diario-preview`) con el encabezado, las pestañas y `AvanceTab`
hidratado con cuatro partidas representativas: pasó 16/16 en los 8 tamaños,
claro y oscuro. La ruta se eliminó antes del commit; la pantalla autenticada
completa sigue pendiente de una sesión de auditoría.

---

## Continuación (2026-11-05): cierre de los bloques restantes

La sesión del 2-nov se quedó sin créditos a mitad del Bloque 7 con trabajo sin
commit (permisos y pulido de ingeniería). Esta continuación lo terminó.

### Bloque 4 (pulido memorias gas/sanitario)

Una obra nueva ya no nace con datos inventados: `construirEstadoInicial` de
`MemoriaGas` parte con `tramos: []` y `comuna: ""`; `MemoriaSanitaria` con
`AGUA_FRIA: []`, cámaras/tramos de alcantarillado vacíos, `personas: 0` y
`dotacion: 0`. `normalizeEstado` de gas conserva comuna/gas/método elegidos
aunque no haya tramos (antes se perdían al devolver el estado inicial). Se
puede eliminar el último tramo; `PasoCalculoSanitario` no inventa
`claseRIDAA`/`dotacion`/`personas` por defecto (muestran «—»); la temperatura de
diseño de gas se deriva de la comuna en el motor (se retiró el campo duplicado
del paso «Datos»). Las memorias embebidas en el flujo usan `vista="flujo"`
(sin marco propio: el paso guiado ya trae encabezado — un solo
`EncabezadoPagina` por pantalla). El conteo de tramos de alcantarillado se
declara como «entre cámaras» (pares consecutivos). Regresión:
`src/__tests__/ingenieriaEstadoInicial.test.ts` (4 tests). Motores intactos.

### Bloque 7 — Permisos (expediente DOM)

La página de 680 líneas quedó en 359 + `TarjetaTramite.tsx` (236) y `tramites.ts`
(70): estados con tokens `--status-*`, `B2BButton`/`B2BKpi`/`B2BPanel`/
`B2BField`/`B2BInput`, autoguardado con debounce por trámite (un temporizador
por id; editar A y luego B no descarta el guardado de A) y rollback en pantalla
si `save`/`delete` falla. Áreas táctiles ≥ 44 px (`min-h-11`).

**Integrado vs. manual (documentado, no inventado):** todo el expediente es
registro manual. Ningún trámite (DOM F.15-1/F.15/CIP, SEC eléctrico/gas,
Informe Sanitario, etc.) está conectado a las memorias que Ingeniería genera:
el usuario crea el trámite a mano, edita estado y observaciones, y el sistema
no adjunta ni enlaza la memoria PDF correspondiente. Conectar
«Permiso SEC — Gas» con la memoria de gas exportada queda como deuda explícita.

### Bloque 7 — Cubicación → Presupuesto (verificación)

Ya funcionaba y no se tocó: `src/lib/services/presupuestoMaestroBridge.ts`
documenta el eslabón cerrado «Cubicación → APU (precio real) → Presupuesto
Maestro», insertando la partida calculada por `APUEngine` en el capítulo
NCh 1156 correspondiente del estado «presupuesto» con versionado y auditoría.
Consumido por `APUCanvas`, `MemoriaElectrica` (BOM) y `useEspecialidadBridge`;
el enlace de la tarjeta «Cubicaciones» del hub de ingeniería fue corregido en
`50a9e248` y la ribbon en `b5dccd4d`.

### Bloque 5 — Asistentes y Copiloto IA (verificación + un fix)

Checklist verificado con evidencia en `docs/archivo/checklist-asistentes-y-cargos.md`
(el original de `claude/` no existe en este repo): cifras por código
(`datosCalculados`), citas verificadas en servidor, flujo
borrador→revisado→emitido, cuota con devolución automática, cero marca de
proveedor en UI (`textoProveedorIaEnUi: 0`). Modelo central: el copiloto de la
obra (`CopilotoProyecto` → `/api/copiloto`) y todos los asistentes usan
`modeloActual()` (`GEMINI_MODEL`). **Fix:** `/api/ia/copilot` (ruta de
herramientas legacy, gate Pro, sin consumidor en la UI) tenía
`claude-haiku-4-5-20251001` fijo; el identificador pasó a `ANTHROPIC_MODEL`
(default el mismo valor), patrón idéntico a `GEMINI_MODEL`. Migrar esa ruta al
proveedor central queda declarado como pendiente (exige prueba real de
streaming contra el proveedor).

### Responsive de esta continuación (2026-11-05)

Para Permisos se montó una ruta temporal pública (`/login/permisos-preview`)
con `EncabezadoPagina`, los 4 KPI, tres `TarjetaTramite` (uno expandido con el
formulario completo) y la base normativa, con datos representativos y sin
Firestore: **pasó 16/16** en los 8 tamaños (320–1920 px) en claro y oscuro. La
ruta se eliminó antes del commit. Nota operativa: en Git Bash,
`RESP_SOLO=/login/...` llega a Node convertido a ruta de Windows
(`C:/Program Files/Git/login/...`) y la auditoría reporta «No tests found»;
se corrige con `MSYS_NO_PATHCONV=1`. Las pantallas autenticadas siguen
pendientes de sesión e2e (mismo límite que arriba). El pulido de ingeniería
(estado inicial vacío, `vista="flujo"`) no cambia la superficie visual ya
auditada de esos flujos; su regresión es el test de estado inicial.

