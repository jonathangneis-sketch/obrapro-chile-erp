# Manual de Usuario — Cómo crear y gestionar un proyecto en ObraPro

> Guía paso a paso para llevar una obra desde cero hasta su ejecución y control
> financiero dentro de ObraPro. Sigue el mismo orden del menú lateral del proyecto,
> que está diseñado según el **ciclo de vida constructivo chileno**.

---

## 0. Antes de empezar

1. **Crea tu cuenta / empresa.** En la pantalla de inicio, regístrate con tu correo
   o con Google. Al registrar una empresa creas tu **organización** (todos tus
   proyectos y tu equipo viven dentro de ella).
2. **Invita a tu equipo** (opcional). En `Configuración › Usuarios` → *Generar link
   de acceso*, eliges el rol (Owner / Editor / Lector) y compartes el link. Verás a
   los miembros y las invitaciones pendientes en `Configuración › Equipo`.
3. **Plan.** El plan *Gratuito* permite **1 proyecto**. Para proyectos ilimitados,
   el copiloto IA y la exportación de PDF, actualiza a **Pro** en `Suscripción`.

---

## 1. Crear el proyecto

`Proyectos › Nuevo Proyecto` abre un asistente de **3 pasos**:

1. **Datos generales** — nombre, tipo de obra (edificación, casas, industrial,
   urbanización, retail, infraestructura), cliente/mandante, dirección, comuna, región.
2. **Presupuesto y plazos** — presupuesto total estimado, fecha de inicio y término,
   estado inicial (borrador / activo / pausado).
3. **Equipo clave** (opcional) — administrador de obra y jefe de terreno.

Al finalizar, el proyecto queda creado y entras a su **panel**. *(Si tu plan no
permite más proyectos, el sistema te llevará a la página de planes.)*

---

## 2. La barra lateral del proyecto — las etapas

Cuando entras a un proyecto, el menú lateral cambia y muestra las **etapas del
proyecto**, en orden de uso recomendado:

| # | Etapa | Para qué sirve |
|---|---|---|
| 1 | **Resumen del Proyecto** | Vista general: avance, indicadores, accesos rápidos |
| 2 | **Ingeniería** | Cálculo de especialidades y memorias técnicas |
| 3 | **Presupuesto y Costos** | APU, cubicaciones, itemizado, presupuesto |
| 4 | **Programación Gantt** | Carta Gantt y ruta crítica de la obra |
| 5 | **Ejecución / Terreno** | Parte diario, cuadrillas, asistencia, subcontratos |
| 6 | **Finanzas del Proyecto** | Gastos, estados de pago, aprobaciones, F29 |
| 7 | **Documentación** | Expediente DOM, permisos |
| 8 | **Calidad** | Control de calidad de la obra |
| 9 | **IA del Proyecto** | Copiloto IA aplicado al proyecto (Pro) |

> La lógica: primero **calculas** (ingeniería), luego **presupuestas** (costos),
> después **planificas** (Gantt), y recién ahí **ejecutas** y **controlas la plata**.

---

## 3. Flujo recomendado, paso a paso

### Paso 1 — Ingeniería (las memorias normativas)
En **Ingeniería**, elige la especialidad que necesites:
- **Eléctrico** (norma RIC), **Sanitario** y **Alcantarillado** (RIDAA), **Gas**
  (DS N°66), **Térmico** (NCh 853 / OGUC), **Estructura** (NCh 433), **Mecánica de
  suelos**.

Cada motor toma tus datos, **calcula según la norma chilena** y te permite generar
una **Memoria de Cálculo** lista para presentar. En la memoria, el botón
**"Exportar PDF Oficial"** genera el documento (función Pro).

> Este es el corazón de ObraPro: el cálculo normativo y la memoria que normalmente
> requeriría contratar a un especialista externo.

### Paso 2 — Presupuesto y Costos
1. **Cubicaciones** — cuantifica las partidas a partir de los planos.
2. **APU (Análisis de Precio Unitario)** — arma el precio de cada partida
   (materiales, mano de obra, equipos, rendimientos).
3. **Itemizado / Presupuesto** — consolida el presupuesto total de la obra.

Estos módulos están **encadenados**: lo que cubicas alimenta el APU, y el APU
alimenta el presupuesto.

### Paso 3 — Programación Gantt
En **Programación Gantt** armas la carta Gantt de la obra: partidas, duraciones,
dependencias. El motor calcula la **ruta crítica (CPM)** y la curva de avance.
*(También hay una vista global de programación en el menú principal.)*

### Paso 4 — Ejecución / Terreno
Durante la obra:
- **Parte Diario** — registro diario de avance, clima, dotación.
- **RRHH / Cuadrillas** y **Asistencia** — personal en terreno.
- **Subcontratos** — gestión de subcontratistas.

### Paso 5 — Finanzas del Proyecto
- **Control de Gastos** — facturas, boletas y compras de la obra.
- **Estados de Pago (EDP)** — cobros al mandante.
- **Aprobaciones de Pago** — flujo de aprobación.
- **F29** — resumen tributario mensual (IVA) del proyecto.

### Paso 6 — Documentación y Calidad
- **Expediente DOM** y **Permisos** — documentación municipal.
- **Calidad** — control de no conformidades y trazabilidad.

---

## 4. Tareas frecuentes

- **Cambiar de proyecto:** usa el selector de proyecto (arriba) o `Proyectos › Mis
  Proyectos`.
- **Invitar a alguien:** `Configuración › Usuarios` → *Generar link de acceso*.
- **Ver a mi equipo:** `Configuración › Equipo`.
- **Exportar una memoria:** dentro de la especialidad → *Exportar PDF* (Pro).
- **Subir de plan:** `Suscripción`.

---

## 5. Roles del equipo

| Rol | Puede |
|---|---|
| **Owner** | Todo, incluido administrar la organización e invitar/quitar miembros |
| **Editor** | Crear y modificar proyectos, cálculos y datos |
| **Lector** | Solo ver (auditor / cliente) |

---

## 6. Preguntas frecuentes

**¿Dónde está la programación de obra?** Dentro de cada proyecto, etapa
**"Programación Gantt"** (no en el menú principal — vive dentro del proyecto).

**¿Por qué no puedo crear otro proyecto?** El plan *Gratuito* permite 1 proyecto.
Actualiza a Pro en `Suscripción`.

**¿Por qué el copiloto IA me pide actualizar?** La IA es una función del plan Pro.

**¿Mis datos están aislados de otras empresas?** Sí. Cada organización solo accede
a sus propios proyectos y datos; el aislamiento se aplica a nivel de base de datos.

---

*Manual de usuario · ObraPro Chile. Para la guía técnica/arquitectura, ver
`ARQUITECTURA_Y_TUTORIAL.md`.*
