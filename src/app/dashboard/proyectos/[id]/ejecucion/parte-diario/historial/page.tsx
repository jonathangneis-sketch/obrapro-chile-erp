"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CalendarDays, Download, FileText, Search } from "lucide-react";
import { toast } from "sonner";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BModal } from "@/components/b2b/B2BModal";
import { B2BButton } from "@/components/b2b/B2BButton";
import { useAuth } from "@/contexts/AuthContext";
import { fechaHoyChile } from "@/lib/domain/hr/asistenciaHoy";

interface ParteHistorial {
  fecha: string;
  estado: "cerrado" | "borrador";
  numero: number | null;
  autor: string;
  busqueda: string;
}
const mesInicial = () => `${fechaHoyChile().slice(0, 7)}-01`;
const ultimoDiaMes = (fecha: string) => {
  const [year, month] = fecha.slice(0, 7).split("-").map(Number);
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
};

export default function HistorialParteDiarioPage() {
  const params = useParams();
  const proyectoId = String(params.id ?? "");
  const { user } = useAuth();
  const [desde, setDesde] = useState(mesInicial);
  const [hasta, setHasta] = useState(() => ultimoDiaMes(mesInicial()));
  const [estado, setEstado] = useState("todos");
  const [texto, setTexto] = useState("");
  const [partes, setPartes] = useState<ParteHistorial[]>([]);
  const [loading, setLoading] = useState(true);
  const [guardandoAnotacion, setGuardandoAnotacion] = useState(false);
  const [anotacion, setAnotacion] = useState<{
    fecha: string;
    texto: string;
    motivo: string;
  } | null>(null);

  useEffect(() => {
    let vigente = true;
    async function cargar() {
      if (!user || !proyectoId) return;
      setLoading(true);
      try {
        const token = await user.getIdToken();
        const url = `/api/proyectos/${encodeURIComponent(proyectoId)}/partes-diarios?desde=${desde}&hasta=${hasta}`;
        const response = await fetch(url, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const data = (await response.json()) as {
          partes?: ParteHistorial[];
          error?: string;
        };
        if (!response.ok)
          throw new Error(data.error ?? "No se pudo cargar el historial.");
        if (vigente) setPartes(data.partes ?? []);
      } catch (error) {
        if (vigente)
          toast.error(
            error instanceof Error
              ? error.message
              : "Error al cargar el historial.",
          );
      } finally {
        if (vigente) setLoading(false);
      }
    }
    void cargar();
    return () => {
      vigente = false;
    };
  }, [user, proyectoId, desde, hasta]);

  const filtrados = useMemo(
    () =>
      partes.filter(
        (p) =>
          (estado === "todos" || p.estado === estado) &&
          `${p.autor} ${p.busqueda}`
            .toLocaleLowerCase("es-CL")
            .includes(texto.toLocaleLowerCase("es-CL")),
      ),
    [partes, estado, texto],
  );
  const mapaFecha = new Map(partes.map((p) => [p.fecha, p]));
  const dias = useMemo(() => {
    const [year, month] = desde.split("-").map(Number);
    const cantidad = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const primerDia =
      (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
    return [
      ...Array(primerDia).fill(null),
      ...Array.from(
        { length: cantidad },
        (_, i) =>
          `${year}-${String(month).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`,
      ),
    ];
  }, [desde]);

  async function abrirPdf(fecha: string, conAnotaciones = false) {
    try {
      const token = await user?.getIdToken();
      const response = await fetch(
        `/api/proyectos/${encodeURIComponent(proyectoId)}/partes-diarios/${fecha}/pdf${conAnotaciones ? "?anotaciones=1" : ""}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!response.ok) throw new Error("No se pudo generar el PDF.");
      const url = URL.createObjectURL(await response.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `RDO-${fecha}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error(
        mensajeErrorUsuario(error, "Error al descargar PDF."),
      );
    }
  }

  async function descargarPeriodo() {
    try {
      const token = await user?.getIdToken();
      const response = await fetch(
        `/api/proyectos/${encodeURIComponent(proyectoId)}/partes-diarios/pdf?desde=${desde}&hasta=${hasta}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(data.error ?? "No se pudo descargar el consolidado.");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `RDO-${desde}-${hasta}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Error al descargar el período.",
      );
    }
  }

  async function guardarAnotacion() {
    if (!anotacion || !user || guardandoAnotacion) return;
    setGuardandoAnotacion(true);
    try {
      const token = await user.getIdToken();
      const response = await fetch(
        `/api/proyectos/${encodeURIComponent(proyectoId)}/partes-diarios/${anotacion.fecha}/anotaciones`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            texto: anotacion.texto,
            motivo: anotacion.motivo,
          }),
        },
      );
      const data = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(data.error ?? "No se pudo guardar la anotación.");
      setAnotacion(null);
      toast.success("Anotación agregada al historial inmutable.");
    } catch (error) {
      toast.error(
        mensajeErrorUsuario(error, "Error al guardar anotación."),
      );
    } finally {
      setGuardandoAnotacion(false);
    }
  }

  return (
    <main className="mx-auto max-w-7xl space-y-6 p-4 @md:p-6 @3xl:p-8">
      <EncabezadoPagina
        seccion="Ejecución"
        titulo="Historial de reportes diarios"
        descripcion="Consulta, filtra y descarga los RDO de la obra."
      />
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 @md:p-6">
        <div className="grid gap-4 @md:grid-cols-4">
          <label className="text-caption text-[var(--text-secondary)]">
            Desde
            <input
              className="mt-2 block w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-base)] p-2 text-cuerpo text-[var(--text-primary)]"
              type="date"
              value={desde}
              onChange={(e) => setDesde(e.target.value)}
            />
          </label>
          <label className="text-caption text-[var(--text-secondary)]">
            Hasta
            <input
              className="mt-2 block w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-base)] p-2 text-cuerpo text-[var(--text-primary)]"
              type="date"
              value={hasta}
              onChange={(e) => setHasta(e.target.value)}
            />
          </label>
          <label className="text-caption text-[var(--text-secondary)]">
            Estado
            <select
              className="mt-2 block w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-base)] p-2 text-cuerpo text-[var(--text-primary)]"
              value={estado}
              onChange={(e) => setEstado(e.target.value)}
            >
              <option value="todos">Todos</option>
              <option value="cerrado">Cerrados</option>
              <option value="borrador">Borradores</option>
            </select>
          </label>
          <label className="text-caption text-[var(--text-secondary)]">
            Buscar en parte
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-[var(--border-default)] bg-[var(--bg-base)] px-2">
              <Search size={14} />
              <input
                className="w-full bg-transparent p-2 text-cuerpo text-[var(--text-primary)] outline-none foco-visible"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder="Autor, actividad, observación…"
              />
            </div>
          </label>
        </div>
      </section>
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 @md:p-6">
        <div className="mb-4 flex items-center gap-2 text-cuerpo font-bold text-[var(--text-primary)]">
          <CalendarDays size={16} /> Calendario del mes
        </div>
        <div className="grid grid-cols-7 gap-2 text-center text-caption text-[var(--text-muted)]">
          {["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"].map((d) => (
            <div key={d} className="py-2">
              {d}
            </div>
          ))}
          {dias.map((dia, i) => {
            if (!dia) return <div key={`blank-${i}`} />;
            const parte = mapaFecha.get(dia);
            const weekend = [0, 6].includes(
              new Date(`${dia}T12:00:00Z`).getUTCDay(),
            );
            return (
              <div
                key={dia}
                title={
                  parte
                    ? parte.estado
                    : weekend
                      ? "Día no laboral (fin de semana)"
                      : "Sin parte"
                }
                className={`min-w-0 rounded-lg border p-1 @sm:p-2 ${parte?.estado === "cerrado" ? "border-[var(--status-success)] bg-[var(--status-success)]/10" : parte ? "border-[var(--status-warning)] bg-[var(--status-warning)]/10" : weekend ? "border-[var(--border-subtle)] bg-[var(--bg-elevated)]" : "border-[var(--border-default)]"}`}
              >
                <span>{Number(dia.slice(-2))}</span>
                {parte && (
                  <>
                    <span
                      aria-hidden="true"
                      className={`mx-auto mt-2 block h-1.5 w-1.5 @sm:hidden ${parte.estado === "cerrado" ? "bg-[var(--status-success)]" : "bg-[var(--status-warning)]"}`}
                    />
                    <span className="mt-2 hidden text-caption @sm:block">
                      {parte.estado === "cerrado" ? "Cerrado" : "Borrador"}
                    </span>
                  </>
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-caption text-[var(--text-muted)]">
          Los días sin parte se muestran como “Sin parte”; sábados y domingos se
          identifican como fin de semana.
        </p>
      </section>
      <section className="overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] p-4">
          <h2 className="text-cuerpo font-bold text-[var(--text-primary)]">
            Reportes ({filtrados.length})
          </h2>
          <div className="flex gap-2">
            <button
              onClick={() => void descargarPeriodo()}
              className="rounded-lg border border-[var(--border-default)] px-4 py-2 text-caption text-[var(--text-primary)]"
            >
              Descargar período en PDF
            </button>
            <Link
              href={`/dashboard/proyectos/${proyectoId}/ejecucion/parte-diario`}
              className="px-4 py-2 text-caption font-bold text-[var(--primary)]"
            >
              Nuevo reporte
            </Link>
          </div>
        </div>
        {loading ? (
          <p className="p-6 text-cuerpo text-[var(--text-secondary)]">Cargando…</p>
        ) : filtrados.length === 0 ? (
          <p className="p-6 text-cuerpo text-[var(--text-secondary)]">
            Sin registros para este filtro.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)]">
            {filtrados.map((p) => (
              <li
                key={p.fecha}
                className="flex flex-col gap-4 p-4 @md:flex-row @md:items-center @md:justify-between"
              >
                <div>
                  <p className="font-mono text-cuerpo font-bold text-[var(--text-primary)]">
                    {p.fecha} ·{" "}
                    {p.numero
                      ? `RDO-${String(p.numero).padStart(5, "0")}`
                      : "Sin número"}
                  </p>
                  <p className="mt-2 text-caption text-[var(--text-secondary)]">
                    {p.estado === "cerrado" ? "Cerrado" : "Borrador"} · Elaboró:{" "}
                    {p.autor}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    className="rounded-lg border border-[var(--border-default)] px-4 py-2 text-caption text-[var(--text-primary)]"
                    href={`/dashboard/proyectos/${proyectoId}/ejecucion/parte-diario?fecha=${p.fecha}`}
                  >
                    Ver
                  </Link>
                  <button
                    className="flex items-center gap-2 rounded-lg border border-[var(--border-default)] px-4 py-2 text-caption text-[var(--text-primary)]"
                    onClick={() => void abrirPdf(p.fecha)}
                  >
                    <Download size={13} /> PDF
                  </button>
                  {p.estado === "cerrado" && (
                    <>
                      <button
                        className="flex items-center gap-2 rounded-lg border border-[var(--border-default)] px-4 py-2 text-caption text-[var(--text-primary)]"
                        onClick={() => void abrirPdf(p.fecha, true)}
                      >
                        <Download size={13} /> PDF + anotaciones
                      </button>
                      <button
                        className="flex items-center gap-2 rounded-lg border border-[var(--border-default)] px-4 py-2 text-caption text-[var(--text-primary)]"
                        onClick={() =>
                          setAnotacion({
                            fecha: p.fecha,
                            texto: "",
                            motivo: "",
                          })
                        }
                      >
                        <FileText size={13} /> Anotar
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      {anotacion && (
        <B2BModal
          abierto={true}
          onCerrar={() => setAnotacion(null)}
          titulo={`Anotación de corrección · ${anotacion.fecha}`}
          icono={FileText}
          tamano="md"
          cerrarAlClicFuera={false}
          pie={
            <>
              <B2BButton type="button" variant="outline" onClick={() => setAnotacion(null)}>
                Cancelar
              </B2BButton>
              <B2BButton type="button" variant="primary" cargando={guardandoAnotacion} onClick={() => void guardarAnotacion()}>
                Agregar al registro
              </B2BButton>
            </>
          }
        >
          <div className="space-y-4">
            <label className="block text-caption text-[var(--text-secondary)]">
              Motivo
              <input
                className="mt-2 w-full border border-[var(--border-default)] bg-[var(--bg-base)] p-2 text-[var(--text-primary)]"
                value={anotacion.motivo}
                onChange={(e) =>
                  setAnotacion({ ...anotacion, motivo: e.target.value })
                }
              />
            </label>
            <label className="block text-caption text-[var(--text-secondary)]">
              Texto
              <textarea
                className="mt-2 w-full border border-[var(--border-default)] bg-[var(--bg-base)] p-2 text-[var(--text-primary)]"
                rows={4}
                value={anotacion.texto}
                onChange={(e) =>
                  setAnotacion({ ...anotacion, texto: e.target.value })
                }
              />
            </label>
          </div>
        </B2BModal>
      )}
    </main>
  );
}
