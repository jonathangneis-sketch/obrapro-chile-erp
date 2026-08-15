# Auditoría crítica — ObraPro Chile (2026-08-13)

> Generada por 3 subagentes de solo lectura (deriva documental, vigencia normativa, seguridad/RBAC) a pedido del usuario, en respuesta a un documento "SYSTEM CONTEXT HANDOVER" pegado repetidamente en el chat que se autodeclaraba fuente de verdad del proyecto.
>
> **Hallazgo cero, antes de cualquier otro:** ese documento no es la arquitectura real de ObraPro. Es una reconstrucción — con partes acertadas y partes inventadas — que coincide en tono y estructura con varios documentos ya existentes en `docs/archivo/` (ver §1). No debe tratarse como fuente de verdad. La fuente de verdad declarada por el propio proyecto sigue siendo `CLAUDE.md` + `DATA_MODEL.md`, aunque ambos también tienen deriva (ver abajo).

---

## 1. Deriva documental y arquitectura real

**`src/app/dashboard/*` — CLAUDE.md vs realidad**

CLAUDE.md documenta: `apus, biblioteca, construccion, estudio, herramientas, licitacion, normativas, perfil, permisos, programacion, proyectos`.

Real: `abastecimiento, activos, apus, billing, configuracion, crm, empresa, finanzas, ia, licitacion, proyectos, reportes, rrhh`.

Solo 3 de 11 módulos declarados en CLAUDE.md coinciden con el filesystem (`apus`, `licitacion`, `proyectos`). Ocho no existen (`biblioteca`, `construccion`, `estudio`, `herramientas`, `normativas`, `perfil`, `permisos`, `programacion`); diez módulos reales y activos no están documentados (`abastecimiento`, `activos`, `billing`, `configuracion`, `crm`, `empresa`, `finanzas`, `ia`, `reportes`, `rrhh`). `src/lib/*` y `src/components/*` tienen el mismo problema: CLAUDE.md lista 5-6 subcarpetas, la realidad tiene 15-20.

La tabla de motores normativos (`src/lib/engines/`) es la única sección de CLAUDE.md que sí está al día.

**El documento que el usuario pegó viene de acá:**

- `docs/archivo/REGISTRO_ARQUITECTURA_Y_DECISIONES.md` se autodeclara *"la única fuente de verdad"* y ahí nace el sistema de badges CORE/verde-esmeralda / PRO/azul, y un módulo `/dashboard/legal` que no existe en el código.
- `docs/archivo/ANTIGRAVITY_MASTER_PROMPT.md` (596 líneas) imita el formato de CLAUDE.md casi 1:1 pero documenta colecciones Firestore (`liquidaciones`, `partes_diarios`) que contradicen el nombre canónico real (`liquidaciones_sueldo`, según DATA_MODEL.md).
- `docs/archivo/MAPA_DEUDA_TECNICA_Y_BACKLOG.md` (6-ago-2026) repite la misma taxonomía y afirma que Abastecimiento/CRM/Activos fueron "retirados de la navegación" — falso hoy, las tres carpetas existen y están activas.

Estos tres documentos se contradicen entre sí y con el código, aparentemente generados por sesiones de agentes distintos (Antigravity, Droid) sin consolidarse nunca contra CLAUDE.md.

**Patrón más amplio en `docs/archivo/` (~50 archivos):** al menos 4 documentos se autodenominan "auditoría final" o "informe definitivo" (`AUDITORIA-FINAL-2026-06.md`, `ENTERPRISE_PRODUCTION_AUDIT.md`, `INFORME_AUDITORIA_SENIOR_CEO.md`, `SYSTEM_AUDIT_FINAL.md`) y reportan métricas de tamaño del proyecto que varían hasta 3x entre sí en 5 semanas (59.453 LOC vs 196.000 LOC). `INFORME_AUDITORIA_EXTERNA.md` (04-jul) es el único con evidencia línea-por-línea verificable y detectó en su momento constantes sísmicas Z1/Z2/Z3 mal cargadas — no hay confirmación en ningún doc posterior de si eso se corrigió.

Además, `docs/engineering/MASTER_STATE.md` (11-ago-2026, el más reciente y con cifras verificables: 526/526 tests, 32 motores) se autodeclara *"la memoria técnica principal"* — es decir, un **tercer** documento con autoridad de estado que CLAUDE.md no menciona ni referencia, violando su propia regla de "un solo lugar para cómo está construido".

**Recomendación directa:** actualizar la sección "Arquitectura de carpetas" de CLAUDE.md para reflejar los módulos reales, añadir una línea que remita a `docs/engineering/MASTER_STATE.md` como estado operativo vivo, y considerar podar o marcar como `NO VIGENTE` los documentos de `docs/archivo/` que se autodeclaran "fuente de verdad" (eso les corresponde solo a CLAUDE.md/DATA_MODEL.md por regla propia del proyecto).

---

## 2. Vigencia normativa en los motores de cálculo

| Motor | Norma citada | Estado verificado (ago-2026) |
|---|---|---|
| `electric.ts` | RIC N°1-19, DS N°8/2019 (SEC) | Vigente |
| `sanitary.ts` | RIDAA, DS N°50/2002 MOP mod. DS N°130/2004 | Vigente; fórmula QMP no verificable contra el texto tabular del decreto |
| `thermal.ts` | OGUC Art. 4.1.10, 9 zonas climáticas A-I, vigente desde 28-nov-2025 | Vigente y confirmado con precisión — el propio archivo ya tiene una nota de verificación 2026-07-17 |
| `gas.ts` | DS N°66/2007 | Vigente; el propio código ya marca el coeficiente de Renouard como "no confirmado contra fuente primaria" |
| `structural.ts` | NCh430 (adaptación ACI 318-05) | Vigente, con disclaimer de que requiere firma de ingeniero habilitado |
| `motor-nch433-2026.ts` | Header dice "NCh433.Of1996 Mod.2009 (DS61/2011)" | **Bandera roja:** NCh433:2026 existe de verdad (INN, 2026, aún pendiente de oficialización por decreto MINVU), pero el nombre del archivo promete esa versión y el código implementa la anterior. No es una norma inventada — es un nombre engañoso sobre qué versión se implementó. |
| `cubicacionEngine.ts` | Header dice NCh204:2006 y NCh353:2000 | **Bandera roja:** NCh204:2006 está derogada (reemplazada por NCh204:2020); el cuerpo del código sí usa correctamente NCh353:2018 en sus comentarios inline — el header está desincronizado de su propio código. |
| `docs/archivo/REGULATORY_COMPLIANCE_2026.md` | — | **Bandera roja:** no representa el código actual. Cita resistividad del cobre 0.0178 (el código usa 0.021), Renouard=232 (el código usa 20160), Hazen-Williams inexistente en `sanitary.ts`, y zonas térmicas "1 a 7" cuando el código y la norma vigente usan 9 zonas A-I. Debe tratarse como obsoleto, no como referencia. |
| `docs/ARQUITECTURA_PLANILLA_ELECTRICA_SEC.md` | — | **Bandera roja:** afirma que "RIC N°15 no existe como pliego independiente" — falso, SEC publica oficialmente el RIC N°15 (recarga de vehículos eléctricos), actualizado 2024. El resto de sus correcciones (DS N°8/2019, RIC N°5/N°6) sí son correctas. |

**Veredicto:** el cálculo en sí está razonablemente bien alineado con la normativa vigente y varios motores ya traen autocrítica útil de sesiones previas. El problema está en la capa de nomenclatura/documentación: dos motores tienen headers desincronizados de su propio código o de su propio nombre de archivo, y dos documentos en `docs/` contienen datos normativos falsos que no deberían citarse.

**Acciones recomendadas:**
1. Renombrar o reetiquetar `motor-nch433-2026.ts` para indicar que implementa NCh433 Mod.2009/DS61-2011, no la NCh433:2026 real.
2. Corregir el header de `cubicacionEngine.ts` a NCh204:2020 / NCh353:2018.
3. Marcar `REGULATORY_COMPLIANCE_2026.md` como obsoleto o eliminarlo.
4. Corregir `ARQUITECTURA_PLANILLA_ELECTRICA_SEC.md` respecto al RIC N°15.
5. Confirmar si la corrección de constantes sísmicas Z1/Z2/Z3 que reportó `INFORME_AUDITORIA_EXTERNA.md` (04-jul) se aplicó — no hay registro posterior que lo confirme.

---

## 3. Seguridad, autenticación y RBAC

**Middleware — la afirmación de CLAUDE.md se confirma correcta.** `src/proxy.ts:179` llama `verifyFirebaseToken(token)` sobre la cookie `__session`; `src/lib/auth/verifySession.ts` usa `jwtVerify` + `createRemoteJWKSet` de `jose` contra el JWKS real de Firebase, validando issuer y audience. No hay bypass. Es verificación criptográfica real, no "optimista".

**Roles — discrepancia real.** `src/types/core.ts` define `RolObrasPro` con 11 valores: `SUPER_ADMIN, ADMIN, GERENTE_PROYECTO, JEFE_TERRENO, PRESUPUESTADOR, RRHH, CONTADOR, BODEGUERO, ITO, CLIENTE, SUBCONTRATISTA`. El rol **SSOMA** que aparece en la documentación y en el documento pegado por el usuario **no existe como rol** — solo es el nombre de una sección del menú lateral. Además, `firestore.rules:542` referencia un rol `CAPATAZ` que tampoco existe en `RolObrasPro` (es una categoría laboral, no un rol de acceso), y `rolAplicacion` se persiste/lee como `string` suelto sin narrowing contra el enum — riesgo de valores de rol desalineados si se escribe mal un dato en Firestore.

**Row-Level Security por proyecto/organización — implementado, no aspiracional.** `firestore.rules` filtra por `organizationId` desde custom claims (no editable por el cliente), con herencia a subcolecciones de `proyectos/{id}/**`, y hay tests dedicados en `src/__tests__/firestore.rules.test.ts` (incluye un bloque "G-03 Tenant Isolation"). Esto contradice la premisa de "Fase 2 futura" del documento pegado por el usuario — la Fase 2 ya está parcialmente construida y probada hoy.

**Salud de build (señal indirecta, logs guardados, no estado en vivo):** `tsc_errors_utf8.log` (12-ago) reporta 16 errores TS, todos concentrados en generadores de PDF (`jspdf` con desajuste de versión/tipos), no en lógica de negocio. `audit_output.txt` no contiene una auditoría de vulnerabilidades npm pese al nombre — es un mapeo de dependencias de capas (UI→Repository→Service), archivo mal nombrado. `.gitignore` cubre correctamente `.env*` y credenciales.

---

## 4. Resumen ejecutivo

1. **El documento "SYSTEM CONTEXT HANDOVER" pegado en el chat no debe usarse como fuente de verdad.** Es una recombinación de varios documentos ya archivados en `docs/archivo/` que se contradicen entre sí y con el código real (módulos "retirados" que siguen activos, colecciones Firestore con nombres incorrectos, un módulo `/dashboard/legal` inexistente).
2. **CLAUDE.md está desactualizado en su propia sección de arquitectura de carpetas** (acierta 3 de 11 módulos) — irónico porque el propio archivo exige disciplina documental. Recomendado corregirlo in situ, como el mismo archivo manda.
3. **Los motores de cálculo normativo están bien, pero mal etiquetados.** Ningún hallazgo de norma "inventada" en la lógica; sí dos casos de nombre/header engañoso y dos documentos de apoyo con datos normativos falsos.
4. **Seguridad y RBAC están mejor de lo que sugiere el documento pegado por el usuario**: el middleware es sólido, y el aislamiento multi-tenant por proyecto (que el usuario describía como "arquitectura futura Fase 2") ya existe y tiene tests. El punto débil real es la falta de un enum estricto para `rolAplicacion` y el rol fantasma `SSOMA`/`CAPATAZ`.
5. Existe un patrón recurrente y de fondo: sesiones de IA sucesivas generando documentos "maestros"/"finales" que nunca se reconcilian entre sí ni contra CLAUDE.md. Esto es más riesgoso a mediano plazo que cualquier bug puntual — recomiendo tratar cualquier documento nuevo tipo "contexto maestro" con el mismo escepticismo aplicado acá antes de dejarlo guiar decisiones de código.
