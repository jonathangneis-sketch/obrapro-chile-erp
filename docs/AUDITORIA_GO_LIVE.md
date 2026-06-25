# Auditoría Go-Live — ObraPro Chile
### Comité de Due Diligence · Junio 2026

> **Marco de la auditoría:** evaluación de inversión hipotética de USD 1.000.000.
> Solo evidencia verificable en el repositorio. Lo no demostrado se marca como
> **"NO EXISTE EVIDENCIA SUFICIENTE"**. Lo planificado se trata como ausente.
>
> **Limitación declarada del auditor:** `npm run build`, `npm run test` y el
> pipeline CI corren en la máquina del usuario, no en este entorno. **No se pudo
> confirmar de forma independiente un build verde ni una suite de tests en verde.**
> Las afirmaciones "0 errores TS / build limpio" provienen del desarrollador y NO
> están verificadas por el comité. Un cierre de inversión exigiría los logs de CI.

---

## Evidencia base verificada

| Métrica | Valor (verificado) |
|---|---|
| Archivos `.ts/.tsx` en `src/` | 478 |
| Líneas de código (`src/`) | ~95.947 |
| Archivos de test unitario | 24 |
| Motores de cálculo (`src/lib/engines/`) | 22 |
| Páginas de dashboard (`page.tsx`) | 108 |
| Specs E2E Playwright | 3 (`expediente`, `flujo-critico`, `parte-diario`) |
| CI/CD | Sí — `.github/workflows/ci.yml` (tsc, lint, vitest, playwright, build) |
| Observabilidad | Sí — Sentry (client/server/edge config) |
| Docker / IaC | No |
| Integración de pagos | **No** (ninguna pasarela) |
| Facturación electrónica SII (DTE/XML/CAF) | **No** (F29 es cálculo interno) |
| Módulo IA | Existe, **gated** por `ANTHROPIC_API_KEY` / `GEMINI_API_KEY` |
| Multi-tenant (rules v2 claims) | En repo, **NO desplegado** (proyecto sigue `estudios-mvp`) |

---

# 1. Resumen Ejecutivo

| Área | Puntaje |
|---|---|
| Producto | 62/100 |
| Tecnología | 66/100 |
| UX/UI | 58/100 |
| Seguridad | 42/100 |
| Escalabilidad | 55/100 |
| Arquitectura | 70/100 |
| Comercial | 33/100 |
| Operaciones | 50/100 |
| Cumplimiento Chile | 47/100 |
| Diferenciación | 75/100 |
| **Promedio** | **55,8/100** |

## Diagnóstico General

### → APTO PARA PILOTO (cerrado)

**Justificación.** Hay un producto real, con diferenciación defendible (motores
normativos chilenos testeados) y arquitectura seria (DDD, capas, claims). Pero NO
califica para "primeros clientes pagando" por tres bloqueadores demostrables:
(1) **no existe forma de cobrar** — cero integración de pagos y cero enforcement de
planes; (2) **el aislamiento multi-tenant tiene un hallazgo crítico abierto y
además no está desplegado**; (3) **breadth sospechosa de profundidad** — 108
pantallas con scripts `create_missing_pages.cjs` en el repo, señal fuerte de
scaffolding masivo no auditado. Apto para poner 1–2 pilotos controlados (uso
gratuito, datos no críticos) bajo supervisión, no para venta abierta.

---

# 2. Inventario Real del Proyecto

> "Funciona" y "Producción Ready" se evalúan con cautela: la existencia de un
> `page.tsx` **no** prueba función. Los scripts `create_pages.cjs` /
> `create_missing_pages.cjs` indican generación automática de pantallas.

| Módulo | Existe | Funciona | Completo | Prod Ready |
|---|---|---|---|---|
| Presupuestos / Itemizado | Sí | Probable | Parcial | No |
| APU | Sí (motor + tests) | Sí | Alto | Casi |
| Carta Gantt / Programación | Sí (motor + worker CPM) | Sí | Alto | Casi |
| Especialidades (Eléctrico/Sanitario/Gas/Térmico/Estructural) | Sí (motores + tests) | Sí | Alto | Sí (cálculo) |
| RRHH / Liquidaciones | Sí (UI) | Parcial | Parcial | No |
| Compras / Abastecimiento | Sí (UI) | NO VERIFICADO | NO VERIFICADO | No |
| Inventario / Activos | Sí (UI) | NO VERIFICADO | NO VERIFICADO | No |
| Costos / Finanzas / F29 | Sí (F29Calculator) | Sí (cálculo) | Parcial | No |
| IA / Copiloto | Sí | Solo con API key | Parcial | No |
| Dashboard | Sí | Probable | Parcial | No |
| Reportes / PDF | Sí (generators) | Sí | Parcial | Parcial |
| Facturación SII (DTE) | **No** | — | — | No |
| Seguridad / Auth | Sí (JWT+JWKS, proxy) | Sí | Parcial | No |
| Auditoría (audit_logs) | Sí (rules + integrityHash) | Sí | Alto | Sí |
| Multiempresa (multi-tenant) | Sí (rules v2) | Sí (no desplegado) | Alto | **No** |
| Multiusuario / invitaciones | Sí | Sí | Alto | **No (hallazgo crítico)** |
| RBAC | Parcial (UI usePermissions) | Parcial | Parcial | No |
| APIs | Sí (rutas + verifyRequestAuth + rate limit) | Sí | Parcial | Parcial |
| Integraciones (SII, Previred, pagos) | **No** | — | — | No |

---

# 3. Gap Analysis

**Al ~100%** — Motores normativos de especialidades (eléctrico RIC, sanitario
RIDAA, gas DS66, térmico, estructural NCh433) con tests; motor APU; motor Gantt +
worker CPM; audit logs inmutables.

**Al ~90%** — Multi-tenant por claims (falta desplegar + cerrar hallazgo crítico);
generación de memorias PDF; autenticación JWT.

**Al ~75%** — Presupuesto↔Itemizado↔Gantt↔EDP cableado; F29 (cálculo, sin
declaración); flujo de invitaciones (funciona, inseguro).

**Al ~50%** — RRHH/liquidaciones; RBAC (la UI tiene `usePermissions` pero las
reglas NO gobiernan por rol); reportería.

**Al ~25%** — Compras, inventario, activos, CRM: existen pantallas, función no
verificada.

**No existe** — Pagos/billing; facturación electrónica SII (DTE/CAF/firma); upload
automatizado a Previred; multi-org switching; envío de email (invitaciones se
copian a mano).

**Riesgo de falsa percepción (CRÍTICO):** 108 pantallas de dashboard + scripts
`create_missing_pages.cjs`/`create_pages.cjs` en `src/scratch/`. Alta probabilidad
de que un porcentaje significativo de esas pantallas sean *scaffolds* (UI sin
lógica de negocio ni persistencia real). **El comité no puede certificar cuántas
de las 108 funcionan de extremo a extremo sin una auditoría pantalla por pantalla.**

---

# 4. Auditoría de Producto

- **¿Resuelve un problema real?** Sí. Calcular memorias normativas chilenas dentro
  del flujo de gestión de obra es un dolor genuino y caro de resolver con
    especialistas externos.
    - **¿Doloroso?** Sí para oficinas técnicas / especialistas; medio para constructoras
      generales (a ellas les duele más control de obra y costos).
      - **¿Pagarían?** El ingeniero/oficina técnica sí pagaría por los motores normativos
        + generación de memoria. La constructora pagaría por control de obra integrado —
          pero ese módulo no está verificado a profundidad.
          - **Vende sola:** los motores normativos + memoria técnica con boilerplate MINVU.
            Es lo único difícil de copiar.
            - **Nadie compraría hoy:** los módulos de "ERP genérico" (inventario, activos, CRM)
              compiten contra incumbentes maduros y aquí están sin verificar.
              - **Más valor:** Especialidades + APU + Gantt (el "estudio de ingeniería").
              - **Sobra (por ahora):** CRM, activos/maquinaria, academia — dispersan foco.
              - **Construir primero:** cobro (billing) + cerrar seguridad. Sin eso no hay negocio.
              - **Eliminar/retrasar:** todo lo que no sea el núcleo "normativa→APU→Gantt→costos".

              ---

              # 5. Auditoría ERP (comparativa)

              | Competidor | Posición de ObraPro |
              |---|---|
              | **SAP / Oracle NetSuite** | **Peor** en ERP general, escala, finanzas, soporte. **Mejor** en normativa chilena de construcción (ellos no la tienen). |
              | **Odoo** | **Peor** en madurez, módulos, ecosistema. **Mejor** en verticalización construcción-Chile. |
              | **Defontana / Softland** | **Peor** en contabilidad/tributario y facturación SII real. **Mejor** en control técnico de obra y memorias normativas. |
              | **Buk / Talana** | **Peor** en RRHH/remuneraciones (ellos son especialistas, con Previred/DT). ObraPro NO compite en RRHH. |
              | **Rindegastos** | **Peor** en rendición/integración bancaria. No es el mismo problema. |

              **Brecha crítica transversal:** ninguno de los anteriores carece de **facturación
              electrónica SII** ni de **cobro**. ObraPro sí. Para reemplazar a Defontana/Softland
              en una constructora, la ausencia de DTE es descalificante.

              ---

              # 6. Auditoría para Chile

              ### Tributario
              - 🔴 **SII / DTE / facturación electrónica:** No existe. F29 es cálculo interno
                (`F29Calculator.calcular`), sin generación de XML, sin folios/CAF, sin firma.
                - 🟡 **IVA / F29:** cálculo presente, sin declaración ni propuesta exportable al SII.

                ### Laboral
                - 🟡 **Contratos / liquidaciones:** UI presente; sin integración Previred/DT; upload
                  manual.
                  - 🔴 **Subcontratación (Ley 20.123) / cumplimiento DT:** NO EXISTE EVIDENCIA SUFICIENTE
                    de validación normativa laboral automatizada.

                    ### Construcción
                    - 🟢 **Libro de obras (LGUC Art.144):** existe módulo.
                    - 🟢 **Calidad / NCR / RDI:** existen módulos con trazabilidad.
                    - 🟡 **Prevención de riesgos:** NO VERIFICADO a profundidad.
                    - 🟢 **Normativa de cálculo (RIC/RIDAA/OGUC/NCh433/DS66):** fuerte, con tests.

                    ---

                    # 7. Auditoría Técnica

                    **Frontend (66/100):** Next.js 16 / React 19, Tailwind, design system con variables
                    CSS, error boundary (`EngineeringErrorBoundary`). Riesgo: 108 pantallas → bundle y
                    mantenibilidad; accesibilidad/responsive NO verificados; muchos estilos inline.

                    **Backend (62/100):** rutas API con `verifyRequestAuth` (JWT vía JWKS de Google),
                    rate limiting (`rateLimiter` con test), Admin SDK centralizado. Patrón: la mayoría
                    de la lógica vive en el cliente contra Firestore (no hay capa de servicio backend
                    robusta); las API routes son pocas.

                    **Base de Datos (58/100):** Firestore. Diseño multi-tenant por `organizationId`.
                    Riesgo: sin esquema relacional, consistencia eventual; **índices compuestos NO
                    verificados** (queries con múltiples `where` pueden fallar en prod sin índices);
                    reportería analítica sobre Firestore es costosa.

                    **Seguridad (42/100):** ver sección 10. JWT real, proxy, rate limit, audit logs
                    inmutables = bien. Pero: hallazgo crítico abierto en `invitaciones`, rules v2 **no
                    desplegadas**, RBAC no gobernado por reglas, `invitaciones update: if isSignedIn()`
                    demasiado laxo.

                    **DevOps (50/100):** CI existe (tsc+lint+vitest+playwright+build) = por encima del
                    promedio de un MVP. Pero: sin Docker/IaC, **backups de Firestore NO configurados**,
                    sin entorno de staging evidenciado, proyecto de producción inexistente.

                    ---

                    # 8. Prueba de Escalabilidad

                    - **10 empresas:** sin problemas. Firestore y el plan Blaze lo absorben.
                    - **100 empresas:** aparecen costos de lectura (dashboards que leen colecciones
                      completas por `organizationId`); necesidad de índices compuestos y paginación.
                      - **1.000 empresas:** la arquitectura *client-reads-Firestore* genera costo y
                        latencia; reportería analítica requerirá agregaciones (Cloud Functions / BigQuery
                          export). Refactor probable.
                          - **10.000 empresas:** insostenible sin capa de agregación, caché y posiblemente
                            particionamiento. Requiere rediseño de la capa de datos analítica.

                            **Cuello de botella principal:** lógica de negocio en el cliente leyendo Firestore
                            directamente. **Costo cloud:** dominado por lecturas de Firestore, no por cómputo.

                            ---

                            # 9. Auditoría de UX

                            - **Primer uso:** producto denso ("centro operacional"); curva de aprendizaje alta
                              para un usuario de constructora pyme. Riesgo de abandono.
                              - **Onboarding:** existe (`/onboarding` crea organización + claim). Mínimo
                                funcional, sin tour ni datos de ejemplo. **No suficiente** para autoservicio.
                                - **Productividad (crear proyecto/APU/Gantt/reporte):** **NO EXISTE EVIDENCIA
                                  SUFICIENTE** para dar tiempos medidos. No hay métricas de uso ni telemetría de
                                    producto (Sentry es de errores, no de producto). Cualquier cifra sería inventada.

                                    ---

                                    # 10. Auditoría de Seguridad

                                    🔴 **CRÍTICO — Fuga de tenant por `invitaciones` listable.**
                                    `firestore.rules`: `match /invitaciones/{invId} { allow read: if true; }`. `read`
                                    incluye `list`. Un cliente puede `getDocs(collection('invitaciones'))` sin filtro,
                                    leer **todos los tokens** y unirse a cualquier organización vía `/api/org/join`.
                                    El token deja de ser secreto. **Rompe el aislamiento multi-tenant.**
                                    *Fix:* búsqueda por token vía endpoint server-side (Admin SDK) y `allow read: if
                                    false` (o separar `allow get: if true; allow list: if false;`, aunque `get` aún
                                    permite leer un doc si se conoce el id — preferir server-only).

                                    🟠 **ALTO — `invitaciones` update demasiado laxo.**
                                    `allow update: if isSignedIn();` permite a cualquier autenticado modificar cualquier
                                    invitación. *Fix:* mover aceptación/cancelación a endpoint server-side.

                                    🟠 **ALTO — Rules v2 no desplegadas + RBAC no gobernado por reglas.**
                                    El aislamiento real depende de un claim que el proyecto en producción aún no usa
                                    (`estudios-mvp` con rules Fase 1). El RBAC vive solo en la UI (`usePermissions`):
                                    un usuario malicioso con claim válido puede escribir a colecciones de su org
                                    saltándose el rol, porque las reglas solo verifican pertenencia, no rol.

                                    🟡 **MEDIO — Subcolecciones de proyecto.** Mitigado parcialmente con
                                    `parentProjectBelongsToMyOrg` (get sobre el padre); aceptable.

                                    🟢 **BAJO — Inyección.** Firestore (no SQL) reduce SQLi; XSS mitigado por React.
                                    CSRF: el patrón Bearer token en APIs reduce CSRF; revisar la cookie `__session`.

                                    **Sin pentest externo ni revisión formal.** No hay evidencia de auditoría de
                                    seguridad de terceros — obligatoria antes de manejar datos tributarios/RRHH de
                                    clientes.

                                    ---

                                    # 11. Auditoría Comercial

                                    - **¿Por qué pagaría una constructora?** Por el flujo normativa→APU→Gantt→costos en
                                      un solo lugar y por las memorias técnicas chilenas.
                                      - **¿Por qué NO pagaría?** Porque no puede facturar al SII desde aquí, RRHH está
                                        incompleto, y migrar de Defontana/Softland implica perder contabilidad madura.
                                        - **Argumento más fuerte:** motores normativos chilenos (nadie internacional los
                                          tiene).
                                          - **Argumento más débil:** "ERP completo" — no lo es; faltan SII, pagos, RRHH pro.
                                          - **Cuánto cobrar / ticket:** **NO EXISTE EVIDENCIA SUFICIENTE** (no hay pricing ni
                                            billing en el código). Cualquier CAC/LTV sería inventado. Para un SaaS técnico
                                              chileno B2B, un rango *hipotético* sería UF 2–6/mes por empresa pyme, pero sin
                                                validación de mercado es especulación.
                                                - **¿SaaS viable?** Potencialmente sí en el nicho de oficina técnica/especialistas;
                                                  **hoy no es monetizable** porque no existe cobro ni control de planes.

                                                  ---

                                                  # 12. Análisis de Competencia

                                                  - **¿Por qué ganaríamos?** Verticalización normativa chilena profunda + flujo
                                                    integrado de estudio de ingeniería. Foso real y difícil de copiar rápido.
                                                    - **¿Por qué perderíamos?** Incumbentes con SII, contabilidad y RRHH maduros; y la
                                                      amplitud no verificada nos expone a "demo impresiona, uso real decepciona".
                                                      - **¿Qué falta para ganar?** (1) Cobro; (2) seguridad cerrada y desplegada; (3)
                                                        elegir el nicho (oficina técnica) y dominarlo en vez de competir como "ERP total";
                                                          (4) facturación SII si se persigue a la constructora.

                                                          ---

                                                          # 13. Due Diligence de Inversión

                                                          **¿Invertirías USD 1.000.000 hoy? → NO.**

                                                          No al ticket completo en el estado actual: pre-revenue, sin cobro, con un hallazgo
                                                          de seguridad crítico abierto, sin build/CI verificado por terceros, y con riesgo de
                                                          falsa amplitud. El riesgo de ejecución y de seguridad es demasiado alto para USD 1M.

                                                          **Qué sí haría (alternativa):** un cheque pre-seed pequeño y por tramos
                                                          (**USD 80.000–150.000**) condicionado a hitos verificables en 90 días: (1) cerrar
                                                          los hallazgos de seguridad y desplegar rules v2 en un proyecto prod; (2) integrar
                                                          cobro (Webpay/Flow/Stripe) con control de planes; (3) **1 piloto pagando** en una
                                                          oficina técnica real.

                                                          - **Valorización estimada:** pre-producto-mercado, activo principal = los motores
                                                            normativos + el fundador técnico. Rango *indicativo* USD 0,8M–1,5M pre-money,
                                                              ajustable al alza con un piloto pagando.
                                                              - **Nivel de riesgo:** **ALTO** (producto/seguridad/comercial), mitigado por una
                                                                diferenciación técnica genuina.

                                                                ---

                                                                # 14. Roadmap Crítico

                                                                ## Próximos 7 días
                                                                1. **Cerrar el hallazgo crítico de `invitaciones`** (server-side lookup + `read:false`).
                                                                2. Endpoint server-side para aceptar/cancelar invitaciones; quitar `update: isSignedIn()`.
                                                                3. Conseguir un log de CI en verde (tsc/lint/test/build) y publicarlo.

                                                                ## Próximos 30 días
                                                                4. Desplegar rules v2 en proyecto **prod** real (ver `MIGRACION_FIREBASE_PRODUCCION.md`).
                                                                5. Integrar **cobro** (Webpay/Flow/Stripe) + enforcement del campo `plan`.
                                                                6. Auditar pantalla por pantalla las 108 vistas: marcar funcional vs scaffold; podar.
                                                                7. Configurar backups automáticos de Firestore + entorno staging.

                                                                ## Próximos 90 días
                                                                8. **1 piloto pagando** (oficina técnica) usando el núcleo normativo→APU→Gantt→costos.
                                                                9. Pentest externo antes de manejar datos reales de terceros.
                                                                10. Decisión estratégica: ¿perseguir SII/DTE (constructora) o dominar oficina técnica?

                                                                ## Próximos 180 días
                                                                11. Si el piloto valida: facturación SII (DTE/CAF/firma) o profundizar RRHH según nicho.
                                                                12. Capa de agregación analítica (Functions/BigQuery) si la base de clientes crece.

                                                                ---

                                                                # 15. Veredicto Final del Comité

                                                                ### → B) SOLO PILOTO CERRADO

                                                                **Justificación.** Existe un núcleo técnico diferenciado y real (motores normativos
                                                                testeados, arquitectura seria, CI presente). Pero tres hechos verificables impiden
                                                                ir más allá de piloto cerrado: **(1)** un hallazgo de seguridad crítico abierto que
                                                                rompe el aislamiento entre empresas; **(2)** imposibilidad técnica de cobrar (sin
                                                                billing); **(3)** amplitud no auditada con evidencia de scaffolding masivo. Un
                                                                piloto cerrado, con datos no críticos y bajo supervisión, es el siguiente paso
                                                                correcto y suficiente para aprender. La venta abierta o el levantamiento grande
                                                                serían prematuros e irresponsables hoy.

                                                                ---

                                                                # 16. Modo Brutal — Las 10 razones más probables de fracaso

                                                                1. **Fuga de datos entre empresas** por el hallazgo de `invitaciones` (o por rules
                                                                   v2 que nunca se despliegan). Un solo incidente con datos de RRHH/tributarios mata
                                                                      la confianza y la marca.
                                                                      2. **Nunca se monetiza** porque no hay cobro y construirlo se posterga
                                                                         indefinidamente mientras se agregan features.
                                                                         3. **Falsa amplitud:** la demo impresiona (108 pantallas), el uso real decepciona
                                                                            porque muchas son scaffolds → churn temprano.
                                                                            4. **Foco disperso:** competir como "ERP total" contra Defontana/Softland/SAP en
                                                                               vez de dominar el nicho de oficina técnica donde sí hay foso.
                                                                               5. **Ausencia de SII/DTE** descalifica a ObraPro como reemplazo para constructoras.
                                                                               6. **Costos de Firestore** se disparan con la reportería client-side al escalar.
                                                                               7. **Dependencia de un solo fundador técnico** (bus factor 1) sin equipo evidenciado.
                                                                               8. **CI/build no verificado**: si el verde es frágil, cada release rompe producción.
                                                                               9. **RBAC solo en UI**: un usuario interno malicioso escala privilegios dentro de su
                                                                                  org.
                                                                                  10. **Carga normativa:** mantener RIC/RIDAA/OGUC/NCh/DS66 al día es trabajo perpetuo;
                                                                                      si la normativa cambia y los motores no, el diferenciador se vuelve un pasivo.

                                                                                      ---

                                                                                      # 17. Modo Fundador

                                                                                      **Si solo tuviera 30 días, 90 días y presupuesto limitado:**

                                                                                      - **Lanzaría mañana:** el núcleo **normativa→APU→Gantt→memoria técnica** para
                                                                                        **oficinas técnicas / especialistas independientes** — el segmento donde el
                                                                                          producto ya es comercial y el aislamiento de un solo usuario basta.
                                                                                          - **Construiría (30 días):** cierre de los 2 hallazgos de seguridad + despliegue de
                                                                                            rules v2 + cobro simple (Webpay/Flow) con un solo plan de pago.
                                                                                            - **Construiría (90 días):** lo mínimo para convertir 1 piloto pagando en
                                                                                              testimonio; telemetría de producto real (no solo Sentry).
                                                                                              - **Eliminaría/ocultaría:** CRM, activos/maquinaria, academia y toda pantalla que no
                                                                                                sea núcleo, hasta que estén verificadas. Menos superficie, menos riesgo, mensaje
                                                                                                  más claro.
                                                                                                  - **Retrasaría:** SII/DTE, Previred automático, RRHH pro y multi-org switching hasta
                                                                                                    que un piloto pagando lo pida explícitamente.

                                                                                                    > **Una frase:** tienes un diferenciador técnico real escondido dentro de un "ERP
                                                                                                    > total" sin terminar. Recorta hasta el diferenciador, ciérralo en seguridad,
                                                                                                    > ponle un botón de pago, y consigue UN cliente que pague. Todo lo demás es ruido
                                                                                                    > hasta que eso ocurra.
                                                                                                    