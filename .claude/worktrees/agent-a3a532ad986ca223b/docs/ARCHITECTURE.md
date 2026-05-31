# Arquitectura del Sistema — Estudios MVP

Este documento detalla la estructura arquitectónica, el flujo de datos y el mapa de módulos del proyecto **Estudios MVP**.

---

## 🗺️ Mapa de Módulos (Directorio `src/`)

```mermaid
graph TD
    subgraph Client Layer (Vistas)
        L[Login / Home] --> D[Dashboard Layout]
        D --> P[Portafolio Proyectos]
        D --> PN[Nuevo Proyecto]
        D --> PD[Detalle Proyecto]
        D --> PDB[Presupuesto / Costos]
        D --> M[Malla Académica]
        D --> AD[Detalle Asignatura / Tutor]
        D --> H[Herramientas Hub]
        D --> HR[RIDDA Hidráulico UI]
    end

    subgraph Component Layer (UI & Controllers)
        PD --> CC_ENG[CuadroCargasSEC - Engineering]
        PDB --> APU[APUEditor]
        PDB --> CUB[CubicacionSheet]
        PDB --> BT[BudgetTemplates]
        AD --> CT[CourseTutor]
        AD --> BD[Biblioteca/Uploads]
    end

    subgraph Service Layer (API & Helpers)
        APU & CUB --> PS[PresupuestoService]
        CC_ENG & HR --> PDF[PDFService]
        CT --> AIS[AIService]
        AIS --> Proxy[API Proxy /api/ai]
    end

    subgraph Business Logic (Engines)
        CC_ENG --> EE[ElectricalEngine]
        HR --> HE[HydraulicEngine]
        PD --> TE[ThermalEngine]
        PN --> PE[ProjectEngine]
    end

    subgraph Data & Infra Layer
        EE & HE & TE & PE --> T[Tipos & Schemas Zod]
        BD & P & APU --> FB[Firebase Auth / Firestore / Storage]
    end
```

---

## 🔄 Flujo de Datos Principal

### 1. Creación e Integridad de Activos (Proyectos)
1.  **Ingreso**: El usuario crea un nuevo proyecto en `/dashboard/proyectos/nuevo`.
2.  **Inicialización**: Se invoca a `ProjectEngine.create()` que genera un identificador único con prefijo `PRJ-` usando `uuidv4` e inicializa el modelo federado de datos.
3.  **Persistencia**: Se almacena en Firebase Firestore. Si el usuario está offline o navega como invitado, se persiste en `localStorage` con deduplicación automatizada.

### 2. Ciclo de Auditoría Técnica (Eléctrico & Hidráulico)
1.  **Input**: El componente interactivo (ej. `CuadroCargasSEC`) recolecta parámetros técnicos del circuito (sección, potencia, distancia, pliego).
2.  **Procesamiento Determinista**: Se inyectan los datos al motor de cálculo (`ElectricalEngine.audit()`). El motor aplica fórmulas físicas estándares de resistividad del cobre y caídas de tensión calculadas bajo el Reglamento RIC de la SEC Chile.
3.  **Auditoría**: Retorna un objeto `RICAuditResult` con el cumplimiento normativo (`isValid`), advertencias detalladas (`warnings`) y dimensionamientos sugeridos de protecciones y envolventes.
4.  **Presentación**: Los indicadores HUD de `BaseElements` renderizan el estado mediante micro-animaciones y barras de progreso reactivas.

### 3. Flujo RAG y Tutoría Inteligente
1.  **Consulta**: En `/dashboard/estudio/[asignatura]`, el usuario interactúa con `CourseTutor`.
2.  **Servicio**: `AIService` realiza una petición `POST` al proxy local `/api/ai`.
3.  **Servidor**: El endpoint `/api/ai` consulta con el motor RAG (`rag-engine.ts`) e inyecta contexto dinámico académico de la asignatura desde `MALLA_INACAP` y apuntes cargados en Firebase Storage.
4.  **Respuesta**: Se genera la respuesta estructurada usando el modelo Gemini Pro sin exponer llaves del lado del cliente.

---

## ⚙️ Descripción de Motores Deterministas (`src/lib/engines/`)

### 1. `ElectricalEngine` (Cálculo Eléctrico RIC SEC)
*   **Archivo**: [electric.ts](file:///c:/Users/jonat/OneDrive/Desktop/Estudios%20MVP/src/lib/engines/electric.ts)
*   **Función**: Evalúa secciones de conductores, caídas de tensión y dimensiona disyuntores termomagnéticos comerciales según los pliegos técnicos de la SEC.
*   **Fórmula Principal (Caída de Tensión)**:
    $$\Delta V_{mono} = \frac{2 \cdot L \cdot I \cdot \rho}{S}$$
    $$\Delta V_{tri} = \frac{\sqrt{3} \cdot L \cdot I \cdot \rho}{S}$$
    *(Donde $\rho$ es la resistividad del cobre $0.0178 \, \Omega\cdot\text{mm}^2/\text{m}$ y $S$ es la sección en $\text{mm}^2$).*

### 2. `HydraulicEngine` (Cálculo Hidráulico RIDDA)
*   **Archivo**: [hydraulic.ts](file:///c:/Users/jonat/OneDrive/Desktop/Estudios%20MVP/src/lib/engines/hydraulic.ts)
*   **Función**: Determina diámetros de tuberías y evalúa pérdidas de carga en tramos domiciliarios de agua potable según el MOP/SISS.
*   **Fórmula Principal (QMP)**:
    $$QMP = 1.7391 \cdot (\sum UCF)^{0.6891}$$

### 3. `ThermalEngine` (Cálculo Térmico OGUC)
*   **Archivo**: [thermal.ts](file:///c:/Users/jonat/OneDrive/Desktop/Estudios%20MVP/src/lib/engines/thermal.ts)
*   **Función**: Realiza auditorías de transmitancia térmica ($U$) multicapa para elementos de la envolvente edilicia según la zona climática chilena (MINVU).
*   **Fórmula Principal (Resistencia Térmica)**:
    $$R_T = R_{si} + \sum \frac{e_i}{\lambda_i} + R_{se}$$
    $$U = \frac{1}{R_T}$$
