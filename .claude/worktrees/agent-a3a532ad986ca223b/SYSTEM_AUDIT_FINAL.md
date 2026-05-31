# MANIFIESTO DE AUDITORÍA TÉCNICA Y OPTIMIZACIÓN — ESTUDIOS MVP

Este documento constituye el Manifiesto Técnico de Auditoría, Estructura y Flujo de Datos del proyecto **Estudios MVP**, desarrollado bajo estándares de ingeniería de software profesional (TypeScript Strict, ISO 19650 BIM y Normativas Técnicas Chilenas).

---

## 1. Árbol de Directorios Actualizado (Directory Tree)

A continuación se detalla la arquitectura de archivos del proyecto dentro del directorio `/src`:

```
src/
├── app/                                 # Enrutamiento Next.js (App Router)
│   ├── (dashboard)/                     # Grupos de rutas protegidos
│   ├── api/                             # Endpoints de API y Backend Bridges
│   │   ├── ai/
│   │   │   ├── chat/
│   │   │   │   └── route.ts             # Proxy para API Groq (Llama 3 8B)
│   │   │   └── route.ts                 # Proxy para API Gemini (1.5 Flash)
│   │   └── engineering/                 # Endpoints de cálculo adicionales
│   ├── dashboard/                       # Panel de control de proyectos
│   │   ├── academia/
│   │   │   └── [asignaturaId]/
│   │   │       └── [unidadId]/
│   │   │           └── page.tsx         # Cabina de Aprendizaje y Simulador
│   │   ├── estudio/                     # Módulo de cubicaciones y PlanBIM
│   │   ├── normativas/                  # Repositorio legal (RIC, RIDDA)
│   │   └── proyectos/                   # Gestión técnica e hidráulica
│   │       ├── [id]/
│   │       │   ├── especialidades/
│   │       │   │   ├── electrico/       # Cuadro de cargas (RIC)
│   │       │   │   └── sanitario/       # QMP y Diámetros (RIDDA)
│   │       │   └── presupuesto/         # Editor APU y Cascada Financiera
│   │       └── nuevo/                   # Creación de proyectos
│   ├── layout.tsx                       # Layout global y proveedores
│   ├── page.tsx                         # Pantalla de acceso / login
│   └── globals.css                      # Estilos globales y Tailwind CSS
├── components/                          # Componentes reutilizables
│   ├── engineering/                     # Componentes técnicos específicos
│   ├── ui/                              # Elementos atómicos de UI (InfoTooltip, etc.)
│   └── kernel/                          # Componentes base y de telemetría
├── contexts/                            # Contextos de React
│   └── AuthContext.tsx                  # Estado de sesión y autenticación
├── data/                                # Bases de datos locales estáticas
│   └── mallaInacap.ts                   # Datos de asignaturas y créditos
├── lib/                                 # Lógica de negocio y motores
│   ├── data/
│   │   └── ondacDB.ts                   # Base de datos maestra referencial APU
│   ├── engines/                         # Motores de cálculo determinísticos
│   │   ├── CalculationEngine.ts         # Core de APU y presupuestos
│   │   ├── ResourceMaster.ts            # Normalización y precios históricos
│   │   ├── academy.ts                   # Estadísticas de avance académico
│   │   ├── electric.ts                  # Cálculos de caída de tensión RIC
│   │   ├── estimations.ts               # Cubicaciones desde IFC (PlanBIM)
│   │   ├── gas.ts                       # Auditoría de gas TC6 SEC
│   │   ├── hydraulic.ts                 # Caudales y arranques RIDDA
│   │   ├── project.ts                   # Control de proyectos e hitos
│   │   └── thermal.ts                   # Transmitancia térmica muros/techos OGUC
│   ├── services/                        # Capa de infraestructura y Firebase
│   │   ├── aiService.ts                 # Cliente de Inteligencia Artificial
│   │   ├── pdfService.ts                # Generador de reportes PDF (jsPDF)
│   │   ├── presupuestoService.ts        # Persistencia en Firebase Firestore
│   │   └── SnapshotService.ts           # Snapshots inmutables de versiones
│   └── firebase.ts                      # Configuración del SDK de Firebase
├── styles/                              # Archivos adicionales de CSS
└── types/                               # Contratos de tipos y definiciones TS
    ├── bim.ts                           # Esquemas Zod y tipos PlanBIM
    └── presupuestos.ts                  # Interfaces APU, Cubicaciones y Presupuestos
```

---

## 2. Flujo de Datos Técnico

### A. Gestión de APU y Persistencia Local
El Análisis de Precios Unitarios (APU) opera mediante una arquitectura reactiva que enlaza la memoria del cliente, el almacenamiento local (`localStorage`) y la base de datos distribuida (Firestore):
1. **Selección y Carga**: Desde el Editor de Presupuestos, el usuario busca insumos de la base de datos maestra (`insumosDB` en `ondacDB.ts`).
2. **Cálculo Reactivo**: Cuando un insumo se agrega a una partida o se modifica su cantidad, el motor reactivo (`useMemo` en `presupuesto/page.tsx`) ejecuta la fórmula determinística del Costo Directo:
   $$\text{Costo Directo Fila} = (\text{Precio Base} \times \text{Cantidad}) + \text{Recargo}$$
3. **Propagación Financiera**: El Costo Directo consolidado alimenta la cascada financiera para computar los Gastos Generales (15%), la Utilidad (10%), el Subtotal Neto y el Impuesto al Valor Agregado (IVA 19%).
4. **Respaldo e Historial**:
   - Para evitar pérdida de datos por fallos de red, el estado modificado se guarda inmediatamente en `localStorage` bajo la llave `project_data_[projectId]`.
   - Al guardar de manera definitiva, `presupuestoService.savePresupuesto` realiza una escritura por lotes (`writeBatch`) en Firebase Firestore, registrando el presupuesto actualizado en la colección `presupuestos`, tomando un snapshot inmutable del histórico en `presupuestos_historial` y guardando el log con firma criptográfica (SHA-256) en `audit_logs`.

### B. Funcionamiento del Docente IA Serverless (Proxy RAG)
La cabina de aprendizaje interactiva utiliza un proxy en el servidor para interactuar con los LLMs de manera segura y eficiente:
1. **Protección de Credenciales**: El cliente nunca interactúa directamente con los servidores de OpenAI, Groq o Google Generative AI para proteger las API Keys del entorno.
2. **Contextualización Semántica (RAG local)**: Al enviar una consulta en la ruta de academia, el servicio adjunta automáticamente un compendio de contexto normativo extraído del Repositorio Bibliográfico (ej: Pliegos Técnicos RIC o RIDDA).
3. **Petición del Servidor**:
   - `src/app/api/ai/route.ts` recibe la petición, inicializa el SDK de Gemini (`GoogleGenerativeAI`) con la clave privada del servidor y procesa el prompt estructurado para garantizar que las respuestas sigan las normas de ingeniería chilenas.
   - `src/app/api/ai/chat/route.ts` actúa como puente alternativo hacia la API de Groq (Llama 3 8B) para la interacción conversacional fluida de la cabina.
4. **Inferencia y Respuestas**: El modelo devuelve la respuesta técnica citando artículos legales específicos, la cual es renderizada de forma limpia en el chat interactivo.

---

## 3. Bitácora de Optimización y Refactorización de Tipos

Durante la auditoría global, se aplicaron las siguientes mejoras quirúrgicas en la lógica del sistema:

| Archivo / Componente | Optimización Aplicada | Razón Técnica |
| :--- | :--- | :--- |
| **`CalculationEngine.ts`** | Limpieza de importaciones no usadas e ignorado de variable `userId` con prefijo `_userId`. | Eliminar código muerto del compilador y cumplir reglas de ESLint `@typescript-eslint/no-unused-vars`. |
| **`ResourceMaster.ts`** | Eliminación del import no utilizado `PriceRecord`. | Reducción de dependencias muertas. |
| **`academy.ts`** | Eliminación de `Asignatura` importado sin uso y prefijo en parámetro `_progress`. | Limpieza de lints técnicos. |
| **`electric.ts`** | Cambio de declaración `let suggestedBreaker` a `const`. | Cumplir con la regla de buenas prácticas `prefer-const`. |
| **`estimations.ts`** | Creación del contrato `IFCGeometryParameters` y eliminación de la declaración de tipo `any`. | Incrementar robustez en el tipado de cubicaciones bajo PlanBIM Chile. |
| **`project.ts`** | Sustitución de `Record<string, any>` por `Record<string, unknown>` en metadatos. | Eliminar el uso de tipos desestructurados inseguros en la base de datos del proyecto. |
| **`thermal.ts`** | Eliminación del comentario de compilación redundante `// @ts-ignore`. | La comprobación del compilador es nativamente segura mediante el casting estricto del índice. |
| **`presupuestoService.ts`** | Eliminación de imports sin uso y sustitución de firma `any` en `getProjects()`. | Limpieza de importaciones y tipado coherente de promesas Firestore. |
| **`SnapshotService.ts`** | Reemplazo de propiedad `data: any` por `data: unknown`. | Garantizar la inmutabilidad de los snapshots sin degradar la precisión del dominio. |
| **`aiService.ts`** | Eliminación del tipado explícito `any` en la cláusula `catch (error)`. | Adecuarse a los estándares modernos de TypeScript (donde los errores capturados son `unknown`). |
| **`pdfService.ts`** | Refactorización de firmas, eliminación de `@ts-ignore` y uso de aserciones seguras (`doc as unknown as ...`). | Evitar el escape del sistema de tipos al interactuar con las propiedades extendidas del plugin autoTable de jsPDF. |
| **Rutas API y Landing** | Corrección de excepciones `catch (error: any)` por `catch (error)` y uso de protectores de tipo (`instanceof Error`). | Asegurar el manejo estricto de excepciones de infraestructura en producción. |

---

## 4. Conclusión de Calidad
El ecosistema de código de **Estudios MVP** se encuentra actualmente en estado **Green Build**, habiendo superado con éxito la comprobación estricta de compilación (`Exit Code: 0`) y habiendo reducido significativamente la deuda técnica asociada a importaciones muertas y tipado débil. La lógica financiera APU e hidráulica es determinista y segura para producción.
