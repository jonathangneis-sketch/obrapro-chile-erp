# Plan de Implementación: Deep Fetch y Modelo de Datos (Fase 1)

Este es el plan de arquitectura técnica detallado para construir el motor "Deep Fetch", extraer inteligencia real y asentar las bases del Módulo de Licitaciones para Constructoras.

## 1. Arquitectura de Datos (Firestore + TypeScript)

Para soportar las capacidades avanzadas de IA e Inteligencia Competitiva, debemos extender la interfaz actual de Zustand y Firestore.

### [NEW] `src/lib/domain/licitaciones/models.ts`
Crearemos las interfaces exactas que definen el contrato de datos:
```typescript
export interface AnalisisIA {
  resumenEjecutivo: string;
  requisitosHabilitantes: string[]; // Ej: "Certificado F30-1", "Boleta 5%"
  criteriosEvaluacion: { criterio: string; ponderacion: number }[]; // Ej: "Precio: 50%"
  fechasClave: { hito: string; fecha: string }[];
  riesgosDetectados: string[]; // Ej: "Multas abusivas por atraso diario"
}

export interface CotizacionEstudio {
  costoDirecto: number;
  gastosGeneralesPct: number;
  utilidadPct: number;
  imprevistosPct: number;
  financieroPct: number;
  totalProforma: number;
  esBajaTemeraria: boolean;
}

export interface OportunidadAvanzada {
  id: string; // Codigo Externo MP (ej. 1055-12-LR26)
  codigoMP: string;
  nombre: string;
  organismo: string;
  region: string;
  montoEstimado: number;
  fechaCierre: string; // ISO String
  estadoMP: string;
  etapaLocal: "Prospecto" | "Analisis" | "Cotizacion" | "Postulado" | "Adjudicado" | "Perdido";
  matchScore: number;
  
  // Nodos Senior
  analisisIA?: AnalisisIA;
  cotizacion?: CotizacionEstudio;
  documentosAdjuntos?: { nombre: string; url: string; tipo: string }[];
}
```

---

## 2. Estructura de Directorios (Server Actions y Cron)

Refactorizaremos el código de `actions` y crearemos el cluster del "Deep Fetch".

### [MODIFY] `src/app/actions/licitaciones.ts`
Contendrá las funciones transaccionales (E2E) y las lecturas básicas.
- `pasarAEjecucionE2E(id, cotizacion)`

### [NEW] `src/app/api/cron/mercado-publico/deep-fetch/route.ts`
El "Worker" que correrá en background. Su flujo exacto será:
1. **Listar Prospectos:** Leer licitaciones en Firebase en etapa "Prospecto" que no tengan `analisisIA`.
2. **Deep Fetch MP:** Por cada una, golpear el endpoint de detalle de Mercado Público (`/licitaciones.json?codigo=XXX`).
3. **Extraer PDFs:** Obtener las URLs de los `AdjudicacionAdjuntos` o `Bases`.
4. **Extraer Texto (Mock/Simulado temporalmente):** Pasar las URLs a un servicio de extracción.
5. **Prompting Gemini:**
   - *Prompt:* "Eres un ingeniero civil auditor. Lee estas bases técnicas y administrativas. Extrae el resumen, requisitos habilitantes, criterios de evaluación y riesgos de multas en formato JSON estricto."
6. **Guardar en BD:** Hacer un `batch.update()` guardando el `analisisIA`.

---

## 3. Flujo Frontend: "El Drawer Inteligente"

### [MODIFY] `src/app/dashboard/licitaciones-estudios/page.tsx`
Se ajustará el componente UI para que consuma la interfaz `OportunidadAvanzada`:
- **Pestaña Cotizador:** Leerá de `op.cotizacion` y permitirá guardado persistente (auto-save al mover sliders).
- **Pestaña Checklist IA:** Mapeará `op.analisisIA.requisitosHabilitantes` y alertará sobre `op.analisisIA.riesgosDetectados`.
