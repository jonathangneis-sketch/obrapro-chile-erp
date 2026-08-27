# Arquitectura y Funcionamiento del Módulo "Ingeniería & Licitaciones" (OBRAPRO)

Este documento detalla el funcionamiento interno, el flujo de datos (E2E) y la arquitectura técnica del módulo que compite directamente con LicitaLAB, pero integrado nativamente al ERP.

## 1. El Flujo de Negocio (Business Flow)

El módulo está diseñado para la "Autopista de Datos", eliminando el doble ingreso de información:

1. **Captura (Radar):** El sistema consulta Mercado Público para encontrar oportunidades.
2. **Filtrado y Análisis (Pipeline):** El Ingeniero de Estudios revisa las oportunidades, descarga bases y las mueve por el Kanban (Prospecto → Bases Descargadas → Preguntas).
3. **Ingeniería (Cotizador APU):** Dentro del Drawer de la licitación, el ingeniero ingresa su Costo Directo. El sistema calcula automáticamente Gastos Generales, Utilidad, Imprevistos e IVA, emitiendo alertas de *Baja Temeraria* si el monto es riesgoso.
4. **Cumplimiento Legal (Carpeta Administrativa):** El sistema revisa que la empresa tenga sus papeles al día (F30-1, Patente, Vigencia). Si un papel está rojo, bloquea la postulación.
5. **Transacción de Adjudicación (E2E):** Cuando se gana la licitación, con un solo clic el sistema impacta la base de datos central: crea el `Proyecto` para los constructores y el `CentroCosto` para el contador.

---

## 2. Arquitectura Técnica (El Stack)

El módulo utiliza el poder de Next.js (App Router) y la nube de Google:

- **Frontend (`page.tsx`):** React interactivo con `framer-motion` para animaciones y `@hello-pangea/dnd` para el Kanban de arrastrar y soltar.
- **State Management (`useLicitacionesStore.ts`):** Zustand maneja el estado local del cliente, permitiendo filtros ultrarrápidos sin recargar la página.
- **Backend / Database (`actions/licitaciones.ts`):** Server Actions de Next.js que ejecutan código seguro de lado del servidor interactuando con Firestore a través del SDK de `firebase-admin`.

---

## 3. ¿Cómo funciona la conexión E2E? (Transacciones Atómicas)

Esta es la verdadera ventaja contra cualquier competencia. Cuando presionas **"Adjudicar y Crear Proyecto"**, ocurre lo siguiente en el servidor (`pasarAEjecucionE2E`):

```typescript
// Pseudocódigo del Backend
const batch = db.batch(); // Transacción Atómica de Google Cloud

// 1. Marca la licitación como ganada
batch.update(licitacionRef, { etapaLocal: "Adjudicado" });

// 2. Crea la "Cáscara" para el equipo de terreno
batch.set(proyectoRef, { nombre: licitacion.objeto, estado: "planificacion" });

// 3. Crea la billetera para Finanzas
batch.set(centroCostoRef, { nombre: licitacion.objeto, presupuesto: licitacion.monto });

await batch.commit(); // Si algo falla, NADA se guarda (Consistencia Total)
```

---

## 4. Conexión Real a Mercado Público (API ChileCompra)

Actualmente, el sistema está estructurado para conectarse a la API oficial (`https://api.mercadopublico.cl/servicios/v1/publico/licitaciones.json`).

### ¿Por qué requiere "Viveza Senior"?
La API de ChileCompra tiene limitaciones:
- Solo devuelve un listado básico (ID, Nombre, Fecha). 
- Para obtener los montos exactos y los textos de los anexos (Bases), hay que hacer **llamadas adicionales (endpoints de detalle)** por cada ID encontrado, lo cual es lento y gasta la cuota de la API.
- Requiere un `TICKET` (Token) válido en las variables de entorno (`MERCADO_PUBLICO_TICKET`).

### Nuestro Motor de Scraper / Sincronización
La función `sincronizarMercadoPublico()` en el servidor hace lo siguiente:
1. Llama al servicio de MP para obtener la lista del día.
2. Formatea los datos (Extrae región, tipo de contrato LR/LE/LP).
3. Inyecta la data en nuestra base de datos NoSQL (Firestore).
4. El Frontend (mediante `getLicitaciones`) "escucha" y pinta estos datos reales en pantalla.

> [!WARNING]
> **Limitante Técnica Actual:** Para que el "Auditor IA" extraiga automáticamente los textos de los PDFs y lea las resoluciones del portal de ChileCompra en tiempo real, se requiere implementar un *Cluster de Scraping* (Ej. Puppeteer en Google Cloud Run o usar APIs de extracción como Apify), ya que la API de ChileCompra no expone los PDFs limpios. Actualmente en tu código, esta fase de extracción profunda es un simulador que espera ser reemplazado por tu motor de scraping definitivo.

---

## 5. El Cotizador Inteligente

Es un componente puramente React (`CotizadorInteractivo`). No toca base de datos hasta que adjudicas. 
Utiliza variables pre-configuradas (GG=12%, Financiero=4%, Imprevistos=3%) parametrizables, y recalcula el "Valor Proforma Total" en tiempo real cada vez que el usuario mueve el slider de Utilidad.

## 6. Siguientes Pasos para Conexión "Al Mil Porciento"

Para que la extracción de datos sea 100% verídica sin mockups de "Baja Temeraria" o "Texto de Bases":
1. **Configurar Ticket MP:** Añadir `MERCADO_PUBLICO_TICKET="tu-codigo"` en el `.env.local`.
2. **Deep Fetch:** Modificar el CRON para que, por cada licitación que hace Match, haga un `fetch` al endpoint de *Detalle de Licitación* y descargue los ítems económicos reales y enlaces a PDFs.
3. **Integrar LangChain / LlamaIndex:** Tomar el PDF de Mercado Público, pasarlo por RAG y devolver el texto limpio al Drawer de Auditoría IA.
