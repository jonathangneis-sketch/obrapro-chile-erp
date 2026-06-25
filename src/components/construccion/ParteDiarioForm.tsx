'use client';

import { useState } from 'react';
import { smartSave } from '@/lib/services/offlineQueueService';
import { ConstructionLayout } from './ConstructionLayout';
import { toast } from 'sonner';
import { Plus, Trash2, ChevronDown, ChevronUp, CheckCircle2, Clock } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { procesarParteDiario } from '@/lib/services/parteDiarioService';

interface AvanceItem { id: string; partida: string; unidad: string; avancePct: number; }
interface ConsumoItem { id: string; material: string; unidad: string; cantidad: number; }
interface TrabajadorItem { id: string; nombre: string; cargo: string; hhNormales: number; hhExtras: number; }
type Clima = 'despejado' | 'nublado' | 'lluvia_leve' | 'lluvia_fuerte' | 'viento_fuerte';
type Turno = 'manana' | 'tarde' | 'noche' | 'completo';

const CLIMAS: { value: Clima; label: string; icon: string }[] = [
  { value: 'despejado', label: 'Despejado', icon: '☀️' },
  { value: 'nublado', label: 'Nublado', icon: '⛅' },
  { value: 'lluvia_leve', label: 'Lluvia leve', icon: '🌦️' },
  { value: 'lluvia_fuerte', label: 'Lluvia fuerte', icon: '🌧️' },
  { value: 'viento_fuerte', label: 'Viento fuerte', icon: '💨' },
];

const TURNOS: { value: Turno; label: string }[] = [
  { value: 'manana', label: 'Manana (06:00-14:00)' },
  { value: 'tarde', label: 'Tarde (14:00-22:00)' },
  { value: 'noche', label: 'Noche (22:00-06:00)' },
  { value: 'completo', label: 'Turno completo' },
];

const CARGOS = ['Maestro 1a', 'Maestro 2a', 'Maestro Hormigonero', 'Capataz', 'Ayudante', 'Peon', 'Electricista', 'Gasfiter', 'Operador Maq.'];
const UNIDADES_AV = ['m2', 'm3', 'm', 'un', 'kg', 'GL', '%'];
const UNIDADES_MAT = ['un', 'kg', 'bolsa', 'm3', 'm2', 'm', 'lt', 'ton'];

const IC = "w-full min-h-[48px] border-2 border-black bg-white text-black text-base font-medium px-3 rounded-md focus:ring-4 focus:ring-yellow-400 focus:border-black outline-none";
const IS = "w-full min-h-[38px] border-2 border-black bg-white text-black text-sm font-medium px-2 rounded focus:ring-2 focus:ring-yellow-400 outline-none font-mono";

function SectionHeader({ num, title, expanded, onToggle }: {
  num: string; title: string; expanded: boolean; onToggle: () => void;
}) {
  return (
    <button type="button" onClick={onToggle}
      className="w-full flex items-center justify-between bg-black text-yellow-400 px-4 py-3 font-black uppercase tracking-wider text-sm">
      <span><span className="text-zinc-400 mr-2">{num}</span>{title}</span>
      {expanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-black uppercase tracking-widest text-zinc-500">{label}</label>
      {children}
    </div>
  );
}

export function ParteDiarioPage({ projectId }: { projectId: string }) {
  const { sesion } = useAuth();
  const hoy = new Date().toISOString().split('T')[0];

  const [fecha, setFecha] = useState(hoy);
  const [turno, setTurno] = useState<Turno>('manana');
  const [clima, setClima] = useState<Clima>('despejado');
  const [tempMin, setTempMin] = useState('');
  const [tempMax, setTempMax] = useState('');
  const [supervisor, setSupervisor] = useState('');

  const [dotMaestros, setDotMaestros] = useState('');
  const [dotAyudantes, setDotAyudantes] = useState('');
  const [dotSubcontratos, setDotSubcontratos] = useState('');

  const [avances, setAvances] = useState<AvanceItem[]>([
    { id: crypto.randomUUID(), partida: '', unidad: 'm2', avancePct: 0 },
  ]);
  const [consumos, setConsumos] = useState<ConsumoItem[]>([
    { id: crypto.randomUUID(), material: '', unidad: 'un', cantidad: 0 },
  ]);
  const [trabajadores, setTrabajadores] = useState<TrabajadorItem[]>([
    { id: crypto.randomUUID(), nombre: '', cargo: 'Maestro 1a', hhNormales: 8, hhExtras: 0 },
  ]);

  const [observaciones, setObservaciones] = useState('');
  const [incidentes, setIncidentes] = useState('');
  const [visitas, setVisitas] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [historial, setHistorial] = useState<{ fecha: string; turno: string; ts: number }[]>(() => {
    if (typeof window === 'undefined') return [];
    const stored = localStorage.getItem(`parte_historial_${projectId}`);
    if (!stored) return [];
    try { return JSON.parse(stored); } catch { return []; }
  });

  const [sec, setSec] = useState({
    enc: true, per: true, av: false, con: false, trab: false, notas: true,
  });

  const toggle = (k: keyof typeof sec) => setSec(p => ({ ...p, [k]: !p[k] }));

  const addAv = () => setAvances(p => [...p, { id: crypto.randomUUID(), partida: '', unidad: 'm2', avancePct: 0 }]);
  const rmAv = (id: string) => setAvances(p => p.filter(a => a.id !== id));
  const upAv = (id: string, f: keyof AvanceItem, v: string | number) =>
    setAvances(p => p.map(a => a.id === id ? { ...a, [f]: v } : a));

  const addCon = () => setConsumos(p => [...p, { id: crypto.randomUUID(), material: '', unidad: 'un', cantidad: 0 }]);
  const rmCon = (id: string) => setConsumos(p => p.filter(c => c.id !== id));
  const upCon = (id: string, f: keyof ConsumoItem, v: string | number) =>
    setConsumos(p => p.map(c => c.id === id ? { ...c, [f]: v } : c));

  const addTrab = () => setTrabajadores(p => [...p, { id: crypto.randomUUID(), nombre: '', cargo: 'Maestro 1a', hhNormales: 8, hhExtras: 0 }]);
  const rmTrab = (id: string) => setTrabajadores(p => p.filter(t => t.id !== id));
  const upTrab = (id: string, f: keyof TrabajadorItem, v: string | number) =>
    setTrabajadores(p => p.map(t => t.id === id ? { ...t, [f]: v } : t));

  const dotTotal = (parseInt(dotMaestros) || 0) + (parseInt(dotAyudantes) || 0) + (parseInt(dotSubcontratos) || 0);
  const hhTotal = trabajadores.reduce((s, t) => s + t.hhNormales + t.hhExtras, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const payload = {
      fecha, turno, clima,
      temperatura: { min: parseFloat(tempMin) || null, max: parseFloat(tempMax) || null },
      supervisor,
      dotacion: dotTotal,
      dotacionDetalle: {
        maestros: parseInt(dotMaestros) || 0,
        ayudantes: parseInt(dotAyudantes) || 0,
        subcontratos: parseInt(dotSubcontratos) || 0,
      },
      avances: avances
        .filter(a => a.partida.trim())
        .map(({ id: _id, ...rest }) => rest),
      consumos: consumos
        .filter(c => c.material.trim())
        .map(({ id: _id, ...rest }) => rest),
      trabajadores: trabajadores
        .filter(t => t.nombre.trim())
        .map(({ id: _id, ...rest }) => rest),
      observaciones: observaciones.trim(),
      incidentes: incidentes.trim(),
      visitas: visitas.trim(),
      registradoEn: new Date().toISOString(),
    };

    const result = await smartSave({ type: 'parte_diario', payload, projectId });
    
    if (sesion?.organizationId) {
      try {
        const parteData = {
          id: crypto.randomUUID(),
          proyectoId: projectId,
          fecha,
          avances: avances.filter(a => a.partida.trim()).map(a => ({ partidaId: a.id, porcentajeRegistrado: a.avancePct })),
          consumos: consumos.filter(c => c.material.trim()).map(c => ({ materialId: c.id, cantidadConsumida: c.cantidad })),
          trabajadores: trabajadores.filter(t => t.nombre.trim()).map(t => ({ trabajadorId: t.id, hhNormales: t.hhNormales, hhExtras: t.hhExtras })),
        };
        await procesarParteDiario(parteData, sesion.organizationId);
      } catch (err) {
        console.error('Error al procesar parte diario:', err);
      }
    }

    setIsSubmitting(false);

    if (result.status === 'online') {
      toast.success('Parte diario guardado en servidor');
    } else {
      toast.info('Guardado localmente — se sincronizara al recuperar conexion');
    }

    const nuevoHist = [{ fecha, turno, ts: Date.now() }, ...historial].slice(0, 5);
    localStorage.setItem(`parte_historial_${projectId}`, JSON.stringify(nuevoHist));
    setHistorial(nuevoHist);

    setObservaciones(''); setIncidentes(''); setVisitas('');
    setAvances([{ id: crypto.randomUUID(), partida: '', unidad: 'm2', avancePct: 0 }]);
    setConsumos([{ id: crypto.randomUUID(), material: '', unidad: 'un', cantidad: 0 }]);
  };

  return (
    <ConstructionLayout>
      <div className="border-b-4 border-black pb-3">
        <h1 className="text-2xl font-black uppercase tracking-tight">Parte Diario de Obra</h1>
        <p className="text-zinc-500 text-sm font-medium mt-0.5">
          Proyecto <span className="font-mono text-black">{projectId.slice(-8).toUpperCase()}</span>
        </p>
      </div>

      {historial.length > 0 && (
        <div className="bg-zinc-50 border-2 border-zinc-200 rounded-md p-3 space-y-1.5">
          <p className="text-xs font-black uppercase tracking-widest text-zinc-400">Ultimos registros</p>
          {historial.map((h, i) => (
            <div key={i} className="flex items-center gap-2 text-sm">
              <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
              <span className="font-mono text-black">{h.fecha}</span>
              <span className="text-zinc-400">.</span>
              <span className="text-zinc-600 capitalize">{h.turno}</span>
              <span className="ml-auto text-zinc-400 text-xs flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {new Date(h.ts).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">

        {/* 01 ENCABEZADO */}
        <div className="border-2 border-black rounded-md overflow-hidden">
          <SectionHeader num="01" title="Encabezado" expanded={sec.enc} onToggle={() => toggle('enc')} />
          {sec.enc && (
            <div className="p-4 space-y-4 bg-white">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Fecha">
                  <input type="date" value={fecha} onChange={e => setFecha(e.target.value)} className={IC} required />
                </Field>
                <Field label="Turno">
                  <select value={turno} onChange={e => setTurno(e.target.value as Turno)} className={IC}>
                    {TURNOS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </Field>
              </div>
              <Field label="Condicion climatica">
                <div className="grid grid-cols-5 gap-2">
                  {CLIMAS.map(c => (
                    <button key={c.value} type="button" onClick={() => setClima(c.value)}
                      className={`flex flex-col items-center gap-1 p-2 border-2 rounded-md text-xs font-bold transition-all ${clima === c.value ? 'border-black bg-yellow-400 text-black' : 'border-zinc-300 bg-white text-zinc-500'}`}>
                      <span className="text-xl">{c.icon}</span>
                      <span className="leading-tight text-center">{c.label}</span>
                    </button>
                  ))}
                </div>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Temp. min (C)">
                  <input type="number" value={tempMin} onChange={e => setTempMin(e.target.value)} placeholder="12" className={IC} />
                </Field>
                <Field label="Temp. max (C)">
                  <input type="number" value={tempMax} onChange={e => setTempMax(e.target.value)} placeholder="24" className={IC} />
                </Field>
              </div>
              <Field label="Supervisor de turno">
                <input type="text" value={supervisor} onChange={e => setSupervisor(e.target.value)} placeholder="Nombre del supervisor" className={IC} />
              </Field>
            </div>
          )}
        </div>

        {/* 02 PERSONAL */}
        <div className="border-2 border-black rounded-md overflow-hidden">
          <SectionHeader num="02" title={`Personal  ${dotTotal > 0 ? dotTotal + ' personas' : '0'}`} expanded={sec.per} onToggle={() => toggle('per')} />
          {sec.per && (
            <div className="p-4 space-y-3 bg-white">
              <div className="grid grid-cols-3 gap-3">
                <Field label="Maestros / Capataces">
                  <input type="number" inputMode="numeric" value={dotMaestros} onChange={e => setDotMaestros(e.target.value)} placeholder="0" className={IC} />
                </Field>
                <Field label="Ayudantes / Peones">
                  <input type="number" inputMode="numeric" value={dotAyudantes} onChange={e => setDotAyudantes(e.target.value)} placeholder="0" className={IC} />
                </Field>
                <Field label="Subcontratos">
                  <input type="number" inputMode="numeric" value={dotSubcontratos} onChange={e => setDotSubcontratos(e.target.value)} placeholder="0" className={IC} />
                </Field>
              </div>
              {dotTotal > 0 && (
                <p className="text-center font-black text-xl border-2 border-black py-2 rounded-md">
                  TOTAL: {dotTotal} PERSONAS
                </p>
              )}
            </div>
          )}
        </div>

        {/* 03 AVANCES */}
        <div className="border-2 border-black rounded-md overflow-hidden">
          <SectionHeader num="03" title="Avance de Actividades" expanded={sec.av} onToggle={() => toggle('av')} />
          {sec.av && (
            <div className="bg-white">
              <div className="grid grid-cols-[1fr_76px_88px_36px] gap-1 px-3 py-2 bg-zinc-900">
                {['Partida / Actividad', 'Unidad', '% Avance', ''].map(h => (
                  <span key={h} className="text-[10px] font-black uppercase tracking-widest text-zinc-400">{h}</span>
                ))}
              </div>
              <div className="divide-y-2 divide-black">
                {avances.map((a, i) => (
                  <div key={a.id} className={`grid grid-cols-[1fr_76px_88px_36px] gap-1 px-3 py-2 items-center ${i % 2 === 0 ? 'bg-white' : 'bg-zinc-50'}`}>
                    <input value={a.partida} onChange={e => upAv(a.id, 'partida', e.target.value)} placeholder="Ej: Losa piso 2" className={IS} />
                    <select value={a.unidad} onChange={e => upAv(a.id, 'unidad', e.target.value)} className={IS}>
                      {UNIDADES_AV.map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                    <input type="number" min="0" max="100" step="0.5" value={a.avancePct}
                      onChange={e => upAv(a.id, 'avancePct', parseFloat(e.target.value) || 0)} className={IS} />
                    <button type="button" onClick={() => rmAv(a.id)} disabled={avances.length === 1}
                      className="w-8 h-8 flex items-center justify-center text-red-600 disabled:opacity-20">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="p-3 border-t-2 border-black">
                <button type="button" onClick={addAv}
                  className="flex items-center gap-2 text-sm font-bold uppercase border-2 border-dashed border-black px-3 py-2 rounded hover:bg-yellow-50 transition-colors">
                  <Plus className="w-4 h-4" /> Agregar actividad
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 04 CONSUMOS */}
        <div className="border-2 border-black rounded-md overflow-hidden">
          <SectionHeader num="04" title="Consumo de Materiales" expanded={sec.con} onToggle={() => toggle('con')} />
          {sec.con && (
            <div className="bg-white">
              <div className="grid grid-cols-[1fr_76px_88px_36px] gap-1 px-3 py-2 bg-zinc-900">
                {['Material', 'Unidad', 'Cantidad', ''].map(h => (
                  <span key={h} className="text-[10px] font-black uppercase tracking-widest text-zinc-400">{h}</span>
                ))}
              </div>
              <div className="divide-y-2 divide-black">
                {consumos.map((c, i) => (
                  <div key={c.id} className={`grid grid-cols-[1fr_76px_88px_36px] gap-1 px-3 py-2 items-center ${i % 2 === 0 ? 'bg-white' : 'bg-zinc-50'}`}>
                    <input value={c.material} onChange={e => upCon(c.id, 'material', e.target.value)} placeholder="Ej: Cemento Portland" className={IS} />
                    <select value={c.unidad} onChange={e => upCon(c.id, 'unidad', e.target.value)} className={IS}>
                      {UNIDADES_MAT.map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                    <input type="number" min="0" step="0.5" value={c.cantidad}
                      onChange={e => upCon(c.id, 'cantidad', parseFloat(e.target.value) || 0)} className={IS} />
                    <button type="button" onClick={() => rmCon(c.id)} disabled={consumos.length === 1}
                      className="w-8 h-8 flex items-center justify-center text-red-600 disabled:opacity-20">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="p-3 border-t-2 border-black">
                <button type="button" onClick={addCon}
                  className="flex items-center gap-2 text-sm font-bold uppercase border-2 border-dashed border-black px-3 py-2 rounded hover:bg-yellow-50 transition-colors">
                  <Plus className="w-4 h-4" /> Agregar material
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 05 TRABAJADORES */}
        <div className="border-2 border-black rounded-md overflow-hidden">
          <SectionHeader num="05" title="Registro HH Trabajadores" expanded={sec.trab} onToggle={() => toggle('trab')} />
          {sec.trab && (
            <div className="bg-white">
              <div className="grid grid-cols-[1fr_110px_68px_68px_36px] gap-1 px-3 py-2 bg-zinc-900">
                {['Nombre', 'Cargo', 'HH Norm.', 'HH Extra', ''].map(h => (
                  <span key={h} className="text-[10px] font-black uppercase tracking-widest text-zinc-400">{h}</span>
                ))}
              </div>
              <div className="divide-y-2 divide-black">
                {trabajadores.map((t, i) => (
                  <div key={t.id} className={`grid grid-cols-[1fr_110px_68px_68px_36px] gap-1 px-3 py-2 items-center ${i % 2 === 0 ? 'bg-white' : 'bg-zinc-50'}`}>
                    <input value={t.nombre} onChange={e => upTrab(t.id, 'nombre', e.target.value)} placeholder="Apellido, Nombre" className={IS} />
                    <select value={t.cargo} onChange={e => upTrab(t.id, 'cargo', e.target.value)} className={IS}>
                      {CARGOS.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <input type="number" min="0" max="24" step="0.5" value={t.hhNormales}
                      onChange={e => upTrab(t.id, 'hhNormales', parseFloat(e.target.value) || 0)} className={IS} />
                    <input type="number" min="0" max="12" step="0.5" value={t.hhExtras}
                      onChange={e => upTrab(t.id, 'hhExtras', parseFloat(e.target.value) || 0)} className={IS} />
                    <button type="button" onClick={() => rmTrab(t.id)} disabled={trabajadores.length === 1}
                      className="w-8 h-8 flex items-center justify-center text-red-600 disabled:opacity-20">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="p-3 border-t-2 border-black flex items-center justify-between">
                <button type="button" onClick={addTrab}
                  className="flex items-center gap-2 text-sm font-bold uppercase border-2 border-dashed border-black px-3 py-2 rounded hover:bg-yellow-50 transition-colors">
                  <Plus className="w-4 h-4" /> Agregar trabajador
                </button>
                <span className="text-xs font-mono font-bold text-zinc-500">HH totales: {hhTotal.toFixed(1)}</span>
              </div>
            </div>
          )}
        </div>

        {/* 06 NOTAS */}
        <div className="border-2 border-black rounded-md overflow-hidden">
          <SectionHeader num="06" title="Observaciones e Incidentes" expanded={sec.notas} onToggle={() => toggle('notas')} />
          {sec.notas && (
            <div className="p-4 space-y-4 bg-white">
              <Field label="Avances y observaciones del dia">
                <textarea value={observaciones} onChange={e => setObservaciones(e.target.value)}
                  placeholder="Describa los trabajos ejecutados, avances principales, condiciones generales..."
                  rows={4} className={`${IC} resize-none py-2`} />
              </Field>
              <Field label="Incidentes / Accidentes / No conformidades">
                <textarea value={incidentes} onChange={e => setIncidentes(e.target.value)}
                  placeholder="Registre cualquier incidente de seguridad, accidente o no conformidad (SSIA/ISP)..."
                  rows={3} className={`${IC} resize-none py-2`} />
              </Field>
              <Field label="Visitas a obra (ITO, mandante, inspectores)">
                <textarea value={visitas} onChange={e => setVisitas(e.target.value)}
                  placeholder="Nombre, cargo, institucion y hora de llegada/salida..."
                  rows={2} className={`${IC} resize-none py-2`} />
              </Field>
            </div>
          )}
        </div>

        <button type="submit" disabled={isSubmitting}
          className="w-full min-h-[64px] bg-black text-yellow-400 text-xl font-black uppercase tracking-wider rounded-md border-2 border-black active:bg-zinc-800 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
          {isSubmitting ? 'Procesando...' : 'Registrar Parte Diario'}
        </button>

        <p className="text-center text-xs text-zinc-400">
          Se sincronizara automaticamente si hay conexion. Sin senal, queda en cola local.
        </p>
      </form>
    </ConstructionLayout>
  );
}
