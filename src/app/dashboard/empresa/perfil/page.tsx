"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import { Save, Building2, User, MapPin, Phone, Globe, Loader2 } from "lucide-react";
import { toast, Toaster } from "sonner";
import { motion } from "framer-motion";
import { Input } from "@/components/ui/input";

interface EmpresaPerfil {
  razonSocial: string;
  rut: string;
  giro: string;
  codigoActividadSII: string;
  direccion: string;
  comuna: string;
  region: string;
  telefono: string;
  email: string;
  website: string;
  logo: string;
  representanteLegal: string;
  cargoRL: string;
}

const defaultPerfil: EmpresaPerfil = {
  razonSocial: "",
  rut: "",
  giro: "",
  codigoActividadSII: "",
  direccion: "",
  comuna: "",
  region: "",
  telefono: "",
  email: "",
  website: "",
  logo: "",
  representanteLegal: "",
  cargoRL: "",
};

export default function EmpresaPerfilPage() {
  const { user, sesion } = useAuth();
  const [data, setData] = useState<EmpresaPerfil>(defaultPerfil);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");

    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        const perfil = await organizacionRepository.getPerfil(sesion.organizationId);
        if (perfil) {
          setData({ ...defaultPerfil, ...perfil } as EmpresaPerfil);
        }
      } catch (error) {
        console.error("Error cargando perfil", error);
        toast.error("Error al cargar el perfil de la empresa.");
      } finally {
        setLoading(false);
      }
    };

    void fetchData();
  }, [user, sesion]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setData({ ...data, [e.target.name]: e.target.value });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;

    setSaving(true);
    try {
      await organizacionRepository.updatePerfil(sesion.organizationId, data);
      toast.success("Perfil actualizado exitosamente");
    } catch (error) {
      console.error("Error guardando perfil", error);
      toast.error("Error al actualizar el perfil.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="animate-spin text-[var(--text-muted)]" size={32} />
      </div>
    );
  }

  const labelClass = "block mb-2 text-[11px] font-extrabold uppercase tracking-[0.05em] text-[var(--text-secondary)]";

  return (
    <div className="w-full max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <Toaster position="top-right" />

      <div className="mb-8">
        <h1 className="text-3xl font-black tracking-tight text-[var(--text-primary)] mb-2">
          Perfil de Empresa
        </h1>
        <p className="text-[14px] text-[var(--text-secondary)] font-medium">
          Administra la información corporativa principal de tu organización.
        </p>
      </div>

      <motion.form
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        onSubmit={handleSave}
        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden shadow-[0_4px_24px_rgba(0,0,0,0.02)]"
      >
        {/* Identificación Corporativa */}
        <div className="p-8 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3 mb-8">
            <div className="p-2.5 bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] rounded-xl text-[var(--status-info)]">
              <Building2 size={22} strokeWidth={2.5} />
            </div>
            <h2 className="text-lg font-black tracking-tight text-[var(--text-primary)]">
              Identificación Corporativa
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
            <div>
              <label className={labelClass}>Razón Social</label>
              <Input
                name="razonSocial"
                value={data.razonSocial}
                onChange={handleChange}
                required
                className="h-10 text-[13px] font-medium"
              />
            </div>
            <div>
              <label className={labelClass}>RUT Empresa</label>
              <Input
                name="rut"
                value={data.rut}
                onChange={handleChange}
                placeholder="ej. 76.123.456-7"
                required
                className="h-10 text-[13px] font-medium"
              />
            </div>
            <div className="md:col-span-2">
              <label className={labelClass}>Giro o Actividad Económica</label>
              <Input
                name="giro"
                value={data.giro}
                onChange={handleChange}
                className="h-10 text-[13px] font-medium"
              />
            </div>
            <div className="md:col-span-2">
              <label className={labelClass}>Código Actividad Económica (SII)</label>
              <Input
                name="codigoActividadSII"
                value={data.codigoActividadSII}
                onChange={handleChange}
                placeholder="ej. 410000"
                className="h-10 text-[13px] font-medium"
              />
              <p className="mt-2 text-[11.5px] text-[var(--text-muted)] font-medium">
                Default para todas las obras. Cada obra puede tener el suyo propio en su ficha de proyecto.
              </p>
            </div>
          </div>
        </div>

        {/* Localización y Contacto */}
        <div className="p-8 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3 mb-8">
            <div className="p-2.5 bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] rounded-xl text-[var(--status-success)]">
              <MapPin size={22} strokeWidth={2.5} />
            </div>
            <h2 className="text-lg font-black tracking-tight text-[var(--text-primary)]">
              Localización y Contacto
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-6">
            <div className="md:col-span-2 lg:col-span-3">
              <label className={labelClass}>Dirección Casa Matriz</label>
              <Input
                name="direccion"
                value={data.direccion}
                onChange={handleChange}
                className="h-10 text-[13px] font-medium"
              />
            </div>
            <div>
              <label className={labelClass}>Comuna</label>
              <Input
                name="comuna"
                value={data.comuna}
                onChange={handleChange}
                className="h-10 text-[13px] font-medium"
              />
            </div>
            <div>
              <label className={labelClass}>Región</label>
              <Input
                name="region"
                value={data.region}
                onChange={handleChange}
                className="h-10 text-[13px] font-medium"
              />
            </div>
            <div>
              <label className={labelClass}>Teléfono Principal</label>
              <div className="relative">
                <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                <Input
                  name="telefono"
                  type="tel"
                  value={data.telefono}
                  onChange={handleChange}
                  className="h-10 pl-9 text-[13px] font-medium"
                />
              </div>
            </div>
            <div className="md:col-span-2 lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
              <div>
                <label className={labelClass}>Correo Electrónico Comercial</label>
                <Input
                  name="email"
                  type="email"
                  value={data.email}
                  onChange={handleChange}
                  className="h-10 text-[13px] font-medium"
                />
              </div>
              <div>
                <label className={labelClass}>Sitio Web</label>
                <div className="relative">
                  <Globe size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                  <Input
                    name="website"
                    type="url"
                    value={data.website}
                    onChange={handleChange}
                    placeholder="https://"
                    className="h-10 pl-9 text-[13px] font-medium"
                  />
                </div>
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>URL del Logo</label>
                <Input
                  name="logo"
                  type="url"
                  value={data.logo}
                  onChange={handleChange}
                  placeholder="https://..."
                  className="h-10 text-[13px] font-medium"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Representante Legal */}
        <div className="p-8">
          <div className="flex items-center gap-3 mb-8">
            <div className="p-2.5 bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] rounded-xl text-[var(--status-warning)]">
              <User size={22} strokeWidth={2.5} />
            </div>
            <h2 className="text-lg font-black tracking-tight text-[var(--text-primary)]">
              Representante Legal
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
            <div>
              <label className={labelClass}>Nombre Completo</label>
              <Input
                name="representanteLegal"
                value={data.representanteLegal}
                onChange={handleChange}
                className="h-10 text-[13px] font-medium"
              />
            </div>
            <div>
              <label className={labelClass}>Cargo</label>
              <Input
                name="cargoRL"
                value={data.cargoRL}
                onChange={handleChange}
                placeholder="ej. Gerente General"
                className="h-10 text-[13px] font-medium"
              />
            </div>
          </div>
        </div>

        <div className="px-8 py-5 bg-[var(--bg-elevated)] border-t border-[var(--border-subtle)] flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 bg-[var(--text-primary)] hover:bg-[var(--text-secondary)] text-[var(--bg-surface)] px-7 py-3 rounded-xl text-[14px] font-bold shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-wait"
          >
            {saving ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Save size={18} strokeWidth={2.5} />
            )}
            {saving ? "Guardando..." : "Guardar Cambios"}
          </button>
        </div>
      </motion.form>
    </div>
  );
}
