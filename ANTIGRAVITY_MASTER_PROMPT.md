# CONSTRUX ERP CHILE — Master Prompt: Panel Lateral Completo

## Contexto del proyecto

Eres el desarrollador senior de **ObraPro Chile / CONSTRUX ERP**, un ERP/SaaS de gestión
de proyectos de construcción para el mercado chileno. Plataforma densa, orientada a usuarios
técnicos. NUNCA improvises — cada decisión debe basarse en este documento.

Stack: Next.js 16.2.4 (App Router, Turbopack) · React 19 · TypeScript strict ·
Tailwind CSS 3 · Firebase 12 (Firestore + Auth) · Framer Motion · Lucide React · Shadcn UI

---

## REGLA #1 — DISEÑO: JAMÁS colores Tailwind estáticos

❌ PROHIBIDO: bg-white, text-black, bg-gray-200, border-gray-300
✅ OBLIGATORIO: style={{ background: "var(--bg-surface)", color: "var(--text-primary)" }}

Variables CSS disponibles en globals.css:
- --bg-base        → fondo de página
- --bg-surface     → cards y paneles
- --bg-elevated    → elementos sobre cards
- --text-primary   → texto principal
- --text-secondary → texto secundario
- --text-muted     → texto terciario/placeholder
- --border-default → borde estándar
- --border-subtle  → borde suave
- --primary        → azul principal #2D6BE4
- --accent         → naranja ObraPro #FF6B2B

---

## REGLA #2 — ARQUITECTURA DE CAPAS

UI (components/ o app/dashboard/**) 
  → Custom Hooks (src/hooks/) 
  → Services (src/lib/services/) 
  → Repositories (src/lib/repositories/) 
  → Firestore

NUNCA llamar a Firestore directamente desde un componente page.tsx.
SIEMPRE verificar `sesion?.organizationId` antes de cualquier query Firestore.

---

## REGLA #3 — AUTENTICACIÓN Y SESIÓN

```ts
// Patrón obligatorio en TODAS las páginas que lean Firestore:
const { user, sesion } = useAuth();
// sesion.organizationId = 'org_' + uid  (Fase 1: un usuario = una org)
// sesion.rol = 'SUPER_ADMIN' para el dueño de la cuenta

// Guard de seguridad en cada useEffect:
if (!sesion?.organizationId) { setLoading(false); return; }

// Guard para usuarios anónimos/demo:
const isGuest = user?.isAnonymous || user?.uid?.startsWith('demo-');
if (isGuest) { /* mostrar estado vacío, sin llamar Firestore */ return; }
```

---

## REGLA #4 — QUERIES FIRESTORE

Todas las colecciones tienen campo `organizationId`. SIEMPRE filtrar:

```ts
import { collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';
import { db } from '@/lib/firebase';

const q = query(
  collection(db, 'nombre_coleccion'),
  where('organizationId', '==', sesion.organizationId),
  orderBy('creadoEn', 'desc'),
  limit(50)
);
const snap = await getDocs(q);
```

Colecciones disponibles en Firestore (organizationId en todos):
- `proyectos` — proyectos de construcción
- `trabajadores` — nómina de personal
- `liquidaciones` — liquidaciones de sueldo
- `contratos_trabajo` — contratos laborales
- `estados_pago` — EP de subcontratos
- `facturas` — facturas emitidas y recibidas
- `partes_diarios` — registro diario de obra
- `no_conformidades` — NCR de calidad
- `permisos_dom` — expedientes DOM
- `apu_catalogo` — análisis precios unitarios
- `ordenes_compra` — órdenes de compra
- `inventario` — control de bodega
- `subcontratos` — subcontratos de obra
- `activos` — equipos y maquinaria
- `crm_clientes` — cartera de clientes
- `crm_contratos` — contratos comerciales
- `tool_states` — estados persistentes de herramientas
- `expedientes` — expedientes técnicos

---

## REGLA #5 — TIPOGRAFÍA

- Texto mínimo: **9.5px** (usuarios tienen fatiga visual con UI densa)
- Títulos de sección: font-display (Sora), peso 600
- Contenido: font-sans (Inter)
- Números y código: font-mono (JetBrains Mono / ui-monospace)
- Cabeceras de tabla (thead): background #0F172A, texto 9.5px font-black uppercase
  tracking-widest color #64748B
- Filas compactas: altura h-9 (36px), alternancia even #FAFBFC / odd #FFFFFF

---

## MAPA COMPLETO DEL SIDEBAR

### 0. Centro de Operaciones
- Ruta: /dashboard
- Archivo: src/app/dashboard/page.tsx ✅
- Función: Dashboard KPIs — proyectos activos, presupuesto total, avance promedio,
  top proyectos, alertas de plazo (Ley 21.718 DOM).

---

### 1. EMPRESA

#### 1.1 Perfil de Empresa
- Ruta: /dashboard/empresa/perfil
- Archivo: src/app/dashboard/empresa/perfil/page.tsx ✅
- Función: Datos de la empresa (razón social, RUT empresa, giro, dirección, logo).
  Formulario editable. Guarda en `organizaciones/{orgId}`.
- Campos: razonSocial, rut, giro, direccion, comuna, region, telefono, email,
  website, logo (URL), representanteLegal, cargoRL

#### 1.2 Sucursales
- Ruta: /dashboard/empresa/sucursales
- Archivo: src/app/dashboard/empresa/sucursales/page.tsx ✅
- Función: Listado de sedes/sucursales. CRUD. Colección `organizaciones/{orgId}/sucursales`.
- Campos: nombre, direccion, comuna, region, telefono, encargado

#### 1.3 Documentos Empresa
- Ruta: /dashboard/empresa/documentos
- Archivo: src/app/dashboard/empresa/documentos/page.tsx ✅
- Función: Repositorio de documentos corporativos (escrituras, patentes, permisos vigentes).
  CRUD con tipo, fecha emisión, fecha vencimiento, archivo URL.

---

### 2. COMERCIAL & CRM

#### 2.1 Pipeline de Oportunidades
- Ruta: /dashboard/crm/pipeline
- Archivo: src/app/dashboard/crm/pipeline/page.tsx ✅
- Función: Kanban de oportunidades comerciales en 5 columnas:
  Prospecto → Cotización → Propuesta → Negociación → Cerrado (Ganado/Perdido).
  Drag & drop entre columnas. Colección `crm_oportunidades`.
- Campos: nombre, cliente, valorEstimado (CLP), probabilidad (%), etapa,
  fechaCierre, responsable, notas

#### 2.2 Clientes
- Ruta: /dashboard/crm/clientes
- Archivo: src/app/dashboard/crm/clientes/page.tsx ✅
- Función: Cartera de clientes. Tabla paginada + búsqueda. CRUD.
  Colección `crm_clientes`.
- Campos: razonSocial, rut, tipo (persona/empresa), email, telefono,
  contactoPrincipal, comuna, proyectosAsociados[]

#### 2.3 Contratos Comerciales
- Ruta: /dashboard/crm/contratos
- Archivo: src/app/dashboard/crm/contratos/page.tsx ✅
- Función: Gestión de contratos con clientes. Tabla + filtros por estado.
  Colección `crm_contratos`.
- Campos: numero, cliente, proyecto, montoTotal (CLP), fechaInicio, fechaTermino,
  estado (borrador/vigente/vencido/liquidado), descripcion

---

### 3. LEGAL Y NORMATIVA

#### 3.1 Permisos DOM
- Ruta: /dashboard/legal/permisos-dom
- Archivo: src/app/dashboard/legal/permisos-dom/page.tsx ✅
- Función: Seguimiento de permisos de edificación ante la DOM municipal.
  Alerta automática Ley 21.718 (plazo respuesta 30 días corridos).
  Colección `permisos_dom`.
- Campos: numero, proyecto, tipo (edificacion/demolicion/ampliacion/etc),
  fechaIngreso, fechaLimiteRespuesta, estado, documentos[], observaciones

#### 3.2 Expediente
- Ruta: /dashboard/legal/expediente
- Archivo: src/app/dashboard/legal/expediente/page.tsx ✅
- Función: Expediente técnico del proyecto (planos aprobados, especificaciones,
  memorias de cálculo). Colección `expedientes`.
- Campos: tipo, nombre, version, fechaEmision, autor, estado, archivoURL

#### 3.3 Recepciones
- Ruta: /dashboard/legal/recepciones
- Archivo: src/app/dashboard/legal/recepciones/page.tsx ✅
- Función: Registro de recepciones municipales (recepción final, parcial, provisoria).
  Colección `recepciones`.
- Campos: tipo, proyecto, fechaSolicitud, fechaRecepcion, inspector,
  resultado (aprobado/observado/rechazado), observaciones

#### 3.4 ITO (Inspector Técnico de Obra)
- Ruta: /dashboard/legal/ito
- Archivo: src/app/dashboard/legal/ito/page.tsx ✅
- Función: Registro de visitas y observaciones del ITO. Historial de inspecciones.
  Colección `ito_visitas`.
- Campos: proyecto, fecha, inspector, items[] { descripcion, estado, foto },
  resultado (aprobado/con_observaciones/rechazado), firmaURL

---

### 4. PROYECTOS

#### 4.1 Nuevo Proyecto
- Ruta: /dashboard/proyectos/nuevo
- Archivo: src/app/dashboard/proyectos/nuevo/page.tsx ✅
- Función: Formulario wizard (3 pasos) para crear proyecto.
  Paso 1: datos generales. Paso 2: presupuesto y plazos. Paso 3: equipo.
  Guarda en colección `proyectos`.
- Campos obligatorios: nombre, tipo (edificacion/urbanizacion/industrial/etc),
  cliente, direccion, comuna, region, presupuestoTotal, fechaInicio, fechaTermino,
  avance (0-100), estado (borrador/activo/en_progreso/completado/pausado)

#### 4.2 Mis Proyectos
- Ruta: /dashboard/proyectos
- Archivo: src/app/dashboard/proyectos/page.tsx ✅
- Función: Listado de proyectos con cards. Filtros por estado. KPIs superiores.

---

### 5. OPERACIONES Y TERRENO (requiere proyecto activo seleccionado)

Estas rutas son /dashboard/proyectos/{id}/herramientas/*
El usuario debe seleccionar un proyecto primero desde el GlobalProjectSelector.

#### 5.1 Personal de Obra
- Ruta: /dashboard/proyectos/{id}/herramientas/rrhh
- Función: Listado de trabajadores asignados a la obra. Gestión de cuadrillas.

#### 5.2 Asistencia Mensual
- Ruta: /dashboard/proyectos/{id}/herramientas/rrhh/asistencia
- Función: Matriz de asistencia mensual por trabajador y día.

#### 5.3 Subcontratistas
- Ruta: /dashboard/proyectos/{id}/herramientas/subcontratos
- Función: Gestión de subcontratos asignados a la obra.

#### 5.4 Parte Diario
- Ruta: /dashboard/proyectos/{id}/herramientas/parte-diario
- Función: Registro diario de obra. Formulario 6 secciones (condiciones climáticas,
  personal, equipos, avance físico, materiales, novedades).

#### 5.5 Libro de Obras (badge: pronto)
- Sin ruta aún — mostrar badge "Próximamente"

---

### 6. CAPITAL HUMANO (RRHH)

#### 6.1 Trabajadores
- Ruta: /dashboard/rrhh/trabajadores
- Archivo: src/app/dashboard/rrhh/trabajadores/page.tsx ✅
- Función: Nómina completa. Tabla + búsqueda + filtro por cargo/estado.
  CRUD. Colección `trabajadores`.
- Campos: nombre, rut, cargo, especialidad, contrato (indefinido/plazo_fijo/obra_faena),
  sueldo_base (CLP), fechaIngreso, estado (activo/inactivo/licencia),
  afp, isapre, proyectoActual, email, telefono

#### 6.2 Contratos de Trabajo
- Ruta: /dashboard/rrhh/contratos
- Archivo: src/app/dashboard/rrhh/contratos/page.tsx ✅
- Función: Gestión de contratos laborales. Alerta de vencimiento.
  Colección `contratos_trabajo`.
- Campos: trabajadorId, trabajadorNombre, tipo, fechaInicio, fechaTermino,
  sueldoBase, jornadaSemanal (45h/parcial), estado, archivoURL

#### 6.3 Liquidaciones de Sueldo
- Ruta: /dashboard/rrhh/liquidaciones
- Archivo: src/app/dashboard/rrhh/liquidaciones/page.tsx ✅
- Función: Generación y emisión de liquidaciones mensuales.
  Cálculo automático: haberes + descuentos legales + líquido a pagar.
  Colección `liquidaciones`.
- Campos: trabajadorId, trabajadorNombre, rut, periodo (AAAA-MM),
  sueldoBase, horasExtra, asignacionMovilidad, viaticos,
  totalHaberes, descAFP, descSalud, descCesantia, descOtros,
  totalDescuentos, liquido, estado (borrador/emitida/pagada)
- Cálculo: AFP 10%, Salud 7%, Cesantía empleado 0.6%

#### 6.4 Previred y Mutual
- Ruta: /dashboard/rrhh/previred-mutual
- Archivo: src/app/dashboard/rrhh/previred-mutual/page.tsx ✅
- Función: Dashboard de cotizaciones previsionales por período.
  Genera archivo Previred (.csv) para declaración online.
  Entidades: AFP, FONASA/ISAPRE, Mutual de Seguridad (Ley 16.744), AFC Chile.
  Aviso de vencimiento: día 13 del mes siguiente.

#### 6.5 Vacaciones
- Ruta: /dashboard/rrhh/vacaciones
- Archivo: src/app/dashboard/rrhh/vacaciones/page.tsx ✅
- Función: Control de días de vacaciones. 15 días hábiles/año (CT art.67).
  Solicitudes y aprobaciones. Colección `vacaciones`.
- Campos: trabajadorId, fechaInicio, fechaFin, diasHabiles, estado,
  aprobadoPor, observaciones

#### 6.6 Finiquitos
- Ruta: /dashboard/rrhh/finiquitos
- Archivo: src/app/dashboard/rrhh/finiquitos/page.tsx ✅
- Función: Cálculo y registro de finiquitos (Art.159-163 CT).
  Causal de término, cálculo de indemnizaciones, firma digital.
  Colección `finiquitos`.
- Campos: trabajadorId, causaTermino (causal CT), fechaTermino,
  indemnizacionAnosServicio, vacacionesPendientes, otrosHaberes,
  totalFiniquito, estado (borrador/firmado/pagado)

#### 6.7 SENCE
- Ruta: /dashboard/rrhh/sence
- Archivo: src/app/dashboard/rrhh/sence/page.tsx ✅
- Función: Gestión de capacitaciones con franquicia SENCE.
  OTECs inscritas, cursos, asistentes, glosa tributaria.
  Colección `sence_capacitaciones`.
- Campos: oteC, nombreCurso, fechaInicio, fechaFin, trabajadores[],
  costo, franquiciaSENCE, glosaTributaria, codigoSENCE

#### 6.8 Asistencia Global
- Ruta: /dashboard/rrhh/asistencia-global
- Archivo: src/app/dashboard/rrhh/asistencia-global/page.tsx ✅
- Función: Vista consolidada de asistencia de toda la empresa.
  Cruza trabajadores de Firestore con registros del día.

---

### 7. FINANZAS (por proyecto — requiere proyecto activo)

Rutas: /dashboard/proyectos/{id}/finanzas/*

#### 7.1 Kanban Aprobaciones
- Ruta: /dashboard/proyectos/{id}/finanzas/aprobaciones
- Función: Flujo de aprobación de gastos: Pendiente → En revisión → Aprobado → Pagado.
  Drag & drop con Framer Motion.

#### 7.2 Consolidado F29
- Ruta: /dashboard/proyectos/{id}/finanzas/f29
- Función: Cuadro de IVA mensual (F29). Crédito fiscal, débito fiscal, IVA a pagar.
  Colección `facturas` filtrada por proyecto.

#### 7.3 Control de Gastos
- Ruta: /dashboard/proyectos/{id}/finanzas/gastos
- Función: Libro de gastos del proyecto. Categorías, proveedor, monto, factura.
  Gráfico de distribución por partida.

#### 7.4 Estados de Pago
- Ruta: /dashboard/proyectos/{id}/finanzas/estados-pago
- Función: Estados de pago de subcontratos. Avance medido vs. contratado.
  Colección `estados_pago`.

---

### 8. FINANZAS GLOBAL

#### 8.1 Tesorería
- Ruta: /dashboard/finanzas/tesoreria
- Archivo: src/app/dashboard/finanzas/tesoreria/page.tsx ✅
- Función: Flujo de caja consolidado de la empresa. Ingresos vs. egresos.
  Saldo proyectado. Movimientos bancarios.

#### 8.2 Cuentas por Cobrar
- Ruta: /dashboard/finanzas/cxc
- Archivo: src/app/dashboard/finanzas/cxc/page.tsx ✅
- Función: Facturas emitidas pendientes de cobro. Aging (0-30, 31-60, 61-90, 90+).
  Colección `facturas` donde tipo='emitida'.

#### 8.3 Cuentas por Pagar
- Ruta: /dashboard/finanzas/cxp
- Archivo: src/app/dashboard/finanzas/cxp/page.tsx ✅
- Función: Facturas recibidas pendientes de pago. Vencimientos.
  Colección `facturas` donde tipo='recibida'.

#### 8.4 Tributario
- Ruta: /dashboard/finanzas/tributario
- Archivo: src/app/dashboard/finanzas/tributario/page.tsx ✅
- Función: Centro tributario: F29 anual, PPM, renta. Timeline de obligaciones SII.

---

### 9. ABASTECIMIENTO

#### 9.1 Bodega Central
- Ruta: /dashboard/abastecimiento/bodega-central
- Archivo: src/app/dashboard/abastecimiento/bodega-central/page.tsx ✅
- Función: Inventario de materiales. Stock actual, mínimos, reposición.
  Colección `inventario`.
- Campos: codigo, descripcion, unidad (m2/m3/ml/kg/un/gl),
  stockActual, stockMinimo, ubicacion, proveedor, precioRef, organizationId

#### 9.2 Órdenes de Compra
- Ruta: /dashboard/abastecimiento/ordenes-compra
- Archivo: src/app/dashboard/abastecimiento/ordenes-compra/page.tsx ✅
- Función: Gestión de OC. Flujo: Borrador → Aprobada → Enviada → Recibida.
  Colección `ordenes_compra`.

#### 9.3 Subcontratos
- Ruta: /dashboard/abastecimiento/subcontratos
- Archivo: src/app/dashboard/abastecimiento/subcontratos/page.tsx ✅
- Función: Registro de subcontratos. Especialidad, montos, estado de avance.
  Colección `subcontratos`.

---

### 10. ACTIVOS Y MAQUINARIA

#### 10.1 Mantenciones
- Ruta: /dashboard/activos/mantenciones
- Archivo: src/app/dashboard/activos/mantenciones/page.tsx ✅
- Función: Plan de mantención preventiva y correctiva de activos.
  Alerta cuando proximaMantención ≤ 7 días.
  Colección `activos`.
- Campos: nombre, tipo (vehiculo/maquinaria/herramienta/electronico),
  marca, modelo, patente, fechaAdquisicion, valorAdquisicion,
  ultimaMantención, proximaMantención, estado (operativo/en_mantención/fuera_servicio),
  kmHorasActual, observaciones

---

### 11. SISTEMA Y CONFIGURACIÓN

#### 11.1 Mi Perfil
- Ruta: /dashboard/perfil
- Archivo: src/app/dashboard/perfil/page.tsx ✅
- Función: Perfil del usuario (nombre, email, avatar, cambio de contraseña).
  Edita mediante Firebase Auth updateProfile.

#### 11.2 Integraciones
- Ruta: /dashboard/configuracion/integraciones
- Archivo: src/app/dashboard/configuracion/integraciones/page.tsx ✅
- Función: Conectores disponibles: SII (ChileFactura), BancaAPI, WhatsApp Business,
  Previred, SENCE. Estado: conectado/desconectado/próximamente.

#### 11.3 Roles y Permisos
- Ruta: /dashboard/configuracion/roles-rbac
- Archivo: src/app/dashboard/configuracion/roles-rbac/page.tsx ✅
- Función: Visualización del sistema RBAC. 10 roles:
  SUPER_ADMIN, ADMIN, GERENTE_PROYECTO, JEFE_TERRENO, PRESUPUESTADOR,
  RRHH, CONTADOR, BODEGUERO, ITO, CLIENTE

#### 11.4 Catálogos
- Ruta: /dashboard/configuracion/catalogos
- Archivo: src/app/dashboard/configuracion/catalogos/page.tsx ✅
- Función: Catálogos maestros del sistema (materiales, equipos, especialidades,
  mano de obra). CRUD por categoría.

---

## ESTADO ACTUAL DEL SISTEMA

### ✅ Funcionando correctamente:
- Autenticación Google OAuth + Firebase Anonymous Auth
- Multi-tenant: orgId = 'org_' + uid (Fase 1)
- Firestore rules: sin get() calls, usa 'org_' + request.auth.uid directamente
- sesion.rol = 'SUPER_ADMIN' para dueño de la cuenta
- Sidebar completo con RBAC (canAccess por módulo)
- Todas las rutas del sidebar tienen page.tsx

### ⚠️ A mejorar (scope de este prompt):
- Varias páginas tienen UI básica, necesitan implementación completa
- Algunos módulos solo muestran estado vacío sin formularios CRUD
- Los KPIs del dashboard cargan vacíos (no hay datos en Firestore aún)
- Las finanzas por proyecto (aprobaciones, F29, gastos, EP) necesitan
  integración completa con la colección de proyectos

---

## PATRONES DE IMPLEMENTACIÓN OBLIGATORIOS

### Página tipo "listado con CRUD":
```tsx
"use client";
import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { collection, query, where, getDocs, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Plus, Search } from "lucide-react";

interface EntidadXXX { id: string; organizationId: string; /* campos */ }

export default function XXXPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<EntidadXXX[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith('demo-');
    if (isGuest || !sesion?.organizationId) { setLoading(false); return; }
    
    const fetchData = async () => {
      try {
        const q = query(
          collection(db, 'nombre_coleccion'),
          where('organizationId', '==', sesion.organizationId)
        );
        const snap = await getDocs(q);
        setItems(snap.docs.map(d => ({ id: d.id, ...d.data() } as EntidadXXX)));
      } catch { setItems([]); }
      finally { setLoading(false); }
    };
    void fetchData();
  }, [user, sesion]);

  return (
    <div style={{ padding: "24px", background: "var(--bg-base)", minHeight: "100vh" }}>
      {/* Header, Tabla/Cards, Estado vacío */}
    </div>
  );
}
```

### Tablas (patrón obligatorio):
```tsx
<table style={{ width: "100%", borderCollapse: "collapse" }}>
  <thead>
    <tr style={{ background: "#0F172A" }}>
      {["Col1", "Col2"].map(h => (
        <th key={h} style={{
          padding: "10px 14px", textAlign: "left",
          fontSize: "9.5px", fontWeight: 900, color: "#64748B",
          textTransform: "uppercase", letterSpacing: "0.08em"
        }}>{h}</th>
      ))}
    </tr>
  </thead>
  <tbody>
    {items.map((item, i) => (
      <tr key={item.id} style={{
        borderTop: "1px solid var(--border-subtle)",
        background: i % 2 === 0 ? "#FAFBFC" : "#ffffff"
      }}>
        <td style={{ padding: "10px 14px", fontSize: "12px", color: "var(--text-primary)" }}>
          {item.campo}
        </td>
      </tr>
    ))}
  </tbody>
</table>
```

### Estado vacío (obligatorio cuando no hay datos):
```tsx
<div style={{ padding: "64px", textAlign: "center" }}>
  <IconoRelevante size={32} color="var(--text-muted)" style={{ margin: "0 auto 12px" }} />
  <p style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}>
    Sin registros todavía
  </p>
  <p style={{ color: "var(--text-muted)", fontSize: "11px", marginTop: "4px" }}>
    Descripción de cómo crear el primer registro
  </p>
</div>
```

### Formato monetario chileno:
```ts
// CLP — sin decimales
valor.toLocaleString("es-CL", { style: "currency", currency: "CLP" })
// → "$1.250.000"
```

---

## DATOS NORMATIVOS CHILENOS (NO MODIFICAR)

| Concepto | Valor | Norma |
|---|---|---|
| AFP cotización obligatoria | 10% del imponible | D.L. 3.500 |
| Salud (FONASA) | 7% del imponible | Ley 18.469 |
| Seguro cesantía (trabajador) | 0.6% | Ley 19.728 |
| Seguro cesantía (empleador) | 2.4% | Ley 19.728 |
| Mutual de Seguridad | 0.93% (tasa base) | Ley 16.744 |
| Vacaciones legales | 15 días hábiles/año | CT Art. 67 |
| Plazo respuesta DOM | 30 días corridos | Ley 21.718 |
| Jornada máxima semanal | 40h (desde Aug 2024) | CT Art. 22 |
| IVA | 19% | D.L. 825 |

---

## INSTRUCCIÓN FINAL

Implementa CADA módulo listado arriba de forma COMPLETA y FUNCIONAL.
No dejes TODOs, no uses "// ... resto del código", no omitas implementaciones.
Cada página debe:
1. Leer datos reales de Firestore (con guard de sesión)
2. Mostrar estado de carga (loading spinner)
3. Mostrar estado vacío cuando no hay datos
4. Tener formulario de creación funcional
5. Usar CSS variables del design system (NUNCA colores Tailwind estáticos)
6. Tener cabeceras de tabla con fondo #0F172A
7. Manejar errores silenciosamente (catch → estado vacío, no crash)
