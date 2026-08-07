# Plan de implementación al 30 de julio 2026 — ObraPro

> 10 días (20 → 30 jul). Plan honesto y ejecutable. Sin humo.

---

## La meta honesta del 30 de julio

**NO alcanza (y prometerlo sería mentir):** un ERP de producción, con facturación
DTE certificada, multiusuario, compitiendo de frente con Laudus/Defontana. Eso es
de meses, no de 10 días.

**SÍ alcanza, y es lo que vamos a lograr:**
> Un producto **demostrable y piloteable** del núcleo que te hace único —
> **Proyecto → Cubicación → Presupuesto → Programación → Propuesta exportable** —
> probado clic a clic, desplegado en una URL real (no localhost), y con **1
> propuesta real hecha de punta a punta como prueba viva**, más el pitch para
> mostrarlo.

Eso es "salir a ganar" en 10 días: tener algo real que mostrar y con lo que
pilotear, no un lanzamiento comercial. Ganamos entrando por el nicho (el
ingeniero-presupuestador que odia el Excel desconectado), no compitiendo de frente.

---

## Cortes ruthless (lo que dejamos FUERA para llegar al 30)

- **DTE/SII (facturación real):** fuera. Requiere certificación SII, no es de 10
  días. El piloto no la necesita — se prepara y presenta propuestas, no factura aún.
- **Multi-tenant productivo endurecido, soporte, onboarding:** fuera.
- **Más lotes de cubicación, rendimientos/APU con mano de obra:** fuera (congelado).
- **Colores/cosmético:** fuera salvo lo que rompa la demo.
- **Módulos que no son del núcleo** (RRHH completo, activos, CRM, etc.): quedan,
  pero NO se pulen ni se demuestran. Foco total en el wedge.

---

## Plan por bloques (con dueño)

### BLOQUE A — Verdad y UI (20–22 jul)
- **[Claude]** Auditar las memorias de cálculo (la pieza sin verificar): que
  generen contenido normativo correcto y no se caigan.
- **[Tú + Claude]** Verificar el flujo del wedge **clic a clic** en el navegador.
  → Requiere que conectes la **extensión Claude-in-Chrome** (5 min) para que yo
  maneje la app; si no, lo hacemos con captura tuya.
- **[Claude]** Arreglar los bugs de UI que aparezcan en ese recorrido.
- **[Tú]** Confirmar el alcance MVP (congelar todo lo que no sea el wedge).

### BLOQUE B — Pulir flujo + exportar + desplegar (23–25 jul)
- **[Claude]** Dejar fluido el camino "Nueva propuesta": crear proyecto → cubicar
  → presupuesto (cierre NCh1156) → Gantt → **exportar propuesta en PDF/Excel**.
- **[Claude]** Que la exportación de la propuesta salga impecable (es tu entregable
  de cara al cliente/licitación).
- **[Tú]** Crear cuenta **Firebase** (producción) y **Upstash** (gratis). Son el
  candado del despliegue.
- **[Claude]** Configurar el deploy (Vercel o Firebase Hosting) → **URL real
  accesible**, no localhost.

### BLOQUE C — Prueba viva (26–28 jul)
- **[Tú + Claude]** Hacer **1 propuesta real completa** de una obra menor
  concreta, usando la herramienta ya desplegada. Esta es la prueba de que funciona
  de verdad, con datos reales, de principio a fin.
- **[Claude]** Corregir lo que falle en esa prueba real.

### BLOQUE D — Pitch y cierre (29–30 jul)
- **[Claude]** Verificación final: build + tests verdes, flujo del wedge sin errores.
- **[Tú + Claude]** Preparar el pitch/demo: qué problema resuelve, para quién, y la
  propuesta real como evidencia.
- **Colchón** para bugs de último minuto.

---

## Lo que necesito de ti (candados — sin esto no avanza)

1. **Extensión Claude-in-Chrome conectada** → para verificar/manejar la UI (Bloque A).
2. **Cuenta Firebase producción** + **cuenta Upstash** → para desplegar (Bloque B).
3. **Definir la obra del piloto** → para la prueba viva (Bloque C).
4. **Confirmar el alcance MVP** → congelar todo lo que no sea el wedge.

Mientras no tengas 1 y 2, el trabajo de código igual avanza (memorias, pulido,
exportación), pero el despliegue a URL real queda esperando.

---

## Definición de "LISTO el 30 de julio"

- [ ] Memorias de cálculo auditadas (correctas o marcadas honestamente).
- [ ] Flujo Proyecto→Cubicación→Presupuesto→Gantt→Exportar probado clic a clic, sin errores.
- [ ] Propuesta exportable en PDF/Excel, presentable a un cliente.
- [ ] Desplegado en una URL real accesible.
- [ ] 1 propuesta real hecha de punta a punta como prueba viva.
- [ ] Build + tests verdes.
- [ ] Pitch listo para mostrar.

Si el 30 esto está marcado, saliste a ganar de verdad — con algo real en la mano,
no con una promesa.

---

## La verdad de fondo

No vamos a "terminar el ERP" el 30. Vamos a tener **listo y demostrable el núcleo
que te hace único**, con una prueba real. Eso es lo que abre puertas: un pilotable
que muestra valor, no un producto completo que nadie ha probado. El resto (DTE,
escala, competir con Laudus) se construye DESPUÉS, con esa primera prueba en la mano.
