# Licencias de componentes de terceros (revisado el 18-dic-2026)

Lo leído en `node_modules` y en las páginas oficiales de cada proveedor. No es asesoría legal.

| Componente | Licencia | ¿Se puede cobrar a clientes? | Qué hacer |
|---|---|---|---|
| `handsontable` / `@handsontable/react` (planilla de cubicación) | Doble licencia: no comercial / evaluación, o comercial de pago | **No** con la clave `non-commercial-and-evaluation` | Comprar licencia comercial y cargar `NEXT_PUBLIC_HANDSONTABLE_LICENSE_KEY` en Vercel. En ComponentSource (consulta del 18-dic-2026) la anual por desarrollador y por aplicación sale desde ~US$1.273 con soporte Priority (Standard pide mínimo 2 licencias); la perpetua es por cotización. Los precios incluyen descuentos personales y cambian. |
| `dhtmlx-gantt` 10.x (cronograma) | MIT (edición Community desde Gantt 10.0) | Sí; el proveedor dice que Community sirve para apps comerciales | Conservar el aviso de copyright y el texto MIT. Las funciones PRO (auto-programación, etc.) no están en Community; la app solo usa configuración básica (columnas, calendario laboral, arrastre) y calcula la ruta crítica con su propio motor. |
| `hyperformula` | GPL-3.0 | Riesgo de copyleft | **Eliminada** de las dependencias (nada la usaba). |
| `exceljs`, `jspdf`, `@react-pdf/renderer` | MIT | Sí | Conservar avisos. |

Fuentes: <https://dhtmlx.com/blog/dhtmlx-gantt-licensing-options-explained-gpl-mit-community-pro-editions/>, <https://www.componentsource.com/product/handsontable/prices>.
