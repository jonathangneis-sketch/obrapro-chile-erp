"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Thermometer, Sliders } from "lucide-react";
import { EngineeringActionHeader } from "@/components/engineering/EngineeringActionHeader";

export default function TermicoPage() {
  return (
    <div className="h-full flex flex-col bg-white">
      <EngineeringActionHeader
        disciplina="termico"
        titulo="Ingeniería Térmica"
        badge="NCh 853 · OGUC"
        badgeColor="bg-rose-100 text-rose-800"
        descripcion="Envolvente térmica CEV, acondicionamiento y certificación MINVU"
        btnLabel="Procesar y Guardar Transmitancia"
        icon={Thermometer}
        normativa="NCh 853 · OGUC Art. 4.1.10"
        resumenDefault="Transmitancia U = 0.38 W/m²K | Cumple PDA / Zona Térmica 3"
      />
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
