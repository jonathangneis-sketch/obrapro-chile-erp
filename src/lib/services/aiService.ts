/**
 * ObraPro Chile — AI SERVICE v2 (Client)
 *
 * Este servicio actúa como un puente hacia /api/ai para proteger la API Key.
 * NO contiene lógica de cálculo ni accede a secretos de infraestructura.
 */

import { auth } from "@/lib/firebase";

export const AIService = {
  /**
   * Consulta al asistente técnico mediante el proxy de servidor.
   *
   * @param query - La consulta del usuario
   * @param context - Contexto técnico (normativa, resultados de cálculo, etc.)
   */
  async askTechnicalAssistant(
    query: string,
    context?: string,
  ): Promise<string> {
    try {
      const token = await auth.currentUser?.getIdToken();
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ query, context }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(
          errorData.error || "Error en la respuesta del servidor.",
        );
      }

      const data = await response.json();
      return data.text;
    } catch (error) {
      console.error("🔥 Error en AIService Client:", error);
      return "Lo siento, hubo un error al conectar con la Biblioteca Técnica. Por favor, asegúrate de que el servidor esté configurado correctamente.";
    }
  },
};
