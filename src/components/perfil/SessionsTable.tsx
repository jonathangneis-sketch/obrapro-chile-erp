"use client";

import React, { useState } from "react";
import { Laptop, Smartphone, Globe, ShieldAlert, LogOut } from "lucide-react";
import { toast } from "sonner";

interface Session {
  deviceId: string;
  deviceType: "desktop" | "mobile";
  browser: string;
  os: string;
  ip: string;
  location: string;
  lastActivity: string;
  isCurrent: boolean;
  isNewIp: boolean;
}

const mockSessions: Session[] = [
  {
    deviceId: "dev-1",
    deviceType: "desktop",
    browser: "Chrome 115",
    os: "Windows",
    ip: "190.168.1.1",
    location: "Santiago, Chile",
    lastActivity: "Hace un momento",
    isCurrent: true,
    isNewIp: false,
  },
  {
    deviceId: "dev-2",
    deviceType: "mobile",
    browser: "Safari 16",
    os: "iOS",
    ip: "190.168.1.1",
    location: "Santiago, Chile",
    lastActivity: "Ayer, 20:45",
    isCurrent: false,
    isNewIp: false,
  },
  {
    deviceId: "dev-3",
    deviceType: "desktop",
    browser: "Firefox 114",
    os: "Windows",
    ip: "201.21.34.12",
    location: "Valparaíso, Chile",
    lastActivity: "Hace 3 días",
    isCurrent: false,
    isNewIp: true,
  }
];

export function SessionsTable() {
  const [sessions, setSessions] = useState<Session[]>(mockSessions);
  const [isRevoking, setIsRevoking] = useState<string | null>(null);

  const handleRevoke = (deviceId: string) => {
    setIsRevoking(deviceId);
    // Simular API POST /api/v1/users/{id}/sessions/revoke
    setTimeout(() => {
      setSessions(prev => prev.filter(s => s.deviceId !== deviceId));
      setIsRevoking(null);
      toast.success("Sesión cerrada correctamente.");
    }, 1000);
  };

  const handleRevokeAll = () => {
    if (confirm("¿Estás seguro de que quieres cerrar todas las demás sesiones? Se forzará el cierre de sesión en todos los demás dispositivos.")) {
      setSessions(prev => prev.filter(s => s.isCurrent));
      toast.success("Todas las demás sesiones han sido revocadas.");
    }
  };

  return (
    <div className="bg-white dark:bg-[#050505] rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 overflow-hidden" data-testid="sessions-table">
      <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex justify-between items-center">
        <div>
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">Sesiones Activas</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400">Dispositivos donde tienes una sesión iniciada actualmente.</p>
        </div>
        {sessions.length > 1 && (
          <button 
            onClick={handleRevokeAll}
            data-testid="revoke-all-sessions"
            className="text-sm font-bold text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 px-4 py-2 border border-red-200 dark:border-red-900/50 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
          >
            Cerrar Otras Sesiones
          </button>
        )}
      </div>

      <div className="divide-y divide-gray-100 dark:divide-gray-800">
        {sessions.map((session) => (
          <div key={session.deviceId} data-testid="session-row" className="p-4 sm:p-6 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between hover:bg-gray-50/50 dark:hover:bg-gray-800/20 transition-colors">
            
            <div className="flex gap-4 items-start">
              <div className={`p-3 rounded-xl ${session.isCurrent ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400'}`}>
                {session.deviceType === 'desktop' ? <Laptop size={24} /> : <Smartphone size={24} />}
              </div>
              
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-bold text-gray-900 dark:text-white">
                    {session.os} • {session.browser}
                  </span>
                  {session.isCurrent && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400">
                      Dispositivo Actual
                    </span>
                  )}
                  {session.isNewIp && (
                    <span className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-500">
                      <ShieldAlert size={12} /> IP Nueva
                    </span>
                  )}
                </div>
                
                <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 text-sm text-gray-500 dark:text-gray-400 font-medium">
                  <span className="flex items-center gap-1"><Globe size={14} /> {session.ip}</span>
                  <span className="hidden sm:inline">•</span>
                  <span>{session.location}</span>
                  <span className="hidden sm:inline">•</span>
                  <span>{session.lastActivity}</span>
                </div>
              </div>
            </div>

            {!session.isCurrent && (
              <button 
                onClick={() => handleRevoke(session.deviceId)}
                disabled={isRevoking === session.deviceId}
                className="flex items-center gap-2 text-sm font-bold text-gray-600 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50 transition-colors w-full sm:w-auto justify-center sm:justify-start px-4 py-2 sm:p-0 rounded-lg sm:rounded-none border sm:border-0 border-gray-200 dark:border-gray-700 mt-2 sm:mt-0"
              >
                <LogOut size={16} />
                {isRevoking === session.deviceId ? "Cerrando..." : "Cerrar Sesión"}
              </button>
            )}
          </div>
        ))}

        {sessions.length === 0 && (
          <div className="p-8 text-center text-gray-500 font-medium">
            No se encontraron sesiones.
          </div>
        )}
      </div>
    </div>
  );
}
