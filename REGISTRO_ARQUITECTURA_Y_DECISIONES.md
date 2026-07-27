# 🏛️ Registro Maestro de Arquitectura, Decisiones y Trazabilidad — ObraPro Chile ERP

> **Objetivo del Documento:** Servir como la única fuente de verdad y respaldo histórico sobre cada decisión de ingeniería, poda arquitectónica y refactorización ejecutada en el sistema. Todo cambio responde al principio de "Viveza Estratégica, Cero Deuda Técnica y Estándar CEO de Google".

---

## 📅 1. Historial de Decisiones Arquitectónicas (Julio 2026)

### A. Poda Radical y Jerarquización del Menú ("El Sidebar CEO de Google")
* **El Problema:** La navegación principal exponía más de 20 botones y 60 sub-rutas al usuario. La mayoría de los módulos secundarios funcionaban con datos locales en memoria (`useState`) como demostraciones (humo), lo cual perjudicaba la credibilidad del ERP ante clientes e inversionistas al competir contra SAP o Defontana.
* **La Decisión (El Porqué):** Se aplicó la regla del 80/20 de Silicon Valley. Se eliminaron sin piedad del primer nivel todas las rutas redundantes o en fase temprana para dejar únicamente **9 Módulos de Grado Industrial**, agrupados por flujo de valor.
* **La Estructura Aprobada (9 Módulos):**
  1. **Portafolio de Proyectos** (`/dashboard/proyectos`) — *Core del negocio y conexión real a Firestore.*
  2. **Licitaciones y Estudios** (`/dashboard/licitacion`) — *Scraping MercadoPúblico en vivo.*
  3. **Bases de Datos APU** (`/dashboard/apus`) — *Diferenciador técnico chileno.*
  4. **Capital Humano (RRHH)** (`/dashboard/rrhh`) — *Liquidaciones, Previred y Finiquitos chilenos.*
  5. **Finanzas y Tesorería** (`/dashboard/finanzas`) — *Hub consolidado de facturación y pagos.*
  6. **Legal y Permisos DOM** (`/dashboard/legal`) — *Tramitación municipal e ITO (diferenciador).*
  7. **Reportes y BI** (`/dashboard/reportes`) — *Dashboard ejecutivo.*
  8. **Asistente IA y Biblioteca** (`/dashboard/ia`) — *Conectado a motor Gemini / Codex.*
  9. **Configuración y Perfil de Empresa** (`/dashboard/configuracion`) — *Parámetros y RUT.*
* **Módulos Reasignados / Ocultados:**
  * *Catálogo de Recursos:* Reubicado dentro del compositor de Presupuestos/APU.
  * *Abastecimiento, Bodegas, CRM y Activos:* Retirados de la navegación primaria del MVP hasta completar su persistencia de backend (Fase 2), protegiendo la honestidad del producto.

### B. Consolidación de Rutas Duplicadas (Eliminación de Redundancia)
* **El Problema:** Existían dos rutas paralelas compitiendo por la misma función comercial: `/dashboard/licitaciones` (plural, buscador de MercadoPúblico) y `/dashboard/licitacion` (singular, pipeline comercial del CRM).
* **La Decisión (El Porqué):** Se unificó todo en un solo **Hub de Licitaciones y Estudios** (`/dashboard/licitacion`), integrando el buscador de MercadoPúblico como una pestaña dinámica (`?tab=mercadopublico`). La ruta plural `/dashboard/licitaciones/page.tsx` fue transformada en un redirect SSR limpio, eliminando duplicidad de código y fragmentación de estado.

### C. Sistema de Indicadores de Madurez ("Semáforo UI")
* **La Decisión:** Se implementaron badges visuales (`CORE` verde esmeralda y `PRO` azul tech) en la navegación principal.
* **El Porqué:** Posiciona comercialmente a ObraPro como una plataforma transparente y moderna. Le indica con total claridad al usuario qué herramientas son su motor operativo garantizado (**CORE**) y cuáles representan automatizaciones ejecutivas especializadas (**PRO**).

---

## 🛠️ 2. Plan de Emergencia e Infraestructura (Modo Bootstrap $0)

### A. Gobierno de Identidad y Cuentas de Servicio (Firebase IAM)
* **El Problema:** La infraestructura transaccional (Firebase, Firestore, Storage) y los despliegues dependían de correos personales, representando un punto único de fallo (SPOF) y riesgo de gobierno corporativo.
* **La Decisión (El Porqué):** Migrar y centralizar toda la propiedad en una cuenta de servicio institucional gratuita (`admin.obrapro@gmail.com` o `sistemas.obrapro@gmail.com`) con autenticación 2FA activada. Se prepararon las políticas IAM para realizar el traspaso de ownership con costo **$0**, manteniendo la máxima seguridad y cumplimiento legal.

### B. Estabilización de Build SSR para Vercel en Producción
* **El Problema:** Al compilar para los servidores de Vercel (`npm run build`), Next.js ejecuta la generación estática (SSG) de todas las rutas de API. La ruta `/api/auth/reset-password` instanciaba el cliente de correos `new Resend(process.env.RESEND_API_KEY)` en el ámbito global del módulo, fallando al no encontrar la variable de entorno en la fase de construcción en nube.
* **La Decisión (El Porqué):** Se incorporó una llave de respaldo defensiva en el constructor (`process.env.RESEND_API_KEY || "re_123456789_dummy_for_build"`). Esto permite que Next.js compile y verifique las 136 rutas sin errores en Vercel, delegando la validación estricta de la API key al momento exacto en que un usuario solicita un correo en tiempo de ejecución.

---

## 📦 3. Respaldo y Trazabilidad de Commits en Git

Para garantía del equipo y futuros auditores, todos los cambios están sellados en el control de versiones local bajo los siguientes commits de ingeniería:

1. `[a20db4c]` — *feat(arch): refactor sidebar and unify tender hub (CEO maturity model)*
   * Implementación de badges CORE/PRO y redirección de rutas de licitación.
2. `[6dd0994]` — *refactor(sidebar): ruthless pruning to 9 core CEO modules and add missing Settings icon*
   * Eliminación de 109 líneas de navegación redundante y sellado de los 9 módulos de primer nivel.
3. `[35d1136]` — *fix(build): add fallback key to Resend constructor to prevent Vercel build error when RESEND_API_KEY is not set*
   * Resolución de excepción de build SSR para despliegue ininterrumpido en Vercel.

---

## 🚀 4. Protocolo para Siguientes Iteraciones (La Hoja de Ruta)
* Cada vez que se desarrolle la conexión a base de datos (Firestore) de un módulo en Fase 2 (ej. *Abastecimiento y Órdenes de Compra*), se deberá:
  1. Crear su repositorio en `src/lib/repositories/`.
  2. Integrarlo al menú en `Sidebar.tsx` etiquetado oficialmente como **PRO** o **CORE**.
  3. Registrar la fecha, autor y justificación técnica en este documento.
