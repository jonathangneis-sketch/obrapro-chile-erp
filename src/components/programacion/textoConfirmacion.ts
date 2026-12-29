/** Lo que se pide confirmar antes de hacerlo. */
export type Confirmacion = "importar" | "lineaBase" | { eliminar: string } | null;

export function textoConfirmacion(confirmacion: Confirmacion, totalTareas: number) {
  if (confirmacion === "importar") {
    return {
      titulo: "Reemplazar el cronograma",
      mensaje: `Se reemplazarán las ${totalTareas} tareas actuales, con sus días, dependencias y línea base, por un borrador del presupuesto.`,
      boton: "Reemplazar",
    };
  }
  if (confirmacion === "lineaBase") {
    return {
      titulo: "Cambiar la línea base",
      mensaje: "La línea base anterior se reemplaza por las fechas actuales.",
      boton: "Cambiar",
    };
  }
  return {
    titulo: "Eliminar tarea",
    mensaje: "Se borra la tarea y sus dependencias.",
    boton: "Eliminar",
  };
}
