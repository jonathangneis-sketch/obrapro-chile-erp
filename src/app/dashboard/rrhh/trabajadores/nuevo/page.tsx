"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { Save, UserPlus, Briefcase, FileText, Loader2, Phone, CreditCard, HeartPulse, Building2 } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { Timestamp } from "firebase/firestore";
import { BackLink } from "@/components/kernel/BackLink";
import { validarRut, formatearRut } from "@/lib/utils";
import { ProyectoRepository } from "@/lib/repositories/ProyectoRepository";
import type { Proyecto } from "@/lib/domain/proyectos/models";

// ── Catálogos previsionales Chile 2025 ─────────────────────────────────────
const AFPS = [
  { value: "capital",   label: "AFP Capital",    tasa: 11.44 },
  { value: "cuprum",    label: "AFP Cuprum",     tasa: 11.44 },
  { value: "habitat",   label: "AFP Habitat",    tasa: 11.27 },
  { value: "modelo",    label: "AFP Modelo",     tasa: 10.58 },
  { value: "planvital", label: "AFP PlanVital",  tasa: 11.16 },
  { value: "provida",   label: "AFP ProVida",    tasa: 11.45 },
  { value: "uno",       label: "AFP Uno",        tasa: 10.65 },
];

const ISAPRES = [
  { value: "banmedica",  label: "Banmédica" },
  { value: "colmena",    label: "Colmena" },
  { value: "consalud",   label: "Consalud" },
  { value: "cruzblanca", label: "Cruz Blanca" },
  { value: "mas_vida",   label: "Más Vida" },
  { value: "nueva_mas_vida", label: "Nueva Más Vida" },
  { value: "esencial",   label: "Esencial" },
];

const BANCOS = [
  "BancoEstado", "Banco de Chile", "Santander", "BCI", "Scotiabank",
  "BICE", "Itaú", "Security", "Ripley", "Falabella",
  "Coopeuch", "Tenpo", "MACH",
];

export default function NuevoTrabajadorPage() {
  const { sesion } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [proyectos, setProyectos] = useState<Proyecto[]>([]);

  useEffect(() => {
    ProyectoRepository.getAll().then(setProyectos).catch(() => {
      // No bloqueante — el campo de proyecto es opcional
    });
  }, []);

  // Form State completo
  const [formData, setFormData] = useState({
    // Identificación
    rut: "", nombres: "", apellidos: "",
    profesion: "", nacionalidad: "Chilena", estadoCivil: "soltero",
    sexo: "masculino", genero: "Hombre", fechaNacimiento: "",
    
    // Contacto
    emailEmpresa: "", telefonoEmpresa: "", anexo: "",
    emailPersonal: "", telefonoPersonal: "", direccion: "",
    comuna: "", ciudad: "", 
    contactoEmergNombre: "", contactoEmergTelefono: "",

    // Contrato
    cargoId: "", tipoContrato: "indefinido" as any, sueldoBase: "",
    colacion: "0", movilizacion: "0",
    fechaIngreso: new Date().toISOString().split("T")[0], estado: "activo" as any,
    proyectoId: "", // 🔧 FIX: asignación a obra para Dotación en Terreno
    
    // Previsión e Instituciones
    afp: "habitat", prevision: "fonasa", mutual: "achs",
    nombreIsapre: "",          // solo cuando prevision === "isapre"
    valorPlanSalud: "0",
    numeroCargas: "0",
    
    // Bancario
    banco: "", tipoCuenta: "vista", numeroCuenta: "",

    // Adicional
    acercaDe: "", alergiasEnfermedades: ""
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    let value = e.target.value;
    if (e.target.name === "rut") {
      value = formatearRut(value);
    }
    setFormData((prev) => ({ ...prev, [e.target.name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;

    if (!formData.rut.trim() || !formData.nombres.trim() || !formData.apellidos.trim()) {
      toast.error("Datos incompletos", { description: "Rut, Nombres y Apellidos son obligatorios." });
      return;
    }
    if (!validarRut(formData.rut)) {
      toast.error("RUT Inválido", { description: "El RUT ingresado no es válido o es inventado. Verifica el dígito verificador." });
      return;
    }

    try {
      setLoading(true);

      // 🔧 FIX #2: Validación de RUT duplicado — evita crear el mismo trabajador dos veces
      const trabajadoresExistentes = await rrhhDocumentosApplicationService.listTrabajadores(sesion.organizationId);
      const rutNormalizado = formData.rut.trim().toLowerCase();
      const duplicado = trabajadoresExistentes.find(
        (t) => t.rut?.trim().toLowerCase() === rutNormalizado
      );
      if (duplicado) {
        toast.error("RUT ya registrado", {
          description: `${duplicado.nombres} ${duplicado.apellidos} ya existe con este RUT. Busca su ficha en el directorio.`,
        });
        setLoading(false);
        return;
      }

      const afpSeleccionada = AFPS.find((a) => a.value === formData.afp);
      const dataToSave = {
        rut: formData.rut,
        nombres: formData.nombres,
        apellidos: formData.apellidos,
        profesion: formData.profesion,
        nacionalidad: formData.nacionalidad,
        estadoCivil: formData.estadoCivil as any,
        sexo: formData.sexo as any,
        genero: formData.genero,
        fechaNacimiento: formData.fechaNacimiento ? Timestamp.fromDate(new Date(`${formData.fechaNacimiento}T12:00:00Z`)) : null,
        
        emailEmpresa: formData.emailEmpresa,
        telefonoEmpresa: formData.telefonoEmpresa,
        anexo: formData.anexo,
        emailPersonal: formData.emailPersonal,
        telefonoPersonal: formData.telefonoPersonal,
        direccion: formData.direccion,
        comuna: formData.comuna,
        ciudad: formData.ciudad,

        contactoEmergencia: {
          nombre: formData.contactoEmergNombre,
          telefono: formData.contactoEmergTelefono,
          parentesco: "Familiar"
        },

        cargoId: formData.cargoId,
        tipoContrato: formData.tipoContrato,
        sueldoBase: Number(formData.sueldoBase) || 0,
        colacion: Number(formData.colacion) || 0,
        movilizacion: Number(formData.movilizacion) || 0,
        fechaIngreso: Timestamp.fromDate(new Date(`${formData.fechaIngreso}T12:00:00Z`)),
        estado: formData.estado,

        afp: formData.afp,
        tasaAfp: afpSeleccionada?.tasa ?? 11.27, // tasa vigente 2025
        prevision: formData.prevision,
        mutual: formData.mutual,
        // Si es Isapre, guardamos nombre de la institución; si es Fonasa, vacío
        planSalud: formData.prevision === "isapre" ? (formData.nombreIsapre || "Isapre") : "Fonasa",
        valorPlanSalud: Number(formData.valorPlanSalud) || 0,
        asignacionFamiliar: { tramo: "NO", numeroCargas: Number(formData.numeroCargas) || 0 },
        proyectoId: formData.proyectoId || null, // 🔧 FIX #3: asignación a obra

        datosBancarios: {
          banco: formData.banco,
          tipoCuenta: formData.tipoCuenta as any,
          numeroCuenta: formData.numeroCuenta
        },

        acercaDe: formData.acercaDe,
        alergiasEnfermedades: formData.alergiasEnfermedades
      };

      await rrhhDocumentosApplicationService.crearTrabajador(sesion.organizationId, dataToSave as any);
      toast.success("Trabajador registrado exitosamente");
      router.push("/dashboard/rrhh/trabajadores");
      router.refresh(); 
    } catch (err: any) {
      toast.error("Error al registrar trabajador", { description: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] pb-24 font-sans">
      <div className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BackLink href="/dashboard/rrhh/trabajadores" label="Volver al Directorio" />
          </div>
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="flex items-center gap-2 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg shadow-lg shadow-blue-500/20 transition-colors disabled:opacity-50"
          >
            {loading ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            Guardar Empleado
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 pt-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] mb-1">Registrar Ficha de Empleado</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Completa todos los campos solicitados para dar de alta al colaborador con su ficha integral.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          
          {/* IDENTIFICACIÓN */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden">
            <div className="bg-[var(--bg-base)]/50 border-b border-[var(--border-subtle)] px-6 py-4 flex items-center gap-2">
              <UserPlus size={16} className="text-blue-500" />
              <h2 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">1. Información Básica</h2>
            </div>
            <div className="p-6 grid grid-cols-1 md:grid-cols-4 gap-6">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">RUT (con guión)*</label>
                <input type="text" name="rut" placeholder="12.345.678-9" value={formData.rut} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" required />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Nombres*</label>
                <input type="text" name="nombres" placeholder="Juan Antonio" value={formData.nombres} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" required />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Apellidos*</label>
                <input type="text" name="apellidos" placeholder="Pérez González" value={formData.apellidos} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" required />
              </div>
              
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Fecha de Nacimiento</label>
                <input type="date" name="fechaNacimiento" value={formData.fechaNacimiento} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Nacionalidad</label>
                <input type="text" name="nacionalidad" value={formData.nacionalidad} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Estado Civil</label>
                <select name="estadoCivil" value={formData.estadoCivil} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors appearance-none">
                  <option value="soltero">Soltero(a)</option><option value="casado">Casado(a)</option>
                  <option value="viudo">Viudo(a)</option><option value="divorciado">Divorciado(a)</option>
                  <option value="conviviente_civil">Conviviente Civil</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Sexo / Género</label>
                <div className="flex gap-2">
                  <select name="sexo" value={formData.sexo} onChange={handleChange} className="w-1/2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-2 py-2 text-xs focus:border-blue-500 transition-colors appearance-none">
                    <option value="masculino">Masculino</option><option value="femenino">Femenino</option><option value="otro">Otro</option>
                  </select>
                  <input type="text" name="genero" placeholder="Género" value={formData.genero} onChange={handleChange} className="w-1/2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-2 py-2 text-xs focus:border-blue-500 transition-colors" />
                </div>
              </div>
            </div>
          </div>

          {/* CONTACTO */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden">
            <div className="bg-[var(--bg-base)]/50 border-b border-[var(--border-subtle)] px-6 py-4 flex items-center gap-2">
              <Phone size={16} className="text-blue-500" />
              <h2 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">2. Información de Contacto</h2>
            </div>
            <div className="p-6 grid grid-cols-1 md:grid-cols-4 gap-6">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Teléfono Empresa</label>
                <input type="text" name="telefonoEmpresa" value={formData.telefonoEmpresa} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Email Empresa</label>
                <input type="email" name="emailEmpresa" value={formData.emailEmpresa} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Anexo</label>
                <input type="text" name="anexo" value={formData.anexo} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" />
              </div>
              
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Teléfono Personal</label>
                <input type="text" name="telefonoPersonal" value={formData.telefonoPersonal} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Dirección Completa</label>
                <input type="text" name="direccion" placeholder="Calle, Número, Depto" value={formData.direccion} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" />
              </div>
              
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Comuna</label>
                <input type="text" name="comuna" value={formData.comuna} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Ciudad</label>
                <input type="text" name="ciudad" value={formData.ciudad} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-rose-500 mb-2">Teléfono Emergencia</label>
                <input type="text" name="contactoEmergTelefono" value={formData.contactoEmergTelefono} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Contacto Emergencia</label>
                <input type="text" name="contactoEmergNombre" placeholder="Nombre completo" value={formData.contactoEmergNombre} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" />
              </div>
            </div>
          </div>

          {/* DATOS CONTRACTUALES */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden">
            <div className="bg-[var(--bg-base)]/50 border-b border-[var(--border-subtle)] px-6 py-4 flex items-center gap-2">
              <Briefcase size={16} className="text-blue-500" />
              <h2 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">3. Datos Contractuales</h2>
            </div>
            <div className="p-6 grid grid-cols-1 md:grid-cols-4 gap-6">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Profesión</label>
                <input type="text" name="profesion" placeholder="Sin profesión" value={formData.profesion} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Cargo</label>
                <input type="text" name="cargoId" placeholder="Ej: Jefe de Obra, Técnico" value={formData.cargoId} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Fecha de Ingreso</label>
                <input type="date" name="fechaIngreso" value={formData.fechaIngreso} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Tipo de Contrato</label>
                <select name="tipoContrato" value={formData.tipoContrato} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors appearance-none">
                  <option value="indefinido">Indefinido</option>
                  <option value="plazo_fijo">Plazo Fijo</option>
                  <option value="por_faena">Por Faena</option>
                  <option value="subcontrato">Subcontrato</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Sueldo Base ($)</label>
                <input type="number" name="sueldoBase" placeholder="500000" value={formData.sueldoBase} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Bono Colación ($)</label>
                <input type="number" name="colacion" placeholder="0" value={formData.colacion} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Bono Movilización ($)</label>
                <input type="number" name="movilizacion" placeholder="0" value={formData.movilizacion} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" />
              </div>

              {/* 🔧 FIX #3: Asignación a proyecto/obra — activa el contador de Dotación en Terreno */}
              <div className="md:col-span-4">
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">
                  <Building2 size={12} className="inline mr-1" />
                  Obra / Proyecto Asignado <span className="text-[var(--text-muted)] font-normal">(opcional)</span>
                </label>
                <select
                  name="proyectoId"
                  value={formData.proyectoId}
                  onChange={handleChange}
                  className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors appearance-none"
                >
                  <option value="">Sin asignación a obra específica</option>
                  {proyectos.map((p) => (
                    <option key={p.id} value={p.id}>{p.nombre}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* BANCARIO E INSTITUCIONES */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden">
              <div className="bg-[var(--bg-base)]/50 border-b border-[var(--border-subtle)] px-6 py-4 flex items-center gap-2">
                <CreditCard size={16} className="text-blue-500" />
                <h2 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">4. Info Bancaria</h2>
              </div>
              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Banco</label>
                  <select name="banco" value={formData.banco} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors appearance-none">
                    <option value="">Seleccionar banco…</option>
                    {BANCOS.map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Tipo de Cuenta</label>
                  <select name="tipoCuenta" value={formData.tipoCuenta} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors appearance-none">
                    <option value="vista">Cuenta Vista</option>
                    <option value="corriente">Cuenta Corriente</option>
                    <option value="ahorro">Ahorro</option>
                    <option value="rut">Cuenta RUT</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Número Cuenta</label>
                  <input type="text" name="numeroCuenta" value={formData.numeroCuenta} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" />
                </div>
              </div>
            </div>

            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden">
              <div className="bg-[var(--bg-base)]/50 border-b border-[var(--border-subtle)] px-6 py-4 flex items-center gap-2">
                <HeartPulse size={16} className="text-blue-500" />
                <h2 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">5. Previsión y Salud</h2>
              </div>
              <div className="p-6 grid grid-cols-2 gap-4">

                {/* 🔧 FIX #1: AFP con tasa vigente 2025 visible */}
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">AFP</label>
                  <select name="afp" value={formData.afp} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors appearance-none">
                    {AFPS.map((a) => (
                      <option key={a.value} value={a.value}>{a.label} ({a.tasa}%)</option>
                    ))}
                  </select>
                  <p className="text-[10px] text-[var(--text-muted)] mt-1">
                    Tasa cotización: {AFPS.find(a => a.value === formData.afp)?.tasa ?? "—"}% + SIS empleador
                  </p>
                </div>

                {/* 🔧 FIX #1: Salud — Fonasa o selector de Isapre real */}
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Sistema de Salud</label>
                  <select name="prevision" value={formData.prevision} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors appearance-none">
                    <option value="fonasa">Fonasa (7% del sueldo imponible)</option>
                    <option value="isapre">Isapre (cotización pactada)</option>
                  </select>
                </div>

                {/* Selector de Isapre — aparece solo si elige Isapre */}
                {formData.prevision === "isapre" && (
                  <div className="col-span-2">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Isapre</label>
                    <select name="nombreIsapre" value={formData.nombreIsapre} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors appearance-none">
                      <option value="">Seleccionar Isapre…</option>
                      {ISAPRES.map((i) => <option key={i.value} value={i.value}>{i.label}</option>)}
                    </select>
                  </div>
                )}

                {/* Valor del plan solo relevante en Isapre */}
                {formData.prevision === "isapre" && (
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Valor cotización pactada ($)</label>
                    <input type="number" name="valorPlanSalud" placeholder="0" value={formData.valorPlanSalud} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" />
                    <p className="text-[10px] text-[var(--text-muted)] mt-1">Monto mensual que el trabajador paga a la Isapre</p>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Cargas Familiares</label>
                  <input type="number" name="numeroCargas" value={formData.numeroCargas} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors" />
                </div>
              </div>
            </div>
          </div>

          {/* ADICIONAL */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden">
            <div className="bg-[var(--bg-base)]/50 border-b border-[var(--border-subtle)] px-6 py-4 flex items-center gap-2">
              <FileText size={16} className="text-blue-500" />
              <h2 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">6. Información Adicional</h2>
            </div>
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Acerca del Empleado</label>
                <textarea name="acercaDe" rows={3} value={formData.acercaDe} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors resize-none" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Enfermedades o Alergias</label>
                <textarea name="alergiasEnfermedades" rows={3} value={formData.alergiasEnfermedades} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-sm focus:border-blue-500 transition-colors resize-none" />
              </div>
            </div>
          </div>
          
          <div className="flex justify-end gap-3 pt-4">
            <Link
              href="/dashboard/rrhh/trabajadores"
              className="px-6 py-2 rounded-lg text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] border border-transparent hover:border-[var(--border-default)] transition-all"
            >
              Cancelar
            </Link>
            <button
              onClick={handleSubmit}
              disabled={loading}
              className="flex items-center gap-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg shadow-lg shadow-blue-500/20 transition-colors disabled:opacity-50"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : "Guardar Ficha"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
