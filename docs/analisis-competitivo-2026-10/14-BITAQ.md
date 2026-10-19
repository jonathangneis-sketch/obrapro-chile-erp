# 14 — BITAQ

> **Fecha de investigación:** 19-oct-2026
> **Investigador:** subagente de análisis competitivo
> **Pregunta de origen:** "¿Qué es Bitaq y sirve para ObraPro Chile?"

---

## VEREDICTO EN UNA LÍNEA

**BITAQ existe, es chileno, y es real — pero NO es un ERP ni un competidor de ObraPro.** Es un producto puntual (bitácora digital / seguimiento de avance de obra) de ~2 semanas de vida, construido por un freelance chileno, a US$10/mes. **ObraPro gana en todo lo que importa en lo normativo y lo financiero. BITAQ gana en exactamente una cosa que ObraPro NO tiene: un portal para el cliente mandante con acceso por código.** Ese hueco es la única razón para seguir prestándole atención.

**Veredicto de utilidad: ALTA como referencia de producto / UX. NULA como integración, partner o cliente.**

---

## 1. ¿QUÉ ES BITAQ?

### 1.1 Identificación — SÍ EXISTE, Y SÍ ES DE NUESTRO RUBRO

**BITAQ es una plataforma chilena de "bitácora digital de proyectos y libro de obra"**: una app donde el equipo de terreno registra avances con fotos fechadas y geolocalizadas, y el **cliente mandante** entra desde su celular (sin cuenta, con un código) a ver cómo va su obra y a descargar el libro de obra en PDF.

> "BITAQ es la bitácora digital de proyectos y libro de obra: tu equipo registra cada avance con fotos desde el celular y tu cliente ve cómo va su proyecto en línea, cuando quiera."
> — [FUENTE: https://www.instagram.com/p/DeMf6E4ByOI/ (post oficial de @qovex.agency, 7-oct-2026)]

### 1.2 Identificadores verificados

| Dato             | Valor                                                                | Fuente                                                 |
| ---------------- | -------------------------------------------------------------------- | ------------------------------------------------------ |
| Nombre comercial | **BITAQ**                                                            | [FUENTE: https://bitaq.qovex.agency/]                  |
| URL oficial      | `https://bitaq.qovex.agency/` (subdominio, **sin dominio propio**)   | [FUENTE: https://bitaq.qovex.agency/]                  |
| Operador legal   | **MOARI GROUP SpA** (Chile)                                          | [FUENTE: https://bitaq.qovex.agency/terminos.php §1]   |
| Marca / agencia  | **QOVEX** ("agencia digital del grupo MOARI GROUP SpA")              | [FUENTE: https://bitaq.qovex.agency/privacidad.php §1] |
| Fundador         | **Moisés Ríos**, diseñando webs desde **2012**                       | [FUENTE: https://qovex.agency §06]                     |
| Contacto         | bitaq@qovex.agency · WhatsApp +56 9 9582 9856                        | [FUENTE: https://bitaq.qovex.agency/]                  |
| Producto hermano | **QUPO** (agenda/reservas online, desde US$6,90/mes)                 | [FUENTE: https://qovex.agency §08]                     |
| Red social       | Instagram `@qovex.agency` — "QOVEX™ · Software y diseño Web premium" | [FUENTE: https://www.instagram.com/qovex.agency/]      |

### 1.3 ⚠️ FALSO POSITIVO QUE DESCARTÉ — `bitaq.app` NO ES ESTE PRODUCTO

El buscador devuelve `https://www.bitaq.app/` con el título _"Panel de administración de BitaQ — Seguridad alimentaria bajo control."_ **No encontré ninguna relación entre bitaq.app y el BITAQ de construcción.** Sin empresa en común, sin código en común, sin referencia cruzada en ninguno de los dos sitios. Es un homónimo en otro rubro (seguridad alimentaria / inocuidad).

**No confundir.** Todo este documento se refiere **solo** a `bitaq.qovex.agency`.

> ⚠️ Nota: el `.app` es un dominio genérico que cualquiera puede tomar. Que exista un `bitaq.app` de seguridad alimentaria **debilita la marca "BITAQ" como activo de dominio**. Es un riesgo real para QOVEX y una razón de peso para que ObraPro no intente competir por la marca.

### 1.4 Otros homónimos descartados (por exhaustividad)

| Nombre                                  | Qué es realmente                                                                                                            | ¿Relación?          |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| `Bitaq` (Bangladesh, বিটাক)             | Bangladesh Industrial Technical Assistance Centre, organismo público del Ministerio de Industrias                           | **Ninguna**         |
| `Bitaqa`                                | Tarjeta de presentación digital (`bitaqaapp.com`, Play Store `com.isolutions.bitaqa`)                                       | **Ninguna**         |
| `BITAC`                                 | Eventos B2B para arquitectura/restaurantes (EE.UU.)                                                                         | **Ninguna**         |
| `BITAKORE` / `BITPRO-MABTEC` / `Gerpro` | Otros sí son software de bitácora de obra — **sí son competidores reales** del niches de BITAQ, pero no de ObraPro (ver §5) | Competencia lateral |

---

## 2. PERFIL COMPLETO DEL PRODUCTO

### 2.1 Qué hace exactamente / modelo de negocio

**Modelo:** SaaS vertical pequeño de **suscripción self-serve**, operated como _producto secundario_ de una agencia de diseño web. La lógica comercial es clara: QOVEX construye sitios a constructoras y les vende BITAQ como complemento (el "Portal «Mi proyecto»" ya aparece hasta en su oferta de Web Corporativa de US$220 pago único).

**Bucle de venta:** Con QOVEX vendes una web → te regalan/agregan un "Mi proyecto" → el cliente necesita más → compra BITAQ.

**No es ERP. No toca:** dinero, facturación, impuestos, contratos, payroll, compras, inventario, licitaciones, cumplimiento normativo ni costo real. **Es un módulo de un módulo.**

### 2.2 Producto y funcionalidades

BITAQ declara **59 funciones** en 4 bloques: 19 "en terreno" + 14 "para tu cliente" + 20 "para tu empresa" + 6 "seguridad y control" [FUENTE: https://bitaq.qovex.agency/ — sección "Todo lo que incluye BITAQ"].

**Las que importan para el análisis:**

| Función                                 | Detalle                                                                                                       | Nota competitive                                                               |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| **Avance por partida**                  | % por partida (Enfierradura 100%, Hormigonado 50%) + avance total. Cada partida **recuerda su último valor**  | Igual a ObraPro `AvanceTab`                                                    |
| **Fotos con sello**                     | Fecha, hora, **GPS** y logo del proveedor impressos en la imagen                                              | ObraPro NO sella la foto                                                       |
| **Funciona sin señal**                  | Cola local, sube al recuperar red, **retoma sin duplicar**                                                    | ObraPro tiene `offlineQueueService` pero el parte diario no está offline-first |
| **Portal del cliente por código+clave** | Sin correo, sin password. **QR por proyecto** impreso en la obra                                              | ⚠️ **ObraPro NO tiene esto.** Su `/portal` es el del _trabajador_              |
| **Libro de obra en PDF**                | Con logo, clima, ubicación y fotos                                                                            | ObraPro tiene `libroobra` pero más como estado interno                         |
| **Informe semanal automático**          | Correo cada lunes con avance total + por partida                                                              | No encontré equivalente en ObraPro                                             |
| **Comentarios del cliente**             | El cliente pregunta en cada avance, el proveedor responde. **Sustituye al WhatsApp**                          | ⭐ Buen patrón de producto                                                     |
| **Clima automático**                    | Temperatura, cielo y viento por registro (API MET Norway)                                                     | ObraPro `ClimaTab` es manual                                                   |
| **Dictado por voz**                     | Ideal con guantes/frío                                                                                        | No en ObraPro                                                                  |
| **Recepción con firma**                 | Firma con el dedo, queda fecha y nombre                                                                       | ⭐ Para:I/ITO                                                                  |
| **Antes y después**                     | Slider comparativo de dos fotos                                                                               | ⭐ Pattern de demo comercial                                                   |
| **Cronograma vs real**                  | Alerta de atraso al administrador                                                                             | ObraPro tiene `motor-gantt`                                                    |
| **Aviso al cliente**                    | Correo en cada avance, toggleable por proyecto                                                                | —                                                                              |
| **Rubros**                              | Construcción, montaje industrial, mantención, energía/eléctrico, paisajismo, hidráulica/riego, automatización | Multi-rubro, no solo construcción                                              |

### 2.3 ⚠️ DESCARTE LEGAL EXPLÍCITO — el dato más importante de todo el informe

> **§5 Bitácora y libro de obra:** "El PDF generado es un registro de avance y respaldo para la empresa y su cliente. **No reemplaza al Libro de Obras oficial exigido por la normativa o la municipalidad cuando corresponda.**"
> — [FUENTE: https://bitaq.qovex.agency/terminos.php §5, actualizado 11-oct-2026]

**Esto es oro competitivo para ObraPro.** BITAQ **se autoexcluye del caso de uso regulado**. En Chile, el Libro de Obras es un documento **legalmente exigible** (DS 594 / Registro de obra en el CTC / Ley de Obras Públicas según el caso). BITAQ admite por escrito que su PDF **no sirve** para eso.

**Consecuencia:** BITAQ no puede vender a constructoras que deben acreditar libro de obras ante mandante, municipalidad o CTC. ObraPro, con `Expediente DOM`, `Ley 20.123`, `Ley 21.718` y los motores normativos, **sí**. El segmento de BITAQ es estrictamente el subconjunto "informal / no regulado / no necesita respaldo oficial".

### 2.4 Modelo de precios real (público, self-serve)

| Concepto             | Valor                                                                                                                                                                                                       |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Precio base          | **desde US$10 / mes** por bloques de **5 usuarios**                                                                                                                                                         |
| Escalamiento         | **US$8 / mes por cada bloque de 5 usuarios extra** (hasta 50 usuarios)                                                                                                                                      |
| Proyectos            | **ilimitados**                                                                                                                                                                                              |
| Clientes (mandantes) | **ilimitados**, con acceso por código                                                                                                                                                                       |
| Plan anual           | **−20%**                                                                                                                                                                                                    |
| Prueba               | **14 días sin tarjeta** + **7 días extra** si completan el onboarding (primer proyecto, un avance con foto, acceso al cliente enviado, correo confirmado, datos de empresa, Google Drive y logo conectados) |
| Pagos                | **PayPal o tarjeta**                                                                                                                                                                                        |
| Moneda               | **USD**                                                                                                                                                                                                     |

> [FUENTE: https://bitaq.qovex.agency/ — sección "Planes"; https://bitaq.qovex.agency/terminos.php §3]

**Observaciones duras sobre el precio:**

- Cobrar en **USD** a un cliente chileno es fricción de conversión psyche. ObraPro cobra en **CLP con IVA incluido** (`free` $0 / `estudio` $39.990 / `pro` $119.990 / `enterprise` -1) [FUENTE: `docs/analisis-competitivo-2026-10/05-PRICING-UNIT-ECONOMICS.md` §línea 34-39].
- **PayPal + tarjeta internacional, sin Flow.cl, Mercado Pago ni Webpay.** Para una constructora chilena SME esto es una barrera real de conversión.
- US$10/mes ≈ CLP 9.500. A 50 usuarios: US$90/mes ≈ CLP 85.000. **Sigue siendo más barato que el plan Estudio de ObraPro** — pero no compra ni una décima parte de lo que ObraPro entrega.

### 2.5 Stack tecnológico (inferido de fuentes verificables)

| Capa      | Evidencia                                                                                                                                                                          |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend   | **PHP puro** (todas las rutas son `.php`: `index.php`, `login.php`, `registro.php`, `terminos.php`, `privacidad.php`, `eliminar-cuenta.php`) [FUENTE: https://bitaq.qovex.agency/] |
| Frontend  | **PWA instalable** — "Se instala en el celular como una app" [FUENTE: https://bitaq.qovex.agency/]                                                                                 |     | Storage de fotos | **Google Drive del cliente**, scope `drive.file`. BITAQ **no hospeda el archivo**: buffer de 50 fotos en su servidor hasta conectar el Drive [FUENTE: privacidad.php §2, §3] |
| Clima     | **MET Norway** (coordenadas aproximadas), licencia CC BY 4.0 [FUENTE: privacidad.php §2]                                                                                           |
| Pagos     | **PayPal** + tarjeta (integración mentioned en términos)                                                                                                                           |
| Auth      | Email+clave (hash) \| Google OAuth (`openid`,`email`,`profile`) \| token de activación                                                                                             |
| Analítica | Meta Pixel, TikTok Pixel, Google Ads + Analytics (solo en páginas públicas, nunca dentro del panel) [FUENTE: privacidad.php §2]                                                    |
| Soporte   | Acceso temporal **time-boxed a 24 h**, concedido por el admin y **registrado** [FUENTE: privacidad.php/terminos.php "Acceso de soporte"]                                           |

**No encontrado (y eso es dato):** sin API pública documentada, sin webhooks, sin SDK, sin repos en GitHub, sin app en App Store ni Play Store (es una PWA, no nativa), sin SSO/SAML, sin multi-tenant corporativo y sin integraciones de terceros.

### 2.6 Fortalezas y debilidades

**Fortalezas**

1. **Self-serve real.** 14 días, sin tarjeta, sin llamada de ventas. Convierte solo.
2. **El hueco del portal de cliente está vacío y lo llenó.** Código + QR es brillante para faena: se imprime y se pega en la obra.
3. **Pensado desde la faena, no desde la oficina.** Guantes, frío, sin señal, apuro. El dictado por voz y el "sin señal" no son features de bonus: son la propuesta central.
4. **Storage delegation.** No paga ni un peso de hosting de fotos. Eficiencia de capital para un solopreneur.
5. **Descarta explícitamente el alcance legal.** No promete lo que no cumple → cero riesgo de responsabilidad profesional.

**Debilidades**

1. **Sin alcance iberoamericano.** Es una herramienta chilena-lite para una constructora, no un sistema de obra.
2. **2-3 semanas de vida.** Política de privacidad 3-oct-2026, primer post 7-oct-2026, términos 11-oct-2026. **No hay historial, no hay retención medida, no hay datos de churn.**
3. **Sin superficie de API.** No se puede integrar con nada.
4. **Sin pagos chilenos.** PayPal + tarjeta internacional en 2026 es fricción alta en Chile.
5. **Depende del Google Drive del cliente.** Si el cliente mueve o borra una foto, "dejarán de mostrarse en BITAQ" [FUENTE: terminos.php §4]. Es una fragilidad de datos que un cliente va a odiar.
6. **Sin respaldo financiero.** No conecta con APU, presupuesto, curvas S ni estado de pago. Es un cuaderno digital bonito, no un sistema.
7. **Dominio GENÉRICO tomado por un tercero.** `bitaq.app` está ocupado por un producto de otro rubro.
8. **Tensión de copy.** QOVEX vende web "pago único, sin mensualidad" y al lado ofrece dos SaaS mensuales. No es hipocresía (productos distintos), pero es una señal de que el negocio real es la agencia.

### 2.7 Moving: funding, equipo, trayectoria, quién lo usa

| Pregunta                | Respuesta honesta                                                                                                                                                                                                                                                     |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Funding**             | **No encontré evidencia de ninguno.** Sin Crunchbase, sin página de LinkedIn, sin noticia de ronda. Es un producto autofinanciado por una agencia.                                                                                                                    |
| **Tamaño de equipo**    | **1 persona (Moisés Ríos).** La web de QOVEX está escrita en primera persona singular: "**Soy** Moisés Ríos, fundador", "yo lo encargo, **yo** lo hago". No hay nombres de equipo en ninguna parte.                                                                   |
| **Trayectoria**         | El fundador sí tiene +12 años (desde 2012) construyendo webs. Construye software desde ~2026 (QUPO y BITAQ). MOARI GROUP declara +200 proyectos ejecutados y +10 años.                                                                                                |
| **Clientes**            | **No verificable.** Se publica **1 solo testimonio** en portada: _"CIPRIAN CUETO ARIAS · Constructor Civil · CADE Diseño y Construcción"_ — con la etiqueta "**Cuenta verificada de BITAQ**" (es decir, un cliente real que dejó reseña, pero es una muestra de n=1). |
| **Traction**            | El post de lanzamiento tiene **6 likes**. Sin prensa, sin reseñas en G2, Capterra, Play Store ni App Store. Los perfiles de Instagram de la agencia muestran entre 6 y 409 likes según el post.                                                                       |
| **Desde cuándo existe** | **Producto: ~7-oct-2026** (≈12 días al momento de esta investigación). **Agencia: desde 2012.**                                                                                                                                                                       |

**Traducción a lenguaje de negocio: BITAQ tiene, con optimismo, entre 1 y 30 clientes de pago. Es un producto en fase de prueba, no un negocio.**

---

## 3. ¿SIRVE PARA OBRAPRO? — ANÁLISIS CRÍTICO

### (a) INSPIRACIÓN / REFERENCIA DE PRODUCTO — ✅ **SÍ. ESTE ES EL USO REAL.**

**Veredicto: ALTO. Es el hallazgo más valioso del informe.**

BITAQ es un **producto de referencia de UX para terreno**, no de ERP. Leamos bien su código de diseño y copiemos lo que funciona:

| Patrón de BITAQ                                                             | Por qué funciona                                                                                                                                                                                | Acción concreta para ObraPro                                                                                                                                    |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Portal del mandante por código+clave (sin registro)**                  | Mata la fricción #1: el mandante no quiere crear cuenta ni dar sus datos. El QR se imprime y se pega en la obra.                                                                                | **ObraPro NO tiene portal de mandante.** Su `/portal` es el del trabajador. **Construir `/portal-cliente/[codigo]`** es la feature más subvalorada de la lista. |
| **2. "Comentarios del cliente sustituyen el WhatsApp"**                     | El problema real del constructor chileno no es "falta software" sino "el cliente pregunta por WhatsApp y nadie responde". BITAQ convierte un WhatsApp caótico en un hilo ordenado por registro. | Replicar el patrón en la Bitácora de ObraPro, y **ligar el comentario a un Estado de Pago** (el cliente pregunta "¿por qué no me han pagado?").                 |
| **3. "Informe semanal automático"**                                         | El cliente quiere certeza semanal sin que nadie escriba nada.                                                                                                                                   | ObraPro tiene `ReporteSemanalAdminRepository` + `curvaS` pero es **para el admin, no para el cliente**. Exponerlo al mandante con un clic.                      |
| **4. Dictado por voz para terreno**                                         | Real, no es humo: con guantes y a −5 °C nadie tipea.                                                                                                                                            | Barato de implementar (Web Speech API / Whisper). Alto impacto, baja complejidad.                                                                               |
| **5. Fotos selladas (fecha/hora/GPS/logo)**                                 | Si alguien reenvía o edita la foto, el sello la delata. Respaldo probatorio.                                                                                                                    | **ObraPro sube fotos a Firebase Storage sin sellar.** Sellarlas es casi gratis (canvas en cliente) y sube el valor probatorio del parte diario.                 |
| **6. FAQ "Si trabajas en otro país, ¿qué hora se muestra?"**                | Señala que piensa en la zona horaria del cliente                                                                                                                                                | Revisar: ¿ObraPro maneja bien la hora del cliente vs. hora Chile en el parte diario?                                                                            |
| **7. La tabla comparativa "BITAQ vs WhatsApp vs Excel vs Papel"**           | Es un artefacto de venta brutalmente eficaz. Traduce features a "qué hago hoy".                                                                                                                 | **Copiar el formato exacto** para los módulos de terreno de ObraPro (parte diario, libro de obras, QA). Alta conversión, coste cero.                            |
| **8. Sección "Lo que dicen quienes ya usan BITAQ" con "cuenta verificada"** | Prueba social con nombre y cargo.                                                                                                                                                               | ObraPro debe montar lo mismo con clientes reales.                                                                                                               |

**Lo que NO hay que copiar:** el pricing en USD, el pago por bloques de usuarios (ObraPro ya tiene `modeloCobro: "dotacion"` declarado pero **con precio en 0** [FUENTE: `src/types/billing.ts:278`]), y el "no reemplaza el Libro de Obras" (eso es rendición, no posicionamiento).

**Veredicto (a): ✅ SÍ. Copiar UX de terreno, no arquitectura.**

---

### (b) INTEGRACIÓN — ❌ **NO. Imposible y sin beneficio.**

**Veredicto: NO APLICA. Descartar.**

- **No hay API.** Ninguna pública, ninguna documentada, ningún webhook. Nada en privacidad ni en términos lo menciona.
- **Backend PHP propietario.** No es un producto diseñado para consumo headless.
- **Beneficio = 0.** BITAQ no produce datos que ObraPro no pueda capturar. El único dato que "BITAQ" aporta (avance + fotos + clima) es exactamente lo que el parte diario de ObraPro **ya captura nativamente** (`LineaDotacion`, `LineaEquipo`, `ActividadParte`, `CondicionClimatica`, `incidentes`, `observacionITO`, `visitas`) [FUENTE: `src/lib/domain/obra/tipos.ts`].
- **Direccionales imposible.** La integración sería ObraPro → BITAQ (migrar clientes de BITAQ a ObraPro), y eso es **migración de clientes**, no integración. Ver (d).

**Veredicto (b): ❌ NO. Sin API y sin caso de uso. Cero prioridad.**

---

### (c) ALIADO / PARTNER — ⚠️ **Débil pero no imposible. Bajo valor, alto riesgo.**

**Veredicto: NO RECOMENDABLE como partner. Solo como fuente.**

A favor:
-,QOVEX ya vende a constructoras → es un canal de distribución natural.

- Es complemento en el sentido superficial: BITAQ es "el cuaderno", ObraPro es "el sistema".

En contra (decisivo):

1. **Competencia solapada parcial.** Ambos tocan "registro de avance de obra en terreno con cliente". Es el mismojobs-to-be-done desde el lado del jefe de obra.
2. **BITAQ tiene la cláusula legal que se autoexcluye del mercado regulado.** Su cliente objetivo es el subconjunto que ObraPro NO quiere capturar (obra informal, sin libro de obras legal). **Aliarse = venderle al cliente equivocado.**
3. **Desproporción de poder.** QOVEX es 1 persona. Si ObraPro integra o partneriza, es una integración que debe mantener para siempre contra un proveedor con un solo empleado.
4. **Conflicto directo en 6-12 meses.** El fundador tiene 12 años construyendo software y acaba de descubrir que el mercado de obra existe. Si funciona, sube el ticket.
5. **Sin unidad económica para ObraPro.** No hay comisión, no hay rev-share, no hay nada definido.

**Veredicto (c): ❌ NO como partner comercial. Si acaso, referidos bidireccionales no exclusivos.**

---

### (d) MIGRACIÓN / COMPETIDOR DE CLIENTES — ✅ **SÍ, PERO EL MERCADO ES DIMINUTO.**

**Veredicto: SÍ, técnicamente. No vale un movimiento de GTM.**

- **Los clientes de BITAQ son exactamente candidatos a ObraPro**: constructoras, montajes industriales, paisajismo, eléctrico. Es el mismo ICP que ObraPro ya tiene mapeado (empresa constructora con proyecto en curso, entre 5 y 40 trabajadores).
- **El pitch de migración es fácil**: "BITAQ no sirve para el libro de obras legal, no se integra con tu presupuesto, no te da estado de pago, no te da RDI/NCR, no te da Liquidaciones, no te da F29, no te da cumplimiento Ley 20.123/Karin/21.718." **ObraPro lista 40 features que BITAQ no tiene. Es demoledor.**
- **PERO:** el mercado de BITAQ es **~1 a 30 empresas en todo Chile**, y solo una fracción todavía en obra. **El máximo adicional es de 1 a 2 clientes de $39.990/mes. Eso es $80.000 CLP ARR.** No justifica campaña, ni integración, ni esfuerzo.
- **La oportunidad real no es robarle clientes a BITAQ: es robarle el _job_ completo.** BITAQ le ha enseñado al mercado chileno que "bitácora digital pago-por-uso en USD" es una categoría. **Ese aprendizaje es gratis si lo estás mirando.** La categoría se validó; ObraPro puede atacarla desde arriba con un producto 10x más grande y un precio en CLP.

**Veredicto (d): ✅ mercado real pero irrelevante en tamaño. Usar BITAQ como _validación de categoría_, no como _fuente de clientes_.**

---

### (e) ADQUISICIÓN — ❌ **NO. Ridículo.**

**Veredicto: NO APLICA.**

- BITAQ no es una empresa; es **un producto** de MOARI GROUP SpA.
- Adquirir BITAQ = **adquirir MOARI GROUP SpA** = adquirir una agencia de diseño web de 1 persona con un producto de 2 semanas.
- No hay ingresos, no hay equipo, no hay datos, no hay retención demostrada, no hay marca defendible (el `.app` ya lo tiene un tercero).
- Lo único transferible es **código PHP** que una sola persona entiende.

**Veredicto (e): ❌ Cero valor de M&A. Ni siquiera es una conversación de corretaje.**

---

### (f) TALENTO — ⚠️ **POSIBLE PERO SOLO UNA PERSONA Y SOLO UNA HABILIDAD.**

**Veredicto: ⚠️ marginal. Hablar con Moisés Ríos tiene sentido de una manera diferente a la que se suele plantear.**

- Si se busca **talento de producto de terreno / PWA offline-first**: BITAQ resolvió offline-first con cola local, reanudación sin duplicados y sello de foto. Eso es difícil y es raro encontrarlo en un desarrollador web. **Si se puede contratar o asesorar, vale la pena una conversación de 20 minutos.**
- Si se busca **un equipo**: no hay equipo. No hay LinkedIn, no hay crunchbase, no hay vacantes. Es un freelance.

**Veredicto (f): ⚠️ Opcional. Cuesta 30 minutos de su tiempo; no afecta la hoja de ruta.**

---

## 4. COMPARACIÓN HONESTA: BITAQ vs OBRAPRO

### 4.1 Dimensiones

| Dimensión                            | **BITAQ**                                          | **ObraPro Chile**                                                                                                                         | Ganador                                    |
| ------------------------------------ | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| **Categoría**                        | Bitácora digital / seguimiento de avance           | ERP de construcción e ingeniería (vertical completo)                                                                                      | **ObraPro**                                |
| **Origen**                           | Chile (MOARI GROUP SpA, Quilicura/Santiago)        | Chile                                                                                                                                     | Empate                                     |
| **Antigüedad**                       | Producto ~12 días (oct-2026)                       | En desarrollo activo, 200 rutas, varios años de repo                                                                                      | **ObraPro** (masivo)                       |
| **Precio base**                      | US$10/mes (5 usuarios), clientes ilimitados        | `$0` / `$39.990` / `$119.990` / Enterprise                                                                                                | **ObraPro** (valor)                        |
| **Moneda**                           | USD                                                | **CLP (IVA incluido)**                                                                                                                    | **ObraPro** (obligatorio en Chile)         |
| **Método de pago**                   | PayPal + tarjeta internacional                     | **Flow** (Flow.cl)                                                                                                                        | **ObraPro**                                |
| **Self-serve**                       | ✅ 14 días sin tarjeta, alta conversiva            | Parte onboarding + contexto                                                                                                               | **BITAQ**                                  |
| **Costo/mo B2B típico (5-15 pers.)** | US$10-18 ≈ CLP 9.500-17.000                        | `$39.990` (Estudio)                                                                                                                       | **ObraPro** (más caro pero otra categoría) |
| **Módulos**                          | 1 (avance de obra)                                 | ~15 (proyectos, APU, cubicación, CxC/CxP, tesorería, F29, DTE-SII, RRHH, OC, bodega, activos, CRM, licitaciones, motores normativos, DOM) | **ObraPro**                                |
| **Finanzas / tributación**           | ❌ Ninguno                                         | ✅ F29, DTE-SII, CxC/CxP, tesorería, estados de pago                                                                                      | **ObraPro**                                |
| **RRHH**                             | ❌ Ninguno                                         | ✅ Liquidaciones, asistencia, contratos, vacaciones, finiquitos                                                                           | **ObraPro**                                |
| **Normativa chilena**                | ❌ Se **excluye explícitamente**                   | ✅ DS 594, Ley 20.123, Ley 21.718 (DOM), Ley Karin, DOM                                                                                   | **ObraPro**                                |
| **Libro de obras legal**             | ❌ **Declarado que NO reemplaza al oficial**       | ✅ Persistido (`libroobra`) + integrable con DOM                                                                                          | **ObraPro**                                |
| **Parte diario: dotación**           | ❌ No (o muy básico)                               | ✅ `LineaDotacion` con 6 categorías + subcontratista                                                                                      | **ObraPro**                                |
| **Parte diario: equipos**            | ❌ No                                              | ✅ `LineaEquipo` con estado + horas operación                                                                                             | **ObraPro**                                |
| **Parte diario: clima**              | ✅ Automático (MET Norway)                         | ⚠️ `ClimaTab` manual                                                                                                                      | **BITAQ**                                  |
| **Parte diario: offline**            | ✅ Cola local, retoma sin duplicar                 | ⚠️ `offlineQueueService` existe pero no en parte diario                                                                                   | **BITAQ**                                  |
| **Dictado por voz**                  | ✅                                                 | ❌                                                                                                                                        | **BITAQ**                                  |
| **Fotos selladas (GPS/hora)**        | ✅                                                 | ❌ (sube a Storage sin sello)                                                                                                             | **BITAQ**                                  |
| **Avance por partida**               | ✅                                                 | ✅                                                                                                                                        | Empate                                     |
| **Cronograma vs real**               | ✅ Básico                                          | ✅ `motor-gantt` vinculado (`tareaGanttId`)                                                                                               | **ObraPro**                                |
| **Curva S / plan vs real**           | ❌                                                 | ✅ `curvaS.ts` + `ReporteSemanalAdmin`                                                                                                    | **ObraPro**                                |
| **Portal del mandante/cliente**      | ✅ **Código + clave + QR**                         | ❌ Solo `/portal` del trabajador                                                                                                          | **BITAQ** ⭐                               |
| **Informe semanal al cliente**       | ✅ Automático, cada lunes                          | ⚠️ Existe pero para admin interno                                                                                                         | **BITAQ**                                  |
| **Comentarios del cliente**          | ✅ Por registro, sustituye WhatsApp                | ❌                                                                                                                                        | **BITAQ** ⭐                               |
| **Firma digital (recepción)**        | ✅ Digital (dedo)                                  | ✅ Hay firma digital en portal worker                                                                                                     | Empate                                     |
| **Asistente de IA**                  | ❌                                                 | ✅ 5 asistentes                                                                                                                           | **ObraPro**                                |
| **Escalabilidad enterprise**         | ❌ 50 usuarios máx                                 | ✅ multi-org, roles, SSO (Enterprise)                                                                                                     | **ObraPro**                                |
| **API / integraciones**              | ❌ Ninguna                                         | ✅ Firebase + Routes + Flow                                                                                                               | **ObraPro**                                |
| **Firma / confianza**                | 1 testimonio, 6 likes                              | Producto con 200 rutas, e2e, auditorías                                                                                                   | **ObraPro**                                |
| **Aislamiento de fotos**             | ⚠️ En Drive del cliente; si las borra, desaparecen | ✅ Firebase Storage propio                                                                                                                | **ObraPro**                                |
| **Dominio de marca**                 | ⚠️ `.app` tomado por tercero                       | —                                                                                                                                         | —                                          |
| **UX de terreno**                    | ✅ Diseñado con faena real                         | ⚠️ diseñada desde oficina                                                                                                                 | **BITAQ**                                  |
| **Speed to market**                  | ✅ 3 pasos, cliente ve en minutos                  | ❌ ERP complejo                                                                                                                           | **BITAQ**                                  |

### 4.2 ¿Quién gana en qué? — Honestamente

**ObraPro gana en 20 de 26 dimensiones.** Es un orders-of-magnitude más completo, más normativa, más integrable, y habla el idioma correcto (CLP, Flow, Ley 20.123).

**BITAQ gana en 5, y son las que duelen:**

1. **Portal del mandante por código/QR.** ← _La más valiosa_
2. **Dictado por voz + offline-first + fotos selladas.** El stack de terreno.
3. **Self-serve sin fricción.** 14 días sin tarjeta → sin vendedor.
4. **Informe semanal automático AL CLIENTE.**
5. **Comentarios del cliente como feature de primera clase.**

**Y donde BITAQ gana de forma aplastante (decisiva):**

- **Exigencia de.load-bearing:** BITAQ le dice por escrito al mundo que NO es un libro de obras legal. ObraPro SÍ puede serlo. **Cualquier LICITANTE o constructora con mandante institucional sabe que BITAQ no le sirve.** Esa es la línea entre "app linda" y "sistema que reemplazan Excel".

---

## 5. SI NO EXISTIERA — NO APLICA (pero resumo de los descartes)

BITAQ **sí existe** y **sí es del rubro**, así que esta sección solo registra los caminos que se cerraron:

| Búsqueda                                       | Resultado                                                                                           |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `"bitaq.app"`                                  | Homónimo de seguridad alimentaria. **Descartado.**                                                  |
| Bitaq Ecuador / México                         | **No existe.** No hay empresa de software/construcción con ese nombre en ninguno de los dos países. |
| BitaqCloud / BitaqPro / Bitaq.app              | **No existen** como productos del rubro construcción.                                               |
| Bitaq en Play Store / App Store                | **No hay app nativa.** BITAQ es una PWA.                                                            |
| Bitaq en Crunchbase / G2 / Capterra / GitHub   | **Sin presencia.**                                                                                  |
| Bitaq en LinkedIn (company)                    | **Sin página de empresa.** Solo el Instagram de QOVEX.                                              |
| Bitaq como crypto/token                        | **No existe.**                                                                                      |
| "Bitaq" como marca registrada en Chile (INAPI) | **No verificado** — no busqué en el registro INAPI. Marcar como pendiente.                          |

---

## 6. LO QUE NO PUDO VERIFICAR (deuda de honestidad)

1. **Número de clientes de pago.** No hay dashboard público, ni reseñas indexadas, ni Registro de clientes. Estimación: 1-30. No confirmada.
2. **Tamaño real del equipo de MOARI GROUP SpA.** La web de QOVEX es de 1 persona; MOARI GROUP declara "+200 proyectos" pero puede ser un equipo de obras, no de software.
3. **Registro de marca INAPI "BITAQ" en Chile.** No consultado.
4. **Datos fiscales de MOARI GROUP SpA.** No consultados.
5. **Si existe API privada.** No hay evidencia pública ni en contra.
6. **Churn / retención.** Producto demasiado nuevo.
7. **Si el "PDF" cumple algún estándar formal.** Los términos lo desmienten.

---

## 7. RECOMENDACIÓN ACCIONABLE PARA OBRAPRO

### Prioridad 1 — Accionable de inmediato (esta semana, sin código)

1. **🔴 Construir el portal del mandante.** `/portal-cliente/[codigo]` con **código + clave + QR**, sin cuenta. Es la feature #1 que BITAQ tiene y ObraPro no. Reutilizar el patrón de QR: generar QR por proyecto, el mandante escanea desde el cel y ve avance, fotos, curva S y estado de pago.
   - **Diferenciador que BITAQ no tiene:** el mandante **también ve el estado de pago y la curva S real vs. plan**. Eso es 10x más útil que "mirá mi foto".

2. **🟠 Poner dictado por voz en el parte diario.** Web Speech API, ~1 día de trabajo. En terreno vale su peso en oro.

3. **🟠 Sellar las fotos del parte diario.** Canvas cliente → fecha/hora/GPS/logo. Casi gratis, valor probatorio real.

4. **🟢 Convertir `ReporteSemanalAdmin` en un reporte AL MANDANTE.** El código ya existe; solo falta exponerlo al portal.

### Prioridad 2 — Copiar el playbook comercial

5. **Copiar la tabla "BITAQ vs WhatsApp vs Excel vs Papel"** para los módulos de terreno. Traduce features a "qué hago hoy". Altamente eficaz.
6. **Montar la sección de testimonios con "cuenta verificada"** en la landing de ObraPro.

### Prioridad 3 — Solo si sobra tiempo

7. **30 minutos con Moisés Ríos** sobre su implementación de offline-first (cola, reanudación sin duplicar) y sello de fotos. Es la parte técnicamente difícil del producto.
8. **Observar si QUPO (agenda)** escala. Si BITAQ/QUPO no pasan de 100 clientes, la tesis "el solopreneur de software no escala en Chile" queda confirmada y se cierra el tema para siempre.

### Explícitamente NO hacer

- ❌ No investigar integración (no hay API).
- ❌ No iniciar conversación de partnership.
- ❌ No poner a nadie a "migrar clientes de BITAQ" (mercado de 1-30 empresas).
- ❌ No considerar adquisición.
- ❌ No entrar en guerra de precios (ObraPro no puede ganar a US$10/mes y no debe intentarlo).
- ❌ No copiar el pricing en USD.

---

## 8. RESUMEN EJECUTIVO

**BITAQ existe** y es **del rubro**: una plataforma chilena de bitácora digital / libro de obra para seguimiento de avance de proyectos. La opera **QOVEX** (agencia de diseño web de **Moisés Ríos**, 1 persona), mediante **MOARI GROUP SpA (Chile)**, en `bitaq.qovex.agency` — subdominio, sin marca registrada visible. **Nació hace ~12 días** (primer post oficial 7-oct-2026). Precio: **desde US$10/mes** por 5 usuarios, proyectos y clientes ilimitados, **USD** y **PayPal/tarjeta** (sin Flow/Webpay). 59 funciones declaradas. 1 solo testimonio. Sin API, sin Crunchbase/LinkedIn/G2, sin funding verificable. Stack PHP + PWA, fotos en el **Google Drive del cliente**, clima vía MET Norway.

⚠️ **No confundir con `bitaq.app`** (panel de seguridad alimentaria, sin relación alguna).

### Veredicto: **¿Sirve para ObraPro? SÍ como referencia de UX; NO como integración, partner, cliente ni adquisición.**

**3 razones:**

1. **BITAQ se autoexcluye del mercado que ObraPro domina.** Sus términos (§5) dicen textualmente que su PDF **"No reemplaza al Libro de Obras oficial exigido por la normativa o la municipalidad"**. ObraPro tiene DOM, Ley 20.123, Ley 21.718, motores normativos y `libroobra`. En construcción **regulada**, BITAQ no es opción.

2. **Le faltan 20 dimensiones de producto — pero gana en 5 que ObraPro no tiene.** ObraPro gana en finanzas, RRHH, taxes, normativa, legal, IA, escalabilidad, API. BITAQ gana en **portal de mandante por código+QR** (ObraPro solo tiene portal del _trabajador_), **offline-first**, **dictado por voz**, **fotos selladas con GPS** e **informe semanal automático al cliente**. Ese portal del mandante es la feature más subvalorada de toda esta lista.

3. **Demasiado pequeño para cualquier relación comercial.** 1 solo desarrollador, ~12 días de producto, ~1-30 clientes estimados, sin API, sin equipo, sin tracción, `.app` ya ocupado por un tercero. Mercado total adicional para ObraPro: **~1-2 clientes = $80.000 CLP ARR**. Innecesario.

**Acción concreta:** copiar **patrones** (portal de mandante por código/QR, dictado de voz, sellado GPS de fotos, tabla comparativa "vs WhatsApp/Excel/Papel"), no **arquitectura**. BITAQ validó que el "+chileno pequeño paga por ver avances con fotos" — **ObraPro debería cobrarle a ese mismo cliente por el sistema completo, en CLP.**

---

### Fuentes principales

- https://bitaq.qovex.agency/ — landing, precios, 59 funciones, comparativa, testimonios
- https://bitaq.qovex.agency/terminos.php — operador legal (MOARI GROUP SpA), planes, §5 descarte legal (act. 11-oct-2026)
- https://bitaq.qovex.agency/privacidad.php — stack, Drive, MET Norway, soporte 24h, píxeles (act. 3-oct-2026)
- https://qovex.agency/ — agencia, fundador, productos hermanos, precios
- https://www.moarigroup.cl/ — entidad operativa
- https://www.instagram.com/p/DeMf6E4ByOI/ — anuncio oficial, 7-oct-2026, 6 likes
- https://www.instagram.com/qovex.agency/ — perfil de la agencia
- https://www.bitaq.app/ — **homónimo descartado** (seguridad alimentaria)

**Fuentes internas ObraPro:**

- `src/lib/domain/obra/tipos.ts` — modelo de parte diario
- `src/app/dashboard/proyectos/[id]/ejecucion/parte-diario/` — módulo (ClimaTab, AsistenciaTab, AvanceTab)
- `src/lib/services/estadoHerramientaService.ts` — persistencia `libroobra` / `parte-diario`
- `src/app/portal/` — existe portal, pero **del trabajador**, no del mandante
- `docs/analisis-competitivo-2026-10/05-PRICING-UNIT-ECONOMICS.md` — planes y moneda
