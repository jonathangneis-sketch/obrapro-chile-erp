# ObraPro Chile — Mapa de Datos Personales (Ley N° 21.719)

> **Documento de Auditoría y Cumplimiento Normativo**  
> **Fecha de formulación:** 01-nov-2026  
> **Marco regulatorio:** Ley N° 21.719 sobre Protección y Tratamiento de Datos Personales (publicada en el Diario Oficial el 13-dic-2024; entrada en vigencia general el 15-oct-2027 según la Ley 21.855, D.O. 23-nov-2026, que reemplazó el 01-dic-2026).

---

## 1. Identificación del Responsable del Tratamiento

- **Plataforma:** ObraPro Chile (ERP y Centro Operacional de Construcción e Ingeniería).
- **Rol del responsable:** El mandante / empresa constructora suscriptora actúa como **Responsable del Tratamiento** respecto a los datos de sus trabajadores, subcontratistas y clientes. ObraPro Chile opera como **Encargado del Tratamiento**, proporcionando la infraestructura segura de software bajo aislamiento estricto por organización (`organizationId`).

---

## 2. Inventario de Datos Personales Recopilados

| Categoría de Datos | Campos Específicos | Titulares Afectados | Finalidad del Tratamiento |
| :--- | :--- | :--- | :--- |
| **Identificación Personal** | RUT, nombres, apellidos, fecha de nacimiento, nacionalidad, estado civil, firma digital. | Trabajadores, representantes legales, profesionales de obra. | Formalización de contratos, enrolamiento y firma de documentación laboral y técnica. |
| **Contacto y Localización** | Domicilio, comuna, teléfono, correo electrónico personal e institucional. | Trabajadores, mandantes, proveedores. | Comunicaciones oficiales, envío de comprobantes de remuneración y notificaciones. |
| **Laboral y Previsional** | Cargo, especialidad, fecha de ingreso, sueldo base, bonos, horas extras, cotizaciones previsionales (AFP, Fonasa/Isapre, AFC, Mutual). | Trabajadores dependientes. | Confección de liquidaciones de sueldo, Libro de Remuneraciones Electrónico (LRE DT) y cotizaciones Previred. |
| **Control de Asistencia** | Timestamp de marcaje, tipo de evento (entrada/salida), coordenadas geográficas (lat/lng), radio de geocerca de la obra, token QR. | Trabajadores en faena. | Cumplimiento del sistema de registro de asistencia autorizado por la Dirección del Trabajo (Res. Exenta DT). |
| **Datos Sensibles y Especiales** | Denuncias de acoso laboral, acoso sexual y violencia en el trabajo (Ley Karin N° 21.643), licencias médicas, cargas familiares. | Denunciantes, denunciados, testigos, trabajadores. | Gestión confidencial del protocolo de investigación y medidas de resguardo laboral (Art. 211-B CT). |
| **Técnicos y Profesionales** | RUT profesional, número de registro SEC, título profesional (Ingeniero, Técnico), clase de licencia (A, B, C, D). | Instaladores autorizados y proyectistas. | Respaldo y firma de memorias técnicas (TE-1 SEC, sanitarias RIDAA, térmicas, gas). |

---

## 3. Base de Licitud del Tratamiento (Art. 13 Ley 21.719)

1. **Ejecución de Contrato de Trabajo (Art. 13 letra b):** El tratamiento de los datos de identificación, bancarios y de jornada es indispensable para el cumplimiento del contrato individual y colectivo de trabajo.
2. **Cumplimiento de Obligación Legal (Art. 13 letra c):**
   - Código del Trabajo: Art. 33 (registro de asistencia), Art. 54 (liquidación de remuneraciones), Art. 153 (reglamento interno), Art. 211-B (investigación acoso laboral).
   - DL 3.500 y Ley 17.322: declaración y pago de imposiciones previsionales.
   - Código Tributario: retención de impuesto único de segunda categoría.
3. **Deber de Seguridad y Salud Ocupacional (Ley 16.744):** Entrega de Elementos de Protección Personal (EPP), inducción ODI y prevención de riesgos.
4. **Consentimiento Expreso (Art. 13 letra a):** Utilizado de forma residual para notificaciones no obligatorias o integraciones opcionales.

---

## 4. Plazos de Conservación y Retención Legal

| Dominio de Información | Plazo de Retención | Fundamento Jurídico | Mecanismo al Vencimiento |
| :--- | :--- | :--- | :--- |
| **Documentación Laboral** (contratos, anexos, liquidaciones, finiquitos, asistencia) | **5 años** desde la terminación del contrato | Art. 514 Código del Trabajo (prescripción de fiscalización de la DT). | Bloqueo legal y posterior destrucción segura. |
| **Documentos Tributarios y Contables** (DTE, Estados de Pago, facturas) | **6 años** | Arts. 200 y 201 Código Tributario (plazo extraordinario de prescripción SII). | Archivo pasivo inmutable. |
| **Expedientes de Denuncia Ley Karin** | **5 años** desde la resolución final | Plazos de prescripción laboral y sumarios de la Dirección del Trabajo / SUSESO. | Anonimización irreversible de antecedentes y borrado criptográfico. |
| **Registros de Auditoría y Accesos (`audit_logs`)** | **2 años** | Principio de responsabilidad proactiva y trazabilidad de seguridad (Ley 21.719). | Purga programada en frío. |

---

## 5. Ejercicio de Derechos ARCOP y Regla de Integridad

Los titulares pueden solicitar el ejercicio de sus derechos de **Acceso, Rectificación, Cancelación y Oposición**:

1. **Acceso:** Todo trabajador puede consultar sus datos personales y descargar sus liquidaciones y contratos a través del Portal del Trabajador (`/portal`).
2. **Rectificación:** Si un dato personal (ej. domicilio, teléfono) está desactualizado, el titular solicita su actualización a RRHH.
3. **Cancelación (Supresión / Borrado) y Regla de Oro de Integridad:**
   - **Limitación legal:** El derecho de cancelación **no procede** respecto a documentos laborales y tributarios vigentes sujetos a obligación de custodia legal (Art. 514 CT y Art. 200 Código Tributario).
   - **Solución técnica implementada:** Al ejercer un borrado, el sistema **no elimina físicamente** los registros contables ni los libros de remuneraciones históricos para evitar romper la integridad referencial y las auditorías de la DT. En su lugar, aplica la **anonimización de campos no estructurales** y el bloqueo de acceso operativo.
4. **Oposición:** Aplica para finalidades accesorias no contractuales.

---

## 6. Medidas de Seguridad Técnicas y Organizativas

- **Segregación multi-tenant:** Reglas de seguridad estrictas en Firestore (`firestore.rules`) y Storage (`storage.rules`) donde cada lectura y escritura exige coincidencia con `request.auth.token.organizationId`.
- **Cero acceso a cliente en datos críticos:**
  - Colección `denuncias_karin`: bloqueada para cualquier acceso directo de cliente (`allow read, write: if false;`). Gestión exclusiva mediante API server-side restringida al rol designado de RRHH / Legal.
  - Colección `roles_miembros`: blindada contra manipulación de privilegios desde el cliente.
- **Criptografía y tiempos constantes:** Comparación de secretos y firmas de webhooks mediante `crypto.timingSafeEqual` para prevenir ataques de temporización.
- **Cifrado en tránsito y en reposo:** Todo tráfico cursa por HTTPS/TLS 1.3 con certificados gestionados por Google Cloud / Vercel; almacenamiento en reposo cifrado con AES-256.

