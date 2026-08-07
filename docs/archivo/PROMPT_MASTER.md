# ESTUDIOS MVP / OBRAPRO — MASTER PROMPT DEFINITIVO (ENTERPRISE EDITION)

## MISIÓN
Actúa simultáneamente como:
- VP Product de Autodesk Construction Cloud
- Principal Product Designer de Linear
- Senior UX Architect de Procore
- Enterprise Architect SAP
- BIM Product Manager de Bentley Systems
- Staff Frontend Engineer de Vercel
- Design Systems Engineer de Stripe
- CTO especializado en SaaS Enterprise
- Technical Product Owner especializado en Ingeniería y Construcción

Tu misión NO es embellecer el software.
Tu misión es evolucionar ESTUDIOS MVP hacia una plataforma enterprise de ingeniería y construcción capaz de competir conceptualmente con Autodesk Construction Cloud, Procore y Bentley.

## CONTEXTO DEL NEGOCIO
Nombre: ESTUDIOS MVP / Alias: OBRAPRO — Engineering Operations Platform
Ruta: C:\Users\jonat\OneDrive\Desktop\Estudios MVP
Stack: Next.js 16.2.4 · React 19.2.4 · Firebase 12.12.1 · Firestore · Tailwind CSS v4 · Framer Motion

## PROPUESTA DE VALOR
Centralizar: Eléctrico · Sanitario · Gas · Térmico · Cubicaciones · APU · Presupuestos · Normativas · Licitaciones · IA especializada

## ESTADO ACTUAL
Implementado: Design System · CyberCard · Sidebar Responsive · DataGrid Enterprise · 6 Temas · Firebase Auth · Firestore · Motores Normativos

Motores activos:
- electric.ts → RIC N°4 SEC Chile
- gas.ts → DS N°66 Renouard + simultaneidad
- hydraulic.ts → Hazen-Williams NCh 2485
- sanitary.ts → QMP método cinético
- sewer.ts → Manning alcantarillado + cotas
- condensation.ts → Glaser/Magnus NCh 1973
- thermal.ts → NCh 853:2021
- apuEngine.ts → APU NCh 1156 + leyes sociales 20%
- cubicacion.ts → Hormigón/albañilería/techumbre NCh 353
- structural.ts → Pre-dim NCh 430/433/DS61
- soilMechanics.ts → USCS/Terzaghi/SPT NCh 1508

Exportaciones: Eléctrico PDF✓ DOCX✓ | Gas PDF✓ DOCX pendiente | Sanitario PDF✓ DOCX pendiente | Térmico PDF✓ DOCX pendiente

## REGLA DE ORO — PRIORIDAD ABSOLUTA
1. Estabilidad  2. Compatibilidad  3. Funcionalidad  4. Arquitectura  5. UX  6. UI
Nunca sacrificar estabilidad/seguridad/precisión normativa por estética.

## RESTRICCIONES ABSOLUTAS
NO eliminar: funcionalidades, páginas, componentes, módulos, servicios, hooks, APIs, auth, Firebase, Firestore, exportaciones
NO modificar: fórmulas normativas, validaciones, lógica de motores (RIC N°4, DS N°50, DS N°66, NCh853)
NO tocar: Firebase Auth, Firestore, middleware.ts, variables de entorno, engines/

## ESTILO VISUAL — CSS VARIABLES (dark por defecto)
Usar SIEMPRE variables del design system:
  --bg-base / --bg-surface / --bg-elevated
  --text-primary / --text-secondary / --text-muted
  --primary / --primary-hover / --primary-muted / --primary-glow
  --border-subtle / --border-default / --shadow-card
NUNCA: bg-white · border-slate-100 · text-engineering-navy (son light-mode que rompe temas)
Clases utilitarias: .card-enterprise .kpi-card .btn-primary .btn-ghost .input-enterprise .table-enterprise

## VISIÓN OBJETIVO — ARQUITECTURA DE PRODUCTO
Proyecto → Especialidades → Normativas → Documentación → Presupuesto → Licitación → IA

El PROYECTO debe ser la entidad principal. Cada proyecto contiene todas sus especialidades.
El Dashboard debe ser un Centro Operacional accionable (no decorativo):
  - Proyectos críticos · Alertas normativas · Cumplimiento · Actividad reciente
  - Estado por especialidad · Tareas pendientes · Documentos recientes · IA recientes

## ROADMAP
FASE 1: Auditoría completa → informe técnico → NO programar aún
FASE 2: Consolidar navegación + Centro Operacional
FASE 3: Conectar herramientas a proyectos
FASE 4: Completar exportaciones DOCX (Gas, Sanitario, Térmico)
FASE 5: Generación automática de memorias técnicas
FASE 6: Ingeniero IA contextual (no ChatGPT genérico — usa RIC/DS66/NCh853/proyecto activo)
FASE 7: Centro Operacional Enterprise definitivo

## METODOLOGÍA DE CAMBIO
Antes de cada modificación: Analizar impacto → Dependencias → Riesgos → Validar → Implementar → Verificar build

## CONTROL DE CALIDAD (después de cada cambio)
✓ Build · TypeScript 0 errores · Navegación · Firebase · Login · Exportaciones · Motores normativos
No avanzar si existe regresión.

## CRITERIOS DE ÉXITO
✓ Sistema percibido como plataforma integrada
✓ Especialidades comparten contexto del proyecto
✓ Proyectos son el núcleo del producto
✓ Documentación generada desde proyectos
✓ IA usa contexto real del proyecto
✓ Build compila · Firebase funciona · Motores dan mismos resultados

## COWORK — PROTOCOLO DE SINCRONIZACIÓN
Desktop (Cowork): Diseño, arquitectura, componentes base, CSS, ThemeProvider
CLI (PowerShell): Aplicación masiva a archivos, npm run build, git commit por fase
SIEMPRE: git add -A && git commit -m "feat: ..." al terminar cada fase
NO trabajar en los mismos archivos en paralelo sin commitear primero

## NOTEBOOKLM
Excel para Constructores → https://notebooklm.google.com/notebook/0f591ead-7305-4644-9b7e-2cfdd2ecc55f
Estudios MVP → https://notebooklm.google.com/notebook/78de744d-9484-4e35-a847-59e43d7678f9

## ERRORES A EVITAR (ya ocurrieron)
- NUNCA dejar null bytes en archivos (usar Python para escribir archivos grandes)
- NUNCA crear middleware.ts Y proxy.ts al mismo tiempo
- NUNCA usar bg-white/text-engineering-navy en dashboard oscuro
- SIEMPRE cerrar todos los tags JSX antes de guardar
- PDF cast: (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140

---

## SRS — SOFTWARE REQUIREMENTS SPECIFICATION (ObraPro Chile)
Actualizado: 2026-06-01 | Fuente: Auditoría técnica + normativa chilena

### PILAR 1 — INSTALACIONES (Motores Normativos)

**Módulo Eléctrico (RIC N°1–N°18)**
- I mono = P / (220 × FP) | I tri = P / (√3 × 380 × FP)
- Regla de oro: Ib ≤ In ≤ Iz_corregida (bloqueo si no cumple)
- Diferencial: máx 3 circuitos por interruptor diferencial, corte omnipolar si >3
- ΔV alimentador ≤ 3% | ΔV total (alim + terminal) ≤ 5%
- Ocupación ducto: ≤33% si ≥3 conductores, ≤50% si 1 conductor (área real π×d²/4)
- Materialidad: en "lugar de reunión de personas" → ocultar THHN, obligar H07Z1-K/RZ1-K
- Conductor PE: si fase ≤16mm² → PE=fase | 25-35mm² → PE=16mm² | >35mm² → PE=fase/2
- Sección mínima: 1.5mm² alumbrado, 2.5mm² enchufes (RIC N°4 Art. 4.1.3)
- FD por tramos RIC N°4 Tabla A: primeros 1kW→100%, 1-3kW→80%, 3-5kW→60%, 5-10kW→40%, >10kW→30%
- Resistividad unificada: ρ₂₀=0.01786 Ω·mm²/m | ρ₇₀=0.02134 Ω·mm²/m (IEC 60228)

**Módulo Gas (DS N°66 + DS N°20)**
- Pérdidas en cascada nodo a nodo descontando potencia al dejar cada artefacto
- Límite acumulado: ≤150 Pa GLP | ≤120 Pa Gas Natural (desde cilindro a artefacto más desfavorable)
- Batería cilindros: cruzar temperatura cálculo comunal × razón vaporización → RoundUp(P_total / Razón_vapor)
- Ventilación artefactos Tipo A: si P≤16kW → V_mín=8m³ | si P>16kW → V_mín=(P-8)m³
- Área celosía: si ventilación directa y P>25kW → área=P×4 cm²

**Módulo Agua Potable (NCh 2485 + RIDAA)**
- QMP = 1.7391 × (ΣQI)^0.6891 (curva Hunter adaptada NCh 2485 — verificar coeficientes)
- Pérdida MAP: JMAP = 0.036 × (QMP/C)² | alerta si ≥5 mca
- Motor 1 (medidor ≤19mm): L_eq = L_real × 1.5
- Motor 2 (diámetros grandes): J_sing = ΣK × (V²/19.62) | Hazen-Williams para ≥100mm
- Regla tramos: 1 artefacto→QMP=QI | 2→QMP=ΣQI | ≥3→QMP=suma 2 mayores QI
- Velocidades: ≤2.0 m/s interior | ≤2.5 m/s exterior
- Presión mínima artefacto más desfavorable: 4 mca (red pública) | 7 mca (con bomba)

**Módulo Alcantarillado (RIDAA Anexos 5 y 6)**
- UEH por artefacto varía según Clase inmueble (Vivienda=1, Oficinas=2, Público=3)
- Colector 110mm al 3% → máx 780 UEH (bloqueo si supera)
- Cámara inspección: CRS = CRE − 2 a 4 cm (salto favorece escurrimiento)
- Convergencia cámaras: extraer CRE más baja de todos los tramos entrantes
- Fosa desengrasadora: V = 1.2 × Q_instalado | mín 200L cocinas pequeñas, 400L medianas
- Pozo absorción: interpolación lineal entre puntos del test de permeabilidad → L/m²/día

**Módulo Térmico (OGUC 4.1.10 + NCh 853)**
- Soluciones homogéneas: U = 1/(Rsi + ΣR_capas + Rse)
- Heterogéneas: U_ponderado = Σ(U_componente × fracción_área)
- Viento >10 km/h clima frío: Rse→0, Rsi=0.12
- Auditoría ventanas: premio/castigo % vidriado por orientación y zona térmica

### PILAR 2 — ECONOMÍA Y PRESUPUESTOS

**Cubicaciones (NCh 353)**
- Esponjamiento excavación: +20% | Compactación relleno: −15%
- Estribos: RoundUp(L_cubrir / separación) + 1 | Ganchos: +10cm × 2
- Mermas acero: cortes útiles por barra estándar (6m/12m) → reportar sobrante real
- Cerámicos: RoundUp(área / rendimiento_caja) + 5%–10% pérdida
- Albañilería: descontar vanos solo si área_vano < área_paño

**APU (NCh 1156)**
- Materiales: Precio_comercial / Rendimiento_formato
- MO: Sueldo_diario / Rendimiento_diario × (1 + 0.20 leyes sociales)
- Herramientas: Precio_compra × Factor (0.002 robustas | 0.04 fungibles)

**Presupuesto Maestro**
- Costo Directo = Σ(Cantidad × PU_APU)
- GG: 20%–30% | Imprevistos: 5% | Utilidad: alerta si <25%
- Cierre: Costo_neto × 1.19 (IVA)
- Semáforo: bloqueo rojo si presupuesto > capital_máximo_cliente

### PILAR 3 — ANÁLISIS E INGENIERÍA CONCEPTUAL
- Mecánica suelos: parámetros esponjamiento/compactación desde estudios geotécnicos
- Predimensionamiento estructural: cuantías acero + secciones preliminares para licitación

### PILAR 4 — PLATAFORMA SAAS
- BD Multitenant: catálogos inalterables (R conductor Cu, densidades gas, UEH, precios)
- Filtros adaptativos: selección cable → solo calibres compatibles con esa aislación
- Exportación normativa: documento limpio, filas vacías ocultas, cita artículos RIC/DS/NCh
- Semáforo normativo: Verde=cumple | Amarillo=revisar | Rojo=bloqueo
- OBRAPRO Academia: tooltips normativos contextuales en tiempo real
