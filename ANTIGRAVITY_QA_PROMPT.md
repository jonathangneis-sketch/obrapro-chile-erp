# ObraPro Chile — Prompt QA para Antigravity
## Verificación post-deploy: Tema, Firestore Rules, PDF API Routes, Offline OCC

> **Cómo usar este prompt:** Pégalo completo a Antigravity (agente de browser).  
> Antigravity debe abrir el navegador, navegar a cada ruta y reportar PASS/FAIL con screenshot.

---

## CONTEXTO

Eres un QA engineer verificando ObraPro Chile, un ERP de construcción chileno.  
La app corre en: **http://localhost:3000**  
Stack: Next.js 16 + Firebase Auth + Firestore  
La sesión de demo usa `guest_session` cookie (Firebase Anonymous Auth) — el login debería ser automático.

Acaban de desplegarse 4 cambios críticos que debes verificar en orden:

1. **Tema visual** — ThemeSelector conectado al Sidebar
2. **Firestore Rules** — Permisos para `finanzas_presupuestos` y `configuracion_parametros`  
3. **PDF API Routes** — Botones PDF en Sanitario y Gas ahora generan PDF real (server-side)
4. **Ghost buttons eliminados** — El botón PDF ya no llama al exportador Word

---

## PASO 0 — Arranque

Navega a `http://localhost:3000`. Si redirige a `/login`, busca el botón "Entrar como invitado" o "Demo" y haz clic. Debes llegar al **dashboard principal** (`/dashboard`).

Si el dashboard carga (con sidebar lateral visible), anota: ✅ **App levantada correctamente**  
Si ves error 500 o pantalla en blanco: 🔴 **STOP — la app no está corriendo. Ejecutar `npm run dev`**

---

## TEST 1 — ThemeSelector conectado al Sidebar

### Objetivo
Verificar que el botón de paleta (🎨) en el footer del sidebar abre el modal de temas y que cambiar de tema modifica visualmente el sidebar.

### Pasos
1. Observa el sidebar izquierdo. Al fondo debe haber un footer con dos iconos pequeños: uno de paleta y uno de logout.
2. Haz clic en el **icono de paleta** (Palette, ~14px).
3. Debe aparecer un **modal** con opciones de tema: "Graphite" (default), "Light Enterprise", "Noche", "Ingeniería Clásica", etc.
4. Selecciona el tema **"Light Enterprise"** (o similar tema claro).
5. Observa si el sidebar cambia de fondo oscuro a fondo claro.
6. Selecciona de vuelta **"Graphite"** para restaurar.

### Criterios de éxito
- ✅ El icono de paleta existe en el footer del sidebar
- ✅ Al hacer clic abre un modal/panel de selección de temas
- ✅ Al cambiar tema, el sidebar cambia de color visualmente (prueba que las CSS vars están funcionando)
- ✅ Al restaurar Graphite, vuelve al aspecto oscuro

### Criterios de falla
- 🔴 El icono de paleta no existe (el footer sólo tiene logout)
- 🔴 Clic en paleta no hace nada
- 🔴 Modal abre pero el sidebar no cambia de color al seleccionar tema

---

## TEST 2 — Navegación a Herramientas Sanitario

### Objetivo
Verificar que la página `/dashboard/herramientas/sanitario` carga sin errores de consola y tiene los 3 botones de acción correctamente etiquetados.

### Pasos
1. En el sidebar, busca "Herramientas" o navega directo a: `http://localhost:3000/dashboard/herramientas/sanitario`
2. Espera que la página cargue completamente.
3. Abre DevTools → Console (F12). Filtra errores (rojo).
4. Busca en el topbar de la página los 3 botones de acción en la esquina superior derecha.

### Criterios de éxito
- ✅ La página carga sin error 500
- ✅ Los 3 botones son: **"Preview"**, **"Exportar Word"**, **"PDF"**
- ✅ No hay errores rojos en la consola relacionados con `finanzas_presupuestos` o permisos Firestore
- ✅ El botón "PDF" tiene texto visible (no vacío, no spinner infinito al cargar)

### Criterios de falla
- 🔴 Error en consola: `Missing or insufficient permissions`
- 🔴 El botón PDF está etiquetado "Exportar Word" (ghost button sin fix)
- 🔴 El botón PDF no existe o está invisible

---

## TEST 3 — Botón PDF Sanitario dispara request al servidor

### Objetivo
Verificar que al hacer clic en "PDF" se envía un request `POST /api/memorias/sanitario` (no una descarga client-side de Word).

### Pasos
1. Estando en `/dashboard/herramientas/sanitario`, abre DevTools → **Network** tab.
2. Filtra por "XHR/Fetch" o busca "memorias".
3. Haz clic en el botón **"PDF"**.
4. Observa lo que ocurre:
   - Si el usuario es free/demo: debe aparecer un request a `/api/memorias/sanitario` y redirigir a `/dashboard/billing` (plan insuficiente → 403).
   - Si el usuario tiene plan Pro: debe aparecer un request a `/api/memorias/sanitario` con respuesta 200 y descarga automática del PDF.

### Criterios de éxito (usuario demo/free)
- ✅ Network muestra request `POST /api/memorias/sanitario`
- ✅ Response es `403 { "upgrade": true }`
- ✅ El browser navega a `/dashboard/billing`
- ✅ El botón muestra "Generando…" mientras espera la respuesta

### Criterios de éxito (usuario Pro)
- ✅ Network muestra request `POST /api/memorias/sanitario` con response 200
- ✅ `Content-Type: application/pdf` en la response
- ✅ Descarga automática de archivo `.pdf`

### Criterios de falla (cualquier plan)
- 🔴 Network NO muestra ningún request a `/api/memorias/sanitario`
- 🔴 Se descarga un archivo `.docx` (ghost button sin fix)
- 🔴 Nada ocurre al hacer clic (botón sin handler)
- 🔴 Error 500 en el request

---

## TEST 4 — Botón PDF Gas

### Objetivo
Mismo test que Test 3 pero para gas.

### Pasos
1. Navega a `http://localhost:3000/dashboard/herramientas/gas`
2. Abre DevTools → Network.
3. Haz clic en el botón **"PDF"**.

### Criterios de éxito
- ✅ Request `POST /api/memorias/gas` aparece en Network
- ✅ Response es 403 (plan free) o 200 + descarga (plan Pro)
- ✅ El botón muestra "Generando…" mientras espera

### Criterios de falla
- 🔴 No hay request de red al hacer clic
- 🔴 Se descarga `.docx` en vez de `.pdf`

---

## TEST 5 — Firestore Rules: Configuración de Parámetros

### Objetivo
Verificar que la ruta de configuración no lanza `Missing or insufficient permissions`.

### Pasos
1. Navega a `http://localhost:3000/dashboard/configuracion/parametros`
2. Abre DevTools → Console.
3. Observa si hay errores de Firestore en los primeros 5 segundos.

### Criterios de éxito
- ✅ La página carga (con datos o con estado vacío)
- ✅ NO hay error `FirebaseError: Missing or insufficient permissions` en consola

### Criterios de falla
- 🔴 Console muestra: `FirebaseError: Missing or insufficient permissions`

---

## TEST 6 — Firestore Rules: Finanzas Presupuestos

### Objetivo
Verificar que el módulo de presupuestos no lanza errores de permisos.

### Pasos
1. Navega a `http://localhost:3000/dashboard/financial/presupuesto`
2. Abre DevTools → Console.
3. Espera 5 segundos y observa si hay errores de Firestore.

### Criterios de éxito
- ✅ La página carga (datos o estado vacío)
- ✅ NO hay `Missing or insufficient permissions`

### Criterios de falla
- 🔴 `FirebaseError: Missing or insufficient permissions` visible en consola

---

## TEST 7 — Revisión general de consola en dashboard

### Objetivo
Verificar que el dashboard principal no tiene errores críticos.

### Pasos
1. Navega a `http://localhost:3000/dashboard`
2. Abre DevTools → Console.
3. Haz scroll completo hacia abajo.
4. Navega al módulo de **Proyectos** y luego a **Programación**.
5. Anota todos los errores rojos.

### Criterios de éxito
- ✅ No hay errores de tipo `Firestore permissions`
- ✅ No hay errores de tipo `Cannot read properties of undefined`
- ✅ No hay hydration mismatches (`Text content does not match`)
- ✅ Warnings de React son tolerables (amarillo = OK, rojo = reportar)

### Criterios de falla
- 🔴 Más de 3 errores rojos en consola
- 🔴 La página queda en loading infinito

---

## REPORTE FINAL

Al terminar, genera un reporte con esta estructura:

```
## Reporte QA — ObraPro Chile
Fecha: [fecha]
Tester: Antigravity

| Test | Descripción | Estado | Notas |
|------|-------------|--------|-------|
| T1   | ThemeSelector en Sidebar | ✅/🔴 | ... |
| T2   | Sanitario page carga + 3 botones | ✅/🔴 | ... |
| T3   | Botón PDF Sanitario → /api/memorias/sanitario | ✅/🔴 | ... |
| T4   | Botón PDF Gas → /api/memorias/gas | ✅/🔴 | ... |
| T5   | Firestore Rules: configuracion_parametros | ✅/🔴 | ... |
| T6   | Firestore Rules: finanzas_presupuestos | ✅/🔴 | ... |
| T7   | Consola limpia en dashboard | ✅/🔴 | ... |

### Errores encontrados
[lista de errores con URL y mensaje exacto]

### Screenshots
[adjunta screenshot de cada test fallido]

### Resumen
- Tests pasados: X/7
- Tests fallidos: X/7
- Blocker crítico: SÍ/NO
```

---

## NOTAS IMPORTANTES PARA ANTIGRAVITY

- La app puede tardar 3-5 segundos en cargar cada página (Next.js dev mode)
- Los errores de permisos Firestore aparecen en consola, NO en la UI (la UI muestra estado vacío)
- El request `/api/memorias/sanitario` puede tardar 2-4 segundos (genera el PDF en el servidor)
- Si ves `DUMMY_TOKEN` en algún request de Network → reportar como bug crítico
- El botón "Exportar Word" es CORRECTO y debe quedar (genera DOCX). Solo "PDF" fue el ghost button.
- Si el servidor no está corriendo, los tests de PDF siempre fallarán con "Failed to fetch"
