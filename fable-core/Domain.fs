/// ═══════════════════════════════════════════════════════════════════════════
///  OBRAPRO CHILE — NÚCLEO DE DOMINIO (Fable 5)
///
///  Modelo inmutable que une tres mundos:
///    1. Cubicaciones (NCh353)
///    2. APU / Presupuestos (estándar chileno)
///    3. Programación de obra (CPM / Diagrama de Precedencias)
///
///  Reglas de diseño:
///    · Solo estructuras nativas de F# (List, Map, Option, Result) —
///      100% compatible con Fable 5, sin dependencias .NET externas.
///    · Records inmutables + Discriminated Unions: estados ilegales
///      irrepresentables.
///    · `float` como tipo numérico (number en JS). Los redondeos normativos
///      se aplican SOLO en las fronteras de cálculo (ver Engine.fs).
///
///  Orden de compilación (.fsproj):
///    <Compile Include="Domain.fs" />
///    <Compile Include="Engine.fs" />
/// ═══════════════════════════════════════════════════════════════════════════
module ObraPro.Core.Domain

// ─────────────────────────────────────────────────────────────────────────────
//  IDENTIFICADORES FUERTEMENTE TIPADOS
//  Single-case DU: imposible cruzar un TareaId con un código de partida.
// ─────────────────────────────────────────────────────────────────────────────

type TareaId        = TareaId of string
type RecursoId      = RecursoId of string
/// Código jerárquico del itemizado, ej: "03.01.002"
type PartidaCodigo  = PartidaCodigo of string

// ─────────────────────────────────────────────────────────────────────────────
//  UNIDADES DE MEDIDA (itemizado chileno)
// ─────────────────────────────────────────────────────────────────────────────

type Unidad =
    | M     // metro lineal
    | M2    // metro cuadrado
    | M3    // metro cúbico
    | Kg    // kilogramo
    | Un    // unidad
    | Gl    // global

[<RequireQualifiedAccess>]
module Unidad =
    /// Código corto para UI / exportación
    let codigo (u: Unidad) : string =
        match u with
        | M -> "m" | M2 -> "m2" | M3 -> "m3"
        | Kg -> "kg" | Un -> "un" | Gl -> "gl"

// ─────────────────────────────────────────────────────────────────────────────
//  1. CUBICACIONES — NCh353
// ─────────────────────────────────────────────────────────────────────────────

/// Criterio de agrupación de una sub-planilla (NCh353 permite medir
/// por elementos, ejes, niveles o sectores).
type Agrupador =
    | Eje of string         // ej: Eje "A-A"
    | Piso of int           // ej: Piso 3
    | Sector of string      // ej: Sector "Bodega Norte"

/// Línea de medición con precisión teórica de planos.
/// Las dimensiones ausentes (`None`) actúan como factor neutro 1.0,
/// lo que permite cubicar en m (solo Largo), m2 (Largo×Ancho),
/// m3 (Largo×Ancho×Alto), kg o un (solo NumeroElementos × factor).
type LineaCubicacion = {
    Descripcion     : string
    /// N° de elementos iguales (ej: 12 pilares idénticos)
    NumeroElementos : float
    Largo           : float option
    Ancho           : float option
    Alto            : float option
    /// true = descuento NCh353 (vanos, pasadas de ducto): la línea RESTA
    EsDescuento     : bool
}

/// Sub-planilla: subtotal agrupado por eje, piso o sector.
type SubPlanilla = {
    Id        : string
    Agrupador : Agrupador
    Lineas    : LineaCubicacion list
}

// ─────────────────────────────────────────────────────────────────────────────
//  2. APU Y PRESUPUESTO — estándar chileno
// ─────────────────────────────────────────────────────────────────────────────

/// Clasificación de recursos. Solo `ManoDeObra` es afecta a Leyes Sociales.
type TipoRecurso =
    | Material
    | ManoDeObra
    | Maquinaria
    | Subcontrato

/// Recurso dentro de un Análisis de Precio Unitario.
type RecursoApu = {
    Id                : RecursoId
    Descripcion       : string
    Tipo              : TipoRecurso
    Unidad            : Unidad
    /// Precio CLP por unidad del recurso
    PrecioUnitario    : float
    /// Consumo del recurso por unidad de partida
    /// (ej: 7.2 kg de acero por m3 de hormigón; 0.85 HD de jornal por m2)
    Rendimiento       : float
    /// Fracción de pérdida: 0.05 = 5% (ej: hormigones, despunte de fierro)
    PorcentajePerdida : float
}

/// Análisis de Precio Unitario de una partida.
type Apu = {
    Recursos : RecursoApu list
}

/// Partida del itemizado. La cantidad NO vive aquí: proviene de la
/// cubicación (efecto cascada) o de `CantidadManual` (partidas "gl"
/// sin cubicación, ej: instalación de faenas).
type Partida = {
    Codigo         : PartidaCodigo
    Descripcion    : string
    Unidad         : Unidad
    Apu            : Apu
    /// Fallback cuando la partida no tiene cubicación asociada
    CantidadManual : float option
}

/// Parámetros globales del presupuesto.
type ParametrosPresupuesto = {
    /// Recargo de Leyes Sociales sobre Mano de Obra: 0.42 = 42%
    LeyesSociales : float
}

// ─────────────────────────────────────────────────────────────────────────────
//  3. PROGRAMACIÓN DE OBRA — CPM / Diagrama de Precedencias
// ─────────────────────────────────────────────────────────────────────────────

/// Tipo de relación de precedencia (Precedence Diagramming Method).
type TipoRelacion =
    | FS    // Fin a Comienzo  (Finish-to-Start)
    | SS    // Comienzo a Comienzo (Start-to-Start)

type Predecesora = {
    TareaId : TareaId
    Tipo    : TipoRelacion
}

/// Tarea de programación vinculada a una partida del presupuesto.
/// La duración NO se almacena: se deriva en el motor con
///   Duración = (CantidadTotal × RendimientoCuadrilla) / CuadrillasAsignadas
/// salvo override explícito (`DuracionManualDias`).
type Tarea = {
    Id                  : TareaId
    CodigoPartida       : PartidaCodigo
    Descripcion         : string
    /// Días-cuadrilla necesarios por unidad cubicada de la partida
    RendimientoCuadrilla : float
    CuadrillasAsignadas  : float
    /// Override para hitos o tareas sin vínculo de cantidad (partidas gl)
    DuracionManualDias   : float option
    Predecesoras         : Predecesora list
}

// ─────────────────────────────────────────────────────────────────────────────
//  ESTADO RAÍZ (entrada del motor)
// ─────────────────────────────────────────────────────────────────────────────

/// Snapshot inmutable completo del proyecto. Es la ÚNICA entrada del motor:
/// cualquier edición produce un Proyecto nuevo y un recálculo total
/// determinista (ideal para Zustand + Dexie: serializa directo a JSON).
type Proyecto = {
    Nombre       : string
    Parametros   : ParametrosPresupuesto
    Partidas     : Partida list
    /// Sub-planillas de cubicación agrupadas por partida
    Cubicaciones : Map<PartidaCodigo, SubPlanilla list>
    Tareas       : Tarea list
}

// ─────────────────────────────────────────────────────────────────────────────
//  RESULTADOS CALCULADOS (salida del motor — solo lectura para la UI)
// ─────────────────────────────────────────────────────────────────────────────

/// Partida con su cascada resuelta: cantidad NCh353 → precio APU → costo.
type PartidaCalculada = {
    Codigo         : PartidaCodigo
    Descripcion    : string
    Unidad         : Unidad
    /// Cantidad cubicada, redondeada a 3 decimales (SERVIU/MINVU)
    Cantidad       : float
    /// Precio unitario del APU, redondeado a 2 decimales (CLP)
    PrecioUnitario : float
    /// Costo total de la partida en CLP entero
    CostoTotalClp  : float
    /// Desglose del costo por tipo de recurso (para dashboards)
    CostoPorTipo   : Map<string, float>
}

/// Tarea con el resultado completo del CPM. Estructura plana:
/// cruza la frontera F#→JS como objeto simple para la grilla Gantt.
type TareaCalculada = {
    Id            : TareaId
    CodigoPartida : PartidaCodigo
    Descripcion   : string
    DuracionDias  : float
    ES            : float   // Early Start  — comienzo temprano
    EF            : float   // Early Finish — término temprano
    LS            : float   // Late Start   — comienzo tardío
    LF            : float   // Late Finish  — término tardío
    /// Holgura Total (TF = LS − ES)
    HolguraTotal  : float
    /// true ⟺ HolguraTotal = 0 (tolerancia numérica del motor)
    EsRutaCritica : bool
}

/// Resultado integral del recálculo en cascada.
type ResultadoProyecto = {
    Partidas             : PartidaCalculada list
    /// Cierre del presupuesto en CLP entero (sin decimales)
    TotalPresupuestoClp  : float
    Programacion         : TareaCalculada list
    DuracionProyectoDias : float
    /// Ids de tareas críticas en orden de ejecución
    RutaCritica          : TareaId list
}

/// Errores de dominio del motor — sin excepciones: todo es `Result`.
type ErrorMotor =
    /// Una tarea apunta a una partida que no existe en el itemizado
    | PartidaInexistente of tarea: TareaId * partida: PartidaCodigo
    /// Una predecesora referencia una tarea inexistente
    | PredecesoraInexistente of tarea: TareaId * predecesora: TareaId
    /// El grafo de precedencias contiene un ciclo (CPM imposible)
    | CicloEnProgramacion of tareasEnCiclo: TareaId list
