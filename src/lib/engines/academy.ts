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
   * Validates if a course can be taken based on its prerequisites.
   */
  public static canTakeCourse(
    courseCode: string,
    _progress: Record<string, boolean>,
  ): boolean {
    const course = MALLA_OBRAPRO.find((a) => a.codigo === courseCode);
    if (!course) return false;

    // Prerequisite logic (simplified implementation)
    // Prerequisites not implemented — each Asignatura would need a prerequisites array.
    return true;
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
