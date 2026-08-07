# Catálogo maestro de cubicación — ObraPro Chile

> Análisis exhaustivo de TODO lo cubicable en construcción e ingeniería civil
> chilena. Base para expandir el motor de cubicación. Fecha: 19-jul-2026.
>
> Estado: ✅ ya implementado · 🔶 Lote 1 (este ciclo) · ⬜ roadmap
>
> Marco normativo: NCh353 (cubicación edificación), NCh204 (acero), NCh430/1156
> (armadura/presupuesto), Manual de Carreteras MOP Vol.2 y Vol.3 (movimiento de
> tierras, pavimentos), OGUC 5.7.5 (cubiertas), Itemizado Estándar CDT-AOA
> (~140-250 partidas de edificación).

---

## A. Obras preliminares y faenas

| Ítem | Unidad | Método de cubicación | Estado |
|---|---|---|---|
| Instalación de faenas | gl / m² | Global o por m² de cierres/oficinas | ⬜ |
| Cierre perimetral de obra | ml | Perímetro lineal | ⬜ |
| Trazado y replanteo | m² / gl | Superficie del terreno | ⬜ |
| Despeje y limpieza de terreno | m² | Área en planta | ⬜ |
| Escarpe / retiro capa vegetal | m³ | Área × espesor (0.15–0.30 m) | ⬜ |
| Demoliciones | m³ / m² | Volumen o área del elemento | ⬜ |

## B. Movimiento de tierras

| Ítem | Unidad | Método | Estado |
|---|---|---|---|
| Excavación masiva (prisma) | m³ | L×A×H × esponjamiento | ✅ |
| Relleno y compactación (prisma) | m³ | L×A×H (compactado) | ✅ |
| **Excavación de zanja** (instalaciones/fundaciones) | m³ | L×ancho×prof × esponjamiento | 🔶 |
| **Movimiento de tierras por perfiles** (corte/relleno vial) | m³ | Áreas medias: Σ L·(A1+A2)/2 · secciones cada 20–30 m | 🔶 |
| Esponjamiento por tipo de terreno | factor | Común 1.25, arcilla 1.30, roca blanda 1.40, roca dura 1.60, arena 1.15, grava 1.20 (MOP §3.7) | ✅ (constantes) |
| Sobre-excavación / emplantillado | m³ | Área × espesor solado | ⬜ |
| Entibaciones | m² | Superficie de pared entibada | ⬜ |
| Agotamiento / drenaje de napa | día / gl | Duración o global | ⬜ |

## C. Obra gruesa — hormigón armado

| Ítem | Unidad | Método | Estado |
|---|---|---|---|
| Losa maciza | m³ | L×A×e + merma + armadura | ✅ |
| Viga | m³ | L×b×h + armadura | ✅ |
| Pilar / columna | m³ | b×h×altura + armadura | ✅ |
| Fundación corrida | m³ | L×b×h + armadura | ✅ |
| Zapata aislada | m³ | L×A×h + armadura | ✅ |
| **Radier** (losa sobre terreno) | m³ | Área × espesor + malla ACMA | 🔶 |
| **Muro de contención** | m³ | (pantalla + zapata) + armadura cuantía muro | 🔶 |
| **Escalera de hormigón** | m³ | Losa inclinada + peldaños + armadura | 🔶 |
| Muro de hormigón / cortina | m³ | L×e×altura + armadura | ⬜ (mapea a viga/muro) |
| Sobrelosa / carpeta de nivelación | m³ | Área × espesor | ⬜ |
| Armadura (enfierradura) | kg | Longitud×N°barras×kg/ml + traslape/pérdida (NCh204) | ✅ |
| Malla electrosoldada ACMA | m² / kg | Área + kg/m² por tipo (C92, C139…) | 🔶 (con radier) |
| Moldaje (todas las caras) | m² | Superficie de contacto por elemento + reutilización | ✅ |

## D. Obra gruesa — albañilería y tabiquería

| Ítem | Unidad | Método | Estado |
|---|---|---|---|
| Albañilería ladrillo | m² | Área con ley de vanos NCh353 (>3 m²) + ladrillos/m² + mortero | ✅ |
| Albañilería bloque de hormigón | m² | Área + bloques/m² | ✅ (mapea albañilería) |
| Albañilería armada (pilares/cadenas) | ml / m³ | Longitud de refuerzos + hormigón de relleno | ⬜ |
| Tabique volcanita / metalcon | m² | Área de tabique (una o dos caras) | ⬜ |
| Estructura de tabique (perfiles) | ml / m² | Metraje de montantes/soleras | ⬜ |

## E. Obras civiles pesadas y viales

| Ítem | Unidad | Método | Estado |
|---|---|---|---|
| **Pavimento — base/subbase granular** | m³ | Área × espesor × factor compactación (MOP §3.703) | 🔶 |
| **Pavimento — carpeta asfáltica** | m³ / ton | Área × espesor × densidad | 🔶 |
| Pavimento de hormigón (calzada) | m³ | Área × espesor + juntas | ⬜ |
| Soleras / solerillas | ml | Longitud | ⬜ |
| Base estabilizada / bischofita | m³ / m² | Área × espesor | ⬜ |
| Obras de drenaje (tuberías, cámaras) | ml / un | Longitud de colector + N° cámaras | ⬜ (parcial motor sanitario) |
| Muros de contención por perfiles | m³ | Sección × longitud entre perfiles | ⬜ |
| Gaviones / enrocados | m³ | Volumen del cuerpo | ⬜ |
| Señalización / demarcación | ml / un | Longitud de líneas + N° señales | ⬜ |

## F. Estructura metálica y madera

| Ítem | Unidad | Método | Estado |
|---|---|---|---|
| Perfil de acero (IPE, HEB, cajón, C, L) | kg | Longitud × masa lineal del perfil (+ merma) | ⬜ Lote 2 (requiere catálogo de perfiles) |
| Cercha metálica | kg | Suma de perfiles | ⬜ |
| Estructura de techumbre en madera | ml / m² | Longitud de piezas o área de cubierta | ⬜ |
| Placa colaborante (steel deck) | m² | Área de losa | ⬜ |
| Conectores / pernos / anclajes | un / kg | Conteo o peso | ⬜ |

## G. Cubiertas

| Ítem | Unidad | Método | Estado |
|---|---|---|---|
| Cubierta inclinada (área real) | m² | Área planta × factor pendiente (OGUC 5.7.5) + traslapo | ✅ |
| Cubierta plana / terraza | m² | Área en planta | ⬜ (mapea directo) |
| Hojalatería (canales, bajadas, forros) | ml | Longitud | ⬜ |
| Aislación / fieltro / membrana | m² | Área de cubierta | ⬜ |

## H. Terminaciones

| Ítem | Unidad | Método | Estado |
|---|---|---|---|
| Revestimiento cerámico / porcelanato | m² | Área con descuento de vanos + merma 10% | ✅ |
| Pintura / estuco / óleo | m² | Área con descuento de vanos | ✅ |
| Pavimentos interiores (piso flotante, vinílico, alfombra) | m² | Área de recinto | ⬜ |
| Cielos (volcanita, modular) | m² | Área en planta | ⬜ |
| Guardapolvos / cornisas / molduras | ml | Perímetro de recinto | ⬜ |
| Puertas / ventanas | un / m² | Conteo o área de vano | ⬜ |
| Quincallería | un | Conteo | ⬜ |
| Impermeabilizaciones | m² | Área tratada | ⬜ |

## I. Instalaciones (por sus propios motores, ya existentes)

| Ítem | Unidad | Motor en ObraPro | Estado |
|---|---|---|---|
| Agua potable / alcantarillado | ml / un | Motor sanitario (RIDAA) | ✅ (motor propio) |
| Eléctrica (canalización, conductores, tableros) | ml / un | Motor eléctrico (RIC) | ✅ (motor propio) |
| Gas | ml / un | Motor gas (DS66/SEC) | ✅ (motor propio) |
| Climatización / térmica | m² / un | Motor térmico (OGUC) | ✅ (motor propio) |

> Nota: las instalaciones NO se cubican por el motor de cubicación general; cada
> especialidad tiene su motor normativo dedicado que ya genera su propio BOM.

## J. Obras exteriores y paisajismo

| Ítem | Unidad | Método | Estado |
|---|---|---|---|
| Rejas / cierres perimetrales definitivos | ml | Longitud | ⬜ |
| Pavimentos exteriores (adoquín, baldosa) | m² | Área | ⬜ |
| Áreas verdes / césped / riego | m² / ml | Área o longitud de red | ⬜ |
| Mobiliario urbano | un | Conteo | ⬜ |

---

## Resumen de brechas y roadmap de implementación

**Estado actual (edificación obra gruesa):** sólido — hormigón, moldaje, fierro,
tierra con esponjamiento, albañilería con ley de vanos, cubiertas.

**Lote 1 (este ciclo — obras civiles core):**
`movimiento_tierra_perfiles`, `muro_contencion`, `escalera_hormigon`, `radier`,
`excavacion_zanja`, `pavimento_capa`. Con esto ObraPro pasa de "edificación" a
"edificación + obras civiles básicas".

**Lote 2 (siguiente):** estructura metálica con catálogo de perfiles (IPE/HEB/
canal/ángulo), tabiquería volcanita/metalcon, cielos, pavimentos interiores.

**Lote 3:** terminaciones finas por recinto (guardapolvos, cornisas, puertas/
ventanas por conteo), hojalatería, impermeabilizaciones.

**Lote 4:** obras exteriores, drenaje vial, señalización, gaviones.

**Meta final:** cobertura tipo Itemizado Estándar CDT-AOA (~140-250 partidas),
pero con la ventaja única de ObraPro: cada cubicación fluye directo a
APU → Presupuesto → EDP → facturación, no como planilla-isla.

---

## Fuentes

- [Itemizado Estándar CDT y AOA — SmartHomes](https://www.smarthomes.cl/blog/itemizado-estandar-cdt-aoa-especificaciones-tecnicas-chile)
- [Itemizado Técnico de Construcción — MINVU Res.7713](https://www.minvu.gob.cl/wp-content/uploads/2019/05/Res_7713-16062017_Itemizado-Tecnico.pdf)
- [Cubicaciones — ChileCubica](https://www.chilecubica.com/estudio-costos/cubicaciones/)
- [Movimiento de tierras: método de áreas medias y prismoide](https://www.cuevadelcivil.com/2017/12/calculo-de-volumenes-para-movimiento-de.html)
- [Manual de Carreteras MOP Vol.2 — Procedimientos de estudios viales](https://portal.ondac.com/601/articles-59867_doc_pdf.pdf)
- [Código de Normas y Especificaciones Técnicas de Pavimentación MINVU 2008](https://pavimentacion.metropolitana.minvu.cl/doc/mpall/Codigo_de_Normas_MINVU_2008.pdf)
- [Cubicación, Precio Unitario y Partidas de Obras Civiles (OC121)](https://intranet.cftestatalaricayparinacota.cl/recursos/44/12102/3.pdf)
