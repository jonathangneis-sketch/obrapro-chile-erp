# Estudios MVP — Repositorio Central v2

Este es el repositorio central del proyecto **Estudios MVP**, una plataforma web de alto rendimiento diseñada para estudiantes y profesionales de ingeniería en Chile. Integra un gestor de proyectos de construcción, módulos de cubicación, editores de Análisis de Precios Unitarios (APU), motores de cálculo deterministas bajo normas chilenas (eléctrico RIC, hidráulico RIDDA, térmico OGUC) y un tutor inteligente con Inteligencia Artificial.

---

## 🛠️ Stack Tecnológico

El proyecto está construido con las tecnologías web y de ingeniería más modernas:

*   **Core**: [Next.js 16 (App Router)](https://nextjs.org/) & [React 19](https://react.dev/)
*   **Lenguaje**: [TypeScript](https://www.typescriptlang.org/) (Strict Mode)
*   **Estilos**: [Tailwind CSS v4](https://tailwindcss.com/)
*   **Base de Datos y Autenticación**: [Firebase 10](https://firebase.google.com/) (Firestore, Auth, Storage)
*   **Validación de Esquemas**: [Zod](https://zod.dev/)
*   **Animaciones**: [Framer Motion](https://www.framer.com/motion/)
*   **Librerías Gráficas y PDFs**: [jsPDF](https://github.com/parallax/jsPDF), [jsPDF-AutoTable](https://github.com/simonbengtsson/jspdf-autotable), [SheetJS (XLSX)](https://sheetjs.com/)
*   **Motor de IA**: [Vercel AI SDK](https://sdk.vercel.ai/) & Google Gemini Pro

---

## 🚀 Requisitos Previos

Asegúrate de tener instalados los siguientes componentes en tu sistema local:

*   **Node.js**: LTS (versión 20.x o superior recomendada)
*   **npm**: 10.x o superior
*   **Firebase Account**: Con un proyecto activo de Firestore y Storage configurados.

---

## ⚙️ Configuración del Entorno (`.env.local`)

Para ejecutar la aplicación localmente, debes crear un archivo `.env.local` en la raíz del proyecto con las variables de configuración correspondientes a tu instancia de Firebase y tu clave de Gemini:

```env
# Firebase Configuration
NEXT_PUBLIC_FIREBASE_API_KEY="tu-api-key-aqui"
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN="tu-auth-domain-aqui"
NEXT_PUBLIC_FIREBASE_PROJECT_ID="tu-project-id-aqui"
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET="tu-storage-bucket-aqui"
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID="tu-sender-id-aqui"
NEXT_PUBLIC_FIREBASE_APP_ID="tu-app-id-aqui"

# Gemini AI API Key
GEMINI_API_KEY="tu-api-key-de-gemini-aqui"
```

---

## 💻 Ejecución Local

Sigue estos pasos para levantar el entorno de desarrollo:

1.  **Clonar el repositorio** y posicionarse en la carpeta raíz:
    ```bash
    cd "Estudios MVP"
    ```

2.  **Instalar dependencias**:
    ```bash
    npm install
    ```

3.  **Iniciar el Servidor de Desarrollo**:
    ```bash
    npm run dev
    ```
    La aplicación estará disponible en [http://localhost:3000](http://localhost:3000).

4.  **Ejecutar Análisis Estático (TS)**:
    ```bash
    npx tsc --noEmit
    ```

---

## 📁 Estructura del Código Fuente

El código se organiza bajo el directorio `src/`:

```
src/
├── api/          # Rutas API de Next.js (AI proxies)
├── app/          # Páginas y ruteo principal (App Router)
├── components/   # Componentes UI (Generales y de Especialidades)
├── contexts/     # Contexto de Autenticación de Firebase
├── data/         # Mock data y descriptores académicos (Malla Inacap)
├── lib/          # Motores deterministas, servicios y utilidades
│   ├── ai/       # Motores de IA y prompts RAG
│   ├── engines/  # Motores deterministas de cálculo de ingeniería
│   └── services/ # Servicios de exportación (PDF, Excel, AI proxy)
└── types/        # Definición centralizada de tipos TS y Zod
```
