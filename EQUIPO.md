# EQUIPO.md — Coordinación entre agentes

> **Desde diciembre de 2026 el flujo vigente es `docs/equipo/EQUIPO-NUBE.md`** (GitHub como fuente de verdad, ramas por agente, revisión independiente y Merge del dueño). Lo que sigue describe el reparto histórico entre tres agentes que editaban el mismo disco y se conserva por las lecciones que contiene.

En este proyecto trabajan tres agentes sobre los mismos archivos. Este documento
dice **quién toca qué** y **cómo se pasan el trabajo**. Las reglas técnicas
(diseño, capas, tipos, colecciones) están en `CLAUDE.md` y `DATA_MODEL.md`; acá
solo va lo que no está allá.

Léelo antes de empezar. Si vas a tocar un archivo que otro agente tiene asignado,
para y pregunta.

---

## Los tres agentes

| Agente | Dónde corre | Para qué sirve |
|---|---|---|
| **Claude Code** | Terminal, sobre el repo real | Git, tests, `next build`, cualquier cosa que necesite credenciales reales de Firebase o datos de producción |
| **Claude (Cowork)** | Sandbox en la nube + puente al disco | Análisis y refactors que cruzan todo el repo, capas de servidor y repositorios, verificación con navegador headless |
| **Antigravity** | IDE, con la pantalla al lado | Iteración de UI: pantallas, componentes, conectar interfaz a contratos que **ya existen** |

### Por qué este reparto

No es arbitrario, sale de lo que ya pasó en el proyecto:

- El sistema de PIN de firma se construyó en el IDE y se veía terminado en tres
  pantallas, pero **nunca tocaba el servidor**: el PIN se guardaba en
  `localStorage` y se comparaba en el navegador. No es culpa de la herramienta,
  es el patrón — iterar dentro del editor produce cosas que *parecen* cableadas.
  Por eso Antigravity trabaja mejor cuando el contrato del backend ya está
  escrito.
- El arreglo del SDK cliente en rutas de servidor tocó 9 archivos en 4 capas y
  exigía darse cuenta de que `PreviredService` lo importan el navegador **y** el
  servidor. Eso necesita ver el repo completo.
- Probar que el archivo Previred sale bien necesita un token de staff y
  liquidaciones reales. Eso solo se puede hacer desde la terminal.

---

## Regla de traspaso

**Commit antes de soltar el archivo.**

Quien termina un bloque, commitea. El siguiente parte de ahí. Sin esto, dos
agentes editan la misma versión y gana el último que escribe — en silencio.

- Rama por agente cuando el trabajo es largo; merge al terminar.
- No commitear con `tsc` fallando ni tests rotos (ya está en `CLAUDE.md`).
- Si encuentras un archivo modificado que no esperabas, **diff antes de asumir
  conflicto**. Varias veces resultó ser trabajo propio de la misma sesión.

### Cuidado con el puente de Cowork

Cowork escribe en el disco a través de un puente que **no puede borrar
archivos**. Consecuencia práctica: si corre `git status`, git crea
`.git/index.lock` y no logra borrarlo, dejando el repositorio atascado —
cualquier `commit` o `checkout` posterior falla. Cowork **no debe ejecutar
comandos de git** sobre el repo montado. Git es trabajo de terminal.

Si aparece el atasco: `rm -f .git/index.lock` desde la terminal.

### Cuidado con el sandbox de Cowork

Cowork trabaja sobre una **copia** del repo en la nube. Esa copia no se entera
de lo que Claude Code o Antigravity escriben en el disco. Si audita sin
refrescar, reporta como cierto un estado que ya no existe.

Ya pasó dos veces en este proyecto: primero dijo que `historial`, `solicitudes`
y `mas` del portal no existían (existían), y después corrigió a Antigravity
diciendo que `HrAlertsPanel` seguía con datos falsos (llevaba días conectado a
`/api/rrhh/vencimientos`).

**Antes de afirmar nada sobre un archivo, Cowork lo vuelve a traer del disco y
compara la fecha de modificación.** Un `mtime` viejo significa que nadie lo
tocó; uno de hoy, que hay que leer la versión nueva antes de opinar. Sin ese
paso, el informe no se emite.

---

## Reglas duras que salieron de la auditoría

Estas tres se rompieron repetidamente y cuestan caro. Aplican a los tres agentes.

### 1. Si no hay dato real, la pantalla lo dice

Nunca un valor por defecto que parezca cierto. Nada de `?? 15` días de
vacaciones, `|| 38000` de UF, ni una liquidación de ejemplo escrita en el JSX.

Un número inventado en un módulo de nómina no es un detalle cosmético: alguien
lo va a leer como su sueldo, o un fiscalizador como una cifra declarada.

Si el dato no existe: `null`, y la interfaz muestra "No registrado" con qué
hacer al respecto. Un botón que no funciona se deshabilita con una explicación
— nunca un `toast.success` que miente.

### 2. Rutas de servidor: Admin SDK, nunca el SDK cliente

`@/lib/firebase` es el SDK **cliente**. En un route handler no hay navegador, así
que sale sin autenticar y Firestore lo rechaza con `PERMISSION_DENIED`, que el
`catch` de la ruta suele disfrazar de 500 genérico.

En `src/app/api/**` usar siempre repositorios con `adminDb()`:
`LiquidacionAdminRepository`, `DocumentosLaboralesAdminRepository`,
`NominaAdminRepository`.

El Admin SDK **salta las Firestore Rules**, así que el filtro
`where("organizationId", "==", ...)` deja de ser una optimización y pasa a ser la
única barrera entre empresas. Ningún método de repositorio Admin lee sin acotar
por organización.

### 3. `organizationId` sale del token, jamás del body

Aceptar el tenant desde el cuerpo de la petición permite pedir datos de otra
empresa. Ya se corrigió una vez en Previred y otra en la ruta de facturación.

### 4. Un botón que no escribe, no existe

Apareció cuatro veces el mismo patrón: un `onClick` que hace
`toast.success("...guardado")` y cierra el modal, sin llamar a nada. Encontrados
y corregidos en "Crear Contrato", "Guardar Cierre Semanal" y "Exportar"; el
`setTimeout` de 1,5 s incluso simulaba la latencia.

Es peor que un botón deshabilitado: el usuario cree que hizo el trámite. Si la
escritura todavía no existe, el botón se deshabilita y dice por qué.

### 5. Antes de escribir un documento cerrado, léelo

Un id determinístico (`${trabajadorId}_${periodo}`) evita duplicados, pero con
`set()` sin `merge` convierte cada re-guardado en una sobrescritura total.
Así "Cerrar Nómina" borraba la firma electrónica del trabajador y el hash del
PDF de un mes ya emitido.

Liquidaciones, contratos, finiquitos y facturas son documentos que se cierran.
Antes de escribir encima: leer, y rechazar si ya está firmado, emitido o pagado.
La regla vive en `lib/domain` y con test —`liquidacionCerrada.ts`— no como un
`if` dentro del repositorio: la misma pregunta la hacen el cierre, la emisión y
cualquier corrección futura.


---

## Estado y asignación actual

Plan completo en el informe **Ruta a Producción**. Fases:

| Fase | Qué | Quién |
|---|---|---|
| 0 · Fundaciones | Admin SDK en rutas de servidor, auth real en facturación, menú | ✅ Hecha (Cowork) |
| 1 · Quitar cifras falsas | Liquidación inventada, factor 1,25, UF fija, Control Center, RUT del finiquito | Antigravity |
| 2 · Editar trabajador | PATCH ✅ listo · falta la pantalla | Antigravity (pantalla) |
| 3 · Montar componentes huérfanos | Vacaciones, Ley Karín, contratos, conciliación, asistencia | Antigravity |
| 4 · Puente nómina → finanzas | Cuentas por pagar, cotizaciones, partida de costo | ✅ Hecha (Cowork) |
| 5 · Endurecer | Escrituras al servidor, auditoría, reglas de borrado | 🔶 Parcial (Cowork) |

Verificación de cada fase (tsc, vitest, build, prueba con datos reales):
**Claude Code**.

---

## Contrato: editar trabajador

El endpoint ya está. Para montar la pantalla no hace falta tocar servidor.

```
PATCH /api/rrhh/trabajadores/{id}
Authorization: Bearer <id token de staff>
Content-Type: application/json

Body: solo los campos que cambian. Los que no se envían no se tocan.
```

- **Roles:** SUPER_ADMIN, ADMIN, RRHH, CONTADOR. Otro rol → 403.
- **Campos aceptados:** los de `CAMPOS_EDITABLES_TRABAJADOR` en
  `@/lib/domain/rrhh/edicionTrabajador`. Cualquier otro campo se descarta en
  silencio, así que no hace falta limpiar el formulario antes de enviar.
- **Respuestas:** `200 {ok, camposActualizados[]}` · `400` validación (el
  `error` viene redactado para mostrárselo al usuario tal cual) · `403` rol ·
  `404` ficha inexistente o de otra empresa · `429` demasiados cambios seguidos.
- **Validación:** el RUT se comprueba con dígito verificador; `nombres` y
  `apellidos` no pueden quedar vacíos; los montos deben ser números ≥ 0.
  Conviene validar también en el formulario para no esperar el viaje al
  servidor, pero el servidor es el que manda.
- **Auditoría:** cada cambio queda registrado con autor, IP y el valor anterior
  y nuevo de cada campo tocado. No hay que hacer nada extra desde la UI.

Para prellenar el formulario sirve el repositorio cliente que ya usa la lista
(`RRHHDocumentosRepository`); el drawer `TrabajadorFormDrawer.tsx` está escrito
y sin montar — reusarlo en vez de hacer uno nuevo.
