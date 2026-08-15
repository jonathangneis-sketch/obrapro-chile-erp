"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import { fechaCL } from "@/lib/shared/trabajador";
import { Building2, ChevronRight, Loader2, Upload, BookOpen, Shield, Scale, ClipboardList, Users, ExternalLink } from "lucide-react";
import Link from "next/link";

/**
 * Vista de cumplimiento documental laboral.
 *
 * Lee la MISMA colección que el módulo Empresa (`organizaciones/{orgId}/documentos`,
 * vía `organizacionRepository.listDocumentos`) y la contrasta contra la lista de
 * documentos que la normativa laboral chilena exige tener vigentes. La carga de
 * archivos se hace en `/dashboard/empresa/documentos`, que ya tiene el formulario
 * real — aquí solo se verifica cumplimiento, para no tener dos CRUD paralelos
 * escribiendo la misma colección.
 *
 * Nota (2026-08-13): esta página antes llamaba a `listTratos()` — los tratos a
 * trato de obra, que no tienen relación con documentos legales — y descartaba
 * el resultado con `.then(() => setDocs([]))`, por lo que el estado de
 * cumplimiento mostraba todo "Pendiente" sin importar la realidad.
 */
interface DocumentoOrganizacion {
  id: string;
  nombre?: string;
  tipo?: string;
  fechaEmision?: string;
  fechaVencimiento?: string;
  archivoURL?: string;
}

/**
 * Documentos laborales exigibles. `match` son los términos que se buscan en el
 * `nombre`/`tipo` del documento cargado para darlo por cumplido.
 */
const CATEGORIAS_BASE = [
  { key: "reglamento", label: "Reglamento Interno de Orden, Higiene y Seguridad", icon: BookOpen, normativa: "Art. 153 Código del Trabajo", required: true, match: ["reglamento interno", "rioh"] },
  { key: "politica_alcohol", label: "Política de Alcohol y Drogas", icon: Shield, normativa: "Art. 154 Código del Trabajo", required: true, match: ["alcohol", "droga"] },
  { key: "protocolo_violencia", label: "Protocolo de Prevención del Acoso (Ley Karin)", icon: Scale, normativa: "Ley N°21.643", required: true, match: ["acoso", "karin", "violencia"] },
  { key: "politica_sst", label: "Política de Seguridad y Salud en el Trabajo", icon: Shield, normativa: "Ley N°16.744", required: true, match: ["seguridad y salud", "sst", "prevencion"] },
  { key: "procedimientos", label: "Manual de Procedimientos Operacionales", icon: ClipboardList, normativa: "Interno / ISO 45001", required: false, match: ["procedimiento", "manual"] },
  { key: "organigrama", label: "Organigrama de la Empresa", icon: Users, normativa: "Uso interno", required: false, match: ["organigrama"] },
];

function buscarDocumento(
  docs: DocumentoOrganizacion[],
  terminos: string[],
): DocumentoOrganizacion | undefined {
  return docs.find((d) => {
    const texto = `${d.nombre ?? ""} ${d.tipo ?? ""}`.toLowerCase();
    return terminos.some((t) => texto.includes(t));
  });
}

export default function DocumentosEmpresaRRHHPage() {
  const { sesion } = useAuth();
  const [docs, setDocs] = useState<DocumentoOrganizacion[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!sesion?.organizationId) {
      setLoading(false);
      return;
    }
    organizacionRepository
      .listDocumentos(sesion.organizationId)
      .then((data) => setDocs(data as DocumentoOrganizacion[]))
      .catch(() => setDocs([]))
      .finally(() => setLoading(false));
  }, [sesion]);

  const obligatorios = CATEGORIAS_BASE.filter((c) => c.required);
  const cumplidos = obligatorios.filter((c) => buscarDocumento(docs, c.match)).length;

  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] pb-24 font-sans">
      <div className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
            <Link href="/dashboard/rrhh" className="hover:text-[var(--text-primary)] transition-colors">RRHH</Link>
            <ChevronRight size={14} />
            <span className="text-[var(--text-primary)] font-semibold">Documentos Empresa</span>
          </div>
          <Link
            href="/dashboard/empresa/documentos"
            className="flex items-center gap-2 text-xs font-semibold bg-[var(--primary)] text-white px-3 py-1.5 rounded-md hover:opacity-90 transition-opacity"
          >
            <Upload size={13} /> Cargar documento
          </Link>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 pt-8">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center"><Building2 size={18} /></div>
            <div>
              <h1 className="text-xl font-bold">Cumplimiento Documental Laboral</h1>
              <p className="text-xs text-[var(--text-secondary)]">Documentos exigidos por la normativa laboral chilena, contrastados con los cargados en Mi Empresa.</p>
            </div>
          </div>
          {!loading && (
            <div className="text-right shrink-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Obligatorios</p>
              <p className={`text-2xl font-black ${cumplidos === obligatorios.length ? "text-emerald-500" : "text-amber-500"}`}>
                {cumplidos}/{obligatorios.length}
              </p>
            </div>
          )}
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 size={24} className="animate-spin text-[var(--text-muted)]" /></div>
        ) : (
          <>
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <div className="h-px flex-1 bg-[var(--border-subtle)]" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] px-2">Documentos Legalmente Requeridos</span>
                <div className="h-px flex-1 bg-[var(--border-subtle)]" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {obligatorios.map((cat) => {
                  const doc = buscarDocumento(docs, cat.match);
                  const CatIcon = cat.icon;
                  return (
                    <div key={cat.key} className={`bg-[var(--bg-surface)] border rounded-xl p-4 ${doc ? "border-[var(--border-default)]" : "border-amber-500/30 bg-amber-500/5"}`}>
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${doc ? "bg-emerald-500/10 text-emerald-500" : "bg-amber-500/10 text-amber-500"}`}>
                            <CatIcon size={15} />
                          </div>
                          <span className={`text-[9px] font-bold px-2 py-0.5 rounded-md border ${doc ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" : "bg-amber-500/10 text-amber-600 border-amber-500/20"}`}>
                            {doc ? "Cargado" : "Pendiente"}
                          </span>
                        </div>
                        <span className="text-[9px] font-mono text-[var(--text-muted)] text-right">{cat.normativa}</span>
                      </div>
                      <p className="text-sm font-semibold text-[var(--text-primary)] mb-2">{cat.label}</p>
                      {doc ? (
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-[var(--text-muted)]">
                            {doc.fechaEmision ? `Emitido ${fechaCL(doc.fechaEmision)}` : "Sin fecha de emisión"}
                          </span>
                          {doc.archivoURL && (
                            <a href={doc.archivoURL} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-[10px] font-bold text-blue-500 hover:text-blue-600 transition-colors">
                              <ExternalLink size={10} /> Ver
                            </a>
                          )}
                        </div>
                      ) : (
                        <Link href="/dashboard/empresa/documentos" className="w-full flex items-center justify-center gap-2 text-[10px] font-bold text-amber-600 border border-amber-500/30 rounded-lg py-2 hover:bg-amber-500/10 transition-colors">
                          <Upload size={11} /> Cargar en Mi Empresa
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="h-px flex-1 bg-[var(--border-subtle)]" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] px-2">Documentos Complementarios</span>
                <div className="h-px flex-1 bg-[var(--border-subtle)]" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {CATEGORIAS_BASE.filter((c) => !c.required).map((cat) => {
                  const doc = buscarDocumento(docs, cat.match);
                  const CatIcon = cat.icon;
                  return (
                    <div key={cat.key} className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-4 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${doc ? "bg-emerald-500/10 text-emerald-500" : "bg-[var(--bg-elevated)] text-[var(--text-muted)]"}`}>
                          <CatIcon size={15} />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-[var(--text-primary)]">{cat.label}</p>
                          <p className="text-[10px] text-[var(--text-muted)]">{cat.normativa}</p>
                        </div>
                      </div>
                      {doc?.archivoURL ? (
                        <a href={doc.archivoURL} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-[10px] font-bold px-3 py-1.5 rounded-md border border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/10 transition-colors">
                          <ExternalLink size={11} /> Ver
                        </a>
                      ) : (
                        <Link href="/dashboard/empresa/documentos" className="flex items-center gap-1.5 text-[10px] font-bold px-3 py-1.5 rounded-md border border-[var(--border-default)] hover:bg-[var(--bg-elevated)] transition-colors text-[var(--text-secondary)]">
                          <Upload size={11} /> Cargar
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
