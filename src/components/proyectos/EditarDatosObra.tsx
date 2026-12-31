"use client";

/** Botón y formulario para corregir los datos de una obra (contrato, fechas y presupuesto). */

import * as React from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { B2BButton, B2BField, B2BInput, B2BModal, B2BSelect } from "@/components/b2b";
import { useAuth } from "@/contexts/AuthContext";
import { ESTADOS_EDITABLES, ROLES_CABECERA_OBRA, validarCabeceraObra } from "@/lib/domain/proyectos/cabeceraObra";
import { vistaProyecto } from "@/lib/domain/proyectos/vistaProyecto";
import { parseNumeroChile } from "@/lib/utils/numeroChile";
import { projectApplicationService } from "@/lib/services/projectApplicationService";
import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";

const VACIO = { nombre: "", mandante: "", estado: "ACTIVO", fechaInicio: "", plazoDias: "", presupuestoVenta: "", presupuestoMeta: "" };
const FALLA = "No se pudieron guardar los datos de la obra.";
const conPuntos = (n: unknown) => (typeof n === "number" && n > 0 ? n.toLocaleString("es-CL", { maximumFractionDigits: 4 }) : "");
/** Vacío = 0; texto que no es número = NaN, y la validación lo rechaza. */
const aNumero = (t: string) => (t.trim() === "" ? 0 : (parseNumeroChile(t) ?? Number.NaN));

export function EditarDatosObra({ proyectoId, onCambio }: { proyectoId: string; onCambio: () => void }) {
  const { sesion } = useAuth();
  const [abierto, setAbierto] = React.useState(false);
  const [cargando, setCargando] = React.useState(false);
  const [moneda, setMoneda] = React.useState("CLP");
  const [form, setForm] = React.useState(VACIO);

  if (!sesion?.rolAplicacion || !(ROLES_CABECERA_OBRA as readonly string[]).includes(sesion.rolAplicacion)) return null;

  const abrir = async () => {
    setCargando(true);
    try {
      const obra = (await projectApplicationService.getById(proyectoId)) as unknown as Record<string, unknown> | null;
      if (!obra) throw new Error("No se encontró la obra.");
      const v = vistaProyecto({ ...obra, id: proyectoId });
      setMoneda(v.moneda);
      setForm({
        nombre: v.nombre,
        mandante: v.cliente,
        estado: typeof obra.estado === "string" && obra.estado in ESTADOS_EDITABLES ? obra.estado : "ACTIVO",
        fechaInicio: v.fechaInicio,
        plazoDias: conPuntos(obra.plazoDias),
        presupuestoVenta: conPuntos(v.presupuesto),
        presupuestoMeta: conPuntos(obra.presupuestoMeta),
      });
      setAbierto(true);
    } catch (e) {
      toast.error(mensajeErrorUsuario(e, "No se pudieron leer los datos de la obra."));
    } finally {
      setCargando(false);
    }
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validarCabeceraObra({
      ...form,
      plazoDias: aNumero(form.plazoDias),
      presupuestoVenta: aNumero(form.presupuestoVenta),
      presupuestoMeta: aNumero(form.presupuestoMeta),
    });
    if (!v.ok) {
      toast.error(v.error);
      return;
    }
    setCargando(true);
    try {
      const res = await authFetch(`/api/projects/${encodeURIComponent(proyectoId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(v.datos),
      });
      if (!res.ok) {
        toast.error(await mensajeDeError(res, FALLA));
        return;
      }
      toast.success("Datos de la obra guardados.");
      setAbierto(false);
      onCambio();
    } catch (err) {
      toast.error(mensajeErrorUsuario(err, FALLA));
    } finally {
      setCargando(false);
    }
  };

  const campo = (k: keyof typeof VACIO) => ({
    value: form[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((p) => ({ ...p, [k]: e.target.value })),
  });

  return (
    <>
      <B2BButton type="button" variant="outline" tamano="sm" icon={Pencil} cargando={cargando && !abierto} onClick={() => void abrir()}>
        Editar datos
      </B2BButton>
      <B2BModal
        abierto={abierto}
        onCerrar={() => setAbierto(false)}
        titulo="Datos de la obra"
        tamano="md"
        pie={
          <>
            <B2BButton type="button" variant="outline" onClick={() => setAbierto(false)}>
              Cancelar
            </B2BButton>
            <B2BButton type="submit" form="form-datos-obra" cargando={cargando}>
              Guardar
            </B2BButton>
          </>
        }
      >
        <form id="form-datos-obra" onSubmit={guardar} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <B2BField label="Nombre" required className="sm:col-span-2">
            <B2BInput {...campo("nombre")} />
          </B2BField>
          <B2BField label="Mandante" required>
            <B2BInput {...campo("mandante")} />
          </B2BField>
          <B2BField label="Estado">
            <B2BSelect {...campo("estado")}>
              {Object.entries(ESTADOS_EDITABLES).map(([valor, texto]) => (
                <option key={valor} value={valor}>
                  {texto}
                </option>
              ))}
            </B2BSelect>
          </B2BField>
          <B2BField label="Inicio de la obra">
            <B2BInput type="date" {...campo("fechaInicio")} />
          </B2BField>
          <B2BField label="Plazo (días corridos)" help="Con el inicio, define la fecha de entrega.">
            <B2BInput inputMode="numeric" {...campo("plazoDias")} />
          </B2BField>
          <B2BField label={`Precio del contrato, sin IVA (${moneda})`}>
            <B2BInput inputMode="decimal" {...campo("presupuestoVenta")} />
          </B2BField>
          <B2BField
            label={`Meta de costo directo (${moneda})`}
            help="Contra esto se mide el costo. Vacío: se usa el costo directo del presupuesto."
          >
            <B2BInput inputMode="decimal" {...campo("presupuestoMeta")} />
          </B2BField>
        </form>
      </B2BModal>
    </>
  );
}
