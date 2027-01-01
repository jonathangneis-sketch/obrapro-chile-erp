"use client";

/** Registro abierto (QR, quién falta, cierre) o ya sellado (PDF, copias, Bodega). */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Copy, FileDown, PenLine, QrCode } from "lucide-react";
import { toast } from "sonner";
import { B2BBadge, B2BButton, B2BErrorState, B2BField, B2BInput, B2BLoadingState, B2BModal } from "@/components/b2b";
import { CAMPO_AREA, CAMPO_LINEA } from "@/components/engineering/sso/SelectorPersonas";
import { ETIQUETA_TIPO_SESION, type SesionFirma } from "@/lib/domain/prevencion/firma/tipos";
import { formatFechaCL, formatFechaHoraChile } from "@/lib/formato";
import { firmaPrevencionClient, type DetalleRegistro } from "@/lib/services/firmaPrevencionClient";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { generarMatrizQR, matrizARectangulos } from "@/lib/utils/qrMatrix";
import { ListaFirmas, ResultadoCierre } from "./DetalleFirmaPartes";

const REFRESCO_MS = 8000;

function CodigoQr({ url }: { url: string }) {
  const matriz = useMemo(() => generarMatrizQR(url, { nivel: "M" }), [url]);
  const lado = matriz.length + 8;
  return (
    <svg viewBox={`0 0 ${lado} ${lado}`} role="img" aria-label="Código QR para firmar" className="mx-auto block w-full max-w-72" shapeRendering="crispEdges">
      {/* Siempre tinta sobre blanco: en tema oscuro la cámara no lo leería. */}
      <rect width={lado} height={lado} fill="white" />
      {matrizARectangulos(matriz).map((r, i) => <rect key={i} x={r.x + 4} y={r.y + 4} width={r.ancho} height={1} fill="black" />)}
    </svg>
  );
}

type Accion = "negativa" | "cerrar" | "anular" | null;

export function DetalleFirmaModal({ id, onCerrar }: { id: string; onCerrar: () => void }) {
  const [detalle, setDetalle] = useState<DetalleRegistro | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Aparte: el refresco automático no debe borrar el error de una acción. */
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const retomado = useRef(false);
  const [accion, setAccion] = useState<Accion>(null);
  const [ocupado, setOcupado] = useState(false);
  const [ahora, setAhora] = useState(() => Date.now());
  const [f, setF] = useState({ rut: "", nombre: "", motivo: "", testigo: "", presentes: false });
  const cambiar = (c: Partial<typeof f>) => setF((p) => ({ ...p, ...c }));

  const cargar = useCallback(
    () =>
      firmaPrevencionClient.detalle(id).then(
        (d) => { setDetalle(d); setErrorCarga(null); setAhora(Date.now()); },
        (e: unknown) => setErrorCarga(mensajeErrorUsuario(e, "No se pudo cargar. Revisa tu conexión.")),
      ),
    [id],
  );
  const estado = detalle?.sesion.estado;
  useEffect(() => {
    void cargar();
    if (estado && estado !== "abierta") return;
    // Mientras está abierta, las firmas aparecen solas. Sin la pestaña a la vista no se consulta.
    const reloj = setInterval(() => { if (!document.hidden) void cargar(); }, REFRESCO_MS);
    return () => clearInterval(reloj);
  }, [cargar, estado]);

  // Copias que nadie alcanzó a enviar (se cerró la pestaña): se retoman al abrir.
  const quedaron = estado === "cerrada" && Boolean(detalle?.registros.some((r) => r.copia.estado === "pendiente") || detalle?.sesion.cierre?.bodega.estado === "pendiente");
  useEffect(() => {
    if (!quedaron || ocupado || retomado.current) return;
    retomado.current = true;
    firmaPrevencionClient.completar(id).then(() => cargar(), () => undefined);
  }, [quedaron, ocupado, id, cargar]);

  const hacer = async (tarea: () => Promise<unknown>, exito: string) => {
    setOcupado(true);
    setError(null);
    try {
      await tarea();
      if (exito) toast.success(exito);
      setAccion(null);
      setF({ rut: "", nombre: "", motivo: "", testigo: "", presentes: false });
    } catch (e) {
      setError(mensajeErrorUsuario(e, "No se pudo completar. Inténtalo de nuevo."));
      setOcupado(false);
      return;
    }
    await cargar();
    setOcupado(false);
  };

  const cerrarRegistro = () =>
    hacer(async () => {
      retomado.current = true;
      await firmaPrevencionClient.cerrar(id, f.motivo);
      // El registro ya quedó sellado: si esto falla, se reintenta desde el detalle.
      await firmaPrevencionClient.completar(id).catch(() => toast.error("El registro quedó sellado, pero faltan copias o Bodega. Reintenta desde aquí."));
    }, "Registro sellado.");
  const descargar = (pedir: () => Promise<Blob>, nombre: string) =>
    hacer(async () => {
      const url = URL.createObjectURL(await pedir());
      const a = document.createElement("a");
      a.href = url;
      a.download = nombre;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }, "");

  const s = detalle?.sesion;
  const vencido = Boolean(s && Date.parse(s.venceEn) <= ahora);
  const firmas = detalle?.registros.filter((r) => r.clase === "firma").length ?? 0;
  const desconocidas = detalle?.registros.filter((r) => r.clase === "desconoce") ?? [];
  // «Cerrando» que no termina: se vuelve a pedir todo, también la declaración.
  const operable = s?.estado === "abierta" || s?.estado === "cerrando";

  return (
    <B2BModal
      abierto
      onCerrar={onCerrar}
      variante="lateral"
      titulo={s?.titulo ?? "Registro con firma"}
      descripcion={s ? `${ETIQUETA_TIPO_SESION[s.tipo]} · ${formatFechaCL(s.fecha)} · ${s.relator}` : undefined}
      icono={PenLine}
      pie={
        s?.estado === "abierta" && !accion ? (
          <>
            <B2BButton variant="ghost" onClick={() => setAccion("anular")}>Anular</B2BButton>
            <B2BButton variant="outline" onClick={() => setAccion("negativa")}>Alguien no quiso firmar</B2BButton>
            <B2BButton onClick={() => setAccion("cerrar")} disabled={detalle?.registros.length === 0}>Cerrar y sellar</B2BButton>
          </>
        ) : s?.estado === "cerrada" ? (
          <B2BButton icon={FileDown} onClick={() => void descargar(() => firmaPrevencionClient.pdf(id), `registro-${s.tipo}-${s.fecha}.pdf`)} cargando={ocupado}>Descargar PDF sellado</B2BButton>
        ) : undefined
      }
    >
      <div className="space-y-6">
        {(error ?? errorCarga) && <B2BErrorState mensaje={error ?? errorCarga ?? ""} />}
        {!detalle && !errorCarga && <B2BLoadingState mensaje="Cargando registro" />}

        {s && detalle && s.estado === "abierta" && !accion && <PanelQr s={s} vencido={vencido} ocupado={ocupado} onRenovar={() => void hacer(() => firmaPrevencionClient.renovarQr(id, 4), "QR nuevo por 4 horas.")} />}

        {s?.estado === "abierta" && accion === "negativa" && (
          <div className="grid gap-4">
            <B2BField id="neg-rut" label="RUT" required><B2BInput className={CAMPO_LINEA} value={f.rut} onChange={(e) => cambiar({ rut: e.target.value })} /></B2BField>
            <B2BField id="neg-nombre" label="Nombre" help="Solo si no está en la lista."><B2BInput className={CAMPO_LINEA} value={f.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} /></B2BField>
            <B2BField id="neg-motivo" label="Motivo" required><textarea className={CAMPO_AREA} maxLength={500} value={f.motivo} onChange={(e) => cambiar({ motivo: e.target.value })} /></B2BField>
            <B2BField id="neg-testigo" label="Quién lo presenció" required><B2BInput className={CAMPO_LINEA} value={f.testigo} onChange={(e) => cambiar({ testigo: e.target.value })} /></B2BField>
            <Botones ocupado={ocupado} texto="Registrar negativa" onVolver={() => setAccion(null)} onSeguir={() => void hacer(() => firmaPrevencionClient.negativa(id, f), "Negativa registrada.")} />
          </div>
        )}

        {operable && accion === "cerrar" && detalle && (
          <div className="grid gap-4">
            <p className="text-cuerpo text-[var(--text-primary)]">
              Se sella con {firmas} {firmas === 1 ? "firma" : "firmas"}. Después nadie puede agregar, corregir ni borrar nada.
            </p>
            {desconocidas.length > 0 && (
              <p role="alert" className="text-cuerpo text-[var(--status-error)]">
                {desconocidas.map((r) => r.nombre).join(", ")}: dice que la firma a su nombre no es suya. Si es así, anula el registro y hazlo de nuevo.
              </p>
            )}
            {detalle.faltantes.length > 0 && (
              <B2BField id="cierre-motivo" label={`Por qué ${detalle.faltantes.length === 1 ? "falta 1 persona" : `faltan ${detalle.faltantes.length} personas`}`} required help="Queda escrito en el PDF junto a sus nombres.">
                <textarea className={CAMPO_AREA} maxLength={500} value={f.motivo} onChange={(e) => cambiar({ motivo: e.target.value })} />
              </B2BField>
            )}
            <label className="flex min-h-11 cursor-pointer items-start gap-4 text-cuerpo text-[var(--text-primary)]">
              <input type="checkbox" className="mt-2 h-5 w-5 shrink-0 accent-[var(--ink)]" checked={f.presentes} onChange={(e) => cambiar({ presentes: e.target.checked })} />
              Confirmo que las personas que firmaron estaban presentes.
            </label>
            <Botones ocupado={ocupado} texto="Cerrar y sellar" bloqueado={!f.presentes} onVolver={() => setAccion(null)} onSeguir={() => void cerrarRegistro()} />
          </div>
        )}

        {operable && accion === "anular" && (
          <div className="grid gap-4">
            <p className="text-cuerpo text-[var(--text-primary)]">El QR deja de servir y el registro queda guardado como anulado, con su motivo.</p>
            <B2BField id="anular-motivo" label="Motivo" required><textarea className={CAMPO_AREA} maxLength={500} value={f.motivo} onChange={(e) => cambiar({ motivo: e.target.value })} /></B2BField>
            <Botones ocupado={ocupado} texto="Anular registro" peligro onVolver={() => setAccion(null)} onSeguir={() => void hacer(() => firmaPrevencionClient.anular(id, f.motivo), "Registro anulado.")} />
          </div>
        )}

        {s?.estado === "cerrando" && !accion && (
          <div className="space-y-4">
            <p className="text-cuerpo text-[var(--text-primary)]">El cierre no terminó. Si pasaron dos minutos, ciérralo de nuevo o anúlalo. Las firmas están guardadas.</p>
            <div className="flex flex-wrap gap-2">
              <B2BButton onClick={() => setAccion("cerrar")}>Cerrar de nuevo</B2BButton>
              <B2BButton variant="outline" onClick={() => setAccion("anular")}>Anular</B2BButton>
            </div>
          </div>
        )}
        {s?.documento && !accion && (
          <B2BButton variant="outline" icon={FileDown} cargando={ocupado} onClick={() => void descargar(() => firmaPrevencionClient.documento(id), s.documento?.nombre ?? "documento.pdf")}>
            Descargar {s.documento.nombre}
          </B2BButton>
        )}
        {s?.estado === "anulada" && s.anulacion && (
          <p className="text-cuerpo text-[var(--text-primary)]">Anulado por {s.anulacion.porNombre} el {formatFechaHoraChile(s.anulacion.en)}. Motivo: {s.anulacion.motivo}</p>
        )}
        {s?.cierre && detalle && (
          <ResultadoCierre detalle={detalle} ocupado={ocupado} onReintentar={() => void hacer(() => firmaPrevencionClient.completar(id, true), "")} />
        )}
        {detalle && !accion && <ListaFirmas detalle={detalle} />}
      </div>
    </B2BModal>
  );
}

function Botones({ ocupado, texto, peligro, bloqueado, onVolver, onSeguir }: {
  ocupado: boolean; texto: string; peligro?: boolean; bloqueado?: boolean; onVolver: () => void; onSeguir: () => void;
}) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <B2BButton variant="ghost" onClick={onVolver} disabled={ocupado}>Volver</B2BButton>
      <B2BButton variant={peligro ? "peligro" : "primary"} onClick={onSeguir} cargando={ocupado} disabled={bloqueado}>{texto}</B2BButton>
    </div>
  );
}

function PanelQr({ s, vencido, ocupado, onRenovar }: { s: SesionFirma; vencido: boolean; ocupado: boolean; onRenovar: () => void }) {
  const url = `${window.location.origin}/firma/${s.token}`;
  if (vencido) {
    return (
      <div className="space-y-4">
        <B2BBadge tono="alerta">El QR venció el {formatFechaHoraChile(s.venceEn)}</B2BBadge>
        <p className="text-cuerpo text-[var(--text-primary)]">Ya no recibe firmas. Genera uno nuevo si falta gente, o cierra el registro.</p>
        <B2BButton variant="outline" icon={QrCode} onClick={onRenovar} cargando={ocupado}>Generar QR nuevo</B2BButton>
      </div>
    );
  }
  return (
    <div className="space-y-4 text-center">
      <CodigoQr url={url} />
      <p className="text-cuerpo text-[var(--text-primary)]">Escanéalo con la cámara del teléfono para leer y firmar.</p>
      <p className="text-caption text-[var(--text-secondary)]">Sirve hasta el {formatFechaHoraChile(s.venceEn)}</p>
      <B2BButton
        variant="outline" icon={Copy}
        onClick={() => void navigator.clipboard.writeText(url).then(() => toast.success("Enlace copiado."), () => toast.error("No se pudo copiar el enlace."))}
      >
        Copiar enlace
      </B2BButton>
    </div>
  );
}
