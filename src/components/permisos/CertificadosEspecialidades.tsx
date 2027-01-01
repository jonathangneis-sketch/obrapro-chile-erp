"use client";

/**
 * Certificados de especialidades de la obra (TE1, TC6, agua, ascensores…).
 * Es un registro: el estado se deriva de las fechas que escribe el usuario.
 */
import { useEffect, useMemo, useState } from "react";
import { BadgeCheck, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  B2BBadge,
  B2BButton,
  B2BConfirmModal,
  B2BEmptyState,
  B2BErrorState,
  B2BField,
  B2BInput,
  B2BLoadingState,
  B2BModal,
  B2BPanel,
  B2BSelect,
  type B2BBadgeTono,
} from "@/components/b2b";
import { useAuth } from "@/contexts/AuthContext";
import { ROLES_BORRA_DOCUMENTOS } from "@/lib/domain/rbac/permissions";
import { usePartidasProyecto } from "@/hooks/usePartidasProyecto";
import { usePermissions } from "@/hooks/usePermissions";
import {
  NOMBRE_ESTADO_CERTIFICADO,
  TIPOS_CERTIFICADO,
  estadoCertificado,
  ordenarCertificados,
  validarCertificado,
  type DatosCertificado,
  type EstadoCertificado,
} from "@/lib/domain/permisos/certificados";
import {
  certificadosObraService,
  type CertificadoEnPantalla,
} from "@/lib/services/certificadosObraService";
import { fechaISOChile, formatFechaCL } from "@/lib/utils/fechaChile";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";

const TONO: Record<EstadoCertificado, B2BBadgeTono> = {
  pendiente: "neutro",
  vigente: "ok",
  por_vencer: "alerta",
  vencido: "alerta",
};

export function CertificadosEspecialidades({ proyectoId }: { proyectoId: string }) {
  const { user, sesion } = useAuth();
  const puedeEditar = usePermissions().canWrite("proyectos");
  const [lista, setLista] = useState<CertificadoEnPantalla[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const [editando, setEditando] = useState<CertificadoEnPantalla | "nuevo" | null>(null);
  const [porEliminar, setPorEliminar] = useState<CertificadoEnPantalla | null>(null);
  const uid = user?.uid;
  const organizationId = sesion?.organizationId;
  const hoy = fechaISOChile();

  useEffect(() => {
    if (!uid || !organizationId) return;
    return certificadosObraService.suscribir(
      proyectoId,
      (l, desdeCache) => {
        // Vacío solo en la copia local no prueba que no haya certificados.
        setLista(l.length === 0 && desdeCache ? null : l);
        setFallo(false);
      },
      () => setFallo(true),
    );
  }, [proyectoId, uid, organizationId]);

  const ordenada = useMemo(() => ordenarCertificados(lista ?? [], hoy), [lista, hoy]);

  // No se espera la respuesta: sin señal no llega hasta reconectar.
  const guardar = (datos: DatosCertificado) => {
    if (!uid || !organizationId || !editando) return;
    certificadosObraService
      .guardar(proyectoId, datos, { uid, organizationId }, editando === "nuevo" ? undefined : editando)
      .catch((err) =>
        toast.error(mensajeErrorUsuario(err, "No se guardó el certificado. Vuelve a ingresarlo.")),
      );
    setEditando(null);
  };

  const eliminar = () => {
    if (!porEliminar) return;
    certificadosObraService
      .eliminar(proyectoId, porEliminar.id)
      .catch((err) => toast.error(mensajeErrorUsuario(err, "No se pudo eliminar el certificado.")));
    setPorEliminar(null);
  };

  return (
    <section aria-labelledby="certificados-titulo" className="mt-8 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-64">
          <h2 id="certificados-titulo" className="font-display text-cuerpo font-bold text-[var(--text-primary)]">
            Certificados de especialidades
          </h2>
          <p className="mt-2 text-caption text-[var(--text-secondary)]">
            Lleva aquí el registro. ObraPro no tramita ni emite certificados ante la SEC ni otras entidades.
          </p>
        </div>
        {puedeEditar && (
          <B2BButton icon={Plus} variant="outline" onClick={() => setEditando("nuevo")}>
            Agregar certificado
          </B2BButton>
        )}
      </div>

      {fallo ? (
        <B2BErrorState mensaje="No se pudieron cargar los certificados. Recarga la página." />
      ) : lista === null ? (
        <B2BLoadingState mensaje="Cargando certificados. Sin señal, aparecerán al reconectar." />
      ) : ordenada.length === 0 ? (
        <B2BEmptyState
          titulo="Sin certificados registrados"
          detalle="Por ejemplo: TE1, TC6, dotación de agua y alcantarillado, ascensores."
        />
      ) : (
        <ul className="space-y-2" aria-label="Certificados de especialidades">
          {ordenada.map((c) => {
            const estado = estadoCertificado(c, hoy);
            return (
              <li key={c.id}>
                <B2BPanel
                  relleno="compacto"
                  className="flex flex-col gap-4 @2xl:flex-row @2xl:items-center @2xl:justify-between"
                >
                  <div className="min-w-0">
                    <p className="break-words text-cuerpo font-semibold text-[var(--text-primary)]">
                      {c.tipo} · {c.especialidad}
                    </p>
                    <p className="mt-2 break-words text-caption text-[var(--text-secondary)]">
                      {c.numero ? `N° ${c.numero}` : "Sin número"}
                      {c.emisor ? ` · ${c.emisor}` : ""}
                      {c.fechaEmision ? ` · Emitido ${formatFechaCL(c.fechaEmision)}` : ""}
                      {c.fechaVencimiento ? ` · Vence ${formatFechaCL(c.fechaVencimiento)}` : ""}
                    </p>
                    {c.partidaNombre && (
                      <p className="mt-2 break-words text-caption text-[var(--text-muted)]">Partida: {c.partidaNombre}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {c.porEnviar && <B2BBadge>Pendiente de enviar</B2BBadge>}
                    <B2BBadge tono={TONO[estado]}>{NOMBRE_ESTADO_CERTIFICADO[estado]}</B2BBadge>
                    {puedeEditar && (
                      <>
                        <B2BButton tamano="sm" variant="outline" onClick={() => setEditando(c)}>
                          Editar
                        </B2BButton>
                        {(ROLES_BORRA_DOCUMENTOS.includes(sesion?.rolAplicacion ?? "") || c.creadoPor === uid) && (
                          <B2BButton tamano="sm" variant="ghost" onClick={() => setPorEliminar(c)}>
                            Eliminar
                          </B2BButton>
                        )}
                      </>
                    )}
                  </div>
                </B2BPanel>
              </li>
            );
          })}
        </ul>
      )}

      {editando && (
        <FormularioCertificado
          key={editando === "nuevo" ? "nuevo" : editando.id}
          proyectoId={proyectoId}
          inicial={editando === "nuevo" ? null : editando}
          hoy={hoy}
          onCerrar={() => setEditando(null)}
          onGuardar={guardar}
        />
      )}

      <B2BConfirmModal
        abierto={porEliminar !== null}
        onCerrar={() => setPorEliminar(null)}
        onConfirmar={eliminar}
        titulo="Eliminar certificado"
        mensaje={`Se eliminará el registro de ${porEliminar?.tipo ?? "este certificado"}. No se puede deshacer.`}
        textoConfirmar="Eliminar"
      />
    </section>
  );
}

function FormularioCertificado({
  proyectoId,
  inicial,
  hoy,
  onCerrar,
  onGuardar,
}: {
  proyectoId: string;
  inicial: CertificadoEnPantalla | null;
  hoy: string;
  onCerrar: () => void;
  onGuardar: (datos: DatosCertificado) => void;
}) {
  // Las partidas se leen solo al abrir el formulario, no en cada visita.
  const { partidas, loading: cargandoPartidas, error: errorPartidas } = usePartidasProyecto(proyectoId);
  const [form, setForm] = useState<DatosCertificado>({
    tipo: inicial?.tipo ?? "",
    especialidad: inicial?.especialidad ?? "",
    numero: inicial?.numero ?? "",
    emisor: inicial?.emisor ?? "",
    fechaEmision: inicial?.fechaEmision ?? "",
    fechaVencimiento: inicial?.fechaVencimiento ?? "",
    partidaId: inicial?.partidaId ?? "",
    partidaNombre: inicial?.partidaNombre ?? "",
  });
  const [errores, setErrores] = useState<ReturnType<typeof validarCertificado>>({});
  const poner = (cambio: Partial<DatosCertificado>) => setForm((f) => ({ ...f, ...cambio }));
  const sugerencia = TIPOS_CERTIFICADO.find((t) => t.tipo === form.tipo.trim());
  const partidaFuera = !!form.partidaId && !partidas.some((p) => p.id === form.partidaId);

  const enviar = () => {
    const e = validarCertificado(form, hoy);
    setErrores(e);
    if (Object.keys(e).length === 0) onGuardar(form);
  };

  return (
    <B2BModal
      abierto
      onCerrar={onCerrar}
      titulo={inicial ? "Editar certificado" : "Agregar certificado"}
      icono={BadgeCheck}
      tamano="md"
      cerrarAlClicFuera={false}
      pie={
        <>
          <B2BButton variant="ghost" onClick={onCerrar}>
            Cancelar
          </B2BButton>
          <B2BButton onClick={enviar}>Guardar</B2BButton>
        </>
      }
    >
      <div className="grid gap-4 @md:grid-cols-2">
        <B2BField
          id="cert-tipo"
          label="Tipo"
          required
          error={errores.tipo}
          help={sugerencia?.descripcion ?? "Elige de la lista o escribe otro."}
        >
          <B2BInput
            className="normal-case"
            list="cert-tipos"
            value={form.tipo}
            onChange={(e) => {
              const elegido = TIPOS_CERTIFICADO.find((t) => t.tipo === e.target.value);
              poner({
                tipo: e.target.value,
                ...(elegido && !form.especialidad ? { especialidad: elegido.especialidad } : {}),
              });
            }}
          />
        </B2BField>
        <B2BField id="cert-especialidad" label="Especialidad" required error={errores.especialidad}>
          <B2BInput
            className="normal-case"
            value={form.especialidad}
            onChange={(e) => poner({ especialidad: e.target.value })}
          />
        </B2BField>
        <B2BField id="cert-numero" label="N° de certificado o folio" help="Sin número queda como pendiente.">
          <B2BInput className="normal-case" value={form.numero} onChange={(e) => poner({ numero: e.target.value })} />
        </B2BField>
        <B2BField id="cert-emisor" label="Instalador o entidad">
          <B2BInput className="normal-case" value={form.emisor} onChange={(e) => poner({ emisor: e.target.value })} />
        </B2BField>
        <B2BField id="cert-emision" label="Fecha de emisión" error={errores.fechaEmision}>
          <B2BInput type="date" value={form.fechaEmision} onChange={(e) => poner({ fechaEmision: e.target.value })} />
        </B2BField>
        <B2BField id="cert-vence" label="Vence (opcional)" error={errores.fechaVencimiento}>
          <B2BInput
            type="date"
            value={form.fechaVencimiento}
            onChange={(e) => poner({ fechaVencimiento: e.target.value })}
          />
        </B2BField>
        <B2BField
          id="cert-partida"
          label="Partida (opcional)"
          help={errorPartidas ? "No se pudieron cargar las partidas." : undefined}
          className="@md:col-span-2"
        >
          <B2BSelect
            className="normal-case"
            value={form.partidaId}
            disabled={cargandoPartidas}
            onChange={(e) => {
              const p = partidas.find((x) => x.id === e.target.value);
              poner({
                partidaId: e.target.value,
                partidaNombre: p ? [p.codigo, p.descripcion].filter(Boolean).join(" · ") : "",
              });
            }}
          >
            <option value="">{cargandoPartidas ? "Cargando partidas…" : "Sin partida"}</option>
            {partidaFuera && <option value={form.partidaId}>{form.partidaNombre || "Partida registrada"}</option>}
            {partidas.map((p) => (
              <option key={p.id} value={p.id}>
                {[p.codigo, p.descripcion].filter(Boolean).join(" · ")}
              </option>
            ))}
          </B2BSelect>
        </B2BField>
      </div>
      <datalist id="cert-tipos">
        {TIPOS_CERTIFICADO.map((t) => (
          <option key={t.tipo} value={t.tipo}>
            {t.descripcion ?? t.especialidad}
          </option>
        ))}
      </datalist>
    </B2BModal>
  );
}
