/// ═══════════════════════════════════════════════════════════════════════════
///  OBRAPRO CHILE — MOTOR DE CÁLCULO (Fable 5)
///
///  Funciones 100% puras: Proyecto (inmutable) → ResultadoProyecto.
///  Cascada reactiva completa:
///
///    Línea de cubicación (NCh353)
///        └─► Cantidad de Partida (3 decimales)
///              ├─► Precio Unitario APU (2 dec) ─► Costo Partida ─► Total CLP
///              └─► Duración de Tarea (cantidad × rendimiento / cuadrillas)
///                      └─► CPM: pasada adelante → atrás → holguras → ruta crítica
///
///  Sin librerías externas de .NET: solo List, Map, Set, Option, Result.
/// ═══════════════════════════════════════════════════════════════════════════
module ObraPro.Core.Engine

open ObraPro.Core.Domain

// ─────────────────────────────────────────────────────────────────────────────
//  REDONDEOS NORMATIVOS
//  Implementación explícita "mitad hacia arriba" (away-from-zero): evita la
//  ambigüedad entre el redondeo bancario de .NET y Math.round de JS.
// ─────────────────────────────────────────────────────────────────────────────

let private redondearA (decimales: int) (valor: float) : float =
    let factor = 10.0 ** float decimales
    let signo = if valor < 0.0 then -1.0 else 1.0
    signo * floor (abs valor * factor + 0.5) / factor

/// Cantidades cubicadas — 3 decimales (estándar SERVIU/MINVU)
let redondearCantidad : float -> float = redondearA 3
/// Precios unitarios — 2 decimales CLP
let redondearPrecio : float -> float = redondearA 2
/// Cierre de presupuesto — CLP entero, sin decimales
let redondearClp : float -> float = redondearA 0

/// Tolerancia numérica para comparar holguras con cero (artefactos de float)
[<Literal>]
let private EpsilonHolgura = 1e-6

// ═════════════════════════════════════════════════════════════════════════════
//  1. CUBICACIONES — NCh353
// ═════════════════════════════════════════════════════════════════════════════

[<RequireQualifiedAccess>]
module Cubicacion =

    /// Cantidad de una línea con precisión teórica de planos.
    /// Dimensión ausente = factor neutro 1.0. Descuentos NCh353 restan.
    let cantidadLinea (linea: LineaCubicacion) : float =
        let dim = Option.defaultValue 1.0
        let bruto =
            linea.NumeroElementos
            * dim linea.Largo
            * dim linea.Ancho
            * dim linea.Alto
        if linea.EsDescuento then -bruto else bruto

    /// Subtotal de una sub-planilla (eje / piso / sector).
    /// SIN redondeo intermedio: la precisión teórica se conserva hasta
    /// el cierre de la partida (NCh353).
    let subtotal (subPlanilla: SubPlanilla) : float =
        subPlanilla.Lineas |> List.sumBy cantidadLinea

    /// Cantidad final de la partida: suma de sub-planillas, redondeo
    /// único a 3 decimales. Los descuentos no pueden dejar saldo negativo.
    let cantidadPartida (subPlanillas: SubPlanilla list) : float =
        subPlanillas
        |> List.sumBy subtotal
        |> max 0.0
        |> redondearCantidad

// ═════════════════════════════════════════════════════════════════════════════
//  2. APU Y PRESUPUESTO
// ═════════════════════════════════════════════════════════════════════════════

[<RequireQualifiedAccess>]
module Apu =

    /// Costo de un recurso por unidad de partida:
    ///   precio × rendimiento × (1 + pérdida) × (1 + leyes sociales si es MO)
    let costoRecurso (leyesSociales: float) (recurso: RecursoApu) : float =
        let factorPerdida = 1.0 + recurso.PorcentajePerdida
        let factorLeyes =
            match recurso.Tipo with
            | ManoDeObra -> 1.0 + leyesSociales
            | Material | Maquinaria | Subcontrato -> 1.0
        recurso.PrecioUnitario * recurso.Rendimiento * factorPerdida * factorLeyes

    /// Precio unitario de la partida — redondeado a 2 decimales (CLP).
    let precioUnitario (leyesSociales: float) (apu: Apu) : float =
        apu.Recursos
        |> List.sumBy (costoRecurso leyesSociales)
        |> redondearPrecio

    let private etiquetaTipo (tipo: TipoRecurso) : string =
        match tipo with
        | Material    -> "material"
        | ManoDeObra  -> "manoDeObra"
        | Maquinaria  -> "maquinaria"
        | Subcontrato -> "subcontrato"

    /// Desglose del costo total de la partida por tipo de recurso
    /// (insumo directo para dashboards y curvas de recursos).
    let desglosePorTipo (leyesSociales: float) (cantidad: float) (apu: Apu) : Map<string, float> =
        apu.Recursos
        |> List.fold (fun acc recurso ->
            let clave = etiquetaTipo recurso.Tipo
            let costo = costoRecurso leyesSociales recurso * cantidad
            let previo = Map.tryFind clave acc |> Option.defaultValue 0.0
            Map.add clave (previo + costo) acc)
            Map.empty
        |> Map.map (fun _ v -> redondearClp v)

[<RequireQualifiedAccess>]
module Presupuesto =

    /// Resuelve la cantidad de una partida: cubicación NCh353 si existe;
    /// si no, cantidad manual (partidas gl); si no, 0.
    let cantidadDe (proyecto: Proyecto) (partida: Partida) : float =
        match Map.tryFind partida.Codigo proyecto.Cubicaciones with
        | Some subPlanillas -> Cubicacion.cantidadPartida subPlanillas
        | None -> partida.CantidadManual |> Option.defaultValue 0.0

    /// Calcula la partida completa: cantidad → PU → costo CLP entero.
    let calcularPartida (proyecto: Proyecto) (partida: Partida) : PartidaCalculada =
        let leyes = proyecto.Parametros.LeyesSociales
        let cantidad = cantidadDe proyecto partida
        let pu = Apu.precioUnitario leyes partida.Apu
        {
            Codigo         = partida.Codigo
            Descripcion    = partida.Descripcion
            Unidad         = partida.Unidad
            Cantidad       = cantidad
            PrecioUnitario = pu
            CostoTotalClp  = redondearClp (cantidad * pu)
            CostoPorTipo   = Apu.desglosePorTipo leyes cantidad partida.Apu
        }

// ═════════════════════════════════════════════════════════════════════════════
//  3. PROGRAMACIÓN — MOTOR CPM (Diagrama de Precedencias)
// ═════════════════════════════════════════════════════════════════════════════

[<RequireQualifiedAccess>]
module Cpm =

    /// Duración derivada de la cascada presupuesto → programación:
    ///   Duración = (CantidadTotal × RendimientoCuadrilla) / CuadrillasAsignadas
    /// `DuracionManualDias` tiene prioridad (hitos / partidas gl).
    let duracionDias (cantidadPartida: float) (tarea: Tarea) : float =
        match tarea.DuracionManualDias with
        | Some dias -> max 0.0 dias
        | None ->
            if tarea.CuadrillasAsignadas <= 0.0 then 0.0
            else (cantidadPartida * tarea.RendimientoCuadrilla) / tarea.CuadrillasAsignadas

    /// Valida que toda predecesora exista en el grafo.
    let private validarReferencias (tareas: Tarea list) : Result<unit, ErrorMotor> =
        let ids = tareas |> List.map (fun t -> t.Id) |> Set.ofList
        let invalida =
            tareas
            |> List.tryPick (fun t ->
                t.Predecesoras
                |> List.tryPick (fun p ->
                    if Set.contains p.TareaId ids then None
                    else Some (PredecesoraInexistente (t.Id, p.TareaId))))
        match invalida with
        | Some error -> Error error
        | None -> Ok ()

    /// Orden topológico (algoritmo de Kahn) sobre estructuras inmutables.
    /// Detecta ciclos: si quedan tareas sin ordenar, el grafo es cíclico.
    let private ordenTopologico (tareas: Tarea list) : Result<TareaId list, ErrorMotor> =
        let sucesores : Map<TareaId, TareaId list> =
            tareas
            |> List.fold (fun acc t ->
                t.Predecesoras
                |> List.fold (fun acc p ->
                    let previos = Map.tryFind p.TareaId acc |> Option.defaultValue []
                    Map.add p.TareaId (t.Id :: previos) acc)
                    acc)
                Map.empty

        let gradoEntrada : Map<TareaId, int> =
            tareas |> List.map (fun t -> t.Id, List.length t.Predecesoras) |> Map.ofList

        let inicial =
            tareas |> List.choose (fun t -> if List.isEmpty t.Predecesoras then Some t.Id else None)

        let rec procesar cola grados ordenInvertido =
            match cola with
            | [] -> List.rev ordenInvertido
            | id :: resto ->
                let liberadas, grados' =
                    Map.tryFind id sucesores
                    |> Option.defaultValue []
                    |> List.fold (fun (libres, g) sucesor ->
                        let grado = Map.find sucesor g - 1
                        let g' = Map.add sucesor grado g
                        if grado = 0 then sucesor :: libres, g' else libres, g')
                        ([], grados)
                procesar (liberadas @ resto) grados' (id :: ordenInvertido)

        let orden = procesar inicial gradoEntrada []
        if List.length orden = List.length tareas then
            Ok orden
        else
            let ordenadas = Set.ofList orden
            let enCiclo =
                tareas |> List.choose (fun t ->
                    if Set.contains t.Id ordenadas then None else Some t.Id)
            Error (CicloEnProgramacion enCiclo)

    /// Pasada hacia adelante: ES/EF en orden topológico.
    ///   FS: ES_sucesora ≥ EF_predecesora
    ///   SS: ES_sucesora ≥ ES_predecesora
    let private pasadaAdelante
        (porId: Map<TareaId, Tarea>)
        (duraciones: Map<TareaId, float>)
        (orden: TareaId list)
        : Map<TareaId, float * float> =
        orden
        |> List.fold (fun acc id ->
            let tarea = Map.find id porId
            let es =
                match tarea.Predecesoras with
                | [] -> 0.0
                | preds ->
                    preds
                    |> List.map (fun p ->
                        let esPred, efPred = Map.find p.TareaId acc
                        match p.Tipo with
                        | FS -> efPred
                        | SS -> esPred)
                    |> List.max
            let ef = es + Map.find id duraciones
            Map.add id (es, ef) acc)
            Map.empty

    /// Pasada hacia atrás: LS/LF en orden topológico inverso.
    /// Restricciones impuestas por cada sucesora `s` sobre la tarea `t`:
    ///   FS: LF_t ≤ LS_s
    ///   SS: LS_t ≤ LS_s  ⟺  LF_t ≤ LS_s + Duración_t
    let private pasadaAtras
        (duraciones: Map<TareaId, float>)
        (sucesorasConRelacion: Map<TareaId, (TareaId * TipoRelacion) list>)
        (finProyecto: float)
        (ordenInverso: TareaId list)
        : Map<TareaId, float * float> =
        ordenInverso
        |> List.fold (fun acc id ->
            let duracion = Map.find id duraciones
            let lf =
                match Map.tryFind id sucesorasConRelacion |> Option.defaultValue [] with
                | [] -> finProyecto
                | sucesoras ->
                    sucesoras
                    |> List.map (fun (idSucesora, tipo) ->
                        let lsSucesora, _ = Map.find idSucesora acc
                        match tipo with
                        | FS -> lsSucesora
                        | SS -> lsSucesora + duracion)
                    |> List.min
            Map.add id (lf - duracion, lf) acc)
            Map.empty

    /// Ejecuta el CPM completo. Entrada: tareas + cantidades de partida.
    /// Salida: tareas calculadas (ES/EF/LS/LF/TF/crítica) en orden topológico.
    let calcular
        (cantidadesPorPartida: Map<PartidaCodigo, float>)
        (tareas: Tarea list)
        : Result<TareaCalculada list, ErrorMotor> =

        match validarReferencias tareas with
        | Error e -> Error e
        | Ok () ->

        match ordenTopologico tareas with
        | Error e -> Error e
        | Ok orden ->

        let porId = tareas |> List.map (fun t -> t.Id, t) |> Map.ofList

        let duraciones : Map<TareaId, float> =
            tareas
            |> List.map (fun t ->
                let cantidad =
                    Map.tryFind t.CodigoPartida cantidadesPorPartida
                    |> Option.defaultValue 0.0
                t.Id, duracionDias cantidad t)
            |> Map.ofList

        // Mapa inverso del grafo: predecesora → [(sucesora, tipoRelación)]
        let sucesorasConRelacion : Map<TareaId, (TareaId * TipoRelacion) list> =
            tareas
            |> List.fold (fun acc t ->
                t.Predecesoras
                |> List.fold (fun acc p ->
                    let previos = Map.tryFind p.TareaId acc |> Option.defaultValue []
                    Map.add p.TareaId ((t.Id, p.Tipo) :: previos) acc)
                    acc)
                Map.empty

        let adelante = pasadaAdelante porId duraciones orden

        let finProyecto =
            if Map.isEmpty adelante then 0.0
            else adelante |> Map.toList |> List.map (fun (_, (_, ef)) -> ef) |> List.max

        let atras = pasadaAtras duraciones sucesorasConRelacion finProyecto (List.rev orden)

        let calculadas =
            orden
            |> List.map (fun id ->
                let tarea = Map.find id porId
                let es, ef = Map.find id adelante
                let ls, lf = Map.find id atras
                let holgura = ls - es
                {
                    Id            = tarea.Id
                    CodigoPartida = tarea.CodigoPartida
                    Descripcion   = tarea.Descripcion
                    DuracionDias  = Map.find id duraciones
                    ES = es; EF = ef; LS = ls; LF = lf
                    HolguraTotal  = holgura
                    EsRutaCritica = abs holgura < EpsilonHolgura
                })

        Ok calculadas

// ═════════════════════════════════════════════════════════════════════════════
//  4. EFECTO CASCADA — RECÁLCULO INTEGRAL
// ═════════════════════════════════════════════════════════════════════════════

[<RequireQualifiedAccess>]
module Motor =

    /// Valida que cada tarea apunte a una partida existente del itemizado.
    let private validarVinculos (proyecto: Proyecto) : Result<unit, ErrorMotor> =
        let codigos = proyecto.Partidas |> List.map (fun p -> p.Codigo) |> Set.ofList
        let invalido =
            proyecto.Tareas
            |> List.tryPick (fun t ->
                if Set.contains t.CodigoPartida codigos then None
                else Some (PartidaInexistente (t.Id, t.CodigoPartida)))
        match invalido with
        | Some error -> Error error
        | None -> Ok ()

    /// ÚNICO punto de entrada del recálculo. Pura y determinista:
    /// el mismo Proyecto produce siempre el mismo ResultadoProyecto.
    ///
    /// Cascada: cubicaciones → cantidades → costos → duraciones → CPM.
    /// Diseñada para correr completa en milisegundos en cada keystroke
    /// (los presupuestos reales rara vez superan ~5.000 partidas).
    let recalcular (proyecto: Proyecto) : Result<ResultadoProyecto, ErrorMotor> =
        match validarVinculos proyecto with
        | Error e -> Error e
        | Ok () ->

        // 1+2. NCh353 → APU → costos
        let partidasCalculadas =
            proyecto.Partidas |> List.map (Presupuesto.calcularPartida proyecto)

        let totalClp =
            partidasCalculadas
            |> List.sumBy (fun p -> p.CostoTotalClp)
            |> redondearClp

        let cantidades : Map<PartidaCodigo, float> =
            partidasCalculadas
            |> List.map (fun p -> p.Codigo, p.Cantidad)
            |> Map.ofList

        // 3. Cantidades → duraciones → CPM
        match Cpm.calcular cantidades proyecto.Tareas with
        | Error e -> Error e
        | Ok programacion ->

        let duracionProyecto =
            match programacion with
            | [] -> 0.0
            | ts -> ts |> List.map (fun t -> t.EF) |> List.max

        let rutaCritica =
            programacion
            |> List.filter (fun t -> t.EsRutaCritica)
            |> List.sortBy (fun t -> t.ES)
            |> List.map (fun t -> t.Id)

        Ok {
            Partidas             = partidasCalculadas
            TotalPresupuestoClp  = totalClp
            Programacion         = programacion
            DuracionProyectoDias = duracionProyecto
            RutaCritica          = rutaCritica
        }

    // ─────────────────────────────────────────────────────────────────────────
    //  EDICIONES PUNTUALES (API para la UI / Zustand)
    //  Cada edición devuelve (ProyectoNuevo, ResultadoNuevo): la UI reemplaza
    //  ambos snapshots de forma atómica — reactividad instantánea.
    // ─────────────────────────────────────────────────────────────────────────

    /// Reemplaza una línea de cubicación y dispara la cascada completa:
    /// dimensión → cantidad partida → costo presupuesto → duración → CPM.
    let actualizarLineaCubicacion
        (codigo: PartidaCodigo)
        (subPlanillaId: string)
        (indiceLinea: int)
        (lineaNueva: LineaCubicacion)
        (proyecto: Proyecto)
        : Result<Proyecto * ResultadoProyecto, ErrorMotor> =

        let actualizarSubPlanilla (sp: SubPlanilla) =
            if sp.Id <> subPlanillaId then sp
            else
                { sp with
                    Lineas =
                        sp.Lineas
                        |> List.mapi (fun i linea ->
                            if i = indiceLinea then lineaNueva else linea) }

        let cubicaciones' =
            proyecto.Cubicaciones
            |> Map.change codigo (Option.map (List.map actualizarSubPlanilla))

        let proyecto' = { proyecto with Cubicaciones = cubicaciones' }
        recalcular proyecto' |> Result.map (fun resultado -> proyecto', resultado)

    /// Reasigna cuadrillas a una tarea: cambia su duración y recalcula el CPM.
    let actualizarCuadrillas
        (tareaId: TareaId)
        (cuadrillas: float)
        (proyecto: Proyecto)
        : Result<Proyecto * ResultadoProyecto, ErrorMotor> =

        let tareas' =
            proyecto.Tareas
            |> List.map (fun t ->
                if t.Id = tareaId then { t with CuadrillasAsignadas = max 0.0 cuadrillas }
                else t)

        let proyecto' = { proyecto with Tareas = tareas' }
        recalcular proyecto' |> Result.map (fun resultado -> proyecto', resultado)

    /// Actualiza el precio de un recurso en el APU de una partida
    /// (ej: alza del acero) y propaga al costo total y al presupuesto.
    let actualizarPrecioRecurso
        (codigo: PartidaCodigo)
        (recursoId: RecursoId)
        (precioNuevo: float)
        (proyecto: Proyecto)
        : Result<Proyecto * ResultadoProyecto, ErrorMotor> =

        let partidas' =
            proyecto.Partidas
            |> List.map (fun p ->
                if p.Codigo <> codigo then p
                else
                    { p with
                        Apu =
                            { p.Apu with
                                Recursos =
                                    p.Apu.Recursos
                                    |> List.map (fun r ->
                                        if r.Id = recursoId then { r with PrecioUnitario = max 0.0 precioNuevo }
                                        else r) } })

        let proyecto' = { proyecto with Partidas = partidas' }
        recalcular proyecto' |> Result.map (fun resultado -> proyecto', resultado)
