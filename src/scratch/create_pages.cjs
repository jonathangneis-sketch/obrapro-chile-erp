const fs = require('fs');
const path = require('path');

const pages = [
  "empresa/perfil",
  "empresa/sucursales",
  "empresa/documentos",
  "crm/pipeline",
  "crm/clientes",
  "crm/contratos",
  "legal/permisos-dom",
  "legal/expediente",
  "legal/recepciones",
  "legal/ito",
  "rrhh/trabajadores",
  "rrhh/contratos",
  "rrhh/vacaciones",
  "rrhh/finiquitos",
  "rrhh/sence",
  "configuracion/integraciones"
];

const basePath = path.join(__dirname, '..', '..', 'src', 'app', 'dashboard');

const template = (title) => `"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";

// Un ErrorBoundary básico local para cumplir con las reglas (lo ideal es usar error.tsx en Next.js App Router, pero agregamos este wrapper para el contenido).
class LocalErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-red-50 text-red-700 rounded-md border border-red-200">
          <h2 className="font-bold text-lg">Error en el módulo</h2>
          <p className="text-sm">{this.state.error?.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

function ${title.replace(/[^a-zA-Z]/g, '')}Module() {
  const { sesion } = useAuth();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState([]);

  useEffect(() => {
    async function loadData() {
      if (!sesion?.organizationId) return;
      try {
        setLoading(true);
        // Regla: organizationId en TODAS las queries Firestore
        const q = query(
          collection(db, "demo_collection"),
          where("organizationId", "==", sesion.organizationId)
        );
        // const snapshot = await getDocs(q);
        // setData(snapshot.docs.map(d => d.data()));
        
        // Simular carga
        await new Promise(r => setTimeout(r, 600));
      } catch (error) {
        toast.error("Error al cargar los datos");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [sesion?.organizationId]);

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 bg-zinc-200 dark:bg-zinc-800 rounded w-1/4"></div>
        <div className="h-64 bg-zinc-100 dark:bg-zinc-900 rounded border border-zinc-200 dark:border-zinc-800"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-zinc-900 dark:text-zinc-100">
      <h1 className="text-2xl font-bold tracking-tight">${title}</h1>
      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6">
        <p className="text-zinc-500 dark:text-zinc-400">Módulo en construcción...</p>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <LocalErrorBoundary>
      <Toaster position="top-right" />
      <div className="p-6 md:p-8 max-w-7xl mx-auto">
        <${title.replace(/[^a-zA-Z]/g, '')}Module />
      </div>
    </LocalErrorBoundary>
  );
}
`;

pages.forEach(p => {
  const parts = p.split('/');
  const moduleName = parts.pop();
  const title = moduleName.charAt(0).toUpperCase() + moduleName.slice(1).replace('-', ' ');
  
  const fullDirPath = path.join(basePath, ...parts, moduleName);
  const filePath = path.join(fullDirPath, 'page.tsx');
  
  fs.mkdirSync(fullDirPath, { recursive: true });
  fs.writeFileSync(filePath, template(title));
  console.log('Created:', filePath);
});
