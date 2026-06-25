# ObraPro Chile — Auditoría crítica de preparación para el mercado
**Fecha:** 10 de junio de 2026 · **Alcance:** código completo (~53.500 líneas, 269 archivos TS, 45 páginas) · **Pregunta:** ¿estamos listos para competir con las grandes aplicaciones del mercado chileno?

---

## 1. Veredicto ejecutivo

**No, todavía no — pero estás más cerca de lo que un MVP típico, y el camino es claro.**

ObraPro hoy es un **excelente producto de ingeniería con un negocio inexistente alrededor**. Los motores de cálculo normativo son un diferenciador real que ninguna app chilena masiva tiene integrado de esta forma. Pero competir en el mercado chileno no se gana con motores: se gana con datos de precios vivos, confiabilidad operacional, modelo comercial y soporte. En esas cuatro dimensiones el proyecto está entre 0% y 30%.

Mi recomendación honesta: **no salgas a competir frontalmente contra los grandes (ONDAC, Notrasnoches, Presto/CYPE, Procore)**. Sal a ganar un nicho que ellos atienden mal: *memorias de cálculo normativas + presupuesto integrado para oficinas pequeñas y proyectistas independientes*, con una beta cerrada de 10–20 usuarios reales antes de cualquier lanzamiento.

---

## 2. Lo que está genuinamente bien (tu ventaja competitiva)

1. **Motores normativos chilenos codificados y testeados.** RIC N°4, DS66 (fórmula 2 exacta), RIDAA/NCh2485, OGUC/NCh853, NCh433:2026 sísmico, NCh1156/353 para presupuestos. 15 suites de tests sobre los motores. Esto es *difícil de copiar* y es tu foso defensivo. Ningún competidor masivo entrega memoria de cálculo + presupuesto en el mismo flujo.
2. **Seguridad de datos mejor que el promedio de un MVP.** `firestore.rules` con zero-trust real (ownership por userId, audit logs inmutables, bloqueo de mass-assignment), rate limiting en las APIs de IA, cookies HttpOnly, validación de payloads.
3. **Arquitectura de dominio reciente sólida.** Configuración económica versionada con auditoría, motor único de cierre financiero parametrizable, persistencia Firestore + caché, contrato tipado de proyecto. Bases correctas para escalar.
4. **Cadena de valor completa en papel:** Cubicaciones → Itemizado → APU → Presupuesto → PDF/DOCX. El flujo existe de punta a punta.
5. **Deuda visible baja:** 3 TODOs, 4 `any`, 0 errores TS declarados.

---

## 3. Hallazgos críticos — bloqueantes para producción (P0)

### P0.1 — Las reglas de Firestore no cubren las rutas nuevas: la persistencia fallará en producción
`firestore.rules` no declara `proyectos/{id}/herramientas/{tool}` (ni su subcolección `historial`), ni `proyectos/{id}/configuracion/economica`, ni la colección raíz `configuracion_economica`. Con el bloqueo global por defecto (`allow read, write: if false`), **todo el guardado nuevo de cubicaciones/itemizado/APU/presupuesto será rechazado en producción** y la app degradará silenciosamente a caché local — el usuario creerá que guardó en la nube y no será así. Además, las reglas de `proyectos` exigen `userId` en el documento, pero el flujo de proyecto activo no garantiza ese campo.
**Acción:** agregar las reglas para las nuevas rutas, exigir `userId` al crear proyectos, y agregar tests en `firestore.rules.test.ts` para cada ruta nueva. *Esfuerzo: 1 día.*

### P0.2 — Autenticación "optimista" en el edge
`proxy.ts` solo verifica que exista una cookie con valor no vacío. Cualquier persona puede escribir `document.cookie = "session_active=true"` y entrar al dashboard. Los datos quedan protegidos por las rules, pero el shell completo de la app, las APIs de IA (que gastan tu cuota de Groq/Gemini con solo rate-limit por IP) y la lógica quedan expuestos.
**Acción:** validar el token de Firebase con `jose` (ya está en dependencias) en el proxy o en cada API route; exigir JWT en `/api/ai/*`. *Esfuerzo: 2–3 días.*

### P0.3 — Los datos de precios están congelados en 2024 (estamos en 2026)
`PRECIO_REF_2024`, "CChC Manual Costos Q3-2024", "ONDAC Tabla MO-2024", y un catálogo `ondacDB.ts` de **86 líneas** (decenas de insumos contra los ~30.000 de ONDAC). En un país con la inflación de costos de construcción post-2024, presupuestar con precios de hace 2 años produce resultados profesionalmente indefendibles. **Este es el problema #1 de producto**: la competencia chilena vive de vender exactamente esto.
**Acción:** decidir estrategia de datos — (a) licenciar/integrar una fuente (ONDAC tiene API comercial), (b) construir catálogo propio actualizable con fecha visible por precio y advertencia de antigüedad, o (c) modelo "trae tus precios" con importación XLSX. Sin esto no hay producto vendible. *Esfuerzo: decisión de negocio + 2–4 semanas.*

### P0.4 — Higiene de repositorio incompatible con un equipo o un due diligence
228 archivos sin commitear; en la raíz hay `jre.zip`, `jre21/`, `src.zip`, `proyecto_auditoria.zip`, logs (`firestore-debug.log`, `lint_output.txt`, `tsc_output.txt`), scripts de parcheo ad-hoc (`patch.cjs`, `glassify*.cjs`) y 9 documentos de auditorías anteriores mezclados. No hay CI (sin GitHub Actions ni pipeline), Playwright está instalado pero **no existe ni un test e2e ni su config**.
**Acción:** `.gitignore` agresivo, limpiar la raíz, commitear o descartar el WIP, CI mínimo (lint + tsc + vitest en cada push), 5 tests e2e del flujo crítico (login → proyecto → cubicación → presupuesto → PDF). *Esfuerzo: 3–4 días.*

### P0.5 — Indecisión de plataforma declarada
Existe `supabase/migrations` y el plan dice "Migrar a Supabase PostgreSQL (Fase 2)" mientras todo lo nuevo se construye sobre Firestore. Mantener dos futuros de base de datos en paralelo multiplica el costo de cada feature.
**Acción:** decidir ahora. Si Firestore funciona, eliminar la carpeta supabase y el plan de migración; si Supabase es el futuro, congelar features y migrar antes de acumular más datos versionados. *Esfuerzo: decisión + limpieza 1 día.*

---

## 4. Brechas de producto (P1) — lo que un comprador chileno notará en la primera demo

| Brecha | Detalle | Impacto comercial |
|---|---|---|
| **4 módulos del menú dicen "Próximamente"** | Programación, Construcción, Permisos, Biblioteca | Una demo con 1/3 del menú vacío mata la venta. Mejor ocultarlos y lanzar con menos módulos completos. |
| **Sin colaboración** | 1 usuario = 1 tenant. No hay equipos, roles, ni compartir proyectos | Las constructoras compran para equipos. Las oficinas de 2–10 personas son tu nicho y hoy no pueden trabajar juntas. |
| **Sin terreno/móvil real** | Hay plugin PWA y Dexie instalados, pero sin offline-first verificado ni UI móvil en las herramientas (tablas de 640px+ de ancho mínimo) | La obra se visita con teléfono. Al menos lectura móvil del presupuesto y memorias. |
| **Stack de persistencia cuádruple** | localStorage + Dexie + Zustand + Firestore conviven; motores duplicados (`electric` vs `electricUnified`, `BudgetEngine` legacy); carpetas `(dashboard)` y `dashboard` duplicadas; `src/app/test` residual | Cada bug se busca en 4 lugares. Consolidar antes de crecer. |
| **Cobertura de tests asimétrica** | Motores bien testeados; servicios, hooks y páginas en ~0%. 15 archivos de test para 53K líneas | Las regresiones llegarán por la capa de persistencia/UI, justo donde no hay tests. |
| **Accesibilidad/legibilidad parcial** | Las 4 herramientas económicas ya fueron corregidas (mín. 9.5px, contraste); gas/sanitario/térmico/eléctrico/dashboard mantienen 7.5–9px y grises ilegibles | Usuarios profesionales 40+ años con fatiga visual = churn silencioso. |
| **IA sin propuesta clara** | Dos proveedores (Groq llama3-8b + Gemini), RAG de academia, pero sin caso de uso "asesino" integrado al flujo de cálculo | O la IA revisa memorias/presupuestos y cita normativa (diferenciador), o es costo sin retorno. |

---

## 5. Brechas comerciales y legales (P1 — nadie las ve hasta que duelen)

1. **Sin modelo de negocio implementado.** No hay planes, suscripciones ni pasarela de pago (ni Flow, ni Khipu, ni Transbank, ni MercadoPago, ni Stripe). No puedes "competir en el mercado" sin poder cobrar.
2. **Sin Términos de Servicio ni Política de Privacidad.** La Ley 21.719 de protección de datos personales (Chile) está en régimen de implementación — multas relevantes. Guardas datos de proyectos de terceros (mandantes, direcciones).
3. **Responsabilidad profesional.** ObraPro genera memorias de cálculo normativas. Si un cálculo erróneo llega a un proyecto real, ¿quién responde? Necesitas disclaimer explícito ("herramienta de apoyo, revisión por profesional responsable"), versión del motor impresa en cada PDF (ya tienes hashes — úsalos en el documento) y seguro/asesoría legal antes de cobrar.
4. **Sin operación.** No hay monitoreo de errores (Sentry o similar), ni analytics de producto, ni canal de soporte, ni status page. "Enterprise" en el nombre exige esto.
5. **Marca y posicionamiento.** El repo aún contiene textos "Estudios MVP" en servicios (`presupuestoService`, tipos) pese a la regla de desarrollo #5. Detalles así se filtran a PDFs de clientes.

---

## 6. Lectura de la competencia chilena (referencial)

- **ONDAC / CChC**: son la *fuente* de precios. No compitas contra ellos: intégralos o diferénciate con flujo (ellos no calculan RIC ni DS66).
- **Notrasnoches (Manager/Presupuestos)**: el estándar de facto en presupuestación chilena. Fortaleza: base de precios + costumbre. Debilidad: UX antigua, sin nube colaborativa moderna, sin memorias normativas. Tu ángulo de ataque natural.
- **Presto/CYPE (España)**: potentes en grandes constructoras, caros y complejos. CYPE sí tiene módulos normativos — tu ventaja es ser chileno-nativo y radicalmente más simple.
- **Procore/Buildertrend/iConstruye**: gestión de obra y abastecimiento, no presupuestos normativos. No son tu pelea inicial.

**Posicionamiento sugerido:** "La única plataforma chilena que entrega la memoria de cálculo (RIC, DS66, RIDAA, OGUC) y el presupuesto NCh 1156 del mismo proyecto, en una tarde." Eso hoy es 80% cierto en tu código — y 0% cierto en el de ellos.

---

## 7. Roadmap priorizado

### Próximos 30 días — "Cerrar la casa" (sin features nuevas)
1. Reglas Firestore para rutas nuevas + tests de rules (P0.1).
2. Validación JWT real en proxy y APIs (P0.2).
3. Decisión Firestore vs Supabase, y limpieza del repo + CI + 5 e2e (P0.4, P0.5).
4. Ocultar módulos "Próximamente" del sidebar; eliminar motores/carpetas duplicadas.
5. Extender la corrección de legibilidad a las páginas restantes.
6. Etiquetar TODOS los precios con fecha de origen + banner "precios referenciales 2024 — actualízalos" + importador XLSX de precios propios.

### 60–120 días — "Beta cerrada vendible"
7. Estrategia de datos de precios resuelta (licencia ONDAC o catálogo propio mantenido) (P0.3).
8. Cuentas multiusuario básicas: invitar a un colega al proyecto (lectura primero).
9. Pasarela de pago chilena (Flow o Transbank) con un único plan simple + ToS/Privacidad redactados por abogado.
10. Sentry + analytics + canal de soporte (aunque sea WhatsApp Business + email).
11. Beta cerrada con 10–20 proyectistas/oficinas reales: medir tiempo-a-primer-presupuesto y tasa de retorno semanal.
12. PDFs con versión de motor + hash de integridad impresos (ya tienes la infraestructura de hashes).

### 120–180 días — "Lanzamiento de nicho"
13. Completar UN módulo "Próximamente" (Programación: el motor Gantt CPM ya existe) — no los cuatro.
14. Vista móvil de lectura (presupuesto + memorias).
15. IA enfocada: revisor normativo que comenta el proyecto citando artículos (usa tu RAG de normativas — es tu mejor carta de IA).
16. Casos de éxito de la beta como material de venta.

---

## 8. Criterios go/no-go para "salir a competir"

Lánzate cuando puedas responder **sí** a todo esto:

- [ ] Un usuario nuevo crea un proyecto, cubica, presupuesta y exporta PDF sin tocar soporte (e2e verificado en CI).
- [ ] Los datos se guardan en la nube de verdad (rules cubren todas las rutas; cero degradación silenciosa).
- [ ] Nadie sin token válido puede usar la app ni gastar tu cuota de IA.
- [ ] Cada precio muestra su fecha de origen y hay un camino para actualizarlo.
- [ ] Puedes cobrar y emitir el comprobante correspondiente.
- [ ] Hay ToS, privacidad y disclaimer de responsabilidad profesional.
- [ ] 10 usuarios beta reales volvieron a usarlo una segunda semana sin que los llamaras.

---

## 9. Cierre

La tesis del producto es correcta y el núcleo técnico —los motores normativos— es de calidad inusual para un MVP. El riesgo no está en el código que escribiste: está en lo que rodea al código (datos vivos, cobro, confianza operacional, foco comercial). Seis meses de disciplina en este roadmap te dejan con un producto de nicho defendible; intentar "competir con los grandes" este mes te dejaría con demos rotas y precios de 2024.

*Análisis generado a partir del código fuente del proyecto. Las referencias de competencia son conocimiento general de mercado y conviene validarlas comercialmente.*
