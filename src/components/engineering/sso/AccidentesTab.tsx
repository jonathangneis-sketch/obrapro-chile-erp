"use client";

/**
 * Pestaña «Accidentes»: registro que no se borra, plazo de la DIAT o DIEP y
 * aviso a la autoridad cuando es grave o fatal.
 */
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { B2BBadge, B2BButton, B2BEmptyState, B2BPanel, B2BSectionTitle } from "@/components/b2b";
import { DatosAccidenteModal, PasoAccidenteModal, type PasoAccidente } from "@/components/prevencion/AccidenteModales";
import {
  TELEFONO_ACCIDENTE_GRAVE, URL_ACCIDENTE_GRAVE, accidentesVigentes, debeAvisarAutoridad, plazoDenuncia, siglaDenuncia, textoPlazo,
  type AccidenteObra, type MovimientoAccidente,
} from "@/lib/domain/prevencion/accidentes";
import { labelGravedad } from "@/lib/engines/sso";
import { formatFechaCL, formatFechaHoraChile } from "@/lib/formato";
import type { ListaAccidentes } from "@/lib/services/accidentesObraClient";

const POR_PAGINA = 20;
const HISTORIAL: Record<MovimientoAccidente["accion"], string> = {
  registrar: "Registrado", corregir: "Corregido", resolver: "Resuelto", denunciar: "Denuncia anotada", avisar: "Aviso a la autoridad anotado", anular: "Anulado",
};
type Abierto = { que: "datos"; a: AccidenteObra | null } | { que: PasoAccidente; a: AccidenteObra };

function Fila({ a, ahora, onAbrir }: { a: AccidenteObra; ahora: number; onAbrir: (x: Abierto) => void }) {
  const plazo = plazoDenuncia(a, ahora);
  const faltaAviso = debeAvisarAutoridad(a) && !a.avisoAutoridad;
  const dias = `${a.diasPerdidos} ${a.diasPerdidos === 1 ? "día perdido" : "días perdidos"}`;
  return (
    <B2BPanel relleno="normal" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 flex-1 basis-60">
          <p className="break-words text-cuerpo font-semibold text-[var(--text-primary)]">{a.descripcion}</p>
          <p className="mt-2 text-caption text-[var(--text-secondary)]">
            {[formatFechaCL(a.fecha), a.area, dias, a.trayecto ? "Trayecto" : ""].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <B2BBadge tono={a.tipo === "fatal" || a.tipo === "grave" ? "alerta" : "neutro"}>{labelGravedad(a.tipo)}</B2BBadge>
          {a.anulado ? <B2BBadge tono="neutro">Anulado</B2BBadge> : (
            <>
              <B2BBadge tono={plazo.estado === "enviada" ? "ok" : plazo.estado === "sin_dato" ? "neutro" : "alerta"}>{textoPlazo(a, ahora)}</B2BBadge>
              {a.resuelto && <B2BBadge tono="ok">Resuelto</B2BBadge>}
            </>
          )}
        </div>
      </div>
      {a.anulado && <p className="text-caption text-[var(--text-secondary)]">Anulado: {a.anulado.motivo}</p>}
      {!a.anulado && faltaAviso && (
        <p role="alert" className="text-cuerpo text-[var(--status-error)]">
          Suspende la faena afectada y avisa de inmediato a la Inspección del Trabajo y a la SEREMI de Salud: {TELEFONO_ACCIDENTE_GRAVE}.{" "}
          <a className="underline" href={URL_ACCIDENTE_GRAVE} target="_blank" rel="noreferrer">Ver qué exige SUSESO</a>
        </p>
      )}
      {!a.anulado && (
        <div className="flex flex-wrap gap-2">
          {faltaAviso && <B2BButton tamano="sm" onClick={() => onAbrir({ que: "avisar", a })}>Ya avisé</B2BButton>}
          {!a.denuncia && <B2BButton tamano="sm" variant="outline" onClick={() => onAbrir({ que: "denunciar", a })}>Anotar {siglaDenuncia(a.tipo)} enviada</B2BButton>}
          {!a.resuelto && <B2BButton tamano="sm" variant="outline" onClick={() => onAbrir({ que: "resolver", a })}>Resolver</B2BButton>}
          <B2BButton tamano="sm" variant="ghost" onClick={() => onAbrir({ que: "datos", a })}>Corregir</B2BButton>
          <B2BButton tamano="sm" variant="ghost" onClick={() => onAbrir({ que: "anular", a })}>Anular</B2BButton>
        </div>
      )}
      {a.historial.length > 0 && (
        <details className="text-caption text-[var(--text-secondary)]">
          <summary className="min-h-8 cursor-pointer content-center">Historial ({a.historial.length})</summary>
          <ul className="mt-2 space-y-2">
            {a.historial.map((h, i) => (
              <li key={i} className="break-words">{formatFechaHoraChile(h.en)} · {HISTORIAL[h.accion]} por {h.por}{h.detalle ? `. ${h.detalle}` : ""}</li>
            ))}
          </ul>
        </details>
      )}
    </B2BPanel>
  );
}

export default function AccidentesTab({ proyectoId, datos, onGuardado }: {
  proyectoId: string;
  datos: ListaAccidentes;
  onGuardado: (a: AccidenteObra) => void;
}) {
  const [abierto, setAbierto] = useState<Abierto | null>(null);
  const [ver, setVer] = useState(POR_PAGINA);
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  if (!datos.completo) {
    return (
      <B2BEmptyState
        titulo="Sin acceso al detalle de accidentes"
        detalle="El relato trae datos de los trabajadores. Lo ven administración, RR.HH., gerencia de proyecto y jefatura de terreno. Los totales están en Dashboard."
      />
    );
  }
  const listo = (a: AccidenteObra) => { setAbierto(null); setAhora(Date.now()); onGuardado(a); };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <B2BSectionTitle numero="01" titulo={`Accidentes registrados: ${accidentesVigentes(datos.accidentes).length}`} />
        <B2BButton icon={Plus} onClick={() => setAbierto({ que: "datos", a: null })}>Registrar accidente</B2BButton>
      </div>
      {datos.accidentes.length === 0 && (
        <B2BEmptyState titulo="Sin accidentes registrados" detalle="Si ocurre uno, regístralo aquí: verás cuánto queda para presentar la DIAT." />
      )}
      <ul className="space-y-2" aria-label="Accidentes registrados">
        {datos.accidentes.slice(0, ver).map((a) => <li key={a.id}><Fila a={a} ahora={ahora} onAbrir={setAbierto} /></li>)}
      </ul>
      {datos.accidentes.length > ver && <B2BButton variant="outline" onClick={() => setVer((n) => n + POR_PAGINA)}>Ver más</B2BButton>}

      {abierto?.que === "datos" && <DatosAccidenteModal proyectoId={proyectoId} accidente={abierto.a} onCerrar={() => setAbierto(null)} onListo={listo} />}
      {abierto && abierto.que !== "datos" && <PasoAccidenteModal accidente={abierto.a} paso={abierto.que} onCerrar={() => setAbierto(null)} onListo={listo} />}
    </section>
  );
}
