# Contrato de Encargo de Tratamiento de Datos Personales (DPA)

> **BORRADOR** — Requiere revisión por abogado especializado en protección de datos
> antes de firmar con clientes. Completar los campos marcados con `[__]`.
>
> Fundamento legal: **Ley N° 19.628** (vigente) y **Ley N° 21.719** (vigente desde
> el 15 de octubre de 2027 —Ley 21.855, antes 1 de diciembre de 2026—, art. 15 y siguientes sobre encargo de tratamiento).

---

## PARTES

**Responsable del tratamiento ("el Cliente"):**
Razón social: `[__]`, RUT `[__]`, domicilio `[__]`, representado por `[nombre]`,
en calidad de `[cargo]` (en adelante, "el Cliente").

**Encargado del tratamiento ("ObraPro"):**
`[Razón social ObraPro]`, RUT `[__]`, domicilio `[__]`, representado por `[nombre]`,
en calidad de `[cargo]` (en adelante, "ObraPro").

Conjuntamente, "las Partes".

---

## ANTECEDENTES

El Cliente ha contratado los servicios de la plataforma ObraPro (el "Servicio") para
la gestión integral de proyectos de construcción. En el ejercicio del Servicio,
ObraPro tratará datos personales por cuenta e instrucción del Cliente. Las Partes
suscriben este contrato para regular ese tratamiento conforme a la normativa chilena.

---

## CLÁUSULA 1 — OBJETO

El presente contrato regula las condiciones bajo las cuales ObraPro, en calidad de
**encargado**, trata datos personales por cuenta del Cliente, en calidad de
**responsable**, en el marco de la prestación del Servicio.

---

## CLÁUSULA 2 — CATEGORÍAS DE DATOS Y TITULARES

ObraPro tratará, en nombre del Cliente, las categorías de datos personales indicadas
a continuación, referidas a los titulares señalados:

| Categoría de datos | Titulares |
|---|---|
| Identificación y datos laborales (RUT, nombre, cargo, contrato, liquidaciones, asistencia, finiquitos) | Trabajadores del Cliente |
| Datos previsionales y tributarios (AFP, ISAPRE, cargas familiares) | Trabajadores del Cliente |
| Datos de contacto y tributarios de proveedores | Proveedores del Cliente |
| Datos de contacto y contratos con clientes | Clientes del Cliente |
| Datos financieros de obra (facturas, estados de pago, presupuestos) | Empresa del Cliente |

El tratamiento se limita a las categorías listadas; cualquier categoría adicional
requerirá acuerdo expreso entre las Partes.

---

## CLÁUSULA 3 — FINALIDADES Y OPERACIONES DE TRATAMIENTO

ObraPro tratará los datos exclusivamente para:

a) Prestar las funcionalidades del Servicio contratado por el Cliente.
b) Mantener la disponibilidad, seguridad e integridad de los datos del Cliente
   dentro de la plataforma.
c) Cumplir con las obligaciones legales aplicables a ObraPro como encargado.

Queda **prohibido** a ObraPro:
- Tratar los datos para fines propios distintos de los señalados.
- Ceder, vender o compartir los datos con terceros salvo los subprocesadores
  autorizados en la Cláusula 6.
- Realizar perfilados o análisis sobre los datos del Cliente para beneficio
  propio de ObraPro.

---

## CLÁUSULA 4 — INSTRUCCIONES DEL RESPONSABLE

ObraPro tratará los datos únicamente siguiendo las instrucciones documentadas del
Cliente. El presente contrato, junto con los Términos del Servicio y la
configuración del Servicio por el Cliente, constituyen las instrucciones aplicables.

Si ObraPro considera que una instrucción infringe la normativa vigente, lo
comunicará al Cliente sin dilación.

---

## CLÁUSULA 5 — MEDIDAS DE SEGURIDAD

ObraPro aplicará, como mínimo, las siguientes medidas técnicas y organizativas:

- **Aislamiento multi-tenant:** los datos del Cliente están aislados de los de
  otros clientes a nivel de base de datos (Google Firestore), mediante reglas de
  seguridad basadas en identificadores criptográficos de organización.
- **Cifrado en tránsito y reposo:** TLS para comunicaciones y cifrado de
  infraestructura de Google Cloud Platform.
- **Control de acceso:** autenticación de usuarios con Google / correo electrónico,
  sistema de roles internos (owner / editor / lector) y registros de auditoría
  inmutables.
- **Gestión de incidentes:** procedimiento interno de detección y respuesta a
  vulneraciones de seguridad.

Las medidas se revisarán y actualizarán periódicamente para mantener un nivel
adecuado al riesgo.

---

## CLÁUSULA 6 — SUBPROCESADORES

El Cliente autoriza a ObraPro a utilizar los siguientes subprocesadores:

| Subprocesador | País/Región | Finalidad |
|---|---|---|
| Google LLC (Firebase / Google Cloud Platform) | EE.UU. / región `southamerica-west1` (Santiago) | Alojamiento, base de datos, autenticación |
| `[Proveedor email — ej. Resend / SendGrid]` | `[país]` | Email transaccional (notificaciones) |

ObraPro notificará al Cliente con **15 días de anticipación** cualquier cambio en
la lista de subprocesadores, otorgándole la posibilidad de oponerse.

Todo subprocesador estará sujeto a obligaciones equivalentes a las de este contrato.

---

## CLÁUSULA 7 — TRANSFERENCIAS INTERNACIONALES

Cuando algún subprocesador esté ubicado fuera de Chile, ObraPro garantizará que el
tratamiento se sujete a salvaguardas adecuadas conforme a la Ley 21.719 (cláusulas
contractuales u otros mecanismos reconocidos). La infraestructura principal opera en
región chilena (`southamerica-west1`).

---

## CLÁUSULA 8 — DERECHOS DE LOS TITULARES

ObraPro asistirá al Cliente, en la medida de lo razonablemente posible y mediante
las funcionalidades del Servicio, para responder a solicitudes de ejercicio de
derechos (ARCO+: acceso, rectificación, cancelación, oposición, portabilidad y
bloqueo) de los titulares de datos.

El Cliente es responsable de atender las solicitudes de sus trabajadores, clientes
y proveedores. ObraPro colaborará proporcionando los datos necesarios en el plazo
que acuerden las Partes.

---

## CLÁUSULA 9 — NOTIFICACIÓN DE BRECHAS

ObraPro notificará al Cliente, **sin dilación indebida y en todo caso dentro de las
72 horas** siguientes al conocimiento de una vulneración de seguridad que afecte
datos personales del Cliente, con al menos la siguiente información:

a) Naturaleza de la vulneración y categorías de datos afectados.
b) Número aproximado de titulares afectados.
c) Medidas adoptadas o propuestas para remediar la situación.

El Cliente es responsable de notificar a la Agencia de Protección de Datos
Personales y a los titulares afectados cuando corresponda.

---

## CLÁUSULA 10 — DURACIÓN Y DEVOLUCIÓN / ELIMINACIÓN

Este contrato estará vigente mientras el Cliente mantenga activo el Servicio.

Tras la terminación del contrato de servicios:

a) ObraPro pondrá los datos del Cliente a su disposición para exportación por un
   plazo de **30 días** contados desde la terminación.
b) Transcurrido dicho plazo, ObraPro procederá a eliminar o anonimizar los datos
   del Cliente, salvo que la ley exija conservarlos por un período mayor.
c) ObraPro certificará por escrito la eliminación, a solicitud del Cliente.

Los registros de auditoría (audit logs) podrán conservarse por el plazo necesario
para cumplimiento legal y defensa de reclamaciones.

---

## CLÁUSULA 11 — AUDITORÍA

El Cliente podrá, con **30 días de preaviso** y no más de una vez por año calendario,
solicitar a ObraPro información documentada que acredite el cumplimiento de este
contrato. Las Partes acordarán la forma y alcance de la auditoría.

---

## CLÁUSULA 12 — RESPONSABILIDAD

Cada Parte responderá ante los titulares y autoridades por los daños que le sean
imputables en el tratamiento de datos que le corresponde, conforme a la Ley 21.719.

ObraPro indemnizará al Cliente por los daños directos causados por incumplimientos
de las obligaciones de este contrato que le sean imputables, hasta el límite del
valor del Servicio pagado en los 12 meses anteriores al hecho.

---

## CLÁUSULA 13 — CONFIDENCIALIDAD

ObraPro mantiene los datos del Cliente en estricta confidencialidad. El personal y
subprocesadores de ObraPro que accedan a los datos están sujetos a obligaciones de
confidencialidad.

---

## CLÁUSULA 14 — LEY APLICABLE Y JURISDICCIÓN

Este contrato se rige por la ley chilena. Las controversias que no puedan resolverse
amistosamente se someterán a la jurisdicción de los Tribunales Ordinarios de
Justicia de Santiago, Chile.

---

## FIRMAS

Suscrito en `[ciudad]`, el `[día]` de `[mes]` de `[año]`.

**Por el Cliente (Responsable):**

```
Nombre:   ________________________________
Cargo:    ________________________________
RUT:      ________________________________
Firma:    ________________________________
```

**Por ObraPro (Encargado):**

```
Nombre:   ________________________________
Cargo:    ________________________________
RUT:      ________________________________
Firma:    ________________________________
```

---

*Este documento es un borrador técnico. Debe ser revisado y validado por un abogado
especializado en protección de datos personales chileno antes de su uso.*
