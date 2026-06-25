const fs = require('fs');
const path = require('path');

const write = (relPath, content) => {
  const fullPath = path.join(__dirname, '..', '..', relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content.trim() + '\n');
  console.log('Created:', fullPath);
};

// 1. timelineEngine.ts
write('src/lib/domain/programacion/timelineEngine.ts', `
export interface RecursoAsignado {
  tipo: 'trabajador' | 'equipo' | 'subcontrato';
  entidadId: string;
  hhDiarias: number;
  costoUnitario: number;
}

export interface NodoGantt {
  tareaId: string;
  partidaId: string;
  duracionDias: number;
  predecesoras: string[];
  recursos: RecursoAsignado[];
  avanceReal: number;
  holgura: number;
  inicioEstimado?: Date;
  terminoEstimado?: Date;
}

export interface AlertaGantt {
  tipo: 'RUTA_CRITICA' | 'ATRASO_CASCADA' | 'RECURSO_SOBREASIGNADO' | 'COSTO_SUPERADO' | 'FECHA_LIMITE_EN_RIESGO';
  tareaId: string;
  mensaje: string;
  impactoDias: number;
  impactoCosto: number;
  nivel: 'critico' | 'advertencia';
}

export function calcularRutaCritica(tareas: NodoGantt[]): {
  rutaCritica: string[];
  duracionTotal: number;
  tareasAtrasadas: string[];
  alertas: AlertaGantt[];
} {
  // Mock CPM Algorithm
  const rutaCritica = tareas.filter(t => t.holgura === 0).map(t => t.tareaId);
  const duracionTotal = tareas.reduce((acc, t) => acc + t.duracionDias, 0); // Simplified
  return {
    rutaCritica,
    duracionTotal,
    tareasAtrasadas: [],
    alertas: []
  };
}

export function simularEfectoDomino(
  tareas: NodoGantt[],
  tareaAfectadaId: string,
  diasAtraso: number
): {
  tareasImpactadas: { tareaId: string; nuevaFecha: Date; diasAtraso: number }[];
  impactoCostoTotal: number;
  nuevaFechaTermino: Date;
  alertas: AlertaGantt[];
} {
  // Mock Domino Effect
  const afectadas = tareas.filter(t => t.predecesoras.includes(tareaAfectadaId));
  const ahora = new Date();
  ahora.setDate(ahora.getDate() + diasAtraso);

  return {
    tareasImpactadas: afectadas.map(t => ({
      tareaId: t.tareaId,
      nuevaFecha: ahora,
      diasAtraso
    })),
    impactoCostoTotal: 150000 * diasAtraso,
    nuevaFechaTermino: ahora,
    alertas: [{
      tipo: 'ATRASO_CASCADA',
      tareaId: tareaAfectadaId,
      mensaje: \`Atraso en cascada detectado. Afecta a \${afectadas.length} tareas.\`,
      impactoDias: diasAtraso,
      impactoCosto: 150000 * diasAtraso,
      nivel: 'critico'
    }]
  };
}

export function sugerirReplanificacion(
  tareas: NodoGantt[],
  restricciones: { fechaLimite: Date; presupuestoMaximo: number; trabajadoresDisponibles: number }
): NodoGantt[] {
  return [...tareas];
}
`);

// 2. useGanttSimulator.ts
write('src/hooks/useGanttSimulator.ts', `
import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { calcularRutaCritica, simularEfectoDomino, NodoGantt } from '@/lib/domain/programacion/timelineEngine';

export const useGanttSimulator = (proyectoId: string) => {
  // Mock React Query
  const { data: tareas } = useQuery<NodoGantt[]>({
    queryKey: ['gantt_tareas', proyectoId],
    queryFn: async () => [],
    initialData: []
  });

  const [modoSimulacion, setModoSimulacion] = useState(false);
  const [tareasSimuladas, setTareasSimuladas] = useState<{ tareaId: string; nuevaFecha: Date; diasAtraso: number }[]>([]);
  const [impactoEstimado, setImpactoEstimado] = useState<any>(null);

  const simularAtraso = (tareaId: string, dias: number) => {
    const resultado = simularEfectoDomino(tareas ?? [], tareaId, dias);
    setTareasSimuladas(resultado.tareasImpactadas);
    setImpactoEstimado(resultado);
    return resultado;
  };

  const confirmarReplanificacion = async () => {
    // Implement Batch Write here
    setModoSimulacion(false);
    setTareasSimuladas([]);
    setImpactoEstimado(null);
  };

  const rutaCritica = useMemo(() => calcularRutaCritica(tareas ?? []), [tareas]);

  return {
    tareas,
    tareasSimuladas,
    modoSimulacion,
    rutaCritica,
    impactoEstimado,
    simularAtraso,
    confirmarReplanificacion,
    activarSimulacion: () => setModoSimulacion(true),
    cancelarSimulacion: () => {
      setTareasSimuladas([]);
      setImpactoEstimado(null);
      setModoSimulacion(false);
    }
  };
};
`);

// 3. useAlertas.ts
write('src/hooks/useAlertas.ts', `
import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Alerta } from '@/types/core';

export const useAlertas = (organizationId: string | undefined) => {
  const [alertas, setAlertas] = useState<Alerta[]>([]);

  useEffect(() => {
    if (!organizationId) return;

    const q = query(
      collection(db, \`alertas/\${organizationId}/items\`),
      where('resuelta', '==', false)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Alerta));
      // Ordenar localmente: crítico > advertencia > info
      const order = { critico: 0, advertencia: 1, info: 2 };
      data.sort((a, b) => order[a.nivel] - order[b.nivel]);
      setAlertas(data);
    });

    return () => unsubscribe();
  }, [organizationId]);

  return {
    alertas,
    alertasCriticas: alertas.filter(a => a.nivel === 'critico'),
    totalSinResolver: alertas.length,
    resolverAlerta: async (id: string) => { /* Update doc in firestore */ },
    ignorarAlerta: async (id: string) => { /* Update doc to resuelta */ }
  };
};
`);

// 4. alertasService.ts
write('src/lib/services/alertasService.ts', `
import { db } from '@/lib/firebase';
import { collection, addDoc, Timestamp } from 'firebase/firestore';
import { Alerta, ModuloOrigen } from '@/types/core';

export async function generarAlertaStockMinimo(materialId: string, stockActual: number, orgId: string) {
  await addDoc(collection(db, \`alertas/\${orgId}/items\`), {
    tipo: 'STOCK_MINIMO',
    nivel: 'critico',
    mensaje: \`Stock bajo mínimo para material \${materialId} (\${stockActual} restantes)\`,
    modulo: 'bodega',
    entidadId: materialId,
    url: \`/dashboard/abastecimiento/bodega-central?material=\${materialId}\`,
    resuelta: false,
    creadoEn: Timestamp.now()
  });
}

export async function generarAlertaPartidaAtrasada(tareaId: string, diasAtraso: number, orgId: string) {
  await addDoc(collection(db, \`alertas/\${orgId}/items\`), {
    tipo: 'PARTIDA_ATRASADA',
    nivel: 'advertencia',
    mensaje: \`Partida \${tareaId} presenta atraso de \${diasAtraso} días\`,
    modulo: 'gantt',
    entidadId: tareaId,
    url: \`/dashboard/proyectos/herramientas/programacion?tarea=\${tareaId}\`,
    resuelta: false,
    creadoEn: Timestamp.now()
  });
}
`);

// 5. AlertasPanel.tsx
write('src/components/layout/AlertasPanel.tsx', `
import React, { useState } from 'react';
import { useAlertas } from '@/hooks/useAlertas';
import { Bell, X, AlertTriangle, Info, Package, ExternalLink } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import Link from 'next/link';

export function AlertasPanel() {
  const { sesion } = useAuth();
  const { alertas, alertasCriticas, totalSinResolver, resolverAlerta } = useAlertas(sesion?.organizationId);
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button onClick={() => setOpen(true)} className="relative p-2 text-zinc-600 hover:bg-zinc-100 rounded-full transition-colors">
        <Bell size={20} />
        {alertasCriticas.length > 0 && (
          <span className="absolute top-0 right-0 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
            {alertasCriticas.length}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 bg-black/20 z-40" onClick={() => setOpen(false)} />
          <div className="fixed top-0 right-0 h-full w-[400px] bg-white shadow-2xl z-50 flex flex-col animate-in slide-in-from-right duration-200 border-l border-zinc-200">
            <div className="p-4 border-b border-zinc-200 flex justify-between items-center bg-zinc-50">
              <h2 className="font-bold flex items-center gap-2">
                <Bell size={18} className="text-zinc-600" /> Alertas Globales
                <span className="bg-zinc-200 text-zinc-700 text-xs px-2 py-0.5 rounded-full">{totalSinResolver}</span>
              </h2>
              <button onClick={() => setOpen(false)} className="p-1 hover:bg-zinc-200 rounded-full"><X size={18} /></button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {alertas.length === 0 ? (
                <div className="text-center py-10 text-zinc-400">
                  <CheckCircle size={32} className="mx-auto mb-2 opacity-50" />
                  <p className="text-sm">Todo en orden. No hay alertas.</p>
                </div>
              ) : (
                alertas.map(a => (
                  <div key={a.id} className={\`border p-4 rounded-lg shadow-sm \${a.nivel === 'critico' ? 'border-red-200 bg-red-50' : a.nivel === 'advertencia' ? 'border-amber-200 bg-amber-50' : 'border-blue-200 bg-blue-50'}\`}>
                    <div className="flex gap-3">
                      <div className="mt-1">
                        {a.nivel === 'critico' ? <AlertTriangle size={18} className="text-red-500" /> : <Info size={18} className="text-amber-500" />}
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-start">
                          <h4 className={\`text-sm font-bold \${a.nivel === 'critico' ? 'text-red-900' : 'text-amber-900'}\`}>
                            {a.tipo.replace(/_/g, ' ')} — {a.modulo.toUpperCase()}
                          </h4>
                          <span className="text-[10px] text-zinc-500">Hace instantes</span>
                        </div>
                        <p className="text-xs text-zinc-700 mt-1">{a.mensaje}</p>
                        
                        <div className="flex gap-2 mt-3">
                          <Link href={a.url} onClick={() => setOpen(false)} className="text-[10px] font-bold uppercase bg-white border border-zinc-200 px-2 py-1 rounded shadow-sm hover:bg-zinc-50 flex items-center gap-1">
                            <ExternalLink size={12} /> Ver Detalle
                          </Link>
                          <button onClick={() => resolverAlerta(a.id)} className="text-[10px] font-bold uppercase bg-zinc-900 text-white px-2 py-1 rounded shadow-sm hover:bg-zinc-800">
                            Ignorar
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
// Stub component
import { CheckCircle } from 'lucide-react';
`);

// 6. Cloud function stub
write('functions/src/index.ts', \`
import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

admin.initializeApp();

exports.verificacionDiaria = functions.pubsub
  .schedule('0 8 * * *')
  .timeZone('America/Santiago')
  .onRun(async (context) => {
    console.log("Ejecutando verificación diaria de Obra Pro...");
    // 1. verificarPermisosDOM()
    // 2. verificarFacturasVencidas()
    // 3. verificarLiquidacionesPendientes()
    // 4. verificarTrabajadoresSinContrato()
  });
\`);
