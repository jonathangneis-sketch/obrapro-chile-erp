'use client';

import React, { useState, useEffect, useCallback, use } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import {
  collection,
  query,
  getDocs,
  addDoc,
  updateDoc,
  doc,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { EstadoDePago } from '@/lib/domain/obra/tipos';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText,
  Plus,
  X,
  CheckCircle2,
  Clock,
  Send,
  Building,
  User,
  Calendar,
  DollarSign
} from 'lucide-react';
import { toast } from 'sonner';

const formatCLP = (val: number) =>
  new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  }).format(val);

const ESTADOS_FLUJO = ['BORRADOR', 'ENVIADO', 'APROBADO', 'PAGADO'];

export default function EstadoPagoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: projectId } = use(params);
  const { user, sesion } = useAuth();
  
  const [items, setItems] = useState<EstadoDePago[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState<Partial<EstadoDePago>>({
    numero: 1,
    periodoDesde: new Date().toISOString().split('T')[0],
    periodoHasta: new Date().toISOString().split('T')[0],
    montoNeto: 0,
    itoFirmante: '',
  });

  const iva = (form.montoNeto || 0) * 0.19;
  const total = (form.montoNeto || 0) + iva;

  const fetchData = useCallback(async () => {
    if (!sesion?.organizationId || !projectId) return;
    try {
      setLoading(true);
      const q = query(
        collection(db, `proyectos/${projectId}/estados_de_pago`),
        orderBy('numero', 'desc')
      );
      const snap = await getDocs(q);
      const docs = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as EstadoDePago[];
      
      setItems(docs);
      if (docs.length > 0) {
        setForm(prev => ({ ...prev, numero: docs[0].numero + 1 }));
      }
    } catch (err) {
      console.error('Error cargando EDPs:', err);
      toast.error('Error al cargar los estados de pago');
    } finally {
      setLoading(false);
    }
  }, [sesion?.organizationId, projectId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((p) => ({
      ...p,
      [name]: name === 'numero' || name === 'montoNeto' ? Number(value) : value,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId || !projectId) return;

    setSaving(true);
    try {
      const docData = {
        ...form,
        proyectoId: projectId,
        organizationId: sesion.organizationId,
        montoNeto: form.montoNeto || 0,
        montoIVA: iva,
        montoTotal: total,
        estado: 'BORRADOR',
        creadoPor: user?.uid || 'unknown',
        creadoEn: new Date().toISOString(),
        version: 1,
        razon: 'Emisión de Estado de Pago',
        _ts: serverTimestamp(),
      };
      
      const docRef = await addDoc(
        collection(db, `proyectos/${projectId}/estados_de_pago`),
        docData
      );
      
      setItems([{ id: docRef.id, ...docData } as EstadoDePago, ...items]);
      setShowModal(false);
      toast.success('Estado de pago creado exitosamente');
    } catch (err) {
      console.error(err);
      toast.error('Error al guardar el estado de pago');
    } finally {
      setSaving(false);
    }
  };

  const avanzarEstado = async (edp: EstadoDePago) => {
    const currentIndex = ESTADOS_FLUJO.indexOf(edp.estado);
    if (currentIndex >= ESTADOS_FLUJO.length - 1) return;
    
    const nextEstado = ESTADOS_FLUJO[currentIndex + 1] as EstadoDePago['estado'];
    
    try {
      await updateDoc(doc(db, `proyectos/${projectId}/estados_de_pago`, edp.id), {
        estado: nextEstado,
        actualizadoPor: user?.uid,
        actualizadoEn: new Date().toISOString()
      });
      
      setItems(items.map(i => i.id === edp.id ? { ...i, estado: nextEstado } : i));
      toast.success(`EDP avanzado a ${nextEstado}`);
    } catch (err) {
      console.error('Error avanzando EDP:', err);
      toast.error('No se pudo cambiar el estado');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-base)]">
        <div className="text-[var(--text-muted)] text-sm font-medium animate-pulse">
          Cargando estados de pago...
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 bg-[var(--bg-base)] min-h-screen">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4"
      >
        <div>
          <h1 className="font-['Sora'] text-2xl md:text-3xl font-bold text-[var(--text-primary)] tracking-tight">
            Estados de Pago
          </h1>
          <p className="text-[var(--text-secondary)] text-sm mt-1.5 flex items-center gap-2">
            <Building size={14} /> Control y trazabilidad de cobros al mandante
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors shadow-sm"
        >
          <Plus size={16} /> Nuevo Estado de Pago
        </button>
      </motion.div>

      {items.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="p-16 text-center bg-[var(--bg-surface)] border border-dashed border-[var(--border-strong)] rounded-2xl"
        >
          <FileText size={48} className="mx-auto mb-4 text-[var(--text-muted)] opacity-50" />
          <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-2">No hay Estados de Pago</h3>
          <p className="text-sm text-[var(--text-muted)]">Crea el primer estado de pago para este proyecto.</p>
        </motion.div>
      ) : (
        <div className="grid gap-5">
          {items.map((edp, i) => (
            <motion.div
              key={edp.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden shadow-sm hover:border-[var(--border-default)] transition-colors"
            >
              <div className="p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                  <div className="flex items-center gap-3 mb-3">
                    <h3 className="text-lg font-bold text-[var(--text-primary)]">
                      EDP N° {edp.numero}
                    </h3>
                    <div className={`px-2.5 py-1 text-xs font-bold rounded-full uppercase tracking-wider border ${
                      edp.estado === 'BORRADOR' ? 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-subtle)]' :
                      edp.estado === 'ENVIADO' ? 'bg-[var(--primary-muted)] text-[var(--primary)] border-[var(--border-focus)]' :
                      edp.estado === 'APROBADO' ? 'bg-[var(--status-success)]/10 text-[var(--status-success)] border-[var(--status-success)]/20' :
                      edp.estado === 'PAGADO' ? 'bg-[var(--status-success)] text-white border-[var(--status-success)]' :
                      'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                    }`}>
                      {edp.estado}
                    </div>
                  </div>
                  
                  <div className="flex flex-wrap gap-4 text-xs font-medium text-[var(--text-secondary)]">
                    <span className="flex items-center gap-1.5 bg-[var(--bg-elevated)] px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)]">
                      <Calendar size={14} />
                      {edp.periodoDesde} al {edp.periodoHasta}
                    </span>
                    {edp.itoFirmante && (
                      <span className="flex items-center gap-1.5 bg-[var(--bg-elevated)] px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)]">
                        <User size={14} />
                        ITO: {edp.itoFirmante}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-end justify-center bg-[var(--bg-base)] border border-[var(--border-subtle)] px-5 py-3 rounded-xl min-w-[180px]">
                  <div className="text-xl font-black font-['JetBrains_Mono'] text-[var(--status-success)]">
                    {formatCLP(edp.montoTotal)}
                  </div>
                  <div className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider mt-1">
                    Monto Total Facturable
                  </div>
                </div>
              </div>

              <div className="bg-[var(--bg-elevated)] px-5 py-4 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center w-full max-w-lg">
                  {ESTADOS_FLUJO.map((step, idx, arr) => {
                    const stepIdx = arr.indexOf(edp.estado);
                    const isCompleted = idx <= stepIdx;
                    const isCurrent = idx === stepIdx;
                    return (
                      <React.Fragment key={step}>
                        <div className="relative z-10 flex flex-col items-center gap-2">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center border-2 text-xs font-bold transition-colors ${
                            isCompleted ? 'bg-[var(--primary)] border-[var(--primary)] text-white' :
                            'bg-[var(--bg-surface)] border-[var(--border-default)] text-[var(--text-muted)]'
                          }`}>
                            {isCompleted ? <CheckCircle2 size={14} /> : idx + 1}
                          </div>
                          <span className={`text-[10px] font-bold uppercase tracking-wider absolute -bottom-5 whitespace-nowrap ${
                            isCurrent ? 'text-[var(--primary)]' :
                            isCompleted ? 'text-[var(--text-primary)]' :
                            'text-[var(--text-muted)]'
                          }`}>
                            {step}
                          </span>
                        </div>
                        {idx < arr.length - 1 && (
                          <div className={`flex-1 h-0.5 mx-2 rounded-full transition-colors ${
                            idx < stepIdx ? 'bg-[var(--primary)]' : 'bg-[var(--border-default)]'
                          }`} />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>

                {edp.estado !== 'PAGADO' && edp.estado !== 'RECHAZADO' && (
                  <button
                    onClick={() => avanzarEstado(edp)}
                    className="flex items-center justify-center gap-2 px-4 py-2 bg-[var(--bg-surface)] border border-[var(--primary)] text-[var(--primary)] rounded-lg text-xs font-bold hover:bg-[var(--primary-muted)] transition-colors"
                  >
                    Avanzar Estado <Send size={14} />
                  </button>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Modal Creación */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowModal(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl bg-[var(--bg-surface)] rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-subtle)] flex flex-col"
            >
              <form onSubmit={handleSave} className="flex flex-col h-full max-h-[90vh]">
                <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] shrink-0">
                  <div>
                    <h2 className="text-lg font-bold text-[var(--text-primary)]">
                      Nuevo Estado de Pago
                    </h2>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Ingresa el detalle para generar el cobro al mandante
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="w-8 h-8 flex items-center justify-center rounded-full bg-[var(--bg-base)] text-[var(--text-muted)] border border-[var(--border-subtle)] hover:border-[var(--border-default)] transition-colors"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="p-6 overflow-y-auto space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                        N° Correlativo
                      </label>
                      <input
                        type="number"
                        name="numero"
                        value={form.numero}
                        onChange={handleChange}
                        required
                        className="w-full px-3.5 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] transition-colors"
                      />
                    </div>
                    
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                        ITO Firmante (Opcional)
                      </label>
                      <input
                        type="text"
                        name="itoFirmante"
                        value={form.itoFirmante}
                        onChange={handleChange}
                        placeholder="Nombre del inspector"
                        className="w-full px-3.5 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] transition-colors"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                        Período Desde
                      </label>
                      <input
                        type="date"
                        name="periodoDesde"
                        value={form.periodoDesde}
                        onChange={handleChange}
                        required
                        className="w-full px-3.5 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] transition-colors"
                      />
                    </div>
                    
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                        Período Hasta
                      </label>
                      <input
                        type="date"
                        name="periodoHasta"
                        value={form.periodoHasta}
                        onChange={handleChange}
                        required
                        className="w-full px-3.5 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] transition-colors"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                      Monto Neto (Avance)
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                        <DollarSign size={16} className="text-[var(--text-muted)]" />
                      </div>
                      <input
                        type="number"
                        name="montoNeto"
                        value={form.montoNeto}
                        onChange={handleChange}
                        required
                        min="0"
                        className="w-full pl-9 pr-3.5 py-3 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-base font-['JetBrains_Mono'] font-semibold text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] transition-colors"
                      />
                    </div>
                  </div>

                  {/* Resumen Finanzas */}
                  <div className="p-5 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl space-y-3">
                    <div className="flex justify-between items-center text-sm text-[var(--text-secondary)]">
                      <span>Subtotal (Neto):</span>
                      <span className="font-['JetBrains_Mono'] font-medium">{formatCLP(form.montoNeto || 0)}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm text-[var(--text-secondary)]">
                      <span>IVA (19%):</span>
                      <span className="font-['JetBrains_Mono'] font-medium">{formatCLP(iva)}</span>
                    </div>
                    <div className="pt-3 mt-3 border-t border-[var(--border-default)] flex justify-between items-end">
                      <span className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">
                        Total Facturable:
                      </span>
                      <span className="text-2xl font-black font-['JetBrains_Mono'] text-[var(--status-success)]">
                        {formatCLP(total)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex justify-end gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="px-5 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2.5 bg-[var(--primary)] text-white rounded-xl text-sm font-bold shadow-sm hover:bg-[var(--primary-hover)] disabled:opacity-70 disabled:cursor-not-allowed transition-colors"
                  >
                    {saving ? 'Guardando...' : 'Crear Estado de Pago'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
