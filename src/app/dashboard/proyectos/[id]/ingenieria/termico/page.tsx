"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, Thermometer, Sliders } from "lucide-react";

export default function TermicoPage() {
  const { id } = useParams();

  return (
    <div className="h-full flex flex-col bg-white">
      <div className="border-b border-gray-200 px-6 py-4 flex items-center justify-between bg-white shrink-0">
        <div className="flex items-center gap-4">
          <Link href={`/dashboard/proyectos/${id}/ingenieria`} className="p-2 hover:bg-gray-100 rounded-md text-gray-500 transition-colors">
            <ChevronLeft size={18} />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              Ingeniería Térmica <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 uppercase">NCh 853</span>
            </h1>
            <p className="text-sm text-gray-500">Acondicionamiento y transmitancia (PDA)</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-white bg-black rounded-md hover:bg-gray-900 transition-colors">
            <Thermometer size={16} /> Calcular Transmitancia
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-auto p-6 bg-gray-50">
        <div className="max-w-5xl mx-auto bg-white border border-gray-200 rounded-xl p-6 shadow-sm flex items-start gap-6">
          <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-lg flex items-center justify-center shrink-0">
            <Sliders size={24} />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold text-gray-900 mb-2">Zonificación Reglamentaria</h2>
            <div className="grid grid-cols-3 gap-6">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Zona Térmica (1 a 7)</label>
                <select className="w-full text-sm border border-gray-300 rounded-md p-2 outline-none focus:border-blue-500">
                  <option>Zona 1</option>
                  <option>Zona 2</option>
                  <option>Zona 3</option>
                  <option selected>Zona 4 (Santiago)</option>
                  <option>Zona 5</option>
                  <option>Zona 6</option>
                  <option>Zona 7</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Transmitancia U (W/m2K)</label>
                <input type="number" className="w-full text-sm border border-gray-300 rounded-md p-2 outline-none focus:border-blue-500" defaultValue="1.7" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
