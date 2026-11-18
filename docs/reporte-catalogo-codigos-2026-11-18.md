# Códigos de partida repetidos entre las dos bibliotecas del catálogo

Generado desde los datos del repositorio (`CATALOGO_APU_UNIFICADO` = `APUS_NUÑOA_2024` + `APUS_BIBLIOTECA_2026`,
`src/lib/services/catalogoBridge.ts`). Cifras comprobadas:

- Ñuñoa 2024: 80 partidas, 80 códigos distintos (sin repetidos dentro de la biblioteca).
- Biblioteca 2026: 70 partidas, 70 códigos distintos (sin repetidos dentro de la biblioteca).
- Códigos presentes en las dos bibliotecas: **33**. En los 33 la descripción es **distinta**: no es la misma partida
  con otro precio, sino partidas diferentes que comparten el número.

## Por qué importa

- `CatalogoPicker` usa `key={seed.codigo}` al listar resultados: con estos códigos, una búsqueda que traiga ambas partidas repite la clave.
- `seedToPartidaAPU` arma el código de la partida como `capítulo.código`: dos partidas distintas pueden quedar con el mismo código en un presupuesto.
- `seedToAPUDetallado` copia `seed.codigo` tal cual al APU.

## Decisión pendiente (no resuelta aquí)

Arreglarlo exige una decisión de producto o de datos, por eso el test sigue en `it.skip`
(`src/lib/services/__tests__/catalogoBridge.test.ts`, «el código de partida es único en todo el catálogo unificado»):

1. Qué biblioteca conserva el código cuando hay choque (y qué pasa con los presupuestos que ya usan el otro), o
2. renumerar los códigos de una de las dos bibliotecas (datos fuente), o
3. dejar los códigos como están y hacer único el identificador que usan la lista y el presupuesto (por ejemplo, biblioteca + código).

Cuando se decida, se quita el `it.skip` y el test pasa a vigilar que no vuelvan a repetirse.

## Los 33 códigos

Formato de cada celda: descripción (unidad) · precio unitario del catálogo.

| Código | Ñuñoa 2024 | Biblioteca 2026 |
| --- | --- | --- |
| 1.1.1 | Excavación de Pilas (ml) · $36.630 | Emplantillado hormigón pobre H10 e=10cm (m2) · $8.500 |
| 1.1.2 | Enfierradura de Pilas (Kg) · $607 | Fundación corrida hormigón armado H20, sección 50×40cm (m3) · $285.000 |
| 1.1.3 | Hormigón de Pilas (m3) · $104.484 | Zapata corrida hormigón H25, sección 60×60cm (con enfierradura A63-42H) (m3) · $320.000 |
| 1.1.4 | Moldaje de Pilas (ml) · $7.437 | Radier hormigón H20 e=12cm con malla C-139, semipulido (m2) · $28.500 |
| 1.2.1 | Niveletas (gl) · $522.300 | Enfierradura A63-42H: corte, doblado e instalación Ø8–16mm (kg) · $1.850 |
| 1.2.2 | Trazado y Niveles Generales (gl) · $2.000.000 | Enfierradura malla ACMA C-139, instalada y traslapada (m2) · $5.200 |
| 1.3.2 | Instalaciones Provisorias (gl) · $10.500.000 | Muro hormigón armado H25 e=15cm (con moldaje fenólico) (m3) · $380.000 |
| 1.3.3 | Oficinas y Bodegas (gl) · $13.600.000 | Pilar hormigón armado H30 sección 30×30cm (con moldaje) (m3) · $520.000 |
| 1.3.4 | Baños y Comedores (gl) · $26.400.000 | Viga hormigón armado H30 (sección variable, con moldaje fenólico) (m3) · $480.000 |
| 1.3.5 | Letreros (uni) · $550.000 | Escalera hormigón armado H25 (contrahuellas y rellano, con moldaje) (m3) · $580.000 |
| 2.1.1 | Excavación Masiva con Retiro (m3) · $5.951 | Tabique Metalcon 70mm con 2 planchas yeso cartón 15mm c/lado + lana vidrio (m2) · $52.000 |
| 2.1.2 | Excavación de Fundaciones (m3) · $9.976 | Tabique madera pino 2×4 c/60cm + OSB 11mm ambas caras (no estructural) (m2) · $48.000 |
| 2.2.1 | Moldaje de Fundaciones (m2) · $3.994 | Cerámica piso 30×30cm sobre adhesivo, inc. fragua (m2) · $38.500 |
| 2.2.2 | Moldaje de Muros (m2) · $9.528 | Porcelanato 60×60cm rectificado sobre adhesivo, inc. fragua (m2) · $65.000 |
| 2.2.3 | Moldaje de Losas (m2) · $10.710 | Piso flotante laminado 8mm AC4 inc. espuma polyfoam y zócalo (m2) · $28.500 |
| 2.2.4 | Moldaje de Vigas (m2) · $13.520 | Piso LVT vinílico click 4mm + underlay 1mm + zócalo MDF (m2) · $26.000 |
| 2.2.5 | Moldaje escalas (m2) · $13.648 | Baldosa hormigón exterior 40×40cm sobre adhesivo, inc. fragua (m2) · $22.000 |
| 2.3.1 | Enfierradura de Fundaciones (Kg) · $901 | Cerámica muro 20×30cm en baños y cocinas, inc. adhesivo y fragua (m2) · $35.000 |
| 2.3.2 | Enfierradura de Muros (Kg) · $901 | Estuco proyectado exterior (capa fina monocapa, e=10mm) (m2) · $18.500 |
| 2.3.3 | Enfierradura de Losas (Kg) · $901 | Pintura látex interior 2 manos, inc. estucado previo (m2) · $9.500 |
| 2.3.4 | Enfierradura de Vigas (Kg) · $901 | Pintura esmalte exterior 2 manos + fondo anticorrosivo en estructura metálica (m2) · $14.000 |
| 2.3.5 | Enfierradura escalas (Kg) · $901 | Enlucido yeso interior e=15mm (sobre ladrillo o bloque) (m2) · $9.500 |
| 2.4.1 | Hormigón de Radieres (m2) · $17.196 | Cielo yeso cartón suspendido en estructura Metalcon, empastado y pintado (m2) · $42.000 |
| 2.4.2 | Hormigón de Emplantillados (m3) · $76.418 | Cielo estucado directo yeso proyectado (sobre hormigón/ladrillo) (m2) · $12.000 |
| 2.5.1 | Estructura de Techumbre (m2) · $31.292 | Puerta interior MDF lisa 0.80×2.10m, inc. marcos, bisagras y pomo (un) · $148.000 |
| 2.5.2 | Forros (ml) · $11.037 | Ventana PVC corredera DVH 1.50×1.20m, inc. instalación y sello (un) · $280.000 |
| 3.1.3 | Tabique 03 F60 / 40 mm (m2) · $11.485 | Punto enchufe doble con caja embutida y conduit 20mm (unitario) (un) · $14.500 |
| 3.1.4 | Tabique 04 - F60 / 80 mm (m2) · $19.312 | Punto luz completo: interruptor simple + luminaria LED dicroico 7W, embutido (un) · $28.000 |
| 3.2.1 | Cielos Falsos (m2) · $9.245 | Red agua fría PVC presión 20mm, empotrada, inc. accesorios (ml) · $8.500 |
| 3.3.1 | Descarachado superficies subterráneos y cajas escala (m2) · $1.400 | Red alcantarillado PVC 110mm, empotrada en muro o canaleta, inc. accesorios (ml) · $12.800 |
| 3.3.2 | Maquillaje  Yeso Losas Pisos superiores (m2) · $5.450 | Punto desagüe WC (bajada 110mm + ramal 110mm + sifón) (un) · $58.000 |
| 3.3.3 | Maquillaje  Yeso Muros (m2) · $5.450 | Cámara de inspección PVC 500mm, tapa ciega, inc. relleno (un) · $185.000 |
| 3.3.4 | Remate de rasgos interior (ml) · $3.503 | Red alcantarillado PVC 75mm empotrada o a la vista, inc. accesorios (ml) · $9.800 |
