# 12 INTEGRATION MAP

Estado actual de las integraciones externas de OBRAPro.

## 1. Mercado Público (Licitaciones)
- **Implementación:** `mercadoPublicoService.ts`
- **Estado:** 🟠 PARTIAL
- **Descripción:** El sistema se conecta a `https://api.mercadopublico.cl` mediante el `MERCADO_PUBLICO_TICKET`. Descarga la lista diaria de licitaciones, pero la extracción profunda (leer PDFs, resoluciones) es un MOCK que requiere ser reemplazado por un web scraper real (Puppeteer).

## 2. Previred (RRHH)
- **Implementación:** `PreviredService.ts`
- **Estado:** 🟡 FUNCTIONAL / BETA
- **Descripción:** Módulo altamente normativo para calcular la estructura de descuentos previsionales e imposiciones laborales.

## 3. Facturación y SII
- **Implementación:** `facturaToF29.ts` (en `domain/finanzas`)
- **Estado:** ⚪ MOCK / PARTIAL
- **Descripción:** Existen los conectores lógicos para traducir facturas de venta y compra al formato del F29 del SII, pero no se ha detectado en el código base una integración directa de DTE (Facturación Electrónica en vivo) con el servicio del SII (como LibreDTE o Haulmer).

## 4. Single Sign-On (SSO)
- **Implementación:** `ssoService.ts` / `Firebase Auth`
- **Estado:** 🟢 PRODUCTION READY
- **Descripción:** Manejo total de identidades con integraciones a nivel de plataforma de Google, aislando la seguridad.
