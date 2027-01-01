"use client";

/**
 * Pestaña «Charlas y AST»: registro de charlas de seguridad con asistencia y de
 * análisis seguros de trabajo. Funciona sin señal: lo guardado aparece de
 * inmediato y queda «Pendiente de enviar» hasta que el servidor confirma.
 */
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Copy, Pencil, Plus } from "lucide-react";
import {
  B2BBadge,
  B2BButton,
  B2BDetail,
  B2BPanel,
  B2BSectionTitle,
} from "@/components/b2b";
import { useAuth } from "@/contexts/AuthContext";
import type { IPERItem } from "@/lib/engines/sso";
import { fechaISOChile, formatFechaCL, formatFechaHoraChile } from "@/lib/formato";
import { esErrorPorPlan } from "@/lib/utils/errorConsultaApi";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { listarDotacion } from "@/lib/services/dotacionClient";
import { presupuestoMaestroService } from "@/lib/services/presupuestoMaestroService";
import { prevencionService, type Escritura } from "@/lib/services/prevencionService";
import {
  AST_VACIO,
  contarAsistentes,
  copiarAst,
  faltaronDeDotacion,
  ordenarPorFecha,
  resumenPrevencion,
  type Ast,
  type CharlaSeguridad,
  type DatosAst,
  type DatosCharla,
  type PersonaDotacion,
  type PersonaExterna,
  personasSinRut,
} from "@/lib/domain/obra/prevencion";
import { AstForm } from "./AstForm";
import { Encabezado, EstadoLista, type Coleccion } from "./CharlasAstPartes";
import { CharlaForm, type PartidaOpcion } from "./CharlaForm";
import type { DotacionObra } from "./SelectorPersonas";

const POR_PAGINA = 20;

const inicial = <T,>(): Coleccion<T> => ({ estado: "cargando", lista: [], soloCache: false });

const horaActualChile = () =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Santiago",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());

const nombres = (dotacion: PersonaDotacion[], externos: PersonaExterna[]) =>
  [
    ...dotacion.map((p) => p.nombre),
    ...externos.map((e) => (e.empresa ? `${e.nombre} (${e.empresa})` : e.nombre)),
  ].join(", ");

/** Avisa el resultado sin bloquear la pantalla mientras no haya señal. */
function avisarEscritura({ confirmacion }: Escritura, exito: string) {
  if (typeof navigator !== "undefined" && !navigator.onLine)
    toast.info("Guardado en este teléfono. Se enviará al volver la señal.");
  confirmacion.then(
    () => toast.success(exito),
    (err: unknown) =>
      toast.error(
        `No se guardó. ${mensajeErrorUsuario(err, "El servidor rechazó el registro. Vuelve a ingresarlo.")}`,
        { duration: Infinity },
      ),
  );
}

export default function CharlasAstTab({
  proyectoId,
  iperItems,
}: {
  proyectoId: string;
  iperItems: IPERItem[];
}) {
  const { user, sesion } = useAuth();
  const [charlas, setCharlas] = useState<Coleccion<CharlaSeguridad>>(inicial);
  const [asts, setAsts] = useState<Coleccion<Ast>>(inicial);
  const [dotacion, setDotacion] = useState<DotacionObra>({ estado: "cargando", lista: [] });
  const [partidas, setPartidas] = useState<PartidaOpcion[]>([]);
  const [formCharla, setFormCharla] = useState<{ id?: string; datos: DatosCharla } | null>(null);
  const [formAst, setFormAst] = useState<{ id?: string; datos: DatosAst } | null>(null);
  const [verCharlas, setVerCharlas] = useState(POR_PAGINA);
  const [verAst, setVerAst] = useState(POR_PAGINA);

  const hoy = fechaISOChile();
  const soloLectura = sesion?.rolTenancy === "lector";

  useEffect(() => {
    if (!proyectoId) return;
    const cortar = [
      prevencionService.suscribirCharlas(
        proyectoId,
        (lista, soloCache) => setCharlas({ estado: "ok", lista, soloCache }),
        () => setCharlas((p) => ({ ...p, estado: "error" })),
      ),
      prevencionService.suscribirAst(
        proyectoId,
        (lista, soloCache) => setAsts({ estado: "ok", lista, soloCache }),
        () => setAsts((p) => ({ ...p, estado: "error" })),
      ),
    ];
    return () => cortar.forEach((f) => f());
  }, [proyectoId]);

  useEffect(() => {
    if (!proyectoId) return;
    let vivo = true;
    const cargar = () => {
      // De la ficha solo se toma id y nombre: es lo único que se guarda.
      listarDotacion(proyectoId)
        .then((l) => {
          if (!vivo) return;
          const lista = personasSinRut(
            l
              .map((t) => ({ id: t.id, nombre: `${t.nombres} ${t.apellidos}`.trim() }))
              .sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
          );
          setDotacion({ estado: "ok", lista });
        })
        .catch((err: unknown) => {
          if (!vivo) return;
          const estado = esErrorPorPlan(err) ? "sin_plan" : "error";
          setDotacion((p) => (p.estado === "ok" ? p : { ...p, estado }));
        });
      presupuestoMaestroService
        .listPartidas(proyectoId)
        .then(
          (l) =>
            vivo &&
            setPartidas(
              l.map((p) => ({ id: p.id, nombre: [p.codigo, p.descripcion].filter(Boolean).join(" ") })),
            ),
        )
        .catch(() => undefined); // La partida es opcional: sin lista se guarda sin ella.
    };
    cargar();
    window.addEventListener("online", cargar);
    return () => {
      vivo = false;
      window.removeEventListener("online", cargar);
    };
  }, [proyectoId]);

  // Sin dotación (sin señal, sin permiso o fuera del plan) se ofrecen las personas ya registradas en la obra.
  const dotacionVisible = useMemo<DotacionObra>(() => {
    if (dotacion.estado !== "error" && dotacion.estado !== "sin_plan") return dotacion;
    const vistos = new Map<string, PersonaDotacion>();
    for (const p of [
      ...charlas.lista.flatMap((c) => c.asistentes),
      ...asts.lista.flatMap((a) => a.participantes),
    ])
      vistos.set(p.id, p);
    return {
      estado: dotacion.estado,
      lista: [...vistos.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
    };
  }, [dotacion, charlas.lista, asts.lista]);

  const resumen = resumenPrevencion(charlas.lista, asts.lista, hoy);
  const listaCharlas = useMemo(() => ordenarPorFecha(charlas.lista), [charlas.lista]);
  const listaAst = useMemo(() => ordenarPorFecha(asts.lista), [asts.lista]);

  const autor = {
    uid: user?.uid ?? "",
    nombre: user?.displayName || user?.email || "Usuario",
    organizationId: sesion?.organizationId ?? "",
  };

  const guardar = (escribir: () => Escritura, exito: string, cerrarForm: () => void) => {
    try {
      avisarEscritura(escribir(), exito);
      cerrarForm();
    } catch (err) {
      toast.error(mensajeErrorUsuario(err, "No se pudo guardar. Inténtalo de nuevo."));
    }
  };

  const nuevaCharla = () =>
    setFormCharla({
      datos: {
        fecha: hoy,
        hora: horaActualChile(),
        tema: "",
        relator: "",
        duracionMin: 0,
        contenido: "",
        partidaId: null,
        partidaNombre: null,
        asistentes: [],
        externos: [],
        dotacionTotal: null,
      },
    });

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <B2BSectionTitle numero="01" titulo="Charlas de seguridad" />
        <div className="flex flex-wrap items-center justify-between gap-4">
          {charlas.estado === "ok" && !(charlas.soloCache && !resumen.charlaHoy) ? (
            <B2BBadge tono={resumen.charlaHoy ? "ok" : "neutro"}>
              {resumen.charlaHoy ? "Charla de hoy registrada" : "Sin charla hoy"}
            </B2BBadge>
          ) : (
            <span />
          )}
          {!soloLectura && (
            <B2BButton icon={Plus} onClick={nuevaCharla}>Registrar charla</B2BButton>
          )}
        </div>
        <EstadoLista datos={charlas} vacio="Sin charlas registradas" />
        <ul className="space-y-2" aria-label="Charlas de seguridad">
          {listaCharlas.slice(0, verCharlas).map((c) => {
            const faltaron = faltaronDeDotacion(c);
            return (
              <li key={c.id}>
                <B2BPanel relleno="normal" className="space-y-4">
                  <Encabezado
                    titulo={c.tema}
                    detalle={`${formatFechaCL(c.fecha)} · ${c.hora} · ${c.duracionMin} min · Relator: ${c.relator}`}
                    partida={c.partidaNombre}
                    pendiente={c.pendiente}
                  />
                  <p className="text-caption text-[var(--text-primary)]">
                    {contarAsistentes(c)}.{" "}
                    {faltaron === null
                      ? "Faltas sin calcular: ese día no había dotación disponible."
                      : c.dotacionTotal === 0
                        ? ""
                        : `Faltaron ${faltaron} de ${c.dotacionTotal}.`}
                  </p>
                  <B2BDetail titulo="Contenido y asistentes">
                    <p className="whitespace-pre-line break-words">{c.contenido || "Sin contenido anotado."}</p>
                    <p className="mt-2 break-words">{nombres(c.asistentes, c.externos)}</p>
                    <p className="mt-2 text-caption">Registro de asistencia, no es firma.</p>
                  </B2BDetail>
                  {!soloLectura && (
                    <B2BButton variant="outline" icon={Pencil} onClick={() => setFormCharla({ id: c.id, datos: c })}>
                      Corregir
                    </B2BButton>
                  )}
                </B2BPanel>
              </li>
            );
          })}
        </ul>
        {listaCharlas.length > verCharlas && (
          <B2BButton variant="outline" onClick={() => setVerCharlas((n) => n + POR_PAGINA)}>Ver más charlas</B2BButton>
        )}
      </section>

      <section className="space-y-4">
        <B2BSectionTitle numero="02" titulo="AST · Análisis seguro de trabajo" />
        <div className="flex flex-wrap items-center justify-between gap-4">
          {asts.estado === "ok" ? (
            <B2BBadge tono={resumen.astAbiertos > 0 ? "pro" : "neutro"}>{resumen.astAbiertos} sin cerrar</B2BBadge>
          ) : (
            <span />
          )}
          {!soloLectura && (
            <B2BButton icon={Plus} onClick={() => setFormAst({ datos: { ...AST_VACIO, fecha: hoy } })}>
              Nuevo AST
            </B2BButton>
          )}
        </div>
        <EstadoLista datos={asts} vacio="Sin AST registrados" />
        <ul className="space-y-2" aria-label="Análisis seguros de trabajo">
          {listaAst.slice(0, verAst).map((a) => (
            <li key={a.id}>
              <B2BPanel relleno="normal" className="space-y-4">
                <Encabezado
                  titulo={a.tarea}
                  detalle={`${formatFechaCL(a.fecha)} · Responsable: ${a.responsable || "sin indicar"}`}
                  partida={a.partidaNombre}
                  pendiente={a.pendiente}
                  estado={a.estado}
                />
                {a.estado === "cerrado" && (
                  <p className="text-caption text-[var(--text-secondary)]">
                    Cerrado por {a.cerradoPorNombre} el {formatFechaHoraChile(a.cerradoEn)}
                  </p>
                )}
                <B2BDetail titulo={`${a.pasos.length} pasos · ${a.participantes.length + a.externos.length} participantes`}>
                  <ol className="space-y-2">
                    {a.pasos.map((p, i) => (
                      <li key={i} className="break-words">
                        <strong>{i + 1}. {p.paso}</strong>
                        <br />Peligro: {p.peligro || "sin anotar"}
                        <br />Control: {p.control || "sin anotar"}
                      </li>
                    ))}
                  </ol>
                  <p className="mt-2 break-words">
                    {nombres(a.participantes, a.externos) || "Sin participantes marcados."}
                  </p>
                </B2BDetail>
                {!soloLectura && (
                  <div className="flex flex-wrap gap-2">
                    {a.estado === "borrador" && (
                      <B2BButton variant="outline" icon={Pencil} onClick={() => setFormAst({ id: a.id, datos: a })}>
                        Editar o cerrar
                      </B2BButton>
                    )}
                    <B2BButton variant="outline" icon={Copy} onClick={() => setFormAst({ datos: copiarAst(a, hoy) })}>
                      Copiar a hoy
                    </B2BButton>
                  </div>
                )}
              </B2BPanel>
            </li>
          ))}
        </ul>
        {listaAst.length > verAst && (
          <B2BButton variant="outline" onClick={() => setVerAst((n) => n + POR_PAGINA)}>Ver más AST</B2BButton>
        )}
      </section>

      {formCharla && (
        <CharlaForm
          inicial={formCharla.datos}
          esNueva={!formCharla.id}
          hoy={hoy}
          dotacion={dotacionVisible}
          partidas={partidas}
          onCerrar={() => setFormCharla(null)}
          onGuardar={(datos) =>
            guardar(
              () => prevencionService.guardarCharla(proyectoId, datos, autor, formCharla.id),
              "Charla guardada.",
              () => setFormCharla(null),
            )
          }
        />
      )}
      {formAst && (
        <AstForm
          inicial={formAst.datos}
          esNuevo={!formAst.id}
          dotacion={dotacionVisible}
          partidas={partidas}
          iperItems={iperItems}
          onCerrar={() => setFormAst(null)}
          onGuardar={(datos, cerrar) =>
            guardar(
              () =>
                prevencionService.guardarAst(proyectoId, datos, autor, {
                  // El registro en vivo: otra persona pudo cerrarlo con el formulario abierto.
                  actual: asts.lista.find((a) => a.id === formAst.id),
                  cerrar,
                }),
              cerrar ? "AST cerrado." : "AST guardado como borrador.",
              () => setFormAst(null),
            )
          }
        />
      )}
    </div>
  );
}
