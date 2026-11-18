# Revisión adversarial — NC, correlativo OC, CDE, reglas (solo lectura)

Alcance: firestore.rules (1136 l.), storage.rules (183 l.), noConformidadesService, domain/calidad/noConformidades, correlativoOC, segregacionOC, abastecimientoRepository, solicitudesRepository, cdeService, DashboardRepository. No ejecuté el emulador: todo es análisis estático de las reglas.

## Respuestas a las preguntas clave

(a) NC y contador: SÍ se permite. `proyectos/{id}/no_conformidades` y `proyectos/{id}/contadores/no_conformidades` caen en el comodín `match /proyectos/{proyectoId}/{coleccion}/{resto=**}` (firestore.rules:844). Lectura para miembros, escritura para owner/editor de la org del proyecto (vía get() del doc proyecto). La transacción del correlativo (get + set del contador y set de la NC) pasa. Un `lector` no puede crear NC (decisión de producto a confirmar).

(b) CDE: Firestore `proyectos/{id}/cde_documentos` también cae en el comodín (OK, owner/editor escribe, miembro lee). Storage `proyectos/{p}/cde/{folder}/{file}` (storage.rules:~112) SÍ permite a miembros de la org del proyecto, pero depende de `firestore.get()` (ver S-3).

(c) Consultas de correlativo de OC: SÍ. `where organizationId == org` y `where empresaId == org` sobre `ordenes_compra` pasan la regla de lectura (firestore.rules:751), porque la regla exige el campo igual a la org del token y la query lo restringe. `empresas/{org}/counters/oc` pasa por `match /empresas/{orgId}/{path=**}` (:926), escritura owner/editor.

(d) DashboardRepository.leerNoConformidades: SÍ. La raíz filtrada por organizationId pasa (`no_conformidades` está en esColeccionPlanaConTenancy, :590). Las subcolecciones por proyecto pasan (comodín :844, list con get() del proyecto). Limitación: documentos raíz sin `organizationId` (legado con solo `empresaId`) nunca salen en la query por organizationId; no es un fallo de reglas sino de datos.

¿Otra organización puede leer o escribir? Lectura cruzada: no encontré. ESCRITURA cruzada: SÍ, ver S-1 (alta).

## Hallazgos

### S-1 ALTA — Inyección de documentos en otra organización (OR entre organizationId y empresaId)
firestore.rules:758-766 (create) y :770-781 (update); misma forma en :720-735 (colecciones con rol) y delete.
Escenario: un editor de la org B crea en `ordenes_compra` (o `no_conformidades`, `proyectos` no, pero sí cualquier colección plana) un doc con `empresaId = B` y `organizationId = A`. La condición `('organizationId' in data && esOwnerOEditor(data.organizationId)) || ('empresaId' in data && esOwnerOEditor(data.empresaId))` se cumple por la segunda rama. El doc aparece en `where organizationId == A`: OC o NC falsas en el dashboard, KPIs y listas de A, con numeración que puede chocar con el correlativo de A (mayorCorrelativoOCExistente lo leería y subiría el contador de A). En update también: sobre un doc propio con `empresaId = B` se puede cambiar `organizationId` a A (la cláusula de inmutabilidad se cumple por la rama empresaId).
Fix: exigir coherencia, que si existen ambos campos coincidan con la org del token.
```diff
+    function orgDeDoc(d) {
+      return d.get('organizationId', d.get('empresaId', null));
+    }
+    function sinOrgsCruzadas(d) {
+      return !('organizationId' in d && 'empresaId' in d) || d.organizationId == d.empresaId;
+    }
@@ allow create (plana con tenancy)
-        && (
-          ('organizationId' in request.resource.data && esOwnerOEditor(request.resource.data.organizationId)) ||
-          ('empresaId' in request.resource.data && esOwnerOEditor(request.resource.data.empresaId))
-        );
+        && sinOrgsCruzadas(request.resource.data)
+        && esOwnerOEditor(orgDeDoc(request.resource.data));
@@ allow update
+        && sinOrgsCruzadas(request.resource.data)
+        && esOwnerOEditor(orgDeDoc(resource.data))
+        && orgDeDoc(request.resource.data) == orgDeDoc(resource.data)
```
Aplicar lo mismo en el bloque de colecciones sensibles (:714-747). Probar con vitest.rules.config.ts un caso "empresaId=B, organizationId=A" que debe denegar.

### S-2 MEDIA — El contador y el historial de NC son reescribibles por cualquier editor
firestore.rules:844 (comodín) sin excepciones para `contadores` ni inmutabilidad de NC.
Escenario: un editor (consola del navegador) pone `contadores/no_conformidades.ultimo = 0` y los números NC-001… se repiten; también puede borrar o editar `historial`, `fechaCierre` o volver a abrir una NC `Cerrada` (la transición "Cerrada: []" es solo del cliente, noConformidades.ts:~110). Para ISO 9001 10.2 esto debilita la trazabilidad.
Fix mínimo (diff propuesto, antes del comodín; recordar que las reglas se combinan por OR, así que hay que excluir en el comodín):
```diff
-      allow write: if coleccion != 'partes_diarios'
+      allow write: if coleccion != 'partes_diarios'
+        && coleccion != 'no_conformidades'
+        && coleccion != 'contadores'
         && coleccion != 'recepciones_oc'
...
+    match /proyectos/{proyectoId}/no_conformidades/{ncId} {
+      allow read: if isMiembro(get(/databases/$(database)/documents/proyectos/$(proyectoId)).data.organizationId);
+      allow create: if esOwnerOEditor(get(/databases/$(database)/documents/proyectos/$(proyectoId)).data.organizationId)
+        && request.resource.data.estado == 'Abierta';
+      allow update: if esOwnerOEditor(get(/databases/$(database)/documents/proyectos/$(proyectoId)).data.organizationId)
+        && resource.data.estado != 'Cerrada'
+        && request.resource.data.numero == resource.data.numero
+        && request.resource.data.creadoPor == resource.data.creadoPor;
+      allow delete: if false;
+    }
+    match /proyectos/{proyectoId}/contadores/{c} {
+      allow read: if isMiembro(get(/databases/$(database)/documents/proyectos/$(proyectoId)).data.organizationId);
+      allow create, update: if esOwnerOEditor(get(/databases/$(database)/documents/proyectos/$(proyectoId)).data.organizationId)
+        && request.resource.data.ultimo is int
+        && request.resource.data.ultimo >= resource.data.get('ultimo', 0);   // solo sube
+      allow delete: if false;
+    }
```
Ojo: la cola offline (offlineQueueService.ts:103, `nc_obra`) crea NC con `crearSiNoExiste`; debe seguir cumpliendo `estado == 'Abierta'`. Si se prefiere no tocar reglas todavía, documentar el riesgo.

### S-3 MEDIA — Storage CDE: escritura abierta a `lector`, sin límite de tamaño ni tipo, y dependencia de IAM
storage.rules:~110-114 `allow read, write: if isMiembro(orgDelProyecto(proyectoId))`.
- Firestore exige owner/editor para escribir en cde_documentos, pero Storage deja subir y BORRAR a cualquier miembro, incluido lector: puede borrar archivos (la metadata queda apuntando a un blob inexistente) o subir basura/ejecutables/archivos enormes (sin tope).
- `firestore.get()` en Storage requiere que la cuenta de servicio de Storage tenga el rol "Firebase Rules Firestore Service Agent"; si no está otorgado, TODA subida CDE falla con permission-denied (era "default deny" antes, por lo que no se habría notado). Verificar en el proyecto (Console o `gcloud projects get-iam-policy`). Además cada request cuesta una lectura de Firestore y falla (deny) si el proyecto no existe o no tiene organizationId (`.data.organizationId` sin get con default).
- orgDelProyecto (storage.rules:~56) no usa `.get('organizationId', null)`: un proyecto sin ese campo produce error en vez de deny limpio (mismo resultado, ruido en logs).
Fix:
```diff
     match /proyectos/{proyectoId}/cde/{folderId}/{fileName} {
-      allow read, write: if isMiembro(orgDelProyecto(proyectoId));
+      allow read: if isMiembro(orgDelProyecto(proyectoId));
+      allow create: if isMiembro(orgDelProyecto(proyectoId))
+        && request.auth.token.role in ['owner', 'editor']
+        && request.resource.size <= 50 * 1024 * 1024
+        && (request.resource.contentType.matches('application/pdf')
+          || request.resource.contentType.matches('image/.*')
+          || request.resource.contentType.matches('application/vnd.openxmlformats.*')
+          || request.resource.contentType.matches('application/(msword|vnd.ms-excel|zip|acad|dxf)')
+          || request.resource.contentType.matches('application/octet-stream')); // DWG/IFC: acotar a lo que use el CDE
+      allow update: if false;
+      allow delete: if isMiembro(orgDelProyecto(proyectoId))
+        && request.auth.token.role in ['owner', 'editor'];
     }
```
Y en orgDelProyecto: `firestore.get(...).data.get('organizationId', '')`.

### B-1 ALTA (lógico) — Dos algoritmos de correlativo de OC distintos; la adjudicación puede duplicar números
solicitudesRepository.ts:355-390 (`adjudicarAtomico`) y :84 (`crearConCorrelativo`) usan `numero = c.year === year ? c.ultimo + 1 : 1`, sin `siguienteCorrelativoOC` ni sembrar con el mayor existente; en cambio abastecimientoRepository.ts:403-430 (`createOrdenCompra`) sí.
Escenario: organización migrada sin contador (o año nuevo con OC antiguas del mismo año sin contador): crear la primera OC por adjudicación genera OC-2026-0001 aunque ya existe OC-2026-0001; además, al hacerlo el contador queda en 1 y la próxima `createOrdenCompra` ya no siembra (contadorPrevio.year === year → mayorExistente = 0), repitiendo números ya usados. El arreglo de correlativoOC.ts solo quedó aplicado en una de las tres rutas.
Fix: extraer `leerMayorExistente + siguienteCorrelativoOC` a un helper compartido y usarlo en las tres rutas (o mover el correlativo a un endpoint Admin SDK / Cloud Function, que es la única forma de garantizar unicidad real porque las reglas no pueden validarlo; ver B-2).

### B-2 MEDIA — Carrera y unicidad del correlativo de OC no están garantizadas
abastecimientoRepository.ts:408-430. (i) `mayorExistente` se calcula FUERA de la transacción: aceptable porque se combina con max(contador+1), pero la query trae todas las OC de la organización (2 queries sin límite, lectura de todos los docs) al primer uso del año: costo O(n) lecturas y sin paginar. (ii) Nada impide que un cliente cree OC con `numero` arbitrario o edite `numero` (la regla de update no protege el campo; updateOrdenCompra lo omite, pero la consola no). (iii) Si el contador se borra/edita (empresas/{org}/** es escritura abierta a editores, :926) se reinicia. Si dos pestañas crean OC a la vez la transacción de Firestore las serializa y reintenta: aquí la concurrencia está bien resuelta; el riesgo es de integridad, no de carrera.
Fix: regla para el contador que solo permita subir (`request.resource.data.ultimo >= resource.data.ultimo` y mismo year o year mayor), y en `ordenes_compra` `request.resource.data.numero == resource.data.numero` en update.

### B-3 MEDIA — Segregación de funciones solo se aplica en el cliente
abastecimientoApplicationService.ts:83-97 + reglas :758-781. Un editor puede escribir directamente `estado: 'APROBADA', aprobadoPor: <uid>` sobre su propia OC (la regla de update no mira estado ni creadoPor). Además `aprobadoPor`/`creadoPor` en create son libres (se puede crear una OC "creada por" otro). Y el chequeo solo corre si `oc.creadoPor === aprobadorUid`, así que si `creadoPor` es falso/vacío se salta. Fix: regla de update que, si `estado` pasa a APROBADA, exija `request.resource.data.aprobadoPor == request.auth.uid` y (`resource.data.creadoPor != request.auth.uid || resource.data.get('autoaprobada', false) == true`); en create exigir `creadoPor == request.auth.uid`. Mejor aún: aprobar vía API con Admin SDK.

### B-4 BAJA/MEDIA — Zona horaria y fechas
- noConformidadesService.ts:121 `fechaCierre: ahora.slice(0, 10)` es fecha UTC: una NC cerrada en Chile después de ~20:00-21:00 queda con fecha del día siguiente. Usar `fechaISOLocal()` (ya existe en src/lib/utils/fechaChile.ts y la usa la página de calidad).
- cdeService.ts:67 `new Date().toISOString().split("T")[0]`: misma falla en la fecha de subida del documento CDE (y el ordenamiento por `fecha` usa `new Date("YYYY-MM-DD")` en UTC, estable pero con el día corrido).
- `new Date().getFullYear()` en abastecimientoRepository.ts:405, solicitudesRepository.ts:78 y :357: usa el reloj/zona del dispositivo. En la medianoche de año nuevo un dispositivo con la zona o reloj mal configurado crea OC-2027 antes de tiempo o reinicia el contador a 1 del año equivocado (y con B-1, choca). Usar el año en America/Santiago desde un reloj de servidor (serverTimestamp o endpoint).
- `creadoEn`/`actualizadoEn` de NC usan `new Date().toISOString()` del cliente (reloj del dispositivo), mientras que las OC usan serverTimestamp: inconsistencia; historial de NC (`fecha`) también es del cliente y editable. Para auditoría preferir serverTimestamp.
- estaVencida compara strings YYYY-MM-DD con `hoy` local: correcto.

### B-5 BAJA — Robustez de noConformidades
- noConformidades.ts:159 `b.numero.localeCompare(...)` revienta con TypeError si algún doc no tiene `numero`. La cola offline (`nc_obra`, offlineQueueService.ts:103) escribe en la misma subcolección con payload libre (hoy ningún productor de `nc_obra` en src, pero el tipo existe) y los docs raíz legados tampoco garantizan `numero`. Fix: `(b.numero ?? "")` y normalizar en `suscribir`.
- noConformidadesService.ts:105 `actualizarTratamiento` valida el estado Cerrada con la copia local `nc` (puede estar desactualizada): otra sesión pudo cerrarla. Hacerlo en transacción o con regla (S-2).
- noConformidadesService.ts:118-125 `cambiarEstado` valida la transición contra el estado local y escribe con updateDoc sin precondición: dos usuarios pueden aplicar transiciones sobre un estado ya cambiado (p. ej. cerrar dos veces, historial duplicado). Fix: runTransaction que relea el doc y revalide.
- noConformidadesService.ts:57-60 si `organizationId` no se pasa, la NC queda sin ese campo: no aparece en `getNoConformidades` raíz (irrelevante para subcolección, pero sí si algo la lee por collectionGroup futura).
- DashboardRepository.leerNoConformidades: `porId` mezcla raíz y subcolecciones por `id`: IDs de Firestore autogenerados no colisionan en la práctica, pero una NC raíz y una de proyecto con el mismo id (migración que copió el id) se pisan, ganando la del proyecto: es el comportamiento documentado. N+1 lecturas (una por proyecto) sin límite; considerar collectionGroup con `where organizationId` (requiere regla `match /{path=**}/no_conformidades/{id}` y que la NC lleve organizationId, lo que hoy es opcional).

### B-6 BAJA — Otros
- storage `obras/.../recepciones` y parte-diario: `allow create: resource == null`, bien. CDE en cambio no tiene esa protección (ver S-3).
- cdeService.ts:~48: `file.name` va dentro de la ruta de Storage; nombres con `/` crean subrutas que no calzan con `{fileName}` (la regla solo coincide con un segmento) y el deny es confuso; sanitizar `file.name`. En deleteDocument la ruta se reconstruye con `fileName`: si el nombre cambia o tiene caracteres especiales no borra el blob (queda huérfano; se traga el error con console.warn).
- cde_documentos: `updateDocumentStatus` usa setDoc merge: puede crear un doc fantasma `{estado}` si el id no existe (sin `folderId`, invisible en las listas). Usar updateDoc.
- expedienteService (services/ y asistentes/): `cargar → guardar` sin transacción; `version + 1` calculado en el cliente (lectura-modificación-escritura), dos usuarios pisan cambios. Revisar `estadoHerramientaService.guardar` por control de versión (no lo audité a fondo).
- `fechaVencimientoLegal` en expedienteService.ingresarADOM usa días corridos (comentado como regla de permisosService); confirmar con la normativa si son hábiles (Ley 21.718 no la revisé).

## Prioridad sugerida
1. S-1 (cruce de organizaciones) y B-1 (correlativos duplicados).
2. B-3 y S-2 (integridad/segregación sin respaldo en reglas).
3. S-3 (verificar IAM de Storage hoy: si falta el rol, CDE está roto en producción).
4. Fechas/zona (B-4) y robustez NC (B-5).
