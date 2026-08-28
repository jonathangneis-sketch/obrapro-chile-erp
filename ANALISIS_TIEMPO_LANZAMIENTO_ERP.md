# Análisis Exhaustivo: Tiempo para Lanzar ObraPro ERP

> **Fecha del análisis:** 28 de agosto de 2026  
> **Producto:** ObraPro Chile — ERP/SaaS para constructoras e ingeniería  
> **Auditoría base:** Documentos de auditoría interna, plan competitivo, go-live audit, y estado de repositorio  
> **Métricas base:** ~96.947 LOC, 478 archivos TS/TSX, 108 páginas dashboard, 22 motores de cálculo, 338 tests

---

## TL;DR — La Respuesta Directa

**Para competir con las grandes (SAP, Oracle, Defontana, Softland, Laudus):**

| Escenario | Tiempo Estimado | Condición |
|---|---|---|
| **Piloto cerrado con oficina técnica** | **30–45 días** | Núcleo normativa→APU→Gantt, seguridad cerrada, cobro simple |
| **Producto mínimo vendable (constructora Pyme)** | **4–6 meses** | + DTE/SII integrado, RRHH completo, soporte humano |
| **ERP completo competitivo** | **18–24 meses** | + Contabilidad madura, integraciones bancarias, escala 1000+ empresas |
| **Igualar a incumbentes maduros** | **3–5 años** | + Ecosistema de partners, marca, soporte 24/7, certificaciones |

**La verdad honesta:** Hoy no compites con las grandes. Tienes un **diferenciador técnico único** (motores normativos chilenos) escondido dentro de un ERP sin terminar. El camino no es "terminar todo" — es **recortar hasta el diferenciador, cerrarlo, cobrarlo, y expandir desde ahí.**

---

## 1. Estado Actual: Radiografía Completa

### 1.1 Scorecard por Dimensión

| Dimensión | Puntaje | Status | Bloqueante |
|---|---|---|---|
| **Arquitectura & Motores** | 70/100 | 🟢 Sólido | No |
| **Producto (funcionalidad)** | 62/100 | 🟡 Parcial | No |
| **Tecnología (stack)** | 66/100 | 🟢 Funcional | No |
| **UX/UI** | 58/100 | 🟡 Inconsistente | No |
| **Escalabilidad** | 55/100 | 🟡 Limitada | Parcial |
| **Operaciones** | 50/100 | 🟡 A medias | Parcial |
| **Cumplimiento Chile** | 47/100 | 🔴 Débil | **Sí** |
| **Seguridad** | 42/100 | 🔴 Crítico | **Sí** |
| **Comercial** | 33/100 | 🔴 Inexistente | **Sí** |
| **Diferenciación competitiva** | 75/100 | 🟢 Fuerte | No |
| **PROMEDIO** | **55,8/100** | 🟠 | — |

### 1.2 Inventario de Módulos (Real, no aspiracional)

| Módulo | Estado Funcional | Completo | Producción Ready |
|---|---|---|---|
| Motores normativos (RIC, RIDAA, OGUC, NCh433, DS66) | ✅ 100% | ✅ Alto | ✅ Sí |
| APU / Presupuestos | ✅ ~90% | 🟡 Alto | 🟡 Casi |
| Gantt / Programación (CPM) | ✅ ~90% | 🟡 Alto | 🟡 Casi |
| Proyectos / Portafolio | ✅ ~85% | 🟡 Medio | 🟡 Parcial |
| RRHH / Asistencia / Liquidaciones | 🟡 ~60% | 🔴 Parcial | 🔴 No |
| Finanzas / F29 / CxC | 🟡 ~50% | 🔴 Parcial | 🔴 No |
| Abastecimiento / Compras | 🟡 ~40% | 🔴 Parcial | 🔴 No |
| Legal / Permisos DOM | 🟡 ~40% | 🔴 Parcial | 🔴 No |
| Reportes / BI | 🟡 ~50% | 🔴 Parcial | 🔴 No |
| Licitaciones / MercadoPúblico | 🟡 ~30% | 🔴 Parcial | 🔴 No |
| CRM | 🟡 ~25% | 🔴 Bajo | 🔴 No |
| Activos / Maquinaria | 🟡 ~25% | 🔴 Bajo | 🔴 No |
| IA / Copiloto | 🔴 Humo (ya honesto) | 🔴 Bajo | 🔴 No |
| Facturación SII (DTE/XML/CAF) | ❌ No existe | ❌ Nulo | ❌ No |
| Pagos / Billing | ❌ No existe | ❌ Nulo | ❌ No |
| Seguridad multi-tenant (rules v2) | 🟡 En repo, no desplegado | 🟡 Medio | 🔴 No |

### 1.3 Deuda Técnica Crítica

| Item | Severidad | Esfuerzo | Bloquea lanzamiento |
|---|---|---|---|
| Hallazgo crítico: `invitaciones` listable por cualquiera | 🔴 Crítica | 2–3 días | **Sí** |
| Rules v2 no desplegadas en producción | 🔴 Crítica | 3–5 días | **Sí** |
| Rate limiter en memoria (no Redis) | 🟠 Alta | 1 día | Parcial |
| Firebase en proyecto dev (`estudios-mvp`) | 🟠 Alta | 2–3 días | **Sí** |
| 108 pantallas — % sin lógica real verificada | 🟠 Alta | 1–2 semanas audit | No |
| RBAC solo en UI, no en reglas Firestore | 🟠 Alta | 1 semana | Parcial |
| Backups Firestore no configurados | 🟡 Media | 1 día | Parcial |
| 129 colores estáticos (no tokens CSS) | 🟡 Media | 3–5 días | No |
| Índices compuestos no verificados | 🟡 Media | 2–3 días | Parcial |

---

## 2. Benchmark Competitivo: Dónde Estás vs. Dónde Deberías Estar

### 2.1 El Mercado Chileno Está Partido en Dos

```
┌─────────────────────────────────────────────────────────────────┐
│  MUNDO A: ERP Administrativo/Financiero                         │
│  ─────────────────────────────────────                          │
│  Laudus, Defontana, Softland, ConstruIT                         │
│                                                                 │
│  ✅ Fortalezas:                                                 │
│     • 20+ años en mercado, miles de clientes                    │
│     • DTE/SII certificado, contabilidad madura                  │
│     • Remuneraciones, estados de pago, multibodega              │
│     • Precio: desde 2 UF/mes + IVA                             │
│                                                                 │
│  ❌ Debilidades:                                                │
│     • CERO ingeniería técnica (no calculan instalaciones)       │
│     • Pensados para contadores, no gerencia                     │
│     • Complejos, pocos reportes de obra                         │
│                                                                 │
├─────────────────────────────────────────────────────────────────┤
│  MUNDO B: Software Técnico de Estudio                           │
│  ─────────────────────────────────                              │
│  Presto, CYPE, ChileCubica, APU Chile                           │
│                                                                 │
│  ✅ Fortalezas:                                                 │
│     • Cubicación, APU, rendimientos                             │
│     • Control de desviaciones                                   │
│     • Generador de precios                                      │
│                                                                 │
│  ❌ Debilidades:                                                │
│     • NO tocan F29, CxC, liquidaciones, RRHH                    │
│     • No conectan con gestión administrativa                    │
│                                                                 │
├─────────────────────────────────────────────────────────────────┤
│  OBRA PRO: El puente que NO EXISTE                             │
│  ─────────────────────────────────                              │
│  Normativa chilena → APU → Presupuesto → Estado de Pago → F29   │
│                                                                 │
│  ✅ Único en el mercado: mismo ingeniero dimensiona RIC/RIDAA   │
│     y arma presupuesto + liquidación sin salir del sistema      │
│                                                                 │
│  ❌ Todavía no cierra el ciclo: falta DTE/SII, cobro, seguridad │
└─────────────────────────────────────────────────────────────────┘
```

### 2.2 Matriz de Brechas Funcionales

| Capacidad | Estándar Mercado | ObraPro Hoy | Brecha | Criticidad |
|---|---|---|---|---|
| DTE/SII certificado | Obligatorio, tiempo real | ❌ No existe | Total | 🔴 Bloqueante |
| Infraestructura productiva | Rate limit, pagos, DB prod | 🟡 A medias | Grande | 🔴 Bloqueante |
| Seguridad multi-tenant | Aislamiento garantizado | 🔴 Hallazgo crítico abierto | Total | 🔴 Bloqueante |
| Cobro/suscripciones | Pasarela + planes | ❌ No existe | Total | 🔴 Bloqueante |
| Motores normativos chilenos | **Nadie lo tiene** | ✅ Sólido | **Ventaja** | 🟢 Diferenciador |
| Cadena presupuesto→facturación | Presente en ERP maduros | 🟡 Recién unificado | Mediana | 🟡 Consolidar |
| Liquidaciones / Previred | Buk, Talana la tienen | 🟡 Parcial | Grande | 🟡 Necesario |
| Movilidad/offline en terreno | Diferenciador 2025-26 | 🟡 Parcial | Mediana | 🟡 Oportunidad |
| BIM ligado a costos | Autodesk lo tiene | 🟡 Parcial | Grande | 🟢 Oportunidad |
| IA real | Laudus, ACC emergiendo | 🔴 Era humo, ahora honesto | Total | 🟡 No prometer |
| Soporte humano local | Clave en Chile | ❌ Inexistente | Total | 🟡 Necesario |
| Madurez/confianza | 20 años los líderes | 🔴 Producto joven | Inevitable | 🟡 Se gana con tiempo |

---

## 3. Estimación de Tiempos por Fase

### 3.1 Metodología de Estimación

Las estimaciones consideran:
- **1 desarrollador senior full-stack** (~40h/semana efectivas)
- **Sin dependencias externas bloqueantes** (tú provees credenciales, firmas, trámites)
- **Incluye desarrollo + testing + despliegue** por fase
- **No incluye:** marketing, ventas, contratación de equipo, trámites legales de empresa

### 3.2 Fase 0 — Honestidad + Seguridad Crítica (Días 1–14)

**Objetivo:** Ningún usuario puede tocar una función que finja hacer algo que no hace. Cerrar brechas de seguridad que rompen multi-tenancy.

| Tarea | Esfuerzo | Dependencia |
|---|---|---|
| Ocultar/marcar "Próximamente" IA, RAG, módulos cascarón | 1 día | Ninguna |
| Advertencias en calculadores gas (Renouard) y térmico (DS15) | 1 día | Ninguna |
| Podar menú: quitar módulos sin función real verificada | 2 días | Ninguna |
| **Cerrar hallazgo crítico `invitaciones`** — server-side lookup + read:false | 2–3 días | Ninguna |
| Endpoint server-side para aceptar/cancelar invitaciones | 1 día | Ninguna |
| Quitar `update: isSignedIn()` de rules | 0,5 día | Ninguna |
| Configurar Upstash Redis (gratis) para rate limiting real | 0,5 día | Crear cuenta |
| Crear proyecto Firebase `obrapro-prod`, migrar config | 1–2 días | Decisión tuya |
| Desplegar rules v2 en producción + verificación | 2–3 días | Proyecto prod |
| **FASE 0 TOTAL** | **~10–14 días** | |

**Resultado:** Producto honesto + seguro para 1 usuario por empresa (piloto cerrado).

### 3.3 Fase 1 — Infraestructura de Producción (Días 15–30)

**Objetivo:** Una constructora real puede registrarse, pagar, y usar sin riesgo.

| Tarea | Esfuerzo | Dependencia |
|---|---|---|
| Configurar variables de entorno en Vercel (prod) | 0,5 día | Cuenta Vercel |
| Crear repo GitHub privado, push historial completo | 0,5 día | Cuenta GitHub |
| Backups automáticos Firestore (Cloud Functions) | 1 día | Ninguna |
| Integrar pasarela de pagos (Flow.cl / Webpay / Stripe) | 3–5 días | Contrato con pasarela |
| Sistema de planes/suscripciones (enforcement) | 2–3 días | Pasarela integrada |
| Entorno de staging separado | 1–2 día | Ninguna |
| CI/CD verificado: build + tests + lint en verde | 1 día | Ninguna |
| **FASE 1 TOTAL** | **~9–13 días** | |

**Resultado:** Infraestructura lista para cobrar y soportar clientes reales.

### 3.4 Fase 2 — DTE/SII (Semanas 5–10)

**Objetivo:** Emitir facturas electrónicas válidas certificadas por el SII.

**Decisión estratégica clave:** No construir emisor DTE desde cero (meses + riesgo regulatorio). Integrar proveedor certificado.

| Opción | Tiempo | Costo | Complejidad |
|---|---|---|---|
| **SimpleAPI / EDICOM / Haulmer** (recomendado) | 5–10 días | Variable | Media |
| LibreDTE (open source, self-hosted) | 2–4 semanas | Infra propia | Alta |
| Construir desde cero | 3–6 meses | Alto | Muy alta |

| Tarea | Esfuerzo |
|---|---|
| Evaluación y contrato con proveedor DTE | 2–3 días (tuyos) |
| Integración API: generar DTE desde factura ObraPro | 3–5 días |
| Manejo de folios/CAF | 1–2 días (proveedor lo abstrae) |
| Firma electrónica avanzada / timbre | 1–2 días |
| Estados de envío SII: aceptado/rechazado/reparos | 2–3 días |
| Bandeja de entrada DTE (compras) — opcional v1 | 3–5 días |
| **FASE 2 TOTAL (con proveedor)** | **~12–20 días** |

**Resultado:** ERP con facturación electrónica legal en Chile. Mesa de entrada al mercado.

### 3.5 Fase 3 — Consolidar Núcleo RRHH + Finanzas (Semanas 8–16)

**Objetivo:** Que una constructora pueda migrar desde Excel/Defontana para el core operativo.

| Módulo | Tareas | Esfuerzo |
|---|---|---|
| **RRHH** | Liquidaciones completas (emitir, PDF, firma) | 5–7 días |
| | Previred: upload automático o generación archivo | 3–5 días |
| | Vacaciones, tratos, contratos end-to-end | 3–5 días |
| | Portal trabajador: firma electrónica PIN lista, conectar resto | 3–5 días |
| **Finanzas** | Cuentas por pagar/cobrar con DTE real | 3–5 días |
| | Conciliación bancaria (import CSV) | 2–3 días |
| | Estados de pago integrados a facturación | 2–3 días |
| | F29 con exportación usable | 2–3 días |
| **Abastecimiento** | Órdenes de compra conectadas a presupuesto | 3–5 días |
| | Proveedores, cotizaciones, aprobaciones | 3–5 días |
| | Guías de despacho | 2–3 días |
| **FASE 3 TOTAL** | | **~31–49 días** |

**Resultado:** ERP operativo completo para constructora pyme chilena.

### 3.6 Fase 4 — Diferenciación Competitiva (Semanas 17–32)

**Objetivo:** Construir ventajas que Laudus/Defontana NO pueden copiar rápido.

| Iniciativa | Esfuerzo | Impacto |
|---|---|---|
| **Movilidad/offline en terreno** — PWA + sync | 3–4 semanas | 🔥 Diferenciador fuerte |
| **BIM ligado a costos/cronograma** — IFC viewer + APU | 4–6 semanas | 🔥 Solo Autodesk juega |
| **IA real acotada** — Detección desviación presupuesto vs. avance | 2–3 semanas | 🟡 Laudus ya mete IA |
| **Motor de alertas automatizado** (Cloud Functions + email) | 1–2 semanas | 🟡 Mejora operación |
| **Reportes ejecutivos avanzados** | 2–3 semanas | 🟡 Estándar mercado |
| **FASE 4 TOTAL** | | **~12–18 semanas** |

**Resultado:** Producto diferenciado y defensible en el mercado chileno.

### 3.7 Fase 5 — Escalabilidad + Pulido (Semanas 33–52)

| Tarea | Esfuerzo |
|---|---|
| Migrar 129 colores estáticos a tokens CSS (design system) | 1 semana |
| Cobertura E2E de flujos críticos | 2–3 semanas |
| Pentest externo + hardening seguridad | 1–2 semanas |
| Capa de agregación analítica (BigQuery / Functions) | 2–3 semanas |
| Optimización Firestore (índices, paginación, caché) | 1–2 semanas |
| Multi-org switching (usuario en múltiples empresas) | 1–2 semanas |
| Telemetría de producto (métricas de uso, churn) | 1 semana |
| **FASE 5 TOTAL** | **~9–14 semanas** |

---

## 4. Línea de Tiempo Consolidada

```
MES 1 (30 días)          MES 2-3 (60 días)        MES 4-6 (90 días)
├─ Fase 0: Seguridad     ├─ Fase 1: Infra         ├─ Fase 2: DTE/SII
│  ├─ Cerrar invitaciones│  ├─ GitHub + Vercel    │  ├─ Integrar proveedor
│  ├─ Rules v2 prod      │  ├─ Backups            │  ├─ Emitir facturas válidas
│  ├─ Podar UI falsa     │  ├─ Pasarela pagos     │  ├─ Bandeja entrada
│  ├─ Redis rate limit   │  ├─ Staging            │  └─ F29 exportable
│  └─ Honestidad total   │  └─ CI/CD verde        │
                         │                        │
                         └─ Fase 3: Core RRHH ────┤
                            ├─ Liquidaciones      │
                            ├─ Previred auto      │
                            ├─ Portal firma       │
                            ├─ CxP/CxC con DTE    │
                            └─ Órdenes de compra  │

MES 7-9 (90 días)        MES 10-12 (90 días)      MES 13-18 (180 días)
├─ Fase 4: Diferencia    ├─ Fase 5: Escala        ├─ Expansión competitiva
│  ├─ PWA offline        │  ├─ Design system       │  ├─ Contabilidad madura
│  ├─ BIM viewer         │  ├─ E2E coverage        │  ├─ RRHH completo (Buk-level)
│  ├─ IA desviaciones    │  ├─ Pentest externo     │  ├─ Integraciones bancarias
│  ├─ Alertas automáticas│  ├─ BigQuery analytics  │  ├+ Multi-empresa
│  └─ Reportes exec      │  ├─ Firestore optimize  │  ├─ API pública
│                        │  └─ Telemetría          │  └─ Partners/contadores
│
🎯 PILOTO PAGANDO        🎯 PRODUCTO VENDABLE      🎯 ERP COMPLETO
   (oficina técnica)        (constructora pyme)       (competitivo)
```

---

## 5. Riesgos que Alargan el Cronograma

| Riesgo | Probabilidad | Impacto en tiempo | Mitigación |
|---|---|---|---|
| Trámites externos (SII, banco, pasarela) se demoran | Alta | +2–4 semanas | Empezar YA, en paralelo a Fase 0 |
| Firebase/Firestore costos se disparan al escalar | Media | +1–2 semanas redesign | Monitor desde día 1, capa de agregación |
| Normativa chilena cambia (RIC, DS66, etc.) | Media | +1–2 semanas/motor | Abrir canal con Colegio de Ingenieros |
| Un solo desarrollador (bus factor 1) | Alta | Incalculable | Documentar obsessivamente, contratar #2 |
| Falsa amplitud: 108 pantallas, muchas vacías | Alta | -1 mes si no se poda | Auditar y podar en Fase 0 |
| Competidor copia motores normativos | Baja | Largo plazo | Velocidad de ejecución + marca |
| Ley de protección datos (Chile) — formalidades | Media | +1 semana | DPA ya existe, mantener al día |

---

## 6. Comparativa: ObraPro vs. Competidores (Timeline)

| Hito | Laudus (hoy) | Defontana (hoy) | ObraPro (meta 12 meses) | ObraPro (meta 24 meses) |
|---|---|---|---|---|
| Contabilidad chilena | ✅ Excelente | ✅ Excelente | 🟡 Básica | 🟢 Completa |
| DTE/SII | ✅ Certificado | ✅ Certificado | 🟢 Integrado | 🟢 Certificado |
| Remuneraciones | ✅ Completo | ✅ Completo | 🟡 Básico | 🟢 Completo |
| APU / Presupuestos | ❌ No tiene | ❌ No tiene | 🟢 Sólido | 🟢 Excelente |
| Motores normativos (RIC/RIDAA) | ❌ No tiene | ❌ No tiene | 🟢 Único | 🟢 Único |
| BIM / 3D | ❌ No tiene | ❌ No tiene | 🟡 Viewer | 🟢 Integrado |
| Movilidad obra | 🟡 Básico | 🟡 Básico | 🟢 PWA offline | 🟢 Nativa |
| Precio | 2 UF/mes | Similar | **1–2 UF/mes** | 2–4 UF/mes |
| Años en mercado | 20+ | 15+ | 1 | 2 |

**Conclusión:** En 12 meses compites en un nicho (constructora técnica pyme) donde eres **el único** que une normativa + gestión. En 24 meses puedes competir frontalmente en más segmentos.

---

## 7. Recomendación Estratégica: Los Próximos 30 Días

### Semana 1–2: Fase 0 (Seguridad + Honestidad)
1. **Hoy:** Cerrar `invitaciones` crítico. 2–3 días.
2. **Día 3:** Podar UI falsa. Quitar todo lo que no funciona.
3. **Día 5:** Desplegar rules v2 en proyecto Firebase prod.
4. **Día 7:** Configurar Upstash Redis, variables Vercel, GitHub remote.

### Semana 3–4: Fase 1 (Infra + Cobro)
5. **Día 10:** Abrir cuenta/caso con Flow.cl / Webpay / Stripe.
6. **Día 14:** Integrar pasarela de pagos + sistema de planes.
7. **Día 18:** Backups Firestore + entorno staging.
8. **Día 21:** CI verde, build limpio, tests pasando.

### Paralelo (tus trámites):
- **Ya:** Crear empresa formal si no existe.
- **Ya:** Cuenta bancaria empresa para recibir pagos.
- **Ya:** Evaluar proveedores DTE (SimpleAPI, EDICOM).
- **Ya:** Definir pricing: sugerencia UF 1,5–2/mes para oficina técnica; UF 3–5/mes para constructora.

---

## 8. Veredicto Final

| Pregunta | Respuesta |
|---|---|
| **¿Cuánto para lanzar un piloto cerrado?** | **30–45 días** (núcleo técnico + seguridad + cobro) |
| **¿Cuánto para primer cliente pagando?** | **60–90 días** (si el piloto valida) |
| **¿Cuánto para competir con Defontana/Laudus?** | **No compitas de frente.** Domina el nicho técnico en 6 meses. Expande en 18–24 meses. |
| **¿Cuál es el cuello de botella?** | **No es ingeniería — es trámites (SII, banco, pagos) + decisión de foco.** |
| **¿El activo más valioso?** | **Los 22 motores normativos testeados.** Nadie puede construirlos en menos de 2 años. Protégelos y monetízalos primero. |

> **Una frase para recordar:** Tienes el motor más difícil de construir ya hecho y bien hecho. Lo que falta no es ingeniería de cálculo — es la capa de producto confiable alrededor (DTE, infra, honestidad de features) y elegir bien dónde NO competir. Recorta hasta el diferenciador, ciérralo en seguridad, ponle un botón de pago, y consigue UN cliente que pague. Todo lo demás es ruido hasta que eso ocurra.
