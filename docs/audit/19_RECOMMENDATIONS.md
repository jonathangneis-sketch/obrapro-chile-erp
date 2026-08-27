# 19 RECOMMENDATIONS

Recomendaciones del equipo de auditoría para estabilizar el sistema antes de nuevas funcionalidades.

1. **Inyectar las Variables de Entorno (Urgente):** Varios módulos dependen de APIs reales (`MERCADO_PUBLICO_TICKET`, Firebase Admin, Gemini). Hasta no tenerlas configuradas en los entornos (.env.local), el ERP se verá forzado a seguir utilizando Mocks, aumentando la deuda técnica visual.
2. **Implementar Background Workers:** (Ej. Inngest, Upstash QStash, o Google Cloud Tasks). Es obligatorio para descargar y leer PDFs pesados de licitaciones sin bloquear la interfaz del usuario.
3. **Frenar el "Mocking":** Eliminar de los stores Zustand los datos falsos y reemplazarlos por `[]` si la API falla. Es mejor que el usuario vea "Sin datos" a que el sistema parezca funcional cuando no lo es.
4. **Respetar el Clean Architecture:** Evitar operaciones directas a `adminDb` en los Server Actions y pasar todas las operaciones complejas (E2E) por la capa de Servicios de Dominio.
