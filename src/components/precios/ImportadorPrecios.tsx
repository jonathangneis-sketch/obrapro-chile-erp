'use client';

import { useState, useRef } from 'react';
import { Upload, Download, CheckCircle, AlertTriangle, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  importarPreciosDesdeXLSX,
  generarPlantillaXLSX,
  type ResultadoImportacion,
} from '@/lib/precios/importadorPrecios';

interface ImportadorPreciosProps {
  onImportacion?: (result: ResultadoImportacion) => void;
}

export function ImportadorPrecios({ onImportacion }: ImportadorPreciosProps) {
  const [resultado, setResultado] = useState<ResultadoImportacion | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const procesar = async (file: File) => {
    if (!file.name.match(/\.(xlsx|xls)$/i)) {
      setError('Solo se aceptan archivos .xlsx o .xls');
      return;
    }
    setCargando(true);
    setError(null);
    setResultado(null);
    try {
      const result = await importarPreciosDesdeXLSX(file);
      setResultado(result);
      onImportacion?.(result);
    } catch (err) {
      setError(String(err));
    } finally {
      setCargando(false);
    }
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void procesar(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void procesar(file);
  };

  return (
    <div
      className="flex flex-col gap-4 p-5 rounded-xl"
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-default)',
      }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Importar catálogo de precios
          </p>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Sube tu XLSX con columnas: Código · Descripción · Unidad · Precio Unitario · Fuente
          </p>
        </div>
        <button
          onClick={generarPlantillaXLSX}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg shrink-0 transition-opacity hover:opacity-80"
          style={{
            background: 'var(--primary-muted)',
            color: 'var(--primary)',
            border: '1px solid var(--border-default)',
          }}
        >
          <Download size={12} />
          Plantilla
        </button>
      </div>

      {/* Drop zone */}
      <div
        className="relative rounded-lg p-6 text-center cursor-pointer transition-all"
        style={{
          border: `2px dashed ${dragging ? 'var(--primary)' : 'var(--border-default)'}`,
          background: dragging ? 'var(--primary-muted)' : 'var(--bg-elevated)',
        }}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls"
          className="hidden"
          onChange={handleFile}
        />
        <Upload size={20} className="mx-auto mb-2" style={{ color: 'var(--text-muted)' }} />
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          {cargando
            ? 'Procesando archivo...'
            : 'Arrastra tu .xlsx aquí o haz clic para seleccionar'}
        </p>
      </div>

      {/* Error */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-start gap-2 rounded-lg px-3 py-2.5 text-xs"
            style={{ background: 'rgba(220,38,38,0.08)', color: '#dc2626', border: '1px solid rgba(220,38,38,0.2)' }}
          >
            <X size={13} className="mt-0.5 shrink-0" />
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Resultado */}
      <AnimatePresence>
        {resultado && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col gap-2"
          >
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1" style={{ color: '#16a34a' }}>
                <CheckCircle size={12} /> {resultado.exitosos.length} importados
              </span>
              <span style={{ color: 'var(--text-muted)' }}>
                {resultado.total} filas totales
              </span>
              {resultado.errores.length > 0 && (
                <span className="flex items-center gap-1" style={{ color: '#d97706' }}>
                  <AlertTriangle size={12} /> {resultado.errores.length} errores
                </span>
              )}
            </div>

            {resultado.errores.length > 0 && (
              <div
                className="rounded p-2 text-xs max-h-24 overflow-y-auto"
                style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
              >
                {resultado.errores.map((e, i) => (
                  <div key={i}>Fila {e.fila}: {e.motivo}</div>
                ))}
              </div>
            )}

            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Fecha de origen registrada: {new Date().toLocaleDateString('es-CL')}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
