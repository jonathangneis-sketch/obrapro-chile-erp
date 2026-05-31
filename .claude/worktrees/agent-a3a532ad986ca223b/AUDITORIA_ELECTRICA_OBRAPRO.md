# REPORTE DE AUDITORÍA ELÉCTRICA (DAEMON READ-ONLY)
**PROYECTO:** ObraPro Chile
**FECHA DE ESCANEO:** 2026-05-24
**ESTADO DE EJECUCIÓN:** ROOT ACCESS / STRICT DIAGNOSTIC

---

## 1. ESTADO DEL MOTOR MATEMÁTICO (ENGINE)
**Ubicación:** `src/lib/engines/electric.ts`

### Fórmulas Activas y Verificadas:
*   **Corriente de Diseño (Id):** $I_d = P / (V \cdot \sqrt{3}^{\text{trifásico}} \cdot FP)$
*   **Ampacidad Corregida (Iz):** $I_z = I_{zBase} \cdot f_{Temp} \cdot f_{Agrup}$
*   **Caída de Tensión (Vp):** $V_p = (k \cdot L \cdot I \cdot \rho) / S$ (Donde $k=2$ monofásico, $k=\sqrt{3}$ trifásico). Límite dinámico 3% o 5%.
*   **Regla de Oro:** $I_d \leq I_n \leq I_z$
*   **Ocupación de Ductos:** $\sum(Area_{cable}) \leq 33\% \ Area_{ducto}$
*   **Puesta a Tierra (RIC 18):** $S_{tierra} = S_{fase} \leq 16 \rightarrow S_{fase} \ | \ \dots$

### ⚠️ Valores Duros (Hardcoded) Detectados en Capa V1 (`audit()`):
Se ha detectado una capa de compatibilidad (`ElectricalEngine.audit(params)`) que transforma los inputs de V1 al formato V2. Al hacerlo, inyecta las siguientes variables estáticas que generan **puntos ciegos normativos**:
*   `fp: 0.93` (Fijo para toda la instalación, ignora motores con bajo FP).
*   `canalizacionId: 'pvc_20'` (Fijo. Fuerza a que la validación de ocupación de ductos evalúe siempre PVC de 20mm).
*   `numConductores: 3` (Fijo. Invalida el factor de corrección por agrupamiento, ya que siempre evalúa 3 cables).
*   `temperaturaAmbiente: 25` (Fijo. Invalida el factor de temperatura, asumiendo siempre clima ideal).
*   `localesReunion: false` (Fijo. No gatilla el requisito estricto de cables libres de halógenos RZ1-K).

---

## 2. ESTADO DE LA INTERFAZ Y UX (DATAGRID)
**Ubicación:** `src/components/engineering/electrico/CuadroCargasSEC.tsx`

### Mapeo de Columnas:
`#`, `Uso / Destino Circuito`, `Cantidad centros`, `Pot. Centro`, `Long. Tramo`, `P. Instalada`, `Corriente`, `Sección Fase`, `Tierra Prot.`, `Disyuntor Recom.`, `Caída ΔV%`, `Auditoría`, `(Acciones)`.

### Interactividad y Estado en Tiempo Real:
*   **[APROBADO] Disyuntor Recom.:** Se ha implementado correctamente el `<select>` con estándares comerciales (6A a 125A). Reacciona al cambio de estado, actualiza el motor en tiempo real y tiñe la celda de la alerta si se rompe la Regla de Oro ($I_n < I_d$ o $I_n > I_z$).
*   **[GAP] Tipo de Toma:** No existe un dropdown para modificar empíricamente si la toma es de 10A o 16A, solo entradas numéricas de potencia libre. Se mitiga porque el motor obliga base 16A si el cable es de 2.5mm² (RIC 10).
*   **[APROBADO] Glassmorphism:** La UI mantiene consistencia con `<UtilizationBar />` dinámicas, gradientes, bordes sutiles de vidrio (`bg-white/5`, `border-white/10`) y alertas sin saturación cognitiva.

---

## 3. CUMPLIMIENTO NORMATIVO SEC (GAP ANALYSIS)

| Normativa | Estado | Análisis y GAPS a Resolver |
| :--- | :--- | :--- |
| **RIC N°03 (Caída de Tensión)** | 🟠 Parcial | La fórmula matemática es correcta. **GAP:** Usa $\rho = 0.0171 \ \Omega \cdot mm^2 / m$. La normativa estricta a temperatura de operación máxima (70°C para EVA) puede requerir el uso de $\rho = 0.021$ para ser más conservadores. |
| **RIC N°04 (Conductores y Ductos)**| 🔴 Crítico (en UI V1) | El motor lo calcula, pero la Interfaz no permite al usuario ingresar canalizaciones ni agrupar ductos. Todo viaja hardcodeado como "3 cables en PVC 20mm". Falsos positivos garantizados en circuitos grandes. |
| **RIC N°10 (Instalaciones de Uso General)** | 🟢 Cumple | Se inyectó con éxito la regla no-escrita de proteger cable de 2.5mm² con disyuntores mínimos de 16A. |
| **RIC N°18 (Puesta a Tierra)** | 🟠 Parcial | Cálculo del conductor de protección ($S_p$) activado y mapeado en UI. **GAP:** La interfaz no evalúa "Tierra compartida" cuando un ducto agrupa varios circuitos. Solo audita el circuito en vacío. |

---

## 4. ESTADO DEL PUENTE BOM (BILL OF MATERIALS)
**Ubicación:** Funciones de Exportación a Presupuestos.

**Estado Actual:**
*   Se detecta que la función de serialización de BOM exporta exitosamente:
    1. Metraje de tuberías.
    2. Conductores fase/neutro (`Cable EVA/NYA ${c.spec.sectionMm2}mm2`).
    3. Protecciones Termomagnéticas (`Disyuntor ${c.spec.breakerLabel}`).
*   **🚨 GAP DETECTADO:** Tras la reciente implementación de RIC 18, la variable `c.calculated.groundWireMm2` (Tierra de Protección) **NO ha sido inyectada** en la lógica de `exportPresupuesto()`. Esto significa que las cubicaciones enviadas al módulo de presupuestos (NCh 1156) omitirán miles de metros de conductor verde/amarillo.

---
**FIN DEL REPORTE.**
