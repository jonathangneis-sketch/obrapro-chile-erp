"use client";

import React from "react";
import { useParams, useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import CuadroCargasSEC from "@/components/engineering/electrico/CuadroCargasSEC";

export default function CuadroCargasPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params?.id as string;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-6 md:p-10 transition-colors duration-300">
      {/* ── HEADER ── */}
      <div className="flex items-center justify-between mb-8">
        <button 
          onClick={() => router.push(`/dashboard/proyectos/${projectId}`)}
          className="flex items-center gap-3 px-5 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-500 dark:text-slate-400 hover:text-engineering-navy dark:hover:text-blue-400 transition-all font-black text-[10px] uppercase tracking-widest shadow-sm"
        >
          <ChevronLeft size={16} /> Volver al Proyecto
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2rem] p-8 shadow-xl">
        <CuadroCargasSEC projectId={projectId} />
      </div>
    </div>
  );
}
