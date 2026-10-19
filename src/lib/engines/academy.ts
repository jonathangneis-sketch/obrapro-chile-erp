import { MALLA_OBRAPRO } from "@/lib/data/mallaObraPro";

export interface AcademicStats {
  totalCourses: number;
  approvedCourses: number;
  remainingCourses: number;
  completionPercentage: number;
  currentGPA: number;
  totalCredits: number;
  academicStanding: "EXCELENTE" | "REGULAR" | "ALERTA";
}

export class AcademyEngine {
  /**
   * Calculates comprehensive academic statistics based on progress data.
   */
  public static calculateStats(
    progress: Record<string, boolean>,
    grades: Record<string, number> = {},
  ): AcademicStats {
    const total = MALLA_OBRAPRO.length;
    const approved = Object.keys(progress).filter(
      (code) => progress[code],
    ).length;
    const remaining = total - approved;
    const completionPercentage = Math.round((approved / total) * 100);

    // GPA Calculation (Promedio Ponderado)
    const activeGrades = Object.values(grades);
    const currentGPA =
      activeGrades.length > 0
        ? activeGrades.reduce((a, b) => a + b, 0) / activeGrades.length
        : 0;

    // Academic Standing Logic
    let standing: "EXCELENTE" | "REGULAR" | "ALERTA" = "REGULAR";
    if (currentGPA >= 6.0) standing = "EXCELENTE";
    if (currentGPA < 4.5 && currentGPA > 0) standing = "ALERTA";

    return {
      totalCourses: total,
      approvedCourses: approved,
      remainingCourses: remaining,
      completionPercentage,
      currentGPA: Number(currentGPA.toFixed(1)),
      totalCredits: approved * 6, // Assuming 6 SCT per course avg
      academicStanding: standing,
    };
  }

  /**
   * ¿Se puede tomar esta asignatura?
   *
   * ⚠ Corrección (oct-2026): esta función devolvía `true` para **cualquier**
   * asignatura existente, con un comentario que decía "prerequisites not
   * implemented". Eso no es una validación: es afirmar que no hay materia. Si
   * algún día se hubiera connected a una inscripción real, habría aprobado
   * asignaturas que el plan de estudios bloquea.
   *
   * Ahora devuelve un tri-estado que distingue "no se puede" de "no hay datos
   * para saberlo". Un caller no puede convertir `sin_datos` en un sí.
   *
   * Para que responda `permitida`/`bloqueada` hace falta llenar
   * `Asignatura.prerrequisitos` en `lib/data/mallaObraPro.ts`, que hoy está
   * vacío en todos los registros.
   */
  public static canTakeCourse(
    courseCode: string,
    progress: Record<string, boolean>,
  ): "permitida" | "bloqueada" | "sin_datos" {
    const course = MALLA_OBRAPRO.find((a) => a.codigo === courseCode);
    if (!course) return "bloqueada";

    const prereqs = course.prerrequisitos;
    if (!prereqs || prereqs.length === 0) {
      // Sin prerrequisitos declarados no hay nada que validar. Se dice, no se
      // disimula devolviendo un sí.
      return "sin_datos";
    }

    const faltan = prereqs.filter((p) => progress[p] !== true);
    return faltan.length === 0 ? "permitida" : "bloqueada";
  }

  /**
   * `@deprecated` desde oct-2026. Envuelve a `canTakeCourse` traduciendo el
   * tri-estado a un booleano *conservador*: `sin_datos` NO cuenta como
   * permiso. Mantener el wrapper evita romper imports mientras no haya
   * llamadores; los nuevos deben usar `canTakeCourse` directamente.
   */
  public static canTakeCourseLegacy(
    courseCode: string,
    progress: Record<string, boolean>,
  ): boolean {
    return AcademyEngine.canTakeCourse(courseCode, progress) === "permitida";
  }

  /**
   * Generates an Academic Forecast (Simulación de Semestre)
   */
  public static forecast(targetGPA: number, stats: AcademicStats) {
    // Systems Engineering Logic for academic planning
    return {
      requiredEffort: targetGPA > 5.5 ? "ALTO" : "MODERADO",
      estimatedGraduation:
        new Date().getFullYear() + Math.ceil(stats.remainingCourses / 6) * 0.5,
    };
  }
}
