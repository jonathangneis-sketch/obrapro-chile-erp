"use client";

import React, { useState } from "react";
import { Search, Filter, FileText, FileWarning, Eye, UserPlus, AlertCircle, Upload, CheckCircle } from "lucide-react";
import { toast } from "sonner";
import ExpedienteDrawer from "@/components/rrhh/ExpedienteDrawer";
import { crearTrabajador, importarNominaPrevired } from "@/app/actions/rrhh";

const MOCK_WORKERS = [
  { id: 1, rut: "18.234.567-K", name: "Carlos Soto Pinto", role: "Jefe de Obra", site: "Edificio Costanera", status: "Activo", entryDate: "12-03-2023", contract: "Indefinido" },
  { id: 2, rut: "19.555.222-1", name: "María González", role: "Prevencionista", site: "Parque Bicentenario", status: "Activo", entryDate: "05-01-2024", contract: "Indefinido" },
  { id: 3, rut: "17.111.999-4", name: "Juan Pérez", role: "Jornal", site: "Edificio Costanera", status: "Licencia", entryDate: "10-06-2023", contract: "Faena" },
  { id: 4, rut: "15.444.333-2", name: "Luis Martínez", role: "Carpintero", site: "Condominio Sur", status: "Activo", entryDate: "20-02-2024", contract: "Plazo Fijo" },
];

export default function DirectorioPage() {
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedWorker, setSelectedWorker] = useState<any>(null);

  // Formulario State
  const [rut, setRut] = useState("");
  const [salud, setSalud] = useState("fonasa");
  const [isapreUF, setIsapreUF] = useState("");
  const [isPending, startTransition] = useState(false);

  const handleCrearTrabajador = async () => {
    startTransition(true);
    const res = await crearTrabajador({ rut, saludTipo: salud, saludMontoUF: parseFloat(isapreUF), jornada: 42 });
    startTransition(false);
    
    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message);
      setModalOpen(false);
    }
  };

  const [isImporting, setIsImporting] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = event.target?.result as string;
      
      const res = await importarNominaPrevired(content);
      setIsImporting(false);

      if (res.success) {
        toast.success(`Carga masiva exitosa. ${res.data?.insertados} trabajadores procesados.`, {
          icon: <CheckCircle className="text-emerald-500" />,
          duration: 6000
        });
        // Aquí refrescaríamos la lista de MOCK_WORKERS desde la DB
      } else {
        toast.error(res.error);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="flex flex-col gap-8 p-6 md:p-12 min-h-screen bg-zinc-50 dark:bg-[#050505]">
      <div className="max-w-[1400px] mx-auto w-full flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mt-2">
          <div>
            <h1 className="text-3xl font-black text-zinc-900 dark:text-white tracking-tight">
              Directorio de Trabajadores
            </h1>
            <p className="text-zinc-500 dark:text-zinc-400 mt-2 max-w-3xl text-sm leading-relaxed">
              Bienvenido al índice general de tu equipo. Usa esta pantalla como agenda para buscar rápidamente a un trabajador.<br/>
              <span className="text-blue-600 dark:text-blue-400 font-semibold">💡 Tip de uso: </span>
              Para gestionar los contratos de alguien, ver sus liquidaciones o subir un documento escaneado (EPP, ODI), 
              busca su nombre en la tabla y haz clic en el icono de <strong>"Ver Expediente Digital"</strong>.
            </p>
          </div>
          <div className="flex gap-2">
            <label className="inline-flex items-center justify-center gap-2 px-4 py-3 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-900 dark:text-white font-bold rounded-xl transition-colors cursor-pointer border border-zinc-200 dark:border-zinc-700 shadow-sm">
              <Upload size={18} className={isImporting ? "animate-bounce" : ""} />
              {isImporting ? "Procesando..." : "Importar Previred"}
              <input type="file" accept=".txt,.csv" className="hidden" onChange={handleFileUpload} disabled={isImporting} />
            </label>
            <button 
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 font-bold rounded-xl shadow-sm hover:scale-[1.02] transition-transform"
            >
              <UserPlus size={18} />
              Nuevo Trabajador
            </button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="relative w-full md:max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
            <input 
              type="text" 
              placeholder="Buscar por nombre o RUT..."
              className="w-full pl-10 pr-4 py-2.5 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-700 rounded-xl text-sm focus:outline-none focus:border-blue-500 transition-colors"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-3 w-full md:w-auto">
            <button className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 rounded-xl hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors">
              <Filter size={16} /> Filtros
            </button>
          </div>
        </div>

        {/* Data Grid */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 dark:bg-zinc-900/50 border-b border-zinc-200 dark:border-zinc-800">
                <tr>
                  <th className="px-6 py-4 font-bold text-zinc-900 dark:text-zinc-100">Trabajador</th>
                  <th className="px-6 py-4 font-bold text-zinc-900 dark:text-zinc-100">RUT</th>
                  <th className="px-6 py-4 font-bold text-zinc-900 dark:text-zinc-100">Cargo / Obra</th>
                  <th className="px-6 py-4 font-bold text-zinc-900 dark:text-zinc-100">Contrato</th>
                  <th className="px-6 py-4 font-bold text-zinc-900 dark:text-zinc-100 text-center">Estado</th>
                  <th className="px-6 py-4 font-bold text-zinc-900 dark:text-zinc-100 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/50">
                {MOCK_WORKERS.filter(w => w.name.toLowerCase().includes(search.toLowerCase()) || w.rut.includes(search)).map((worker) => (
                  <tr key={worker.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/20 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="font-bold text-zinc-900 dark:text-white">{worker.name}</div>
                      <div className="text-xs text-zinc-500">Ingreso: {worker.entryDate}</div>
                    </td>
                    <td className="px-6 py-4 font-medium text-zinc-600 dark:text-zinc-400">{worker.rut}</td>
                    <td className="px-6 py-4">
                      <div className="font-semibold text-zinc-700 dark:text-zinc-300">{worker.role}</div>
                      <div className="text-xs text-zinc-500">{worker.site}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="px-2.5 py-1 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 rounded-md text-xs font-semibold">
                        {worker.contract}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                        worker.status === 'Activo' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400' :
                        worker.status === 'Licencia' ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400' :
                        'bg-zinc-100 text-zinc-700'
                      }`}>
                        {worker.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => setSelectedWorker(worker)} className="p-2 text-zinc-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-colors" title="Expediente Digital">
                          <Eye size={18} />
                        </button>
                        <button onClick={() => toast.success("Redactando contrato...")} className="p-2 text-zinc-400 hover:text-zinc-900 rounded-lg transition-colors" title="Contrato">
                          <FileText size={18} />
                        </button>
                        <button onClick={() => toast.success("Generando finiquito...")} className="p-2 text-zinc-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors" title="Iniciar Finiquito">
                          <FileWarning size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal Nuevo Trabajador */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 w-full max-w-2xl rounded-[2rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
              <h3 className="text-xl font-bold text-zinc-900 dark:text-white">Alta de Trabajador</h3>
              <button onClick={() => setModalOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-500 transition-colors">
                ×
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto space-y-6">
              {/* INFORMACIÓN BÁSICA Y CONTACTO */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">RUT (Obligatorio)*</label>
                  <input type="text" value={rut} onChange={e => setRut(e.target.value)} className="w-full px-4 py-2.5 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:border-blue-500 outline-none" placeholder="12.345.678-9" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Nombres y Apellidos*</label>
                  <input type="text" className="w-full px-4 py-2.5 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:border-blue-500 outline-none" placeholder="Ej. Juan Pérez" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Correo Electrónico Personal*</label>
                  <input type="email" placeholder="ej: juan.perez@gmail.com" required className="w-full px-4 py-2.5 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:border-blue-500 outline-none" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Nivel de Estudios (LRE)*</label>
                  <select required className="w-full px-4 py-2.5 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:border-blue-500 outline-none">
                    <option value="BASICA_INCOMPLETA">Educación Básica Incompleta</option>
                    <option value="BASICA_COMPLETA">Educación Básica Completa</option>
                    <option value="MEDIA_COMPLETA">Educación Media Completa</option>
                    <option value="TECNICO_SUPERIOR">Técnico Nivel Superior</option>
                    <option value="UNIVERSITARIO">Universitario</option>
                  </select>
                </div>
              </div>

              {/* UBICACIÓN */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-zinc-100 dark:border-zinc-800 pt-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Región*</label>
                  <select required className="w-full px-4 py-2.5 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:border-blue-500 outline-none">
                    <option>Metropolitana de Santiago</option>
                    <option>Valparaíso</option>
                    <option>Biobío</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Comuna (Subdere)*</label>
                  <select required className="w-full px-4 py-2.5 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:border-blue-500 outline-none">
                    <option>Pudahuel</option>
                    <option>Santiago Centro</option>
                    <option>Maipú</option>
                  </select>
                </div>
              </div>

              {/* SEGURIDAD OBRA (EPP) */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 border-t border-zinc-100 dark:border-zinc-800 pt-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Talla Zapatos</label>
                  <input type="number" placeholder="ej: 41" className="w-full px-4 py-2.5 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:border-blue-500 outline-none" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Talla Ropa</label>
                  <select className="w-full px-4 py-2.5 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:border-blue-500 outline-none">
                    <option value="S">S</option>
                    <option value="M">M</option>
                    <option value="L">L</option>
                    <option value="XL">XL</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Sangre</label>
                  <input type="text" placeholder="ej: O+" className="w-full px-4 py-2.5 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:border-blue-500 outline-none" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Lic. Conducir</label>
                  <select className="w-full px-4 py-2.5 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:border-blue-500 outline-none">
                    <option value="NO">No tiene</option>
                    <option value="B">Clase B (Autos)</option>
                    <option value="A2">Clase A2 (Taxis)</option>
                    <option value="A4">Clase A4 (Carga)</option>
                    <option value="D">Clase D (Maquinaria)</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-zinc-100 dark:border-zinc-800 flex justify-end gap-3 bg-zinc-50/50 dark:bg-zinc-900/50">
              <button onClick={() => setModalOpen(false)} className="px-5 py-2.5 font-bold text-zinc-600 hover:bg-zinc-100 rounded-xl transition-colors">
                Cancelar
              </button>
              <button 
                onClick={() => {
                  toast.success("Ficha guardada exitosamente en el sistema.");
                  setModalOpen(false);
                }}
                disabled={isPending}
                className="px-5 py-2.5 bg-blue-600 text-white font-bold rounded-xl shadow-sm hover:bg-blue-700 transition-colors disabled:opacity-50"
              >
                {isPending ? "Guardando..." : "Guardar Ficha Limpia"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Drawer de Expediente */}
      <ExpedienteDrawer 
        isOpen={!!selectedWorker} 
        onClose={() => setSelectedWorker(null)} 
        trabajador={selectedWorker} 
      />
    </div>
  );
}
