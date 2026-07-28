"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, Calendar, CloudRain, Users, Truck, AlertTriangle, Save, CheckCircle2 } from "lucide-react";

export default function ParteDiarioPage() {
  const { id } = useParams();
  const [fecha, setFecha] = useState(new Date().toISOString().split("T")[0]);

  return (
    <div className="h-full flex flex-col bg-white">
      {/* HEADER */}
      <div className="border-b border-gray-200 px-6 py-4 flex items-center justify-between bg-white shrink-0">
        <div className="flex items-center gap-4">
          <Link href={`/dashboard/proyectos/${id}/ejecucion`} className="p-2 hover:bg-gray-100 rounded-md text-gray-500 transition-colors">
            <ChevronLeft size={18} />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Parte Diario</h1>
            <p className="text-sm text-gray-500">Registro oficial de actividades y recursos en obra</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-md">
            <Calendar size={16} className="text-gray-500" />
            <input 
              type="date" 
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="bg-transparent text-sm font-medium text-gray-700 outline-none"
            />
          </div>
          <button className="flex items-center gap-2 px-4 py-1.5 text-sm font-medium text-white bg-black rounded-md hover:bg-gray-900 transition-colors">
            <Save size={16} />
            Guardar Parte
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto bg-gray-50 p-6">
        <div className="max-w-4xl mx-auto space-y-6">
          
          {/* SECCIÓN: CLIMA */}
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
            <div className="bg-gray-50 px-4 py-3 border-b border-gray-200 flex items-center gap-2">
              <CloudRain size={18} className="text-blue-500" />
              <h2 className="font-bold text-gray-800">Condiciones Climáticas</h2>
            </div>
            <div className="p-4 grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Clima Am</label>
                <select className="w-full text-sm border border-gray-300 rounded-md p-2 outline-none focus:border-blue-500">
                  <option>Despejado</option>
                  <option>Parcial</option>
                  <option>Nublado</option>
                  <option>Lluvia</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Clima Pm</label>
                <select className="w-full text-sm border border-gray-300 rounded-md p-2 outline-none focus:border-blue-500">
                  <option>Despejado</option>
                  <option>Parcial</option>
                  <option>Nublado</option>
                  <option>Lluvia</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Temp. Mínima</label>
                <input type="number" placeholder="°C" className="w-full text-sm border border-gray-300 rounded-md p-2 outline-none focus:border-blue-500" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Temp. Máxima</label>
                <input type="number" placeholder="°C" className="w-full text-sm border border-gray-300 rounded-md p-2 outline-none focus:border-blue-500" />
              </div>
            </div>
          </div>

          {/* SECCIÓN: DOTACIÓN */}
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
            <div className="bg-gray-50 px-4 py-3 border-b border-gray-200 flex items-center gap-2">
              <Users size={18} className="text-green-500" />
              <h2 className="font-bold text-gray-800">Dotación Directa e Indirecta</h2>
            </div>
            <div className="p-4">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="text-xs text-gray-500 uppercase border-b border-gray-200">
                    <th className="pb-2">Especialidad</th>
                    <th className="pb-2 text-center">Presentes</th>
                    <th className="pb-2 text-center">Ausentes</th>
                    <th className="pb-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  <tr>
                    <td className="py-3 font-medium text-gray-800">Carpinteros</td>
                    <td className="py-3 text-center"><input type="number" className="w-16 border rounded p-1 text-center" defaultValue={12} /></td>
                    <td className="py-3 text-center"><input type="number" className="w-16 border rounded p-1 text-center text-red-500" defaultValue={2} /></td>
                    <td className="py-3 text-right font-bold">14</td>
                  </tr>
                  <tr>
                    <td className="py-3 font-medium text-gray-800">Enfierradores</td>
                    <td className="py-3 text-center"><input type="number" className="w-16 border rounded p-1 text-center" defaultValue={8} /></td>
                    <td className="py-3 text-center"><input type="number" className="w-16 border rounded p-1 text-center text-red-500" defaultValue={0} /></td>
                    <td className="py-3 text-right font-bold">8</td>
                  </tr>
                  <tr>
                    <td className="py-3 font-medium text-gray-800">Jornales</td>
                    <td className="py-3 text-center"><input type="number" className="w-16 border rounded p-1 text-center" defaultValue={5} /></td>
                    <td className="py-3 text-center"><input type="number" className="w-16 border rounded p-1 text-center text-red-500" defaultValue={1} /></td>
                    <td className="py-3 text-right font-bold">6</td>
                  </tr>
                </tbody>
              </table>
              <button className="mt-3 text-sm text-blue-600 font-medium hover:underline">+ Agregar Especialidad</button>
            </div>
          </div>

          {/* SECCIÓN: ACTIVIDADES */}
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
            <div className="bg-gray-50 px-4 py-3 border-b border-gray-200 flex items-center gap-2">
              <CheckCircle2 size={18} className="text-purple-500" />
              <h2 className="font-bold text-gray-800">Actividades Realizadas</h2>
            </div>
            <div className="p-4 space-y-3">
              <textarea 
                className="w-full text-sm border border-gray-300 rounded-md p-3 outline-none focus:border-blue-500 min-h-[100px]" 
                placeholder="Describa los avances del día (ej. Hormigonado de losa cielo piso 1, trazado de tabiquerías en piso 2...)"
                defaultValue="Se completa moldaje de muros eje 3. Se recepciona fierro para losa nivel 2. Trazado de instalaciones sanitarias sector sur."
              ></textarea>
            </div>
          </div>

          {/* SECCIÓN: NOVEDADES */}
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm border-l-4 border-l-amber-500">
            <div className="bg-gray-50 px-4 py-3 border-b border-gray-200 flex items-center gap-2">
              <AlertTriangle size={18} className="text-amber-500" />
              <h2 className="font-bold text-gray-800">Novedades y Retrasos</h2>
            </div>
            <div className="p-4 space-y-3">
              <textarea 
                className="w-full text-sm border border-gray-300 rounded-md p-3 outline-none focus:border-blue-500 min-h-[80px]" 
                placeholder="Indique si hubo paros, fallas de maquinaria, accidentes o retrasos de proveedores..."
              ></textarea>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
