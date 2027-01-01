"use client";

/** Pestaña Hormigones: camiones recibidos, m³ por partida y ensayos pendientes. */
import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BKpi } from "@/components/b2b/B2BKpi";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { B2BEmptyState, B2BErrorState, B2BLoadingState } from "@/components/b2b/B2BStates";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { AvisoSinSenal, PendienteDeEnviar, type PropsPestanaCalidad } from "@/components/calidad/comunes";
import { DetalleHormigonado } from "@/components/calidad/DetalleHormigonado";
import { FormHormigonado } from "@/components/calidad/FormHormigonado";
import { useRegistrosCalidad } from "@/hooks/useRegistrosCalidad";
import { etiquetaPartida } from "@/lib/domain/calidad/comun";
import {
  contarProbetas,
  DIAS_AVISO_ENSAYO,
  m3Aceptados,
  ncDesdeProbeta,
  ordenarHormigonados,
  volumenPorPartida,
} from "@/lib/domain/calidad/hormigones";
import { formatPorcentaje, formatUnidad } from "@/lib/formato";
import { calidadTerrenoService } from "@/lib/services/calidadTerrenoService";
import { fechaISOLocal, formatFechaCL } from "@/lib/utils/fechaChile";

const POR_PAGINA = 30;
type Filtro = "todos" | "pendientes" | "bajo";
const FILTROS: { id: Filtro; nombre: string }[] = [
  { id: "todos", nombre: "Todos" },
  { id: "pendientes", nombre: "Ensayos pendientes" },
  { id: "bajo", nombre: "Bajo lo especificado" },
];

export function PestanaHormigones({ ctx, partidas, cargandoPartidas, soloLectura, onCrearNC }: PropsPestanaCalidad) {
  const { lista, cargando, error, desdeCache, enviar } = useRegistrosCalidad("hormigonados", ctx.proyectoId, ctx.uid);
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [tope, setTope] = useState(POR_PAGINA);
  const [abiertoId, setAbiertoId] = useState<string | null>(null);
  /** "nuevo" o el id del camión que se corrige. */
  const [formulario, setFormulario] = useState<string | null>(null);
  const hoy = fechaISOLocal();

  const ordenados = useMemo(() => ordenarHormigonados(lista), [lista]);
  const visibles = useMemo(
    () =>
      ordenados.filter((h) => {
        if (filtro === "todos") return true;
        const c = contarProbetas([h], hoy);
        return filtro === "bajo" ? c.bajo > 0 : c.porEnsayar + c.vencidas > 0;
      }),
    [ordenados, filtro, hoy],
  );
  const resumen = contarProbetas(lista, hoy);
  const volumenes = volumenPorPartida(lista, partidas);
  const abierto = abiertoId ? lista.find((h) => h.id === abiertoId) : undefined;
  const corrigiendo = formulario && formulario !== "nuevo" ? lista.find((h) => h.id === formulario) : undefined;

  if (cargando) return <B2BLoadingState mensaje="Cargando hormigones" />;
  if (error && lista.length === 0) return <B2BErrorState mensaje="No se pudieron cargar los hormigones. Revisa tu conexión y recarga." />;

  return (
    <>
      <AvisoSinSenal visible={desdeCache} />
      {!soloLectura && (
        <B2BButton tamano="lg" icon={Plus} className="mb-4 w-full @2xl:w-auto" onClick={() => setFormulario("nuevo")}>
          Registrar camión
        </B2BButton>
      )}

      {lista.length === 0 ? (
        <B2BEmptyState
          titulo={desdeCache ? "Sin camiones guardados en este equipo" : "Sin camiones registrados"}
          detalle={
            desdeCache
              ? "Cuando vuelva la señal verás los que ya registró tu equipo."
              : "Registra cada camión al recibirlo y agrega sus probetas para no perder ningún ensayo."
          }
        />
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-4 @3xl:grid-cols-4">
            <B2BKpi etiqueta="Aceptados" valor={formatUnidad(m3Aceptados(lista), "")} unidad="m³" />
            <B2BKpi etiqueta={`Por ensayar en ${DIAS_AVISO_ENSAYO} días`} valor={resumen.porEnsayar} />
            <B2BKpi etiqueta="Vencidas sin resultado" valor={resumen.vencidas} alerta={resumen.vencidas > 0} />
            <B2BKpi etiqueta="Bajo lo especificado" valor={resumen.bajo} alerta={resumen.bajo > 0} />
          </div>
          <B2BPanel relleno="compacto" className="mb-4">
            <p className="mb-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
              m³ aceptados por partida
            </p>
            <ul className="space-y-2 text-caption text-[var(--text-secondary)]">
              {volumenes.map((v) => (
                <li key={v.clave} className="flex flex-wrap justify-between gap-x-4">
                  <span className="min-w-0 break-words">{v.etiqueta}</span>
                  <span className="font-mono tabular-nums text-[var(--text-primary)]">
                    {v.total === null
                      ? formatUnidad(v.aceptados, "m³")
                      : `${formatUnidad(v.aceptados, "")} de ${formatUnidad(v.total, "m³")} cubicados (${formatPorcentaje((v.aceptados / v.total) * 100)})`}
                  </span>
                </li>
              ))}
            </ul>
          </B2BPanel>

          <div role="group" aria-label="Filtrar camiones" className="mb-4 flex flex-wrap gap-2">
            {FILTROS.map((f) => (
              <B2BButton
                key={f.id}
                aria-pressed={filtro === f.id}
                variant={filtro === f.id ? "primary" : "outline"}
                tamano="sm"
                onClick={() => setFiltro(f.id)}
              >
                {f.nombre}
              </B2BButton>
            ))}
          </div>

          {visibles.length === 0 && <B2BEmptyState titulo="Nada en este filtro" detalle="Cambia el filtro para ver los demás." />}
          <ul className="space-y-2" aria-label="Camiones de hormigón">
            {visibles.slice(0, tope).map((h) => {
              const c = contarProbetas([h], hoy);
              const total = Object.keys(h.probetas ?? {}).length;
              return (
                <li key={h.id}>
                  <B2BPanel relleno="normal" className="flex flex-col gap-4 @2xl:flex-row @2xl:items-center @2xl:justify-between">
                    <div className="min-w-0">
                      <p className="break-words font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
                        {formatFechaCL(h.fecha)} {h.hora} · {etiquetaPartida(h)}
                      </p>
                      <p className="mt-2 break-words text-cuerpo font-semibold text-[var(--text-primary)]">
                        Guía {h.guia} · {formatUnidad(h.volumenM3, "m³")} · {h.ubicacion}
                      </p>
                      <p className="mt-2 break-words text-caption text-[var(--text-secondary)]">
                        {h.proveedor} · {total === 0 ? "Sin probetas" : total === 1 ? "1 probeta" : `${total} probetas`}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 @2xl:shrink-0">
                      <PendienteDeEnviar visible={h.pendienteDeEnviar} />
                      {c.vencidas > 0 && <B2BBadge tono="alerta">Ensayo vencido</B2BBadge>}
                      {c.bajo > 0 && <B2BBadge tono="alerta">Bajo lo especificado</B2BBadge>}
                      <StatusBadge
                        status={h.recepcion === "aceptado" ? "aprobado" : "observado"}
                        label={h.recepcion === "aceptado" ? "Aceptado" : "Rechazado"}
                      />
                      <B2BButton variant="outline" onClick={() => setAbiertoId(h.id)}>
                        Abrir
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

      {formulario && (formulario === "nuevo" || corrigiendo) && (
        <FormHormigonado
          key={formulario}
          actual={corrigiendo}
          anterior={ordenados[0]}
          registrados={ordenados}
          partidas={partidas}
          cargandoPartidas={cargandoPartidas}
          onCerrar={() => setFormulario(null)}
          onGuardar={(form) => enviar(`Hormigón guía ${form.guia}`, () => calidadTerrenoService.guardarHormigonado(ctx, form, corrigiendo))}
        />
      )}
      {abierto && (
        <DetalleHormigonado
          key={abierto.id}
          h={abierto}
          soloLectura={soloLectura}
          onCerrar={() => setAbiertoId(null)}
          onEditar={() => {
            setAbiertoId(null);
            setFormulario(abierto.id);
          }}
          onGuardarProbeta={(form, probetaId) =>
            enviar(`Probeta ${form.codigo}, guía ${abierto.guia}`, () =>
              calidadTerrenoService.guardarProbeta(ctx, abierto, form, probetaId),
            )
          }
          onQuitarProbeta={(p) =>
            enviar(`Quitar probeta ${p.codigo}, guía ${abierto.guia}`, () =>
              calidadTerrenoService.quitarProbeta(ctx, abierto, p.id),
            )
          }
          onCrearNC={(p) => {
            setAbiertoId(null);
            onCrearNC(ncDesdeProbeta(abierto, p), (nc) =>
              enviar(`${nc.numero} en probeta ${p.codigo}`, () =>
                calidadTerrenoService.vincularNC(ctx.proyectoId, "hormigonados", abierto.id, p.id, nc.numero),
              ),
            );
          }}
        />
      )}
    </>
  );
}
