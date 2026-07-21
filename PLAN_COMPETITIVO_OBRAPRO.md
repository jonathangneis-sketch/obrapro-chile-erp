# Plan competitivo ObraPro Chile — Cómo finiquitar el ERP con estándar de mercado

> Documento estratégico. Escrito sin adornos: dice lo que está bien, lo que no,
> y qué hacer al respecto. Fecha: 18 de julio de 2026.
> Principio rector de todo el documento: **no prometer más de lo que damos.**

---

## 1. Diagnóstico honesto — dónde estamos de verdad

Después de una auditoría extremo a extremo del código (verificada con `npm run build`
y `npm run test` reales: build limpio, 338/338 tests pasando), este es el estado real:

**Lo que es sólido de verdad (el activo más difícil de construir):**

- Motores de cálculo normativo verificados contra fuente oficial chilena: eléctrico
  (RIC), sanitario (RIDAA), térmico (OGUC), estructural (NCh433/430/1537), gas.
  Con 338 tests automatizados. Esto es ingeniería real, no maqueta.
- Cadena del dinero unificada y sin fugas conocidas: Itemizado → APU → Presupuesto
  Maestro → Estado de Pago → F29.
- Cumplimiento legal enterrado en la lógica, no cosmético: bloqueo F30-1
  (responsabilidad solidaria), retención honorarios Ley 21.133, hash-chain de
  asistencia (DT Res. 38), cálculo de finiquito (Art. 163 CT).

**Lo que NO está a la altura todavía (la verdad que duele):**

- **La IA era humo.** El "Auditor IA" y el motor RAG devolvían respuestas fabricadas
  con apariencia de análisis real. Ya se dejaron honestos ("no implementado"), pero
  hoy no tienes IA de verdad.
- **No hay integración DTE/SII productiva.** Para un ERP chileno esto no es opcional,
  es la mesa de entrada del mercado.
- **Infraestructura de producción a medias:** rate limiter corriendo en memoria (no
  sirve en multi-instancia), Flow.cl sin credenciales productivas, Firebase todavía
  en proyecto de desarrollo.
- **Deuda de arquitectura por fragmentación:** existían 4 sistemas paralelos de
  "Partida" que no se hablaban. Ya se ataron los cabos críticos con puentes, pero
  siguen siendo parches, no un diseño unificado.
- **Cobertura de pruebas fuerte en motores, débil en flujos end-to-end de usuario.**
- **Sistema de diseño inconsistente:** ~129 usos de colores estáticos en vez de
  tokens CSS.

---

## 2. El mapa competitivo — el mercado está partido en dos

La investigación de mercado (fuentes al final) muestra que en Chile hay **dos mundos
que casi no se cruzan**:

### Mundo A — ERP administrativo/financiero
**Laudus, Defontana, Softland, ConstruIT**

- Maduros: 20+ años, miles de clientes, confianza instalada.
- Fuertes en: contabilidad, DTE/SII certificado, remuneraciones, estados de pago,
  control de obra financiero, multibodega, centros de costo.
- Precio de referencia: Laudus desde **2 UF/mes + IVA**, implementación desde 4 UF.
- **Debilidad:** cero ingeniería. No calculan ninguna instalación técnica.
- Crítica de usuarios a Softland: pensado para contadores, no para gerencia que
  toma decisiones; pocos reportes y complejo.

### Mundo B — Técnico de estudio y costos
**Presto, CYPE, ChileCubica, APU Chile**

- Fuertes en: cubicación, APU (rendimientos de mano de obra y material), presupuestos,
  control de desviaciones, generador de precios.
- **Debilidad:** no tocan F29, CxC, liquidaciones, RRHH ni nada administrativo.

### Dónde encaja ObraPro
En el **puente entre A y B, que hoy no existe en el mercado chileno.**

Ningún ERP administrativo dimensiona tu instalación eléctrica con RIC. Ningún software
técnico te genera el F29. ObraPro hace las dos cosas en el mismo sistema. **Esa es la
única ventaja defendible que tienes — y es grande.**

---

## 3. La ventaja real (y cómo no perderla)

**Posicionamiento honesto de una frase:**

> "El único sistema chileno donde el mismo ingeniero dimensiona su instalación con
> normativa vigente (RIC/RIDAA/OGUC/NCh433) y en el acto arma el APU, el presupuesto,
> el estado de pago y la liquidación — sin exportar a Excel ni saltar entre 3 programas."

Esto **no** compite de frente con Laudus en contabilidad (perderías: ellos tienen 20
años y DTE certificado). Compite en un terreno donde Laudus no juega: **el ingeniero
proyectista y la constructora chica/mediana técnica** que hoy usa CYPE + Excel +
un contador externo, y odia tener todo desconectado.

**Regla de oro para no perder la ventaja:** cada función nueva que agregues tiene que
reforzar el puente ingeniería↔gestión. Si te pones a competir con Laudus en módulos
puramente contables, diluyes lo único que te hace único y peleas donde eres más débil.

---

## 4. Brechas reales vs. el estándar de mercado

| Capacidad | Estándar del mercado | ObraPro hoy | Criticidad |
|---|---|---|---|
| DTE/SII certificado | Obligatorio, en tiempo real | No existe | 🔴 Bloqueante |
| Infra productiva (rate limit, pagos, DB) | Estándar | A medias | 🔴 Bloqueante |
| Motores de cálculo normativo | **Nadie lo tiene** | **Sólido** | 🟢 Ventaja |
| Cadena presupuesto→facturación | Presente en ERP maduros | Presente, recién unificado | 🟡 Consolidar |
| IA real (detección desviaciones) | Emergiendo (Laudus, ACC) | Humo, ya honesto | 🟡 No prometer aún |
| Movilidad/offline en terreno | Diferenciador fuerte 2025-26 | Parcial | 🟡 Oportunidad |
| BIM ligado a costos/cronograma | Diferenciador (Autodesk) | Parcial | 🟢 Oportunidad |
| Soporte humano local | Clave en Chile | Inexistente aún | 🟡 Necesario para vender |
| Madurez/confianza | 20 años los líderes | Producto joven | 🟡 Se gana con tiempo |

---

## 5. Principio rector: no prometer más de lo que damos

Este es el criterio con el que se decide TODO lo que sigue. En concreto significa:

1. **Sacar de la vista todo lo que es fachada** hasta que sea real (IA, integraciones
   no implementadas). Un botón que finge funcionar destruye más confianza que un
   "Próximamente" honesto.
2. **Advertencias visibles** en los dos calculadores con constantes sin verificar
   (coeficiente Renouard de gas, tablas térmicas DS15) hasta cerrarlas con la norma.
3. **No vender "IA"** hasta tener una integración real con un LLM. Contra Laudus, que
   ya mete IA de verdad, prometer sin tener es perder por credibilidad.
4. **No dejar entrar clientes reales** a cobrar/facturar hasta cerrar DTE + infra.

---

## 6. Plan por fases para finiquitar

Ordenado por principio: primero achicar lo prometido para que calce con lo real,
después tapar bloqueantes, y recién al final construir más.

### FASE 0 — Honestidad (días, 100% en nuestras manos, cero costo)
- Ocultar/marcar "Próximamente" el Auditor IA y cualquier acceso al RAG.
- Poner advertencia "validar con profesional antes de uso en obra" en los
  calculadores de gas (Renouard) y térmico (DS15).
- Quitar del menú cualquier módulo que sea sólo cascarón.
- **Criterio de listo:** ningún usuario puede tocar una función que finja hacer algo
  que no hace.

### FASE 1 — Bloqueantes de producción (requiere trámites tuyos, ~medio día)
- **DTE/SII:** decisión estratégica clave → **no construir esto desde cero, integrar
  un proveedor certificado** (SimpleAPI, EDICOM u otro). Construir un emisor DTE
  certificado por el SII toma meses y es riesgo regulatorio puro. Integrar uno es
  cuestión de días.
- Upstash Redis para rate limiting real (tier gratis alcanza para empezar).
- Credenciales productivas de Flow.cl.
- Proyecto Firebase de producción (obrapro-prod).
- **Criterio de listo:** una constructora real puede facturar un DTE válido y pagar
  su suscripción sin que nada corra "en memoria".

### FASE 2 — Cerrar riesgo normativo (parte en nuestras manos, parte necesita fuente)
- Advertencias ya en Fase 0. Cierre definitivo: conseguir NCh1244/NCh1079 (normas
  pagas) o un profesional con acceso, para reemplazar las 2 constantes sin verificar
  por los valores oficiales.
- **Criterio de listo:** todo número que se le muestra al usuario tiene fuente
  verificable o advertencia explícita.

### FASE 3 — Consolidar arquitectura (ingeniería real, antes de agregar alcance)
- Unificar los sistemas paralelos de "Partida" en un solo modelo canónico (hoy hay
  puentes, no unidad).
- Eliminar el Gantt duplicado y muerto (motor CPM en Web Worker que nadie usa).
- **Criterio de listo:** un dato de partida tiene un solo hogar; ninguna función
  nueva puede escribir en la colección equivocada.

### FASE 4 — Diferenciación competitiva (aquí sí se construye ventaja)
Priorizado por lo que el mercado premia y por lo que refuerza el puente:
- **Movilidad/offline en terreno** (parte diario, asistencia, avance sin señal) —
  diferenciador fuerte 2025-26 y encaja con obra chilena real.
- **BIM ligado a costos y cronograma** — terreno donde solo Autodesk juega, y tú ya
  tienes la base de costos que ellos no tienen integrada a normativa chilena.
- **IA real, acotada y verificable** — no "auditor mágico", sino algo chico y honesto:
  p. ej. detección de desviación presupuesto vs. avance real, con números trazables.
- **Criterio de listo:** cada feature nueva refuerza ingeniería↔gestión, no compite
  con Laudus en su terreno.

### FASE 5 — Pulido (al final, no bloquea nada)
- Migrar 129 colores estáticos a tokens CSS (consistencia light/dark).
- Cobertura E2E de flujos de usuario completos (hoy fuerte en motores, débil en UI).

---

## 7. Definición de "ERP terminado" — checklist de estándar de mercado

No está "terminado" hasta que TODO esto sea verdad:

- [ ] Ningún botón finge hacer algo que no hace (Fase 0).
- [ ] Emite DTE válido certificado por SII vía proveedor integrado (Fase 1).
- [ ] Nada crítico corre "en memoria" en producción (Fase 1).
- [ ] Todo número mostrado tiene fuente verificable o advertencia (Fase 2).
- [ ] Un dato de partida tiene un solo hogar en la base de datos (Fase 3).
- [ ] Existe al menos 1 diferenciador que Laudus/Defontana NO pueden copiar rápido,
      apalancado en los motores de cálculo (Fase 4).
- [ ] Hay un canal de soporte humano definido (aunque sea WhatsApp + SLA claro).
- [ ] `npm run build` y `npm run test` pasan limpios en cada release. ✅ (hoy sí)

---

## 8. Recomendación de arranque

Empezar **ya** por Fase 0 y las advertencias de Fase 2 — son 100% nuestras, cero
dependencias, cero costo, y son literalmente aplicar "no prometer más de lo que damos".
La Fase 1 se hace en cuanto tengas ~medio día para los trámites (yo dejo el código
listo y te guío paso a paso). Fase 3 en paralelo cuando no haya fuego. Fase 4 recién
cuando lo anterior esté sólido — construir diferenciación sobre base frágil es repetir
el error que pasamos el día corrigiendo.

**La síntesis honesta:** tienes el motor más difícil de construir ya hecho y bien
hecho. Lo que falta no es ingeniería de cálculo — es la capa de producto confiable
alrededor (DTE, infra, honestidad de features) y elegir bien dónde NO competir.

---

## Fuentes

- [Los mejores Software ERP para Constructoras (Chile) — ComparaSoftware](https://www.comparasoftware.cl/erp-construccion)
- [Software control de obra ERP — Laudus](https://laudus.cl/articulos/software-control-de-obras-erp/)
- [Planes y precios Laudus](https://www.laudus.cl/productos/precios.html)
- [Sistemas de Gestión para Constructoras — Defontana Chile](https://www.defontana.com/cl/industrias-constructoras)
- [Top Software de Construcción Chile 2026 — GestraCOO](https://gestracoo.com/blog/software-construccion-chile.html)
- [Presto — Software de Presupuestos y Control de Obras (Chile)](https://www.prestosoftware.cl/)
- [Cubicaciones y Estudio de Costos — ChileCubica](https://www.chilecubica.com/estudio-costos/cubicaciones/)
- [Generador de precios de la construcción Chile — CYPE](http://chile.generadordeprecios.info/)
- [Procore vs Autodesk Construction Cloud — Procore](https://www.procore.com/compare/procore-vs-autodesk)
- [The Best Software Tools for Managing Construction Projects in 2026 — TrueLook](https://www.truelook.com/blog/the-best-software-tools-for-managing-construction-projects-in-2026)
- [Mejor software de facturación electrónica Chile (SII) 2026 — Minimal Consulting](https://www.minimalconsulting.com/blog/mejor-software-facturacion-electronica-chile-sii)
- [Normativa de facturación electrónica en Chile 2026 — Facele](https://facele.cl/normativa-de-facturacion-electronica-en-chile-2026-cambios-obligaciones-y-fechas-clave/)
- [SimpleAPI — Integración de documentos electrónicos con el SII](https://www.simpleapi.cl/)
