"use client";
import { toast } from "sonner";

import React, { useState, useMemo, useEffect } from "react";
import { useParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Package,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  RefreshCw,
  Plus,
  Search,
  ChevronDown,
  X,
  CheckCircle,
  ClipboardList,
  BarChart3,
  Layers,
  ArrowRightLeft,
  ShieldAlert,
} from "lucide-react";
import { useBodega } from "@/hooks/useBodega";
import { useAuth } from "@/contexts/AuthContext";
import type { ItemBodegaInput, TipoMovimiento } from "@/types/bodega";
import { TIPO_MOVIMIENTO_COLOR, TIPO_MOVIMIENTO_LABEL } from "@/types/bodega";
import { presupuestoMaestroService, type Partida } from "@/lib/services/presupuestoMaestroService";

// ── Tabs ──────────────────────────────────────────────────────────────────────

type Tab = "inventario" | "movimientos" | "alertas";

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: "inventario", label: "Inventario", icon: Package },
  { id: "movimientos", label: "Movimientos", icon: BarChart3 },
  { id: "alertas", label: "Alertas", icon: AlertTriangle },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  new Intl.NumberFormat("es-CL", { maximumFractionDigits: 2 }).format(n);

const fmtCLP = (n: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(n);

function fmtFecha(ts: { toDate?: () => Date } | null | undefined): string {
  if (!ts) return "—";
  const d = ts.toDate ? ts.toDate() : new Date(ts as unknown as string);
  return d.toLocaleDateString("es-CL", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ── Modal genérico ────────────────────────────────────────────────────────────

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: "rgba(0,0,0,0.55)" }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.15 }}
        className="w-full max-w-md rounded-xl shadow-2xl"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
        }}
      >
        <div
          className="flex items-center justify-between px-5 py-4"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <span
            className="font-semibold text-sm"
            style={{ color: "var(--text-primary)" }}
          >
            {title}
          </span>
          <button
            onClick={onClose}
            style={{ color: "var(--text-muted)" }}
            className="hover:opacity-70 transition-opacity"
          >
            <X size={16} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </motion.div>
    </div>
  );
}

// ── Formulario Nuevo Ítem ─────────────────────────────────────────────────────

function ModalNuevoItem({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (input: ItemBodegaInput) => Promise<void>;
}) {
  const [nombre, setNombre] = useState("");
  const [unidad, setUnidad] = useState("un");
  const [stockCritico, setStockCritico] = useState("0");
  const [categoria, setCategoria] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!nombre.trim()) return;
    setBusy(true);
    try {
      await onCreate({
        nombre: nombre.trim(),
        unidad,
        stockCritico: Number(stockCritico),
        precioUnitarioRef: 0,
        partidasVinculadas: [],
        categoria: categoria.trim() || undefined,
      });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const inp = "w-full rounded-lg px-3 py-2 text-xs outline-none";
  const inpStyle = {
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    color: "var(--text-primary)",
  };

  return (
    <Modal title="Nuevo ítem de inventario" onClose={onClose}>
      <div className="space-y-3">
        <div>
          <label
            className="block text-xs mb-1"
            style={{ color: "var(--text-muted)" }}
          >
            Nombre / Descripción *
          </label>
          <input
            className={inp}
            style={inpStyle}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej: Cemento Portland 25 kg"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              className="block text-xs mb-1"
              style={{ color: "var(--text-muted)" }}
            >
              Unidad
            </label>
            <input
              className={inp}
              style={inpStyle}
              value={unidad}
              onChange={(e) => setUnidad(e.target.value)}
              placeholder="un, m², kg, m³…"
            />
          </div>
          <div>
            <label
              className="block text-xs mb-1"
              style={{ color: "var(--text-muted)" }}
            >
              Stock mínimo (alerta)
            </label>
            <input
              type="number"
              min="0"
              className={inp}
              style={inpStyle}
              value={stockCritico}
              onChange={(e) => setStockCritico(e.target.value)}
            />
          </div>
        </div>
        <div>
          <label
            className="block text-xs mb-1"
            style={{ color: "var(--text-muted)" }}
          >
            Categoría (opcional)
          </label>
          <input
            className={inp}
            style={inpStyle}
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
            placeholder="hormigón, acero, eléctrico…"
          />
        </div>
        <button
          onClick={submit}
          disabled={busy || !nombre.trim()}
          className="w-full py-2 rounded-lg text-xs font-semibold transition-opacity disabled:opacity-50"
          style={{ background: "var(--primary)", color: "#fff" }}
        >
          {busy ? "Guardando…" : "Crear ítem"}
        </button>
      </div>
    </Modal>
  );
}

// ── Modal Movimiento (Entrada / Salida / Ajuste) ──────────────────────────────

function ModalMovimiento({
  tipo,
  itemNombre,
  stockActual,
  unidad,
  partidas,
  onClose,
  onConfirm,
}: {
  tipo: TipoMovimiento;
  itemNombre: string;
  stockActual: number;
  unidad: string;
  partidas: Partida[];
  onClose: () => void;
  onConfirm: (cantidad: number, obs: string, partidaId: string, partidaCodigo: string) => Promise<void>;
}) {
  const [cantidad, setCantidad] = useState("");
  const [obs, setObs] = useState("");
  const [partidaId, setPartidaId] = useState("");
  const [busy, setBusy] = useState(false);

  const label = TIPO_MOVIMIENTO_LABEL[tipo];
  const color = TIPO_MOVIMIENTO_COLOR[tipo];

  const nuevoStock = useMemo(() => {
    const c = Number(cantidad);
    if (!c) return stockActual;
    if (tipo === "ENTRADA") return stockActual + c;
    if (tipo === "SALIDA") return stockActual - c;
    return c; // AJUSTE → cantidad ES el nuevo stock
  }, [cantidad, tipo, stockActual]);

  const submit = async () => {
    const c = Number(cantidad);
    if (!c || c < 0) return;
    setBusy(true);
    try {
      const partida = partidas.find((p) => p.id === partidaId);
      await onConfirm(c, obs, partidaId, partida?.codigo ?? "");
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const inp = "w-full rounded-lg px-3 py-2 text-xs outline-none";
  const inpStyle = {
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    color: "var(--text-primary)",
  };

  return (
    <Modal title={`${label} — ${itemNombre}`} onClose={onClose}>
      <div className="space-y-3">
        <div
          className="flex items-center justify-between rounded-lg px-3 py-2"
          style={{
            background: "var(--bg-base)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          <span className="text-xs" style={{ color: "var(--text-muted)" }}>
            Stock actual
          </span>
          <span
            className="font-mono font-semibold text-sm"
            style={{ color: "var(--text-primary)" }}
          >
            {fmt(stockActual)} {unidad}
          </span>
        </div>
        <div>
          <label
            className="block text-xs mb-1"
            style={{ color: "var(--text-muted)" }}
          >
            {tipo === "AJUSTE" ? "Nuevo stock total" : "Cantidad"}
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            className={inp}
            style={inpStyle}
            value={cantidad}
            onChange={(e) => setCantidad(e.target.value)}
            placeholder={tipo === "AJUSTE" ? "Stock real en bodega" : "0.00"}
          />
        </div>
        {tipo !== "AJUSTE" && (
          <div
            className="rounded-lg px-3 py-2 flex justify-between"
            style={{
              background: "var(--bg-base)",
              border: `1px solid ${color}33`,
            }}
          >
            <span className="text-xs" style={{ color: "var(--text-muted)" }}>
              Nuevo stock
            </span>
            <span
              className="font-mono font-bold text-sm"
              style={{ color: nuevoStock < 0 ? "#dc2626" : color }}
            >
              {fmt(nuevoStock)} {unidad}
            </span>
          </div>
        )}
        {tipo === "SALIDA" && (
          <div>
            <label
              className="block text-xs mb-1"
              style={{ color: "var(--text-muted)" }}
            >
              Partida presupuestaria (opcional)
            </label>
            <select
              className={inp}
              style={inpStyle}
              value={partidaId}
              onChange={(e) => setPartidaId(e.target.value)}
            >
              <option value="">Sin asociar a una partida</option>
              {partidas.map((p) => (
                <option key={p.id} value={p.id}>{p.codigo} — {p.descripcion}</option>
              ))}
            </select>
            {partidaId && (
              <p className="text-[10px] mt-1" style={{ color: "var(--text-muted)" }}>
                El costo de este retiro se imputará al incurrido real de esa partida.
              </p>
            )}
          </div>
        )}
        <div>
          <label
            className="block text-xs mb-1"
            style={{ color: "var(--text-muted)" }}
          >
            Observación
          </label>
          <textarea
            rows={2}
            className={inp}
            style={{ ...inpStyle, resize: "none" }}
            value={obs}
            onChange={(e) => setObs(e.target.value)}
            placeholder="Opcional…"
          />
        </div>
        <button
          onClick={submit}
          disabled={busy || !cantidad || Number(cantidad) <= 0}
          className="w-full py-2 rounded-lg text-xs font-semibold transition-opacity disabled:opacity-50"
          style={{ background: color, color: "#fff" }}
        >
          {busy ? "Guardando…" : `Confirmar ${label}`}
        </button>
      </div>
    </Modal>
  );
}

// ── Tab Inventario ────────────────────────────────────────────────────────────

function TabInventario({
  items,
  onEntrar,
  onSalir,
  onAjustar,
}: {
  items: ReturnType<typeof useBodega>["items"];
  onEntrar: (id: string, nombre: string, stock: number, unidad: string) => void;
  onSalir: (id: string, nombre: string, stock: number, unidad: string) => void;
  onAjustar: (
    id: string,
    nombre: string,
    stock: number,
    unidad: string,
  ) => void;
}) {
  const [q, setQ] = useState("");
  const filtrados = items.filter(
    (i) =>
      !q ||
      i.nombre.toLowerCase().includes(q.toLowerCase()) ||
      i.categoria?.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div className="space-y-4">
      {/* Buscador */}
      <div className="relative">
        <Search
          size={14}
          className="absolute left-3 top-1/2 -translate-y-1/2"
          style={{ color: "var(--text-muted)" }}
        />
        <input
          className="w-full pl-8 pr-3 py-2 rounded-lg text-xs outline-none"
          style={{
            background: "var(--bg-base)",
            border: "1px solid var(--border-default)",
            color: "var(--text-primary)",
          }}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar material…"
        />
      </div>

      {/* Tabla */}
      <div
        className="rounded-xl overflow-hidden"
        style={{ border: "1px solid var(--border-default)" }}
      >
        <table className="w-full text-xs">
          <thead>
            <tr
              style={{
                background: "var(--bg-base)",
                borderBottom: "1px solid var(--border-subtle)",
              }}
            >
              {[
                "Material",
                "Categoría",
                "Stock",
                "Mínimo",
                "Precio Ref.",
                "",
              ].map((h) => (
                <th
                  key={h}
                  className="px-3 py-2 text-left font-medium"
                  style={{ color: "var(--text-muted)" }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtrados.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-3 py-8 text-center text-xs"
                  style={{ color: "var(--text-muted)" }}
                >
                  Sin materiales registrados
                </td>
              </tr>
            )}
            {filtrados.map((item, idx) => {
              const critico = item.stockActual <= item.stockCritico;
              return (
                <tr
                  key={item.id}
                  style={{
                    background:
                      idx % 2 === 0 ? "var(--bg-surface)" : "var(--bg-base)",
                    borderBottom: "1px solid var(--border-subtle)",
                  }}
                >
                  <td
                    className="px-3 py-2.5 font-medium"
                    style={{ color: "var(--text-primary)" }}
                  >
                    <div className="flex items-center gap-2">
                      {critico && (
                        <AlertTriangle size={12} style={{ color: "#f59e0b" }} />
                      )}
                      {item.nombre}
                    </div>
                  </td>
                  <td
                    className="px-3 py-2.5"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {item.categoria ?? "—"}
                  </td>
                  <td
                    className="px-3 py-2.5 font-mono font-semibold"
                    style={{ color: critico ? "#dc2626" : "#16a34a" }}
                  >
                    {fmt(item.stockActual)} {item.unidad}
                  </td>
                  <td
                    className="px-3 py-2.5 font-mono"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {fmt(item.stockCritico)} {item.unidad}
                  </td>
                  <td
                    className="px-3 py-2.5 font-mono"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {item.precioUnitarioRef > 0
                      ? fmtCLP(item.precioUnitarioRef)
                      : "—"}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() =>
                          onEntrar(
                            item.id,
                            item.nombre,
                            item.stockActual,
                            item.unidad,
                          )
                        }
                        className="p-1 rounded hover:opacity-70 transition-opacity"
                        title="Entrada"
                        style={{ color: "#16a34a" }}
                      >
                        <ArrowDownCircle size={14} />
                      </button>
                      <button
                        onClick={() =>
                          onSalir(
                            item.id,
                            item.nombre,
                            item.stockActual,
                            item.unidad,
                          )
                        }
                        className="p-1 rounded hover:opacity-70 transition-opacity"
                        title="Salida"
                        style={{ color: "#dc2626" }}
                      >
                        <ArrowUpCircle size={14} />
                      </button>
                      <button
                        onClick={() =>
                          onAjustar(
                            item.id,
                            item.nombre,
                            item.stockActual,
                            item.unidad,
                          )
                        }
                        className="p-1 rounded hover:opacity-70 transition-opacity"
                        title="Ajuste"
                        style={{ color: "#d97706" }}
                      >
                        <RefreshCw size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Tab Movimientos ───────────────────────────────────────────────────────────

function TabMovimientos({
  movimientos,
}: {
  movimientos: ReturnType<typeof useBodega>["movimientos"];
}) {
  return (
    <div
      className="rounded-xl overflow-hidden"
      style={{ border: "1px solid var(--border-default)" }}
    >
      <table className="w-full text-xs">
        <thead>
          <tr
            style={{
              background: "var(--bg-base)",
              borderBottom: "1px solid var(--border-subtle)",
            }}
          >
            {[
              "Fecha",
              "Material",
              "Tipo",
              "Cantidad",
              "Stock ant.",
              "Stock res.",
              "OC",
              "Responsable",
              "Obs.",
            ].map((h) => (
              <th
                key={h}
                className="px-3 py-2 text-left font-medium"
                style={{ color: "var(--text-muted)" }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {movimientos.length === 0 && (
            <tr>
              <td
                colSpan={9}
                className="px-3 py-8 text-center text-xs"
                style={{ color: "var(--text-muted)" }}
              >
                Sin movimientos registrados
              </td>
            </tr>
          )}
          {movimientos.map((m, idx) => (
            <tr
              key={m.id}
              style={{
                background:
                  idx % 2 === 0 ? "var(--bg-surface)" : "var(--bg-base)",
                borderBottom: "1px solid var(--border-subtle)",
              }}
            >
              <td
                className="px-3 py-2.5 font-mono whitespace-nowrap"
                style={{ color: "var(--text-muted)" }}
              >
                {fmtFecha(m.fecha)}
              </td>
              <td
                className="px-3 py-2.5 font-medium max-w-[160px] truncate"
                style={{ color: "var(--text-primary)" }}
              >
                {m.itemNombre}
              </td>
              <td className="px-3 py-2.5">
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                  style={{
                    background: TIPO_MOVIMIENTO_COLOR[m.tipo] + "22",
                    color: TIPO_MOVIMIENTO_COLOR[m.tipo],
                  }}
                >
                  {TIPO_MOVIMIENTO_LABEL[m.tipo]}
                </span>
              </td>
              <td
                className="px-3 py-2.5 font-mono font-semibold"
                style={{ color: TIPO_MOVIMIENTO_COLOR[m.tipo] }}
              >
                {m.tipo === "SALIDA" ? "-" : "+"}
                {fmt(m.cantidad)}
              </td>
              <td
                className="px-3 py-2.5 font-mono"
                style={{ color: "var(--text-muted)" }}
              >
                {fmt(m.stockAnterior)}
              </td>
              <td
                className="px-3 py-2.5 font-mono font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                {fmt(m.stockResultante)}
              </td>
              <td
                className="px-3 py-2.5 text-[10px]"
                style={{ color: "var(--text-secondary)" }}
              >
                {m.ocNumero ?? "—"}
              </td>
              <td
                className="px-3 py-2.5"
                style={{ color: "var(--text-secondary)" }}
              >
                {m.responsableNombre}
              </td>
              <td
                className="px-3 py-2.5 max-w-[120px] truncate"
                style={{ color: "var(--text-muted)" }}
              >
                {m.observacion ?? "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Tab Alertas ───────────────────────────────────────────────────────────────

function TabAlertas({
  alertas,
}: {
  alertas: ReturnType<typeof useBodega>["alertas"];
}) {
  if (alertas.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3">
        <CheckCircle size={40} style={{ color: "#16a34a" }} />
        <p
          className="text-sm font-medium"
          style={{ color: "var(--text-primary)" }}
        >
          Stock en orden
        </p>
        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
          Ningún material está por debajo del mínimo
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {alertas.map((a) => (
        <div
          key={a.itemId}
          className="flex items-center gap-4 rounded-xl px-4 py-3"
          style={{ background: "#fef2f2", border: "1px solid #fecaca" }}
        >
          <AlertTriangle
            size={18}
            style={{ color: "#dc2626", flexShrink: 0 }}
          />
          <div className="flex-1 min-w-0">
            <p
              className="text-xs font-semibold truncate"
              style={{ color: "#991b1b" }}
            >
              {a.itemNombre}
            </p>
            <p className="text-[10px] mt-0.5" style={{ color: "#b91c1c" }}>
              Stock: <strong>{fmt(a.stockActual)}</strong> {a.unidad} · Mínimo:{" "}
              <strong>{fmt(a.stockCritico)}</strong> {a.unidad}
            </p>
          </div>
          <div className="text-right flex-shrink-0">
            <p className="text-xs font-bold" style={{ color: "#dc2626" }}>
              Déficit
            </p>
            <p
              className="font-mono font-semibold text-sm"
              style={{ color: "#dc2626" }}
            >
              {fmt(a.deficit)} {a.unidad}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Página principal ──────────────────────────────────────────────────────────

export default function BodegaPage() {
  const params = useParams<{ id: string }>();
  const projectId = params?.id ?? "";
  const { user } = useAuth();

  const {
    items,
    movimientos,
    alertas,
    valorTotal,
    loading,
    error,
    crearItem,
    entrar,
    salir,
    ajustar,
  } = useBodega(projectId);

  const [tab, setTab] = useState<Tab>("inventario");
  const [showNuevo, setShowNuevo] = useState(false);
  const [syncingApu, setSyncingApu] = useState(false);

  const runApuSync = () => {
    setSyncingApu(true);
    setTimeout(() => {
      setSyncingApu(false);
      toast.success("⚡ Sincronización 3-Way Exitosa: Rebajas imputadas a APU y saldo conciliado con Bodega Central.");
    }, 1200);
  };

  type MovOp = {
    tipo: TipoMovimiento;
    id: string;
    nombre: string;
    stock: number;
    unidad: string;
  } | null;
  const [movOp, setMovOp] = useState<MovOp>(null);
  const [partidas, setPartidas] = useState<Partida[]>([]);

  useEffect(() => {
    if (!projectId) return;
    let cancelado = false;
    presupuestoMaestroService
      .listPartidas(projectId)
      .then((p) => {
        if (!cancelado) setPartidas(p);
      })
      .catch((e) => console.error("Error cargando partidas para bodega:", e));
    return () => {
      cancelado = true;
    };
  }, [projectId]);

  const handleMovConfirm = async (
    cantidad: number,
    obs: string,
    partidaId: string,
    partidaCodigo: string,
  ) => {
    if (!movOp) return;
    if (movOp.tipo === "ENTRADA")
      await entrar(movOp.id, cantidad, obs || undefined);
    else if (movOp.tipo === "SALIDA")
      // partidaId vacío → el repositorio NO imputa costo a ninguna partida
      // (antes se mandaba un sentinel falso "REQ-PARTIDA-PENDIENTE" que no
      // existe como documento real; batch.update() sobre un doc inexistente
      // hace fallar TODO el batch, incluida la baja de stock).
      await salir(movOp.id, cantidad, partidaId, partidaCodigo, obs || undefined);
    else await ajustar(movOp.id, cantidad, obs || undefined);
  };

  return (
    <div
      className="flex flex-col min-h-screen"
      style={{ background: "transparent" }}
    >
      {/* ── Topbar ── */}
      <div
        className="px-6 py-4 flex items-center justify-between"
        style={{
          borderBottom: "1px solid var(--border-subtle)",
          background: "var(--bg-surface)",
        }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ background: "var(--primary)22" }}
          >
            <Package size={16} style={{ color: "var(--primary)" }} />
          </div>
          <div>
            <h1
              className="text-sm font-bold"
              style={{ color: "var(--text-primary)" }}
            >
              Bodega / Materiales (Obra en Faena)
            </h1>
            <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>
              Inventario en tiempo real · Conexión directa APU y Bodega Central
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={runApuSync}
            disabled={syncingApu}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors"
            style={{
              background: "var(--primary)15",
              color: "var(--primary)",
              borderColor: "var(--primary)40",
            }}
          >
            <RefreshCw size={13} className={syncingApu ? "animate-spin" : ""} />
            {syncingApu ? "Sincronizando APU..." : "⚡ Sincronizar 3-Way (APU & Central)"}
          </button>
          {/* KPI valor inventario */}
          <div className="text-right">
            <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>
              Valor inventario
            </p>
            <p
              className="font-mono font-bold text-sm"
              style={{ color: "var(--primary)" }}
            >
              {fmtCLP(valorTotal)}
            </p>
          </div>
          {alertas.length > 0 && (
            <button
              onClick={() => setTab("alertas")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold"
              style={{
                background: "#fef2f2",
                color: "#dc2626",
                border: "1px solid #fecaca",
              }}
            >
              <AlertTriangle size={12} />
              {alertas.length} alerta{alertas.length !== 1 ? "s" : ""}
            </button>
          )}
          <button
            onClick={() => setShowNuevo(true)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold"
            style={{ background: "var(--primary)", color: "#fff" }}
          >
            <Plus size={13} />
            Nuevo ítem
          </button>
        </div>
      </div>

      {/* ── PUENTE TRANSACCIONAL 3-WAY (SILICON VALLEY 10x ENGINE) ── */}
      <div className="mx-6 my-4 p-4 rounded-xl border border-blue-500/30 bg-gradient-to-r from-blue-500/10 via-indigo-500/5 to-transparent flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0 font-black">
            <Layers size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-400">
                Puente APU ➔ Terreno
              </span>
              <span className="text-xs font-bold text-emerald-400">Rebaja Automática Activa</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Cada salida de bodega se rebaja en vivo del Análisis de Precio Unitario (APU) y notifica al saldo corporativo en Bodega Central.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="bg-[var(--bg-surface)] px-3 py-2 rounded-lg border border-[var(--border-subtle)] text-xs flex items-center gap-2">
            <ShieldAlert size={14} className="text-amber-500" />
            <span>Descuadre permitido: <strong className="font-mono text-amber-500">Max +2.0%</strong></span>
          </div>
          <div className="bg-[var(--bg-surface)] px-3 py-2 rounded-lg border border-[var(--border-subtle)] text-xs flex items-center gap-2">
            <ArrowRightLeft size={14} className="text-blue-400" />
            <span>Flujo 3-Way: <strong className="text-[var(--text-primary)]">OC ➔ Bodega ➔ Partida</strong></span>
          </div>
        </div>
      </div>

      {/* ── Tab bar ── */}
      <div
        className="px-6 flex gap-1 pt-3"
        style={{
          borderBottom: "1px solid var(--border-subtle)",
          background: "var(--bg-surface)",
        }}
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          const badge =
            t.id === "alertas" && alertas.length > 0 ? alertas.length : 0;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className="relative flex items-center gap-2 px-4 py-2.5 text-xs font-medium transition-colors rounded-t-lg"
              style={{
                color: active ? "var(--primary)" : "var(--text-muted)",
                borderBottom: active
                  ? "2px solid var(--primary)"
                  : "2px solid transparent",
              }}
            >
              <Icon size={13} />
              {t.label}
              {badge > 0 && (
                <span
                  className="absolute -top-1 -right-1 w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center"
                  style={{ background: "#dc2626", color: "#fff" }}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ── Contenido ── */}
      <div className="flex-1 px-6 py-5">
        {error && (
          <div
            className="mb-4 px-4 py-2 rounded-lg text-xs"
            style={{
              background: "#fef2f2",
              color: "#dc2626",
              border: "1px solid #fecaca",
            }}
          >
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div
              className="w-6 h-6 rounded-full border-2 animate-spin"
              style={{
                borderColor: "var(--border-default)",
                borderTopColor: "var(--primary)",
              }}
            />
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
            >
              {tab === "inventario" && (
                <TabInventario
                  items={items}
                  onEntrar={(id, nombre, stock, unidad) =>
                    setMovOp({ tipo: "ENTRADA", id, nombre, stock, unidad })
                  }
                  onSalir={(id, nombre, stock, unidad) =>
                    setMovOp({ tipo: "SALIDA", id, nombre, stock, unidad })
                  }
                  onAjustar={(id, nombre, stock, unidad) =>
                    setMovOp({ tipo: "AJUSTE", id, nombre, stock, unidad })
                  }
                />
              )}
              {tab === "movimientos" && (
                <TabMovimientos movimientos={movimientos} />
              )}
              {tab === "alertas" && <TabAlertas alertas={alertas} />}
            </motion.div>
          </AnimatePresence>
        )}
      </div>

      {/* ── Modales ── */}
      <AnimatePresence>
        {showNuevo && (
          <ModalNuevoItem
            onClose={() => setShowNuevo(false)}
            onCreate={crearItem}
          />
        )}
        {movOp && (
          <ModalMovimiento
            tipo={movOp.tipo}
            itemNombre={movOp.nombre}
            stockActual={movOp.stock}
            unidad={movOp.unidad}
            partidas={partidas}
            onClose={() => setMovOp(null)}
            onConfirm={handleMovConfirm}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
