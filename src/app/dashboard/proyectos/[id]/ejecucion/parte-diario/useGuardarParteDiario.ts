"use client";

import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  guardarParteDiario,
  type ParteDiarioData,
} from "@/lib/services/parteDiarioService";
import { uploadParteDiarioFoto } from "@/lib/services/storageService";
import { horasPerdidasRegistradas } from "@/lib/domain/obra/parteDiario";
import { useParteDiarioStore } from "./store";

interface UseGuardarParteDiarioParams {
  proyectoId: string;
  fechaStr: string;
  cerrado: boolean;
  setSaving: (saving: boolean) => void;
}

/**
 * Guardado del parte diario. Vive fuera de la página para que esta quede bajo
 * 400 líneas; la lógica es la misma que tenía la página: sube las fotos que
 * falten, encola si no hay conexión y delega el PUT transaccional al servicio.
 */
export function useGuardarParteDiario({
  proyectoId,
  fechaStr,
  cerrado,
  setSaving,
}: UseGuardarParteDiarioParams) {
  const { user, sesion } = useAuth();
  const {
    trabajadores,
    dotacionIncluida,
    partidas,
    climaSeleccionado,
    fotos,
    novedades,
    operativo,
  } = useParteDiarioStore();

  /**
   * Guarda el borrador. Devuelve `true` solo si quedó guardado en el servidor
   * (no si quedó en la cola del teléfono ni si falló), para que «Cerrar» no
   * firme una versión anterior a la que se ve en pantalla.
   */
  const guardar = async (): Promise<boolean> => {
    if (cerrado) return false;
    if (!sesion?.organizationId) return false;

    setSaving(true);
    try {
      const organizationId = sesion.organizationId;
      if (!organizationId)
        throw new Error("La sesión no tiene organización activa.");
      const fotosPendientes: { id: string; nombre: string; file: File }[] = [];
      const sinConexion = !navigator.onLine;
      const fotosPersistidas = await Promise.all(
        fotos.map(async (foto) => {
          if (!foto.file && foto.ruta) {
            return {
              ruta: foto.ruta,
              leyenda: foto.leyenda ?? foto.nombre,
              bytes: foto.tamanio,
              ancho: foto.ancho ?? null,
              alto: foto.alto ?? null,
              tomadaEn: foto.tomadaEn ?? "",
            };
          }
          let archivo = foto.file;
          if (!archivo && foto.preview.startsWith("data:image/")) {
            const blob = await (await fetch(foto.preview)).blob();
            archivo = new File([blob], foto.nombre || `${foto.id}.jpg`, {
              type: blob.type,
              lastModified: Date.now(),
            });
          }
          if (!archivo)
            throw new Error(
              `La fotografía ${foto.nombre} no tiene respaldo en Storage.`,
            );
          if (sinConexion) {
            fotosPendientes.push({
              id: foto.id,
              nombre: foto.nombre,
              file: archivo,
            });
            return null;
          }
          const subida = await uploadParteDiarioFoto(
            organizationId,
            proyectoId,
            fechaStr,
            foto.id,
            archivo,
          );
          // La foto ya está en Storage (y Storage no se puede sobrescribir):
          // se recuerda su ruta para que el próximo «Guardar borrador» la
          // referencie en vez de volver a subirla.
          useParteDiarioStore.getState().marcarFotoSubida(foto.id, subida);
          return subida;
        }),
      );
      const payload: ParteDiarioData = {
        // Sin la dotación en el plan no se envía asistencia: el servidor deja
        // intacta la que ya estuviera guardada en este parte.
        ...(dotacionIncluida
          ? {
              asistencia: trabajadores.map((t) => ({
                trabajadorId: t.id,
                nombre: t.nombre,
                rut: t.rut,
                cargo: t.cargo,
                estado: t.estado,
              })),
            }
          : {}),
        avance: partidas
          .filter((p) => p.cantidadHoy > 0)
          .map((p) => ({
            partidaId: p.id,
            nombre: p.nombre,
            unidad: p.unidad,
            cantidadHoy: p.cantidadHoy,
          })),
        operativo,
        paralizacion: {
          horasPerdidas: horasPerdidasRegistradas(operativo.horasPerdidas),
          causa: operativo.causaParalizacion || null,
        },
        clima: {
          condicion: climaSeleccionado,
          fotos: fotosPersistidas.filter(
            (foto): foto is NonNullable<typeof foto> => foto !== null,
          ),
          novedades,
        },
      };

      const idToken = await user?.getIdToken();
      if (!idToken) throw new Error("No se pudo verificar la sesión.");
      const resultado = await guardarParteDiario(
        proyectoId,
        fechaStr,
        payload,
        idToken,
        fotosPendientes,
      );
      if (resultado === "queued") {
        toast.info(
          "Parte guardado en este dispositivo; se sincronizará al volver la conexión.",
        );
        return false;
      }
      toast.success("Reporte diario guardado como borrador editable.");
      return true;
    } catch (error) {
      console.error(error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Error al guardar el parte diario.",
      );
      return false;
    } finally {
      setSaving(false);
    }
  };

  return { guardar };
}
