"use client";

/**
 * Configuración > Reclamos de RUT (30-dic-2026). SOLO equipo de OBRA PRO.
 *
 * Cuando una empresa registra un RUT que ya tiene otra organización, puede
 * crear su cuenta igual y reclamarlo (`lib/services/reclamoRut.ts`). El equipo
 * recibe el aviso por correo, le pide un documento del SII (e-RUT o carpeta
 * tributaria) y lo resuelve aquí. La ruta `/api/plataforma/reclamos-rut` decide
 * quién es operador; a cualquier otra persona le responde 403 y esta pantalla
 * lo dice.
 */
import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { auth } from "@/lib/firebase";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BButton, B2BErrorState, B2BLoadingState, B2BPanel } from "@/components/b2b";
import { B2BConfirmModal } from "@/components/b2b/B2BConfirmModal";
import { formatearRut } from "@/lib/rut";

interface Solicitud {
  id: string;
  rut: string;
  nombreReclamante: string;
  emailReclamante: string;
  organizacionReclamante: string;
  organizacionActual: string | null;
  creadoEn: string;
}

async function llamar(metodo: "GET" | "POST", cuerpo?: unknown): Promise<Response> {
  const user = auth.currentUser;
  if (!user) throw new Error("No hay una sesión activa.");
  const token = await user.getIdToken();
  return fetch("/api/plataforma/reclamos-rut", {
    method: metodo,
    headers: { Authorization: `Bearer ${token}`, ...(cuerpo ? { "Content-Type": "application/json" } : {}) },
    ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}),
    cache: "no-store",
  });
}

export default function ReclamosRutPage() {
  const [solicitudes, setSolicitudes] = useState<Solicitud[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [resolviendo, setResolviendo] = useState<string | null>(null);
  const [pendiente, setPendiente] = useState<{ s: Solicitud; decision: "aprobar" | "rechazar" } | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const res = await llamar("GET");
      const body = (await res.json().catch(() => ({}))) as { solicitudes?: Solicitud[]; error?: string };
      if (!res.ok) {
        setError(body.error ?? "No se pudieron cargar los reclamos.");
        return;
      }
      setError(null);
      setSolicitudes(body.solicitudes ?? []);
    } catch {
      setError("No se pudieron cargar los reclamos.");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const resolver = async (s: Solicitud, decision: "aprobar" | "rechazar") => {
    setResolviendo(s.id);
    try {
      const res = await llamar("POST", { solicitudId: s.id, decision });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(body.error ?? "No se pudo resolver el reclamo.");
        return;
      }
      toast.success(decision === "aprobar" ? "RUT asignado." : "Reclamo rechazado.");
      setSolicitudes((prev) => (prev ?? []).filter((x) => x.id !== s.id));
    } catch {
      toast.error("No se pudo resolver el reclamo.");
    } finally {
      setResolviendo(null);
    }
  };

  return (
    <div className="flex flex-col p-4 @xl:p-6 @5xl:p-8 bg-[var(--bg-surface)] min-h-full">
      <div className="max-w-[1100px] mx-auto w-full space-y-6">
        <EncabezadoPagina
          seccion="Configuración"
          icono={BadgeCheck}
          titulo="Reclamos de RUT"
          descripcion="Empresas que dicen ser dueñas de un RUT ya registrado. Pide el e-RUT o la carpeta tributaria del SII antes de aprobar."
        />
        <div className="flex justify-end">
          <B2BButton variant="outline" tamano="md" icon={RefreshCw} onClick={() => void cargar()} cargando={cargando}>
            Actualizar
          </B2BButton>
        </div>
        {cargando && !solicitudes && <B2BLoadingState mensaje="Cargando reclamos" />}
        {!cargando && error && <B2BErrorState mensaje={error} />}
        {solicitudes && solicitudes.length === 0 && !error && (
          <B2BPanel relleno="normal" vacio>
            <p className="text-[13px] text-[var(--text-secondary)]">No hay reclamos pendientes.</p>
          </B2BPanel>
        )}
        {solicitudes?.map((s) => (
          <B2BPanel key={s.id} relleno="normal" className="space-y-3">
            <div className="text-[13px] leading-relaxed text-[var(--text-primary)]">
              <p className="font-semibold">
                {s.nombreReclamante} reclama el RUT {formatearRut(s.rut)}
              </p>
              <p className="text-[var(--text-secondary)]">Correo: {s.emailReclamante || "sin correo"}</p>
              <p className="text-[var(--text-secondary)] break-all">
                Organización que lo tiene hoy: {s.organizacionActual ?? "desconocida"}
              </p>
              <p className="text-[var(--text-muted)]">Recibido el {new Date(s.creadoEn).toLocaleString("es-CL")}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <B2BButton
                tamano="sm"
                disabled={resolviendo !== null}
                cargando={resolviendo === s.id}
                onClick={() => setPendiente({ s, decision: "aprobar" })}
              >
                Asignar el RUT
              </B2BButton>
              <B2BButton
                tamano="sm"
                variant="outline"
                disabled={resolviendo !== null}
                onClick={() => setPendiente({ s, decision: "rechazar" })}
              >
                Rechazar
              </B2BButton>
            </div>
          </B2BPanel>
        ))}
      </div>
      <B2BConfirmModal
        abierto={pendiente !== null}
        onCerrar={() => setPendiente(null)}
        onConfirmar={() => {
          const p = pendiente;
          setPendiente(null);
          if (p) void resolver(p.s, p.decision);
        }}
        titulo={pendiente?.decision === "aprobar" ? "Asignar el RUT" : "Rechazar el reclamo"}
        mensaje={
          pendiente
            ? pendiente.decision === "aprobar"
              ? `${pendiente.s.nombreReclamante} queda con el RUT ${formatearRut(pendiente.s.rut)}. La otra organización queda sin RUT; sus datos no se borran.`
              : `${pendiente.s.nombreReclamante} queda sin RUT hasta que escriba el correcto.`
            : ""
        }
        textoConfirmar={pendiente?.decision === "aprobar" ? "Asignar" : "Rechazar"}
        variante={pendiente?.decision === "rechazar" ? "peligro" : "primary"}
      />
    </div>
  );
}
