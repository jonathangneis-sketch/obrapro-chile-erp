# Análisis del Proyecto — ObraPro Chile

> Documento de referencia en lenguaje simple: qué es el sistema, qué partes tiene, cómo está armado el código y cómo funciona por debajo. Generado a partir de una revisión directa del repositorio.

---

## 1. ¿Qué es ObraPro?

ObraPro es un **ERP** (sistema de gestión integral) para empresas constructoras y de ingeniería en Chile. La idea es tener en un solo sistema todo el ciclo de un proyecto de construcción: desde calcular las instalaciones (eléctrica, sanitaria, gas, térmica) según la normativa chilena, hasta presupuestar, programar la obra, controlar gastos, pagar a los trabajadores, facturar al cliente y guardar los permisos municipales.

Está pensado como un **"Centro Operacional de Ingeniería"**: denso en información (como una cabina de control), pero con una estética prolija tipo software corporativo premium (no un formulario suelto).

---

## 2. ¿Qué es un "Pipeline" y para qué sirve en un ERP?

"Pipeline" es un término de ventas/CRM. Es el **tablero de oportunidades comerciales** de tu empresa: cada negocio potencial (una licitación, una cotización a un cliente) es una "tarjeta" que avanza por etapas, normalmente en formato Kanban (columnas donde arrastras las tarjetas):

1. **Lead inicial** — un contacto o posible cliente.
2. **Contacto** — ya hubo conversación.
3. **Presupuesto enviado** — le mandaste una cotización.
4. **Negociación** — están ajustando precio/condiciones.
5. **Contrato firmado** — se ganó el negocio.
6. **Perdido** — no se concretó.

En tu sistema, esto vive en **Comercial / Clientes → Pipeline** (`/dashboard/crm/pipeline`). Sirve para que tú o tu equipo de ventas sepan, de un vistazo, cuántas licitaciones tienen en juego, en qué etapa está cada una, cuánto dinero representan en total (suma por columna) y cuál es la probabilidad de cerrarlas. Es la puerta de entrada de plata al negocio: antes de que un proyecto exista en el sistema, probablemente existió como una tarjeta en el Pipeline.

**Por qué te tiraba el error al apretarlo:** esa pantalla guarda los datos en una ubicación de la base de datos (`organizaciones/{tu-empresa}/crm_oportunidades`) que las reglas de seguridad de Firestore no tenían contempladas — quedaba bloqueada por defecto. Ya corregido (ver sección 7).

---

## 3. Stack tecnológico (explicado simple)

| Pieza | Qué es | Para qué la usamos |
|---|---|---|
| **Next.js 16 + React 19** | Framework web | Construye las páginas y la navegación de la app |
| **TypeScript** | JavaScript con "contratos" de tipos | Evita errores tontos (ej. sumar texto con número) antes de que lleguen a producción |
| **Tailwind CSS** | Sistema de estilos | Define colores, espaciados y tipografía de forma consistente |
| **Framer Motion** | Animaciones | Las transiciones suaves al entrar/salir de paneles |
| **Firebase (Firestore + Auth)** | Base de datos + login | Guarda todos los datos del ERP y maneja quién puede entrar |
| **Vitest / Playwright** | Tests automáticos | Verifican que los cálculos normativos y los flujos no se rompan al cambiar código |
| **Zustand** | Manejo de estado en pantalla | Para módulos con mucha interacción (ej. Gas, eléctrico) |
| **jsPDF / ExcelJS / docx** | Generación de documentos | Exportar memorias técnicas, presupuestos y reportes a PDF/Excel/Word |

No hay servidor propio de base de datos: todo corre sobre la infraestructura de Google (Firebase), que es la decisión de plataforma "cerrada" según el README (no hay plan de migrar a Postgres).

---

## 4. El árbol del proyecto, explicado

```
src/
├── app/                     → Las pantallas que ves (rutas de la web)
│   ├── dashboard/           → Todo lo que ves después de iniciar sesión
│   └── api/                 → "Camareros" del servidor: reciben pedidos del navegador,
│                              hablan con Firebase con permisos elevados, y devuelven la respuesta
│                              (ej. crear un proyecto respetando el límite del plan free)
├── components/
│   ├── kernel/              → Piezas base reutilizables: Sidebar, Shell del dashboard, botones base
│   ├── ui/                  → Componentes de diseño (Shadcn)
│   ├── dashboard/, engineering/, financial/, crm/  → Piezas armadas para cada módulo
├── lib/
│   ├── engines/             → Las "calculadoras normativas" (eléctrico, sanitario, gas, térmico,
│   │                          estructural) — el corazón técnico del producto
│   ├── services/             → Reglas de negocio ("¿puedo crear este proyecto?", "¿cómo cierro un mes?")
│   ├── repositories/         → La única capa que le habla a la base de datos
│   └── domain/               → Tipos y lógica pura del negocio (sin depender de Firebase ni de la UI)
├── contexts/                 → Memoria compartida de la app en el navegador: quién soy (Auth),
│                                en qué empresa estoy (Workspace), en qué proyecto estoy (Project)
├── hooks/                    → Atajos reutilizables para leer datos en las pantallas
└── proxy.ts                  → El "guardia de la puerta": revisa la cookie de sesión antes de
                                 dejarte entrar a /dashboard
```

La regla de oro de la arquitectura (y por la que el código es más confiable) es que **las pantallas nunca hablan directo con Firebase**: pasan por `services/` y `repositories/`. Eso facilita testear y evita que un error de tipeo en una pantalla rompa la base de datos.

---

## 5. Los módulos del producto (lo que realmente existe hoy)

Basado en el menú real de navegación (`Sidebar.tsx`), así está organizado el sistema:

**Nivel empresa** (no depende de un proyecto puntual):
- **Centro de Operaciones** — dashboard general.
- **Proyectos** — listado, creación, planillas.
- **Comercial / Clientes** — Pipeline, Clientes, Contratos (el CRM).
- **Control de Obra** — Libro de Obras, RDI (Respuestas a Ingeniería), No Conformidades, Interferencias BIM, Curva de Avance.
- **Abastecimiento y Activos** — Bodega Central, Órdenes de Compra, Proveedores, Inventario, Maquinaria, Mantenciones.
- **Finanzas** — Tesorería, Cuentas por Cobrar/Pagar, Flujo de Caja, Facturación, Presupuestos, Tributario/F29.
- **Capital Humano (RRHH)** — Trabajadores, Contratos, Liquidaciones, Previred/Mutual, Vacaciones, Finiquitos, SENCE, Asistencia.
- **Gestión Legal** — Permisos DOM, Expediente, Recepciones, ITO.
- **IA ObraPro** — asistente (en beta).

**Dentro de cada proyecto** (cuando entras a uno puntual):
- **Resumen** del proyecto.
- **Ingeniería** — motores de cálculo: Eléctrico, Sanitario, Gas, Térmico, Estructura, Mecánica de Suelos, Topografía (próximamente).
- **Presupuesto y Costos** — APU (Análisis de Precios Unitarios), Cubicaciones, Itemizado, Presupuesto.
- **Programación** — Carta Gantt.
- **Ejecución / Terreno** — Parte Diario, RRHH/Cuadrillas, Asistencia, Subcontratos.
- **Finanzas del Proyecto** — Gastos, Estados de Pago, Aprobaciones, F29.
- **Documentación** — Expediente DOM, Permisos.
- **Calidad** e **IA del Proyecto** (ambos en beta).

En criollo: cubre toda la cadena **vender → diseñar/calcular → presupuestar → construir → pagar → cerrar el papeleo**.

---

## 6. Cómo funciona la seguridad (multi-empresa)

Esto es clave para entender los errores de permisos que han salido:

1. Cada usuario pertenece a una **organización** (tu empresa). Puede tener varias si trabaja con distintos clientes/socios — por eso existe un "selector de workspace".
2. Cuando inicias sesión, el sistema le agrega a tu token de acceso (JWT) un sello invisible: `organizationId`. Ese sello es la fuente de verdad de seguridad.
3. **Cada dato en la base de datos** (un proyecto, una factura, una oportunidad del pipeline) lleva guardado a qué `organizationId` pertenece.
4. Las **reglas de Firestore** (`firestore.rules`) son el "portero" que compara: ¿el sello de tu token coincide con el dueño del dato que pides? Si no coincide (o si esa colección de datos no tiene un portero definido), Firebase responde **"Missing or insufficient permissions"**.

Los dos errores que viste hoy fueron exactamente eso: pantallas nuevas (recursos del catálogo, pipeline comercial, y varias otras) que guardaban datos en una ubicación para la cual nadie había escrito el "portero" correspondiente en `firestore.rules`. No es una falla de tu cuenta ni de tus datos — es código del lado de seguridad que quedó incompleto al construir esas pantallas. Ya quedaron cubiertas las que encontré (ver sección 7).

---

## 7. Estado actual y lo que ya se corrigió hoy

- Se agregaron reglas de Firestore faltantes para: `organizaciones/{org}/recursos`, `organizaciones/{org}/counters`, `organizaciones/{org}/crm_oportunidades` (Pipeline), `mantenciones`, `recepciones_dom`, `expediente_docs`, `ito_informes`, `configuracion_parametros`, `finanzas_presupuestos`, `alertas/{org}/items`.
- **Falta desplegar el cambio**: estas reglas viven en tu repositorio, pero Firebase usa la versión que está publicada en la nube. Hay que correr `firebase deploy --only firestore:rules` desde tu computador (yo no tengo credenciales de Firebase en este entorno).

Pendientes conocidos de antes (según el historial del proyecto), que no toqué hoy:
- Fase 2 de multi-tenant: posible fuga de datos en subcolecciones antiguas, flujo de invitaciones a revisar.
- Migración de algunas "especialidades" legacy a Firestore (faltan `ridda` y `CuadroCargasSEC`).
- Decisión de pricing del fundador pendiente (plan free vs. pago).

No alcancé a revisar (y valdría la pena si quieres seguir): resultado real de `npm run build` / `npm run test` / `npm run lint` en tu máquina, y una auditoría módulo por módulo de los motores normativos.
