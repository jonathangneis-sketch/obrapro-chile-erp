"use client";

/** Pestaña Protocolos: inspecciones de partida antes de seguir. */
import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { B2BEmptyState, B2BErrorState, B2BLoadingState } from "@/components/b2b/B2BStates";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { AvisoSinSenal, PendienteDeEnviar, type PropsPestanaCalidad } from "@/components/calidad/comunes";
import { BADGE_PROTOCOLO, DetalleProtocolo } from "@/components/calidad/DetalleProtocolo";
import { useRegistrosCalidad } from "@/hooks/useRegistrosCalidad";
import { etiquetaPartida } from "@/lib/domain/calidad/comun";
import {
  estadoProtocolo,
  ncDesdePunto,
  nombreTipoProtocolo,
  ordenarProtocolos,
  type EstadoProtocolo,
  type FormProtocolo,
} from "@/lib/domain/calidad/protocolos";
import { calidadTerrenoService } from "@/lib/services/calidadTerrenoService";
import { formatFechaCL } from "@/lib/utils/fechaChile";

const POR_PAGINA = 30;
const FILTROS = [
  { id: "todos", nombre: "Todos" },
  { id: "Observado", nombre: "Observados" },
  { id: "Borrador", nombre: "Borradores" },
  { id: "Aprobado", nombre: "Aprobados" },
] as const satisfies readonly { id: EstadoProtocolo | "todos"; nombre: string }[];

export function PestanaProtocolos({ ctx, partidas, cargandoPartidas, soloLectura, onCrearNC }: PropsPestanaCalidad) {
  const { user } = useAuth();
  const { lista, cargando, error, desdeCache, enviar } = useRegistrosCalidad("protocolos_calidad", ctx.proyectoId, ctx.uid);
  const [filtro, setFiltro] = useState<EstadoProtocolo | "todos">("todos");
  const [tope, setTope] = useState(POR_PAGINA);
  /** "nuevo" o el id del protocolo abierto. */
  const [abiertoId, setAbiertoId] = useState<string | null>(null);

  const ordenados = useMemo(() => ordenarProtocolos(lista), [lista]);
  const anteriores = useMemo(() => [...lista].sort((a, b) => b.creadoEn.localeCompare(a.creadoEn)), [lista]);
  const conteo = useMemo(() => {
    const c = { todos: lista.length, Observado: 0, Borrador: 0, Aprobado: 0 };
    for (const p of lista) c[estadoProtocolo(p)]++;
    return c;
  }, [lista]);
  const visibles = filtro === "todos" ? ordenados : ordenados.filter((p) => estadoProtocolo(p) === filtro);
  const abierto = abiertoId && abiertoId !== "nuevo" ? lista.find((p) => p.id === abiertoId) : undefined;

  const etiqueta = (f: FormProtocolo) => `Protocolo ${nombreTipoProtocolo({ tipo: f.tipo || "otro", nombre: f.nombre })}, ${f.ubicacion}`;
  const guardar = (f: FormProtocolo) => enviar(etiqueta(f), () => calidadTerrenoService.guardarProtocolo(ctx, f, abierto));

  if (cargando) return <B2BLoadingState mensaje="Cargando protocolos" />;
  if (error && lista.length === 0) return <B2BErrorState mensaje="No se pudieron cargar los protocolos. Revisa tu conexión y recarga." />;

  return (
    <>
      <AvisoSinSenal visible={desdeCache} />
      {!soloLectura && (
        <B2BButton tamano="lg" icon={Plus} className="mb-4 w-full @2xl:w-auto" onClick={() => setAbiertoId("nuevo")}>
          Nuevo protocolo
        </B2BButton>
      )}

      {lista.length === 0 ? (
        <B2BEmptyState
          titulo={desdeCache ? "Sin protocolos guardados en este equipo" : "Sin protocolos registrados"}
          detalle={
            desdeCache
              ? "Cuando vuelva la señal verás los que ya registró tu equipo."
              : "Revisa enfierradura, moldaje u otra partida antes de seguir y deja registrado quién la aprobó."
          }
        />
      ) : (
        <>
          <div role="group" aria-label="Filtrar protocolos" className="mb-4 flex flex-wrap gap-2">
            {FILTROS.map((f) => (
              <B2BButton
                key={f.id}
                aria-pressed={filtro === f.id}
                variant={filtro === f.id ? "primary" : "outline"}
                tamano="sm"
                onClick={() => setFiltro(f.id)}
              >
                {f.nombre} ({conteo[f.id]})
              </B2BButton>
            ))}
          </div>
          {visibles.length === 0 && <B2BEmptyState titulo="Nada en este filtro" detalle="Cambia el filtro para ver los demás." />}
          <ul className="space-y-2" aria-label="Protocolos">
            {visibles.slice(0, tope).map((p) => {
              const estado = estadoProtocolo(p);
              const revisados = p.puntos.filter((x) => x.resultado).length;
              return (
                <li key={p.id}>
                  <B2BPanel relleno="normal" className="flex flex-col gap-4 @2xl:flex-row @2xl:items-center @2xl:justify-between">
                    <div className="min-w-0">
                      <p className="break-words font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
                        {formatFechaCL(p.fecha)} · {etiquetaPartida(p)}
                      </p>
                      <p className="mt-2 break-words text-cuerpo font-semibold text-[var(--text-primary)]">
                        {nombreTipoProtocolo(p)} · {p.ubicacion}
                      </p>
                      <p className="mt-2 break-words text-caption text-[var(--text-secondary)]">
                        {estado === "Aprobado"
                          ? `Aprobado por ${p.aprobadoPorNombre ?? "usuario sin nombre registrado"}`
                          : `${revisados} de ${p.puntos.length} puntos revisados`}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 @2xl:shrink-0">
                      <PendienteDeEnviar visible={p.pendienteDeEnviar} />
                      <StatusBadge status={BADGE_PROTOCOLO[estado]} label={estado} />
                      <B2BButton variant="outline" onClick={() => setAbiertoId(p.id)}>
                        {estado === "Aprobado" || soloLectura ? "Ver" : "Revisar"}
                      </B2BButton>
                    </div>
                  </B2BPanel>
                </li>
              );
            })}
          </ul>
          {visibles.length > tope && (
            <B2BButton variant="outline" className="mt-4 w-full" onClick={() => setTope((n) => n + POR_PAGINA)}>
              Ver más
            </B2BButton>
          )}
        </>
      )}

      {abiertoId && (abiertoId === "nuevo" || abierto) && (
        <DetalleProtocolo
          key={abiertoId}
          actual={abierto}
          anteriores={anteriores}
          partidas={partidas}
          cargandoPartidas={cargandoPartidas}
          soloLectura={soloLectura}
          onCerrar={() => setAbiertoId(null)}
          onGuardar={guardar}
          onAprobar={(f) =>
            enviar(etiqueta(f), () =>
              calidadTerrenoService.aprobarProtocolo(ctx, f, user?.displayName || user?.email || "", abierto),
            )
          }
          onCrearNC={(f, punto) => {
            if (!abierto || !guardar(f)) return;
            setAbiertoId(null);
            onCrearNC(ncDesdePunto({ ...f, tipo: f.tipo || "otro" }, punto), (nc) =>
              enviar(`${nc.numero} en protocolo`, () =>
                calidadTerrenoService.vincularNC(ctx.proyectoId, "protocolos_calidad", abierto.id, punto.id, nc.numero),
              ),
            );
          }}
        />
      )}
    </>
  );
}
