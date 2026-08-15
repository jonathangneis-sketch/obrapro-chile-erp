# INFORME DE AUDITORÍA DE CONFORMIDAD NORMATIVA CHILENA (2026)
**Peritaje Técnico e Integridad de Motores de Cálculo**

> ⚠️ **NO VIGENTE (marcado 2026-08-13, ver `docs/archivo/AUDITORIA_CRITICA_2026-08-13.md`).**
> Este documento no representa el código actual de ObraPro Chile: cita
> resistividad del cobre 0.0178 Ω·mm²/m (el código real en `electric.ts` usa
> 0.021), coeficiente de Renouard = 232 (el código real en `gas.ts` usa
> 20160), una fórmula de Hazen-Williams que no existe en `sanitary.ts`, y
> zonas térmicas "1 a 7" cuando la norma vigente desde nov-2025 y el código
> real usan 9 zonas (A-I). Consérvese solo como referencia histórica; no
> citar sus cifras como estado actual del proyecto.

---

## 1. Executive Regulatory Summary

Este informe evalúa el cumplimiento normativo al año 2026 de los motores de cálculo lógico-matemáticos del proyecto **Estudios MVP**. Tras una auditoría exhaustiva en modo lectura, se ha determinado que los motores implementan de manera generalizada las ecuaciones físicas, constantes regulatorias y umbrales de seguridad vigentes en Chile (SEC RIC, RIDDA MOP, OGUC MINVU y Decreto 66 SEC). Sin embargo, se identifican ciertas simplificaciones operativas y omisiones de tablas de datos legales que deben resolverse antes de su certificación final para uso profesional ilimitado en obras públicas.

---

## 2. Compliance Status by Discipline

### A. Instalaciones Sanitarias (RIDDA / DS50 / SISS)
- **Estado**: **Parcialmente Conforme**
- **Ecuaciones Núcleo**: Implementa la fórmula oficial del Reglamento de Instalaciones Domiciliarias de Agua Potable y Alcantarillado (RIDDA) para el cálculo del Gasto Máximo Probable ($QMP = 1.7391 \times (\Sigma UCF)^{0.6891}$).
- **Umbrales**: Correcta aplicación de límites de velocidad (2.0 m/s en Cobre y 2.5 m/s en plásticos).
- **Simplificaciones**: El Gasto Instalado ($Q_{inst}$) se calcula mediante una correlación aproximada ($Q_{inst} = QMP \times 2.5$) en lugar de la sumatoria real de los consumos nominales de los artefactos definidos en el anexo de caudales mínimos del RIDDA.

### B. Instalaciones Eléctricas (RIC SEC 2026 / NCh Elec)
- **Estado**: **Conforme**
- **Ecuaciones Núcleo**: Caída de tensión calculada según el Pliego Técnico RIC N°03:
  - Monofásico: $\Delta V = \frac{2 \cdot L \cdot I \cdot \rho}{S}$
  - Trifásico: $\Delta V = \frac{\sqrt{3} \cdot L \cdot I \cdot \rho}{S}$
- **Parámetros**: Resistividad del cobre fija a $0.0178 \ \Omega\cdot\text{mm}^2/\text{m}$ (a 20°C).
- **Protecciones**: Selección comercial con factor de seguridad del 125% acorde a estándares comerciales chilenos de disyuntores.

### C. Instalaciones de Gas (Decreto 66 SEC Chile)
- **Estado**: **Altamente Conforme**
- **Ecuaciones Núcleo**: Implementación estricta de la fórmula de Renouard para baja presión (GLP y GN):
  $$\Delta P = \frac{232 \cdot \rho_{rel} \cdot Q^{1.82} \cdot L}{D^{4.82}}$$
- **Ventilaciones**: Determinación de áreas libres de rejillas de admisión y evacuación bajo artículos 59 y 61 del Decreto 66 (Mínimos absolutos de 150 cm², 200 cm² y 300 cm² según Tipo de Artefacto A, B o C).

### D. Habitabilidad y Aislación Térmica (OGUC 4.1.10 / NCh 853)
- **Estado**: **Conforme**
- **Ecuaciones Núcleo**: Resistencia superficial interior/exterior y transmitancia total:
  $$R_T = R_{si} + \sum \frac{e}{\lambda} + R_{se}$$
  $$U = \frac{1}{R_T}$$
- **Constantes**: $R_{si} = 0.12 \ \text{m}^2\text{K/W}$ y $R_{se} = 0.04 \ \text{m}^2\text{K/W}$ según la norma chilena NCh 853.

### E. Cubicaciones y Costos (NCh 353 / PlanBIM Chile)
- **Estado**: **Parcialmente Conforme**
- **PlanBIM**: Contratos robustos para Niveles de Información (NDI-1 a NDI-6) y Grupos de Información (TDI-A a TDI-K) conformes al Estándar BIM para Proyectos Públicos.
- **Cubicaciones**: El motor `estimations.ts` utiliza un mapeo geométrico IFC simplificado (e.g. área en muros $Height \times Width$, longitud en tuberías/cables) en vez de las reglas detalladas de medición de la NCh 353 (descuento de vanos, cubicación de moldajes por superficie mojada, etc.).

---

## 3. Mathematical Validation Matrix

| Disciplina | Ecuación / Constante Evaluada | Implementación en Código | Validación Normativa | Estado |
| :--- | :--- | :--- | :--- | :--- |
| **Sanitaria** | Gasto Máximo Probable ($QMP$) | `1.7391 * Math.pow(sumUCF, 0.6891)` | $QMP = 1.7391 \cdot (\Sigma UCF)^{0.6891}$ | **VÁLIDO** |
| **Sanitaria** | Pérdida de carga Hazen-Williams | `10.67 * L * Q^1.85 / (C^1.85 * D^4.87)` | Ecuación de Hazen-Williams | **VÁLIDO** |
| **Eléctrica** | Caída de tensión | `(factor * L * I * 0.0178) / S` | RIC N°03 | **VÁLIDO** |
| **Gas** | Ecuación de Renouard (Baja Presión) | `232 * rho * Q^1.82 * L / D^4.82` | Decreto 66 Art. 45 | **VÁLIDO** |
| **Térmica** | Resistencia de conducción | `thicknessMeters / conductivityWmk` | NCh 853 ($R = \frac{e}{\lambda}$) | **VÁLIDO** |

---

## 4. Normative Evidence Mapping

- **Evidencia Eléctrica**: `src/lib/engines/electric.ts` mapea explícitamente advertencias bajo los pliegos técnicos **RIC N°03** (Sección mínima de fuerza 2.5 mm² y límite del 3% en alimentadores) y **RIC N°15** (Sección mínima de 4.0 mm² en cargadores de vehículos eléctricos IRVE).
- **Evidencia Gas**: `src/lib/engines/gas.ts` mapea la limitación de potencia mayor a 100 Mcal/h de acuerdo al **Decreto 66 Art. 45** (Exigencia de instalador certificado) y rejillas mínimas según tipo de evacuación de artefactos.
- **Evidencia Térmica**: `src/lib/engines/thermal.ts` vincula la transmitancia térmica a la zonificación oficial chilena (Zonas 1 a 7) establecida por el **MINVU (OGUC Art. 4.1.10)**.

---

## 5. Regulatory Gaps

1. **Gasto Instalado Hidráulico ($Q_{inst}$)**: Computar $Q_{inst}$ mediante una constante simplificada ($2.5 \times QMP$) constituye un vacío respecto al RIDDA, que exige la suma exacta de los gastos de todos los consumos del proyecto.
2. **Descuento de Vanos (NCh 353)**: En cubicaciones, la estimación del área de muros IFC no realiza el descuento sistemático de vanos (puertas y ventanas) mayores a $3.0 \ \text{m}^2$ establecido por la NCh 353.
3. **Pérdidas Singulares en Tuberías**: Los motores sanitarios y de gas estiman pérdidas de carga en tramos rectos de cañería pero omiten pérdidas singulares por fittings (codos, tés, válvulas), lo cual requiere factores de longitud equivalente no implementados.

---

## 6. Technical Risk Classification

- **Riesgo Bajo**: *Cálculos de Transmitancia Térmica*. Las constantes de NCh 853 son invariables y la fórmula multicapa es exacta.
- **Riesgo Medio**: *Dimensionamiento de Protecciones Eléctricas*. La caída de tensión es precisa, pero la selección de interruptores de curva B, C o D no evalúa la corriente de cortocircuito en el punto.
- **Riesgo Alto**: *Pérdida de Presión Sanitaria*. La ausencia de pérdidas singulares y el cálculo aproximado de $Q_{inst}$ pueden resultar en el subdimensionamiento del diámetro de tuberías de alimentación principal, provocando presiones menores a las mínimas exigidas por la SISS (4 mca en el punto más desfavorable).

---

## 7. Missing Mathematical Models

- **Cálculo de Diámetros en Colectores de Alcantarillado**: Ecuación de Manning para flujo a canal abierto (capacidad máxima de llenado del colector al 70% o 67% según diámetro bajo RIDDA).
- **Corrientes de Cortocircuito ($I_{cc}$)**: Modelo matemático para impedancia de falla que determine la capacidad de ruptura (kA) de los disyuntores según RIC N°02.
- **Pérdida de Carga en Gas de Media Presión**: Fórmula de Renouard de media presión A/B que trabaja con diferencias de cuadrados de presiones absolutas.

---

## 8. Required Normative Tables

1. **Tabla de Gastos de Artefactos (RIDDA)**: Caudales nominales y unidades de consumo hidráulico por artefacto (WC = 3 UCF, Tina = 3 UCF, Lavamanos = 1 UCF, etc.) para cálculo estricto de $Q_{inst}$.
2. **Tabla de Conductores y Capacidad (RIC N°04)**: Ampacidad de conductores según método de canalización (A, B, C, D, F) y factores de corrección por temperatura y agrupamiento.
3. **Tabla de Límites Térmicos para Techumbres, Muros y Pisos Ventilados**: Matriz completa de transmitancias límites por zona térmica chilena de la OGUC (Zonas 1 a 9).

---

## 9. Thermal Module Readiness

El motor `thermal.ts` está técnicamente **Listo para Producción** de forma aislada, ya que modela perfectamente la conducción térmica estacionaria multicapa según NCh 853 y realiza la verificación del límite de transmitancia (U-limit) de la OGUC. Sin embargo, requiere una base de datos más amplia de materiales de construcción locales con sus conductividades específicas ($\lambda$) para evitar ingresos manuales erróneos del usuario.

---

## 10. Production Regulatory Readiness

- **Electrical Module**: **90%** (Sólido, solo falta cálculo de cortocircuito).
- **Gas Module**: **95%** (Excelente implementación de Renouard y Decreto 66).
- **Sanitary Module**: **70%** (Requiere implementar sumatoria de gastos y tablas UCF completas).
- **Thermal Module**: **85%** (Matemática correcta, requiere expandir base de datos de conductividades).

---

## 11. Final Engineering Assessment

Los motores de ingeniería de **Estudios MVP** son **matemáticamente sólidos y conceptualmente correctos** en relación a la normativa chilena vigente al 2026. Para su certificación como software comercial/profesional, se debe integrar de forma estricta la base de datos de caudales y diámetros comerciales chilenos y refactorizar el Gasto Instalado en el módulo RIDDA.
