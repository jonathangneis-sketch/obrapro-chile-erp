"use client";

import React from "react";
import { BackLink } from "@/components/kernel/BackLink";

export default function ShellPage() {
  return (
    <div className="flex flex-col gap-8 p-8 min-h-screen" style={{ background: "var(--bg-base)" }}>
      <div className="flex flex-col gap-4">
        <BackLink href="/dashboard/crm" label="Volver al Centro de Operaciones" />
        <h1 className="text-3xl font-black text-gray-900 mt-4 tracking-tight">
          Cotizaciones & Propuestas
        </h1>
        <p className="text-gray-500">Este módulo se encuentra actualmente en desarrollo y estabilización.</p>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl p-12 flex flex-col items-center justify-center text-center mt-4">
        <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center mb-6">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-blue-500">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
          </svg>
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">Módulo en Construcción</h2>
        <p className="text-gray-500 max-w-md">
          Esta vista es un shell temporal para asegurar una navegación sólida sin enlaces rotos mientras se conecta la lógica del negocio principal.
        </p>
      </div>
    </div>
  );
}
