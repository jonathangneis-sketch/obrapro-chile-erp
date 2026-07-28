"use client";

import React from "react";
import { Settings, Users, Shield, Bell, CreditCard, Box } from "lucide-react";

export default function ConfiguracionPage() {
  return (
    <div className="h-full flex flex-col bg-white">
      <div className="border-b border-gray-200 px-6 py-4 bg-white shrink-0">
        <h1 className="text-2xl font-bold text-gray-900">Configuración del Sistema</h1>
        <p className="text-sm text-gray-500 mt-1">Gestiona los parámetros globales, usuarios y permisos de la plataforma</p>
      </div>
      
      <div className="flex-1 overflow-auto p-6 bg-gray-50">
        <div className="max-w-5xl mx-auto">
          
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            
            {/* Tarjeta Usuarios */}
            <div className="bg-white border border-gray-200 rounded-xl p-6 hover:shadow-md hover:border-blue-300 transition-all cursor-pointer group">
              <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center mb-4 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                <Users size={24} />
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">Equipo y Usuarios</h3>
              <p className="text-sm text-gray-500 mb-4">Administra los miembros del equipo, invitaciones y contraseñas.</p>
              <span className="text-sm font-semibold text-blue-600 group-hover:underline">Gestionar equipo &rarr;</span>
            </div>

            {/* Tarjeta Permisos */}
            <div className="bg-white border border-gray-200 rounded-xl p-6 hover:shadow-md hover:border-emerald-300 transition-all cursor-pointer group">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-lg flex items-center justify-center mb-4 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                <Shield size={24} />
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">Roles y Accesos</h3>
              <p className="text-sm text-gray-500 mb-4">Define políticas de seguridad, permisos por módulo (RBAC) y roles.</p>
              <span className="text-sm font-semibold text-emerald-600 group-hover:underline">Configurar roles &rarr;</span>
            </div>

            {/* Tarjeta Proyectos Base */}
            <div className="bg-white border border-gray-200 rounded-xl p-6 hover:shadow-md hover:border-purple-300 transition-all cursor-pointer group">
              <div className="w-12 h-12 bg-purple-50 text-purple-600 rounded-lg flex items-center justify-center mb-4 group-hover:bg-purple-600 group-hover:text-white transition-colors">
                <Box size={24} />
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">Parámetros Maestros</h3>
              <p className="text-sm text-gray-500 mb-4">Configura leyes sociales (Leyes), IPC, UTM y parámetros por defecto.</p>
              <span className="text-sm font-semibold text-purple-600 group-hover:underline">Ver parámetros &rarr;</span>
            </div>

            {/* Tarjeta Facturación */}
            <div className="bg-white border border-gray-200 rounded-xl p-6 hover:shadow-md hover:border-amber-300 transition-all cursor-pointer group">
              <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-lg flex items-center justify-center mb-4 group-hover:bg-amber-600 group-hover:text-white transition-colors">
                <CreditCard size={24} />
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">Suscripción y Pagos</h3>
              <p className="text-sm text-gray-500 mb-4">Revisa el uso de licencias, facturas emitidas y método de pago (Stripe).</p>
              <span className="text-sm font-semibold text-amber-600 group-hover:underline">Ver facturación &rarr;</span>
            </div>

            {/* Tarjeta Notificaciones */}
            <div className="bg-white border border-gray-200 rounded-xl p-6 hover:shadow-md hover:border-rose-300 transition-all cursor-pointer group">
              <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-lg flex items-center justify-center mb-4 group-hover:bg-rose-600 group-hover:text-white transition-colors">
                <Bell size={24} />
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">Notificaciones (Alertas)</h3>
              <p className="text-sm text-gray-500 mb-4">Reglas de alerta por atrasos (SPI), quiebres de stock y reportes automáticos.</p>
              <span className="text-sm font-semibold text-rose-600 group-hover:underline">Configurar alertas &rarr;</span>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
