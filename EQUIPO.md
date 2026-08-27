# EQUIPO.md — Coordinación entre agentes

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

---

## Estado y asignación actual

Plan completo en el informe **Ruta a Producción**. Fases:

| Fase | Qué | Quién |
|---|---|---|
| 0 · Fundaciones | Admin SDK en rutas de servidor, auth real en facturación, menú | ✅ Hecha (Cowork) |
| 1 · Quitar cifras falsas | Liquidación inventada, factor 1,25, UF fija, Control Center, RUT del finiquito | Antigravity |
| 2 · Editar trabajador | PATCH + pantalla de edición | Cowork (endpoint) + Antigravity (pantalla) |
| 3 · Montar componentes huérfanos | Vacaciones, Ley Karín, contratos, conciliación, asistencia | Antigravity |
| 4 · Puente nómina → finanzas | Cuentas por pagar, cotizaciones, partida de costo | Cowork |
| 5 · Endurecer | Escrituras al servidor, auditoría, reglas de borrado | Cowork |

Verificación de cada fase (tsc, vitest, build, prueba con datos reales):
**Claude Code**.
