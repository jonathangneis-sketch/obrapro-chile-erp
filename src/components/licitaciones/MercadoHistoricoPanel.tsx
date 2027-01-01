"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Download, Square } from "lucide-react";
import { formatCLP, formatNumeroDecimal } from "@/lib/formato";
import { B2BBadge, B2BButton, B2BEmptyState, B2BKpi, B2BLoadingState, B2BSelect, B2BTable } from "@/components/b2b";
import { useAuth } from "@/contexts/AuthContext";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";
import { obtenerHistoricoMercado, ingestarHistoricoMercado, type RespuestaHistorico } from "@/app/actions/historicoLicitaciones";
import { curvaPrecioGanador, filtrarHistorico, resumirMercado } from "@/lib/domain/licitaciones/estudio";

interface Props {
  organismo?: string;
  region?: string;
  /** Presupuesto oficial de esta licitación, CLP neto; permite comparar obras de tamaño parecido y traducir razones a pesos. */
  presupuestoOficial?: number;
}

type Alcance = "organismo" | "region" | "todo";
const TH = "px-4 py-2 text-left font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]";
const TITULO = "mb-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]";
const pct = (x: number | null) => (x === null ? "Sin registro" : `${formatNumeroDecimal(x * 100, 1)} %`);

export default function MercadoHistoricoPanel({ organismo, region, presupuestoOficial }: Props) {
  const { user } = useAuth();
  const invitado = esSesionInvitada(user);
  const [datos, setDatos] = useState<RespuestaHistorico | null>(null);
  const [descargando, setDescargando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [alcance, setAlcance] = useState<Alcance>(organismo ? "organismo" : region ? "region" : "todo");
  const [tamanoParecido, setTamanoParecido] = useState(Boolean(presupuestoOficial));
  const detener = useRef(false);

  const cargar = useCallback(async () => {
    if (!user || invitado) return;
    const r = await obtenerHistoricoMercado(await user.getIdToken());
    setDatos(r);
    if (!r.success) setAviso(r.error ?? "No se pudo leer el histórico.");
  }, [user, invitado]);

  useEffect(() => {
    let vivo = true;
    if (!user || invitado) return;
    user
      .getIdToken()
      .then((t) => obtenerHistoricoMercado(t))
      .then((r) => {
        if (!vivo) return;
        setDatos(r);
        if (!r.success) setAviso(r.error ?? "No se pudo leer el histórico.");
      })
      .catch(() => vivo && setAviso("No se pudo leer el histórico."));
    return () => {
      vivo = false;
    };
  }, [user, invitado]);

  const descargar = async (diasObjetivo?: number) => {
    if (!user) return;
    detener.current = false;
    setDescargando(true);
    setAviso(null);
    let sinAvance = 0;
    try {
      for (let ronda = 0; ronda < 60 && !detener.current; ronda++) {
        const r = await ingestarHistoricoMercado(await user.getIdToken(), diasObjetivo);
        if (r.sinTicket) {
          setAviso("Falta el ticket de Mercado Público.");
          break;
        }
        if (!r.success) {
          setAviso(r.error ?? "No se pudo descargar.");
          break;
        }
        const antes = r.estado?.cursorDias;
        await cargar();
        if (r.estado?.completo) break;
        sinAvance = r.nuevos === 0 && antes === r.estado?.cursorDias ? sinAvance + 1 : 0;
        if (sinAvance >= 3) {
          setAviso("La descarga no avanza: Mercado Público no respondió o no hay más licitaciones de obra en ese rango.");
          break;
        }
      }
    } finally {
      setDescargando(false);
    }
  };

  const comparables = useMemo(() => {
    const base = datos?.registros ?? [];
    return filtrarHistorico(base, {
      organismo: alcance === "organismo" ? organismo : undefined,
      region: alcance === "region" ? region : undefined,
      presupuestoMin: tamanoParecido && presupuestoOficial ? presupuestoOficial * 0.5 : undefined,
      presupuestoMax: tamanoParecido && presupuestoOficial ? presupuestoOficial * 1.5 : undefined,
    });
  }, [datos, alcance, organismo, region, tamanoParecido, presupuestoOficial]);

  const resumen = useMemo(() => resumirMercado(comparables), [comparables]);
  const curva = useMemo(() => curvaPrecioGanador(comparables, 0.8, 1.0, 0.02), [comparables]);

  if (invitado) {
    return <B2BEmptyState titulo="Histórico de mercado" detalle="Disponible con una organización activa: se descarga con el ticket de Mercado Público de tu empresa." />;
  }
  if (!datos && !aviso) return <B2BLoadingState />;

  const estado = datos?.estado;
  const total = datos?.registros.length ?? 0;

  return (
    <section aria-label="Histórico de mercado" className="space-y-4">
      <h4 className={TITULO}>6 · Qué se ha ganado antes (Mercado Público)</h4>

      {datos && !datos.tieneTicket && total === 0 ? (
        <>
          <B2BEmptyState
            titulo="Sin ticket de Mercado Público"
            detalle="El histórico de adjudicaciones se descarga con el ticket gratuito de tu empresa. Ingrésalo y la descarga queda lista para ejecutarse."
          />
          <Link href="/dashboard/configuracion/integraciones" className="text-cuerpo font-semibold text-[var(--primary)] underline">
            Ir a Configuración → Integraciones
          </Link>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <B2BButton variant="outline" tamano="sm" icon={Download} disabled={descargando || !datos?.tieneTicket} onClick={() => void descargar()}>
              {total === 0 ? "Descargar histórico" : "Descargar más"}
            </B2BButton>
            {estado && estado.cursorDias >= estado.diasObjetivo && (
              <B2BButton variant="ghost" tamano="sm" disabled={descargando} onClick={() => void descargar(estado.diasObjetivo + 365)}>
                Ampliar un año atrás
              </B2BButton>
            )}
            {descargando && (
              <B2BButton variant="ghost" tamano="sm" icon={Square} onClick={() => (detener.current = true)}>
                Detener
              </B2BButton>
            )}
            <span className="text-caption text-[var(--text-muted)]">
              {estado
                ? `${estado.guardadas} licitaciones guardadas · revisado hasta hace ${estado.cursorDias} días de ${estado.diasObjetivo}${estado.completo ? " (completo)" : ""}`
                : "Sin descargas todavía"}
            </span>
          </div>
          {(aviso || estado?.ultimoError) && <B2BBadge tono="alerta">{aviso ?? estado?.ultimoError}</B2BBadge>}
        </>
      )}

      {total > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-4 text-caption text-[var(--text-primary)]">
            <label className="flex items-center gap-2">
              Comparar con
              <B2BSelect aria-label="Comparar con" value={alcance} onChange={(ev) => setAlcance(ev.target.value as Alcance)}>
                {organismo && <option value="organismo">Mismo organismo</option>}
                {region && <option value="region">Misma región</option>}
                <option value="todo">Todo el histórico</option>
              </B2BSelect>
            </label>
            {presupuestoOficial ? (
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={tamanoParecido} onChange={(ev) => setTamanoParecido(ev.target.checked)} />
                Solo obras de tamaño parecido (±50 % del presupuesto)
              </label>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-4 @3xl:grid-cols-4">
            <B2BKpi etiqueta="Adjudicaciones comparables" valor={String(resumen.licitaciones)} nota={`${curva.muestra} con presupuesto y precio`} />
            <B2BKpi etiqueta="Razón ganadora mediana" valor={pct(curva.razonGanadora.mediana)} nota="Precio adjudicado ÷ presupuesto" />
            <B2BKpi
              etiqueta="Rango habitual (P25–P75)"
              valor={curva.razonGanadora.p25 === null ? "Sin registro" : `${pct(curva.razonGanadora.p25)} – ${pct(curva.razonGanadora.p75)}`}
            />
            <B2BKpi
              etiqueta="Adjudicatario más frecuente"
              valor={resumen.ganadoresFrecuentes[0]?.nombre ?? resumen.ganadoresFrecuentes[0]?.proveedor ?? "Sin registro"}
              nota={resumen.ganadoresFrecuentes[0] ? `${resumen.ganadoresFrecuentes[0].adjudicaciones} adjudicaciones` : undefined}
            />
          </div>

          {curva.puntos.length > 0 && (
            <B2BTable className="overflow-x-auto">
              <table className="w-full min-w-[480px] border-collapse text-cuerpo">
                <thead>
                  <tr className="border-b border-[var(--text-primary)] bg-[var(--bg-elevated)]">
                    <th className={TH}>Si ofertas</th>
                    {presupuestoOficial ? <th className={TH}>Precio neto</th> : null}
                    <th className={TH}>Se adjudicó a ese precio o más, en</th>
                  </tr>
                </thead>
                <tbody>
                  {curva.puntos.map((p) => (
                    <tr key={p.razon} className="border-b border-[var(--border-subtle)]">
                      <td className="px-4 py-2 font-mono">{pct(p.razon)} del presupuesto</td>
                      {presupuestoOficial ? <td className="px-4 py-2 font-mono">{formatCLP(Math.round(p.razon * presupuestoOficial))}</td> : null}
                      <td className="px-4 py-2 font-mono">{pct(p.probabilidad)} de los casos</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </B2BTable>
          )}

          <ul className="space-y-2">
            {[...curva.advertencias, ...resumen.advertencias].map((a, i) => (
              <li key={i}><B2BBadge tono="neutro">{a}</B2BBadge></li>
            ))}
          </ul>
          <p className="text-caption text-[var(--text-muted)]">
            Fuente: adjudicaciones de la API pública de Mercado Público. No incluye las ofertas de quienes perdieron, así
            que la tabla vale como referencia de precio ganador cuando el precio pesa mucho en la pauta; con otros
            criterios importantes, usa la pauta y los rivales de arriba. Se asume que presupuesto y monto adjudicado
            están en la misma base (neto): verifícalo con una licitación que conozcas.
          </p>
        </>
      )}
    </section>
  );
}
