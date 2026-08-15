# OBRAPro — BENCHMARK COMPETITIVO FUNCIONAL (3ª pasada)

> **Fecha:** 08-ago-2026 · **Modo:** solo lectura
> **Base:** `OBRAPRO_FULL_ERP_DISCOVERY.md` (1ª) + `OBRAPRO_AUDIT_REVIEW_Y_BENCHMARK_KAME.md` (2ª)
> **Objeto:** validar el análisis competitivo recibido y ejecutar la comparación flujo-por-flujo.

---

## 00_ADVERTENCIA METODOLÓGICA

El análisis competitivo recibido **aplica a los competidores el estándar de evidencia que la propia auditoría prohibió aplicar a OBRAPro.**

La regla fijada fue:

> *"NO quiero asumir que una funcionalidad existe simplemente porque aparece mencionada en marketing."*

Sin embargo, la tabla de ConstruIT del análisis recibido —presupuesto, Gantt, avance físico, compras, recepción, bodega, subcontratos, maquinaria, contabilidad, caja chica, activos fijos, facturación electrónica, asistencia, MO, remuneraciones— proviene **íntegramente de su página de producto**. Ninguna de esas 15 capacidades fue verificada.

**Asimetría resultante:** OBRAPro fue auditado grep por grep, con `archivo:línea`, y castigado por cada `console.log`. Los competidores fueron evaluados por su folleto.

Eso no invalida las conclusiones, pero **sí invalida la comparación numérica directa**. Este documento aplica el mismo grado de escepticismo a ambos lados.

### Escala de evidencia usada aquí

| Nivel | Significado |
|---|---|
| **A** | Verificado en código (solo posible para OBRAPro) |
| **B** | Documentación oficial del proveedor |
| **C** | Fuente terciaria independiente (comparadores, directorios) |
| **D** | Inferencia razonada |
| **E** | No confirmado |

**Nota estructural:** para OBRAPro puedo alcanzar nivel A. Para todo competidor el techo es **B**. Esa diferencia es irreducible sin acceso a demos o clientes, y debe tenerse presente en cada celda.

---

## 01_MI_ERROR — ¿fue demasiado optimista la conclusión anterior?

**Sí. Y lo retiro.**

Escribí:

> *"OBRAPro ya está cerca de ser el mejor sistema de control de costo de obra de Chile."*

**Es indefendible**, pero no exactamente por la razón que da el análisis recibido.

### Por qué fue un error

La afirmación se apoyaba en un hecho verificado (los 4 componentes de costo se escriben atómicamente) y **saltaba a una conclusión de mercado que la evidencia no sostiene**. Verifiqué código; no verifiqué competencia. Comparar un hallazgo de nivel A contra un mercado que no había examinado fue un salto injustificado.

### Lo que sí puedo defender

| Afirmación | ¿Defendible? |
|---|---|
| "OBRAPro tiene una cadena presupuesto→comprometido→incurrido funcional" | ✅ Nivel A |
| "Los 4 componentes de costo se escriben con `increment()` atómico" | ✅ Nivel A |
| "32 motores normativos chilenos con tests" | ✅ Nivel A |
| ~~"Está cerca de ser el mejor de Chile"~~ | ❌ **Retirada** |

### Pero el análisis recibido comete el error simétrico

Concluye que ConstruIT lidera "control de obra" basándose en su lista de módulos. **Tener 15 módulos no prueba que estén integrados** — es exactamente lo que esta auditoría demostró sobre OBRAPro: 141 páginas, 22 módulos, y dos arquitecturas de eventos completas sin un solo consumidor.

**La pregunta correcta no es cuántos módulos tiene ConstruIT, sino si su cadena está realmente conectada.** Eso no se puede responder desde fuera.

---

## 02_LO_QUE_SÍ_SE_PUEDE_VERIFICAR_DE_LA_COMPETENCIA

Datos obtenidos de fuentes independientes (nivel C), no del marketing del proveedor:

| Dato | Fuente | Implicancia |
|---|---|---|
| ConstruIT: **13 años** en el mercado | Comparadores independientes | Madurez real; no es un lanzamiento |
| ConstruIT: **$4–8 UF/mes** | Comparadores | ~$286.000–$572.000 CLP/mes. Segmento medio-alto |
| ConstruIT: implementación **4–8 semanas** | Comparadores | Barrera de entrada relevante |
| ConstruIT: **"curva de aprendizaje pronunciada"** | Comparadores | **Debilidad declarada por terceros** |
| ConstruIT: orientado a **empresas grandes** con BIM | Comparadores | Deja descubierto el segmento PYME |
| **No existen opiniones públicas detalladas de clientes** | Búsqueda | ⚠️ Sus 15 capacidades **no tienen verificación independiente** |
| Kangusoft: fundadores con **20+ años ejecutando obras** | Sitio oficial (B) | Know-how operacional real |
| Builtek: *"si sabes usar WhatsApp, sabes usar Builtek"* | Sitio oficial (B) | Ataca justo la debilidad de ConstruIT |

### El hallazgo competitivo más útil

**ConstruIT tiene curva de aprendizaje pronunciada + implementación de 4-8 semanas + precio de $4-8 UF + foco en empresas grandes.**

Eso deja un hueco estructural: **la constructora mediana que necesita control de costo real pero no puede absorber 8 semanas de implementación ni una curva pronunciada.** Builtek lo detectó y ataca por UX. Es el mismo hueco donde OBRAPro puede entrar — pero por profundidad normativa, no por simplicidad.

---

## 03_BENCHMARK_FLUJO_POR_FLUJO

Comparación de **flujos completos**, no de módulos. Para OBRAPro, evidencia de código. Para competidores, el techo es documentación oficial.

### FLUJO 1 — LICITACIÓN → PRESUPUESTO → CONTRATO

| Eslabón | OBRAPro | Ev. | ConstruIT | Ev. | ONDAC | Ev. | Kangusoft | Ev. |
|---|---|---|---|---|---|---|---|---|
| Búsqueda Mercado Público | ✅ `api/mercadopublico/route.ts` | **A** | E | E | E | E | E | E |
| APU | ✅ `apuEngine.ts` 511 ln, 11 consumidores | **A** | ✅ declarado | B | ✅ **90.000 precios** | B | ⚠️ | D |
| Cubicación normativa chilena | ✅ NCh204/NCh353/MOP/OGUC con tests | **A** | E | E | E | E | E | E |
| Presupuesto con cierre NCh1156 | ✅ `presupuestoMaestroService` | **A** | ✅ declarado | B | ✅ declarado | B | ✅ | B |
| Base de precios de mercado | ⚠️ `catalogo-maestro-seed` (10k ln, estático) | **A** | ✅ 10.000 recursos | B | ✅ **90.000 precios** | B | E | E |
| Contrato de obra | ⚠️ **duplicado** crm/legal | **A** | ✅ declarado | B | E | E | E | E |

**Veredicto:** OBRAPro compite de igual a igual en motor de cálculo, y **gana en normativa chilena verificable**. Pierde claramente en **base de precios de mercado** — ONDAC tiene 90.000 precios actualizados; OBRAPro tiene un seed estático.

> **Gap nuevo no detectado en auditorías previas: G-21 — base de precios sin actualización.** Un APU con precios de 2024 produce presupuestos malos por muy bueno que sea el motor.

---

### FLUJO 2 — COMPRA → RECEPCIÓN → FACTURA → PAGO → COSTO

| Eslabón | OBRAPro | Ev. | ConstruIT | Ev. | Kangusoft | Ev. | Laudus | Ev. |
|---|---|---|---|---|---|---|---|---|
| Solicitud de compra | ❌ 0 archivos | **A** | ✅ declarado | B | ✅ "adquisiciones" | B | E | E |
| Orden de compra | ✅ `ordenes_compra` + estados | **A** | ✅ | B | ✅ | B | ✅ | B |
| Recepción | ✅ `procesarRecepcionOC` writeBatch | **A** | ✅ | B | ✅ | B | ✅ | B |
| **Validación de factura** | ❌ sin FK a OC | **A** | ✅ declarado | B | ✅ **valor central** | B | ✅ | B |
| **Sincronización SII** | ❌ 0 de 6 requisitos DTE | **A** | ✅ facturación electrónica | B | ✅ **declarada** | B | ✅ DTE | B |
| CxP | ❌ 0 archivos | **A** | ✅ contabilidad | B | E | E | ✅ | B |
| Pago / tesorería | ❌ 0 archivos | **A** | ✅ caja chica | B | E | E | ✅ | B |
| Costo a partida | ✅ `costoIncurridoMateriales` | **A** | ✅ declarado | B | ✅ | B | ✅ consumo por partida | B |

**Veredicto: OBRAPro pierde este flujo claramente.** Es el más débil y el más disputado: **cuatro competidores declaran cubrirlo completo**. OBRAPro cubre el tramo central (OC→recepción→costo) y nada de los extremos.

---

### FLUJO 3 — TRABAJADOR → ASISTENCIA → REMUNERACIÓN → COSTO

| Eslabón | OBRAPro | Ev. | ConstruIT | Ev. | KAME | Ev. | Laudus | Ev. |
|---|---|---|---|---|---|---|---|---|
| Ficha trabajador | ✅ `trabajadores` | **A** | ✅ | B | ✅ | B | ✅ | B |
| **Asistencia propia** | ✅ QR + Admin SDK + SHA-256 + Res.38 | **A** | ✅ declarada | B | ❌ **integra GeoVictoria** | B | E | E |
| **Asistencia → Remuneración** | 🔴 **ROTO** (2 sistemas paralelos) | **A** | ✅ declarado | B | ✅ vía integración | B | E | E |
| Liquidaciones | ✅ `liquidaciones_sueldo` | **A** | ✅ | B | ✅ | B | ✅ | B |
| PreviRed | ⚠️ 105 campos sin convenio | **A** | ✅ | B | ✅ **1 clic** | B | ✅ | B |
| **LRE** | ❌ NO EXISTE | **A** | ✅ declarado | B | ✅ **1 clic** | B | ✅ | B |
| **Firma electrónica** | ❌ 0 archivos | **A** | E | E | ✅ **FES** | B | E | E |
| Costo MO → **partida** | ✅ `HRRepository:105-223` | **A** | ✅ "mano de obra" | B | ❌ genérico | D | ✅ "por obra" | B |

**Veredicto: empate técnico con matiz importante.**

OBRAPro **construyó** asistencia con rigor legal; KAME la **integra** de un tercero (GeoVictoria). Eso es una ventaja arquitectónica real de OBRAPro… **anulada en la práctica** porque esa asistencia no llega a la nómina (G-02).

> Es el caso más claro de la sesión: **una ventaja competitiva real, desactivada por un gap barato de cerrar.**

---

### FLUJO 4 — PRESUPUESTO → COMPROMETIDO → INCURRIDO → FORECAST → MARGEN

| Eslabón | OBRAPro | Ev. | Kangusoft | Ev. | ConstruIT | Ev. |
|---|---|---|---|---|---|---|
| Presupuesto | ✅ | **A** | ✅ | B | ✅ | B |
| Comprometido | ✅ `costoComprometido` atómico | **A** | ✅ **valor central** | B | ✅ presupuesto vs compras | B |
| Incurrido (3 componentes) | ✅ materiales + MO + equipos | **A** | ✅ | B | ✅ | B |
| Disponible real | ✅ `ResumenDisponibleObra` | **A** | ✅ | B | ✅ | B |
| **Forecast / EAC** | ❌ **0 motores** | **A** | ✅ **propuesta central** | B | ✅ flujo proyectado | B |
| **Desviaciones anticipadas** | ❌ NO EXISTE | **A** | ✅ **"antes de que la contabilidad te diga"** | B | E | E |
| Margen proyectado | ❌ NO EXISTE | **A** | ✅ | B | ✅ rentabilidad | B |
| **Productividad / HH por partida** | ❌ NO EXISTE | **A** | E | E | E | E |
| **Curva S** | ❌ NO EXISTE | **A** | E | E | ✅ Gantt + avance | B |

**Veredicto: OBRAPro está en paridad hasta "disponible real" y pierde todo lo que viene después.**

Kangusoft vende exactamente lo que a OBRAPro le falta, y lo vende como **propuesta central**, no como funcionalidad secundaria. Su mensaje —*controlar el dinero antes de que la contabilidad te diga cuánto gastaste*— describe con precisión el vacío de OBRAPro.

**Corrección de prioridad:** el forecast estaba clasificado como **P2/G-11**. Debe subir a **P1**. No es una mejora: es la línea que separa "reportar el pasado" de "gestionar el futuro", y es donde el competidor más enfocado ha puesto toda su propuesta.

> **Oportunidad no explotada por nadie:** *productividad / HH por partida* aparece como **E** en los tres competidores. Si nadie lo tiene y OBRAPro ya captura asistencia con rigor legal, ahí hay un diferenciador defendible — condicionado a cerrar G-02.

---

## 04_RANKING_CORREGIDO

El ranking recibido mezcla evidencia A con evidencia B. Corrijo separando lo verificable de lo declarado:

### Lo que se puede afirmar con evidencia

| Afirmación | Nivel |
|---|---|
| OBRAPro tiene cadena de costo funcional con 4 componentes atómicos | **A** |
| OBRAPro tiene 32 motores normativos chilenos con tests | **A** |
| OBRAPro **no** tiene forecast, centro de costo, LRE, DTE, 3-way match | **A** |
| ConstruIT **declara** 15 capacidades integradas | **B** |
| ConstruIT tiene 13 años, $4-8 UF/mes, curva pronunciada | **C** |
| Kangusoft **declara** forecast y desviaciones como valor central | **B** |
| ONDAC **declara** 90.000 precios y 2.100 actividades | **B** |
| KAME **integra** asistencia de terceros, no la construye | **B** |

### Lo que NO se puede afirmar

- Que ConstruIT tenga sus 15 módulos **realmente integrados** → requiere demo o cliente.
- Que OBRAPro sea "4º en control de obra" → los puestos 1-3 se asignaron por folleto.
- Que Kangusoft no tenga APU → ausencia en marketing ≠ ausencia en producto.

**Un ranking numérico entre A y B no es metodológicamente válido.** Lo que sí es válido:

> **OBRAPro tiene el mejor motor normativo verificable de la muestra, y la peor cobertura del ciclo administrativo-financiero.**

---

## 05_GAPS_NUEVOS

Detectados en esta pasada, ausentes de las dos anteriores:

| ID | Gap | Evidencia | Prioridad |
|---|---|---|---|
| **G-21** | **Base de precios sin actualización.** `catalogo-maestro-seed.ts` es estático; ONDAC declara 90.000 precios vivos | A / B | **P1** |
| **G-22** | **Forecast reclasificado de P2 a P1.** Es la propuesta central del competidor más enfocado | A / B | **P1** |
| **G-23** | **Sin capacidad de terreno (móvil).** Builtek ataca por ahí; el jefe de obra es quien genera el dato | A / B | **P2** |
| **G-24** | **Sin Project Cost Ledger unificado.** Los 4 componentes de costo se escriben pero no hay libro de movimientos con trazabilidad a documento origen | **A** | **P1** |

### Sobre G-24 — la mejor idea del análisis recibido

El concepto de **`MovimientoCosto`** es correcto y **no existe hoy**. Verificado: los costos se acumulan con `increment()` sobre la partida, lo cual es atómico y correcto, **pero irreversible en trazabilidad** — no se puede responder *"¿qué documentos componen estos $4.900.000?"*.

Es la diferencia entre un **saldo** y un **libro mayor**. Adoptar ese concepto es la mejora arquitectónica de mayor impacto identificada en las tres pasadas.

---

## 06_POSICIONAMIENTO

Coincido con la conclusión del análisis recibido, con una corrección de énfasis.

### Dónde NO competir

| Competidor | Su fortaleza | Por qué no |
|---|---|---|
| Defontana | Profundidad financiera, décadas | Construir contabilidad mediocre es perder en su terreno |
| KAME | Simplicidad administrativa + RRHH | **Es complemento, no competidor** |
| ConstruIT | Amplitud vertical, 13 años | Alcanzar 15 módulos toma años |
| ONDAC | 90.000 precios, ingeniería económica | Su base de datos es su foso |

### Dónde SÍ competir

| Frente | Por qué OBRAPro puede ganar | Condición |
|---|---|---|
| **Normativa chilena verificable** | 32 motores con tests. Ningún competidor lo declara con este detalle | Ya lo tiene |
| **Asistencia legal → costo** | KAME integra terceros; OBRAPro la construyó con Res. Ex. N°38 | **Cerrar G-02** |
| **Productividad / HH por partida** | **E en los tres competidores** | Depende de G-02 + G-05 |
| **Causalidad del desvío** | Nadie declara explicar *por qué* cayó el margen | Depende de G-24 |

### La frase que reemplaza a la que retiré

En vez de *"OBRAPro está cerca de ser el mejor de Chile"*:

> **OBRAPro tiene el motor de cálculo normativo más verificable de la muestra, y la cobertura administrativa más débil. Su ventaja defendible no está en tener más módulos, sino en ser el único que puede explicar — con normativa chilena y trazabilidad a documento — por qué una partida se desvió.**

Eso es verificable, acotado, y no requiere ganarle a nadie en su terreno.

---

## 07_ROADMAP_AJUSTADO

Ajustes sobre el P0-P6 de la 2ª pasada, motivados por el benchmark:

| Cambio | Antes | Ahora | Motivo |
|---|---|---|---|
| **Forecast (G-11)** | P2 | **P1** | Propuesta central de Kangusoft |
| **Cost Ledger (G-24)** | — | **P1** | Habilita trazabilidad y causalidad |
| **Base de precios (G-21)** | — | **P1** | Un APU con precios viejos produce presupuestos malos |
| **Móvil/terreno (G-23)** | — | **P2** | Builtek ataca ahí; el dato nace en terreno |
| Contabilidad (G-09) | P1/P3 | **No construir** | Integrar con KAME/Defontana |

### Secuencia recomendada

```
FASE 0  Seguridad + modelo canónico     G-01, G-02, G-03, G-05
        └─ CentroCosto y Asignacion son la llave de todo lo demás

FASE 1  Project Cost Ledger             G-24
        └─ Libro de movimientos con trazabilidad a documento origen

FASE 2  Producción y rendimientos       G-16
        └─ HH por partida — el diferenciador que nadie declara

FASE 3  Forecast / EAC                  G-11, G-22
        └─ Competir de frente con Kangusoft

FASE 4  Control de contrato             G-08
        └─ Adicionales, deductivos, órdenes de cambio

FASE 5  Integrar, no construir          G-10, G-15
        └─ SII, Previred, LRE, firma vía terceros

FASE 6  Construction Intelligence
        └─ Causalidad del desvío sobre el Cost Ledger
```

**El orden importa:** las fases 2, 3 y 6 —los tres diferenciadores— **dependen todas de las fases 0 y 1**. Sin `CentroCosto`, `Asignacion` y `MovimientoCosto`, ninguna se puede construir bien.

---

## 08_LO_QUE_ESTA_AUDITORÍA_NO_PUEDE_RESOLVER

Para cerrar el benchmark con rigor real haría falta lo que ningún análisis documental sustituye:

1. **Demos de ConstruIT, Kangusoft y ONDAC.** Sus capacidades declaradas necesitan verificación funcional. Sin eso, todo queda en nivel B.
2. **Entrevistas con constructoras que los usen.** El dato más valioso —*"¿qué módulo abandonaron a los 6 meses?"*— no está publicado.
3. **Precios reales de OBRAPro.** ConstruIT cobra $4-8 UF/mes; sin definir posición de precio, el análisis competitivo está incompleto.
4. **Una obra real en OBRAPro, de extremo a extremo.** Sigue siendo la brecha señalada en la 1ª auditoría: **el sistema nunca se ha recorrido con datos reales**. Ningún benchmark contra terceros compensa eso.

---

*3ª pasada generada el 08-ago-2026, modo solo lectura. Ningún archivo de código fue modificado. Fuentes competidoras: sitios oficiales de los proveedores y comparadores independientes, consultados el 08-ago-2026. Nivel de evidencia máximo alcanzable para competidores: B (documental).*
