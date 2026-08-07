# 🧭 Mapa General del Sistema, Deuda Técnica y Hoja de Ruta Crítica — ObraPro Chile ERP

> **Objetivo:** Poner sobre la mesa con honestidad brutal y visión de Principal Engineer el estado real del software al día de hoy. Qué está listo y probado, dónde hay riesgos invisibles, qué está vacío o en modo demostración, y cuál es el plan de acción inmediato para garantizar cero problemas en producción.

---

## 🚨 1. Puntos Críticos e Infraestructura (Atención Inmediata)

Estos son los temas de infraestructura y seguridad que requieren acción o vigilancia prioritaria:

| Ítem / Componente | Estado Actual | Riesgo / Consecuencia si no se atiende | Acción Requerida / Solución |
| :--- | :--- | :--- | :--- |
| **1. Variables de Entorno en Vercel** | ⚠️ PENDIENTE EN NUBE | Si las credenciales no están cargadas en el panel de Vercel, el software desplegado fallará al conectar a Firestore o enviar correos en producción. | Cargar `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` y `RESEND_API_KEY` en *Vercel Project Settings > Environment Variables*. |
| **2. Rate Limiter (Upstash Redis)** | ⚠️ USANDO MEMORIA LOCAL | En el log de compilación Vercel avisa que al no tener Redis, usa `InMemory`. En Vercel (servidores serverless multi-instancia), la memoria se reinicia en cada ejecución. El límite de peticiones contra ataques DDoS o fuerza bruta no se compartirá entre instancias. | Crear cuenta gratuita en **Upstash Redis** (Costo $0 - Free Tier), obtener la URL/Token y cargarlos en las variables de entorno de Vercel. |
| **3. Respaldo en GitHub Remoto** | ⚠️ SOLO EN GIT LOCAL | El código está 100% versionado y asegurado en el disco duro local, pero aún no se ha empujado a un repositorio remoto en la nube de GitHub. Si el equipo local sufre un daño físico, el historial de código no está respaldado en la nube. | Crear un repositorio privado en GitHub.com (ej. `obrapro-chile-erp`) y ejecutar `git remote add origin ... && git push -u origin main`. |
| **4. Cuenta Institucional de Servicio ($0)** | ⏳ EN ESPERA DE CREACIÓN | La propiedad de Firebase y Vercel sigue vinculada al correo personal actual (`jonathangneis`). | En cuanto crees la cuenta `admin.obrapro@gmail.com` con 2FA, traspasamos los roles de IAM de Firebase y el proyecto de Vercel para independizar la infraestructura. |

---

## 📊 2. Auditoría Módulo por Módulo: ¿Qué está sólido y qué necesita backend?

Tras la poda ejecutiva ("Sidebar CEO de Google"), nuestro ERP opera con **9 Módulos Principales**. Aquí está la radiografía técnica exacta de cada uno:

### 🟢 1. Portafolio de Proyectos (`/dashboard/proyectos`) — **ESTADO: SÓLIDO (CORE)**
* **Lo que está listo:** Creación, edición, eliminación y listado de obras. Conectado en tiempo real a la colección `projects` de Firestore. Seguridad de inquilinos (Tenant ID) implementada.
* **Qué le falta / Deuda Técnica:** 
  * *Sincronización Offline:* Implementar caché de persistencia local en IndexedDB para cuando el residente de obra pierda señal de internet en terreno.
  * *Validación Presupuestaria:* Conectar las alertas de sobrecosto en tiempo real contra los gastos financieros reales.

### 🔵 2. Licitaciones y Estudios (`/dashboard/licitacion`) — **ESTADO: PRO (SCRAPING + KANBAN)**
* **Lo que está listo:** Hub unificado con tablero Kanban de seguimiento y pestaña integrada de búsqueda en MercadoPúblico (`?tab=mercadopublico`).
* **Qué le falta / Deuda Técnica:** 
  * *Resiliencia de Scraping API:* Actualmente el buscador de MercadoPúblico utiliza un endpoint de scraping con fallback local cuando el ticket oficial o la API del gobierno falla o responde lento. Se debe implementar reintentos exponenciales (exponential backoff) y guardado automático de licitaciones de interés hacia Firestore.

### 🟢 3. Bases de Datos APU (`/dashboard/apus`) — **ESTADO: CORE (COMPOSITOR TÉCNICO)**
* **Lo que está listo:** Estructura de Análisis de Precios Unitarios (Materiales, Mano de Obra, Equipos, Leyes Sociales chilenas).
* **Qué le falta / Deuda Técnica:** 
  * *Persistencia de Catálogos:* Actualmente muchos ítems predeterminados cargan desde estructuras estáticas o memoria local. Se debe crear un repositorio en Firestore para que cada constructora guarde y personalice su propia biblioteca madre de APUs.
  * *Exportación:* Falta el generador de reportes en PDF/Excel con formato oficial del MOP/MINVU para presentar en propuestas técnicas.

### 🟢 4. Capital Humano / RRHH (`/dashboard/rrhh`) — **ESTADO: CORE (NORMATIVA CHILENA)**
* **Lo que está listo:** Fichas de trabajadores, control de asistencia en terreno (`marca-asistencia`), cálculo de leyes sociales (Previred) y gestión de finiquitos.
* **Qué le falta / Deuda Técnica:** 
  * *Generación de PDF en el Cliente:* Implementar la librería de renderizado de liquidaciones de sueldo e impresión de contratos con firma digital/electrónica simple.
  * *Actualización de Indicadores:* Conectar una tarea cron o API externa (ej. mindicador.cl) para actualizar automáticamente la UF, UTM y topes imponibles de Previred sin intervención manual.

### 🔵 5. Finanzas y Tesorería (`/dashboard/finanzas`) — **ESTADO: PRO (HUB EJECUTIVO)**
* **Lo que está listo:** Interfaz de control de flujo de caja, facturación e indicadores financieros de la constructora.
* **Qué le falta / Deuda Técnica (El mayor vacío actual):** 
  * *Conexión DTE (SII):* Actualmente opera como panel visual sin validación electrónica de facturas XML del Servicio de Impuestos Internos. Para ser un ERP financiero completo (Fase 2), se requerirá conectar con una API de facturación electrónica (ej. LibreDTE, SimpleAPI o Haulmer) o permitir la carga e ingestión manual de archivos XML de compras/ventas.
  * *Conciliación Bancaria:* Implementar importación de cartolas bancarias en CSV para cruzar contra gastos de obra.

### 🔵 6. Legal y Permisos DOM (`/dashboard/legal`) — **ESTADO: PRO (CONTROL NORMATIVO)**
* **Lo que está listo:** Seguimiento de contratos, tramitación municipal (Dirección de Obras Municipales - DOM) y carpeta del Inspector Técnico de Obra (ITO).
* **Qué le falta / Deuda Técnica:** 
  * *Almacenamiento de Archivos (Firebase Storage):* Activar la subida de archivos adjuntos (escaneos de permisos de edificación, recepciones definitivas, pólizas de garantía) asociándolos al ID del proyecto en Firebase Storage.
  * *Motor de Alertas:* Notificaciones automáticas por correo (vía Resend) 30, 15 y 7 días antes de que venza una póliza de garantía o boleta bancaria.

### 🟢 7. Reportes y BI (`/dashboard/reportes`) — **ESTADO: CORE (DASHBOARD EJECUTIVO)**
* **Lo que está listo:** Indicadores clave de rendimiento (KPIs), avance físico vs financiero, Curva S constructiva.
* **Qué le falta / Deuda Técnica:** 
  * *Agregación Dinámica:* Reemplazar los cálculos de promedio estático por consultas de agregación reales en Firestore que sumen los avances diarios reportados desde la app de terreno en tiempo real.

### 🟢 8. Asistente IA y Biblioteca (`/dashboard/ia`) — **ESTADO: CORE (IA INTEGRADA)**
* **Lo que está listo:** Interfaz de consultoría constructiva, biblioteca técnica normativa (NCh, OGUC) y asistente inteligente.
* **Qué le falta / Deuda Técnica:** 
  * *Control de Costos IA:* Implementar un límite de tokens por organización y mes para evitar que un uso intensivo del chat dispare la facturación en la API de Google Gemini / OpenAI.

### ⚙️ 9. Configuración y Perfil de Empresa (`/dashboard/configuracion` y `/dashboard/empresa`) — **ESTADO: CORE**
* **Lo que está listo:** Configuración del sistema, datos fiscales (RUT, Razón Social) y envío de invitaciones por correo vía Resend.
* **Qué le falta / Deuda Técnica:** 
  * *Gestión de Roles Avanzada:* Refinar la revocación de accesos en tiempo real para usuarios despedidos o desvinculados de la constructora.

---

## 🎯 3. Plan de Acción Recomendado (El Orden Lógico de Ejecución)

Para no dispersar esfuerzos y mantener el software 100% blindado, sugiero abordar el trabajo en las siguientes **3 Olas de Ingeniería**:

### 🌊 Ola 1: Blindaje de Producción (Hoy / Inmediato - 24 horas)
1. Confirmar la publicación en vivo de Vercel y verificar que las variables de entorno estén cargadas.
2. Crear repositorio en GitHub y subir todo el historial de Git para eliminar el riesgo de pérdida local.
3. Crear cuenta gratuita en Upstash Redis para eliminar el aviso de Rate Limiting en memoria.

### 🌊 Ola 2: Profundización de Datos en Módulos Core (Siguientes 1-2 semanas)
1. Conectar la persistencia de catálogos APU en Firestore.
2. Implementar generación y descarga de PDFs para Liquidaciones de Sueldo (RRHH) y Presupuestos (APU).
3. Activar la subida de documentos escaneados a Firebase Storage para el módulo Legal y Permisos DOM.

### 🌊 Ola 3: Integraciones Industriales Externas (Fase 2 - Expansión)
1. Integración de ingesta XML / DTE para el módulo de Finanzas y Tesorería (SII).
2. Automatización de scraping normativo en MercadoPúblico con alertas tempranas.
3. Conexión de indicadores económicos chilenos (UF/UTM) en tiempo real.
