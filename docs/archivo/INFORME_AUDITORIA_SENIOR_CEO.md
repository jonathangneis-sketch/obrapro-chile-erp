# Informe de auditoría — ObraPro Chile
### Mirada de desarrollador senior + lectura de CEO

> Auditoría desde cero, basada en evidencia real del repositorio (métricas +
> muestreo + los deep-dives de las sesiones previas), no en memoria.
> Método: como todo audit senior de un sistema de 196K líneas, es por muestreo
> dirigido y métricas, no lectura línea a línea. Fecha: 20-jul-2026.

---

## PARTE 1 — Retrato del sistema (qué es realmente)

| Dimensión | Dato |
|---|---|
| Líneas de código (src) | ~196.000 |
| Archivos TS/TSX | 632 |
| Páginas (rutas) | 121 |
| API routes | 35 |
| Motores de cálculo | 29 |
| Archivos de test | 34 |
| Módulos dashboard | ~21 |
| Stack | Next 16 · React 19 · TypeScript strict · Firebase 12 · Zod 4 · Zustand 5 |

**Veredicto de escala:** esto NO es un MVP. Es un **ERP de alcance enterprise**,
ambicioso, construido por un equipo muy chico. Ese es a la vez su mérito y su
mayor riesgo (ver Parte 3).

---

## PARTE 2 — Auditoría por dimensión (senior)

### Arquitectura — **A−**
Separación de capas real (UI → hooks/servicios → repositorios → dominio). Solo
**3 componentes** de ~200 tocan Firestore directo (violación mínima). Motores de
cálculo aislados y puros. Escrituras atómicas con `writeBatch`/transacciones.
*Reserva:* hubo sistemas duplicados (Gantt, "Partida") que ya unificamos/limpiamos.

### Salud de código — **A−**
TypeScript en `strict: true`. Solo **28 `as any`** en 196K líneas (excelente),
casi todos concentrados en un workaround de react-hook-form. Bajo ruido de TODOs.
*Reserva:* sin `noUnusedLocals`/`noUnusedParameters` activados.

### Seguridad — **B+**
**28 de 35 API routes** con autenticación server-side; las 7 sin auth tienen
razón legítima (endpoints de login, webhook Flow con firma HMAC, preview público
de invitación). RBAC implementado (`domain/rbac`). Reglas Firestore multi-tenant.
*Reservas reales:*
- Login "mock" local guarda credenciales en texto plano en `localStorage`
  (solo modo dev/demo) — **debe desactivarse en producción**.
- `/api/ai` sin rate limiting explícito → riesgo de costo por abuso de LLM.
- `UPSTASH` vacío → rate limiter en modo permisivo hasta crear la base.

### Corrección / normativa — **A−**
Motores verificados contra fuente oficial (RIC, RIDAA, OGUC, NCh433) con **338
tests pasando**. Cadena presupuesto→facturación coherente (validada con simulación
end-to-end 15/15). *Reserva conocida:* 2 constantes sin verificar contra norma
paga (Renouard gas, tablas DS15 térmico), **ya advertidas honestamente** en
calculador y memoria.

### Cobertura de pruebas — **B**
34 archivos de test, fuertes en motores de cálculo. Débil en flujos E2E de UI
(hay Playwright configurado pero poca cobertura de recorridos completos).

### Completitud de producto — **B−**
Núcleo (cubicación→presupuesto→programación→EDP) sólido y usable. Pero de ~21
módulos, varios están incompletos aunque **honestamente marcados** ("en
desarrollo"): academia, integraciones, SSO, auditor-IA. El scope es enorme para
el grado de terminación real.

### Configuración / despliegue — **A−**
Firebase (cliente + admin), Flow, IA (Gemini/Anthropic) y email **ya
configurados** (en proyecto dev `estudios-mvp`). `.env.production.template` +
4 guías de producción en `docs/`. *Pendiente:* Upstash, y crear un proyecto
`obrapro-prod` separado con plan Blaze para producción disciplinada.

---

## PARTE 3 — Lectura de CEO

### El activo (lo que vale de verdad)
Un **motor de cálculo e ingeniería normativa chilena conectado a la cadena de
dinero** (cubicación → APU → presupuesto NCh1156 → estado de pago con retención
y F30-1). Eso NO lo tiene ningún ERP administrativo (Laudus/Defontana) ni ninguna
planilla de Excel. Es difícil de replicar y ocupa un hueco real del mercado.

### El riesgo (lo que me quita el sueño como CEO)
**Sobre-alcance.** 21 módulos, 196K líneas, un equipo mínimo. Muchos módulos a
medio terminar diluyen el foco y la confianza. Es el error clásico de "hacer todo
el ERP" en vez de dominar una cosa. Cada módulo incompleto es superficie de bugs y
de promesas que no se cumplen.

### La trampa a evitar
Querer salir a **competir de frente como "ERP completo" contra Laudus**. Ahí tu
ventaja se diluye, el mercado es maduro y caro, y ninguno de tus 21 módulos gana
por sí solo. Perderías por amplitud.

### El veredicto honesto
**Prototipo enterprise técnicamente sano, comercialmente inmaduro.** No está listo
para "competir". SÍ está listo para **pilotear y validar** el núcleo con un usuario
real. La ingeniería —lo más difícil— está hecha y bien hecha. Lo que falta no es
código, es **foco y validación de mercado.**

---

## PARTE 4 — Prioridades (lo que haría un CEO con esto)

1. **Congelar el scope. No más módulos.** Cada hora nueva va al núcleo, no a
   ampliar.
2. **Cerrar los 3 gaps de seguridad/costo** (código, días): desactivar login mock
   en prod, rate-limit en `/api/ai`, crear Upstash. Baratos y de alto retorno.
3. **Pilotear el wedge** (cubicación→presupuesto→propuesta) con 1 obra real y 1
   usuario real. Ese piloto vale más que 5 módulos nuevos.
4. **Diferir DTE/SII, escala y multi-tenant productivo** hasta que el piloto
   demuestre que alguien quiere pagar por esto.
5. **Medir**: ¿el piloto ahorró tiempo real vs Excel? Esa es la única pregunta que
   importa para saber si hay negocio.

---

## PARTE 5 — Hallazgos de seguridad · COMPUERTAS PRE-PRODUCCIÓN
### (decisión de CEO: 20-jul-2026)

Auditoría de `firestore.rules` (345 líneas, aislamiento multi-tenant por
`isMiembro`/`esOwnerOEditor`). El aislamiento general está BIEN. Dos excepciones
—derivadas del flujo de marcaje QR, que opera 100% client-side con login
anónimo— son fugas cross-tenant reales:

| # | Hallazgo | Severidad | Regla |
|---|---|---|---|
| S1 | **Fuga de nómina cross-tenant.** Cualquier usuario autenticado puede leer la nómina (nombre + RUT) de cualquier organización. | Media-Alta | `trabajadores: allow read if isMiembro(orgId) \|\| isAuth()` |
| S2 | **Escritura cross-tenant.** Cualquier autenticado puede escribir el resumen de asistencia de otra org. | Media | `resumen_jornada: allow write if isAuth()` |
| S3 | Perfiles de usuario legibles por cualquier autenticado. | Baja | `users: allow read if isSelf(uid) \|\| isAuth()` |

**Causa raíz:** el marcaje QR (`marca-asistencia/[token]/page.tsx`) firma anónimo
y lee la nómina + escribe el marcaje/resumen con el SDK del cliente. Las reglas
abiertas son load-bearing para ese flujo.

**FIX CORRECTO (no atajo):** mover el marcaje QR a un endpoint server-side
(`/api/asistencia/marcar`) con Admin SDK que valide el token y escriba con
privilegios de servidor. Recién entonces cerrar las reglas a `isMiembro(orgId)`.
Requiere poder probar el flujo QR en vivo antes de activar.

### 🚦 GUARDARRAÍL (regla de negocio, no negociable)
> **NO onboardear una SEGUNDA organización real al sistema hasta cerrar S1 y S2.**
> Con un solo tenant (el piloto), estos hallazgos NO son explotables. Con dos o
> más clientes reales, sí. Este es el gate entre "piloto" y "SaaS multi-cliente".

**Prioridad:** bloqueador de producción multi-tenant · NO bloqueador del piloto
del 30-jul (single-tenant, y fuera del wedge cubicación→presupuesto).

---

## Resumen en una frase

**Tienes lo más difícil (el motor) construido y sano; lo que te falta no es
programar más, es enfocarte y validar con un cliente real antes de ampliar.**
