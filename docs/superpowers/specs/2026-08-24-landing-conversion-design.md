# Landing de conversión ObraPro — Diseño

## Objetivo

Convertir visitas de constructoras chilenas en solicitudes de demo cualificadas, con una presentación sobria, específica y verificable del ERP.

## Alcance

- Reorganizar la landing actual alrededor de una única conversión: agendar una demo.
- Sustituir mensajes genéricos, métricas sin respaldo y promesas no implementadas por evidencia de producto.
- Mantener acceso a empresas y portal de trabajadores como rutas secundarias.
- Implementar captura de lead real, con validación, privacidad y estado de error; no simular éxito.
- Proteger rendimiento, accesibilidad, SEO y comportamiento móvil.

## No incluido

- Cambios al ERP autenticado, facturación, SII, precios, ni nuevos módulos de negocio.
- Publicar testimonios, logos de clientes o métricas sin autorización y prueba verificable.

## Propuesta de información

1. Hero: problema concreto, promesa de control de margen y CTA “Agendar demo”.
2. Evidencia: captura real del producto y tres resultados verificables: presupuesto/costos, compras trazables y normativa chilena.
3. Flujo operativo: presupuesto, compra, ejecución y control.
4. Segmentación: para constructoras que gestionan varias obras; aclarar que no reemplaza contabilidad general.
5. Seguridad y normativa: explicaciones factuales, sin sellos ni certificaciones no demostradas.
6. FAQ honesta; CTA final y pie legal.

## Conversión

El CTA abre un formulario modal con nombre, empresa, correo corporativo, teléfono y número de obras activas. La ruta de servidor valida el payload, aplica rate limiting y envía/almacena el lead. El usuario solo recibe confirmación si la persistencia funciona; los errores quedan visibles y accionables. Los eventos analíticos nunca incluyen correo ni teléfono.

## Arquitectura

- `src/app/page.tsx`: metadatos y JSON-LD coherentes con afirmaciones reales.
- `src/app/page-client.tsx`: composición de secciones, sin lógica de formularios.
- `src/components/landing/*`: secciones enfocadas y reutilizables.
- `src/components/landing/DemoRequestDialog.tsx`: formulario y estados de UX.
- `src/app/api/leads/demo/route.ts`: contrato validado con Zod; no acepta campos de organización ni privilegios del cliente.
- `src/lib/services/leadService.ts`: único punto de persistencia/envío, inyectable para pruebas.

## Calidad

- HTML semántico, foco visible, labels, contraste AA, navegación por teclado y `prefers-reduced-motion`.
- `next/image` para imágenes reales; sin video ni dependencias de UI innecesarias.
- Validación cliente/servidor, honeypot y rate limit por IP.
- Tests de contrato para payloads válidos e inválidos, error de servicio y ausencia de PII en analítica.
- E2E: abrir CTA, validar formulario, enviar solicitud y mostrar resultado real.

## Criterios de aceptación

- Toda CTA primaria abre el mismo flujo de demo y no muestra éxito simulado.
- No se anuncian SII, correo, IA, offline, precios, clientes o integraciones que no estén disponibles.
- El formulario no pierde accesibilidad ni datos ante validación fallida.
- La landing funciona en móvil, teclado y lector de pantalla básico.
- Lint, TypeScript, pruebas unitarias, build y el E2E nuevo pasan.
