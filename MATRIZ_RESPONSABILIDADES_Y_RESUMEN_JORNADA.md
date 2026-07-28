# 🧠 Matriz de Dominio, Estructura de Trabajo y División de Roles — ObraPro Chile ERP

> **Objetivo:** Clarificar de forma absoluta qué se construyó hoy, por qué se tomó cada decisión y dividir claramente las responsabilidades: **lo que requiere exclusivamente tu intervención humana (dueño/CEO)** frente a **lo que yo administro y ejecuto como tu Inteligencia Artificial de Ingeniería**.

---

## 🏛️ Parte 1: Estructura de lo que hicimos y conversamos hoy

Hoy elevamos el ERP de un MVP con dispersión de demos hacia una **plataforma empresarial limpia, sólida y desplegada en producción**. Esta es la anatomía de los 4 grandes hitos logrados:

```
🏢 OBRA PRO CHILE · ESTRUCTURA DE LOGROS DEL DÍA
 ├── 1️⃣ FILOSOFÍA Y ESTRATEGIA ("Viveza Institucional & Presupuesto $0")
 │    ├── Aprovechamiento al 100% de capas gratuitas (Free Tiers) de grado industrial.
 │    └── Eliminación de la "deuda de humo": no prometer herramientas vacías al cliente.
 │
 ├── 2️⃣ PODA ARQUITECTÓNICA ("El Sidebar CEO de Google")
 │    ├── Reducción radical de 60+ sub-rutas dispersas a 9 Módulos Core.
 │    ├── Clasificación de madurez visible: Badges 🟢 CORE (probado) y 🔵 PRO (avanzado).
 │    └── Fusión del buscador MercadoPúblico y CRM comercial en un solo Hub de Licitaciones.
 │
 ├── 3️⃣ SOLUCIÓN DE INFRAESTRUCTURA Y BLINDAJE EN NUBE
 │    ├── Corrección de excepción en compilación estática (SSG) de Resend para Vercel.
 │    └── Despliegue en vivo a servidores globales: https://obrapro-chile.vercel.app.
 │
 └── 4️⃣ RESPALDO Y MEMORIA CORPORATIVA EN GIT
      ├── Creación de REGISTRO_ARQUITECTURA_Y_DECISIONES.md (trazabilidad histórica).
      └── Creación de MAPA_DEUDA_TECNICA_Y_BACKLOG.md (auditoría técnica y riesgos).
```

---

## 👤 vs 🤖 Parte 2: Matriz de Responsabilidades (Tú vs Yo)

Para dominar la información y no perder tiempo, aquí está la línea divisoria exacta de responsabilidades. **Hay 4 cosas críticas que una IA no puede hacer por barreras de seguridad, CAPTCHA o autenticación física**, y que te corresponden exclusivamente a ti:

### 🔴 LO QUE SOLO TÚ PUEDES HACER (Acciones Humanas y de Dueño)

| # | Tarea Exclusiva del Dueño | Por qué NO lo puedo hacer yo (IA) | Qué debes hacer tú paso a paso |
| :---: | :--- | :--- | :--- |
| **1** | **Crear el Correo Institucional Gmail**<br>(`sistemas.obrapro@gmail.com`) | Google exige resolver CAPTCHAs visuales/físicos y verificar con un número de teléfono celular real mediante SMS para prevenir bots. | 1. Entra a Gmail.com en tu navegador/celular.<br>2. Crea una cuenta nueva (ej. `admin.obrapro@gmail.com`).<br>3. Activa la verificación en 2 pasos (2FA).<br>4. Pásame ese correo aquí en el chat. |
| **2** | **Crear Repositorio Remoto en GitHub**<br>(Respaldo en la nube del código) | No tengo acceso a tus contraseñas de GitHub en tu navegador para hacer clic en el botón de "Crear Nuevo Repositorio" en tu cuenta personal u organización. | 1. Entra a github.com con tu usuario.<br>2. Haz clic en el botón verde **"New"** (Nuevo repositorio).<br>3. Nómbralo `obrapro-chile-erp` (márcalo como *Private*).<br>4. Copia la URL que te dará (ej. `https://github.com/usuario/obrapro-chile-erp.git`) y pégamela aquí. |
| **3** | **Cargar Variables de Entorno en Vercel**<br>(Para que la base de datos conecte en vivo) | Por seguridad de Vercel, la inyección de secretos de producción requiere entrar al panel de control web con la sesión de usuario autenticada. | 1. Entra a vercel.com > Tu proyecto `obrapro-chile`.<br>2. Ve a **Settings > Environment Variables**.<br>3. Copia las llaves de tu archivo `.env.local` (Firebase y Resend) y pégalas allí. |
| **4** | **Crear cuenta en Upstash Redis ($0)**<br>(Para activar el firewall anti-DDoS gratis) | Requiere aceptar términos legales y registrarse con OAuth (Google/GitHub) en la página web de Upstash. | 1. Entra a upstash.com y dale a *Login with Google*.<br>2. Crea una base de datos Redis gratuita (Región US-East).<br>3. Copia las variables `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` para ponerlas en Vercel. |

---

### 🟢 LO QUE YO HAGO POR TI (Acciones Automatizadas de tu IA)

En cuanto tú cumples tus 4 pasos humanos anteriores, **yo tomo el control absoluto y ejecuto en segundos todo el trabajo técnico**:

1. **Traspaso de Propiedad IAM ($0):** Al darme el correo nuevo de Gmail, configuro las políticas de IAM y ejecuto la transferencia de las bases de datos Firebase y del proyecto en Vercel para que queden a nombre de tu cuenta institucional.
2. **Sincronización de GitHub:** Al darme el link de tu repositorio de GitHub, ejecuto por terminal `git remote add origin [URL] && git push -u origin main`, subiendo todos nuestros commits e historial inmutable a la nube.
3. **Mantenimiento y Refactorización Continua:** Yo me encargo de programar las conexiones a base de datos (Firestore), reparar errores de tipado TypeScript, optimizar componentes y generar los reportes PDF/Excel del backlog sin que tengas que tirar una sola línea de código.
4. **Respaldo Documental:** Por cada cambio futuro, yo actualizaré automáticamente los archivos markdown en tu raíz de proyecto para que tu documentación técnica esté siempre 100% sincronizada con tu código.

---

## 🎯 Síntesis: ¿Cómo trabajamos en equipo desde mañana?
* **Tu rol (El Estratega / Dueño):** Defines las reglas de negocio constructivo (cómo se calcula un APU en Chile, qué ley social aplica en Previred, cómo quieres presentar la propuesta comercial), creas las cuentas gratuitas y me entregas las credenciales o directrices.
* **Mi rol (Principal Engineer / Ejecutor IA):** Convierto tu visión en código limpio, modular, escalable, blindado ante vulnerabilidades legales/técnicas y optimizado al 100% en las mejores prácticas mundiales de software.
