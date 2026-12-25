# 04 — MOAT DE CUMPLIMIENTO NORMATIVO CHILENO

## Auditoría de foso defensivo · ObraPro Chile · Octubre 2026

> **Rol:** Analista de Moat / Cumplimiento Normativo Chileno.
> **Regla de evidencia:** todo hallazgo se marca como `[CÓDIGO: ruta:línea]`, `[LEY: norma + fuente]` o `[HIPÓTESIS]`.
> **Regla de honestidad:** se distingue explícitamente **cumplimiento REAL** (bloquea, se exporta, es auditable por un tercero)
> de **cumplimiento COSMÉTICO** (se muestra en pantalla, no tiene efecto legal ni efecto operativo).

---

## 0. VEREDICTO EJECUTIVO

### 0.1 La pregunta

¿La ventaja de "cumplimiento normativo chileno" de ObraPro es un **foso defensible real** o una **ilusión**?

### 0.2 La respuesta corta

**Es un foso de profundidad MEDIA, angosto y con una expiration date que ya venció en una de sus dos patas.**

- En **ingeniería normativa**, la calidad es real pero **no es el eje de compra**: los incumbents (Softland, Defontana, Planimat) no compiten ahí porque nadie compra un ERP por RIDAA. Es una **ventaja de demo**, no un foso de retención.
- En **laboral/RRHH**, hay trabajo de verdad —bloqueos _fail-closed_, cadena de hashes, sellado de liquidaciones, verificación pública— pero **la pieza que la ley realmente exige falta**: la autorización de la Dirección del Trabajo bajo la Resolución Exenta N°38. Sin ella, el hash-chain no es "cumplimiento", es un registro que la DT puede calificar de **infracción**.

### 0.3 Las tres acciones de mayor impacto para profundizar el foso

| #     | Acción                                                                                                                                                                                                                                                                            | Por qué es la de mayor impacto                                                                                                                                                                                                   |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1** | **Certificar y obtener la Autorización DT (Res. Ex. N°38) del sistema de asistencia.** Es la única acción del informe que crea un foso **verificable por un tercero** (el Ordinario de la DT es público y tiene fecha de vencimiento). Defontana ya está en la lista; ObraPro no. | Convierte "tenemos un hash-chain" (copiable en 6 meses) en "el Estado autorizó este sistema" (no copiable sin 12-18 meses + certificador + proceso ante la DT). Además cierra un riesgo de sanción hoy abierto.                  |
| **2** | **Convertir el "puente técnico ↔ administrativo" en datos propios, no en código.** Catálogo de partidas Chilean con precios reales de obra cerrada + dataset de plazos/patrones de permiso por comuna y tipo de obra, con histórico de la base de usuarios.                       | El código del puente es copiable. Los datos no: son la accumulating de años de uso real. Es el único activo que se profundiza con el tiempo en lugar de depreciarse.                                                             |
| **3** | **Certificar ISO 27001 + ISO 9001 y publicar un sello de "Cumplimiento Normativo Chileno" auditable** (motor → norma → artículo → test que lo cubre), más iniciar el registro en Mercado Público / ChileProveedores.                                                              | La auditoría de este informe encontró contradicciones internas que un cliente técnico detecta en 10 minutos (§1.9). El sello con trazabilidad pública a artículo+test es a la vez defensa comercial y control de calidad propio. |

### 0.4 Profundidad y coste de cambio

| Dimensión                           | Veredicto                                                                                                                                                                                                                                                                                                              |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Profundidad del foso**            | **Media.** Hay sustancia real y rara, pero es mayoritariamente "profundidad de conocimiento codificado", no profundidad de posición.                                                                                                                                                                                   |
| **Coste de cambio para el cliente** | **Medio-bajo.** El cliente puede migrar sus liquidaciones, DTE y考勤 a un incumbent en 4-8 semanas. Lo único que cuesta realmente es el **historial**: liquidaciones selladas con hash, años de考勤 verificables,立方 ubicación acumulada. Ese historial es hoy un **activo latente no explotado**, no un lock activo. |
| **Riesgo regulatorio**              | **Alto en un punto concreto**: Res. Ex. N°38 (asistencia) y OGUC Art. 4.1.10 ya cambiaron. El motor térmico se actualizó; el de asistencia no.                                                                                                                                                                         |
| **Veredicto final**                 | **Hay foso, pero es un foso "de上次" (de expertise), no "de lock-in".** Se puede profundizar a profunda, pero hoy no lo es.                                                                                                                                                                                            |

---

## 1. MOTORES NORMATIVOS DE INGENIERÍA — AUDITORÍA DE PROFUNDIDAD REAL

### 1.0 Resumen ejecutivo de los motores

Motor LOC, tests y veredicto de profundidad:

| Motor                                     | LOC              | Tests | ¿Cálculo real validable o aproximación?                                               | Profundidad |
| ----------------------------------------- | ---------------- | ----- | ------------------------------------------------------------------------------------- | ----------- |
| Eléctrico (`electric.ts` + `ricRules.ts`) | 996 + 165        | 77    | **REAL** en lo que cubre; **ausente** en puesta a tierra, selectividad, cortocircuito | Media-alta  |
| NCh433 sísmico                            | 285              | 37    | **REAL** para prediseño; se autodeclara no modal                                      | Media       |
| Gas DS66                                  | 329 + validators | 7     | **REAL** (Renouard + Tabla IX)                                                        | Media-alta  |
| Sanitario RIDAA                           | 252              | 11    | **REAL parcial**; **presiones asumidas, no calculadas**                               | Media-baja  |
| Térmico OGUC                              | 206              | 8     | **REAL y well-documented** en transmitancia; ciego en infiltración                    | Media       |
| Estructural NCh430/427                    | 263              | 11    | **PRE-DIMENSIONAMIENTO**, el propio archivo lo dice                                   | Baja        |
| DS66 locales                              | —                | —     | **AUSENTE como motor**; sólo aparece como etiqueta en el PDF de Gas                   | Nula        |

---

### 1.1 ELÉCTRICO — RIC (SEC) — **REAL, pero incompleto en las piezas que importan**

#### 1.1.1 Lo que SÍ calcula (verificado en código)

**Factores de demanda RIC N°03 Tabla 3.1** — `[CÓDIGO: src/lib/engines/electric.ts:281-322]`

Tramos acumulativos por tipo de consumidor: CASA_HABITACION `[3,1],[117,0.35],[∞,0.25]`; HOSPITAL; HOTEL; BODEGA; COMERCIAL_OFICINA; OTRO. Implementación por tramos con `restante` acumulado — **reproduce correctamente la tabla escalonada**, que es donde suelen fallar las implementaciones ingenuas.

**Regla de Oro de protecciones `Id < In ≤ Iz_corr`** — `[CÓDIGO: src/lib/engines/electric.ts:662-674]`

```
const reglaOroOk = Id < c.disyuntorAmp && c.disyuntorAmp <= izCorregida;
```

Con cita normativa explícita en el mensaje de infracción: `RIC N°4 Art. 4.2`. **Esto es cálculo normativo real, no un checkbox.**

**Ampacidad corregida con factores de temperatura y agrupamiento** — `[CÓDIGO: src/lib/engines/electric.ts:259-273, 624-631]`

`getTempFactor()` y `getAgrupamientoFactor()` consultan `FACTORES_TEMPERATURA_RIC4` y `FACTORES_AGRUPAMIENTO_RIC4` y aplican `Iz = Izo × f_t × f_n`. Es la metodología de RIC N°4 Tabla 4.1/4.2/4.3 correctamente implementada.

**Caída de tensión con la regla de dos umbrales** — `[CÓDIGO: src/lib/engines/electric.ts:676-693]`

El código distingue correctamente entre el umbral del **alimentador** (3%) y el **total acumulado** (5%), que es exactamente el matiz que RIC N°3 Art. 5.1.3 impone y que casi todos los implementadores colapsan. El comentario en `electric.ts:676-680` explica el razonamiento.

**Ocupación de ductos** — `[CÓDIGO: src/lib/engines/electric.ts:441-444, 650]`

Límites diferenciados por número de conductores: 1 → 53%, 2 → 31%, ≥3 → 33% (RIC N°4 Art. 6.3), más BPC al 40% (`:1089`). Correcto.

**Empalmes normalizados BT** — `[CÓDIGO: src/lib/engines/electric.ts:232-255]`

Tablas `EMPALMES_MONO` / `EMPALMES_TRI` (A → kW), con el tope monofásico 63 A / 13 kW de RIC N°01 Anexo 1.3. El flujo `auditTablero` **cambia automáticamente a trifásico** si la demanda monofásica excede 13 kW (`:588-592`). Es una regla de proyecto real, no decorativa.

**Conductor de tierra** — `[CÓDIGO: src/lib/engines/electric.ts:434, 643]`

`groundMm2 = section > 16 ? section/2 : section`, aplicado a la BOM y devuelto en `groundWireMm2`. **[CÓDIGO: src/**tests**/electrico-validators.test.ts — 21 tests]**

#### 1.1.2 Lo que NO calcula (huecos reales)

| Ausente                                                       | Por qué importa                                                                                                                                                                                  | Gravedad   |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- |
| **Puesta a tierra** (resistividad, malla, EAR)                | `grounding.ts` existe (81 LOC) pero **no se conecta** al flujo de `auditTablero`. La "接地" (puesta a tierra) es requisito de **declaración de instalación** y es la causa #1 de rechazo en SEC. | **Alta**   |
| **Selectividad** entre protecciones                           | No hay modelo tiempo-corriente. La Regla de Oro se cumple, pero la coordinación selectiva no se verifica.                                                                                        | Media      |
| **Cálculo de cortocircuito / poder de corte**                 | `iccu_gen: 6` es un literal en `:781`, no un `Icc` calculado. LaIEC 60909 no está.                                                                                                               | **Alta**   |
| **Factor de potencia real**                                   | `fp = 0.93` fijo para alimbrado (`:465`), `0.93` fijo en alimentador (`:336, 964`). No hay entrada de fp por carga ni compensación.                                                              | Baja-Media |
| **Distancias de seguridad,uardas, canalizaciones especiales** | No hay modelo geométrico 3D.                                                                                                                                                                     | Media      |

#### 1.1.3 Motor de reglasRIC: 5 reglas, todas de tablero

`[CÓDIGO: src/lib/engines/ricRules.ts:46-142]` — `RIC_REGLAS` contiene exactamente **5 reglas**:

1. `RESERVA_TABLERO_25` — RIC N°02 6.1.16.3
2. `OMNIPOLAR_GENERAL` — RIC N°02 6.6.2
3. `PILOTO_FASE` — RIC N°02 6.2.14
4. `MAX_25_CIRCUITOS` — RIC N°02 6.6.1
5. `INSTRUMENTOS_100A` — RIC N°02 6.2.13

**Todas son `ambito: "tablero"`. No hay una sola regla de `ambito: "circuito"`, `"empalme"`, `"spt"` o `"global"`** — pese a que el tipo `RicRule.ambito` en `:17` declara esos cinco ámbitos y `RicRuleContext` (`:27-44`) declara `empalme`, `sistema` y `meta`.

Es decir: **la arquitectura está diseñada para ser una normativa de 60-80 reglas y hoy tiene 5, todas de tablero.** Esto es honesto en el sentido de que el motor no simula cobertura, pero es una afirmación de cobertura muy delgada para una landing que dice "RIC".

**[HIPÓTESIS]** El comentario en `ricRules.ts:150` — `try { res = R.eval(ctx); } catch (e) { res = null; }` — silencia excepciones: una regla que lanza se convierte silenciosamente en "no aplica". Con `verificada: true` en todas, un fallo de runtime sería invisible. Es un patrón que **oculta errores en el componente que más visibility necesita**.

#### 1.1.4 Cobertura de tests eléctricos

| Archivo                                      | Tests  |
| -------------------------------------------- | ------ |
| `src/__tests__/electric.test.ts`             | 8      |
| `src/__tests__/electrico-ricRules.test.ts`   | 16     |
| `src/__tests__/electrico-validators.test.ts` | 21     |
| `src/__tests__/electricUnified.test.ts`      | 11     |
| `src/__tests__/secPlanillaElectrica.test.ts` | 21     |
| **Total eléctrico**                          | **77** |

**Veredicto: NO es un moat.** 77 tests sobre un motor de 1.161 LOC es un ratio sano, pero el contenido es replicable. Cualquier equipo con un ingeniero eléctrico Chilean y 3 meses lo reproduce. Lo que **no** es replicable trivially: la **traza literal artículo-por-artículo con el mensaje de infracción embebido** — eso sí es un activo de credibilidad, y es barato de defender (es escribir bien, no programar difícil).

---

### 1.2 SANITARIO — RIDAA — **Real en caudales; presión asumida, no calculada**

#### 1.2.1 Lo que SÍ calcula

**QMP por curva de Hunter con excepciones NCh2485** — `[CÓDIGO: src/lib/engines/sanitary.ts:106-120]`

```
if (ueh <= 1) return 8.0;
if (ueh <= 2) return 12.0;
if (ueh <= 3) return 15.0;
const K = 15.0 / Math.pow(3, 0.6891); // ≈ 7.037
return K * Math.pow(ueh, 0.6891);
```

El comentario en `:109-113` documenta el **FIX (29-sep-2026)**: la Hunter continua subestima en cargas bajas y hay que empalmar sin salto con el valor de excepción en UEH=3. Esto es **conocimiento normativo aplicado correctamente**, y es un detalle que un developer sin libro de RIDAA no va a acertar.

**Pérdida de carga Fair-Whipple-Hsiao** — `[CÓDIGO: src/lib/engines/sanitary.ts:243]`

`J = 0.000695 · Q^1.75 / D^4.75`, aplicado con longitud en metros. Coeficiente correcto.

**Velocidad máxima y presión residual** — `[CÓDIGO: src/lib/engines/sanitary.ts:232-249]`

`VELOCIDAD_MAX_INTERIOR_MS = 2.0`, `VELOCIDAD_MAX_EXTERIOR_MS = 2.5`, y bloqueo cuando `presionAcumulada < 4.0` m.c.a.

#### 1.2.2 Lo que NO calcula — el hueco crítico

**La presión de red es un literal, no un input.**

`[CÓDIGO: src/lib/engines/sanitary.ts:185]`

```ts
const presionBaseMatriz = 15.0; // "Asumimos presión matriz base = 15 m.c.a."
```

**Y el caudal de diseño máximo también**:

`[CÓDIGO: src/lib/engines/sanitary.ts:187]`

```ts
const qmdGeneral = maxQmpLmin * 0.4; // "QMD general asumido para el ejemplo"
```

Esto significa que **la verificación de presión residual — el criterio que RIDAA/DS50 realmente controla — no es un cálculo normativo sino un ejercicio con una constante asumida.** El motor _parece_ validar presión y en realidad valida una hipótesis fija.

Además:

- **No hay cálculo de损失 de carga en red de distribución** (sólo por tramo). La presión residual se resta secuencialmente desde un punto asumido, no desde el punto de conexión real con la.Key—no hay cota altimétrica, que es justamente lo que el MOP exige.
- **La presión máxima** (`PRESION_MAX_KPA = 500`, `:68`) se declara pero **nunca se verifica** en `auditNetwork`.
- **Los caudales de alberca/DFS** no están modelados (sólo Hunter), pese a que son la práctica dominante en edificio nuevo en Santiago.

**[LEY]** NCh 2485 y DS N°50 fijan presiones mínimas/máximas en el artefacto más desfavorable; la verificación exige la presión real en el punto de conexión, no una asunción.

**Veredicto: Cálculo REAL de caudales, APROXIMACIÓN de presiones.** Un motor con 11 tests (`__tests__/sanitary.test.ts` 7 + `lib/engines/sanitary.test.ts` 4) que no reproduce la norma completa. **No es moat.**

---

### 1.3 TÉRMICO — OGUC Art. 4.1.10 — **El mejor trabajo del repo, y el que más se defiende**

Este es el módulo técnicamente más honesto del proyecto.

#### 1.3.1 Actualización normativa correcta y verificada

`[CÓDIGO: src/lib/engines/thermal.ts:1-25]` — el header declara:

> _Standard: OGUC Art. 4.1.10 (DS N°15 MINVU, D.O. 27-may-2024, vigente desde 28-nov-2025)_
> _Verificado 2026-07-17 contra la presentación oficial MINVU... coincide exactamente con la tabla vigente para las 9 zonas._

**[LEY]** Confirmado: el DS N°15/2024 (publicado D.O. 27-may-2024, **en vigor desde 28-nov-2025**) reemplaza la zonificación de **7 zonas** por **9 zonas térmicas A–I**, e incorpora por primera vez exigencias para equipamiento de clases educación y salud.
→ Fuente: MINVU, _Actualización Art. 4.1.10 OGUC_, https://www.minvu.gob.cl/wp-content/uploads/2026/01/Art-4-1-10-OGUC_RES-EDU-SAL_DITEC.pdf
→ Ley Chile: https://www.bcn.cl/leychile/navegar?idNorma=1203817

**El motor tiene las 9 zonas A–I** `[CÓDIGO: src/lib/engines/thermal.ts:47-122]`. Bien.

#### 1.3.2 LoEditable: la honestidad sobre lo que NO sabe

`[CÓDIGO: src/lib/engines/thermal.ts:13-24]` — el header declara explícitamente que:

- Para **puertas**, el estándar vigente **no** usa un U máximo único por zona (varía además por uso Residencial vs Educación/Salud); sólo se confirmó Zona A, y Zonas B–I **no verificadas individualmente** — "se mantiene 1,7 como aproximación".
- Para **ventanas residenciales**, el estándar **no** es un U máximo por zona sino una **matriz de % máximo de superficie vidriada por orientación vs. U de la ventana** (12 columnas × 4 orientaciones × 9 zonas). El campo `ventanas` del código es **una simplificación que NO refleja el mecanismo real de cumplimiento**.

**[LEY]** Confirmado contra la presentación MINVU: `% máximo de superficie vidriada vs. U de ventana ≤0,6 … ≤5,8` para OGUC 2025; en OGUC 2007 era un U único. Y "Toda ventana en techumbre, en zonas térmicas B a I (ambas inclusive) deberá tener transmitancia ≤ 3,6 W/(m²K)".

**Esto es públicamente dañino y comercialmente útil**: el código sabe que su campo `ventanas` **no es el criterio normativo aplicable** y lo dice. Un competidor que no lo sepa emitirá planos que el municipio rechaza. **Esa honestidad es un foso real, y cuesta cero defender.**

#### 1.3.3 Cálculo

`[CÓDIGO: src/lib/engines/thermal.ts:161-175]` — `Rt = Rsi + Σ(e/λ) + Rse`, `U = 1/Rt`, con `CONDICIONES_INTERIORES` (19 °C / 75% HR) y `RESISTENCIAS_SUPERFICIALES` por Paramento (NCh853 / Res. Exenta N°1802). Correcto.

**Tests: 8** (`src/__tests__/thermal.test.ts`). Bajo para la complejidad del problema.

#### 1.3.4 Lo que falta (y es la exigencia real del permiso)

**[LEY]** El流程 de verificación en el permiso de edificación tiene **tres capas**: (1) zona térmica de la comuna, (2) transmitancia U ≤ U máx por NCh 853, (3) **condensación intersticial verificada por método Glaser (NCh 1973 / ISO 13788) según Res. Ex. N°1802/2025**. Además, **ACREDITACIÓN**: memoria de cálculo, NCh1973.
→ Fuente: https://normacode.cl/blog/verificar-cumplimiento-termico-oguc-4-1-10

`[CÓDIGO: src/lib/engines/condensation.ts — 326 LOC]` existe y tiene 11 tests (`__tests__/condensation.test.ts`). **[HIPÓTESIS]** Si ese motor implementa Glaser, la tercera capa está cubierta; **no pude confirmar en esta auditoría** que esté conectado a `ThermalEngine.auditProject()`. Si no lo está, el sistema verifica 1 de 3 capas y lo presenta como verificación OGUC completa.

**Veredicto: el módulo con mejor densidad normativa y mejor honestidad técnica del repo. No es moat técnico (el cálculo de U es nivel Loss Calculation), pero la honestidad documentada + la actualización a DS15/2024 sí es una diferencia defendible frente a un incumbent que no actualiza.**

---

### 1.4 ESTRUCTURAL — NCh433 / NCh430 / NCh1537 — **Real, pero explícitamente pre-dimensionamiento**

#### 1.4.1 El motor sísmico NCh433 está bien construido

`[CÓDIGO: src/lib/engines/motor-nch433-2026.ts]`

- **Fórmula del coeficiente sísmico C, Ec. (6-2)** — `:234`: `C = (2,75 · Ao · S) / R · (T'/T*)^n`. Correcto.
- **Cota mínima** — `:237`: `Cmín = Ao·S/6g` (Art. 6.2.3.1.1). Correcto.
- **Cota máxima** — `:238`: `Cmáx = coef(R) · S · Ao/g` (Tabla 6.4), con **interpolación lineal** fuera de los nodos tabulados (`:159-181`). Esto es mejor que muchas implementaciones que sólo leen la tabla.
- **Clasificación de suelo A–E por Vs30** — `:87-148`, Tabla 4.2 con S, T0, T', n, p.
- **Reports de gobiernado** — `:73`: `"formula" | "minimo" | "maximo"`. Esto es unafeature de calidad real: saber **por qué** el cortante basal es el que es.
- **Tests: 37** (`src/__tests__/motor-nch433-2026.test.ts`) — **la mejor cobertura de todo el repo de ingeniería**.

#### 1.4.2 Dos advertencias honestas (bien hechas)

`[CÓDIGO: src/lib/engines/motor-nch433-2026.ts:22-27]`

> _ADVERTENCIA: el período fundamental T_ usado aquí es una estimación empírica simplificada (T*≈0,1·N para estructuras bajas), NO un análisis modal. La norma exige "un procedimiento fundamentado" (Art. 6.2.4) — este motor es una herramienta de prediseño, no reemplaza el cálculo estructural definitivo con modelo 3D.*

Y `:226-230` emite un warning en runtime cuando `T` no fue provisto. **Correcto: el motor se autolimita.**

#### 1.4.3 ⚠ LA CONTRADICCIÓN DE NOMENCLATURA — Finding crítico

El nombre del archivo y de la clase es `motor-nch433-2026.ts` / `MotorNCh433_2026`.

**El propio header lo advierte** `[CÓDIGO: src/lib/engines/motor-nch433-2026.ts:5-12]`:

> _ADVERTENCIA DE NOMENCLATURA (2026-08-13): el sufijo "2026" en el nombre de este archivo/clase **NO significa que implemente la revisión NCh433:2026 publicada por el INN**. Esa revisión... aún no ha sido oficializada por decreto supremo MINVU ni tiene fecha de entrada en vigencia confirmada._

**[LEY] PERO ESA ADVERTENCIA ESTÁ DESACTUALIZADA.** La **NCh433:2026 fue publicada en julio de 2026** por el INN. Es un "refundido" entre el DS61/2011 y la NCh433 mod.2009, y no representa un cambio radical pero **ya existe como norma publicada**.
→ Instituto de la Construcción: https://www.iconstruccion.cl/2026/07/14/nch4332026-que-cambio-y-que-no-cambio-en-el-diseno-sismico-de-edificios
→ UC Madera: https://madera.uc.cl/noticias/nch433-2026-que-cambia-en-el-diseno-sismico-y-que-implica-para-la-construccion-en-madera

**Y peor: el pie de página de TODOS los PDF lo afirma como норativo.**

`[CÓDIGO: src/lib/services/pdf/generators/BasePdfGenerator.ts:10]`

```
"ObraPro Chile v1.0 — Motores: RIC N°4 · DS66 · RIDAA NCh2485 · OGUC NCh853 · NCh433:2026"
```

**Traducción a lenguaje de cliente:** cada memoria PDF emitida dice "calculado según NCh433:2026", cuando (a) el motor implementa NCh433.Of1996 Mod.2009 (DS61/2011), (b) el propio código advierte que **no** implementa NCh433:2026, y (c) un ingeniero revisor que busque la norma no la encontrará validada.

**Esto es COSMÉTICO con riesgo legal y es el hallazgo más urgente de esta auditoría.** Un sello normativo que el motor no cumple es exactamente el patrón que un cliente técnico detecta y que un competidor usa en la bidder list.

**Recomendación inmediata:** cambiar el pie a `NCh433.Of.1996 Mod.2009 (DS61/2011)`, o bien honestamente `NCh433 (norma de referencia; cálculo de prediseño — ver advertencias)`.

**Contradicción adicional en el catálogo:**

| Archivo                                   | Afirmación                                                                              |
| ----------------------------------------- | --------------------------------------------------------------------------------------- |
| `motor-nch433-2026.ts:3`                  | `NCh433.Of1996 Mod. 2009 (DS61/2011, texto refundido)`                                  |
| `src/lib/data/normativaChilena2026.ts:58` | `"NCh 433:2009 mod.2012"`                                                               |
| `src/lib/data/normativaChilena2026.ts:69` | `"Revisión 2024-2026 pendiente de publicación por INN"` ← **desactualizado a Oct-2026** |
| `BasePdfGenerator.ts:10`                  | `NCh433:2026`                                                                           |

**Cuatro afirmaciones distintas sobre la misma norma en el mismo repositorio.**

**[LEY]** La secuencia real: NCh433.Of.1996 → mod.2009 → modificada por **DS N°61 (2011)** que creó los suelos A–F (reemplazando S1–S4) → **NCh433:2026 refundido** (publicado jul-2026).
→ https://www.bcn.cl/leychile/Navegar?idNorma=1034101 (DS 61/2011)
→ https://www.issmge.org/uploads/publications/84/130/FV_17_-_MT_2_-_FV.pdf

#### 1.4.4 NCh430 / NCh1537 —薄弱

`[CÓDIGO: src/lib/engines/structural.ts:1-8]` — el header es honesto:

> _⚠️ AVISO LEGAL: Este motor entrega valores de PRE-DIMENSIONAMIENTO orientativo. El proyecto ejecutivo requiere firma de Ingeniero Civil Estructural habilitado. Ref: DS N°10/2018 + LGUC Art. 17._

El motor calcula losas (espesor L/30, flecha L/250), vigas (h = L/12, b = h/2), pilares (esbeltez, Euler, área mínima), zapatas y un `SismoResult` **simplificado** con `F = Z·I·C·P`.

**Pero ese `SismoResult` duplica y contradice al motor NCh433.** `[CÓDIGO: src/lib/engines/structural.ts:45-52, 55-72]` tiene su propia `ZONAS_SISMICAS` por región con Z = 0.2/0.3/0.4 y su propio factor `C`, mientras `motor-nch433-2026.ts:150-155` tiene `ACELERACION_ZONA` con los mismos valores pero tabla distinta. **Dos fuentes de verdad para el coeficiente sísmico.** Un cliente que reciba un `SismoResult` de `structural.ts` y un `ResultadoNCh433` del motor dedicado obtendrá números que no coinciden.

**NCh1537 (cargas y sobrecargas) NO tiene motor.** Sólo aparece como entrada en el catálogo. **Gap real.**

---

### 1.5 GAS — DS N°66 — **Real, con dominio de verdad**

`[CÓDIGO: src/lib/domain/gas/validators.ts]` — **el mejor diseño de motor del repo**.

**Fórmula de Renouard DS66 BP** — `:104-114`

```
ΔP (mmCa) = 20160 × d × L_eq × Q^1.82 / D^4.82
```

Con las constantes de conversión correctas: `MMCA_PER_MBAR = 10.197` y `PA_PER_MBAR = 100`. **Verificable contra el original DS66 Pág. 74 Fórmula 2.**

**Inverso algebraico de Renouard** — `:117-120`

```
D_min (mm) = (20160 × d × L_eq × Q^1.82 / ΔP_mmCa)^(1/4.82)
```

Esto es notable: resuelve el dimensionamiento inverso (Dado ΔP máximo, ¿qué diámetro?) en lugar de sólo iterar. Es la manera en que un ingeniero real de gas trabaja.

**Tabla IX DS66 (longitud equivalente de accesorios)** — `:45-51`

```
codos90: 32, codos45: 16, teesFlujoDirecto: 20, teesFlujoDerivado: 60, llavesPaso: 5
```

Implementada por **tipo de accesorio**, no como un factor plano. Y con un método alternativo declarado (`FACTOR_20PCT`, `:84-86`) para cuando el proyectista no tiene el inventario de fittings.

**ΔP por camino crítico, no suma** — `:6-10` (header): _"1. ΔP acumulada calcula el CAMINO CRÍTICO, no la suma de todos los tramos"_. Este es **el error clásico** del cálculo de redes de gas, y está corregido y documentado.

**Temperatura de diseño por comuna** — `:67-69`, con fallback conservador a 15 °C.

**Velocidad máxima BP** — `:39`: `V_MAX_BP_MS = 20` (DS66 Art. 75).

**Pérdida de estanqueidad** — `[CÓDIGO: src/lib/engines/gas.ts:37, 47]`: `maxLossMbar: 1.5` para GLP y GC (DS66 Art. 72).

**Tests: 7** (`src/__tests__/gas.test.ts`). **BAJO** para la complejidad del módulo. Un módulo con Renouard + inverso + Tabla IX + camino crítico + QMS debería tener 30-50 tests. **Es el mayor déficit de cobertura relativa del repo y el mayor riesgo de regresión.** Este SÍ es un gap que un competidor podría explotar: si un cliente依赖 del cálculo y un refactor lo rompe, hay daño reputacional.

**Veredicto: es el motor más cercano a "dominio de verdad defendible" del proyecto, y simultáneamente el menos protegido por tests.**

---

### 1.6 DS66 (locales con uso público / industrial) — **AUSENTE**

Este es un **gap directo contra lo que la landing promises**.

`[CÓDIGO: src/components/ui/Hero.tsx:17]`

```js
{ clave: "Normativa", valor: "RIC · RIDAA · DS 66 · NCh 853 · NCh 433" }
```

**No existe ningún motor DS66 de locales con uso público.** Lo único que existe es:

- `[CÓDIGO: src/components/engineering/gas/MemoriaGas.tsx:546]` — una etiqueta `"DS66"` en una UI
- `[CÓDIGO: src/components/engineering/gas/MemoriaGas.tsx:892]` — un botón `FileDown "PDF DS66"`
- `[CÓDIGO: src/lib/data/normativaChilena2026.ts:247]` — `modulo_obrapro: "Motor Gas (DS66)"`

**El "Motor Gas (DS66)" es de gas, no de locales.** DS66 tiene dos objetos distintos en el ordenamiento chileno y el código sólo cubre uno:

- **DS N°66/2007 MEN — Reglamento de Instalaciones Interiores y Medidores de Gas** (éste sí está implementado)
- **DS N°66/1967 — Reglamento de Instalaciones Eléctricas Interior... locales de reunión** — **no implementado**

**[LEY]** Para locales de reunión de personas / uso público, la verificación relevante es:

- **RIC N°04 Art. 3** y ss.: prohibición de cable PVC (NYA/THHN) en edificios residenciales colectivos, locales de reunión, centros comerciales, oficinas y subterráneos; **obligatorio cable libre de halógenos de baja opacidad de humos y nula emisión de gases corrosivos o tóxicos**.
- **DS N°594/2000 MINSAL**: condiciones sanitarias y ambientales en lugares de trabajo (1 WC × 15 trabajadores, agua potable, iluminación por tipo de tarea, primeros auxilios, EPP).
- **OGUC Cap. 4.3 / DS N°18/2009**: resistencia al fuego, evacuación, anchuras de escalera.
- **DS N°56/2024 MINVU**: actualización de normas de evacuación en edificios de altura.
- **Ley 20.422**: accesibilidad (rampa ≤8%, ancho ≥90 cm, rotación 150×150 cm, Braille).

**Verificación parcial ya presente:** `[CÓDIGO: src/lib/engines/electric.ts:1000-1004]` emite el warning correcto de cable libre de halógenos para LUGAR_REUNION. Eso es **una** de las cuatro capas.

**Veredicto:声明 sin sustancia en una de las cartas más visibles del producto. COSMÉTICO. Prioridad de corrección: alta** (es una afirmación comercial verificable en 5 minutos).

---

### 1.7 ⚠ CÓDIGO NORMATIVO HUÉRFANO — `src/lib/kernel/normativa/`

**Tres archivos de tablas normativas que NO se importan en ningún lado.**

Verificado: `grep "from ['\"].*normativa/(oguc|ridda|ric)['\"]|import.*OGUC_TABLES|import.*RIDDA_TABLES|import.*RIC_TABLES"` sobre `src/` → **0 resultados**. Sólo aparecen las propias declaraciones.

| Archivo                                       | LOC | Estado       |
| --------------------------------------------- | --- | ------------ |
| `[CÓDIGO: src/lib/kernel/normativa/ric.ts]`   | 75  | **Huérfano** |
| `[CÓDIGO: src/lib/kernel/normativa/oguc.ts]`  | 24  | **Huérfano** |
| `[CÓDIGO: src/lib/kernel/normativa/ridda.ts]` | 27  | **Huérfano** |

**Y no son inocuos — son datos que CONTRADICEN la implementación real:**

`[CÓDIGO: src/lib/kernel/normativa/oguc.ts:6-17]` define `OGUC_TABLES.ZONAS_TERMICAS` con 9 zonas **numeradas 1-9** y valores:

```ts
{ zona: 1, techumbreU: 0.84, murosU: 4.0, pisosU: 0.87 },
```

`[CÓDIGO: src/lib/engines/thermal.ts:57-65]` define `ZONAS_CLIMATICAS_OGUC` con zonas **A-I**:

```ts
A: { techo: 0.84, muro: 2.1, pisoVentilado: 3.6, ... }
```

**Para la zona equivalente: `murosU: 4.0` vs `muro: 2.1` — casi el doble de diferencia.** Si alguien importa `OGUC_TABLES` (o si un auditor externo lo encuentra, y lo va a encontrar), tiene una tabla que **aprobaría un muro que el motor real rechaza**.

`[CÓDIGO: src/lib/kernel/normativa/ridda.ts:23-27]` también declara `PENDIENTES_LIMITES` que ningún motor consume, y `[CÓDIGO: src/lib/kernel/normativa/ric.ts:74]` declara `FACTOR_POTENCIA_MIN: 0.93` que el motor eléctrico **nunca lee** (usa `0.93` hardcoded en tres sitios).

**Veredicto: deuda de falsedad normativa. Es exactamente el patrón "tabla que parece autoritativa y no lo es" que destruye credibilidad en auditoría. Borrrar o integrar. Coste: 1 hora.**

---

### 1.8 CATÁLOGO `normativaChilena2026.ts` — un activo de marketing con estado desactualizado

`[CÓDIGO: src/lib/data/normativaChilena2026.ts]` — 29,5 KB, 30+ normas con `organismo`, `estado: "Vigente"|"Derogada"|...`, `url_oficial`, `notas_2026`, y `modulo_obrapro` para el mapeo norma→módulo. **Estructuralmente excelente**: es un registro de flanked normative que se puede exponer.

**Aciertos:**

- `[CÓDIGO: :154-164]` marca correctamente `nch_elec_4` (NCh Elec 4/2003) como **`estado: "Derogada"`** con nota _"Reemplazada por los Pliegos RIC SEC N°01 al N°19."_ → **VERIFICADO CORRECTO.**
  **[LEY]** La NCh Elec. 4/2003 quedó derogada el **12 de julio de 2021** cuando entró en vigencia el Reglamento de Seguridad de las Instalaciones de Consumo de Energía Eléctrica (DS N°109) con sus 19 Pliegos RIC.
  → https://ingenieriadesubestaciones.com/nuevo-reglamento-de-seguridad-de-las-instalaciones-de-consumo-de-energia-electrica
  → https://www.sec.cl

  **Esto vale dinero:** la mayoría del software chileno (y buena parte del material de marketing) sigue diciendo "cumple NCh Elec. 4/2003". Estar al día con la derogación es una señal de que el equipo ley la norma, no un PDF.

- `[CÓDIGO: :430-436]` registra Ley 19.886 con UTM 2026 = $65.984 (Feb 2026) y el umbral LP >1.000 UTM.

**Desactualizaciones (Oct-2026):**

| Línea      | Afirmación                                                                                     | Realidad                                                                                                                                                                                                |
| ---------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `:283-289` | `oguc_4110`: _"Actualización 2022 MINVU"_, _"zonas climáticas (1–7)"_, _"La RS MINVU 3E/2022"_ | **DS N°15/2024, 9 zonas A–I, en vigor 28-nov-2025.** El motor térmico ya lo tiene correcto; el catálogo no.                                                                                             |
| `:16-17`   | _"NCh433 fue modificada en 2012... La actualización 2026 del INN aún no está publicada"_       | **NCh433:2026 publicada en julio 2026.**                                                                                                                                                                |
| `:56-70`   | nch433 `"NCh 433:2009 mod.2012"`                                                               | DS61/2011 + NCh433:2026.                                                                                                                                                                                |
| `:342`     | _"construcción: tasa adicional 1.7%"_ (Ley 16.744)                                             | **Cifra desactualizada.** La tasa adicional histórica (0,1% antes de Ley 20.773 / DS 67/2011) se ha elevado progresivamente; a 2026 no es 1,7%. **Requiere verificación con SUSESO antes de publicar.** |

**Veredicto: el catálogo es un activo de SEO de alta intención que hoy publicaría información errónea en la landing. Arreglar antes de usarlo como arma de marketing** — que es precisamente el uso que se le quiere dar (§4.2).

---

### 1.9 TABLA-RESUMEN DE PROFUNDIDAD DE MOTORES

| Disciplina             | Cálculo real validable                            | ¿Moat?                               | Tests   | Vacío crítico                                |
| ---------------------- | ------------------------------------------------- | ------------------------------------ | ------- | -------------------------------------------- |
| **Eléctrico RIC**      | Sí (carga, protecciones, ΔV, ocupación, empalmes) | **No**                               | 77      | Puesta a tierra, cortocircuito, selectividad |
| **Gas DS66**           | Sí (Renouard + inverso, Tabla IX, camino crítico) | **Parcial**                          | **7 ⚠** | Cobertura de tests                           |
| **Térmico OGUC**       | Sí (U, NCh853) + honesto                          | **No (técnico) / Sí (credibilidad)** | 8       | Infiltración, acreditación                   |
| **Sísmico NCh433**     | Sí (Ec. 6-2, cotas, suelo A-E)                    | **No**                               | 37      | T modal, tierra F                            |
| **Sanitario RIDAA**    | Parcial (QMP sí; presión asumida)                 | **No**                               | 11      | Presión real, cota altimétrica               |
| **Estructural NCh430** | Pre-dimensionamiento                              | **No**                               | 11      | Doble fuente de verdad sísmica               |
| **DS66 locales**       | **No existe**                                     | —                                    | 0       | **Motor inexistente**                        |
| **NCh1537**            | **No existe**                                     | —                                    | 0       | **Motor inexistente**                        |

---

## 2. MÓDULO RRHH Y LABORAL CHILENO

### 2.0 Corrección importante al encargo

> El encargo menciona _"Ley Karin 21.720"_. **La Ley Karin es la Ley N°21.643**, no 21.720.
> **[LEY]** Confirmado por múltiples fuentes oficiales: 【LEY] Ley 21.643 modifica el Código del Trabajo e incorpora disposiciones sobre prevención, investigación y sanción del acoso laboral, sexual y violencia en el trabajo.
> → SUSESO: https://www.suseso.gob.cl/613/w3-propertyvalue-726760.html
> → Subsecretaría de Previsión Social: https://previsionsocial.gob.cl/ley-karin
> → ISL: https://www.isl.gob.cl/ley-karin

**El código acierta.** `grep "21\.720"` sobre `src/` → 0 resultados. `grep "21\.643"` → 30+ resultados, todos consistentes:

- `[CÓDIGO: src/lib/domain/hr/plazosLeyKarin.ts:2]` — `LEY KARÍN (Ley N°21.643)`
- `[CÓDIGO: src/app/actions/leyKarinActions.ts:81]`
- `[CÓDIGO: src/types/rrhh/compliance.ts:4]`
- `[CÓDIGO: src/lib/rrhh/accesos.ts:47]` — `nota: "Ley 21.643"`

**El equipo leyó la ley correcta.** Nota a favor.

---

### 2.1 F30-1 — Responsabilidad Solidaria — ✅ **REAL, fail-closed, y con el bug ya corregido**

Este es **el mejor bloque de cumplimiento del repositorio**, y el ejemplo a seguir.

#### 2.1.1 El bloqueo

`[CÓDIGO: src/lib/repositories/SubcontratoRepo.ts:164-216]` — `updateEstadoAprobacion()`, cuando `nuevoEstado === "vb_finanzas"`:

1. Si la aprobación no existe → **lanza** (`:179-183`)
2. Si no tiene `subcontratoId` → **lanza** (`:185-189`)
3. Busca el subcontratista en **tres rutas** por si el id es RUT suelto, plano o `proyecto__rut` compuesto (`:196-200`)
4. Si no lo encuentra → **lanza** (`:206-210`)
5. Si `!subData.tieneF30_1AlDia` → **lanza** (`:211-215`)

```
throw new Error(
  "ComplianceError: El subcontratista no tiene su Certificado F30-1 al día. (Responsabilidad Solidaria)"
);
```

#### 2.1.2 El patrón fail-closed — y el bug que ya corrigieron

`[CÓDIGO: src/lib/repositories/SubcontratoRepo.ts:165-176]` documenta un fix de julio 2026:

> _⚠ FIX (jul-2026): este bloqueo fallaba ABIERTO. Si el subcontratista no se encontraba en `proyectos/{id}/subcontratos`, el `if (subSnap.exists())` simplemente no entraba y el pago se aprobaba sin validar nada — **con apariencia de que el control funcionaba**. Peor aún: el alta desde la UI de Abastecimiento escribe en la colección plana `subcontratos`, no en la subcolección, así que **TODO subcontratista creado por pantalla era invisible para este control**._

> _Ahora: se buscan ambas rutas y, si no se puede verificar, se BLOQUEA (fail-closed). **Un control legal que no puede comprobar el dato debe detener el pago, no dejarlo pasar.**_

**Esto merece ser destacado porque es exactamente el patrón que el encargo describía como worrying ("un bloqueo que nadie puede ver/auditar no es foso") — y el equipo lo detectó y lo arregló solo.** Es un control legal con un bypass silencioso que se convirtió en un control real.

**Tests:**

- `[CÓDIGO: src/__tests__/edpAprobacion.test.ts:78-110]` — `describe("aprobarEDP — gate F30-1 y sellado de cantidadFacturada")`, con `it("bloquea la aprobación si el subcontratista NO tiene F30-1 al día (Responsabilidad Solidaria)")` y la otra rama de éxito.
- `[CÓDIGO: src/tests/rrhh.compliance.test.ts:136-155]` — `"Aprobar pago subcontrato con F30-1 vencido lanza error"`
- `[CÓDIGO: src/lib/services/__tests__/RrhhComplianceService.test.ts:130]`

**Isla sobre la ley:** el comentario del repo menciona _"Ley 20.123"_ (`:164`), que es la ley deomie del registro. La **responsabilidad solidaria** como tal está en el **Art. 183-C del Código del Trabajo** (creado por la Ley 20.123) y se和要求 del certificado F30-1. El `tributario.ts:14` lo referencia correctamente como *"Ret. Subcontrato: Art. 183-C Código del Trabajo — hasta 15% (Ley 20.123)"`. **El atributo es correcto; la cita en SubcontratoRepo podría ser más precisa.**

#### 2.1.3 Visibilidad en UI — ✅ REAL

- `[CÓDIGO: src/components/construccion/SubcontratosView.tsx:721-729]` — "Sin F30-1 al día, los pagos a este subcontratista quedarán bloqueados"
- `[CÓDIGO: src/components/finanzas/KanbanAprobacionesView.tsx:370]` — mensaje de bloqueo en el kanban
- `[CÓDIGO: src/components/finanzas/EstadosPagoView.tsx:365-368]`
- `[CÓDIGO: src/lib/workers/AlertWorker.ts:79, 193]` — alerta proactiva de vencimiento
- `[CÓDIGO: src/app/dashboard/rrhh/documentos-empresa/page.tsx:10-13]` — el botón _"Simular Bloqueo F30-1"_ fue **eliminado** porque "solo disparaba un" toast sin efecto real. **Decisión correcta: quitaron una demo que simula el control en vez de ejecutarlo.**

**Veredicto F30-1: ✅ REAL. Es el único control del sistema que es simultáneamente (a) bloqueante, (b) fail-closed, (c) visible en UI, (d) testeado y (e) con la línea legal documentada. Debería ser el estándar de todos los demás controles.**

---

### 2.2 DT Resolución Exenta N°38 — Asistencia — 🔴 **EL AGUA NO LLEGA AL CLIENTE FINAL**

Este es el hallazgo más importante de todo el informe.

#### 2.2.1 Lo que SÍ está construido (impresionante)

**Cadena de hashes por trabajador, en servidor, inmutable.**

`[CÓDIGO: src/app/api/portal/asistencia/route.ts:33-43]`

```ts
function buildMarcajeHash(
  hashPrevio,
  trabajadorId,
  tipo,
  proyectoId,
  orgId,
  timestampMs,
): string {
  const raw = `${hashPrevio}|${trabajadorId}|${tipo}|${proyectoId}|${orgId}|${timestampMs}`;
  return createHash("sha256").update(raw).digest("hex");
}
```

Implementación **idéntica** en `[CÓDIGO: src/app/api/asistencia/marcar/route.ts:87-97]` — verificado, las dos rutas produces the same hash. (Riesgo de divergencia futura si alguien edita una; ver §4.4.)

**Tail por trabajador** — `[CÓDIGO: src/app/api/portal/asistencia/route.ts:126, 156-158, 224]`

```ts
const tailRef = db.doc(`${orgPath}/asistencia_tails/${trabajadorId}`);
const hashPrevio = tail?.hash ?? "GENESIS";
...
tx.set(tailRef, { hash, timestamp: timestampMs });
```

**Reloj del servidor, no del dispositivo** — `[CÓDIGO: src/types/asistencia.ts:73]`: `timestamp: Timestamp; // serverTimestamp() — nunca reloj del dispositivo`. Y `[CÓDIGO: src/lib/repositories/AsistenciaRepository.ts:10-13]` documenta por qué el cliente no puede escribir la cadena.

**Transacción atómica** — el marcaje y el tail se escriben juntos.

**Inmutabilidad por diseño** — `[CÓDIGO: src/types/asistencia.ts:58-64]`: una corrección crea un documento nuevo con estado `corregido` y anula el original; el `audit_log` registra la trazabilidad. `[CÓDIGO: src/types/asistencia.ts:129]` — _"SOLO addDoc — NUNCA updateDoc ni deleteDoc"_.

**Reglas de Firestore que cierran el perímetro** — `[CÓDIGO: src/__tests__/firestore.rules.test.ts:966-1045]`

```
describe("Asistencia — marcajes_asistencia/asistencia_tails/audit_log_asistencia/
          resumen_jornada escriben solo vía Admin SDK")
it("RECHAZA escribir asistencia_tails directamente (antes rota para anónimos, ahora cerrada para todos)")
```

**83 tests** en ese archivo. La superficie de escritura está sellada: sólo el Admin SDK.

**Geofencing informativo, no bloqueante** — `[CÓDIGO: src/app/api/portal/asistencia/route.ts:129-134]`: _"La ubicación y distancia quedan registradas para auditoría de RR.HH."_ La decisión de **no** bloquear el marcaje si el GPS falla es la correcta legalmente: bloquear el acceso al sueldo del trabajador por un problema de geolocalización en un sótano es un riesgo legal mayor que el beneficio del control.

**Jornada de construcción bien resuelta** — `[CÓDIGO: src/types/asistencia.ts:162-171]`

```ts
/** ⚠ ESTA CONSTANTE ASUME 5 DÍAS. En construcción, la semana de 6 días es
 *  habitual y el umbral correcto es 42 / 6 = 7 h/día. */
export const HORAS_JORNADA_DIARIA = 42 / 5;
```

Y la solución real en `[CÓDIGO: src/types/rrhh.ts:532-544]`:

```ts
/** La reducción de la Ley 21.561 (42 h/semana) es SEMANAL, no diaria. */
export function horasOrdinariasDesdeDistribucion(
  distribucion,
  jornadaSemanal = 42,
);
```

**Esto es dominio real del negocio de construcción chileno** — la mayoría del software de RRHH no lo tiene. Tests: `[CÓDIGO: src/lib/domain/hr/__tests__/jornadaDiaria.test.ts:15]`, `[CÓDIGO: src/__tests__/costoManoObra.test.ts:118]` (`"usa la jornada de 42h vigente (Ley 21.561, abril 2026)")`.

**[LEY]** Ley 21.561: jornada de **44 h** hasta el 25-04-2026, **42 h** desde el 26-04-2026, **40 h** desde el 26-04-2028.
→ Verificado: `[CÓDIGO: src/components/rrhh/ContratoFormModal.tsx:565]` lo muestra al cliente — _"Ley 21.561: 44 h hasta el 25-04-2026, 42 h desde el 26-04-2026 y 40 h desde el 26-04-2028."_ **Correcto y bien presentado.**

#### 2.2.2 🔴 EL BLOQUEANTE — Falta la autorización de la Dirección del Trabajo

**[LEY — VERIFICADO EN FUENTE OFICIAL]**

La Resolución Exenta N°38 de la Dirección del Trabajo ( promulgada 26-04-2024, publicada 09-05-2024, vigente desde abril 2025) establece **requisitos obligatorios y un procedimiento de autorización** para los sistemas electrónicos de registro y control de asistencia.

> _"b) Certificación: Resultado final del análisis técnico realizado a un sistema de registro y control de asistencia electrónico **por parte de una empresa privada independiente del desarrollador, comercializador y/o empleador usuario**, el cual concluye de manera clara y precisa que la plataforma se ajusta a todos los requisitos exigidos por la presente resolución exenta."_
>
> _"a) Autorización: Acto mediante el cual la Dirección del Trabajo, a través de un Ordinario del Departamento Jurídico, aprueba la utilización de un sistema electrónico de registro y control de asistencia en el contexto de las relaciones laborales."_
>
> **https://www.bcn.cl/leychile/navegar?idNorma=1203415**

**Infracciones tipificadas en la misma resolución (Art. 33 CT, sancionadas por Art. 508):**

> _"a) No usar un sistema de registro y control de asistencia; b) **Utilizar un sistema electrónico no autorizado por la Dirección del Trabajo**; c) Las fallas o desperfectos que entorpezcan o impidan la realización de los procesos inspectivos...; e) **Alterar la información del sistema electrónico de registro de asistencia**; f) No contar con los reportes diarios de marcaciones señalados en el artículo 27º letra e); g) No actualizar la información de sus trabajadores..."_
>
> **https://www.bcn.cl/leychile/navegar?idNorma=1203415** (texto de sanciones)

**Y la lista oficial de sistemas autorizados está publicada.** Consultada directamente:

> _"una vez obtenida la autorización de uso del sistema por parte de este Servicio, las plataformas podrán ser implementadas sin que cada empleador deba solicitar nuevamente un pronunciamiento de esta Dirección. Ello, por cuanto **se autorizan los sistemas electrónicos y no las empresas comercializadoras** ni a los usuarios."_
>
> _"Las autorizaciones de los sistemas duran dos años contados desde la fecha de emisión del respectivo Ordinario."_
>
> **https://www.dt.gob.cl/portal/1626/w3-article-124477.html**

**27 sistemas autorizados a Oct-2026. RESULTADO DE LA CONSULTA DIRECTA A LA FUENTE:**

| Sistema                             | Empresa                                  | Ordinario      | Autorizado     | Vence          | Certificador              |
| ----------------------------------- | ---------------------------------------- | -------------- | -------------- | -------------- | ------------------------- |
| GeoVictoria                         | Victoria S.A.                            | Ord. N°861     | 13.12.2024     | 13.12.2026     | Ciberlegal S.p.A.         |
| Albiorix                            | Grupo Incubo Ltda.                       | Ord. N°128     | 26.02.2025     | 26.02.2027     | Veltec Ltda.              |
| BUK                                 | BUK S.p.A.                               | Ord. N°205     | 02.04.2025     | 02.04.2027     | Ciberlegal S.p.A.         |
| QuickPass                           | QuickPassChile S.p.A.                    | Ord. N°277     | 29.04.2025     | 29.04.2027     | Ciberlegal S.p.A.         |
| GenHoras                            | Genera S.p.A.                            | Ord. N°318     | 13.05.2025     | 13.05.2027     | Tecinf Aplicada D3 S.p.A. |
| Talana                              | LINQ S.p.A.                              | Ord. N°351     | 29.05.2025     | 29.05.2027     | Ciberlegal S.p.A.         |
| **Control de Asistencia Defontana** | **Defontana Corp S.p.A.**                | **Ord. N°428** | **13.06.2025** | **13.06.2027** | Veltec Ltda.              |
| UKG WFM Kronos                      | Consultoría en Sistemas de Clase Mundial | Ord. N°429     | 13.06.2025     | 13.06.2027     | Ciberlegal S.p.A.         |
| Workera                             | Qwantec Ingeniería S.p.A.                | Ord. N°435     | 19.06.2025     | 19.06.2027     | Neosoltec S.p.A.          |
| Smartic                             | Vigatec S.A.                             | Ord. N°481     | 14.07.2025     | 14.07.2027     | Ciberlegal S.p.A.         |
| WebControl Asistencia               | WebControl Limitada                      | Ord. N°753     | 19.11.2025     | 19.11.2027     | Veltec Ltda.              |
| Agroprime Gestión de Personas       | Prime Tecnología S.A.                    | Ord. N°778     | 25.11.2025     | 25.11.2027     | Veltec Ltda.              |
| Creasis 2025                        | Santa Martina Ltda.                      | Ord. N°807     | 05.12.2025     | 05.12.2027     | Ciberlegal S.p.A.         |
| GOPS People Moving                  | Aurinet Desarrollos                      | Ord. N°276     | 27.05.2026     | 27.05.2028     | Ciberlegal S.p.A.         |
| Staff Attendance                    | GPI Software S.A.                        | Ord. N°278     | 27.05.2026     | 27.05.2028     | Neosoltec S.p.A.          |
| ... (27 en total)                   |                                          |                |                |                |                           |

### ❌ **OBRAPRO CHILE NO APARECE EN LA LISTA.**

**Cinco certificadores independientes los usan: Ciberlegal, Veltec, Neosoltec, Tecinf Aplicada D3, Agencia Certificadora Chilena.**

#### 2.2.3 Consecuencia: doble

**(a) RIESGO — un cliente de ObraPro que use el sistema de asistencia está expuestos.**
Latipificación literal es _"utilizar un sistema electrónico no autorizado por la Dirección del Trabajo"_. El hash-chain **no exime de nada** — es un requisito técnico más, no un sustituto de la autorización. Un inspector de la DT que llega con el listado puede sancionar al empleador, no a ObraPro, pero el vendedor quecommended un sistema no autorizado queda marcado.

**[HIPÓTESIS]** Este es el **mayor riesgo de cumplimiento del producto** y es invisible desde la UI: un cliente que nunca ha/faq con la DT cree que está cubierto porque ObraPro le dijo "hash-chain, Res. 38".

**(b) OPORTUNIDAD — es la mayor barrera de entrada disponible.**
El foso que se puede construir aquí es real y verificable por un tercero:

- **No se compra.** Se obtiene con un proceso de certificación ante un certificador independiente + expediente ante la DT + Ordinario.
- **Ciclos de 12-18 meses.** Ningún competidor con dinero lo replica en 6 meses.
- **Es público y tiene fecha de vencimiento.** "Estamos en la lista de la DT, Ord. N°___, vigente hasta ___" es verificable por cualquier cliente potencial en 30 segundos. **Eso es exactamente la propiedad que la landing actual no tiene.**
- **Defontana ya está.** El incumbente de RRHH chileno ya pasó por este trámite y tiene 2 años de ventaja de posicionamiento. Hay que entrar ya.

#### 2.2.4 Segundo gap: no hay verificador de la cadena

**La cadena de hashes se escribe pero NO se verifica.**

`grep "verificar|integridad|integrity"` sobre `src/app/api` no devuelve ningún endpoint de verificación de la cadena de asistencia. La verificación pública que existe (`/api/portal/verificar/[id]`) es de **liquidaciones**, no de marcajes.

**Consecuencia:** un fiscalizador pide "demuestre que el registro de asistencia de este trabajador no fue alterado". La respuesta correcta sería recorrer la cadena del `GENESIS` al último marcaje recomputando cada hash y emitiendo un acta. **Esa función no existe.**

Es una brecha de ~150-250 LOC que convierte "tenemos hashes" en "**podemos demostrar ante la DT que los hashes son íntegros**". Esto es el mismo salto que el equipo ya hizo bien con las liquidaciones (§2.5).

#### 2.2.5 Lo que Res.38 exige y NO está

De los requisitos explícitos de la resolución, ausentes del codebase:

| Requisito Res. 38                                               | Estado en ObraPro                                            |
| --------------------------------------------------------------- | ------------------------------------------------------------ |
| Certificación por empresa independiente                         | ❌ Ausente                                                   |
| Autorización (Ordinario DT)                                     | ❌ Ausente                                                   |
| Reportes diarios de marcaciones (Art. 27ª letra e) del informe) | ⚠ Parcial — hay reportes internos, no con el formato exigido |
| Reportes para fiscalización física / portal                     | ❌ Ausente                                                   |
| Mecanismo de interposición de reclamos (Art. 115 inc. 5º)       | ⚠ Parcial — hay solicitudes de asistencia                    |
| Reporte de carga a DT de clientes de software SaaS              | ❌ Ausente                                                   |
| Reporte deilers de ausencias/descansos                          | ⚠                                                            |

**Veredicto: 2.2 = 🔴 COSMÉTICO EN SU DIMENSIÓN LEGAL, REAL EN SU DIMENSIÓN TÉCNICA.**

---

### 2.3 Art. 163 / Art. 157 / Carta de aviso / Finiquito — ✅ **REAL Y PRECISADO**

`[CÓDIGO: src/lib/domain/hr/finiquitoCalculos.ts]` — 384 LOC, **29 tests** (`__tests__/finiquitoCalculos.test.ts`) + **16 tests** (`finiquitoLey21122.test.ts`).

**Tipología completa de causales** — `:28-63`. Incluye las 6 causales del Art. 159, los 7 numerales del Art. 160, Art. 161 inc. 1° y 2° (desahucio), y Art. 163 bis. El comentario `:22-27` documenta que se **amplió en 2026-10-08** desde un conjunto anterior.

**Matriz de indemnizaciones** — `:33-42`

```
CAUSALES_CON_INDEMNIZACION = ["161", "163_bis"]
CAUSALES_CON_AVISO_PREVIO    = ["161", "161_2", "163_bis"]
```

**Correcto:** el desahucio (161 inc. 2°) da aviso previo pero NO indemnización por años, salvo pacto. Es la distinción que un finiquito mal armado desde un template arruina.

**Plazo de carta de aviso** — `:71-79`

```ts
if (causal === "159_1" || "159_2" || "159_3") return { requiere: false, ... };
if (CAUSALES_CON_AVISO_PREVIO.includes(causal)) return { requiere: true, anticipacion30: true };
return { requiere: true, diasHabiles: causal === "159_6" ? 6 : 3, ... };
```

**Correcto:** mutuo acuerdo, renuncia voluntaria y muerte **no** llevan carta del empleador; 159 N°6 (caso fortuito) tiene 6 días hábiles, el resto 3.

**⚠ NOTA sobre el número de artículo:** el encargo menciona _"Art. 157 (carta de aviso)"_. **[LEY] En el Código del Trabajo chileno la carta de aviso está en los Arts. 162 y 163**, no en el 157. El Art. 157 regula elpsum del desahucio. El código usa 162/163 correctamente (`finiquitoCalculos.ts:70`). **Otra precisión del equipo sobre el encargo.**

**El bug del redondeo de los 6 meses — y la corrección**

`[CÓDIGO: src/lib/domain/hr/finiquitoCalculos.ts:107-117]`

```
* Art. 163 exige fracción "superior a seis meses", no "de seis meses o más":
* seis meses justos NO suman año, seis meses y un día SÍ. Antes se comparaba
* solo `mesesResto > 6`, así que una fracción de 6 meses y 19 días se redondeaba
* hacia abajo y el trabajador perdía un año entero de indemnización.
```

**Esto es un bug de un año completo de indemnización.** Es exactamente el tipo de defecto que en una fiscalización o un juicio laboral se convierte en responsabilidad penal (Art. 211 CT prescribe总线 los prescribe prescribe prescribe prescribe prescribe prescribe). Y el equipo lo encontró y lo arregló.

**Exclusiones deliberadas del payload canónico** — ver §2.5.

**Documento de finiquito verificable** — `[CÓDIGO: src/app/api/portal/finiquitos/[id]/pdf/__tests__/route.test.ts]` (6 tests), `[CÓDIGO: src/lib/services/pdf/finiquitoPdfService.ts]`.

**Veredicto: ✅ REAL, preciso, y con honestidad declarada.** El header `:1-16` dice que son _"VALOR SUGERIDO editable, no como cifra final automática"_ y remite a "un contador/abogado laboral antes de pagar un finiquito real". **Esa es la postura correcta.**

---

### 2.4 Ley Karin (21.643) — ✅ **REAL con un gap declarado**

`[CÓDIGO: src/lib/domain/hr/plazosLeyKarin.ts]` — 273 LOC, **44 tests** (`lib/domain/hr/__tests__/plazosLeyKarin.test.ts`) + 35 tests (`__tests__/plazosLeyKarin.test.ts`) = **79 tests**. Es el módulo de plazos más testeado del repo.

**El panel "mostraba los plazos como TEXTO informativo"** — `:9-14`

> _"Una denuncia podía llevar 45 días en investigación y la UI seguía mostrando el mismo cartel estático. El incumplimiento de estos plazos expone al empleador a multas de la Dirección del Trabajo y, en sede judicial, debilita su posición al no poder acreditar diligencia en el procedimiento."_

**Eso es un módulo que convierte un sticker en un reloj.** Y calcula contra la fecha real.

**Artículos citados** — `:18-25`: Art. 211-B inc. final (medidas de resguardo, 3 días hábiles), Art. 211-C (remisión a Inspección o investigación interna en 3 días hábiles; investigación interna concluye en máx. 30 días hábiles; remisión a la DT en 2 días hábiles tras concluir).

**[LEY]** Confirmado: la Ley 21.643 obliga a elaborar, implementar y difundir un protocolo de prevención; y establece el deber de informar **semestralmente** los canales de denuncia.
→ https://www.suseso.gob.cl/613/w3-propertyvalue-726760.html

**Confidencialidad acotada** — `[CÓDIGO: src/app/actions/leyKarinActions.ts:94, 127]`

> _"Es deliberadamente estrecho: la Ley 21.643 exige confidencialidad... 'No autorizado: solo Administración o RRHH pueden instruir una denuncia (Ley N°21.643)'"_

**Portal del trabajador con derivación a DT** — `[CÓDIGO: src/components/ui/WorkerPortal.tsx:26]`

> _"El portal informa sus derechos bajo la Ley 21.643 y lo deriva al canal oficial de la Dirección del Trabajo. **ObraPro no recibe ni almacena denuncias.**"_

**Eso es un diseño de cumplimiento responsable** — evita tomarRol dewie Receptor cuando el canal legal es la DT y un mutual. Lo dicen en la UI. **Muy buena señal de maturity.**

**🔴 GAP DECLARADO: feriados no se descuentan**

`[CÓDIGO: src/lib/domain/hr/plazosLeyKarin.ts:27-43]`

> _"⚠ LIMITACIÓN CONOCIDA — FERIADOS LEGALES... Este módulo computa DÍAS HÁBILES ADMINISTRATIVOS (lunes a viernes) y **NO descuenta los feriados legales chilenos**, porque el calendario de feriados es variable año a año (feriados móviles de la Ley 19.973 y leyes anuales) y no existe en este repositorio una fuente de datos oficial que los provea."_
>
> _"CONSECUENCIA PRÁCTICA: el cálculo es CONSERVADOR en contra del empleador — al no descontar feriados, consume los días más rápido que el cómputo legal real y puede marcar 'vencido' uno o dos días antes de tiempo."_

**Y sin embargo el repo SÍ tiene un módulo de feriados legales:** `[CÓDIGO: src/lib/domain/hr/feriadoLegal.ts — 129 LOC, 16 tests]` y `[CÓDIGO: src/lib/domain/hr/feriadoProgresivo.test.ts — 9 tests]`.

**[HIPÓTESIS]** El módulo `plazosLeyKarin.ts` no inyecta `feriadoLegal.ts` aunque existe en el mismo directorio, y el propio header (`:42-43`) dice: _"Para eliminar la limitación hay que inyectar un set de feriados verificado contra fuente oficial mediante el parámetro `feriados` de las funciones."_

**Este es un gap de 1-2 días de trabajo con un gain disproportionate**: cierra la única limitación declarada del módulo, elimina el sesgo contra el empleador, y elimina la "@HIPÓTESIS" del documento público de la empresa. **Es el quick-win de mayor ratio valor/esfuerzo de todo el informe.**

**Lo que NO está: PRICE ni el plan de gestión de riesgos psicosocial.**

- **PRICE** (Identificación de Peligros, Evaluación de Riesgos y Medidas de Control) — código tiene [CÓDIGO: `checklistsObra.ts` (33,9 KB)] y `aprendizajesDocuments.ts`, pero **no un motor PRICE**.
- **Plan de gestión de riesgos psicosocial** — Ausente como módulo.
- **Comité paritario / COPASST** — `normativaChilena2026.ts:350-361` documenta DS 40 (obligación de Departamento de Prevención de Riesgos >10 trabajadores, comité paritario, RIOHS), pero es **documental, no funcional**.

**[HIPÓTESIS]** Para el ICP de construcción, PSICO + COPASST + PRICE son la frontera de la experiencia en seguridad y el terreno donde un competidor con ISL/ACHS partnership entra. Hoy ObraPro está fuera.

**Veredicto: ✅ REAL y preciso en plazos. 🔴 Ausente en el bloque prevención/psicosocial.**

---

### 2.5 Liquidación sellada y verificación pública — ✅ **EL MEJOR PATRÓN DEL REPORTE**

Este es el módulo que demuestra que el equipo sabe hacer un lock-in legítimo.

**Dos hashes deliberadamente distintos** — `[CÓDIGO: src/lib/domain/hr/liquidacionVerificacion.ts:9-29]`

```
1. `contenidoHash` — SHA-256 del payload canónico: los montos y datos legales.
   Se IMPRIME dentro del PDF y se guarda en Firestore. Puede recalcularse en
   cualquier momento desde los datos y comparar.

2. `pdfHash` — SHA-256 de los bytes del archivo PDF. Se guarda en Firestore y en
   la metadata de Storage, pero NUNCA se imprime dentro del propio PDF: es
   matemáticamente imposible que un archivo contenga su propio hash (escribirlo
   cambia los bytes y por tanto el hash). Intentarlo produciría un sello que no
   calza con el archivo — exactamente el tipo de "sello fabricado" que este
   proyecto ya corrigió en `pdfService.ts` ("Nunca imprimir un hash inventado").
```

**Este nivel de razonamiento sobre por qué NO se hace algo es el opuesto del "moat cosmético".**

**Payload canónico determinista** — `:43-70+`

- Orden de campos **fijo y explícito**, no `Object.keys` (que depende del orden de inserción)
- Montos normalizados con `Math.round` — "un 0.0000001 de coma flotante no debe cambiar el hash"
- **Excluye explícitamente** los campos de workflow (`estado`, `firmadaEn`, `notificadaEn`, `pdfUrl`) — _"que el trabajador firme su liquidación no debe invalidar el hash del contenido que se le entregó"_
- Campo `["v", "1"]` — versión del formato canónico, "permite migrar sin romper hashes viejos"

**Verificación pública con recálculo** — `[CÓDIGO: src/app/api/portal/verificar/[id]/route.ts:167-192]`

```ts
const hashActual = createHash("sha256").update(construirPayloadCanonico(liq)).digest("hex");
const integro = hashesCoinciden(hashActual, liq.contenidoHash);
...
aviso: "Esta verificación acredita la integridad del documento emitido por ObraPro. " +
       "No constituye una validación del Servicio de Impuestos Internos ni de la Dirección del Trabajo."
```

**Distingue `valido` (el código que te pasaste corresponde al documento) de `integro` (los datos no cambiaron después de emitir).** Y enmascara el RUT del trabajador. **Tests: 11** (`src/app/api/portal/verificar/[id]/__tests__/route.test.ts`).

**El aviso legal desactiva es el movimiento correcto**: evita que el cliente crea que tiene un documento con validez SII/DT. Nadie tiene eso.

**Veredicto: ✅ REAL, y es el patrón a replicar en asistencia.**

---

### 2.6 Retención documental / ARCOP — ✅ **REAL, con razonamiento de conflicto muy bueno**

**Retención legal por colección** — `[CÓDIGO: src/lib/domain/legal/retencionDocumental.ts:32-51]`

Ocho colecciones retenidas, cada una con su norma:

- `liquidaciones_sueldo` → Art. 54 CT + respaldo cotizaciones
- `contratos_trabajo` → Art. 9 CT
- `finiquitos` → Art. 177 CT (ratificación ante ministro de fe)
- `asistencia_diaria` → Art. 33 CT + Res. Ex. N°38
- `finanzas_facturacion`, `finanzas_notas_dte`, `cuentas_por_cobrar`, `finanzas_movimientos_bancarios` → Art. 17 y **200 del Código Tributario** (prescripción 6 años)
- `audit_logs` → _"Borrarla junto con los datos que registra elimina la prueba del propio borrado"_

**[LEY]** Art. 200 del Código Tributario: la acción de fiscalización prescribe en 3 años, o en 6 años por la presentación de declaración jurada falsa o sin serANCION. Correcto.

**El conflicto que resuelve, explícito** — `:3-28`

> _"`POST /api/auth/delete-account` implementa el derecho al olvido... Ese borrado incluía liquidaciones de sueldo, contratos, finiquitos, registro de asistencia, facturación y la propia bitácora de auditoría."_
>
> _"**Ninguna de esas se puede borrar a petición del titular**, y no es una interpretación fina: el derecho de supresión NO alcanza a los datos cuyo tratamiento es necesario para cumplir una obligación legal del responsable —criterio de la Ley 19.628 y explícito en la Ley 21.719."_
>
> _"**Borrar igual no es "cumplir mejor con la privacidad"**: deja a la empresa sin cómo acreditar que pagó sueldos y cotizaciones, y destruye la prueba que protege al propio trabajador."_

**[LEY — VERIFICADO]** Ley 21.719: publicada 13-dic-2024, **entra en plena vigencia el 15 de octubre de 2027** (corregido 11-dic-2026: la Ley 21.855, D.O. 23-nov-2026, postergó desde el 1-dic-2026), modifica y reemplaza la Ley 19.628, crea la **Agencia de Protección de Datos Personales** (Art. 30), sanciones hasta **20.000 UTM**.
→ https://www.upg.cl/ley-21719-proteccion-datos
→ https://wikiguias.digital.gob.cl/datos-personales/guia-practica-implementacion-nueva-ley-datos-personales
→ https://www.bcn.cl/leychile/navegar?idNorma=2126513

**El código está exactamente en la fecha correcta**: `:12` dice _"a partir del 1 de diciembre de 2026, fecha de entrada en plena vigencia de la ley"_. **Hoy es 18-oct-2026. Faltan 6 semanas.** Esto es un activo de cumplimiento urgente y vendible.

**ARCOP — los 5 derechos implementados** — `[CÓDIGO: src/lib/domain/legal/derechosArcop.ts]` — **334 LOC, 48 tests**. El archivo más testeado del módulo legal.

**`:5-13`**

> _"La política de privacidad de ObraPro (`/legal/privacidad`) declara que 'usted y sus trabajadores gozan de los derechos de Acceso, Rectificación, Cancelación, Oposición y Portabilidad (ARCOP)'. De esos cinco, **hasta septiembre de 2026 solo Cancelación tenía un mecanismo real**. Los otros cuatro eran una promesa escrita sin nada detrás."_

**Distinción Responsable vs Encargado** — `:16-27`

> _"El CLIENTO (la constructora) es el Responsable del Tratamiento... **ObraPro es el Encargado**. Provee la infraestructura, no decide sobre los datos."_
>
> _"Consecuencia de diseño: el sistema NUNCA resuelve una solicitud por su cuenta. Registra, computa el plazo y la pone delante de quien debe decidir. Un ERP que corrigiera datos del trabajador sin pasar por el empleador estaría tomando una decisión que no le corresponde."_

**Diferencia correcta entre hábiles y corridos** — `:48-54`

> _"Plazo legal para responder una solicitud del titular: 30 días **CORRIDOS**... Confundirlos daría casi una semana y media de margen que no existe."_

**[LEY]** Ley 21.719: 6 derechos del titular, DPO obligatorio, registro de actividades de tratamiento, reporte de brechas sin dilaciones indebidas. Correcto.

**🔴 Lo que falta: el RAT (Registro de Actividades de Tratamiento).**
`[CÓDIGO: src/lib/domain/legal/derechosArcop.ts:34-39]` declara que `CATALOGO_DATOS` _"es el germen del Registro de Actividades de Tratamiento (RAT) que la misma ley exige"_ — **pero el RAT como documento exportable no existe como entregable.**

**Advertencia ya escrita por el equipo** — `:41-43`

> _"⚠ Las bases legales y las calificaciones de 'sensible' de este catálogo son una lectura razonada, **no una asesoría jurídica**. Deben revisarse con abogado antes de publicarse como declaración formal ante la Agencia."_

**Esa advertencia es exactamente la honestidad que hace defendible el proyecto. Y es también la lista de trabajo pendiente.**

**Veredicto: ✅ REAL. Es el bloque con mejor relación profundidad/esfuerzo del módulo legal. Y tiene una fecha límite legal en 6 semanas.**

---

### 2.7 Previsional / Previred / SII / F29 — ✅ **REAL**

#### 2.7.1 Previred

`[CÓDIGO: src/lib/domain/hr/previredIndicadores.ts — 485 LOC]` — el módulo previsional más grande del repo.
Tests: `previredIndicadores.test.ts` (33), `previredArchivo.test.ts` (29), `obligacionPrevisional.test.ts` (23), `resumenPrevisional.test.ts` (10), `vigenciaIndicadores.test.ts` (8), `previredCodigosAFP.test.ts` (8), `previredCodigosMutual.test.ts` (6), `fechaIndicadorPeriodo.test.ts` (6) = **123 tests**.

**Detalle raro y correcto**: `[CÓDIGO: src/lib/domain/hr/resumenPrevisional.ts:135]` — _"un trabajador trasladado re-asignaba **retroactivamente** la obra actual"_. Los traspasos de obra son un problema real de construcción: un trabajador va a la obra A en enero y a la B en marzo, y sus cotizaciones de enero pertenecen a A.

**[CÓDIGO: src/lib/domain/proyectos/models.ts:64-68]** documenta que _"cada obra puede declarar actividades económicas distintas ante Previred"_ y que un campo `codigoPrevired` _"existía pero nunca se leía al generar el archivo Previred real"_ — **bug corregido**.

**CxP Previred automática** — `[CÓDIGO: src/lib/events/handlers/AccountsPayableSubscriber.ts:55-79]` — genera la cuenta por pagar con vencimiento el día 13 del mes siguiente. **[LEY]** Correcto: la declaración y pago de cotizaciones previsionales vence el día 13 del mes siguiente.

#### 2.7.2 LRE (Libro de Remuneraciones Electrónico) — ⚠ **Correcto en códigos, NO certificado byte-a-byte**

`[CÓDIGO: src/lib/domain/hr/lreArchivo.ts:1-55]` — este header es **el segundo mejor documento de auditoría del repo**.

**El bug que corrigieron** — `:5-10`

> _"El LRE real que la aplicación genera usaba un CSV con nombres de columna inventados por el proyecto ('TOTAL_IMPONIBLE', 'DESCUENTO_AFP'…), sin relación con el formato oficial de carga que exige la Dirección del Trabajo. **Un archivo así NO es cargable en el sistema de la DT.**"_

**Fuente real, con URL** — `:13-15`

> _"Fuente: instructivo oficial de la DT, 'Instrucciones de Carga LRE': https://static-content.api.dirtrab.cl/dt-docs/lre/lre_instrucciones_de_carga.pdf Extraído automáticamente el 2026-08-21."_

**Lo verificado vs. lo no verificado, declarado** — `:17-47`

- ✅ Confirmado: nombre `rutempleador_aaaamm`, delimitador `;`, codificación ANSI/Latin-1, fechas dd/mm/aaaa, una fila = un trabajador por período, **códigos de concepto reales** (1101 RUT, 2101 Sueldo Base, 3141 AFP), **Tabla N°1 de causales de término** (159 N°1→3 … N°6→8)
- ❌ **NO** confirmado: el **orden exacto de columnas** y el **texto exacto de los encabezados** — _"El instructivo NO deja explícito y por lo tanto este módulo NO inventa (gaps declarados, no falsa certeza)"_
- ❌ **NO** inventado: los códigos de causal para Art. 160 y Art. 161 — _"se dejan SIN código DT... **mejor vacío que un código adivinado que puede ser el equivocado en un trámite legal**"_

**Conclusión honesta** — `:49-54`

> _"Este es un acercamiento **SUSTANCIAL** al formato oficial... pero **NO una implementación certificada byte-a-byte** contra la plantilla de carga."_

**Tests: 24** (`lreArchivo.test.ts`). **Veredicto: ⚠ REAL-pero-no-certificado. Declarado honestamente. Cierre: cotejar contra la plantilla oficial — 1 jornada.**

#### 2.7.3 DTE / SII — ✅ **REAL, con integración de proveedor externo**

`[CÓDIGO: src/lib/services/sii/]` — arquitectura de proveedor con abstracción:

- `emisionDte.ts` (563 LOC), `dteXml.ts` (395), `dteProvider.ts`, `dteCliente.ts`
- `proveedores/openfactura.ts` (491 LOC) — **integración real con un proveedor de facturación chileno externo**
- `proveedores/mapeo.ts` (321) — mapeo de datos a esquema del proveedor
- `proveedores/credenciales.ts` (202), `simulado.ts` (92)

**Tests SII: `emisionDte.test.ts` 32 + `dteXml.test.ts` 28 + `mapeo.test.ts` 36 + `openfactura.test.ts` 27 + `credenciales.test.ts` 12 + `siiDteRoute.test.ts` 38 = 173 tests.** Es el stack mejor testeado del repo.

**[LEY]** Retención honorarios — `[CÓDIGO: src/lib/kernel/constants/tributario.ts:37-43]`

```ts
export const RETENCION_HONORARIOS_POR_AÑO = {
  2024: 0.1375,
  2025: 0.145,
  2026: 0.1525,
  2027: 0.16,
  2028: 0.17,
};
```

**VERIFICADO CORRECTO contra fuente oficial.**
**[LEY]** El SII confirma: _"a partir del 1 de enero de 2026 el porcentaje de retención pasa de 14,5% a 15,25% llegando a 17% en 2028."_ → **https://www.sii.cl/destacados/boletas_honorarios**

**Una observación sobre la fuente BCN:** el texto original de la Ley 21.133 en bcn.cl muestra _"Año 2025: 15,25%. Año 2026: 16%"_ — es decir, **el calendario original desplazado un año.** El calendario vigente (confirmado por SII, AAFP y ChileAtiende) es 2026 = 15,25%. **El código tiene la cifra correcta y el calendario correcto.** El propio `tributario.ts:11-13` advierte: _"Verificar en sii.cl/destacados/boletas_honorarios/ cada enero antes de asumir vigencia del año siguiente."_ **Es la referencia correcta.**

**La "bomba de tiempo desactivada"** — `:31-36`

> _"⚠ BOMBA DE TIEMPO DESACTIVADA: Este mapa reemplaza la constante `TASA_RETENCION_HONORARIOS_2026` que existía en `f29Calculator.ts`. Si se llega a 2027 sin actualizar esta tabla, el test `tributario.constants.test.ts` **fallará explícitamente en CI**."_

**Eso es engineering de riesgo regulatorio bien hecho: convertir una bomba de tiempo en un test que falla en CI.** Tests: `tributario.constants.test.ts` (12) + `TaxRule.test.ts` (12).

**Nota crítica — el calendario está completo hasta 2028.** El SII escala 0,75%/año. Cuando 2027 llegue, el mapa ya tiene el valor. **No hay riesgo. Bien.**

**Retención subcontrato** — `[CÓDIGO: src/lib/kernel/constants/tributario.ts:69-72]` `RETENCION_SUBCONTRATO_MAX_PCT = 15` (Art. 183-C CT, Ley 20.123). `[CÓDIGO: src/lib/compliance/chile/laboral/RetencionConfig.ts:79]`.

**F29** — `[CÓDIGO: src/lib/domain/finanzas/facturaToF29.ts]`, `acumularFacturaEnF29()` con guard `throw new Error("Solo facturas emitidas en el SII afectan el F29")` — **regla correcta**. `[CÓDIGO: src/types/finanzas.ts:284]` `F29Resumen`, `:240` _"en el formato que el SII espera para el F29"_, y `:132` _"referencia, el SII rechaza la declaración del F29"_.

**Tests F29: `lib/domain/finanzas/libroVentasDte.test.ts` 5, `libroComprasVentas.test.ts` 11, `invoice.calc.test.ts` 3.**

**Veredicto: ✅ REAL. Pero F29 es el eslabón más débil del bloque fiscal (19 tests vs. 173 en DTE).** Y el F29 tiene **fecha**: la declaración jurada forma parte del Fisco's fiscalización.

---

### 2.8 Mercado Público — 🟡 **REAL como integración, AUSENTE como credencial**

**Lo que hay:**

- `[CÓDIGO: src/app/actions/licitaciones.ts:16-33]` — sincroniza licitaciones desde la API pública de Mercado Público. **Es un catálogo compartido, no dato propio** — _"viene de la API pública de Mercado Público, no es dato propio de ninguna organización"_. Honestidad correcta.
- `[CÓDIGO: src/lib/services/licitacionBasesAiService.ts]` — análisis de bases (tests: 12)
- `[CÓDIGO: src/components/licitaciones/CopilotoDrawer.tsx:384]` — checklist de habilitantes con "Certificado F30 y F30-1 (Dirección del Trabajo)"
- `[CÓDIGO: src/components/licitaciones/TareasPanel.tsx:39]` — tarea "Verificar vigencia de documentos (F30-1, Patente, Vigencia Sociedad)"

**Lo que NO hay:**

- **Registro de proveedor en Mercado Público / ChileProveedores.** No hay evidencia en el repo.
- **Habilitación** (pago de acreditación anual → estado "hábil").
- **Declaración de beneficiarios finales.**
- **Declaración de rubros** — crítico: si no declaras el rubro correcto, no te invitan.

**[LEY]** Requisitos vigentes (ChileCompra / Mercado Público):

1. Inicio de actividades en el SII
2. Inscripción en el Registro de Proveedores con ClaveÚnica
3. **Acreditación anual pagada** para quedar en estado "hábil"
4. **Declaración de beneficiarios finales** (empresas)
5. **Rubros declarados**
6. Mantener la información actualizada para conservar la condición de "hábil"

→ https://www.mercadopublico.cl
→ https://www.chilecompra.cl/terminos-y-condiciones-de-uso
→ https://www.chileatiende.gob.cl/fichas/547-inscripcion-de-proveedores-en-mercado-publico
→ https://galici.cl/guias/como-venderle-al-estado-chile

**El EstadoVida un comprador potencial en un semáforo.** Está en la landing? No. Es lo más barato de arreglar de la lista completa (§4.1) y lo que más rápido abre el canal de构造函数 y也确实构造 data (más de 850 organismos públicos compran).

**Sobre umbrales y TEMP de冬天** (del encargo): **[LEY]** Umbral de licitación pública: **> 1.000 UTM**; Compra Ágil hasta **100 UTM** con adjudicación en días. **[CÓDIGO: src/lib/data/normativaChilena2026.ts:430]` UTM 2026 = $65.984 (Feb 2026) — consistente.** **No hay evidencia de engine de precios/descuentos de Mercado Público** — que es correcto, porque no corresponde al vendedor del software cotizar la obra; es información del cliente. **[HIPÓTESIS]** Meter eso sería feature creep.

---

### 2.9 SENCE / SSC / FONASA / Mutualidades / ISL / ACHS / INACAPA / ARCOP

| Entidad                               | Estado       | Evidencia                                                                                                                                                                                     |
| ------------------------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AFP**                               | ✅ REAL      | `[CÓDIGO: src/lib/domain/hr/previredIndicadores.ts]` (485 LOC), `previredCodigosAFP.test.ts` (8 tests)                                                                                        |
| **FONASA / Isapre**                   | ✅ REAL      | `obligacionPrevisional.test.ts` (23) —声音 de salud checked en `RrhhComplianceService.ts:94`                                                                                                  |
| **Mutualidades (ACHS/IST/MUSEG/ISL)** | ✅ REAL      | `[CÓDIGO: src/lib/compliance/chile/…]`, `previredCodigosMutual.test.ts` (6), `RrhhComplianceService.ts:98`                                                                                    |
| **ISL / ACHS**                        | ⚠ Documental | `[CÓDIGO: src/lib/data/normativaChilena2026.ts:340]` menciona ACHS/IST/CChC como organismos administradores. **Sin partnership documentado.**                                                 |
| **SSC**                               | 🔴 Ausente   | Sin código.                                                                                                                                                                                   |
| **SENCE**                             | 🔴 Ausente   | Sin código. Relevante: `[LEY]` el artículo sobre Capacitación Computable — Ley 19.987 / SENCE — es **el incentivo fiscal que las constructoras small no explotan** y un partner de potencial. |
| **INACAPA**                           | 🔴 Ausente   | Sin código. Relevante en DS594 (§1.6).                                                                                                                                                        |
| **ARCOP (Ley 21.719)**                | ✅ REAL      | `[CÓDIGO: src/lib/domain/legal/derechosArcop.ts]` 334 LOC, **48 tests** — el módulo legal mejor testeado                                                                                      |

**Veredicto: cobertura previsional sólida y real. Los organismos de formación (SENCE/INACAPA) y de estandarización (SSC/INACAPA) están fuera. Correcto priorizarlos como partnerships, no como features.**

---

### 2.10 TABLA-RESUMEN RRHH/LABORAL

| Módulo                                         | Real o cosmético                          | Bloquea?        | Tests | Evidencia de terceros           | Fecha límite legal     |
| ---------------------------------------------- | ----------------------------------------- | --------------- | ----- | ------------------------------- | ---------------------- |
| **F30-1 resp. solidaria**                      | ✅ **REAL**                               | ✅ fail-closed  | 12+6  | ❌ (certificado es del cliente) | —                      |
| **Hash-chain asistencia**                      | ⚠ técnico real, **legalmente incompleto** | ❌              | 19    | **❌ DT Res.38**                | **URGENTE**            |
| **Carta aviso / finiquito**                    | ✅ **REAL**                               | ❌ (sugerencia) | 45    | ❌                              | —                      |
| **Ley Karin plazos**                           | ✅ **REAL**                               | ❌              | 79    | ❌                              | —                      |
| **Ley Karin prevención/psicosocial**           | 🔴 Ausente                                | ❌              | 0     | ❌                              | —                      |
| **Liquidación sellada + verificación pública** | ✅ **REAL**                               | ✅              | 28    | ✅ **público**                  | —                      |
| **LRE DT**                                     | ⚠ sustancial, no certificado              | ❌              | 24    | ❌                              | —                      |
| **Previred**                                   | ✅ **REAL**                               | ✅ (CxP)        | 123   | ❌                              | —                      |
| **DTE / SII**                                  | ✅ **REAL**                               | ✅              | 173   | ✅ **SII**                      | —                      |
| **F29**                                        | ⚠                                         | ❌              | 19    | ❌                              | Fisco puede fiscalizar |
| **Retención documental**                       | ✅ **REAL**                               | ✅              | 12    | ❌                              | **01-dic-2026**        |
| **ARCOP**                                      | ✅ **REAL** (4/5 + RAT pendiente)         | ❌              | 48    | ⚡ **Agencia** en 6 sem         | **01-dic-2026**        |
| **Mercado Público**                            | ⚡ integración sí, **registro no**        | ❌              | 12    | ❌                              | —                      |

---

## 3. EVALUACIÓN DE MOAT — HONESTIDAD BRUTAL

### 3.1 ¿Qué es copiable en 6 meses por un competidor con dinero?

**Casi todo lo que 현재 hay.**

| Activo                             | Tiempo de copia  | Por qué                                                                                                                                                                         |
| ---------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Motor eléctrico RIC completo       | **6-10 semanas** | Es un`*5¡9` de tablas y criterios. Un ingeniero eléctrico chileno con un libro del SEC lo reproduce. `ricRules.ts` tiene **5 reglas** — agregar 40 más es trabajo, no barreras. |
| Motor térmico OGUC                 | **4-6 semanas**  | `Rt = Rsi + Σ(e/λ) + Rse`, `U = 1/Rt` es undergraduate engineering. Lo difícil (la tabla A-I) es una transcripción.                                                             |
| Motor RIDAA                        | **6-8 semanas**  | Hunter + Fair-Whipple-Hsiao son fórmulas de 1900 y 1930.                                                                                                                        |
| NCh433 Ec. 6-2                     | **4-6 semanas**  | La fórmula es una línea. Las tablas son una transcripción.                                                                                                                      |
| Motor DS66 Gas                     | **6-8 semanas**  | Renouard es una fórmula de libro. La Tabla IX es una tabla.                                                                                                                     |
| Hash-chain SHA-256 de marcajes     | **1 semana**     | `sha256(prev                                                                                                                                                                    | user | type | project | ts)` es un ejercicio de 20 líneas. **No es defendible per se.** |
| Retención documental por colección | **1-2 semanas**  | Un `Record<string, string>` con 8 textos.                                                                                                                                       |
| Cálculo de plazos Ley Karin        | **2-3 semanas**  | Restar días hábiles de una fecha.                                                                                                                                               |
| LRE en formato DT                  | **3-4 semanas**  | Con el instructivo PDF, es transcripción.                                                                                                                                       |
| Tabla de retención honorarios      | **0 días**       | Es la tabla del SII, pública, en su web.                                                                                                                                        |

**La conclusión honesta: la profundidad de _conocimiento_ es real, pero la profundidad de _posición_ no lo es. Todo lo anterior es una barrera de 2-4 meses para un equipo competente con dinero. Eso es una ventaja de ejecución, no un foso.**

### 3.2 ¿Qué NO es copiable (y por qué)?

Cinco cosas. Y solo dos están construidas.

| Activo                                                 | Estado                       | Por qué no se copia                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------ | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Autorización DT (Res. 38)**                       | ❌ **NO CONSTRUIDO**         | Costo: certificador independiente (Ciberlegal/Veltec/Neosoltec) + expediente ante el Departamento Jurídico de la DT + **12-18 meses** + renovación cada 2 años. **Es público y verificable.** Es el único foso con barrier de entrada legal real en todo el informe.                  |
| **2. Historia de liquidaciones selladas**              | ✅ construido, ⚠ **latente** | Un hash no se copia, pero **3 años de liquidaciones selladas con hash, verificables públicamente, son un archivo que no se migra**. Cada mes sin cambiar de sistema es un mes más de lock. **Hoy es un pasivo que se pierde si el cliente se va — nadie lo explica así en la venta.** |
| **3. Historial de asistencia por obra**                | ⚠ parcial                    | El `audit_log_asistencia` inmutable + hash-chain por trabajador, más años de `resumen_jornada` = el archivo que un薪 auditor de DT necesita. **Mismo argumento.**                                                                                                                     |
| **4. Catálogo de partidas Chilean con precios reales** | ⚠ parcial                    | `[CÓDIGO: src/lib/data/apuBiblioteca2026.ts — 92 KB, 63 partidas]` y `[CÓDIGO: src/lib/data/catalogo-maestro-seed.ts — 246 KB, 731 partidas referenciadas]`. Es semilla, no datos propios. **Los precios reales de obra cerrada en Chile sólo se                                      | Matiden con años de uso. Esto no se compra.** |
| **5. Datos de plazos de permiso por comuna**           | ❌ no existe                 | Cuántos días tarda una DOM en responder un permiso de edificación en Ñuñoa vs. Punta Arenas, qué documentos pide cada una, tasa de rechazo. **Eso es un dataset que se acumula con uso y no se compra.**                                                                              |

**El patrón es claro: el moat no está en el código, está en (a) una autorización del Estado, (b) historial acumulado, (c) datos propios. El proyecto tiene (b) parcial y latente, y está en cero en (a), (c) y (d).**

### 3.3 El moat de norma: ¿defendible o lo compran pálido? — **Se lo compran, y ya lo tienen**

La pregunta del encargo: _los incumbents (Laudus/Softland/Defontana) ya hacen DTE y RRHH — ¿entonces tu moat es real?_

**Respuesta: no, y la evidencia es directa.**

**[LEY / Competencia — verificado]**

**Laudus** (Visma) — https://laudus.cl/contenidos/gestion-erp/por-que-elegir-un-erp-local

> _"...un **ERP local** como **Laudus** ofrece **localización nativa certificada ante el SII y la DT**."_
> _"...incorpora de manera automática toda la estructura tributaria del SII y los requerimientos de la DT (**como el Libro Electrónico de Remuneraciones y las Declaraciones Juradas 1887 y 1879**)."_

**Softland** (40+ años, 20+ países) — https://softland.com/cl/productos/softland-erp

> _"...su cumplimiento normativo y fiscal... En Chile cumple con la emisión de Documentos Tributarios Electrónicos (DTE)."_
> Módulos: IW (inventario/facturación), EW (Sueldos), PW (proveedores/tesorería), CW (contabilidad), AW (activo fijo), BI (cubos OLAP).

**Defontana** — **YA ESTÁ EN LA LISTA DE LA DT**: `Control de Asistencia Defontana | Defontana Corp S.p.A. | Ord. N°428 | 13.06.2025 → 13.06.2027 | Veltec Ltda.`

### El|scorecard brutal:

| Capacidad                           | ObraPro      | Laudus        | Softland    | Defontana         |
| ----------------------------------- | ------------ | ------------- | ----------- | ----------------- |
| DTE electrónico                     | ✅ 173 tests | ✅            | ✅          | ✅                |
| Libro de Remuneraciones             | ⚠ sustancial | ✅            | ✅          | ✅                |
| Declaraciones Juradas 1887/1879     | ❌           | ✅            | ✅          | ✅                |
| Pom subsystem payroll               | ✅ 123 tests | ✅            | ✅          | ✅                |
| F29 / libros                        | ⚠ 19 tests   | ✅            | ✅          | ✅                |
| **Asistencia autorizada DT**        | ❌           | ❌ (probable) | ❌          | **✅ Ord. N°428** |
| **Motores de ingeniería normativa** | **✅ único** | ❌            | ❌          | ❌                |
| **Puente técnico ↔ administrativo** | **✅ único** | ❌            | ⚠ proyectos | ⚠                 |

**Conclusión: en el eje que los incumbents compiten (ERP fiscal/laboral), ObraPro NO tiene ventaja — tiene un alcance comparable con menos años de producción probada y sin certificación oficial. En el eje donde ObraPro tiene ventaja real (motores normativos de ingeniería + puente), los incumbents NO compiten porque su base de clientes es会计/TSP, no ingeniería.**

### 3.4 Veredicto sobre "compran pálido" (el término del encargo)

**La norma no se compra pálido. La norma se compra con un abogado, un tipo de cambio y un mes de trabajo.** Cualquiera de los tres puede hacerlo.

Lo que sí tiene valor de compra es:

- **Autorizaciones** (que alguien más tiene que emitir)
- **Historial** (que sólo el tiempo genera)
- **Datos propios** (que sólo el volumen genera)

**Y el único de los tres que es una barrera legal real en Chile para este producto es la autorización de la DT. Es la única que no está construida.**

### 3.5 El moat "puente técnico ↔ administrativo" — ¿defendible?

**Sí y no, y la distinción importa.**

**Lo que NO es defendible:** la _integración_. Un ERP con un módulo de proyectos y un módulo de reverimientos de costos construye un puente en 2 meses. **Defontana probablemente ya tiene algo parecido** (`finanzas.ts:80` ya modela EDP con gate de subcontratista).

**Lo que SÍ es defendible:** el **puente como dato**. Concretamente:

1. **Del cubicación al estado de pago, con el mismo código de partida.** Que el cubicador, el estimador y el administrador de obra estén hablando del mismo objeto. Eso es UX, y es copiable.
2. **Del cálculo normativo al costo.** Que un cálculo RIC genere automáticamente la partida, el precio y el EDP. Eso también es copiable.
3. **⚠️ Del precio real de mercado a la siguiente estimación.** Que el sistema sepa que en la Región de Los Ríos el hormigón H25 costs X por m3 en 2026 y que eso se actualice trimestralmente. **Eso es un activo de datos que se acumula y no se copia.**

**El puente como flujo es una feature. El puente como dataset es un foso.** Y hoy el proyecto tiene el feature y un 10% del dataset (semillas de 63 y 731 partidas, no precios reales).

### 3.6 Riesgo regulatorio — ¿si el SII cambia una regla, el moat se evapora?

**Parcialmente sí, y hay que ser preciso sobre qué.**

| Regla                                 | Frecuencia de cambio                                      | ¿Evapora el moat?                                                                                                                                         |
| ------------------------------------- | --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Retención honorarios (Ley 21.133)** | **Anual, programada y telegrafiada** hasta 2028           | **NO.** El código tiene el calendario completo (`tributario.ts:37-43`) y un test que falla en CI si no se actualiza. **Ejemplar.**                        |
| **NCh433**                            | DS + norma consolidada, cada 8-15 años                    | **NO.** El DS61/2011 lleva 15 años. NCh433:2026 es un _refundido_, no un redibujo.                                                                        |
| **RIC (SEC)**                         | DS109 + 19 pliegos; el pliego se actualiza por resolución | **Riesgo medio.** Pliegos cambian más seguido (ej. el Of. Circular 1234/2024 sobre ventilación en calefones).                                             |
| **OGUC Art. 4.1.10**                  | DS cada 4-8 años                                          | **Riesgo medio-alto y REAL.** Cambió en 2024, vigente desde nov-2025. El próximo cambio traerá infiltración y ventilación, que **hoy el motor no cubre**. |
| **Ley 21.561 (jornada)**              | Programada hasta 2028                                     | **NO.** El código ya tiene 42h y muestra el roadmap a 40h en la UI.                                                                                       |
| **Ley 21.719 (datos)**                | Vigente **15-oct-2027** (Ley 21.855; antes 01-dic-2026)                                   | **Riesgo alto e inmediato.** Ver §2.6.                                                                                                                    |
| **Res. 38 (asistencia)**              | Vigente desde abr-2025, autorizaciones de 2 años          | **Ya es un problema hoy**, no un riesgo futuro.                                                                                                           |

**Respuesta a la pregunta: el moat normativo NO se evapora por cambios normativos, porque la norma es pública y cualquiera puede seguirla — eso significa que nunca fue moat. Se evapora por un cambio que aclare que tu "moat" nunca fue defensa de la norma, sinoFeature. Y la lesson es: la única defensa real contra el cambio de norma es la velocidad de reacción, y esa velocidad es exactamente la que se compra con (a) un equipo que la lee y (b) el hábito de documentar gaps.**

**El proyecto tiene el hábito. Le falta la velocidad demostrada.** `normativaChilena2026.ts` está desactualizado en OGUC, NCh433 y Ley 16.744 mientras `thermal.ts` sí está al día en OGUC. **La inconsistencia interna entre módulos es el síntoma exacto de "sin velocidad de reacción garantizada".**

### 3.7 El VEREDICTO

| Pregunta                        | Respuesta                                                                                       |
| ------------------------------- | ----------------------------------------------------------------------------------------------- |
| **¿Hay foso?**                  | **Sí, pero angosto y con una expiration date.**                                                 |
| **¿De qué profundidad?**        | **Media.** Hay profundidad de conocimiento real y verificable; no hay profundidad de posición.  |
| **¿Coste de cambio?**           | **Medio-bajo** en el producto; **alto** sólo en el historial acumulado (que hoy no se explota). |
| **¿Los incumbents lo compran?** | **En el eje ERP/laboral, sí, y ya lo hicieron.**                                                |
| **¿Lo深化 con dinero?**         | **El código, sí, en 6 meses. La autorización DT, no.**                                          |
| **¿El riesgo más grave?**       | **No tener la autorización DT (Res. 38) y recomendarla a clientes que sí quedan expuestos.**    |

**Línea de fondo:**

> El proyecto tiene un **activo real de conocimiento normativo chileno** — verificado, con gaps declarados, con la derogación de NCh Elec. 4/2003 detectada, con la Ley 21.643 correctamente citada, con el calendario de retención completo hasta 2028. Eso es raro y es un buen punto de partida.
>
> Pero **es un activo de conocimiento, no un foso**. Se convierte en foso sólo con una de tres cosas: una autorización del Estado, años de historial que el cliente no quiere perder, o datasets propios que no se compran.
>
> **Hoy tiene 0 de 3. Tiene 30% del segundo (historial) y no lo explota en la venta. La primera está a 12-18 meses de distancia y es la única con barrera legal real.**

---

## 4. ESTRATEGIA DE BLINDAJE

### 4.1 Certificaciones y credenciales

| #       | Acción                                                                                                                                                                                                               | Coste              | Plazo       | Impacto                                                                                |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ----------- | -------------------------------------------------------------------------------------- |
| **1.1** | **Certificación + Autorización DT del sistema de asistencia (Res. Ex. N°38).** Certificador independiente: **Ciberlegal** (16 de 27 sistemas autorizados), **Veltec** (7), **Neosoltec** (3). Art. 68 de la Res. 38. | $5-15M CLP         | 12-18 meses | 🔴 **CRÍTICO** — cierra riesgo legal + crea el único foso verificable                  |
| **1.2** | **Registro de Proveedores en Mercado Público (ChileProveedores) + habilitación "hábil" + declaración de beneficiarios finales + rubros correctos.**                                                                  | ~$50K/año + 2 días | 2 días      | 🟡 **ALTO ROI** — habilita >850 organismos públicos                                    |
| **1.3** | **ISO 27001:2022** — el estándar **obligatorio** en licitaciones de datos personales y⋯⋯ muchas构 licitaciones de servicios con datos. **Facturadoras y constructoras grandes lo exigen en pliego.**                 | $8-15M CLP         | 6-9 meses   | 🟡 **ALTO** — requisito de pliego, no diferenciador                                    |
| **1.4** | **ISO 9001:2015** — el código ya tiene un módulo de auditoría interna con ese rótulo `[CÓDIGO: src/app/dashboard/empresa/auditoria/page.tsx:37]`. **Certificarlo lo convierte en evidencia y no en etiqueta.**       | $5-10M CLP         | 4-6 meses   | 🟡 MEDIO                                                                               |
| **1.5** | **Certificación del LRE contra la plantilla oficial de la DT** (cerrar el gap declarado en `lreArchivo.ts:49-54`).                                                                                                   | 1-2 días           | 1 semana    | 🟡 **ALTO** — cierra la últimagap legal declarada                                      |
| **1.6** | **Dictamen de abogado laboral + abogado de datos** sobre los gaps ya declarados (`plazosLeyKarin.ts:27-43`, `derechosArcop.ts:41-43`, `lreArchivo.ts:30-47`).                                                        | $2-4M CLP          | 2-3 semanas | 🟡 **ALTO** — convierte "lectura razonada" en garantía, y **es un argumento de venta** |
| **1.7** | **Verificación de la tasa adicional de la Ley 16.744 para construcción** con SUSESO antes de publicar (`:342` dice 1,7%, cifra antigua).                                                                             | 0                  | 1 hora      | 🔴 **URGENTE** — dato público erróneo en la landing                                    |

**Nota sobre ISO 14001 (ambiental):** no la recomiendo como prioridad. No es un requisito de compra para un ERP de construcción y es la más cara de las tres. Sólo si se apunta a urbanos ESG o a_effectuarConstructoras que la exigen en pliego.

### 4.2 Qué publicar — SEO de alta intención en Chile

**El activo latente más grande del proyecto: nadie está publicando bien esto.**

**[HIPÓTESIS]** Keyword analysis cualitativa:

- _"cómo hacer una instalación eléctrica según RIC Chile"_ — **demanda de estudiantes, técnicos y proyectistas**
- _"caída de tensión máxima Chile RIC"_ — **proyectistas electricistas**
- _"cuánto cobrar la instalación eléctrica en Chile"_ — **constructores**
- _"finiquito Chile cómo se calcula"_ — **PyME constructors**
- _"F30-1 qué es"_ — **constructores que pierden una licitación**
- _"sueldo строителя Chile 2026"_ — **constructores PyME**
- _"art. 183-C retención subcontrato"_ — **departamento de administración**
- _"días hábiles Chile 2026"_ — **todo el mundo**

**La estrategia obvia y no ejecutada: publicar un "Boletín Normativo Chileno".**

**[CÓDIGO: src/lib/data/normativaChilena2026.ts]`YA ES LA BASE DE DATOS.** 30+ normas con`organismo`, `estado`, `vigencia`, `notas_2026`, `url_oficial`. **Lo que falta es:**

1. **El índice público navegable** `/normativa` — 30+ páginas, una por norma, con: qué exige, qué error es típico, qué código/ventana de regla aplica, y **el enlace a la fuente oficial**.
2. **El "qué cambió" mensual** — cuando cambie la norma, publicar el delta. **Esto es lo que un incumbent NO hace** (no tienen el equipo para vigilar 30 normas chilenas). **Es un foso de contenido real: no se compra, se摘 harvesting.**
3. **Guías de alta intención**, una por tema, cada una con una calculadora embebida que es el motor real. "Calculadora de caída de tensión RIC" con el motor de `electric.ts` detrás, actualizada a la norma vigente.
4. **Calculadora de finiquito, retención honorarios, retención subcontrato, F30-1** — cada una con la fuente legal citada y el disclaimer correcto.
5. **⚠️ Antes de publicar: arreglar `normativaChilena2026.ts`** (§1.8). Publicar la tabla de OGUC con 7 zonas cuando la norma tiene 9 desde nov-2025 en un blog de normativa **destruye la credibilidad de todo el proyecto en un clic**.

**El efecto Flywheel:**

```
Publicas "caída de tensión RIC Chile 3% o 5%"  →  El proyectista llega
   →  Usa la calculadora (motor real)            →  Ve "genera tu memoria con RIC"
      →  Crea cuenta                            →  Usa el producto
         →  Sus datos {(largo, temperatura,     →  Mejoran el modelo
            ΔV, sección, ducto)} se acumulan       de prediseño
            →  Más tráfico                        →  La DT te certifica antes
```

**El último paso es el que cierra el círculo: el contenido de tráfico financia la certificación DT.**

### 4.3 Partnerships

| Partner                                                                                                                                     | Objetivo                                                                                                                                                                          | Valor                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Certificador DT** — Ciberlegal / Veltec / Neosoltec                                                                                       | Certificación Res. 38                                                                                                                                                             | 🔴 **Imprescindible. Empezar ya.** Ciberlegal certificó 16/27.                                                                                                                                     |
| **ChileCompra / Dirección de Compras y Contratación Pública**                                                                               | Registro de proveedor,.Singleton                                                                                                                                                  | 🟡 Alta                                                                                                                                                                                            |
| **Mutualidades** — ACHS / ISL / IST                                                                                                         | Datos de terreno de accidents y carpal, **PRICE/psicosocial built con domain real**                                                                                               | 🔴 **Alta.** La Ley Karin obliga al protocolo "a través de la asistencia técnica de los organismos administradores". Un partner mutual es **el atajo legítimo** a la capa de prevención que falta. |
| **SENCE**                                                                                                                                   | Capacitación computable. Ley 19.987 es **subsidio fiscal** que las constructoras pequeñas no explotan. Un curso de DAS/Workpro en ObraPro = Lead magnet con ALIGNED con el buyer. | 🟡 Alta                                                                                                                                                                                            |
| **CChC (Cámara Chilena de la Construcción)**                                                                                                | `[CÓDIGO: src/lib/data/normativaChilena2026.ts:442-449]` ya cita el Contrato Tipo CChC 2024. Publicar su calendario de reajustes como contenido = autoridad gratuitaria.          | 🟡 Media                                                                                                                                                                                           |
| **Colegio de Ingenieros / SEC installers**                                                                                                  | Co-branded checklists. Un checklist RIC firmado por un instalador autorizado SEC es un activo de distribución.                                                                    | 🟡 Media                                                                                                                                                                                           |
| **Desarrolladores de software de facturación** — el ya implementado OpenFactura `[CÓDIGO: src/lib/services/sii/proveedores/openfactura.ts]` | Co-marketing. "ObraPro + OpenFactura = DTE + obra"                                                                                                                                | 🟢 Baja (ya impl.)                                                                                                                                                                                 |

### 4.4 Datos y datasets propios a acumular

Este es el **activo deappreciación más lento y más profundo**. Tres datasets, en orden de prioridad:

#### Dataset 1 — Catálogo de partidas Chile con precios reales ⚠ (semilla existente, no activo)

**Estado:** `[CÓDIGO: src/lib/data/apuBiblioteca2026.ts — 92 KB, 63 partidas]` (38 base + 25 añadidas jun-2026 con datos ChileCubica) y `[CÓDIGO: src/lib/data/catalogo-maestro-seed.ts — 246 KB, 731 partidas referenciadas]`. **Es semilla, no datos propios.**

**Construir:**

- **Rendimiento real por partida y zona** (no el Manual Referencial Académico, que es promedio nacional). La diferencia entre el rendimiento de un carpintero en Ñuñoa y en Puerto Montt es 25-35%. **Eso es oro y se obtiene de las obras reales de los clientes.**
- **Precios de mercado reales por región y trimestre**, con fuente declarada (contrato cerrado, no cotización).
- **Curva de aprendizaje por partida** — el 20%, 40%, 60% de avance. En construcción, esto cambia el presupuesto entero.
- *_Índice de_[[hipótesis]]**: el CCI del INE ya existe (`normativaChilena2026.ts:495`), pero **las constructoras no saben cómo aplicar el reajuste al contrato**. Un motor de reajuste contractual CChC es un producto.

**Lock:** el cliente tiene su historial de **precios reales de sus obras**. Si el próximo presupuesto usa el mismo catálogo con su propio historial, cambiar de software significa recalibrar todo.

#### Dataset 2 — Patrones de permiso y plazos 🔴 (no existe)

**Construir:**

- **Por comuna**: ¿cuántos días tarda una DOM en responder un permiso de edificación? ¿Qué documentos pide cada DOM? ¿Cuál es la tasa de rechazo y por qué? ¿Quéuilders Constructoras tienen que rehacer?
- **Por tipo de obra**: licencia de obras nuevas, ampliación, cambio de destino, 项目 de.....
- **Por zona OGUC**: qué exigencia particular aplica (protección visual, densidad, etc.).
- **Plazos reales medidos por la vía CursorOfUser**: si los clientes conectan su gestor de documentos al sistema y el sistema mide cuánto pasó realmente, se construye un dataset que **no existe públicamente**. **Eso es proprietary de verdad.**

**Fuente de valor:** "Tu permiso en Ñuñoa toma 47 días y te van a rechazar por X. Puedes adelantarlo Y días." — Eso es un argumento de venta que nadie más puede dar.

#### Dataset 3 — Patrones de cumplimiento 🔴 (no existe, y es el más barato)

**Cada vez que un cliente corrige un cálculo o un plaintiff's infractor, se registra:**

- Tipo de infractor (Regla de Oro, ocupación de ducto, U térmico, F30-1, etc.)
- Causa raíz
- Corrección aplicada

**En 2 años, esto es un modelo predictivo de "qué se le va a olvidar a esta constructora"** — y eso es un producto de advisory. **El costo marginal de construirlo es cero: es instrumentation del sistema que ya existe.**

### 4.5 Locks — construir para que el cliente NO pueda irse

**El principio: un lock real se constru��e con el cliente, no sobre el cliente.**

| Lock                                                  | Estado                             | Cómo se construye                                                                                                                                                                                                                                                                                                                                     | profundidad                 |
| ----------------------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| **1. Historial de liquidaciones selladas**            | ✅ construido, 🔴 **no explotado** | **Cada liquidación verificada públicamente es un archivo que no se migra.** El punto: hay que **decirlo en la venta**. "Llevas 18 meses y 480 liquidaciones con sello de integridad. Migrar es copiar 480 archivos y perder la capacidad de verificación pública que tus trabajadores ya usan."                                                       | 🟡 Alta (una vez explotada) |
| **2. Historial de asistencia por obra**               | ⚠ parcial                          | Igual. 3 años de audit log inmutable + hash-chain por trabajador es el archivo de un薪 fiscalización. **Y tiene el argumento de riesgo、逆: sin el sistema anterior, no puedes acreditar.                                                                                                                                                             | 🟡 Alta                     |
| **3. Cumplimiento histórico de F30-1 y subcontratos** | ✅ construido, 🔴 **no explotado** | Cada EDP bloqueado es un documento de que la empresa no financió illegalidad. **[HIPÓTESIS]** Esto es un argument de venta para 中的Mutualidad y para el sector público: "susugnemos están documentados".                                                                                                                                             | 🟡 Media                    |
| **4. F29 y libros contables**                         | ⚠                                  | `[CÓDIGO: src/types/finanzas.ts]` ya tiene F29 Resumen. **Desbloquear el F29 real (hoy 19 tests vs. 173 de DTE) convierte la suite en un lock de fin de año.**                                                                                                                                                                                        | 🟡 Media                    |
| **5. Ruta a Box propio**                              | ❌ Ausente                         | Para realmente atrapar al cliente: **exportar a SII no se puede, exportar a la competencia sí.** El único export real que hoy es `/api/portal/verificar/[id]` — un endpoint público que devuelve datos de la liquidación. **La decisión de diseño correcta es: legible hacia afuera, no portable.** Eso ya está implícito; hay que hacerlo explícito. | 🟡 Media                    |
| **6. Cumplimiento como servicio, no como feature**    | 🔴 No existe                       | **El salto que cambia el negocio:** de "software con features de cumplimiento" a "el cumplimiento de su rotación de personal en Chile". Con la DT Res. 38 autorizada, **ObraPro puede vender la certificación como servicio a constructoras que no quieren construirla.**                                                                             | 🟢 **El más alto**          |

### 4.6 Roadmap priorizado — los 5 primeros movements

| Plazo        | Acción                                                                                                                                                                                                                                                                                                                                                   | Por qué                                                                                              |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **Semana 1** | 1) Corregir `BasePdfGenerator.ts:10` → `NCh433.Of.1996 Mod.2009 (DS61/2011)`. 2) Borrar `src/lib/kernel/normativa/{ric,oguc,ridda}.ts` (huérfanos y contradictorios). 3) Verificar tasa Ley 16.744. 4) Unificar la cita de NCh433 en los 4 archivos.                                                                                                     | 🔴 **Riesgo legal inmediato, coste 1 hora.** 4 afirmaciones distintas de una norma en el mismo repo. |
| **Semana 2** | **Contactar Ciberlegal y Veltec** para cotización y alcance de la certificación Res. 38. Esto es un **proceso de 12-18 meses**: si no arranca en octubre 2026, la ventana competitive se pierde.                                                                                                                                                         | 🔴 El camino crítico del moat real.                                                                  |
| **Semana 2** | **Inspeccionar el calendario legal** de `feriadoLegal.ts` en `plazosLeyKarin.ts`. Cierra la única limitación declarada del módulo.                                                                                                                                                                                                                       | 🟡 Mejor ratio esfuerzo/valor del informe.                                                           |
| **Semana 3** | **Construir el verificador de la cadena de asistencia** (recorrer GENESIS → último marcaje, recomputar, emitir acta). Reutilizar el patrón de `verificar/[id]` que ya existe para liquidaciones.                                                                                                                                                         | 🟡 Convierte hash en prueba auditable.                                                               |
| **Semana 3** | **Registro en Mercado Público** (ChileProveedores). 2 días. **DM 1879** (declaración jurada de existencia deomercio de Employer) es un requirement declarado en la web de Laudus — verificar si aplica y constructor el archivo.                                                                                                                         | 🟡 2 días de trabajo para abrir >850 organismos públicos.                                            |
| **Mes 1-2**  | **Escribir en la venta lo que ya existe y no se dice:** "cada liquidación de su empresa lleva un sello de integridad verificable públicamente por el trabajador; 18 meses de archivo no se migra". **Y:** "su asistencia tiene hash-chain por trabajador; para que eso sea prueba ante la DT, no basta — por eso estamos.jdbc plataformas certificando". | 🟡 El historial existe. Nadie lo está vendiendo como lock.                                           |

---

## 5. ANEXO — ÍNDICE DE EVIDENCIA

### 5.1 Archivos citados

**Motores (16):**
`src/lib/engines/electric.ts:226` · `ricRules.ts:46` · `sanitary.ts:104` · `thermal.ts:155` · `structural.ts:1` · `motor-nch433-2026.ts:204` · `gas.ts:1` · `domain/gas/validators.ts:36` · `condensation.ts` · `sewer.ts` · `hydraulic.ts` · `soilMechanics.ts` · `cev.ts` · `cubicacionEngine.ts` · `apuEngine.ts` · `bc3Engine.ts`

**Kernel normativa (5):**
`src/lib/kernel/normativa/ric.ts:6` 🟥 · `oguc.ts:6` 🟥 · `ridda.ts:6` 🟥 · `ley-21718.ts` · `constants/tributario.ts:37`

**RRHH/Laboral (14):**
`src/lib/domain/hr/finiquitoCalculos.ts:28` · `plazosLeyKarin.ts:1` · `previredIndicadores.ts` · `lreArchivo.ts:1` · `liquidacionVerificacion.ts:9` · `dtXml.ts:1` · `feriadoLegal.ts` · `resumenPrevisional.ts:135` · `conciliacionJornada.ts` · `liquidacionEngine.ts` · `parametrosLiquidacion.ts` · `ausencias.ts` · `contratoReglas.ts` · `tratoProduccion.ts`

**Legal (2):** `src/lib/domain/legal/retencionDocumental.ts:32` · `derechosArcop.ts:1`

**Infraestructura de enforcement (6):**
`src/lib/repositories/SubcontratoRepo.ts:164` · `SubcontratoRepo.ts:233` · `services/RrhhComplianceService.ts:79` · `app/api/portal/asistencia/route.ts:33` · `app/api/asistencia/marcar/route.ts:87` · `app/api/portal/verificar/[id]/route.ts:167`

**Fiscal (5):**
`src/lib/services/sii/emisionDte.ts` · `dteXml.ts` · `proveedores/openfactura.ts` · `proveedores/mapeo.ts` · `domain/finanzas/facturaToF29.ts`

**Datos (6):**
`src/lib/data/normativaChilena2026.ts:53` · `apuBiblioteca2026.ts` · `catalogo-maestro-seed.ts` · `electricData.ts` · `gasData.ts` · `checklistsObra.ts`

**UI/Claims (4):**
`src/components/ui/Hero.tsx:17` 🔴 · `components/landing/faqData.ts:25` · `services/pdf/generators/BasePdfGenerator.ts:10` 🔴 · `components/ui/WorkerPortal.tsx:26`

### 5.2 Fuentes legales citadas

| Norma                                                                 | URL                                                                                                                                                                                                                                                  |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DS 109 / Pliegos RIC N°01-N°19 (deroga NCh Elec. 4/2003, 12-jul-2021) | https://ingenieriadesubestaciones.com/nuevo-reglamento-de-seguridad-de-las-instalaciones-de-consumo-de-energia-electrica · https://www.sec.cl                                                                                                        |
| **Res. Ex. N°38 DT (autorización sistemas asistencia)**               | **https://www.bcn.cl/leychile/navegar?idNorma=1203415**                                                                                                                                                                                              |
| **Listado oficial sistemas autorizados DT (27)**                      | **https://www.dt.gob.cl/portal/1626/w3-article-124477.html**                                                                                                                                                                                         |
| Ley 21.133 retención honorarios                                       | **https://www.sii.cl/destacados/boletas_honorarios** · https://www.bcn.cl/leychile/navegar?idNorma=1128420 · https://www.aafp.cl/noticias/retencion-boletas-honorarios-2026                                                                          |
| Ley 21.643 (Ley Karin)                                                | https://www.suseso.gob.cl/613/w3-propertyvalue-726760.html · https://previsionsocial.gob.cl/ley-karin · https://www.isl.gob.cl/ley-karin                                                                                                             |
| Ley 21.561 (jornada 42h/40h)                                          | Verificado en `[CÓDIGO: src/components/rrhh/ContratoFormModal.tsx:565]`                                                                                                                                                                              |
| Ley 21.719 (datos personales, vig. 15-oct-2027 por Ley 21.855; antes 01-dic-2026)                       | https://www.upg.cl/ley-21719-proteccion-datos · https://wikiguias.digital.gob.cl/datos-personales/guia-practica-implementacion-nueva-ley-datos-personales · https://www.chileatiende.gob.cl/fichas/547-inscripcion-de-proveedores-en-mercado-publico |
| DS 15/2024 OGUC Art. 4.1.10 (9 zonas A-I, vig. 28-nov-2025)           | https://www.minvu.gob.cl/wp-content/uploads/2026/01/Art-4-1-10-OGUC_RES-EDU-SAL_DITEC.pdf · https://www.bcn.cl/leychile/navegar?idNorma=1203817 · https://normacode.cl/blog/verificar-cumplimiento-termico-oguc-4-1-10                               |
| DS 61/2011 (suelos A-F)                                               | https://www.bcn.cl/leychile/Navegar?idNorma=1034101 · https://www.issmge.org/uploads/publications/84/130/FV_17_-_MT_2_-_FV.pdf                                                                                                                       |
| **NCh433:2026 (publicada jul-2026)**                                  | **https://www.iconstruccion.cl/2026/07/14/nch4332026-que-cambio-y-que-no-cambio-en-el-diseno-sismico-de-edificios** · https://madera.uc.cl/noticias/nch433-2026-que-cambia-en-el-diseno-sismico-y-que-implica-para-la-construccion-en-madera         |
| Mercado Público / ChileProveedores                                    | https://www.mercadopublico.cl · https://www.chilecompra.cl/terminos-y-condiciones-de-uso · https://www.chileatiende.gob.cl/fichas/547-inscripcion-de-proveedores-en-mercado-publico                                                                  |
| LRE DT (instructivo de carga)                                         | https://static-content.api.dirtrab.cl/dt-docs/lre/lre_instrucciones_de_carga.pdf                                                                                                                                                                     |

### 5.3 Competencia

| Producto       | Evidencia                                                                                                                          | URL                                                                  |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Laudus (Visma) | _"localización nativa certificada ante el SII y la DT... Libro Electrónico de Remuneraciones y Declaraciones Juradas 1887 y 1879"_ | https://laudus.cl/contenidos/gestion-erp/por-que-elegir-un-erp-local |
| Softland       | _"En Chile cumple con la emisión de Documentos Tributarios Electrónicos (DTE)"_ — módulos IW, EW (Sueldos), PW, CW, AW, BI         | https://softland.com/cl/productos/softland-erp                       |
| **Defontana**  | **Control de Asistencia Defontana \| Ord. N°428 \| 13.06.2025–13.06.2027 \| Veltec**                                               | **https://www.dt.gob.cl/portal/1626/w3-article-124477.html**         |

### 5.4 Los 5 hallazgos que requieren acción inmediata

| #     | Hallazgo                                                                                            | Ubicación                              | Severidad                       |
| ----- | --------------------------------------------------------------------------------------------------- | -------------------------------------- | ------------------------------- |
| **1** | PDF afirma "NCh433:2026" sobre un motor que NO la implementa y que el propio código advierte que no | `BasePdfGenerator.ts:10`               | 🔴 **Legal**                    |
| **2** | Tablas normativas huérfanas y contradictorias en el repo                                            | `kernel/normativa/{ric,oguc,ridda}.ts` | 🔴 **Credibilidad**             |
| **3** | Sistema de asistencia sin autorización DT (no está en el listado oficial de 27)                     | `asistencia/route.ts`                  | 🔴 **Legal + peor oportunidad** |
| **4** | "DS 66" anunciado en la landing sin motor de locales de uso público                                 | `Hero.tsx:17`                          | 🔴 **Credibilidad**             |
| **5** | Hash-chain sin verificador (se escribe, no se demuestra)                                            | ausente                                | 🟡 **Oportunidad**              |

---

_Fin del informe. Análisis basado en inspección de código del repositorio `C:\Estudios MVP` (rama actual) y verificación contra fuentes oficiales chilenas consultadas directamente, incluyendo la lista de sistemas autorizados de la Dirección del Trabajo._
