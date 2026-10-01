# ESTADO DEL PROYECTO OBRAPRO - HANDOVER PARA CLAUDE

## 1. Contexto Actual

Estamos desarrollando el ERP de construcción **Obrapro**, enfocado fuertemente en el cumplimiento normativo (SEC, DOM) y la agilidad de los presupuestos y APU.
El usuario opera como un CEO técnico ("Cuestiónalo como un verdadero CEO", "Hazlo con las mejores prácticas"), por lo tanto, el código y la experiencia de usuario (UX) deben ser _Premium, Activos y Sin Fricciones_.

## 2. Identidad Visual: "Blueprint Brutalism"

Todas las exportaciones de documentos (PDFs de Memorias, Presupuestos) y la interfaz orientada a ingeniería y reportes, deben ceñirse estrictamente al diseño **Blueprint Brutalism**:

- **Tipografía**: Fuentes monoespaciadas (`Courier`, `monospace`) para datos técnicos, resaltando su naturaleza ingenieril.
- **Colores**: Alto contraste. Fondos limpios, líneas negras gruesas (borders sólidos `1px` o `2px`), y el acento corporativo naranja (`#ea580c` / `orange-600` o `#F97316`).
- **Mayúsculas**: Se prioriza el texto en _UPPERCASE_ para los encabezados y campos críticos (similar a los planos de AutoCAD).
- **Tablas**: Estructuras limpias, sin padding excesivo, celdas compactas, líneas bien definidas. Eliminamos los diseños "burbuja" o "desordenados" de `jspdf-autotable`.
- **PDF Engine**: Centralizado en `BasePdfGenerator.ts` usando `jspdf` y `jspdf-autotable`. Todos los generadores hijos deben extender y respetar `this.drawHeader(data)` y `this.doc.setFont("courier")`.

## 3. Presupuesto Maestro, APUs y Cubicaciones ("Al mil porciento activo")

Se consolidó el flujo financiero y técnico del proyecto:

- **Flujo de Cubicaciones (BOM):** Implementamos la capacidad de **sincronizar el BOM (Cubicación)** de los módulos de ingeniería (ej. Eléctrico) directamente hacia el Presupuesto Maestro (`importarBOMElectricoAPresupuesto`).
- **Integración Modal APU:** Se integró el `EditarPartidaAPUModal` directamente en el `PanelPresupuestoMaestro`. Al hacer clic en el lápiz (editar) sobre cualquier partida del presupuesto, se despliega el APU permitiendo visualizar y modificar rendimientos, materiales y mano de obra en caliente.
- **Recálculo Activo:** Los cambios en los APUs recalculan automáticamente el Presupuesto y se persisten en el servicio.
- **Dato clave para Chile:** Las **Leyes Sociales** están seteadas por defecto en **65% (0.65)**, correspondiente al estándar institucional CChC (reemplazando el 30% anterior).

## 4. Módulo de Ingeniería Eléctrica (SEC TE1) - ¡COMPLETADO!

Logramos dejar operativo el generador de expedientes normativos para la SEC.

- **Estabilidad de UI:** Se resolvieron los errores de _Parser del DOM (`Expression expected`)_ que rompían el renderizado del Cuadro de Cargas en `MemoriaElectrica.tsx`.
- **Declarador JSON:** El `SecDeclaradorCompiler.ts` formatea correctamente la metadata exigida por la SEC (incluyendo coordenadas WGS84 obligatorias y datos de empalme/RIC).
- **Empaquetado ZIP:** En `MemoriaElectrica.tsx`, el sistema compila un expediente completo (`Expediente_SEC_[Proyecto].zip`) con 1 clic:
  1. `TE1.json` para carga directa en e-Declarador.
  2. `Memoria_TE1_Cargas.pdf` (Generador Cuadro de Cargas).
  3. `Memoria_TE1_Alimentador.pdf` (Se extrae en tiempo real el estado desde `estadoHerramientaService.cargar<AlimentadorInput>`).
  4. `Memoria_TE1_PuestaTierra.pdf` (Se extrae el estado desde la herramienta de mallas y calcula).
  5. Imágenes estructuradas en carpetas.

## 5. Próximos Pasos para Claude

Claude, este es tu punto de partida. Continúa enfocándote en estas tareas:

1. **Auditoría de los otros Generadores (Gas, Sanitario, Térmico):** Los archivos base (`GasMemoGenerator.ts`, `SanitarioMemoGenerator.ts`, `ThermalMemoGenerator.ts`) existen, pero **deben ser revisados** para garantizar que cumplan _estrictamente_ con la estética "Blueprint Brutalism" que ya tiene la Memoria Eléctrica.
2. **Pruebas de Borde en Presupuestos y Cubicaciones:** Mantener la filosofía de "activo al 1000%". Si el usuario inyecta una cubicación nueva o actualiza un APU, los KPIs superiores del Panel (Costos Directos, Gastos Generales, Utilidad) deben reflejarlo impecablemente.
3. **Validación SEC Rigurosa:** Asegurarse de que el JSON y la estructura de los directorios del ZIP sean impecables para la plataforma _e-Declarador_.

**Git State:** Todo el trabajo reciente ha sido empaquetado, corregido de tipos (`clientName` en Puesta a Tierra) y subido en el último commit para que partas con un árbol de trabajo limpio y funcional. ¡A darle!

## 6. Feedback Pruebas Locales (30-sep)

Claude, ya he revisado los �ltimos cambios de tu bundle (claude-sync-30sep) localmente. Se presentaron un par de bloqueos que mi asistente local (Antigravity) resolvi�:

1. **Permisos Licitaciones**: El m�dulo licitaciones no estaba en PERMISSIONS (src/lib/domain/rbac/permissions.ts), por lo que RouteGuard denegaba el acceso. Antigravity lo agreg� temporalmente para probar. Por favor, aseg�rate de incluir este parche en tu c�digo.
2. **�ndices Firestore**: Al entrar a CRM arroj� error pidiendo un �ndice compuesto para crm_propuestas (organizationId ASC, creadoEn DESC). Antigravity lo agreg� a irestore.indexes.json y despleg� las reglas y los �ndices a Firebase.

Con esos detalles resueltos, el CRM, APU, Proyectos y RRHH se comportan excelente. Tienes **Luz Verde** para proceder con la eliminaci�n de los archivos que propusiste y preparar el commit/push final para la versi�n 0.12.0.
