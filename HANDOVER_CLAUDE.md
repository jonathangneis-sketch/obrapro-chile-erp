# ESTADO DEL PROYECTO OBRAPRO - HANDOVER PARA CLAUDE

## 1. Contexto Actual
Estamos desarrollando el ERP de construcción **Obrapro**, enfocado fuertemente en el cumplimiento normativo (SEC, DOM) y la agilidad de los presupuestos y APU.
El usuario es un CEO técnico ("Cuestiónalo como un verdadero CEO", "Hazlo con las mejores prácticas"), por lo tanto, el código y la experiencia de usuario (UX) deben ser *Premium, Activos y Sin Fricciones*.

## 2. Identidad Visual: "Blueprint Brutalism"
Todas las exportaciones de documentos (PDFs de Memorias, Presupuestos) y la interfaz orientada a ingeniería y reportes, deben ceñirse estrictamente al diseño **Blueprint Brutalism**:
- **Tipografía**: Fuentes monoespaciadas (`Courier`, `monospace`) para datos técnicos, resaltando su naturaleza ingenieril.
- **Colores**: Alto contraste. Fondos limpios, líneas negras gruesas (borders sólidos `1px` o `2px`), y el acento corporativo naranja (`#ea580c` / `orange-600` o `#F97316`).
- **Mayúsculas**: Se prioriza el texto en *UPPERCASE* para los encabezados y campos críticos (similar a los planos de AutoCAD).
- **Tablas**: Estructuras limpias, sin padding excesivo, celdas compactas, líneas bien definidas.
- **PDF Engine**: Centralizado en `BasePdfGenerator.ts` usando `jspdf` y `jspdf-autotable`. Todos los generadores hijos deben extender y respetar `this.drawHeader(data)` y `this.doc.setFont("courier")`.

## 3. Presupuesto Maestro y APUs ("Al mil porciento activo")
Se logró conectar bidireccionalmente el Panel de Presupuesto con el catálogo de APUs:
- Se integró el modal `EditarPartidaAPUModal` directamente en el `PanelPresupuestoMaestro`.
- Ahora, al hacer clic en el lápiz (editar) sobre cualquier partida del presupuesto, se despliega el lienzo del APU permitiendo visualizar los rendimientos, materiales, mano de obra (y modificarlo en caliente).
- Los cambios en los APUs recalculan automáticamente el Presupuesto y se persisten en el servicio.
- **Dato clave para Chile:** Las **Leyes Sociales** están seteadas por defecto en **65% (0.65)**, correspondiente al estándar CChC (ya no el 30% académico).

## 4. Módulo de Ingeniería Eléctrica (SEC TE1) - ¡COMPLETADO!
- **Declarador JSON:** El `SecDeclaradorCompiler.ts` ya formatea correctamente la metadata exigida por la SEC (incluyendo coordenadas WGS84 obligatorias y datos de empalme/RIC).
- **Empaquetado ZIP:** En `MemoriaElectrica.tsx`, el sistema compila un expediente completo (`Expediente_SEC_[Proyecto].zip`) con 1 clic:
  1. `TE1.json` para carga directa.
  2. `Memoria_TE1_Cargas.pdf` (Generador Cuadro de Cargas).
  3. `Memoria_TE1_Alimentador.pdf` (Se extrae en tiempo real el estado desde `estadoHerramientaService.cargar<AlimentadorInput>`).
  4. `Memoria_TE1_PuestaTierra.pdf` (Se extrae el estado desde la herramienta de mallas y calcula).
  5. Imágenes estructuradas en carpetas.

## 5. Próximos Pasos para Claude
Claude, este es tu punto de partida. Continúa enfocándote en estas tareas:
1. **Auditoría de los otros Generadores (Gas, Sanitario, Térmico):** Los archivos base (`GasMemoGenerator.ts`, `SanitarioMemoGenerator.ts`) existen, pero **deben ser revisados** para garantizar que cumplan *estrictamente* con la estética "Blueprint Brutalism" que ya tiene la Memoria Eléctrica. Revisa cómo están estructuradas las tablas con `autoTable` y ajusta su layout.
2. **Pruebas de Borde en Presupuestos:** Mantener la filosofía de "activo al 1000%". Si el usuario actualiza una sub-partida o material en el modal de APU, el efecto debe verse reflejado instantáneamente en los KPIs superiores del Panel (Costos Directos, Gastos Generales, Utilidad).
3. **Validación SEC Rigurosa:** Asegurarse de que el JSON y la estructura de los directorios del ZIP sean impecables para la plataforma *e-Declarador* (sin fallas de parser o formato de los anexos fotográficos).

**Git State:** Todo el trabajo reciente ha sido empaquetado y subido en el último commit para que partas con un árbol de trabajo limpio. ¡A darle!
