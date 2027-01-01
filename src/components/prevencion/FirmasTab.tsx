"use client";

/**
 * Pestaña «Firmas»: registros que la cuadrilla firma con su teléfono escaneando
 * un QR. Cada uno termina en un PDF sellado que ya no se puede modificar.
 */
import { useCallback, useEffect, useState } from "react";
import { PenLine, Plus } from "lucide-react";
import { B2BBadge, B2BButton, B2BEmptyState, B2BErrorState, B2BLoadingState, B2BPanel, B2BSectionTitle } from "@/components/b2b";
import { useAuth } from "@/contexts/AuthContext";
import { ROLES_PREVENCION } from "@/lib/domain/prevencion/firma/permisos";
import { ETIQUETA_TIPO_SESION } from "@/lib/domain/prevencion/firma/tipos";
import { formatFechaCL, formatFechaHoraChile } from "@/lib/formato";
import { firmaPrevencionClient, type ResumenRegistro } from "@/lib/services/firmaPrevencionClient";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { DetalleFirmaModal } from "./DetalleFirmaModal";
import { NuevoRegistroModal } from "./NuevoRegistroModal";

const POR_PAGINA = 20;

function estadoVisible(r: ResumenRegistro, ahora: number): { texto: string; tono: "neutro" | "alerta" | "pro" | "ok" } {
  if (r.estado === "cerrada" && r.porCompletar) return { texto: "Sellado, falta completar", tono: "alerta" };
  if (r.estado === "cerrada") return { texto: "Sellado", tono: "ok" };
  if (r.estado === "anulada") return { texto: "Anulado", tono: "neutro" };
  if (r.estado === "cerrando") return { texto: "Sin terminar de cerrar", tono: "alerta" };
  return Date.parse(r.venceEn) <= ahora ? { texto: "QR vencido, sin cerrar", tono: "alerta" } : { texto: "Recibiendo firmas", tono: "pro" };
}

export default function FirmasTab({ proyectoId }: { proyectoId: string }) {
  const { sesion } = useAuth();
  const [lista, setLista] = useState<ResumenRegistro[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [ver, setVer] = useState(POR_PAGINA);
  const [ahora, setAhora] = useState(() => Date.now());

  const puede = ROLES_PREVENCION.some((r) => r === sesion?.rolAplicacion);

  const cargar = useCallback(
    () =>
      firmaPrevencionClient.listar(proyectoId).then(
        (l) => { setLista(l); setError(null); setAhora(Date.now()); },
        (e: unknown) => setError(mensajeErrorUsuario(e, "No se pudieron cargar los registros. Revisa tu conexión.")),
      ),
    [proyectoId],
  );
  useEffect(() => { if (puede && proyectoId) void cargar(); }, [cargar, puede, proyectoId]);

  if (!puede) {
    return <B2BEmptyState titulo="Sin acceso a las firmas" detalle="Estos registros traen el RUT de la cuadrilla. Los ven administración, RR.HH., gerencia de proyecto y jefatura de terreno." />;
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <B2BSectionTitle numero="01" titulo="Registros con firma" />
        <B2BButton icon={Plus} onClick={() => setCreando(true)}>Nuevo registro</B2BButton>
      </div>
      {error && <B2BErrorState mensaje={error} />}
      {error && <B2BButton variant="outline" onClick={() => void cargar()}>Reintentar</B2BButton>}
      {!lista && !error && <B2BLoadingState mensaje="Cargando registros" />}
      {lista?.length === 0 && (
        <B2BEmptyState titulo="Aún no hay registros con firma" detalle="Crea una charla o una entrega de EPP, muestra el QR y cada persona firma en su teléfono." />
      )}
      <ul className="space-y-2" aria-label="Registros con firma">
        {lista?.slice(0, ver).map((r) => {
          const e = estadoVisible(r, ahora);
          return (
            <li key={r.id}>
              <B2BPanel relleno="normal" className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
                <div className="min-w-0 flex-1 basis-60">
                  <p className="break-words text-cuerpo font-semibold text-[var(--text-primary)]">{r.titulo}</p>
                  <p className="mt-2 text-caption text-[var(--text-secondary)]">
                    {ETIQUETA_TIPO_SESION[r.tipo]} · {formatFechaCL(r.fecha)} · {r.relator}
                    {r.cerradoEn ? ` · Cerrado ${formatFechaHoraChile(r.cerradoEn)}` : ""}
                  </p>
                </div>
                <p className="text-cuerpo text-[var(--text-primary)]">
                  <strong>{r.firmas}</strong>{r.esperados > 0 ? ` de ${r.esperados}` : ""} {r.firmas === 1 && !r.esperados ? "firma" : "firmas"}
                  {r.negativas > 0 ? ` · ${r.negativas} no quiso` : ""}
                </p>
                <B2BBadge tono={e.tono}>{e.texto}</B2BBadge>
                <B2BButton variant="outline" icon={PenLine} onClick={() => setAbierto(r.id)} aria-label={`Abrir ${r.titulo}`}>Abrir</B2BButton>
              </B2BPanel>
            </li>
          );
        })}
      </ul>
      {lista && lista.length > ver && <B2BButton variant="outline" onClick={() => setVer((n) => n + POR_PAGINA)}>Ver más</B2BButton>}

      {creando && (
        <NuevoRegistroModal
          proyectoId={proyectoId}
          onCerrar={() => setCreando(false)}
          onCreado={(id) => { setCreando(false); setAbierto(id); void cargar(); }}
        />
      )}
      {abierto && <DetalleFirmaModal id={abierto} onCerrar={() => { setAbierto(null); void cargar(); }} />}
    </section>
  );
}
