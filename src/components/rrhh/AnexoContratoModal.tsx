"use client";

/**
 * OBRAPRO CHILE — Modal para crear y descargar un Anexo de Contrato.
 *
 * Flujo:
 *  1. Usuario rellena el formulario (tipo de modificación + campos relevantes).
 *  2. POST /api/rrhh/contratos/anexos  → crea el documento en Firestore.
 *  3. POST /api/rrhh/contratos/anexos/{id} → genera el PDF y lo devuelve.
 *  4. El PDF se abre en una nueva pestaña.
 */
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useState } from "react";
import { FileSignature, ChevronDown } from "lucide-react";
import { B2BModal } from "@/components/b2b/B2BModal";
import { B2BButton } from "@/components/b2b/B2BButton";
import { toast } from "sonner";
import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";
import { useAuth } from "@/contexts/AuthContext";
import type { TipoAnexo } from "@/lib/services/pdf/generators/AnexoContratoPdfDocument";
import { TIPO_ANEXO_LABELS } from "@/lib/services/pdf/generators/AnexoContratoPdfDocument";

interface AnexoContratoModalProps {
  trabajadorId: string;
  trabajadorNombre: string;
  contratoId: string;
  cargoActual?: string;
  sueldoActual?: number;
  onClose: () => void;
}

const TIPOS: TipoAnexo[] = [
  "cargo",
  "remuneracion",
  "jornada",
  "lugar",
  "plazo",
  "faena",
  "otro",
];

export default function AnexoContratoModal({
  trabajadorId,
  trabajadorNombre,
  contratoId,
  cargoActual,
  sueldoActual,
  onClose,
}: AnexoContratoModalProps) {
  const { sesion } = useAuth();
  const [tipo, setTipo] = useState<TipoAnexo>("cargo");
  const [fechaModificacion, setFechaModificacion] = useState(
    fechaISOChile(),
  );
  const [guardando, setGuardando] = useState(false);

  // Campos por tipo
  const [cargoNuevo, setCargoNuevo] = useState(cargoActual ?? "");
  const [funcionesNuevas, setFuncionesNuevas] = useState("");
  const [sueldoNuevo, setSueldoNuevo] = useState(
    sueldoActual?.toString() ?? "",
  );
  const [bonoColacionNuevo, setBonoColacionNuevo] = useState("");
  const [bonoMovilizacionNuevo, setBonoMovilizacionNuevo] = useState("");
  const [jornadaNueva, setJornadaNueva] = useState("");
  const [horasSemanalesNuevo, setHorasSemanalesNuevo] = useState("");
  const [horarioNuevo, setHorarioNuevo] = useState("");
  const [lugarNuevo, setLugarNuevo] = useState("");
  const [fechaTerminoNuevo, setFechaTerminoNuevo] = useState("");
  const [clausulaLibre, setClausulaLibre] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;
    setGuardando(true);

    const payload = {
      organizationId: sesion.organizationId,
      trabajadorId,
      contratoId,
      tipo,
      fechaModificacion,
      cargoAnterior: cargoActual,
      cargoNuevo: tipo === "cargo" ? cargoNuevo : undefined,
      funcionesNuevas:
        tipo === "cargo" && funcionesNuevas ? funcionesNuevas : undefined,
      sueldoBaseAnterior: tipo === "remuneracion" ? sueldoActual : undefined,
      sueldoBaseNuevo:
        tipo === "remuneracion" && sueldoNuevo
          ? Number(sueldoNuevo)
          : undefined,
      bonoColacionNuevo:
        tipo === "remuneracion" && bonoColacionNuevo
          ? Number(bonoColacionNuevo)
          : undefined,
      bonoMovilizacionNuevo:
        tipo === "remuneracion" && bonoMovilizacionNuevo
          ? Number(bonoMovilizacionNuevo)
          : undefined,
      jornadaNueva: tipo === "jornada" ? jornadaNueva : undefined,
      horasSemanalesNuevo:
        tipo === "jornada" && horasSemanalesNuevo
          ? Number(horasSemanalesNuevo)
          : undefined,
      horarioNuevo:
        tipo === "jornada" && horarioNuevo ? horarioNuevo : undefined,
      lugarNuevo: tipo === "lugar" || tipo === "faena" ? lugarNuevo : undefined,
      fechaTerminoNuevo:
        tipo === "plazo" && fechaTerminoNuevo ? fechaTerminoNuevo : undefined,
      clausulaLibre: tipo === "otro" ? clausulaLibre : undefined,
      firmado: false,
    };

    // Abre la pestaña antes del fetch para evitar bloqueadores de popup
    const ventana = window.open("", "_blank");

    try {
      // 1. Crear el documento en Firestore
      const resCrear = await authFetch("/api/rrhh/contratos/anexos", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (!resCrear.ok)
        throw new Error(
          await mensajeDeError(resCrear, "No se pudo guardar el anexo"),
        );
      const { id } = (await resCrear.json()) as { id: string };

      // 2. Generar el PDF
      const resGenerarr = await authFetch(
        `/api/rrhh/contratos/anexos/${encodeURIComponent(id)}`,
        {
          method: "POST",
        },
      );
      if (!resGenerarr.ok)
        throw new Error(
          await mensajeDeError(resGenerarr, "No se pudo generar el PDF"),
        );

      const blob = await resGenerarr.blob();
      const url = window.URL.createObjectURL(blob);
      if (ventana) ventana.location.href = url;
      else window.open(url, "_blank");

      toast.success(
        "Anexo generado. Cuando ambas partes lo firmen, actualiza la ficha del trabajador: la liquidación usa el sueldo y el tipo de contrato de la ficha.",
      );
      onClose();
    } catch (error) {
      ventana?.close();
      toast.error(
        mensajeErrorUsuario(error, "Error al generar el anexo"),
      );
    } finally {
      setGuardando(false);
    }
  };

  return (
    <B2BModal
      abierto
      onCerrar={onClose}
      titulo="Anexo de contrato"
      descripcion={trabajadorNombre}
      icono={FileSignature}
      tamano="sm"
      cerrarAlClicFuera={false}
      pie={
        <>
          <B2BButton type="button" variant="outline" onClick={onClose}>
            Cancelar
          </B2BButton>
          <B2BButton
            type="submit"
            form="form-anexo-contrato"
            icon={FileSignature}
            cargando={guardando}
          >
            {guardando ? "Generando PDF..." : "Generar Anexo PDF"}
          </B2BButton>
        </>
      }
    >
      <form
        id="form-anexo-contrato"
        onSubmit={handleSubmit}
        className="space-y-6"
      >
        {/* Tipo de anexo */}
        <div>
          <label htmlFor="anexo-contrato-modal-tipo-de-modificacion" className="block text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-2">
            Tipo de modificación
          </label>
          <div className="relative">
            <select id="anexo-contrato-modal-tipo-de-modificacion"
              value={tipo}
              onChange={(e) => setTipo(e.target.value as TipoAnexo)}
              className="w-full appearance-none bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo text-[var(--text-primary)] pr-8 focus:outline-none focus:border-[var(--primary)]"
            >
              {TIPOS.map((t) => (
                <option key={t} value={t}>
                  {TIPO_ANEXO_LABELS[t]}
                </option>
              ))}
            </select>
            <ChevronDown
              size={14}
              className="absolute right-3 top-3 text-[var(--text-secondary)] pointer-events-none"
            />
          </div>
        </div>

        {/* Fecha de modificación */}
        <div>
          <label htmlFor="anexo-contrato-modal-rige-desde" className="block text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-2">
            Rige desde
          </label>
          <input id="anexo-contrato-modal-rige-desde"
            type="date"
            value={fechaModificacion}
            onChange={(e) => setFechaModificacion(e.target.value)}
            required
            className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
          />
        </div>

        {/* Campos dinámicos por tipo */}
        {tipo === "cargo" && (
          <>
            <div>
              <label htmlFor="anexo-contrato-modal-nuevo-cargo" className="block text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-2">
                Nuevo cargo
              </label>
              <input id="anexo-contrato-modal-nuevo-cargo"
                type="text"
                value={cargoNuevo}
                onChange={(e) => setCargoNuevo(e.target.value)}
                required
                placeholder="ej. Maestro 1°"
                className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              />
            </div>
            <div>
              <label htmlFor="anexo-contrato-modal-nuevas-funciones-opcional" className="block text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-2">
                Nuevas funciones{" "}
                <span className="font-normal normal-case">(opcional)</span>
              </label>
              <textarea id="anexo-contrato-modal-nuevas-funciones-opcional"
                value={funcionesNuevas}
                onChange={(e) => setFuncionesNuevas(e.target.value)}
                rows={3}
                placeholder="Descripción de las funciones modificadas..."
                className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] resize-none"
              />
            </div>
          </>
        )}

        {tipo === "remuneracion" && (
          <>
            <div>
              <label htmlFor="anexo-contrato-modal-nuevo-sueldo-base" className="block text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-2">
                Nuevo sueldo base ($)
              </label>
              <input id="anexo-contrato-modal-nuevo-sueldo-base"
                type="number"
                value={sueldoNuevo}
                onChange={(e) => setSueldoNuevo(e.target.value)}
                required
                min={0}
                placeholder="ej. 650000"
                className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="anexo-contrato-modal-colacion-opc" className="block text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-2">
                  Colación ($) <span className="font-normal">(opc.)</span>
                </label>
                <input id="anexo-contrato-modal-colacion-opc"
                  type="number"
                  value={bonoColacionNuevo}
                  onChange={(e) => setBonoColacionNuevo(e.target.value)}
                  min={0}
                  placeholder="0"
                  className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                />
              </div>
              <div>
                <label htmlFor="anexo-contrato-modal-movilizacion-opc" className="block text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-2">
                  Movilización ($) <span className="font-normal">(opc.)</span>
                </label>
                <input id="anexo-contrato-modal-movilizacion-opc"
                  type="number"
                  value={bonoMovilizacionNuevo}
                  onChange={(e) => setBonoMovilizacionNuevo(e.target.value)}
                  min={0}
                  placeholder="0"
                  className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                />
              </div>
            </div>
          </>
        )}

        {tipo === "jornada" && (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="anexo-contrato-modal-horas-semanales" className="block text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-2">
                  Horas semanales
                </label>
                <input id="anexo-contrato-modal-horas-semanales"
                  type="number"
                  value={horasSemanalesNuevo}
                  onChange={(e) => setHorasSemanalesNuevo(e.target.value)}
                  required
                  min={1}
                  max={45}
                  placeholder="42"
                  className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                />
              </div>
              <div>
                <label htmlFor="anexo-contrato-modal-distribucion" className="block text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-2">
                  Distribución
                </label>
                <input id="anexo-contrato-modal-distribucion"
                  type="text"
                  value={jornadaNueva}
                  onChange={(e) => setJornadaNueva(e.target.value)}
                  required
                  placeholder="ej. Lunes a sábado"
                  className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                />
              </div>
            </div>
            <div>
              <label htmlFor="anexo-contrato-modal-nuevo-horario-opc" className="block text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-2">
                Nuevo horario <span className="font-normal">(opc.)</span>
              </label>
              <input id="anexo-contrato-modal-nuevo-horario-opc"
                type="text"
                value={horarioNuevo}
                onChange={(e) => setHorarioNuevo(e.target.value)}
                placeholder="ej. 07:30 a 17:00"
                className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              />
            </div>
          </>
        )}

        {(tipo === "lugar" || tipo === "faena") && (
          <div>
            <label htmlFor="anexo-contrato-modal-campo-11" className="block text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-2">
              {tipo === "faena"
                ? "Nombre de la obra / faena"
                : "Nuevo lugar de trabajo"}
            </label>
            <input id="anexo-contrato-modal-campo-11"
              type="text"
              value={lugarNuevo}
              onChange={(e) => setLugarNuevo(e.target.value)}
              required
              placeholder="ej. Edificio Costanera Sur, Las Condes"
              className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
        )}

        {tipo === "plazo" && (
          <div>
            <label htmlFor="anexo-contrato-modal-nueva-fecha-de-termino" className="block text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-2">
              Nueva fecha de término
            </label>
            <input id="anexo-contrato-modal-nueva-fecha-de-termino"
              type="date"
              value={fechaTerminoNuevo}
              onChange={(e) => setFechaTerminoNuevo(e.target.value)}
              required
              className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
        )}

        {tipo === "otro" && (
          <div>
            <label htmlFor="anexo-contrato-modal-texto-de-la-modificacion" className="block text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-2">
              Texto de la modificación
            </label>
            <textarea id="anexo-contrato-modal-texto-de-la-modificacion"
              value={clausulaLibre}
              onChange={(e) => setClausulaLibre(e.target.value)}
              required
              rows={5}
              placeholder="Describe la modificación convenida entre las partes..."
              className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] resize-none"
            />
          </div>
        )}

        <p className="text-caption text-[var(--text-secondary)] bg-[var(--bg-base)] rounded-lg px-4 py-2">
          Art. 5° inc. 3° CT — toda modificación contractual debe constar por
          escrito y ser firmada por ambas partes dentro de 5 días hábiles. El anexo no cambia
          la ficha: si modifica el sueldo o el plazo, corrígelos ahí también.
        </p>
      </form>
    </B2BModal>
  );
}
