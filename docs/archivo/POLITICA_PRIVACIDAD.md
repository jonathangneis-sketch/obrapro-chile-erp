# Política de Privacidad — ObraPro Chile

> **BORRADOR para revisión legal.** Este documento es una primera versión técnica
> redactada para cumplir con la **Ley N° 19.628** (vigente) y anticipar la
> **Ley N° 21.719** sobre protección de datos personales, que entra en vigencia el
> **15 de octubre de 2027** (Ley 21.855, D.O. 23-11-2026; antes 1 de diciembre de 2026). NO reemplaza la asesoría de un abogado especializado.
> Antes de publicar, debe ser revisado por un profesional y completado con los
> datos reales de la empresa (razón social, RUT, domicilio, contacto del
> responsable de datos).

**Última actualización:** _[fecha de publicación]_
**Vigencia:** rige desde su publicación.

---

## 1. Identificación del responsable

`[Razón social]`, RUT `[__]`, con domicilio en `[dirección]`, Chile (en adelante,
"ObraPro", "nosotros"), es responsable del tratamiento de los datos personales
recopilados a través de la plataforma ObraPro (la "Plataforma").

**Contacto de privacidad / Delegado de Protección de Datos:**
`privacidad@obrapro.cl` _[correo a definir]_.

---

## 2. Alcance

Esta política aplica a todas las personas que usan la Plataforma: titulares de
cuentas (empresas y profesionales de la construcción) y los datos de terceros que
dichos titulares cargan en la Plataforma (por ejemplo, datos de trabajadores para
liquidaciones, datos tributarios, datos de clientes).

**Doble rol respecto de los datos:**

- ObraPro es **responsable** del tratamiento de los datos de las cuentas de sus
  usuarios directos (registro, facturación, soporte).
- Respecto de los datos que las empresas clientes cargan sobre **sus** trabajadores,
  clientes o proveedores, ObraPro actúa como **encargado de tratamiento** (procesa
  esos datos por cuenta y según las instrucciones de la empresa cliente, que es la
  responsable). Esta distinción es relevante bajo la Ley 21.719 y debe reflejarse
  en el Contrato de Encargo de Tratamiento (DPA) con cada cliente.

---

## 3. Datos que recopilamos

### 3.1 Datos que nos entregas directamente
- **De registro y cuenta:** nombre, correo electrónico, contraseña (cifrada),
  nombre y RUT de la organización.
- **De facturación:** datos necesarios para emitir documentos tributarios.
- **De soporte:** el contenido de tus comunicaciones con nosotros.

### 3.2 Datos que cargas sobre terceros (como encargado)
La Plataforma permite a las empresas clientes gestionar:
- **Datos laborales y de RRHH:** identificación de trabajadores, contratos,
  liquidaciones de sueldo, asistencia, finiquitos, datos previsionales.
- **Datos tributarios y financieros:** facturas, estados de pago, datos de clientes
  y proveedores.

> Estos datos pueden incluir categorías sensibles según la Ley 21.719. La empresa
> cliente es responsable de contar con base de licitud para cargarlos.

### 3.3 Datos recopilados automáticamente
- **Técnicos:** dirección IP, tipo de navegador, identificadores de sesión.
- **De uso:** páginas visitadas, acciones dentro de la Plataforma, registros de
  auditoría (audit logs) para trazabilidad e integridad.
- **Cookies y tecnologías similares:** ver sección 9.

---

## 4. Finalidades y base de licitud

| Finalidad | Base de licitud (Ley 21.719) |
|---|---|
| Crear y administrar tu cuenta | Ejecución del contrato de servicio |
| Prestar las funciones de la Plataforma (cálculos, gestión de obra) | Ejecución del contrato |
| Procesar datos de RRHH/tributarios que cargas | Instrucción del responsable (encargo) |
| Facturación y cumplimiento tributario | Obligación legal |
| Soporte y comunicaciones del servicio | Ejecución del contrato / interés legítimo |
| Seguridad, prevención de fraude y auditoría | Interés legítimo |
| Mejoras del producto (datos agregados/anonimizados) | Interés legítimo |
| Comunicaciones de marketing | Consentimiento (revocable) |

No usamos los datos que las empresas cargan sobre sus trabajadores o clientes para
fines propios distintos de prestar el servicio.

---

## 5. Cómo protegemos los datos

- **Aislamiento multi-tenant:** cada organización accede únicamente a sus propios
  datos. El aislamiento se aplica a nivel de base de datos mediante reglas de
  seguridad basadas en la pertenencia a la organización (custom claims), no solo
  en la capa de aplicación.
- **Cifrado:** datos en tránsito (TLS) y en reposo (cifrado de la infraestructura
  de Google Cloud / Firebase).
- **Control de acceso:** autenticación por proveedor (Google / correo), roles
  internos (owner / editor / lector) y registros de auditoría inmutables.
- **Minimización:** solo recopilamos los datos necesarios para las finalidades
  declaradas.

Ningún sistema es 100% infalible; nos comprometemos a aplicar medidas de seguridad
razonables y conformes al estándar de la industria.

---

## 6. Encargados y subprocesadores

Para operar, usamos proveedores de infraestructura que tratan datos por cuenta nuestra:

- **Google Firebase / Google Cloud Platform** — alojamiento, base de datos
  (Firestore), autenticación y almacenamiento. Región de datos:
  `southamerica-west1` (Santiago, Chile) _[confirmar]_.
- _[Proveedor de email transaccional — ej. Resend/SendGrid, cuando se integre]._
- _[Otros subprocesadores que se incorporen]._

Mantendremos una lista actualizada de subprocesadores disponible a solicitud.

---

## 7. Transferencias internacionales

Si algún proveedor trata datos fuera de Chile, exigiremos garantías adecuadas
conforme a la Ley 21.719 (cláusulas contractuales u otros mecanismos reconocidos).
La infraestructura principal está configurada en región chilena.

---

## 8. Conservación de los datos

- Datos de la cuenta: mientras la cuenta esté activa y por el plazo legal posterior
  necesario (obligaciones tributarias y laborales).
- Datos cargados por clientes: mientras dure el contrato con la empresa cliente;
  tras su término, se eliminan o devuelven según lo pactado en el DPA.
- Registros de auditoría: por el plazo necesario para fines de seguridad y
  cumplimiento.

---

## 9. Cookies

Usamos cookies y almacenamiento local **estrictamente necesarios** para mantener la
sesión iniciada y la seguridad (por ejemplo, la cookie de sesión `__session`). No
usamos cookies publicitarias de terceros. _[Ajustar si se incorpora analítica.]_

---

## 10. Tus derechos (derechos ARCO+ — Ley 21.719)

Como titular de datos, puedes ejercer los derechos de:

- **Acceso** — saber qué datos tuyos tratamos.
- **Rectificación** — corregir datos inexactos.
- **Cancelación / Supresión** — eliminar tus datos cuando proceda.
- **Oposición** — oponerte a ciertos tratamientos.
- **Portabilidad** — recibir tus datos en formato estructurado.
- **Bloqueo** — suspensión temporal del tratamiento.

Para ejercerlos, escribe a `privacidad@obrapro.cl`. Responderemos en los plazos
legales. Si los datos que quieres ejercer fueron cargados por una empresa cliente
(eres su trabajador o cliente), te dirigiremos a esa empresa, que es la responsable;
nosotros la asistiremos como encargados.

A partir del 15 de octubre de 2027 podrás también reclamar ante la **Agencia de
Protección de Datos Personales**.

---

## 11. Notificación de brechas de seguridad

Conforme a la Ley 21.719, ante una vulneración de seguridad que afecte datos
personales y represente un riesgo para los titulares, notificaremos a la Agencia de
Protección de Datos Personales y a los afectados **sin dilación indebida** (objetivo:
dentro de 72 horas de tomar conocimiento), informando la naturaleza de la brecha y
las medidas adoptadas.

---

## 12. Datos de menores

La Plataforma está dirigida a profesionales y empresas. No recopilamos
intencionalmente datos de menores de edad como usuarios directos.

---

## 13. Cambios a esta política

Podemos actualizar esta política. Publicaremos la versión vigente con su fecha de
actualización y, ante cambios sustanciales, lo comunicaremos por medios razonables.

---

## 14. Contacto

Dudas sobre esta política o sobre el tratamiento de tus datos:
**`privacidad@obrapro.cl`** — `[Razón social]`, `[dirección]`, Chile.

---

### Anexo — Pendientes antes de publicar (para el equipo)

- [ ] Completar razón social, RUT, domicilio y correo real de privacidad.
- [ ] Validación por abogado especializado en protección de datos (Ley 21.719).
- [ ] Confirmar región real de Firestore y lista final de subprocesadores.
- [ ] Preparar el **Contrato de Encargo de Tratamiento (DPA)** que se firmará con
      cada empresa cliente (documento separado, también para revisión legal).
- [ ] Publicar como página `/privacidad` en la app y enlazarla desde el footer,
      el registro y el onboarding.
