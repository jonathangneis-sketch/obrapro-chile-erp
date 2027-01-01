"use client";

/** Quién firmó, quién falta y qué pasó después de sellar. */
import { B2BBadge, B2BButton } from "@/components/b2b";
import type { EstadoCopia } from "@/lib/domain/prevencion/firma/tipos";
import { formatFechaHoraChile } from "@/lib/formato";
import { formatearRut } from "@/lib/rut";
import type { DetalleRegistro } from "@/lib/services/firmaPrevencionClient";

const COPIA: Record<EstadoCopia, string> = {
  pendiente: "Copia por enviar",
  enviando: "Enviando copia",
  enviado: "Copia enviada",
  fallido: "La copia no salió",
  sin_correo: "Sin copia por correo",
};

const TITULO = "text-cuerpo font-semibold text-[var(--text-primary)]";
const FILA = "flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 border-b border-[var(--border-subtle)] py-2 text-cuerpo";

export function ListaFirmas({ detalle: { sesion, registros, faltantes } }: { detalle: DetalleRegistro }) {
  const cerrada = sesion.estado === "cerrada";
  return (
    <>
      <section className="space-y-2">
        <h3 className={TITULO}>{sesion.esperados.length > 0 && !cerrada ? `Firmaron ${registros.filter((r) => r.clase === "firma").length} de ${sesion.esperados.length}` : "Firmas"}</h3>
        {registros.length === 0 && <p className="text-cuerpo text-[var(--text-secondary)]">Aún no firma nadie.</p>}
        <ul>
          {registros.map((r) => (
            <li key={r.id} className={FILA}>
              <span className="min-w-0 break-words text-[var(--text-primary)]">
                {r.nombre}
                <span className="block text-caption text-[var(--text-secondary)]">
                  {[formatearRut(r.rut), r.empresa, r.clase === "negativa" ? `No quiso firmar: ${r.motivo ?? "sin motivo"}` : null, r.clase === "desconoce" ? "Dice que la firma a su nombre no es suya" : null, r.fueraDeCuadrilla ? "Fuera de la lista" : null, cerrada ? COPIA[r.copia.estado] : null].filter(Boolean).join(" · ")}
                </span>
              </span>
              <span className="text-caption text-[var(--text-secondary)]">{formatFechaHoraChile(r.en)}</span>
            </li>
          ))}
        </ul>
      </section>
      {faltantes.length > 0 && (
        <section className="space-y-2">
          <h3 className={TITULO}>{cerrada ? `No firmaron: ${faltantes.length}` : `Faltan por firmar: ${faltantes.length}`}</h3>
          <ul>
            {faltantes.map((p) => (
              <li key={p.rut} className={FILA}>
                <span className="min-w-0 break-words text-[var(--text-primary)]">{p.nombre}</span>
                <span className="text-caption text-[var(--text-secondary)]">{[formatearRut(p.rut), p.empresa].filter(Boolean).join(" · ")}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export function ResultadoCierre({ detalle: { sesion, registros }, ocupado, onReintentar }: { detalle: DetalleRegistro; ocupado: boolean; onReintentar: () => void }) {
  const c = sesion.cierre;
  if (!c) return null;
  const cuantas = (e: EstadoCopia) => registros.filter((r) => r.copia.estado === e).length;
  const sinSalir = cuantas("fallido") + cuantas("pendiente") + cuantas("enviando");
  const conProblema = c.bodega.estado === "con_problemas" || c.bodega.estado === "pendiente";
  return (
    <section className="space-y-4 text-cuerpo text-[var(--text-primary)]">
      <B2BBadge tono="ok">Sellado por {c.porNombre} el {formatFechaHoraChile(c.en)}</B2BBadge>
      <p className="break-all text-caption text-[var(--text-secondary)]">Huella SHA-256: {c.contenidoHash}</p>
      <p>
        Copias por correo: {cuantas("enviado")} enviadas
        {cuantas("sin_correo") > 0 ? ` · ${cuantas("sin_correo")} sin correo o fuera de la lista` : ""}
        {sinSalir > 0 ? ` · ${sinSalir} sin salir` : ""}
      </p>
      {c.bodega.estado === "descontado" && <p>El EPP entregado se descontó de Bodega.</p>}
      {c.bodega.estado === "pendiente" && <p>El EPP entregado aún no se descuenta de Bodega.</p>}
      {c.bodega.estado === "con_problemas" && (
        <div role="alert">
          <p>Bodega no se descontó completa. Corrige el stock y reintenta:</p>
          <ul className="mt-2 list-disc pl-5">{c.bodega.detalle.map((d) => <li key={d}>{d}</li>)}</ul>
        </div>
      )}
      {(sinSalir > 0 || conProblema) && <B2BButton variant="outline" onClick={onReintentar} cargando={ocupado}>Reintentar lo pendiente</B2BButton>}
    </section>
  );
}
