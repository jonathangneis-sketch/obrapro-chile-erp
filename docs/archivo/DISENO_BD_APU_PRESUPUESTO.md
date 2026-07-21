# Diseño de base de datos — APU / Presupuesto (anti-saturación de cuotas Firestore)

> Basado en lectura directa del código vivo (no del servicio `presupuestoService.ts`, que resultó ser código muerto — ver §2). Todas las cifras son del esquema real que usa hoy `proyectos/[id]/herramientas/presupuesto/page.tsx`.

---

## 1. Diagnóstico — qué pasa hoy realmente

`PresupuestoPage` persiste vía `useEstadoHerramienta<EstadoPresupuesto>(proyectoId, "presupuesto", DEFAULT)`, donde:

```ts
interface EstadoPresupuesto {
  capitulos: Capitulo[];   // TODOS los capítulos NCh 1156, cada uno con TODAS sus partidas
  cierre: ConfiguracionCierre;
  mandante: string;
  contratista: string;
}
```

Esto se guarda como **un solo documento** en `proyectos/{id}/herramientas/presupuesto`, y cada `setEstado(...)` (por ejemplo, al editar el precio unitario de UNA partida) dispara, tras el debounce de 800ms, `estadoHerramientaService.guardar()`, que hace:

1. `getDoc` (lee el doc completo anterior, para calcular la versión).
2. `writeBatch` de **3 escrituras**: documento principal (capitulos completo), `historial/{auto}` (copia completa del mismo capitulos), `audit_logs/{auto}`.

**El problema de cuotas no es la cantidad de saves — ya está bien resuelto por el debounce. El problema es el TAMAÑO de cada save**: cada vez que el usuario edita UNA celda de UNA partida, se reescriben las ~12 capítulos y TODAS sus partidas completas, tres veces (principal + historial + audit). Para un presupuesto con 300 partidas (razonable en un proyecto mediano de edificación), eso es un payload de cientos de KB **por cada edición**, no solo en bytes transmitidos sino en el límite de 1MB/doc — el propio `estadoHerramientaService` ya tiene un guardrail que lanza error a los 800KB, lo cual es la prueba de que el diseño actual choca con el límite de Firestore a medida que el proyecto crece, no una protección cosmética.

Además, `historial` **nunca se poda**: cada guardado (aunque sea cambiar un solo número) agrega una copia completa nueva, para siempre. En un proyecto que se edita iterativamente durante semanas, esto es crecimiento de almacenamiento sin techo, y si alguna vez se quiere leer `historial` (auditoría), el costo de lectura también crece sin límite.

**Riesgo adicional no relacionado a cuotas pero sí a integridad**: como el guardado es "todo el blob de una vez" y no hay control de concurrencia por campo, si dos personas editan capítulos *distintos* del mismo presupuesto casi simultáneamente, la segunda escritura sobrescribe completo el estado — incluyendo los cambios del otro capítulo que la primera persona acababa de guardar. No es theórico: con multi-tenant y equipos colaborando, es el primer bug de "se borró mi cambio" que va a reportar un usuario.

---

## 2. Hallazgo colateral: código muerto con su propio defecto

`src/lib/services/presupuestoService.ts` (comentado como "v2") implementa un patrón MEJOR — cabecera liviana + partidas como documentos individuales en una subcolección — pero **no lo llama nadie** (`grep savePresupuesto(` solo encuentra su propia definición). Además, tiene el mismo defecto de fondo: en cada guardado, vuelve a escribir **todas** las partidas (`items.forEach(... batch.set...)`) sin comparar contra lo ya persistido — para un presupuesto de 300 partidas, cada guardado sigue siendo ~300 escrituras, solo que repartidas en documentos chicos en vez de uno grande. Resuelve el límite de 1MB, pero no resuelve la amplificación de escritura.

No lo borré ni lo reescribí — lo reemplaza el diseño de la sección 3, hecho desde cero con diffing real.

---

## 3. Esquema propuesto

```
proyectos/{proyectoId}/herramientas/presupuesto              → CABECERA (liviana, sin arrays)
  { cierre, mandante, contratista, nombreProyecto,
    capitulosIds: string[],     // qué capítulos existen, aunque estén vacíos
    version, actualizadoEn, actualizadoPor, integrityHash }

proyectos/{proyectoId}/herramientas/presupuesto/partidas/{partidaId}   → UNA partida por doc
  { capituloId, orden, codigo, descripcion, unidad,
    cantidad, precioUnitario, totalNeto, actualizadoEn }
```

No requiere cambios en `firestore.rules` ni en `firestore.indexes.json`: la regla existente `match /herramientas/{documento=**}` ya cubre cualquier profundidad bajo `herramientas/`, y la única consulta nueva (`orderBy("orden")` sin `where`) no necesita índice compuesto.

**Por qué resuelve el problema de cuotas:**
- Editar una celda de una partida = **1 escritura de ~200 bytes** a su propio documento, no una reescritura de todo el presupuesto. El costo de escribir ya no escala con el tamaño total del presupuesto, sino con el tamaño del cambio.
- Dos personas editando capítulos distintos ya no compiten por el mismo documento → sin choques de sobrescritura.
- El guardrail de 800KB deja de ser relevante para este módulo: ningún documento individual va a acercarse a ese límite.
- Habilita lectura en tiempo real real (`onSnapshot` sobre la subcolección) sin las desventajas de re-render-todo-el-blob que tendría hacer lo mismo sobre el documento monolítico actual.

**Versionado sin crecimiento ilimitado:** la cabecera lleva `version` + `integrityHash`, y cada cambio de partida genera una entrada en `audit_logs` (ya existente, barato — un log de texto, no un snapshot completo). Se elimina la subcolección `historial` con copias completas; si en el futuro se necesita "ver una versión anterior completa", se puede generar un snapshot explícito (botón "Guardar versión oficial") en vez de uno automático por cada autosave.

---

## 4. Lo que entrego ahora vs. lo que falta confirmar

**Entregado** (código nuevo, aditivo — no toca la página en producción):
- `src/lib/repositories/PresupuestoPartidaRepository.ts` — cabecera + partidas con escritura diferencial (solo escribe/borra lo que cambió, en lotes de ≤500 operaciones por el límite de `writeBatch` de Firestore).

**Pendiente de tu decisión** (sección 5 de esta conversación): conectar este repositorio a `presupuesto/page.tsx` implica migrar datos ya guardados con el esquema viejo (`capitulos` como array). No lo hice automáticamente porque es un cambio de forma de datos en un módulo financiero activo — prefiero que confirmes el enfoque de migración antes de tocar la página real.
