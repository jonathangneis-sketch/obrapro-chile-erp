"use client";

/** Alta de un registro con firma: qué se firma, quién lo firma y cuánto dura el QR. */
import { useEffect, useMemo, useState } from "react";
import { PenLine } from "lucide-react";
import { B2BButton, B2BField, B2BInput, B2BModal, B2BSelect } from "@/components/b2b";
import { CAMPO_AREA, CAMPO_LINEA } from "@/components/engineering/sso/SelectorPersonas";
import { useAuth } from "@/contexts/AuthContext";
import { AVISO_DOTACION_SIN_PLAN } from "@/lib/domain/billing/moduloAcceso";
import { NOTA_TIPO, PLANTILLAS_BASE } from "@/lib/domain/prevencion/firma/plantillas";
import { HORAS_VIGENCIA, HORAS_VIGENCIA_DEFECTO, MAX_CONTENIDO, MAX_DOCUMENTO_BYTES } from "@/lib/domain/prevencion/firma/reglas";
import { ETIQUETA_TIPO_SESION, TIPOS_SESION, type TipoSesionFirma } from "@/lib/domain/prevencion/firma/tipos";
import { fechaISOChile } from "@/lib/formato";
import { getItemsBodega } from "@/lib/repositories/bodegaRepository";
import { listarDotacion } from "@/lib/services/dotacionClient";
import { firmaPrevencionClient } from "@/lib/services/firmaPrevencionClient";
import { getTarjetasLean } from "@/lib/services/leanService";
import { esErrorPorPlan } from "@/lib/utils/errorConsultaApi";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { EppEntrega, PersonasQueFirman, type EppElegido, type ExternoConRut, type Opcion } from "./NuevoRegistroPartes";

const inicial = PLANTILLAS_BASE[0];

export function NuevoRegistroModal({ proyectoId, onCerrar, onCreado }: {
  proyectoId: string;
  onCerrar: () => void;
  onCreado: (id: string) => void;
}) {
  const { user } = useAuth();
  const [d, setD] = useState({
    tipo: inicial.tipo as TipoSesionFirma, titulo: "", contenido: "", relator: user?.displayName ?? "", lugar: "",
    duracionMin: "", fecha: fechaISOChile(), horasVigencia: HORAS_VIGENCIA_DEFECTO, tareaId: "",
  });
  const cambiar = (c: Partial<typeof d>) => setD((p) => ({ ...p, ...c }));
  const [documento, setDocumento] = useState<File | null>(null);
  const [dotacion, setDotacion] = useState<Opcion[]>([]);
  const [avisoDotacion, setAvisoDotacion] = useState<string | null>("Cargando la dotación…");
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [externos, setExternos] = useState<ExternoConRut[]>([]);
  const [tareas, setTareas] = useState<Opcion[]>([]);
  const [bodega, setBodega] = useState<Opcion[]>([]);
  const [epp, setEpp] = useState<EppElegido[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let vivo = true;
    listarDotacion(proyectoId).then(
      (l) => {
        if (!vivo) return;
        const lista = l
          .map((t) => ({ id: t.id, nombre: `${t.nombres} ${t.apellidos}`.trim() }))
          .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
        setDotacion(lista);
        // Lo normal es que firme toda la cuadrilla: se quita a quien no vino.
        setElegidos(lista.map((p) => p.id));
        setAvisoDotacion(lista.length === 0 ? "Esta obra no tiene trabajadores asignados en Personal." : null);
      },
      (e: unknown) => vivo && setAvisoDotacion(esErrorPorPlan(e) ? AVISO_DOTACION_SIN_PLAN : "No se pudo cargar la dotación. Puedes anotar a las personas a mano."),
    );
    // La tarea y la Bodega son opcionales: sin ellas el registro se crea igual.
    getTarjetasLean(proyectoId)
      .then((l) => vivo && setTareas(l.filter((t) => t.estado !== "TERMINADA").map((t) => ({ id: t.id, nombre: t.nombreTarea }))))
      .catch(() => undefined);
    getItemsBodega(proyectoId)
      .then((l) => vivo && setBodega(l.map((i) => ({ id: i.id, nombre: `${i.nombre} (${i.stockActual} ${i.unidad})` }))))
      .catch(() => undefined);
    return () => { vivo = false; };
  }, [proyectoId]);

  const plantillas = useMemo(() => PLANTILLAS_BASE.filter((p) => p.tipo === d.tipo), [d.tipo]);
  const usarPlantilla = (id: string) => {
    const p = PLANTILLAS_BASE.find((x) => x.id === id);
    if (p) cambiar({ titulo: p.titulo, contenido: p.contenido, duracionMin: p.duracionMin ? String(p.duracionMin) : "" });
  };

  const crear = async () => {
    if (documento && documento.size > MAX_DOCUMENTO_BYTES) return setError("El PDF pesa más de 4 MB. Redúcelo y súbelo de nuevo.");
    setError(null);
    setGuardando(true);
    try {
      const tarea = tareas.find((t) => t.id === d.tareaId);
      onCreado(await firmaPrevencionClient.crear({
        ...d, proyectoId, duracionMin: Number(d.duracionMin || 0), tarea: tarea ?? null, trabajadorIds: elegidos, externos,
        epp: d.tipo === "entrega_epp" ? epp.map((e) => ({ bodegaItemId: e.bodegaItemId, cantidadPorPersona: Number(e.cantidad.replace(",", ".")) })) : [],
      }, documento));
    } catch (e) {
      setError(mensajeErrorUsuario(e, "No se pudo crear el registro. Revisa tu conexión e inténtalo de nuevo."));
      setGuardando(false);
    }
  };

  return (
    <B2BModal
      abierto
      onCerrar={onCerrar}
      titulo="Nuevo registro con firma"
      descripcion="Al crearlo aparece el QR. Después ya no se edita: si te equivocas, se anula y se hace otro."
      icono={PenLine}
      cerrarAlClicFuera={false}
      pie={
        <>
          {error && <p role="alert" className="w-full text-caption text-[var(--status-error)]">{error}</p>}
          <B2BButton variant="ghost" onClick={onCerrar}>Cancelar</B2BButton>
          <B2BButton onClick={() => void crear()} cargando={guardando}>Crear y mostrar QR</B2BButton>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <B2BField id="firma-tipo" label="Qué se firma" required help={NOTA_TIPO[d.tipo]} className="sm:col-span-2">
          <B2BSelect className={CAMPO_LINEA} value={d.tipo} onChange={(e) => cambiar({ tipo: e.target.value as TipoSesionFirma })}>
            {TIPOS_SESION.map((t) => <option key={t} value={t}>{ETIQUETA_TIPO_SESION[t]}</option>)}
          </B2BSelect>
        </B2BField>
        <B2BField id="firma-plantilla" label="Partir de una plantilla" help="Es un borrador: adáptalo a tu obra." className="sm:col-span-2">
          <B2BSelect className={CAMPO_LINEA} value="" onChange={(e) => usarPlantilla(e.target.value)}>
            <option value="">Elegir</option>
            {plantillas.map((p) => <option key={p.id} value={p.id}>{p.titulo}</option>)}
          </B2BSelect>
        </B2BField>
        <B2BField id="firma-titulo" label="Tema" required className="sm:col-span-2">
          <B2BInput className={CAMPO_LINEA} maxLength={200} value={d.titulo} onChange={(e) => cambiar({ titulo: e.target.value })} />
        </B2BField>
        <B2BField id="firma-contenido" label="Contenido que leerá cada persona" className="sm:col-span-2">
          <textarea className={CAMPO_AREA} rows={8} maxLength={MAX_CONTENIDO} value={d.contenido} onChange={(e) => cambiar({ contenido: e.target.value })} />
        </B2BField>
        <B2BField id="firma-documento" label="Documento PDF (opcional, hasta 4 MB)" className="sm:col-span-2">
          <B2BInput className={CAMPO_LINEA} type="file" accept="application/pdf" onChange={(e) => setDocumento(e.target.files?.[0] ?? null)} />
        </B2BField>
        <B2BField id="firma-relator" label="Quién dicta o entrega" required>
          <B2BInput className={CAMPO_LINEA} maxLength={120} value={d.relator} onChange={(e) => cambiar({ relator: e.target.value })} />
        </B2BField>
        <B2BField id="firma-lugar" label="Lugar">
          <B2BInput className={CAMPO_LINEA} maxLength={160} value={d.lugar} onChange={(e) => cambiar({ lugar: e.target.value })} />
        </B2BField>
        <B2BField id="firma-fecha" label="Fecha" required>
          <B2BInput className={CAMPO_LINEA} type="date" max={fechaISOChile()} value={d.fecha} onChange={(e) => cambiar({ fecha: e.target.value })} />
        </B2BField>
        <B2BField id="firma-duracion" label="Duración (minutos)">
          <B2BInput className={CAMPO_LINEA} type="number" inputMode="numeric" min={0} max={1440} value={d.duracionMin} onChange={(e) => cambiar({ duracionMin: e.target.value })} />
        </B2BField>
        <B2BField id="firma-tarea" label="Tarea del plan semanal">
          <B2BSelect
            className={CAMPO_LINEA}
            value={d.tareaId}
            onChange={(e) => {
              const t = tareas.find((x) => x.id === e.target.value);
              cambiar({ tareaId: e.target.value, ...(t && !d.titulo.trim() ? { titulo: t.nombre } : {}) });
            }}
          >
            <option value="">{tareas.length === 0 ? "Sin tareas en el plan" : "Ninguna"}</option>
            {tareas.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </B2BSelect>
        </B2BField>
        <B2BField id="firma-vigencia" label="El QR sirve por" required>
          <B2BSelect className={CAMPO_LINEA} value={d.horasVigencia} onChange={(e) => cambiar({ horasVigencia: Number(e.target.value) })}>
            {HORAS_VIGENCIA.map((h) => <option key={h} value={h}>{h === 1 ? "1 hora" : `${h} horas`}</option>)}
          </B2BSelect>
        </B2BField>
        {d.tipo === "entrega_epp" && <EppEntrega bodega={bodega} epp={epp} onEpp={setEpp} />}
        <PersonasQueFirman dotacion={dotacion} aviso={avisoDotacion} elegidos={elegidos} onElegidos={setElegidos} externos={externos} onExternos={setExternos} />
      </div>
    </B2BModal>
  );
}
