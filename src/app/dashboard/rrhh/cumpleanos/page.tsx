"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import type { Trabajador } from "@/types/rrhh";
import { nombreCompleto, inicial, cargoLabel, toDate } from "@/lib/shared/trabajador";
import { Cake, ChevronRight, Loader2, Search, Gift, CalendarDays } from "lucide-react";
import Link from "next/link";

const MESES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];

// `fechaNacimiento` es un Timestamp de Firestore, no un string: pasarlo a
// `new Date()` directamente daba Invalid Date y esta página aparecía siempre
// vacía con datos reales. `toDate` normaliza Timestamp/Date/string ISO.
function getMesNacimiento(t: Trabajador): number | null {
  return toDate(t.fechaNacimiento)?.getMonth() ?? null;
}

function getDiaNacimiento(t: Trabajador): number | null {
  return toDate(t.fechaNacimiento)?.getDate() ?? null;
}

export default function CumpleanosPage() {
  const { sesion } = useAuth();
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const mesActual = new Date().getMonth();

  useEffect(() => {
    if (!sesion?.organizationId) return;
    rrhhDocumentosApplicationService
      .listTrabajadoresActivos(sesion.organizationId)
      .then(setTrabajadores)
      .finally(() => setLoading(false));
  }, [sesion]);

  const cumpleanosEsteMes = trabajadores
    .filter((t) => getMesNacimiento(t) === mesActual)
    .sort((a, b) => (getDiaNacimiento(a) ?? 0) - (getDiaNacimiento(b) ?? 0));
  const proximos = trabajadores
    .filter((t) => {
      const mes = getMesNacimiento(t);
      return mes !== null && mes !== mesActual;
    })
    .sort((a, b) => {
      const ma = getMesNacimiento(a) ?? 0;
      const mb = getMesNacimiento(b) ?? 0;
      const diff = (ma - mesActual + 12) % 12;
      const diffB = (mb - mesActual + 12) % 12;
      return diff - diffB;
    });

  const filtered = [...cumpleanosEsteMes, ...proximos].filter((t) =>
    nombreCompleto(t).toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] pb-24 font-sans">
      <div className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center gap-2 text-sm text-[var(--text-secondary)]">
          <Link href="/dashboard/rrhh" className="hover:text-[var(--text-primary)] transition-colors">RRHH</Link>
          <ChevronRight size={14} />
          <span className="text-[var(--text-primary)] font-semibold">Cumpleaños</span>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 pt-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-pink-500/10 text-pink-500 flex items-center justify-center"><Cake size={18} /></div>
          <div>
            <h1 className="text-xl font-bold">Calendario de Cumpleaños</h1>
            <p className="text-xs text-[var(--text-secondary)]">Natalicios del equipo para fomentar el clima laboral.</p>
          </div>
        </div>

        {/* Este mes */}
        {cumpleanosEsteMes.length > 0 && (
          <div className="mb-6 bg-pink-500/5 border border-pink-500/20 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <Gift size={14} className="text-pink-500" />
              <span className="text-xs font-bold text-pink-500 uppercase tracking-wider">🎉 Cumpleaños en {MESES[mesActual]}</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {cumpleanosEsteMes.map((t) => (
                <div key={t.id} className="flex items-center gap-3 bg-[var(--bg-surface)] border border-pink-500/20 rounded-xl p-3">
                  <div className="w-10 h-10 rounded-full bg-pink-500/20 text-pink-500 flex items-center justify-center text-sm font-black shrink-0">
                    {inicial(t)}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[var(--text-primary)]">{nombreCompleto(t)}</p>
                    <p className="text-[10px] text-pink-500 font-medium flex items-center gap-1">
                      <CalendarDays size={9} /> {getDiaNacimiento(t)} de {MESES[mesActual]}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Buscar y todos */}
        <div className="relative mb-4 max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input type="text" placeholder="Buscar..." value={search} onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg py-2 pl-9 pr-4 text-sm placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--primary)]"
          />
        </div>

        {loading ? (
          <div className="flex justify-center py-16"><Loader2 size={24} className="animate-spin text-[var(--text-muted)]" /></div>
        ) : (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl overflow-hidden">
            <div className="grid grid-cols-12 gap-4 px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/60 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              <div className="col-span-5">Colaborador</div>
              <div className="col-span-4">Cargo</div>
              <div className="col-span-3">Fecha de Nacimiento</div>
            </div>
            {filtered.length === 0 ? (
              <div className="text-center py-16 text-[var(--text-secondary)] text-sm">Sin registros de fechas de nacimiento.</div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((t) => {
                  const mes = getMesNacimiento(t);
                  const dia = getDiaNacimiento(t);
                  const esEsteMes = mes === mesActual;
                  return (
                    <div key={t.id} className={`grid grid-cols-12 gap-4 px-4 py-3 items-center transition-colors ${esEsteMes ? "bg-pink-500/5" : "hover:bg-[var(--bg-elevated)]"}`}>
                      <div className="col-span-5 flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${esEsteMes ? "bg-pink-500/20 text-pink-500" : "bg-[var(--bg-elevated)] text-[var(--text-muted)]"}`}>
                          {inicial(t)}
                        </div>
                        <p className="text-sm font-semibold text-[var(--text-primary)]">{nombreCompleto(t)}</p>
                      </div>
                      <div className="col-span-4 text-xs text-[var(--text-secondary)]">{cargoLabel(t.cargoId)}</div>
                      <div className="col-span-3 text-xs text-[var(--text-secondary)]">
                        {mes !== null && dia !== null
                          ? <span className={`font-medium ${esEsteMes ? "text-pink-500" : ""}`}>{dia} de {MESES[mes]}</span>
                          : "—"}
                        {esEsteMes && <span className="ml-2 text-[9px] bg-pink-500/10 text-pink-500 border border-pink-500/20 px-1.5 py-0.5 rounded-md font-bold">Este mes</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
