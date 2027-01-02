"use client";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { B2BButton } from "@/components/b2b/B2BButton";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { finanzasApplicationService } from "@/lib/services/finanzasApplicationService";
import {
  Gasto,
  CategoriaGasto,
  TipoDocumentoFinanciero,
} from "@/types/finanzas";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  Plus,
  TrendingUp,
  Search,
  DollarSign,
  Receipt,
  Clock,
  CheckCircle2,
  X,
  FileText,
  Loader2,
  Link2,
} from "lucide-react";
import { IVA_TASA } from "@/lib/kernel/constants/tributario";
import { documentoDaCreditoIva } from "@/lib/domain/finanzas/libroComprasVentas";
import { getOrdenesCompra } from "@/lib/repositories/abastecimientoRepository";
import type { OrdenCompra, EstadoOC } from "@/types/abastecimiento";

// ─── Helpers ──────────────────────────────────────────────────────────────────
const fmt = (n: number) => formatCLPCanonical(n);

const CATEGORIAS: { value: CategoriaGasto; label: string }[] = [
  { value: "materiales", label: "Materiales" },
  { value: "subcontratos", label: "Subcontratos" },
  { value: "equipos", label: "Maquinaria / Equipos" },
  { value: "mano_obra", label: "Mano de Obra" },
  { value: "gastos_generales", label: "Gastos Generales" },
  { value: "impuestos", label: "Impuestos" },
  { value: "otro", label: "Otro" },
];

/**
 * Estados de OC que pueden respaldar una factura ya emitida por el proveedor.
 *
 * Se excluyen BORRADOR y PENDIENTE_APROBACION (aún no son un compromiso: nadie
 * despachó ni facturó contra ellas) y ANULADA (si la OC se anuló, cualquier
 * material asociado nunca entró a bodega, así que la factura NO está
 * contabilizada por esa vía y debe sumar al incurrido como gasto independiente).
 */
const ESTADOS_OC_FACTURABLES: readonly EstadoOC[] = [
  "APROBADA",
  "ENVIADA",
  "RECEPCIONADA_PARCIAL",
  "RECEPCIONADA",
];

const TIPOS_DOC: { value: TipoDocumentoFinanciero; label: string }[] = [
  { value: "factura_electronica", label: "Factura Electrónica" },
  { value: "factura_exenta", label: "Factura Exenta" },
  { value: "boleta", label: "Boleta" },
  { value: "boleta_honorarios", label: "Boleta de Honorarios" },
  { value: "voucher_transbank", label: "Voucher Transbank" },
  { value: "otro", label: "Otro" },
];

const st = {
  input: {
    width: "100%",
    minWidth: 0,
    padding: "8px 16px",
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    borderRadius: 7,
    color: "var(--text-primary)",
    fontSize: "var(--tipo-caption)",
    outline: "none",
    boxSizing: "border-box",
  } as React.CSSProperties,
  label: {
    display: "block",
    marginBottom: 8,
    fontSize: "var(--tipo-caption)",
    fontWeight: 700,
    color: "var(--text-muted)",
    textTransform: "uppercase",
    letterSpacing: "0.07em",
  } as React.CSSProperties,
};

// ─── KPI Card ─────────────────────────────────────────────────────────────────
function Kpi({
  label,
  value,
  icon: Icon,
  delay,
}: {
  label: string;
  value: string;
  icon: React.ElementType;
  color: string;
  delay: number;
}) {
  return (
    <motion.div data-kpi
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.2 }}
      className="min-w-0"
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-subtle)",
        borderRadius: 12,
        padding: "16px 24px",
        display: "flex",
        alignItems: "center",
        gap: 16,
      }}
    >
      <div
        style={{
          width: 38,
          height: 38,
          borderRadius: 10,
          border: "1px solid var(--border-default)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <Icon size={18} color="var(--text-muted)" />
      </div>
      <div style={{ minWidth: 0 }}>
        <div
          title={value}
          style={{
            fontSize: "var(--tipo-titulo)",
            fontWeight: 700,
            color: "var(--text-primary)",
            fontFamily: "var(--font-mono)",
            lineHeight: 1,
            whiteSpace: "nowrap",
            fontVariantNumeric: "tabular-nums",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {value}
        </div>
        <div style={{ fontSize: "var(--tipo-caption)", color: "var(--text-muted)", marginTop: 3.0 }}>
          {label}
        </div>
      </div>
    </motion.div>
  );
}

// ─── Badge estado ─────────────────────────────────────────────────────────────
function EstadoBadge({ estado }: { estado: string }) {
  const cfg =
    estado === "pagado"
      ? { color: "var(--status-success)", label: "Pagado" }
      : estado === "pendiente"
        ? { color: "var(--status-warning)", label: "Pendiente" }
        : { color: "var(--status-error)", label: "Vencido" };
  return (
    <span
      style={{
        fontSize: "var(--tipo-caption)",
        fontWeight: 800,
        padding: "3.0px 8px",
        borderRadius: 4,
        background: `${cfg.color}18`,
        color: cfg.color,
        textTransform: "uppercase",
      }}
    >
      {cfg.label}
    </span>
  );
}

// ─── Componente principal ─────────────────────────────────────────────────────
export function ControlGastosView({ projectId }: { projectId: string }) {
  const { user, sesion } = useAuth();
  const repo = finanzasApplicationService;

  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [ocs, setOcs] = useState<OrdenCompra[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const emptyForm = {
    tipoDocumento: "factura_electronica" as TipoDocumentoFinanciero,
    numeroDocumento: "",
    rutProveedor: "",
    razonSocial: "",
    fechaEmision: fechaISOChile(),
    montoNeto: 0,
    categoria: "materiales" as CategoriaGasto,
    descripcion: "",
    /** "" = factura sin OC (servicio, subcontrato, flete). Ver `ocId` en `Gasto`. */
    ocId: "",
  };
  const [form, setForm] = useState(emptyForm);

  const loadGastos = useCallback(async () => {
    setLoading(true);
    try {
      const data = await repo.listGastos(projectId);
      setGastos(data);
    } catch (err) {
      console.error(err);
      toast.error(
        "No se pudieron cargar los gastos del proyecto. Revisa tu conexión y recarga.",
      );
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  useEffect(() => {
    void loadGastos();
  }, [loadGastos]);

  // Las OC del proyecto alimentan el selector del formulario. Un fallo acá NO
  // bloquea el registro del gasto: se degrada a "sin OC disponible" y el usuario
  // igual puede facturar (peor sería impedir registrar un costo real).
  const orgId = sesion?.organizationId;
  useEffect(() => {
    if (!orgId) return;
    let vigente = true;
    getOrdenesCompra(orgId, { proyectoId: projectId })
      .then((data) => {
        if (!vigente) return;
        setOcs(data.filter((oc) => ESTADOS_OC_FACTURABLES.includes(oc.estado)));
      })
      .catch(() => {
        if (vigente) setOcs([]);
      });
    return () => {
      vigente = false;
    };
  }, [orgId, projectId]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    const { name, value } = e.target;
    setForm((p) => ({
      ...p,
      [name]:
        name === "montoNeto" || name === "numeroDocumento"
          ? name === "numeroDocumento"
            ? Number(value)
            : Number(value)
          : value,
    }));
  };

  /**
   * Al elegir una OC se rellenan proveedor y neto SOLO si el usuario aún no
   * escribió nada. Sobrescribir lo tipeado sería peor que no ayudar: la factura
   * real puede diferir de la OC (entregas parciales, ajustes de precio) y el
   * dato que manda es el del documento tributario, no el de la OC.
   */
  const handleOcChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nuevoOcId = e.target.value;
    const oc = ocs.find((o) => o.id === nuevoOcId);
    setForm((p) => ({
      ...p,
      ocId: nuevoOcId,
      razonSocial: !p.razonSocial && oc ? oc.proveedorNombre : p.razonSocial,
      montoNeto: p.montoNeto === 0 && oc ? oc.subtotal : p.montoNeto,
    }));
  };

  const ocSeleccionada = ocs.find((o) => o.id === form.ocId);

  // El IVA 19% solo aplica a documentos afectos (Factura Electrónica). Antes
  // se calculaba 19% de IVA para CUALQUIER tipo de documento, incluyendo
  // Factura Exenta y Boleta de Honorarios — ninguno de los dos tiene IVA por
  // definición legal (exenta = sin IVA; honorarios tributa con retención, no
  // IVA). Ese IVA fantasma se sumaba a totalIvaCredito en el F29, inflando
  // indebidamente el crédito fiscal declarado ante el SII.
  // Lo mismo vale para boleta, voucher Transbank y "otro": no dan derecho a
  // crédito fiscal (Art. 23 DL 825), así que el monto se registra completo sin
  // separar IVA. Solo la factura electrónica afecta lleva IVA.
  const documentoSinIva = !documentoDaCreditoIva(form.tipoDocumento);
  const iva = documentoSinIva ? 0 : Math.round(form.montoNeto * IVA_TASA);
  const total = form.montoNeto + iva;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;
    setSaving(true);
    try {
      const payload: Omit<Gasto, "id" | "_ts"> = {
        organizationId: sesion.organizationId,
        projectId,
        tipoDocumento: form.tipoDocumento,
        numeroDocumento: Number(form.numeroDocumento),
        rutProveedor: form.rutProveedor,
        razonSocial: form.razonSocial,
        fechaEmision: form.fechaEmision,
        montoNeto: form.montoNeto,
        montoIva: iva,
        montoTotal: total,
        categoria: form.categoria,
        descripcion: form.descripcion,
        estadoPago: "pendiente",
        creadoPor: user?.uid || "",
        // `ocId` se escribe solo si el usuario eligió una OC: Firestore rechaza
        // `undefined`, y un string vacío sería un id falso que igual haría que
        // el cálculo del incurrido descartara esta factura, borrando un costo
        // real de la obra.
        ...(form.ocId ? { ocId: form.ocId } : {}),
      };
      await repo.addGasto(projectId, payload);
      await loadGastos();
      setShowModal(false);
      setForm(emptyForm);
    } catch (err) {
      console.error(err);
      toast.error(
        "No se pudo registrar el gasto. No se guardó nada — revisa los datos e inténtalo de nuevo.",
      );
    } finally {
      setSaving(false);
    }
  };

  const filtered = gastos.filter((g) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      g.razonSocial?.toLowerCase().includes(q) ||
      g.descripcion?.toLowerCase().includes(q) ||
      String(g.numeroDocumento).includes(q)
    );
  });

  const totalGastos = gastos.reduce((s, g) => s + g.montoTotal, 0);
  const totalIva = gastos.reduce((s, g) => s + g.montoIva, 0);
  const pendientes = gastos.filter((g) => g.estadoPago === "pendiente").length;

  if (loading)
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: 200,
        }}
      >
        <Loader2
          size={24}
          color="var(--text-muted)"
          style={{ animation: "spin 1s linear infinite" }}
        />
      </div>
    );

  return (
    <div
      className="p-4 @md:p-6 min-h-full"
      style={{ background: "var(--bg-base)" }}
    >
      <EncabezadoPagina
        icono={TrendingUp}
        seccion="Finanzas de obra"
        titulo="Control de gastos"
        descripcion="Facturas, boletas y compras: registro para el F29 y los costos directos del proyecto."
        acciones={
          <B2BButton
            icon={Plus}
            onClick={() => {
              setShowModal(true);
              setForm(emptyForm);
            }}
          >
            Nuevo gasto
          </B2BButton>
        }
      />

      {/* KPIs */}
      <div
        className="grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3"
        style={{
          gap: 16,
          marginBottom: 24,
        }}
      >
        <Kpi
          label="Total gastos (c/IVA)"
          value={fmt(totalGastos)}
          icon={DollarSign}
          color="var(--primary)"
          delay={0.05}
        />
        <Kpi
          label="IVA Crédito acumulado"
          value={fmt(totalIva)}
          icon={Receipt}
          color="var(--status-success)"
          delay={0.1}
        />
        <Kpi
          label="Documentos pendientes"
          value={String(pendientes)}
          icon={Clock}
          color="var(--status-warning)"
          delay={0.15}
        />
      </div>

      {/* Tabla */}
      <div
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
          borderRadius: 12,
          overflow: "hidden",
        }}
      >
        {/* Toolbar búsqueda */}
        <div
          style={{
            padding: "16px 16px",
            borderBottom: "1px solid var(--border-subtle)",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 8,
          }}
        >
          <div
            style={{
              position: "relative",
              flex: "1 1 200px",
              minWidth: 0,
              maxWidth: 320,
            }}
          >
            <Search
              size={13}
              color="var(--text-muted)"
              style={{
                position: "absolute",
                left: 10,
                top: "50%",
                transform: "translateY(-50%)",
              }}
            />
            <input aria-label="Buscar por proveedor, glosa o N° doc…"
              type="text"
              placeholder="Buscar por proveedor, glosa o N° doc…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ ...st.input, paddingLeft: 32, fontSize: "var(--tipo-caption)" }}
            />
          </div>
          {search && (
            <B2BButton
              onClick={() => setSearch("")}
              tamano="icono"
              style={{
                background: "transparent",
                border: "none",
                cursor: "pointer",
                color: "var(--text-muted)",
              }}
            >
              <X size={14} />
            </B2BButton>
          )}
          <span
            style={{
              marginLeft: "auto",
              fontSize: "var(--tipo-caption)",
              color: "var(--text-muted)",
              whiteSpace: "nowrap",
            }}
          >
            {filtered.length} / {gastos.length} documentos
          </span>
        </div>

        <div style={{ overflowX: "auto" }}>
          <div className="overflow-x-auto">
            <table
              className="min-w-[860px]"
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: "var(--tipo-caption)",
              }}
            >
              <thead>
                <tr style={{ background: "var(--bg-elevated)" }}>
                  {[
                    "Fecha",
                    "Documento",
                    "Proveedor",
                    "Categoría / Glosa",
                    "Neto",
                    "IVA",
                    "Total",
                    "Estado",
                  ].map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: "8px 16px",
                        textAlign:
                          h === "Neto" || h === "IVA" || h === "Total"
                            ? "right"
                            : h === "Estado"
                              ? "center"
                              : "left",
                        fontSize: "var(--tipo-caption)",
                        fontWeight: 800,
                        color: "var(--text-muted)",
                        textTransform: "uppercase",
                        letterSpacing: "0.06em",
                        borderBottom: "1px solid var(--border-subtle)",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      style={{
                        padding: "48px 24px",
                        textAlign: "center",
                        color: "var(--text-muted)",
                        fontSize: "var(--tipo-caption)",
                      }}
                    >
                      <FileText
                        size={24}
                        style={{
                          margin: "0 auto 8px",
                          opacity: 0.4,
                          display: "block",
                        }}
                      />
                      {search
                        ? `Sin resultados para "${search}"`
                        : "Sin gastos registrados aún — ingresa la primera factura."}
                    </td>
                  </tr>
                ) : (
                  filtered.map((g, i) => (
                    <motion.tr
                      key={g.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.03 }}
                      style={{ borderBottom: "1px solid var(--border-subtle)" }}
                    >
                      <td
                        style={{
                          padding: "8px 16px",
                          color: "var(--text-secondary)",
                          whiteSpace: "nowrap",
                          fontFamily: "var(--font-mono)",
                          fontSize: "var(--tipo-caption)",
                        }}
                      >
                        {g.fechaEmision}
                      </td>
                      <td style={{ padding: "8px 16px" }}>
                        <div
                          style={{
                            fontWeight: 700,
                            color: "var(--text-primary)",
                            fontFamily: "var(--font-mono)",
                            fontSize: "var(--tipo-caption)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          N° {g.numeroDocumento}
                        </div>
                        <div
                          style={{
                            fontSize: "var(--tipo-caption)",
                            color: "var(--text-muted)",
                            textTransform: "uppercase",
                          }}
                        >
                          {g.tipoDocumento.replace(/_/g, " ")}
                        </div>
                        {g.ocId && (
                          <div
                            style={{
                              marginTop: 3.0,
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 8,
                              fontSize: "var(--tipo-caption)",
                              fontWeight: 700,
                              padding: "2.0px 8px",
                              borderRadius: 4,
                              background: "var(--bg-elevated)",
                              color: "var(--accent)",
                            }}
                            title="Vinculada a una OC: su costo ya entró por bodega, no se suma otra vez al incurrido."
                          >
                            <Link2 size={9} />
                            {ocs.find((o) => o.id === g.ocId)?.numero ?? "OC"}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: "8px 16px" }}>
                        <div
                          style={{
                            fontWeight: 600,
                            color: "var(--text-primary)",
                          }}
                        >
                          {g.razonSocial}
                        </div>
                        <div
                          style={{
                            fontSize: "var(--tipo-caption)",
                            color: "var(--text-muted)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {g.rutProveedor}
                        </div>
                      </td>
                      <td style={{ padding: "8px 16px", maxWidth: 200 }}>
                        <div
                          style={{
                            color: "var(--text-primary)",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {g.descripcion}
                        </div>
                        <div
                          style={{
                            fontSize: "var(--tipo-caption)",
                            color: "var(--text-muted)",
                            textTransform: "capitalize",
                          }}
                        >
                          {(g.categoria ?? "Sin categoría").replace(/_/g, " ")}
                        </div>
                      </td>
                      <td
                        style={{
                          padding: "8px 16px",
                          textAlign: "right",
                          fontFamily: "var(--font-mono)",
                          color: "var(--text-secondary)",
                          whiteSpace: "nowrap",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {fmt(g.montoNeto)}
                      </td>
                      <td
                        style={{
                          padding: "8px 16px",
                          textAlign: "right",
                          fontFamily: "var(--font-mono)",
                          color: "var(--primary)",
                          whiteSpace: "nowrap",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {fmt(g.montoIva)}
                      </td>
                      <td
                        style={{
                          padding: "8px 16px",
                          textAlign: "right",
                          fontFamily: "var(--font-mono)",
                          fontWeight: 700,
                          color: "var(--text-primary)",
                          whiteSpace: "nowrap",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {fmt(g.montoTotal)}
                      </td>
                      <td style={{ padding: "8px 16px", textAlign: "center" }}>
                        <EstadoBadge estado={g.estadoPago} />
                      </td>
                    </motion.tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal nuevo gasto */}
      <AnimatePresence>
        {showModal && (
          <>
            <motion.div
              key="ov"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowModal(false)}
              style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0,0,0,0.5)",
                zIndex: 999,
              }}
            />
            <motion.div
              key="pnl"
              initial={{ opacity: 0, x: "100%" }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="w-full sm:w-[500px]"
              style={{
                position: "fixed",
                top: 0,
                right: 0,
                bottom: 0,
                background: "var(--bg-surface)",
                borderLeft: "1px solid var(--border-subtle)",
                zIndex: 1000,
                display: "flex",
                flexDirection: "column",
              }}
            >
              <div
                style={{
                  padding: "24px 24px",
                  borderBottom: "1px solid var(--border-subtle)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 16,
                  flexShrink: 0,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <h2
                    style={{
                      margin: 0,
                      fontSize: "var(--tipo-cuerpo)",
                      fontWeight: 700,
                      color: "var(--text-primary)",
                      fontFamily: "var(--font-display)",
                    }}
                  >
                    Registrar Gasto
                  </h2>
                  <p
                    style={{
                      margin: "3.0px 0 0",
                      fontSize: "var(--tipo-caption)",
                      color: "var(--text-muted)",
                    }}
                  >
                    IVA calculado automáticamente al 19%
                  </p>
                </div>
                <B2BButton
                  onClick={() => setShowModal(false)}
                  tamano="icono"
                  style={{
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    color: "var(--text-muted)",
                  }}
                >
                  <X size={18} />
                </B2BButton>
              </div>

              <form
                onSubmit={handleSave}
                style={{
                  flex: 1,
                  overflowY: "auto",
                  padding: "24px 24px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 16,
                }}
              >
                <div
                  className="grid grid-cols-1 sm:grid-cols-2"
                  style={{
                    gap: 16,
                  }}
                >
                  <div className="sm:col-span-2">
                    <label htmlFor="control-gastos-view-orden-de-compra-de-origen" style={st.label}>Orden de Compra de origen</label>
                    <select id="control-gastos-view-orden-de-compra-de-origen"
                      name="ocId"
                      value={form.ocId}
                      onChange={handleOcChange}
                      style={st.input}
                    >
                      <option value="">
                        Sin orden de compra (servicio, subcontrato, flete)
                      </option>
                      {ocs.map((oc) => (
                        <option key={oc.id} value={oc.id}>
                          {oc.numero} · {oc.proveedorNombre} · {fmt(oc.total)}
                        </option>
                      ))}
                    </select>
                    <p
                      style={{
                        margin: "8px 0 0",
                        fontSize: "var(--tipo-caption)",
                        lineHeight: 1.45,
                        color: "var(--text-muted)",
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 8,
                      }}
                    >
                      <Link2
                        size={11}
                        style={{ flexShrink: 0, marginTop: 1.0 }}
                        color="var(--accent)"
                      />
                      <span>
                        Si la factura viene de una OC, su costo ya entró a la
                        obra por bodega: al vincularla no se vuelve a sumar al
                        incurrido. Déjala sin OC solo si el gasto no pasa por
                        bodega.
                      </span>
                    </p>
                    {ocs.length === 0 && (
                      <p
                        style={{
                          margin: "4.0px 0 0",
                          fontSize: "var(--tipo-caption)",
                          color: "var(--text-muted)",
                        }}
                      >
                        Este proyecto no tiene OC aprobadas, enviadas ni
                        recepcionadas.
                      </p>
                    )}
                    {ocSeleccionada && (
                      <p
                        style={{
                          margin: "4.0px 0 0",
                          fontSize: "var(--tipo-caption)",
                          fontFamily: "var(--font-mono)",
                          color: "var(--text-secondary)",
                          overflowWrap: "anywhere",
                        }}
                      >
                        Neto OC {fmt(ocSeleccionada.subtotal)} · total{" "}
                        {fmt(ocSeleccionada.total)} ·{" "}
                        {ocSeleccionada.items.length} ítems
                      </p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="control-gastos-view-tipo-de-documento" style={st.label}>Tipo de Documento</label>
                    <select id="control-gastos-view-tipo-de-documento"
                      name="tipoDocumento"
                      value={form.tipoDocumento}
                      onChange={handleChange}
                      style={st.input}
                    >
                      {TIPOS_DOC.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="control-gastos-view-n-documento" style={st.label}>N° Documento</label>
                    <input id="control-gastos-view-n-documento"
                      type="number"
                      name="numeroDocumento"
                      value={form.numeroDocumento || ""}
                      onChange={handleChange}
                      placeholder="Folio"
                      required
                      style={st.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="control-gastos-view-rut-proveedor" style={st.label}>RUT Proveedor</label>
                    <input id="control-gastos-view-rut-proveedor"
                      name="rutProveedor"
                      value={form.rutProveedor}
                      onChange={handleChange}
                      placeholder="76.000.000-0"
                      required
                      style={st.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="control-gastos-view-fecha-emision" style={st.label}>Fecha Emisión</label>
                    <input id="control-gastos-view-fecha-emision"
                      type="date"
                      name="fechaEmision"
                      value={form.fechaEmision}
                      onChange={handleChange}
                      required
                      style={st.input}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="control-gastos-view-razon-social-proveedor" style={st.label}>Razón Social Proveedor</label>
                    <input id="control-gastos-view-razon-social-proveedor"
                      name="razonSocial"
                      value={form.razonSocial}
                      onChange={handleChange}
                      placeholder="Empresa SpA"
                      required
                      style={st.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="control-gastos-view-categoria" style={st.label}>Categoría</label>
                    <select id="control-gastos-view-categoria"
                      name="categoria"
                      value={form.categoria}
                      onChange={handleChange}
                      style={st.input}
                    >
                      {CATEGORIAS.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="control-gastos-view-monto-neto" style={st.label}>Monto Neto ($)</label>
                    <input id="control-gastos-view-monto-neto"
                      type="number"
                      name="montoNeto"
                      value={form.montoNeto || ""}
                      onChange={handleChange}
                      min={0}
                      step={1000}
                      required
                      style={st.input}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="control-gastos-view-glosa-descripcion" style={st.label}>Glosa / Descripción</label>
                    <input id="control-gastos-view-glosa-descripcion"
                      name="descripcion"
                      value={form.descripcion}
                      onChange={handleChange}
                      placeholder="Material, servicio, trabajo ejecutado…"
                      required
                      style={st.input}
                    />
                  </div>
                </div>

                {form.montoNeto > 0 && (
                  <div
                    style={{
                      background: "var(--bg-base)",
                      borderRadius: 10,
                      padding: 16,
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    {[
                      {
                        label: "Neto",
                        value: fmt(form.montoNeto),
                        color: "var(--text-primary)",
                      },
                      {
                        label: "IVA 19%",
                        value: `+${fmt(iva)}`,
                        color: "var(--primary)",
                      },
                    ].map(({ label, value, color }) => (
                      <div
                        key={label}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 16,
                          marginBottom: 8,
                        }}
                      >
                        <span
                          style={{
                            fontSize: "var(--tipo-caption)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {label}
                        </span>
                        <span
                          style={{
                            fontSize: "var(--tipo-caption)",
                            fontFamily: "var(--font-mono)",
                            fontWeight: 600,
                            color,
                            whiteSpace: "nowrap",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {value}
                        </span>
                      </div>
                    ))}
                    <div
                      style={{
                        borderTop: "1px solid var(--border-subtle)",
                        paddingTop: 8,
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 16,
                      }}
                    >
                      <span
                        style={{
                          fontSize: "var(--tipo-cuerpo)",
                          fontWeight: 700,
                          color: "var(--text-primary)",
                        }}
                      >
                        Total
                      </span>
                      <span
                        style={{
                          fontSize: "var(--tipo-cuerpo)",
                          fontWeight: 800,
                          fontFamily: "var(--font-mono)",
                          color: "var(--status-success)",
                          whiteSpace: "nowrap",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {fmt(total)}
                      </span>
                    </div>
                  </div>
                )}

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "flex-end",
                    gap: 8,
                    paddingTop: 8,
                    borderTop: "1px solid var(--border-subtle)",
                    marginTop: "auto",
                  }}
                >
                  <B2BButton
                    type="button"
                    onClick={() => setShowModal(false)}
                    style={{
                      background: "transparent",
                      color: "var(--text-secondary)",
                      border: "1px solid var(--border-default)",
                      borderRadius: 8,
                      padding: "8px 16px",
                      fontSize: "var(--tipo-caption)",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Cancelar
                  </B2BButton>
                  <B2BButton
                    type="submit"
                    disabled={saving}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      background: saving
                        ? "var(--text-muted)"
                        : "var(--primary)",
                      color: "var(--text-inverse)",
                      border: "none",
                      borderRadius: 8,
                      padding: "8px 16px",
                      fontSize: "var(--tipo-caption)",
                      fontWeight: 700,
                      cursor: saving ? "not-allowed" : "pointer",
                    }}
                  >
                    {saving ? (
                      <>
                        <Loader2 size={13} /> Guardando…
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={13} /> Registrar Gasto
                      </>
                    )}
                  </B2BButton>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
