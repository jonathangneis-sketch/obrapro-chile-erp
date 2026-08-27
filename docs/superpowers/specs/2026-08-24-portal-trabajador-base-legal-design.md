# Portal del Trabajador — Base legal y seguridad

## Objetivo

Convertir el portal existente en una base segura para documentación laboral electrónica, sin presentar mecanismos simulados como firma electrónica ni sustituir trámites obligatorios de la Dirección del Trabajo.

## Alcance de esta entrega

1. Retirar la configuración y lenguaje de “Firma Electrónica Avanzada” basado en PIN local.
2. Enmascarar información bancaria y reducir la exposición visual de datos personales sensibles.
3. Añadir el consentimiento expreso, versionado y auditable para recibir documentación laboral electrónicamente.
4. Establecer el modelo de documento inmutable y el registro de evidencia necesario para una futura integración de firma electrónica.
5. Mejorar la navegación móvil mediante secciones: Inicio, Documentos, Asistencia y Perfil.

## Fuera de alcance

- Implementar firma electrónica propia, FEA, contratos electrónicos, finiquitos o una integración real con Mi DT.
- Declarar LRE o reemplazar el Registro Electrónico Laboral.
- Modificar documentos ya firmados; toda corrección futura se gestionará como una nueva versión.

## Decisiones

- El portal no afirmará que un PIN, una contraseña, una marca de tiempo o un hash son FEA.
- El PIN se elimina del producto; la futura firma se delegará a un proveedor FES/FEA, tras evaluación jurídica y técnica.
- Una cuenta bancaria se muestra enmascarada por defecto; los datos de salud permanecen fuera de la vista inicial.
- El consentimiento incluye texto versionado, fecha, usuario, organización, IP del servidor y evidencia de envío al correo personal.
- La falta de consentimiento no bloquea el acceso a documentos existentes, pero deshabilita la recepción y firma electrónica de documentos nuevos; la empresa debe usar soporte físico.

## Arquitectura

- `src/lib/domain/hr/consentimientoDocumental.ts`: reglas puras de versión, estado y elegibilidad de consentimiento.
- `src/lib/services/portalConsentimientoService.ts`: caso de uso que persiste el consentimiento y crea audit log.
- `src/app/api/portal/consentimiento/route.ts`: GET de estado y POST autenticado para aceptar/revocar.
- `src/app/portal/consentimiento/page.tsx`: pantalla obligatoria y clara antes de activar la documentación electrónica.
- `src/app/portal/perfil/page.tsx`: elimina PIN, enmascara datos y enlaza a consentimiento.
- Reglas Firestore: el trabajador no puede escribir directamente consentimientos, documentos ni auditorías.

## Criterios de aceptación

- No hay texto, control ni estado de “Firma Electrónica Avanzada” sin proveedor acreditado.
- El perfil no expone una cuenta bancaria completa.
- El consentimiento es explícito, versionado, revocable y queda auditado en servidor.
- El portal explica que documentos electrónicos requieren consentimiento y que existe alternativa en papel.
- El usuario no puede firmar futuros documentos electrónicos sin consentimiento vigente.
- Pruebas unitarias y de ruta cubren consentimiento, revocación, acceso y enmascaramiento.

## Siguientes entregas

1. Integración FES con proveedor y sobre de evidencia por documento.
2. Contrato/anexo/EPP/ODI: flujo de propuesta, revisión, firma, entrega automática e historial.
3. Conector operativo con Mi DT para REL/LRE y derivación de finiquitos.
