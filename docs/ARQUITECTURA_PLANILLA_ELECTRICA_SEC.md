# ObraPro Chile — Planilla Eléctrica SEC: Arquitectura Completa
> Documento de diseño técnico · ObraPro Chile 2026
> Autor: Mavis (MiniMax Code Agent) · Basado en CLAUDE.md y CODEBASE.md
> Fecha: 2026-07-27
>
> ⚠️ **AVISO DE CORRECCIÓN (2026-07-27):** Las citas normativas de este documento
> requieren verificación contra los PDFs oficiales de SEC antes de implementación.
> Verificar especialmente: contenidos de RIC N°5 vs N°6, existencia de RIC N°15
> y N°19, y la asignación de generación distribuida/NetBilling entre RIC N°13 y N°18.
>
> ⚠️ **SEGUNDA CORRECCIÓN (2026-08-13, ver `docs/archivo/AUDITORIA_CRITICA_2026-08-13.md`):**
> La sección §0.5 de este documento ("RIC N°15 — NO existe como pliego
> independiente") es incorrecta. SEC sí publica oficialmente el **Pliego
> Técnico Normativo RIC N°15 — Infraestructura para la Recarga de Vehículos
> Eléctricos** (con versión actualizada 2024, disponible en sec.cl). No
> eliminar las citas a RIC N°15 del motor IRVE por este motivo; sí sigue
> pendiente verificar el contenido exacto del pliego contra el PDF oficial.
>
> ⚠️ **TERCERA CORRECCIÓN (2026-10-22):** el contenido de RIC N°08, 09, 11, 12,
> 13, 15, 16, 17 y 19 se leyó contra los textos oficiales de la SEC y se
> codificó en `src/lib/electrico/pliegos/`. RIC N°13 es «Subestaciones» y
> RIC N°18 es «Contenido del proyecto y la memoria»; ninguno trata de
> generación distribuida. La autogeneración en paralelo con la red, sin
> inyección, es RIC N°09; la recarga de vehículos eléctricos, RIC N°15.

---

## 0. Correcciones Normativas Verificadas (2026-07-27)

> Las siguientes correcciones se basan en verificación contra fuentes oficiales (SEC, BCN, electrodomus.cl).

### 0.1 Reglamento padre: DS N°8/2019, NO DS N°244/2021

**Error en diseño inicial:** Cité "DS N°244/2021 MEN" como el reglamento eléctrico de generación distribuida.
**Corrección:** DS N°244/2021 de la CNE es sobre tarifas VAD (valor agregado de distribución). El reglamento eléctrico vigente es **DS N°8/2019 del Ministerio de Energía**, publicado en el Diario Oficial del 5 de marzo de 2020, con plena exigibilidad desde el 12 de julio de 2021. Los 18 pliegos RIC fueron emitidos por Resolución Exenta N°37.877 de la SEC (30/12/2020).

### 0.2 RIC N°5 vs. RIC N°6 — contenido invertido

**Error en diseño inicial:** Asíigné "Puesta a tierra" a RIC N°5 y "Protecciones" a RIC N°6.
**Corrección verificada:**

| Pliego | Contenido correcto | Fuente |
|---|---|---|
| **RIC N°5** | Protección contra sobrecorrientes y cortocircuitos | SEC sec.cl |
| **RIC N°6** | Puesta a tierra y protección contra descargas atmosféricas (PDA) | SEC sec.cl |

El motor de tierras (`tierra.ts`) debe citar **RIC N°6** para el cálculo de PAT.

### 0.3 RIC N°3: Confirmado correcto ✅

RIC N°3 "Alimentadores y Demanda de una Instalación" ✅ — verificado contra el PDF oficial de SEC. Factores de demanda, caída de tensión (3% + 5%), sección mínima 4mm² alimentadores / 2.5mm² subalimentadores. Todo correcto en el motor actual.

### 0.4 NCh Elec 4/2003 — alcance residual

**Error parcial:** Dije que NCh Elec 4/2003 estaba "derogada".
**Corrección:** Fue sustituida para proyectos nuevos por DS N°8/2019 y los pliegos RIC. Pero según Oficio Circular SEC N°9677 (2021), proyectos con permiso de edificación anterior al 12/07/2021 pueden finalizar bajo NCh Elec 4/2003. El motor debe soportar ambos regímenes.

### 0.5 RIC N°15 — NO existe como pliego independiente

Los pliegos emitidos son 18: N°1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 18, 19. **No existe RIC N°15.** La citas que hagan referencia a RIC N°15 en este documento deben eliminarse.

### 0.6 Generación Distribuida y NetBilling — verificar RIC N°13 y N°18

**Verificado:** RIC N°18 cubre "Instalaciones fotovoltaicas". RIC N°13 cubre "Conexión de generadores dentro de instalaciones". El motor Solar FV y NetBilling debe citar estos pliegos. **Se requiere verificación directa** de los contenidos exactos de RIC N°13 y RIC N°18 antes de implementar.

### 0.7 Resumen del impacto en la arquitectura

| Componente | Cita original | Corrección requerida |
|---|---|---|
| Motor de tierras | RIC N°5 | → **RIC N°6** |
| Motor IRVE | "DS244" | → **RIC N°15** (pendiente verificar contenido IRVE) |
| Motor Solar FV | "DS244" | → **RIC N°13 + RIC N°18** (verificar) |
| Factores de demanda | RIC N°3 Tabla 3.1 | ✅ Sin cambios — verificado correcto |
| Caída de tensión | RIC N°3 Art. 5.1.3 | ✅ Sin cambios — verificado correcto |
| Empalmes | RIC N°1 | ✅ Sin cambios |
| Protecciones | RIC N°2 | ✅ Sin cambios |
| Contexto general | "DS244" | → **DS N°8/2019 + pliegos RIC vigentes** |

---

## 0.1 Cuadros de carga — Anexo 18.4 (cotejado con el pliego, 31-oct-2026)

Las figuras 18.4.1 a 18.4.5 se leyeron del PDF oficial de RIC N°18 (son
imágenes: no salen al extraer el texto). Las columnas, sus rótulos y las
agrupaciones están copiadas de ahí a `src/lib/electrico/cuadroAnexo184.ts`,
que es la **fuente única**: la pantalla (`CuadroCargasAnexo184.tsx`) y la
memoria PDF (`ElectricalMemoGenerator.renderCuadrosAnexo184`) dibujan desde
esa misma función y no clasifican circuitos por su cuenta.

| Figura | Cuadro | Primera columna | Particularidad |
| --- | --- | --- | --- |
| 18.4.1 | Alumbrado | `TDA` | PORT. / ENCH / OTROS / TOTAL CENTROS |
| 18.4.2 | Fuerza | `TDF` | MOTOR N°, In A, TERM., H.P./KW., PARTIDA |
| 18.4.3 | Calefacción | `TDA` | ARTEFACTOS + ENCH.; el pliego imprime «TDA» aquí aunque el resumen use «T.D.C.» |
| 18.4.4 | Resumen de cargas | — | Tres bloques T.D.A./T.D.F./T.D.C.; exigible solo con más de un cuadro (6.3.17) |
| 18.4.5 | Resumen de alimentadores | — | NOMBRE/DESDE/HASTA, FASE/NEUTRO/T.P. mm2, Vp (V), DUCTO/EPC. |

**Qué cuadro le toca a cada circuito.** Alumbrado, enchufes y consumos
especiales de uso doméstico van al 18.4.1. Al 18.4.2 solo van los circuitos
de fuerza motriz: el tipo FUERZA e IRVE siempre, y un circuito especial
(INDUSTRIAL) únicamente si declara datos de motor (H.P., kW, In o partida),
porque sin ellos no puede llenar las columnas de esa figura. El proyectista
puede corregir el cuadro con el campo `figuraAnexo` del circuito.

**Qué se declara y qué no se inventa.** La designación de cada tablero
(`tableroTDA`, `tableroTDF`, `tableroTDC` del estado del flujo) sale
«Sin registro» si falta. La fase (`faseAsignada`), el MOTOR N°
(`motorNumero`), el térmico (`termico`), In, H.P. y la partida salen
«Por declarar» si no se declararon. El cuadro 18.4.5 va sin filas mientras
no haya alimentador declarado.

**Defectos que esto corrigió** (todos daban por declarado algo que nadie
declaró): «Enchufes cocina» y cualquier otro circuito especial se presentaba
en el cuadro de fuerza; todas las filas se rotulaban «T.D.A.», incluidas las
de fuerza; «MOTOR N°» valía 1 en todas las filas y «TERM.» salía «-»; el
resumen 18.4.4 agrupaba con una clasificación propia distinta de la de la
pantalla; el cuadro 18.4.5 usaba una escalera de secciones inventada y una
regla de conductor de protección que contradecía el Anexo 6.7; el cuadro
18.4.3 no se imprimía en el PDF; la columna FASE mostraba la tensión.

## 0.2 Tipo de proyecto eléctrico (31-oct-2026)

`src/lib/electrico/tipoProyecto.ts` es la fuente única de la categoría del
proyecto. Cada tipo declara: la clase de instalación que ve el verificador
(`TipoInstalacion`), si es conjunto habitacional (RIC N°18 6.2.1.2), la
categoría de demanda del alimentador (RIC N°03 Tabla 3.1), los circuitos de
partida, si el cortocircuito se muestra, si el cuadro debe declarar cocina y
si exige el detalle de montaje de empalmes (RIC N°18 5.5). Los documentos
exigidos salen de `exigenciasDocumentales`, que delega los umbrales de la
memoria en `criteriosMemoriaExplicativa` y no repite ninguna cifra.

| Tipo | Clase del verificador | Pliegos que activa por tipo |
| ---- | --------------------- | --------------------------- |
| Vivienda nueva / ampliación | VIVIENDA | RIC N°10 5.2 |
| Conjunto habitacional | VIVIENDA + conjunto | RIC N°10 5.2; memoria por 6.2.1.2 |
| Edificio de viviendas | EDIFICIO_VIVIENDAS | Memoria por 6.2.1.2; montaje de empalmes (5.5) |
| Oficina · local comercial | OFICINA · LOCAL_COMERCIAL | RIC N°10 5.3 |
| Local de reunión | LOCAL_REUNION | RIC N°08; memoria por 6.2.1.3 |
| Industrial | INDUSTRIAL | — |
| Ambiente explosivo | AMBIENTE_EXPLOSIVO | RIC N°12; memoria por 6.2.1.3 |
| Otro | OTRO | Ninguno; queda como pendiente |

La columna «pliegos» se prueba contra `verificarProyectoRIC`: si el
verificador cambia lo que activa por tipo, el test falla y esta tabla se
corrige. El empalme en media tensión no se captura todavía en el flujo: los
documentos que dependen de él (memoria por 6.2.1.4 y anexos 6.2.3.2.8) salen
«Por confirmar», nunca «No exigible».

Desde el 31-oct-2026 el paso «Datos» declara la **tensión del empalme**
(baja o media) y de ahí sale `empalmeMT`. Mientras no se declare, el flujo lo
deja como pendiente y los documentos que dependen de él salen «Por
confirmar»; nunca se supone baja tensión. La casilla equivalente de la
pestaña de verificación queda bloqueada cuando el flujo la fija.

## Resumen Ejecutivo

ObraPro tiene la base del motor eléctrico lista (`src/lib/engines/electric.ts`) — auditoría de tableros, alimentadores, caída de tensión, IP/BPC. Lo que falta para una planilla eléctrica **SEC-certification-ready** son cinco módulos adicionales:

| Módulo | Estado Actual | Prioridad |
|---|---|---|
| 🔴 **Planilla Eléctrica** (UI completa) | Mockup estático | 🔴 Alta |
| 🔴 **Memoria Técnica TE1** (documento formal) | No existe | 🔴 Alta |
| 🔴 **Diagrama Unilineal** (renderer SVG) | No existe | 🔴 Alta |
| 🟡 **Gestión de Licencias SEC** | Tipos no definidos | 🟡 Alta |
| 🟡 **Motor de Puesta a Tierra** | Parcial (solo audit) | 🟡 Media |
| 🟢 **Motor de Cortocircuito** | No existe | 🟡 Media |
| 🟢 **Motor de IRVE** (carga VE) | No existe | 🟢 Baja |

Este documento especifica los cinco módulos faltantes en detalle de implementación.

---

## 1. Tipos de Licencias SEC Eléctricas (vigentes 2026)

### 1.1 Clasificación por tipo de solicitud

```
INSTALACION NUEVA
├── TE1  → Domiciliaria / Comercial ≤ 10 kW         (Automatizable SEC)
├── TE2  → Domiciliaria / Comercial > 10 kW         (Automatizable SEC)
├── TE3  → Industrial / Agricultural                 (Revisión SEC)
├── TE4  → Subestaciones y líneas MT                 (Revisión SEC obligatoria)
└── TE5  → Generación Distribuida (Solar/VE)        (DS244 — especial)

AMPLIACION / MODIFICACION
├── TM1  → Ampliación carga ≤ 10 kW                  (Automatizable SEC)
├── TM2  → Ampliación carga > 10 kW                 (Revisión SEC)
└── TM3  → Cambio de medidor / empalme              (Automatizable SEC)

CONEXION
├── TC1  → Conexión empalme aéreo nuevo              (Automatizable SEC)
├── TC2  → Conexión empalme subterráneo nuevo         (Revisión SEC)
└── TC3  → Aumento de potencia (cambio de empalme)   (Automatizable SEC)
```

### 1.2 Mapeo ObraPro → Tipos de solicitud

```typescript
// src/lib/domain/electric/secLicenseTypes.ts

export type SECLicenseCategory =
  | "nueva"
  | "ampliacion"
  | "conexion";

export type SECLicenseType =
  | "TE1" | "TE2" | "TE3" | "TE4" | "TE5"
  | "TM1" | "TM2" | "TM3"
  | "TC1" | "TC2" | "TC3";

export interface SECLicenseMeta {
  code: SECLicenseType;
  label: string;
  category: SECLicenseCategory;
  requiereRevisionSEC: boolean;        // true = revisión humana SEC; false = automatizable
  requiereMemoriaTecnica: boolean;     // TE1-TE5 siempre requieren
  requiereDiagramaUnilineal: boolean;  // TE2+ requieren diagrama
  requiereDigramaDeTerreno: boolean;  // TE3+ requieren plano de ubicación
  potenciaMinKw: number;               // 0 = sin mínimo
  potenciaMaxKw: number;               // Infinity = sin máximo
  normativa: string[];                // Artículos RIC/Ds aplicables
}

export const SEC_LICENSE_CATALOG: SECLicenseMeta[] = [
  {
    code: "TE1",
    label: "Instalación Nueva Domiciliaria / Comercial ≤ 10 kW",
    category: "nueva",
    requiereRevisionSEC: false,
    requiereMemoriaTecnica: true,
    requiereDiagramaUnilineal: false,
    requiereDigramaDeTerreno: false,
    potenciaMinKw: 0,
    potenciaMaxKw: 10,
    normativa: ["RIC N°1", "RIC N°2", "RIC N°3", "RIC N°4", "RIC N°5"],
  },
  {
    code: "TE2",
    label: "Instalación Nueva Domiciliaria / Comercial > 10 kW",
    category: "nueva",
    requiereRevisionSEC: false,
    requiereMemoriaTecnica: true,
    requiereDiagramaUnilineal: true,
    requiereDigramaDeTerreno: false,
    potenciaMinKw: 10,
    potenciaMaxKw: Infinity,
    normativa: ["RIC N°1", "RIC N°2", "RIC N°3", "RIC N°4", "RIC N°5", "RIC N°6"],
  },
  {
    code: "TE3",
    label: "Instalación Industrial / Agrícola",
    category: "nueva",
    requiereRevisionSEC: true,
    requiereMemoriaTecnica: true,
    requiereDiagramaUnilineal: true,
    requiereDigramaDeTerreno: true,
    potenciaMinKw: 0,
    potenciaMaxKw: Infinity,
    normativa: ["RIC N°1", "RIC N°2", "RIC N°3", "RIC N°4", "RIC N°5", "RIC N°6", "RIC N°7"],
  },
  {
    code: "TE4",
    label: "Subestaciones y Líneas de Media Tensión",
    category: "nueva",
    requiereRevisionSEC: true,
    requiereMemoriaTecnica: true,
    requiereDiagramaUnilineal: true,
    requiereDigramaDeTerreno: true,
    potenciaMinKw: 0,
    potenciaMaxKw: Infinity,
    normativa: ["RIC N°1", "RIC N°8", "RIC N°9", "NCh Elec 4 (MT)"],
  },
  {
    code: "TE5",
    label: "Instalación con Generación Distribuida (Solar FV / IRVE)",
    category: "nueva",
    requiereRevisionSEC: true,
    requiereMemoriaTecnica: true,
    requiereDiagramaUnilineal: true,
    requiereDigramaDeTerreno: true,
    potenciaMinKw: 0,
    potenciaMaxKw: Infinity,
    normativa: ["DS N°244/2021 MEN", "RIC N°10", "SEC IRVE Guía 2025"],
  },
  // ── Ampliaciones ──────────────────────────────────────────────────────────
  {
    code: "TM1",
    label: "Ampliación de Carga ≤ 10 kW",
    category: "ampliacion",
    requiereRevisionSEC: false,
    requiereMemoriaTecnica: true,
    requiereDiagramaUnilineal: false,
    requiereDigramaDeTerreno: false,
    potenciaMinKw: 0,
    potenciaMaxKw: 10,
    normativa: ["RIC N°3", "RIC N°4"],
  },
  {
    code: "TM2",
    label: "Ampliación de Carga > 10 kW",
    category: "ampliacion",
    requiereRevisionSEC: true,
    requiereMemoriaTecnica: true,
    requiereDiagramaUnilineal: true,
    requiereDigramaDeTerreno: false,
    potenciaMinKw: 10,
    potenciaMaxKw: Infinity,
    normativa: ["RIC N°1", "RIC N°3", "RIC N°4", "RIC N°5"],
  },
  {
    code: "TM3",
    label: "Cambio de Medidor / Empalme",
    category: "ampliacion",
    requiereRevisionSEC: false,
    requiereMemoriaTecnica: false,
    requiereDiagramaUnilineal: false,
    requiereDigramaDeTerreno: false,
    potenciaMinKw: 0,
    potenciaMaxKw: Infinity,
    normativa: ["RIC N°1"],
  },
  // ── Conexiones ───────────────────────────────────────────────────────────
  {
    code: "TC1",
    label: "Conexión Nuevo Empalme Aéreo",
    category: "conexion",
    requiereRevisionSEC: false,
    requiereMemoriaTecnica: true,
    requiereDiagramaUnilineal: false,
    requiereDigramaDeTerreno: true,
    potenciaMinKw: 0,
    potenciaMaxKw: Infinity,
    normativa: ["RIC N°1", "RIC N°2"],
  },
  {
    code: "TC2",
    label: "Conexión Nuevo Empalme Subterráneo",
    category: "conexion",
    requiereRevisionSEC: true,
    requiereMemoriaTecnica: true,
    requiereDiagramaUnilineal: true,
    requiereDigramaDeTerreno: true,
    potenciaMinKw: 0,
    potenciaMaxKw: Infinity,
    normativa: ["RIC N°1", "RIC N°7"],
  },
  {
    code: "TC3",
    label: "Aumento de Potencia (Cambio de Empalme)",
    category: "conexion",
    requiereRevisionSEC: false,
    requiereMemoriaTecnica: true,
    requiereDiagramaUnilineal: false,
    requiereDigramaDeTerreno: false,
    potenciaMinKw: 0,
    potenciaMaxKw: Infinity,
    normativa: ["RIC N°1", "RIC N°3"],
  },
];
```

---

## 2. Modelo de Datos Firestore (Colección Nivel Proyecto)

### 2.1 Topología

```
proyectos/{proyectoId}/
├── planillas_electricas/
│   ├── {planillaId}           ← Documento principal
│   │   ├── header             ← Datos del titular + instalación
│   │   ├── licenseType       ← SECLicenseType
│   │   ├── tableros[]        ← Circuitos por tablero
│   │   ├── alimentadores[]   ← Alimentadores/subalimentadores
│   │   ├── tierras           ← Sistema de puesta a tierra
│   │   ├── diagramaUnilineal ← SVG embebido o URL a Storage
│   │   ├── memoriaTecnica    ← Estado de generación
│   │   ├── certificacion     ← Hash + estado de firma
│   │   └── auditSEC          ← Resultado de auditoría normativa
```

### 2.2 Schema Firestore

```typescript
// src/lib/domain/electric/secPlanillaTypes.ts

export interface PlanillaElectricaSEC {
  id: string;
  proyectoId: string;
  organizationId: string;  // injected server-side

  // ── Header ──────────────────────────────────────────────────────────────
  header: PlanillaHeader;

  // ── Clasificación ────────────────────────────────────────────────────────
  licenseType: SECLicenseType;
  version: number;         // Incremental — para control de cambios

  // ── Tableros ────────────────────────────────────────────────────────────
  tableros: TableroSEC[];

  // ── Alimentadores ───────────────────────────────────────────────────────
  alimentadores: AlimentadorSEC[];

  // ── Puesta a Tierra ──────────────────────────────────────────────────────
  tierra: SistemaTierrasSEC;

  // ── Cargas Especiales ────────────────────────────────────────────────────
  cargasEspeciales: CargaEspecialSEC[];  // IRVE, Solar FV, HVAC industrial

  // ── Documentos Adjuntos ─────────────────────────────────────────────────
  documentos: DocumentoAdjuntoSEC[];

  // ── Metadatos ────────────────────────────────────────────────────────────
  createdAt: string;       // ISO-8601
  updatedAt: string;
  createdBy: string;      // userId
  estado: PlanillaEstado;
  notas?: string;
}

export type PlanillaEstado =
  | "borrador"
  | "completada"
  | "en_revision"
  | "aprobada"
  | "rechazada";

export interface PlanillaHeader {
  // ── Datos del Titular ────────────────────────────────────────────────────
  nombreTitular: string;
  rutTitular: string;           // Formato: 12.345.678-9
  direccionInstalacion: string;
  comuna: string;
  region: string;

  // ── Datos del Instalador ─────────────────────────────────────────────────
  nombreInstalador: string;
  rutInstalador: string;
  numeroInstaladorSEC: string; // Número de insc. en SEC (RIL/RIA/RIC)
  emailInstalador: string;
  telefonoInstalador: string;

  // ── Datos de la Instalación ──────────────────────────────────────────────
  tipoPropiedad: "propia" | "arrendada" | "comodato";
  destinoInstalacion: string;  // ej: "Vivienda multifamiliar", "Oficina comercial"
  tipoEdificio: TipoEdificio; // Reusado del motor eléctrico
  numeroPisos: number;
  superficieM2: number;
  potenciaInstaladaKw: number;  // Calculada desde tableros
  potenciaDemandadaKw: number;  // Con factor de demanda aplicado

  // ── Datos de Conexión ────────────────────────────────────────────────────
  tipoEmpalme: "monofasico" | "trifasico";
  alimentacion: "aerea" | "subterranea";
  empresaDistribuidora: string; // "CGE", "Enel", "Chilquinta", etc.
  numeroMedidor?: string;
  puntoConexion?: string;       // Coordenadas o referencia de punto

  // ── Referencias ──────────────────────────────────────────────────────────
  permisoEdificacion?: string;  // Nº de permiso DOM
 fechaPermiso?: string;
}

export interface TableroSEC {
  id: string;                    // UUID — _lid para React
  nombre: string;                // ej: "TD-1 (Tablero General)"
  ubicacion: string;             // ej: "Piso 1, Sector Acceso"
  tipoTablero: "general" | "secundario" | "subalimentador" | "area";
  fases: 1 | 3;
  tensionNominal: 220 | 380;
  ipRating: string;              // ej: "IP44"

  // ── Circuitos Derivados ─────────────────────────────────────────────────
  circuitos: CircuitoSEC[];

  // ── Resumen (calculado) ─────────────────────────────────────────────────
  potenciaTotalWatts: number;
  potenciaDemandadaWatts: number;
  corrienteDisenoAmp: number;
  disyuntorGeneralAmp: number;
  canalizacionAlimentador: string;
  areaDuctoMm2: number;

  // ── Diferenciales ───────────────────────────────────────────────────────
  diferenciales: DiferencialSEC[];

  // ── Auditoría Normativa ─────────────────────────────────────────────────
  auditResult: import("@/lib/engines/electric").TableroAuditResult;
}

export interface CircuitoSEC {
  _lid: string;                  // Stable React key
  id: string;

  // ── Identificación ──────────────────────────────────────────────────────
  nombre: string;                // ej: "C-1 Alumbrado Estar"
  tipoCircuito: RICType;        // Del motor eléctrico

  // ── Datos de entrada ────────────────────────────────────────────────────
  potenciaWatts: number;
  cantidadCentros: number;
  ubicacion: "INTERIOR" | "EXTERIOR" | "BNUP";
  fases: 1 | 3;
  longitudTrayectoM: number;

  // ── Resultado del cálculo ───────────────────────────────────────────────
  seccionConductorMm2: number;
  tipoConductor: string;         // "H07Z1-K (Libre Halógenos)"
  disyuntorAmp: number;
  proteccionDiferencial?: {
    si: number;                  // Sensibilidad mA
    capacidadAmp: number;
  };
  canalizacionId: string;        // ej: "pvc_20"
  diametroDuctoNominal: string;  // ej: "20mm"
  ocupacionDuctoPct: number;
  conductorTierraMm2: number;

  // ── Caída de tensión ────────────────────────────────────────────────────
  caidaTensionPct: number;
  caidaTensionCumple: boolean;

  // ── Auditoría ───────────────────────────────────────────────────────────
  auditResult: import("@/lib/engines/electric").CircuitAuditResult;
}

export interface DiferencialSEC {
  id: string;
  capacidadAmp: number;
  sensibilidadMa: 30 | 300;
  circuitosAsignados: string[];  // IDs de circuitos
}

export interface AlimentadorSEC {
  id: string;
  nombre: string;                // ej: "Ali-1 (Medidor → TD-1)"
  origen: string;                 // ej: "Medidor CGE"
  destino: string;                // ej: "TD-1"
  longitudM: number;
  fases: 1 | 3;
  tensionNominal: 220 | 380;

  // ── Resultado cálculo ────────────────────────────────────────────────────
  potenciaTotalW: number;
  factorDemanda: number;
  potenciaDemandadaW: number;
  corrienteDisenoAmp: number;
  seccionConductorMm2: number;
  tipoConductor: string;
  disyuntorAmp: number;
  canalizacionTipo: string;       // "Tubo PVC 25mm"
  caidaTensionPct: number;
  caidaTensionCumple: boolean;
  factorTemperatura: number;
  factorAgrupamiento: number;
  izCorregidaA: number;

  // ── Documentación ───────────────────────────────────────────────────────
  auditResult: import("@/lib/engines/electric").AlimentadorResult;
}

export interface SistemaTierrasSEC {
  tipoSistema: "TT" | "TN-S" | "TN-C-S" | "IT";
  resistenciaDisenioOhm: number;  // Requerido: ≤ 20Ω (RESEC) o según cálculo
  tipoElectrodo: "varilla" | "placa" | "malla" | "pozo";
  numeroElectrodos: number;
  longitudElectrodoM: number;
  resistividadTerrenoOhmM: number;  // Medida in situ o estimada

  // ── Cálculo ──────────────────────────────────────────────────────────────
  resistenciaCalculadaOhm: number;
  cumpleResistencia: boolean;

  // ── Conductor de tierra ──────────────────────────────────────────────────
  conductorProteccionMm2: number;
  conductorEquipotencialMm2: number;
  barraTierraNombre: string;
}

export interface CargaEspecialSEC {
  tipo: "IRVE" | "FV_SOLAR" | "BATERIAS" | "GRUPO_ELECTROGENO" | "UPS" | "HVAC_INDUSTRIAL";
  potenciaKw: number;
  tension: 220 | 380;
  fases: 1 | 3;

  // ── Datos específicos por tipo ─────────────────────────────────────────
  // IRVE (DS244)
  irve?: {
    numeroPuntosCarga: number;
    potenciaPuntoKw: number;
    tipoConector: "tipo1" | "tipo2" | "chademo" | "ccs";
    modoCarga: 1 | 2 | 3 | 4;
  };

  // Solar FV (DS244)
  solarFV?: {
    potenciaInstaladaKwp: number;
    numeroPaneles: number;
    potenciaPanelW: number;
    inversores: {
      potenciaKva: number;
      eficienciaPct: number;
    }[];
    tipoRed: "monofasica" | "trifasica";
    netBilling: boolean;
  };
}

export interface DocumentoAdjuntoSEC {
  id: string;
  tipo: "diagrama_unilineal" | "plano_ubicacion" | "diagrama_terreno" | "fotografia" | "memoria_pdf";
  nombre: string;
  storageUrl: string;            // Firebase Storage URL
  uploadedAt: string;
  uploadedBy: string;
}
```

---

## 3. Motor de Cálculo — Módulos Necesarios

### 3.1 Módulos existentes → nuevos módulos

```
src/lib/engines/
├── electric.ts                  ✅ EXISTS — auditTablero, calculateFeeder, calcIP, calcBPC
│
├── electricUnified.ts           🔴 NUEVO — motor unificado que orquesta todos los cálculos
│                                 Recibe PlanillaElectricaSEC → devuelve SecEngineResult
│
├── tierra.ts                    🟡 EXISTS PARCIAL — integrate con auditTablero
│                                 🔴 NUEVO: calcularResistenciaTierra(),
│                                           calcularConductorProteccion(),
│                                           verificarResistenciaPat()
│
├── cortocircuito.ts             🔴 NUEVO — cortocircuito mínimo, potencia de ruptura
│                                 RIC N°2 Art. 4.1 + NCh Elec 4
│
├── irve.ts                      🔴 NUEVO — RIC N°15 (pendiente verificar):
│                                 ⚠️ El pliego específico de IRVE aún no se ha
│                                    identificado con certeza. Verificar contenido
│                                    de RIC N°13 y RIC N°18. Balance de cargas.
│
└── solarFV.ts                   🔴 NUEVO — RIC N°18 (Fotovoltaicas) + RIC N°13
                                  (Generadores). ⚠️ Verificar contenido exacto.
```

### 3.2 Motor Unificado — Signature

```typescript
// src/lib/engines/electricUnified.ts

import { PlanillaElectricaSEC } from "@/lib/domain/electric/secPlanillaTypes";
import { ElectricalEngine } from "@/lib/engines/electric";

export interface SecEngineResult {
  planilla: PlanillaElectricaSEC;
  validacionSEC: SECValidationResult;
  resumenEjecutivo:ResumenEjecutivoSEC;
  potenciaInstaladaTotalKw: number;
  potenciaDemandadaTotalKw: number;
  tipoEmpalmeRequerido: "monofasico" | "trifasico";
  empalmeAmp: number;
  estadoGeneral: "cumple" | "advertencias" | "infracciones";
  infracciones: InfraccionSEC[];
  advertencias: AdvertenciaSEC[];
}

export interface SECValidationResult {
  // Por cada Pliego RIC, qué artículos se cumplen/incumplen
  ricN1: ArticleResult[];   // Empalmes
  ricN2: ArticleResult[];  // Protecciones
  ricN3: ArticleResult[];  // Dimensionamiento (factores de demanda)
  ricN4: ArticleResult[];  // Conductores y canalizaciones
  ricN5: ArticleResult[];  // Puesta a tierra
  ricN6?: ArticleResult[]; // Alumbrado
  ricN7?: ArticleResult[]; // Instalaciones subterráneas
  // ... según licenseType
}

export interface ResumenEjecutivoSEC {
  titulo: string;             // ej: "MEMORIA TÉCNICA TE1"
  subtitulo: string;
  instalaciones: string[];    // ["RIC N°01", "RIC N°02", "RIC N°03", "RIC N°04", "RIC N°05"]
  potenciaInstaladaKw: number;
  potenciaDemandadaKw: number;
  tipoEmpalme: string;
  ampacidadEmpalmeA: number;
  numeroTableros: number;
  numeroCircuitos: number;
  numeroAlimentadores: number;
  alimentacion: "Aérea" | "Subterránea";
  areaConstruidaM2: number;
  destino: string;
}

export function ejecutarCalculoSEC(planilla: PlanillaElectricaSEC): SecEngineResult {
  // 1. Para cada tablero → ElectricalEngine.auditTablero()
  // 2. Para cada alimentador → ElectricalEngine.calculateFeeder()
  // 3. Para sistema de tierras → tierra.calcularResistencia()
  // 4. Para cargas especiales → irve.calcular() / solarFV.calcular()
  // 5. Validar contra licenseType requirements
  // 6. Generar resumen ejecutivo
  // 7. Emitir InfraccionSEC[] y AdvertenciaSEC[]
}
```

### 3.3 Motor de Puesta a Tierra (ampliar existente)

```typescript
// src/lib/engines/tierra.ts

import { SistemaTierrasSEC } from "@/lib/domain/electric/secPlanillasTypes";

export interface TierraResult {
  resistenciaCalculadaOhm: number;
  resistenciaRequeridaOhm: number;   // ≤ 20Ω para RESEC / ≤ 5Ω según cálculo
  cumple: boolean;
  conductorPEMm2: number;            // Conductor de protección principal
  conductorPETMm2: number;             // Conductor de tierra principal
  conductorEquipotencialMm2: number; // Conductor equipotencial
  normRefs: string[];
  warnings: string[];
}

/**
 * RIC N°5 Art. 5.2 — Cálculo de resistencia de puesta a tierra
 * Varilla simple: R = ρ / (2πL) · ln(8L/d)
 * Malla: fórmula de Schwarz
 */
export function calcularResistenciaTierra(
  sistema: SistemaTierrasSEC,
): TierraResult;

export function calcularConductorProteccion(
  seccionFaseMm2: number,
  tipoEdificio: TipoEdificio,
): number; // RIC N°5 Tabla 5.1

/**
 * Verifica que R_tierra ≤ 20Ω (RESEC) — RIC N°5 Art. 5.2
 */
export function verificarResistenciaPat(sistema: SistemaTierrasSEC): boolean;
```

### 3.4 Motor de Cortocircuito

```typescript
// src/lib/engines/cortocircuito.ts

/**
 * Calcula Ik" (corriente de cortocircuito inicial) en un punto
 * usando el método de impedancias (IEC 60909).
 *
 * Fuentes de impedancia:
 * - Red de distribución: Z_red = (V² / Scc") · faktor_korrektur
 * - Transformador: Z_tr = (u_k% / 100) · (V² / S_nom)
 * - Cables: Z_cable = R_cc · L + jX·L
 */
export interface CortocircuitoResult {
  ikMaxA: number;          // Ik" máx. (cortocircuito cercano al transformador)
  ikMinA: number;          // Ik" mín. (cortocircuito en punto más alejado)
  ibA: number;             // Corriente de ruptura del disyuntor
  poderRupturaRequeridoKA: number;
  tiempoDespejeSg: number; // 0.02s típico para disyuntor BT
  energiaPasanteKA²s: number;
  curvaThermalOk: boolean; // I²t conductor vs Ik²·t
  normRefs: string[];
}

export function calcularCortocircuito(
  potenciaTransformadorKVA: number,
  tensionSecundarioV: number,
  ukPercent: number,
  longitudCableM: number,
  seccionCableMm2: number,
  resistenciaCableOhmKm: number, // De tablas RIC N°4
  reactanciaCableOhmKm: number,
  potenciaCCMVA?: number,         // Potencia de cortocircuito en punto de conexión
): CortocircuitoResult;
```

### 3.5 Motor IRVE (Pendiente verificar pliego específico)

```typescript
// src/lib/engines/irve.ts

/**
 * ⚠️ REQUIERE VERIFICACIÓN NORMATIVA (2026-07-27)
 * Los requisitos para Infraestructura de Recarga de Vehículos Eléctricos
 * deben verificarse en RIC N°15 (si existe) o en RIC N°13 / RIC N°18.
 * El diseño actual asume los requisitos típicos de la SEC para IRVE
 * pero debe confirmarse contra el pliego oficial antes de implementar.
 *
 * Aplicable a edificios nuevos y ampliaciones con ≥ 10 estacionamientos
 * según práctica SEC habitual.
 */
export interface IRVEResult {
  puntosCargaRequeridos: number;
  puntosDisenados: number;
  potenciaTotalKw: number;
  balanceCargasAprobado: boolean;
  potenciaReservadaKw: number;
  potenciaDisponibleKw: number;
  disyuntorGeneralIRVEAmp: number;
  seccionAlimentadorMm2: number;
  proteccionDiferencialMa: 30 | 300;
  requiereBancoBaterias: boolean;
  normRefs: string[];
  ds244Art: string[];     // Artículos específicos DS244 aplicados
}

export function calcularIRVE(
  numeroEstacionamientos: number,
  tipoUsoEdificio: TipoEdificio,
  potenciaDisponobleKw: number,
  configuracion: IRVEConfig,
): IRVEResult;

/**
 * Balance dinámico de cargas — DS244 Art. 4.4.7
 * La potencia total de carga no puede exceder la capacidad del empalme
 * Se puede limitar automáticamente la potencia de carga por punto
 */
export function calcularBalanceCargasIRVE(
  potenciaEmpalmeKw: number,
  cargasPreExistentesKw: number,
  puntosCarga: IRVEPunto[],
): BalanceCargasIRVE;
```

### 3.6 Motor Solar FV (RIC N°18 + RIC N°13 — pendiente verificar contenido)

```typescript
// src/lib/engines/solarFV.ts

/**
 * ⚠️ REQUIERE VERIFICACIÓN NORMATIVA (2026-07-27)
 * RIC N°18 cubre "Instalaciones fotovoltaicas" y RIC N°13 cubre
 * "Conexión de generadores dentro de instalaciones".
 * El motor NetBilling y autoconsumo debe citar estos pliegos una vez
 * verificados sus contenidos exactos en los PDFs oficiales de SEC.
 */

export interface SolarFVResult {
  potenciaInstKwp: number;
  generacionAnualKwh: number;
 autoconsumoKwhAnio: number;
  inyeccionRedKwhAnio: number;
  porcentajeAutoconsumo: number;
  numeroPaneles: number;
  potenciaPanelW: number;
  areaTechoM2: number;
  inversores: {
    potenciaKva: number;
    eficiencia: number;
    cantidad: number;
  }[];
  seccionCableDcMm2: number;
  seccionCableAcMm2: number;
  proteccionDc: string;
  proteccionAc: string;
  cumpleNetBilling: boolean;
  disposicionFrontEnd: boolean;  // Medidor bidireccional
}

export function calcularSolarFV(
  consumoAnualKwh: number,
  irradiacionKHm2: number,       // Por zona climática Chile
  rendimientoSistema: number,    // 0.75-0.85 tipico
  orientacionGrados: number,      // Norte=0, Este=90, Sur=180, Oeste=270
  inclinacionGrados: number,
  areaDisponibleM2: number,
  netBillingDeseado: boolean,
): SolarFVResult;
```

---

## 4. Sistema de Diagramas — Generador SVG

### 4.1 Visión General

El módulo genera diagramas vectoriales (SVG) directamente en el navegador, sin dependencias externas. Se exportan como:
- **SVG** → embebido en la memoria técnica PDF
- **PNG** → preview en UI
- **PDF** → documento oficial

### 4.2 Tipos de Diagramas Requeridos

```
📐 Diagrama Unilineal (TE2+)
   ├── De punto de conexión → medidor → empalme → tableros → circuitos
   ├── Notación IEC 60617: símbolos normalizados
   ├── Etiquetado: tensión, potencia, calibre conductor, protecciones
   └── Formato A3 landscape para memoria técnica

📐 Diagrama de Tierra (TE1+)
   ├── Sistema TT: Electrodo → Barra PB → conductores PE
   ├── Notación RIC N°5
   └── Resumen de valores: R_med, L_electrodo, S_conductor

📐 Diagrama de Ubicación (TE3+)
   ├── Planta de arquitectura con mobiliario eléctrico
   ├── Simbología: tableros, centros, circuitos
   └── Cotas de alimentadores

📐 Diagrama de Cargas (TE1+)
   ├── Cuadro de cargas por tablero (tabla formal)
   └── Tabla RIC N°3 aplicada: factores de demanda
```

### 4.3 API del Generador SVG

```typescript
// src/lib/diagrams/electricalDiagramGenerator.ts

export interface DiagramConfig {
  formato: "A3" | "A4";
  orientacion: "landscape" | "portrait";
  escala: number;              // 1:50, 1:100, etc.
  idioma: "es" | "en";
  incluirLeyenda: boolean;
  incluirNumeracion: boolean;
  formatoSimbolos: "IEC60617" | "NEMA";
}

export class ElectricalDiagramGenerator {
  constructor(private config: DiagramConfig) {}

  /**
   * Genera el diagrama unilineal completo
   * Retorna SVG como string — se puede convertir a PNG/PDF
   */
  generarUnilineal(
    planilla: PlanillaElectricaSEC,
    result: SecEngineResult,
  ): string {
    // Construye SVG:
    // [Medidor] → [Empalme {amp}A] → [Interruptor General]
    //   → [Diferencial {amp}A / {ma}mA]
    //     → [Tablero TD-1]
    //       → [Circuito C1 {amp}A — {seccion}mm² — {nombre}]
    //       → [Circuito C2 ...]
    //       → ...
    //   → [Diferencial ...] → [Tablero TD-2] → ...
  }

  /**
   * Genera el diagrama de puesta a tierra
   */
  generarDiagramaTierra(tierra: SistemaTierrasSEC): string;

  /**
   * Genera el esquema unifilar de tableros
   * (vista de detalle por tablero)
   */
  generarEsquemaTablero(
    tablero: TableroSEC,
    circuitos: CircuitoSEC[],
  ): string;

  /**
   * Convierte SVG → PNG (canvas)
   */
  svgToPng(svgString: string, widthPx: number): Promise<Blob>;

  /**
   * Exporta a PDF (jsPDF + svg2pdf)
   */
  svgToPdf(svgString: string, filename: string): Promise<void>;
}
```

### 4.4 Ejemplo de output SVG (fragmento conceptual)

```svg
<svg viewBox="0 0 842 595" xmlns="http://www.w3.org/2000/svg">
  <!-- Medidor -->
  <rect x="50" y="270" width="60" height="80" fill="#FFF" stroke="#333" stroke-width="1.5"/>
  <text x="80" y="315" text-anchor="middle" font-size="8" font-weight="bold">MEDIDOR</text>
  <text x="80" y="325" text-anchor="middle" font-size="6">220V / {empalmeAmp}A</text>

  <!-- Empalme -->
  <line x1="110" y1="310" x2="160" y2="310" stroke="#333" stroke-width="2"/>
  <text x="135" y="305" text-anchor="middle" font-size="6">EMPALME {amp}A</text>

  <!-- Interruptor General -->
  <rect x="160" y="285" width="40" height="50" fill="#FFE0B2" stroke="#E65100" stroke-width="1.5"/>
  <line x1="160" y1="310" x2="200" y2="310" stroke="#E65100" stroke-width="3"/>
  <text x="180" y="308" text-anchor="middle" font-size="5" fill="#E65100">IG {amp}A</text>

  <!-- Diferencial -->
  <rect x="210" y="280" width="50" height="60" fill="#E3F2FD" stroke="#1565C0" stroke-width="1.5"/>
  <line x1="200" y1="310" x2="210" y2="310" stroke="#333" stroke-width="1.5"/>
  <text x="235" y="308" text-anchor="middle" font-size="5" fill="#1565C0">DIF {amp}A / {ma}mA</text>

  <!-- Tablero TD-1 -->
  <rect x="270" y="230" width="120" height="160" fill="#FAFAFA" stroke="#333" stroke-width="1.5"/>
  <text x="330" y="248" text-anchor="middle" font-size="8" font-weight="bold">TD-1</text>
  <text x="330" y="260" text-anchor="middle" font-size="6">{ubicacion}</text>

  <!-- Circuitos -->
  <line x1="330" y1="268" x2="330" y2="285" stroke="#333" stroke-width="1"/>
  <line x1="280" y1="285" x2="380" y2="285" stroke="#333" stroke-width="1"/>
  <!-- ... para cada circuito: línea + símbolo + etiqueta -->
  <line x1="285" y1="285" x2="285" y2="380" stroke="#333" stroke-width="1"/>
  <circle cx="285" cy="300" r="5" stroke="#333" fill="none"/>
  <text x="295" y="303" font-size="5">C-1: 10A / 1.5mm² Alumbrado</text>

  <!-- Leyenda -->
  <rect x="420" y="230" width="180" height="160" fill="#FFFDE7" stroke="#F9A825" stroke-width="0.5"/>
  <text x="430" y="245" font-size="7" font-weight="bold">LEYENDA SIMBOLOGÍA IEC 60617</text>
  <!-- ... -->
</svg>
```

---

## 5. Generador de Documentos — Memoria Técnica TE1

### 5.1 Documentos generables

| Documento | Tipo | Required For | Formato |
|---|---|---|---|
| **Memoria Técnica TE** | Formal | TE1-TE5, TM1-TM3 | PDF (jsPDF) |
| **Certificado de Instalación** | Legal | Todos | PDF |
| **Declaración de Conformidad** | Legal | TE1, TM1, TC1 | PDF |
| **Protocolo de Puesta a Tierra** | Medición | TE2+ | PDF |
| **Protocolo de Aislación** | Medición | TE2+ | PDF |

### 5.2 Estructura de la Memoria Técnica TE

```
MEMORIA TÉCNICA ELÉCTRICA
═════════════════════════════════════════════════════════════

1. IDENTIFICACIÓN
   1.1 Datos del Titular
   1.2 Datos del Instalador Electricista
   1.3 Datos de la Instalación
   1.4 Referencias (Permiso Edificación, etc.)

2. DESCRIPCIÓN DE LA INSTALACIÓN
   2.1 Tipo de alimentación (aérea/subterránea)
   2.2 Sistema de distribución (monofásico/trifásico)
   2.3 Sistema de puesta a tierra
   2.4 Tipos de cargas

3. NORMATIVA APLICABLE
   3.1 Lista de pliegos RIC aplicados
   3.2 Normas NCh aplicadas
   3.3 DS y resoluciones aplicables

4. CÁLCULO DE LA DEMANDA MÁXIMA (RIC N°3)
   4.1 Cuadro de cargas por tablero
   4.2 Factores de demanda aplicados
   4.3 Potencia instalada y demandada
   4.4 Dimensionamiento del empalme

5. CÁLCULO DE CONDUCTORES (RIC N°4)
   5.1 Método de instalación
   5.2 Factores de corrección (temperatura, agrupamiento)
   5.3 Selección de secciones por circuito
   5.4 Verificación de caída de tensión

6. CÁLCULO DE PROTECCIONES (RIC N°2)
   6.1 Interruptor general
   6.2 Protecciones diferenciales
   6.3 Selectividad de protecciones

7. SISTEMA DE PUESTA A TIERRA (RIC N°5)
   7.1 Tipo de sistema TT/TN
   7.2 Cálculo de resistencia de PAT
   7.3 Dimensionamiento de conductores

8. DIAGRAMA UNIFILAR
   [SVG embebido]

9. RESULTADOS DE VALIDACIÓN NORMATIVA
   9.1 Resumen de cumplimiento
   9.2 Infracciones detectadas
   9.3 Advertencias

10. ANEXOS
   10.1 Datos del terreno
   10.2 Cargas especiales (IRVE, FV)
```

### 5.3 Motor de Documentos

```typescript
// src/lib/documents/memoriaTecnicaGenerator.ts

import jsPDF from "jspdf";
import { ElectricalDiagramGenerator } from "@/lib/diagrams/electricalDiagramGenerator";

export class MemoriaTecnicaGenerator {
  constructor(
    private planilla: PlanillaElectricaSEC,
    private engineResult: SecEngineResult,
    private diagramaSvg: string,
  ) {}

  /**
   * Genera la memoria técnica completa en PDF
   * Cumplimiento: Formato SEC estándar · A4 · Español
   */
  async generar(): Promise<Blob> {
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

    this.agregarPortada(pdf);
    this.agregarSeccion1_Identificacion(pdf);
    this.agregarSeccion2_DescripcionInstalacion(pdf);
    this.agregarSeccion3_NormativaAplicada(pdf);
    this.agregarSeccion4_DemandaMaxima(pdf);
    this.agregarSeccion5_Conductores(pdf);
    this.agregarSeccion6_Protecciones(pdf);
    this.agregarSeccion7_PuestaTierra(pdf);
    await this.agregarSeccion8_DiagramaUnilineal(pdf);
    this.agregarSeccion9_Validacion(pdf);

    return pdf.output("blob");
  }

  private agregarPortada(pdf: jsPDF) {
    pdf.setFontSize(20);
    pdf.setFont("helvetica", "bold");
    pdf.text("MEMORIA TÉCNICA ELÉCTRICA", 105, 60, { align: "center" });

    pdf.setFontSize(14);
    pdf.setFont("helvetica", "normal");
    pdf.text(`${this.planilla.header.licenseType} — ${this.planilla.header.destinoInstalacion}`, 105, 75, { align: "center" });

    pdf.setFontSize(11);
    pdf.text(`RUT Titular: ${this.planilla.header.rutTitular}`, 105, 95, { align: "center" });
    pdf.text(`Dirección: ${this.planilla.header.direccionInstalacion}`, 105, 103, { align: "center" });
    pdf.text(`Comuna: ${this.planilla.header.comuna}`, 105, 111, { align: "center" });

    pdf.setFontSize(10);
    pdf.text(`Instalador: ${this.planilla.header.nombreInstalador}`, 105, 130, { align: "center" });
    pdf.text(`N° SEC: ${this.planilla.header.numeroInstaladorSEC}`, 105, 138, { align: "center" });

    pdf.setFontSize(9);
    pdf.setTextColor(128);
    pdf.text(`Generado por ObraPro Chile · ${new Date().toLocaleDateString("es-CL")}`, 105, 285, { align: "center" });
    pdf.setTextColor(0);
  }

  private agregarSeccion4_DemandaMaxima(pdf: jsPDF) {
    // Tabla RIC N°3
    // Factores de demanda aplicados
    // Resumen: potencia instalada vs demandada
  }

  private agregarSeccion5_Conductores(pdf: jsPDF) {
    // Tabla por tablero: circuito | Pot(W) | I_d(A) | Sección(mm²) | Iz_corr | Disyuntor | ΔV%
    // Factores de corrección aplicados
  }
}
```

---

## 6. UI de la Planilla Eléctrica — Arquitectura de Componentes

### 6.1 Estructura de rutas

```
src/app/dashboard/proyectos/[id]/
├── ingenieria/
│   └── electrico/
│       ├── page.tsx                    ← Lista de planillas SEC
│       └── [planillaId]/
│           ├── page.tsx                ← Planilla activa
│           └── certificar/
│               └── page.tsx            ← Generar docs + submit SEC
```

### 6.2 Tabs de la Planilla

```tsx
// src/app/dashboard/proyectos/[id]/ingenieria/electrico/[planillaId]/page.tsx

type PlanillaTab =
  | "datos"         // Datos generales + tipo licencia
  | "tableros"      // Gestión de tableros y circuitos
  | "alimentadores" // Alimentadores y subalimentadores
  | "tierra"        // Sistema de puesta a tierra
  | "cargas"        // Cargas especiales (IRVE, FV)
  | "diagrama"      // Diagrama unilineal (live preview SVG)
  | "memoria"       // Vista previa Memoria Técnica
  | "validacion"    // Auditoría SEC en tiempo real
  | "docs";         // Documentos generados

const TAB_LABELS: Record<PlanillaTab, string> = {
  datos:         "1. Datos",
  tableros:      "2. Tableros",
  alimentadores: "3. Alimentadores",
  tierra:        "4. Tierra",
  cargas:        "5. Cargas Esp.",
  diagrama:      "6. Diagrama",
  memoria:       "7. Memoria",
  validacion:    "8. Validación",
  docs:          "9. Documentos",
};
```

### 6.3 Componentes clave

```
src/components/electrical/
├── ElectricalShell.tsx          # Layout: tabs + sidebar + contenido
├── tabs/
│   ├── PlanillaDatosTab.tsx     # Header de la planilla (titular, instalador, etc.)
│   ├── TablerosTab.tsx          # CRUD de tableros + circuitos
│   │   └── CircuitoEditor.tsx  # Editor inline de un circuito
│   ├── AlimentadoresTab.tsx     # Lista + editor de alimentadores
│   ├── TierraTab.tsx            # Editor del sistema PAT
│   ├── CargasEspecialesTab.tsx # Editor IRVE / Solar FV
│   ├── DiagramaTab.tsx          # SVG live preview + exportar
│   ├── MemoriaTab.tsx           # Preview de la memoria técnica
│   ├── ValidacionTab.tsx        # Dashboard de auditoría SEC
│   └── DocumentosTab.tsx        # PDFs generados + descarga
├── blocks/
│   ├── TableroCard.tsx          # Card de resumen de tablero
│   ├── CircuitoFila.tsx         # Fila de circuito en tabla editable
│   ├── AlimentadorCard.tsx      # Card de resumen de alimentador
│   ├── InfraccionBadge.tsx      # Badge de infracción normativa
│   ├── CumplimientoBar.tsx      # Barra de % cumplimiento por RIC
│   └── SecSummaryCard.tsx       # Card resumen ejecutivo SEC
├── diagrams/
│   ├── UnilinealDiagram.tsx     # Componente React que renderiza SVG
│   ├── TierraDiagram.tsx        # Componente React diagrama PAT
│   └── DiagramExportMenu.tsx    # Menú: SVG / PNG / PDF
└── dialogs/
    ├── AgregarTableroDialog.tsx
    ├── AgregarCircuitoDialog.tsx
    ├── AgregarAlimentadorDialog.tsx
    └── ConfirmarCertificacionDialog.tsx
```

### 6.4 Store (Zustand)

```typescript
// src/hooks/usePlanillaElectricaStore.ts

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { PlanillaElectricaSEC, TableroSEC, CircuitoSEC } from "@/lib/domain/electric/secPlanillaTypes";
import { SecEngineResult } from "@/lib/engines/electricUnified";

interface PlanillaElectricaStore {
  // ── Estado ───────────────────────────────────────────────────────────────
  planilla: PlanillaElectricaSEC | null;
  engineResult: SecEngineResult | null;
  activeTab: PlanillaTab;
  isDirty: boolean;
  isCalculating: boolean;

  // ── Acciones ─────────────────────────────────────────────────────────────
  initPlanilla: (proyectoId: string, licenseType: SECLicenseType) => void;
  loadPlanilla: (id: string) => Promise<void>;
  savePlanilla: () => Promise<void>;
  setActiveTab: (tab: PlanillaTab) => void;

  // ── Tableros ──────────────────────────────────────────────────────────────
  agregarTablero: (tablero: Omit<TableroSEC, "auditResult">) => void;
  actualizarTablero: (id: string, updates: Partial<TableroSEC>) => void;
  eliminarTablero: (id: string) => void;

  // ── Circuitos ─────────────────────────────────────────────────────────────
  agregarCircuito: (tableroId: string, circuito: Omit<CircuitoSEC, "auditResult">) => void;
  actualizarCircuito: (tableroId: string, circuitoId: string, updates: Partial<CircuitoSEC>) => void;
  eliminarCircuito: (tableroId: string, circuitoId: string) => void;

  // ── Cálculo ───────────────────────────────────────────────────────────────
  ejecutarCalculo: () => Promise<SecEngineResult>;
  generarDocumentos: () => Promise<void>;

  // ── Validación ─────────────────────────────────────────────────────────────
  obtenerInfracciones: () => InfraccionSEC[];
  obtenerAdvertencias: () => AdvertenciaSEC[];
  obtenerCumplimiento: () => Record<string, number>; // Por RIC: %
}
```

---

## 7. Repositorio Firestore

```typescript
// src/lib/repositories/PlanillaElectricaRepository.ts

export class PlanillaElectricaRepository {
  private readonly path = (proyectoId: string, planillaId: string) =>
    `proyectos/${proyectoId}/planillas_electricas/${planillaId}`;

  async create(proyectoId: string, data: Omit<PlanillaElectricaSEC, "id">): Promise<string> {
    // Genera ID: planilla_${Date.now()}
  }

  async getById(proyectoId: string, planillaId: string): Promise<PlanillaElectricaSEC | null> {
    // getDoc → mapear a tipo
  }

  async update(proyectoId: string, planillaId: string, data: Partial<PlanillaElectricaSEC>): Promise<void> {
    // updateDoc con merge
  }

  async listByProyecto(proyectoId: string): Promise<PlanillaElectricaSEC[]> {
    // collectionGroup query o query(planillas_electricas, where proyectoId == ...)
  }

  async delete(proyectoId: string, planillaId: string): Promise<void> {
    // deleteDoc
  }

  async uploadDiagrama(
    proyectoId: string,
    planillaId: string,
    svgBlob: Blob,
    formato: "svg" | "png" | "pdf",
  ): Promise<string> {
    // Firebase Storage: `proyectos/${proyectoId}/electricos/${planillaId}/diagrama.${formato}`
    // Retorna URL pública
  }

  async uploadMemoriaTecnica(
    proyectoId: string,
    planillaId: string,
    pdfBlob: Blob,
  ): Promise<string> {
    // Firebase Storage: `proyectos/${proyectoId}/electricos/${planillaId}/memoria_TE${type}.pdf`
    // Retorna URL pública
  }
}
```

---

## 8. Implementación — Fases Recomendadas

### Fase 1: Fundamentos (2-3 días) — ✅ Completada 05-ago-2026, con 3 desvíos respecto al diseño original

- [x] Crear `secPlanillaTypes.ts` (el schema completo) — `src/lib/domain/electric/secPlanillaTypes.ts`
- [x] Crear `secLicenseTypes.ts` (catálogo de licencias SEC) — `src/lib/domain/electric/secLicenseTypes.ts`.
      **Corrección aplicada al catálogo de TE5** (el §0 de este mismo documento ya
      detectaba el problema pero el catálogo de §1.2 no había quedado
      actualizado): se retiró la cita a "RIC N°15" (no existe — confirmado en
      §0.5) y se corrigió que DS N°244/2021 no es el reglamento eléctrico de
      la instalación (eso es DS N°8/2019 — §0.1), sino el reglamento de Net
      Billing aplicable aparte. Se agregó `normativaVerificada: boolean` por
      entrada — TE4 y TE5 quedan en `false` (pendiente verificación directa
      contra PDF oficial SEC antes de citarlas en un documento legal).
- [x] Crear `usePlanillaElectricaStore` (Zustand) — `src/hooks/usePlanillaElectricaStore.ts`.
      **Desvío:** el plan decía "Actualizar `ElectricalStore` →
      `usePlanillaElectricaStore`", asumiendo que `ElectricalStore` era el
      store en uso por la UI eléctrica actual. **No lo es** —
      `src/hooks/useElectricalStore.ts` es un "Calculador Eléctrico" de 7
      módulos (tablero/conductor/caída/iluminación/alimentador/IP/BPC)
      completo y bien hecho, pero **huérfano: ningún componente lo importa**.
      Se dejó intacto (no se tocó ni se borró — es código real, útil para una
      futura calculadora rápida en `/dashboard/herramientas/`, fuera del
      alcance de esta fase) y se creó el store nuevo desde cero contra los
      tipos de `secPlanillaTypes.ts`.
- [x] Crear `PlanillaElectricaRepository.ts` — `src/lib/repositories/PlanillaElectricaRepository.ts`.
      Ruta confirmada contra `DATA_MODEL.md`: `proyectos/{proyectoId}/planillas_electricas/`
      (nivel Proyecto, patrón canónico — no el path anidado
      `organizaciones/{orgId}/proyectos/...` que usa `IngenieriaRepository.ts`,
      documentado como deuda técnica D4). Ya cubierta por el catch-all de
      `firestore.rules` (`match /proyectos/{proyectoId}/{path=**}`) — cero
      cambios de reglas necesarios. CRUD básico únicamente:
      `uploadDiagrama`/`uploadMemoriaTecnica` del diseño original se
      posponen a Fases 4-5 (no existe todavía qué subir).
- [ ] **Migrar la UI existente (`electrico/page.tsx`) a nueva estructura —
      DIFERIDO A PROPÓSITO.** `electrico/page.tsx` (vía `MemoriaElectrica` +
      `useElectricalState`) es una herramienta real y en uso hoy, con su
      propio motor de auditoría RIC funcionando. Reemplazar su persistencia
      y estado por la nueva estructura es un cambio de UI grande y
      arriesgado para hacerlo en la misma pasada que crea los cimientos —
      se deja para después de que el motor unificado (Fase 2) esté probado
      con tests, para no romper la única herramienta eléctrica que
      actualmente funciona de punta a punta.

Tests: `src/__tests__/secPlanillaElectrica.test.ts` (18 tests — catálogo de
licencias + mutaciones puras del store). `npx tsc --noEmit` limpio, suite
completa 389/389, `npm run lint` sin errores en los archivos nuevos.

### Fase 2: Motor Unificado (2 días) — ✅ Parcial 06-ago-2026 (tableros + alimentadores; tierra diferida)

- [x] Crear `electricUnified.ts` (orquesta los motores existentes) —
      `src/lib/domain/electric/electricUnified.ts`. `auditarTablero()` +
      `auditarAlimentador()` + `auditarPlanillaCompleta()`. Corrección de
      paso: `PlanillaHeader` se había quedado sin `tipoEdificio` en Fase 1
      (el schema original sí lo traía) — necesario para el factor de
      demanda RIC N°3 Tabla 3.1 de `calculateFeeder`. Se agregó también
      `temperaturaAmbC`/`numCondDucto` a `AlimentadorSEC` (inputs que el
      motor exige y el schema de Fase 1 no tenía).
- [ ] Implementar `tierra.ts` (cálculo PAT completo) — **diferido**.
      `ElectricalEngine` no tiene ningún método de resistencia de puesta a
      tierra hoy (verificado: cero menciones de "tierra"/PAT en
      `electric.ts` fuera del conductor de protección de circuitos). No es
      "ampliar existente" como decía el plan — es escribir un motor nuevo
      desde cero (fórmula de electrodo vertical, Dwight, etc.). Se deja
      para su propia pasada en vez de improvisarlo dentro de esta.
- [x] Tests unitarios con Vitest — `src/__tests__/electricUnified.test.ts`
      (8 tests: mapeo circuito↔resultado sin cruces, ΔV, factor de demanda,
      inmutabilidad). No revalidan límites normativos (ya cubiertos por
      `electric.test.ts`) — solo la orquestación.
- Cortocircuito/IRVE/Solar FV quedan en Fase 3 tal como estaba planeado.

### Fase 3: Motor de Cortocircuito + IRVE + Solar FV (2 días)
- [ ] `cortocircuito.ts` — IEC 60909 (verificar статьи RIC aplicables)
- [ ] `irve.ts` — ⚠️ RIC N°15/N°13/N°18 — verificar contenido oficial SEC antes de implementar
- [ ] `solarFV.ts` — ⚠️ RIC N°18 + RIC N°13 — verificar contenido oficial SEC antes de implementar

### Fase 4: Diagramas SVG (2-3 días)
- [ ] `ElectricalDiagramGenerator.ts` (clase generadora)
- [ ] Componentes React: `UnilinealDiagram.tsx`, `TierraDiagram.tsx`
- [ ] Exportar: SVG download, PNG, PDF

### Fase 5: Memoria Técnica (2 días)
- [ ] `MemoriaTecnicaGenerator.ts` (jsPDF)
- [ ] Preview en UI (`MemoriaTab.tsx`)
- [ ] Generar + descargar

### Fase 6: Validación SEC + Documentos (2 días)
- [ ] `ValidacionTab.tsx` (dashboard de cumplimiento por RIC)
- [ ] `DocumentosTab.tsx` (gestión de archivos generados)
- [ ] Integrar con Firebase Storage

### Fase 7: Polish + Testing (1-2 días)
- [ ] Tests E2E con Playwright
- [ ] Validación de formularios (Zod)
- [ ] Responsive layout
- [ ] Print styles para PDF

---

## 9. Dependencias Nuevas

```json
{
  "dependencies": {
    "jspdf": "^2.5.1",
    "uuid": "^9.0.0",
    "zustand": "^5.0.0"
  },
  "devDependencies": {
    "@types/uuid": "^9.0.0"
  }
}
```

---

## 10. Verificación Normativa — Checklist por Licencia

### TE1 (Automatizable SEC)
```
✅ RIC N°1: Empalme monofásico normalizado
✅ RIC N°2: Protección general + diferencial 30mA
✅ RIC N°3: Factor de demanda casa habitación
✅ RIC N°4: Conductor H07Z1-K, sección mínima, caída ≤ 5%
✅ RIC N°5: PAT ≤ 20Ω
```

### TE2 (Automatizable SEC + Diagrama)
```
✅ Todos los anteriores +
✅ Diagrama unilineal (SVG → PDF)
✅ Memoria Técnica TE2
✅ Cuadro de cargas formal
```

### TE3 / TE4 (Revisión SEC obligatoria)
```
✅ Todos los anteriores +
✅ Motor cortocircuito (IEC 60909)
✅ Motor IRVE si aplica
✅ Plano de ubicación en terreno
✅ Protocolo de aislación (Megger)
✅ Protocolo de PAT (Telurímetro)
```

### TE5 (Generación Distribuida — RIC N°18 + RIC N°13)
```
✅ Todos los anteriores +
✅ Motor IRVE (RIC N°15/RIC N°13 — ⚠️ verificar pliego específico)
✅ Motor Solar FV (RIC N°18 — ⚠️ verificar contenido)
✅ Balance de cargas dinámico
✅ Medidor bidireccional
✅ Protección anti-isla (inversor)
```

---

## 11. Testing — Plan de Pruebas

```typescript
// src/__tests__/engines/electricUnified.test.ts

describe("electricUnified", () => {
  it("calculates TE1 vivienda correctly", () => {
    // 7kW installed → FD 100% → 7kW demanded → 32A
    // → empalme 32A monofásico
    // → cumple RIC N°3 + N°4 + N°5
  });

  it("escalates to trifásico when > 13kW demanded", () => {
    // 15kW installed → FD → 7.5kW demanded (3-120kW @ 35%)
    // → > 13kW → trifásico requerido
  });

  it("detects ΔV infraction on long circuit", () => {
    // 4mm² @ 20m → >3% terminal → advertencia
    // 4mm² @ 40m → >5% total → infracción
  });

  it("recommends RCD 30mA for residential", () => {
    // RIC N°5: sensibilidad 30mA en vivienda
  });
});

describe("cortocircuito", () => {
  it("calculates Ik correctly — IEC 60909", () => {
    // 160kVA transformer, uk=4.5%, 100m of 16mm² Cu
    // Ik" = U / (Z_trans + Z_cable)
  });

  it("verifies thermal withstand of conductor", () => {
    // k²·S² ≥ Ik²·t → cumple/incumple
  });
});

describe("irve", () => {
  it("requires IRVE when > 10 parking lots — DS244", () => {
    // 20 estacionamientos → 2 puntos carga mínimos
  });

  it("calculates dynamic load balancing", () => {
    // Empalme 32A / 7kW, cargas preexistentes 5kW
    // → IRVE disponible 2kW máximo
  });
});
```
