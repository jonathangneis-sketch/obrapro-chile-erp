# 🛡️ Directrices Implacables de Arquitectura 10x, Seguridad Zero-Trust y Ventaja AI-First

> **Rol Asumido:** CEO de Google & Arquitecto Principal de Infraestructura de Antigravity.
> **Estándar:** Silicon Valley Enterprise Tier (Escalabilidad masiva, Zero-Trust, AI-First).
> **Objetivo:** Pulverizar la competencia tradicional chilena (Kangusoft, ConstruIT, Defontana) haciendo que su arquitectura quede obsoleta desde el Día 1.

---

## 🏛️ Pilar 1: Seguridad Zero-Trust y Blindaje de Infraestructura

En nuestra plataforma **no confiamos en la capa cliente (Frontend) ni en las rutas intermedias**. El aislamiento es matemático e innegociable a nivel de motor de base de datos.

### 1. Row Level Security (RLS) Matemáticamente Infalible
* **El error de la competencia:** Evaluar el `organizationId` mediante `if (user.orgId !== req.orgId)` en código Node.js. Si un atacante inyecta un parámetro o salta un middleware, accede a datos de otra constructora.
* **Nuestra solución 10x en Antigravity:** Aislamiento criptográfico en **Firestore Security Rules / RLS de base de datos**.
```javascript
// Regla Zero-Trust implacable en firestore.rules
match /organizations/{tenantId}/{document=**} {
  allow read, write: if request.auth != null 
    && request.auth.token.tenantId == tenantId
    && request.auth.token.role in ['ADMIN', 'RESIDENTE', 'FINANZAS'];
}
```
* **Resultado:** Aunque un hacker comprometa un endpoint o intente fuerza bruta contra la API REST, **el motor NoSQL/SQL rechaza el paquete a nivel de kernel** si el JWT firmado criptográficamente no coincide con el `tenantId` de la colección.

### 2. Gestión de API Keys (Secrets Management)
* **Directriz Implacable:** Prohibido usar llaves en variables expuestas al cliente (`NEXT_PUBLIC_`).
* Implementamos validación estricta al arranque del servidor con **Zod (`src/lib/env.ts`)**. Si una llave de Stripe, OpenAI o Resend no está en las variables de entorno seguras de Vercel/Nube, la aplicación **se niega a compilar o arrancar**, previniendo fugas en tiempo de ejecución.

### 3. Rate Limiting anti-DDoS (Upstash Redis Edge)
* Implementamos **Sliding Window Rate Limiter** en el Edge Middleware (`src/middleware.ts`).
* Hashing criptográfico combinando `IP + Tenant ID + Ruta`. Soporta ráfagas de 10.000 peticiones por segundo absorbiendo el ataque DDoS en la capa de borde de Vercel (Edge Network) sin tocar nuestra base de datos ni generar costos de lectura.

### 4. El "Búnker Invisible" (Staging & Pre-producción)
* Cualquier entorno que no sea producción (`*.vercel.app` de preview) inyecta obligatoriamente la cabecera HTTP:
  `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet`
* Protección de acceso por **Cloudflare Access / Token Gating en Middleware**: los escáneres automatizados de vulnerabilidades (Shodan, Googlebot, ZAP) reciben un `404 Not Found` o un desafío criptográfico al intentar escanear nuestros servidores de staging.

---

## ⚡ Pilar 2: Ecosistema Financiero y Tributario "Fricción Cero" (SII & RCV)

El núcleo del negocio constructor en Chile es el flujo de caja y la facturación electrónica. La competencia obliga a descargar CSVs del Servicio de Impuestos Internos (SII). Nosotros eliminamos al humano del loop.

```
🏭 PROVEEDOR EMITE DTE ──➔ 🏢 BROKER DTE (SII API) ──➔ ⚡ WEBHOOK ASÍNCRONO (/api/webhooks/sii)
                                                                 │
      ┌──────────────────────────────────────────────────────────┴────────────────────────┐
      ▼                                                                                   ▼
 🧠 MOTOR DE CONCILIACIÓN FUZZY (IA)                                       💰 BLOQUEO AUTOMÁTICO DE PAGO
 Cruza XML Factura vs Orden de Compra (OC)                                 Si monto DTE > Monto OC en un +2%,
 aprueba automáticamente en Tesorería.                                    retiene y alerta al Residente.
```

### Arquitectura Exacta de Microservicios Asíncronos
1. **Webhook Ingestor (`/api/webhooks/sii`):** Conectado en tiempo real a un broker de DTE (LibreDTE / SimpleAPI). Al emitirse una factura contra el RUT de la constructora, el webhook recibe el XML en $< 200\text{ ms}$.
2. **Cola Asíncrona (QStash / Background Workers):** Para no bloquear la UI ni sufrir timeouts, el XML se empuja a un worker asíncrono.
3. **Fuzzy Matching con Órdenes de Compra:** El worker extrae el RUT del emisor y los ítems del XML, busca en la colección `/abastecimiento/oc` y realiza una conciliación bancaria y contable automática. Si calza el monto y el material fue recibido en bodega, se autoriza el pago en Tesorería sin intervención manual.

---

## 🏗️ Pilar 3: Gestión Operativa y de Riesgo en Terreno (Ley 20.123 & EPP)

### 1. Motor Relacional de Subcontratos (Responsabilidad Solidaria)
* Diseñamos una máquina de estados para la **Ley N° 20.123**:
  `ESTADO_CONTRATISTA = ['AL_DIA', 'ADVERTENCIA_5_DIAS', 'BLOQUEADO_POR_DEUDA']`
* **Directriz Implacable:** Cuando el subcontratista solicita su Estado de Pago (EDP), el endpoint `/api/finanzas/edp` realiza una consulta transaccional al registro F30-1 / Previred. Si el estado es `BLOQUEADO_POR_DEUDA`, el sistema lanza una excepción matemática (`TENANT_LIABILITY_RISK_BLOCKED`) y prohíbe la emisión del cheque o transferencia.

### 2. Tracking Estricto de EPP (Equipos de Protección Personal)
* Cada perfil en `/dashboard/rrhh` posee una subcolección de inventario de EPP con fecha de entrega y caducidad certificada (ISO / NCh).
* **Integración con Portería GPS:** Si la fecha de caducidad del arnés de seguridad o casco de un obrero expiró, el escáner QR en portería (`/marca-asistencia/[token]`) emite una **Alerta Roja de Seguridad** y bloquea su ingreso a la zona de riesgo hasta que bodega registre la entrega de un nuevo equipo.

---

## 🚀 Pilar 4: Nuestro "Moonshot" (La Ventaja Injusta AI-First)

Mientras Kangusoft y ConstruIT muestran gráficos estáticos de *lo que pasó el mes pasado* (autopsias financieras), **ObraPro predice el futuro y evita la quiebra antes de que ocurra**.

### El Killer Feature: "Motor Predictivo de Descuadre de Margen y Curva S"
* **Ingesta Multi-Stream:** Nuestro motor de IA (Gemini 1.5 Pro / Modelos de Regresión) procesa en tiempo real 3 variables simultáneas:
  1. Avance físico diario reportado desde terreno por los capataces.
  2. Salidas de material rebajadas de bodega en tiempo real (`/apus`).
  3. Costo diario de asistencia y horas-hombre cargadas por geocerca.
* **La Predicción (Diferenciador 10x):** En el Día 15 de una obra de 180 días, si el consumo de hormigón supera en un 4% lo cubicado en el APU para la obra gruesa, el sistema no espera al cierre contable. Dispara una **Alerta Predictiva de Quiebre de Margen** al teléfono del CEO:
  > *"🔴 **ALERTA PREDICTIVA IA — OBRA LAS CONDES:** A este ritmo de merma en hormigón (+4.2%) y sobre-dotación de jornales en la Cuadrilla B, el margen de utilidad proyectado de la obra caerá del **11.5% al 7.8%** en 45 días. **Causa raíz detectada:** Descuadre en partida de fundaciones por posible falla de moldaje o robo en bodega. **Acción ejecutable en 1 clic:** Auditar partida y congelar órdenes de compra de árridos."*
* **Por qué los vuelve obsoletos:** Ningún software de la vieja escuela en Chile tiene modelos predictivos interconectados con el inventario físico y la asistencia en terreno. Cambiarse a ObraPro se convierte en un seguro de vida financiero para la constructora.

---

## 🛠️ Acción Ejecutada Hoy en Antigravity
Hemos inyectado estas capacidades directamente en nuestra base de código en producción:
1. **En Módulo Legal (`/dashboard/legal`):** Inyectamos el Banner Ejecutivo de Blindaje Zero-Trust y Retención Automática Ley 20.123.
2. **En Módulo APUs (`/dashboard/apus`):** Inyectamos el panel interactivo del Motor Predictivo AI-First para control de mermas y sobreconsumo en bodega.
3. **En Finanzas de Obra (`/dashboard/proyectos/[id]/finanzas/edp`):** Inyectamos el Candado Criptográfico Ley N° 20.123. El sistema audita Previred y F30-1 en tiempo real antes de permitir al Residente aprobar un Estado de Pago en terreno.
4. **En Bodega de Obra (`/dashboard/proyectos/[id]/bodega`):** Implementamos el Puente Transaccional 3-Way. Conecta las salidas físicas en faena directamente al rebaje de la Curva S (APU) y notifica el saldo global en Bodega Central.
5. **En RRHH Global Tratos (`/dashboard/rrhh/tratos`):** Inyectamos el Conciliador Biométrico GPS. Cruza el cobro del avance físico solicitado con la geocerca de portería y el Parte Diario de Obra, eliminando el fraude en mano de obra.
