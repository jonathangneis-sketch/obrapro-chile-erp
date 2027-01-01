/** Piezas de presentación de la pestaña «Charlas y AST». */
import { B2BBadge, B2BEmptyState, B2BErrorState, B2BLoadingState } from "@/components/b2b";
import type { Ast } from "@/lib/domain/obra/prevencion";

export interface Coleccion<T> {
  estado: "cargando" | "ok" | "error";
  lista: T[];
  /** Los datos vienen de la caché del teléfono: puede faltar algo del servidor. */
  soloCache: boolean;
}

export function EstadoLista<T>({ datos, vacio }: { datos: Coleccion<T>; vacio: string }) {
  if (datos.estado === "cargando") return <B2BLoadingState mensaje="Cargando registros" />;
  if (datos.estado === "error")
    return <B2BErrorState mensaje="No se pudieron cargar los registros. Revisa tu conexión y recarga la página." />;
  if (datos.lista.length > 0) return null;
  return datos.soloCache ? (
    <B2BEmptyState titulo="Sin conexión" detalle="No se pudo revisar si hay registros. Puedes registrar igual." />
  ) : (
    <B2BEmptyState titulo={vacio} />
  );
}

export function Encabezado({
  titulo,
  detalle,
  partida,
  pendiente,
  estado,
}: {
  titulo: string;
  detalle: string;
  partida: string | null;
  pendiente?: boolean;
  estado?: Ast["estado"];
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="break-words text-cuerpo font-semibold text-[var(--text-primary)]">{titulo}</p>
        <p className="mt-2 break-words text-caption text-[var(--text-secondary)]">{detalle}</p>
        {partida && <p className="mt-2 break-words text-caption text-[var(--text-secondary)]">Partida: {partida}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {estado && (
          <B2BBadge tono={estado === "cerrado" ? "ok" : "neutro"}>
            {estado === "cerrado" ? "Cerrado" : "Borrador"}
          </B2BBadge>
        )}
        {pendiente && <B2BBadge tono="pro">Pendiente de enviar</B2BBadge>}
      </div>
    </div>
  );
}
