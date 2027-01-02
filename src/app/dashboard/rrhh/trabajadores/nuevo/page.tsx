"use client";

import { fechaISOChile } from "@/lib/utils/fechaChile";
import React, { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useRouter } from "next/navigation";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { Save, UserPlus, Briefcase, FileText, Loader2, Phone, CreditCard, HeartPulse } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { timestampDesdeFecha } from "@/lib/utils/firestoreTimestamp";
import { validarRut, formatearRut } from "@/lib/utils";
import { normalizarRut } from "@/lib/rut";
import { parseNumeroChile } from "@/lib/utils/numeroChile";
import { ProyectoRepository } from "@/lib/repositories/ProyectoRepository";
import type { Proyecto } from "@/lib/domain/proyectos/models";
import { PLAN_ISAPRE_UF_MAXIMO_CORDURA } from "@/lib/domain/hr/parametrosLiquidacion";
import type { Trabajador, EstadoTrabajador } from "@/types/rrhh";
import {
  B2BHeader,
  B2BButton,
  B2BInput,
  B2BSelect,
  B2BPanel,
} from "@/components/b2b";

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

function SectionTitle({ icon: Icon, title }: { icon: React.ElementType; title: string }) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <div className="w-8 h-8 shrink-0 flex items-center justify-center border border-[var(--text-primary)] bg-[var(--text-primary)]">
        <Icon size={14} className="text-[var(--bg-surface)]" />
      </div>
      <h2 className="text-caption font-mono font-bold text-[var(--text-primary)] uppercase tracking-widest">{title}</h2>
    </div>
  );
}

function Label({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="block text-caption font-mono font-bold text-[var(--text-muted)] uppercase tracking-widest mb-2">{children}</label>
  );
}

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
    sexo: "", genero: "", fechaNacimiento: "",
    
    // Contacto
    emailEmpresa: "", telefonoEmpresa: "", anexo: "",
    emailPersonal: "", telefonoPersonal: "", direccion: "",
    comuna: "", ciudad: "", 
    contactoEmergNombre: "", contactoEmergTelefono: "",

    // Contrato
    cargoId: "", tipoContrato: "indefinido" as Trabajador["tipoContrato"], sueldoBase: "",
    colacion: "0", movilizacion: "0",
    fechaIngreso: fechaISOChile(), estado: "activo" as EstadoTrabajador,
    proyectoId: "", 
    
    // Previsión e Instituciones
    afp: "habitat", prevision: "fonasa", mutual: "achs",
    nombreIsapre: "",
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

    // El sexo se declara en Previred (columna 6) y en el LRE: no se asume.
    if (!formData.sexo) {
      toast.error("Falta el sexo", { description: "Indícalo: se declara en Previred y en el Libro de Remuneraciones." });
      return;
    }
    if (!validarRut(formData.rut)) {
      toast.error("RUT Inválido", { description: "Verifique el dígito verificador." });
      return;
    }

    // Montos escritos como se escriben en Chile ("850.000"). Con `type="number"`
    // el navegador leía "850.000" como 850 y un campo vacío se guardaba como 0.
    const sueldoBase = parseNumeroChile(formData.sueldoBase);
    if (sueldoBase === null || sueldoBase <= 0) {
      toast.error("Falta el sueldo base", {
        description: "Escríbelo en pesos, por ejemplo 850.000. Se usa en el contrato y en la liquidación.",
      });
      return;
    }
    const colacion = parseNumeroChile(formData.colacion) ?? 0;
    const movilizacion = parseNumeroChile(formData.movilizacion) ?? 0;
    const valorPlanSalud = parseNumeroChile(formData.valorPlanSalud) ?? 0;

    setLoading(true);
    try {

      const dataToSave: Omit<Trabajador, "id" | "organizationId"> = {
        // Forma canónica 12345678-5: la misma que deja la carga masiva.
        rut: normalizarRut(formData.rut) ?? formData.rut,
        nombres: formData.nombres.trim(),
        apellidos: formData.apellidos.trim(),
        ...(formData.fechaNacimiento ? { fechaNacimiento: timestampDesdeFecha(new Date(`${formData.fechaNacimiento}T12:00:00Z`)) } : {}),
        nacionalidad: formData.nacionalidad,
        ...(formData.estadoCivil ? { estadoCivil: formData.estadoCivil as Trabajador["estadoCivil"] } : {}),
        ...(formData.sexo ? { sexo: formData.sexo as Trabajador["sexo"] } : {}),
        genero: formData.genero,
        
        // Contacto en el NIVEL SUPERIOR de la ficha, como define `Trabajador`
        // (@/types/rrhh). Antes iba anidado en `contacto: {...}`, un campo que
        // nadie lee: el trabajador quedaba sin correo, sin teléfono y sin
        // dirección, y sus liquidaciones nunca se le enviaban.
        ...(formData.emailEmpresa.trim() && { emailEmpresa: formData.emailEmpresa.trim() }),
        ...(formData.telefonoEmpresa.trim() && { telefonoEmpresa: formData.telefonoEmpresa.trim() }),
        ...(formData.anexo.trim() && { anexo: formData.anexo.trim() }),
        ...(formData.emailPersonal.trim() && { emailPersonal: formData.emailPersonal.trim() }),
        ...(formData.telefonoPersonal.trim() && { telefonoPersonal: formData.telefonoPersonal.trim() }),
        ...(formData.direccion.trim() && { direccion: formData.direccion.trim() }),
        ...(formData.comuna.trim() && { comuna: formData.comuna.trim() }),
        ...(formData.ciudad.trim() && { ciudad: formData.ciudad.trim() }),
        ...((formData.contactoEmergNombre.trim() || formData.contactoEmergTelefono.trim()) && {
          contactoEmergencia: {
            nombre: formData.contactoEmergNombre.trim(),
            telefono: formData.contactoEmergTelefono.trim(),
            parentesco: "",
          },
        }),

        ...(formData.profesion.trim() && { profesion: formData.profesion.trim() }),
        cargoId: formData.cargoId,
        tipoContrato: formData.tipoContrato,
        sueldoBase,
        // Antes se pedían y se descartaban al guardar: el contrato las tomaba en blanco.
        ...(colacion > 0 ? { bonoColacion: colacion } : {}),
        ...(movilizacion > 0 ? { bonoMovilizacion: movilizacion } : {}),
                        fechaIngreso: timestampDesdeFecha(new Date(`${formData.fechaIngreso}T12:00:00Z`)),
        estado: formData.estado,

        afp: formData.afp,
                prevision: formData.prevision as Trabajador["prevision"],
        mutual: formData.mutual as Trabajador["mutual"],
        planSalud: formData.prevision === "isapre" ? (formData.nombreIsapre || "Isapre") : "Fonasa",
        valorPlanSalud,
        asignacionFamiliar: { tramo: "NO", numeroCargas: Number(formData.numeroCargas) || 0 },
        ...(formData.proyectoId.trim() ? { proyectoId: formData.proyectoId.trim() } : {}),

        datosBancarios: {
          banco: formData.banco,
          tipoCuenta: formData.tipoCuenta as NonNullable<Trabajador["datosBancarios"]>["tipoCuenta"],
          numeroCuenta: formData.numeroCuenta
        },

        seguridad: { tieneODI: false, eppEntregado: false },
        acercaDe: formData.acercaDe,
        alergiasEnfermedades: formData.alergiasEnfermedades
      };

      await rrhhDocumentosApplicationService.crearTrabajador(sesion.organizationId, dataToSave);
      toast.success("Trabajador registrado exitosamente");
      router.push("/dashboard/rrhh/trabajadores");
      router.refresh(); 
    } catch (err: unknown) {
      toast.error("No se pudo registrar al trabajador", {
        description: mensajeErrorUsuario(err),
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[var(--bg-base)] text-[var(--text-primary)] pb-24">
      <div className="max-w-6xl mx-auto px-4 @md:px-6 pt-8 space-y-8">
        <B2BHeader 
          title="Registrar nuevo trabajador" 
          subtitle="Completa todos los campos solicitados para dar de alta al colaborador con su ficha integral." 
        >
          <B2BButton onClick={handleSubmit} disabled={loading} icon={loading ? Loader2 : Save} className={loading ? "animate-spin" : ""}>
            {loading ? "Guardando..." : "Guardar ficha"}
          </B2BButton>
        </B2BHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          
          {/* IDENTIFICACIÓN */}
          <B2BPanel relleno="amplio" className="border-[var(--text-primary)]">
            <SectionTitle icon={UserPlus} title="1. Identificación básica" />
            
            <div className="grid grid-cols-1 @xl:grid-cols-2 @5xl:grid-cols-4 gap-6">
              <div>
                <Label htmlFor="trabajador-rut">RUT (con guión)*</Label>
                <B2BInput id="trabajador-rut" name="rut" placeholder="12.345.678-9" value={formData.rut} onChange={handleChange} required />
              </div>
              <div className="@5xl:col-span-2">
                <Label htmlFor="trabajador-nombres">Nombres*</Label>
                <B2BInput id="trabajador-nombres" name="nombres" placeholder="Juan Antonio" value={formData.nombres} onChange={handleChange} required />
              </div>
              <div>
                <Label htmlFor="trabajador-apellidos">Apellidos*</Label>
                <B2BInput id="trabajador-apellidos" name="apellidos" placeholder="Pérez González" value={formData.apellidos} onChange={handleChange} required />
              </div>
              
              <div>
                <Label htmlFor="trabajador-fecha-nacimiento">Fecha Nacimiento</Label>
                <B2BInput id="trabajador-fecha-nacimiento" type="date" name="fechaNacimiento" value={formData.fechaNacimiento} onChange={handleChange} />
              </div>
              <div>
                <Label htmlFor="trabajador-nacionalidad">Nacionalidad</Label>
                <B2BInput id="trabajador-nacionalidad" name="nacionalidad" value={formData.nacionalidad} onChange={handleChange} />
              </div>
              <div>
                <Label htmlFor="trabajador-estado-civil">Estado Civil</Label>
                <B2BSelect id="trabajador-estado-civil" name="estadoCivil" value={formData.estadoCivil} onChange={handleChange}>
                  <option value="soltero">Soltero(a)</option><option value="casado">Casado(a)</option>
                  <option value="viudo">Viudo(a)</option><option value="divorciado">Divorciado(a)</option>
                  <option value="conviviente_civil">Conviviente civil</option>
                </B2BSelect>
              </div>
              <div>
                <Label htmlFor="trabajador-sexo">Sexo / Género</Label>
                {/* Uno bajo otro: lado a lado, cada campo quedaba de 57 px y no se leía. */}
                <div className="grid gap-2">
                  <B2BSelect id="trabajador-sexo" name="sexo" value={formData.sexo} onChange={handleChange} required>
                    <option value="" disabled>Seleccionar…</option>
                    <option value="masculino">Masculino</option><option value="femenino">Femenino</option><option value="otro">Otro</option>
                  </B2BSelect>
                  <B2BInput aria-label="Género (opcional)" name="genero" placeholder="Género (opcional)" value={formData.genero} onChange={handleChange} />
                </div>
              </div>
            </div>
          </B2BPanel>

          {/* CONTACTO */}
          <B2BPanel relleno="amplio" className="border-[var(--text-primary)]">
            <SectionTitle icon={Phone} title="2. Información de contacto" />
            
            <div className="grid grid-cols-1 @xl:grid-cols-2 @5xl:grid-cols-4 gap-6">
              <div>
                <Label htmlFor="trabajador-telefono-empresa">Teléfono Empresa</Label>
                <B2BInput id="trabajador-telefono-empresa" name="telefonoEmpresa" value={formData.telefonoEmpresa} onChange={handleChange} />
              </div>
              <div className="@5xl:col-span-2">
                <Label htmlFor="trabajador-email-empresa">Email Empresa</Label>
                <B2BInput id="trabajador-email-empresa" type="email" name="emailEmpresa" value={formData.emailEmpresa} onChange={handleChange} />
              </div>
              <div>
                <Label htmlFor="trabajador-anexo">Anexo</Label>
                <B2BInput id="trabajador-anexo" name="anexo" value={formData.anexo} onChange={handleChange} />
              </div>
              
              <div>
                <Label htmlFor="trabajador-telefono-personal">Teléfono Personal</Label>
                <B2BInput id="trabajador-telefono-personal" name="telefonoPersonal" value={formData.telefonoPersonal} onChange={handleChange} />
              </div>
              <div className="@5xl:col-span-2">
                <Label htmlFor="trabajador-email-personal">Email Personal (recibe sus liquidaciones)</Label>
                <B2BInput id="trabajador-email-personal" type="email" name="emailPersonal" value={formData.emailPersonal} onChange={handleChange} />
              </div>
              <div className="@xl:col-span-2 @5xl:col-span-3">
                <Label htmlFor="trabajador-direccion">Dirección Completa</Label>
                <B2BInput id="trabajador-direccion" name="direccion" placeholder="Calle, número, depto" value={formData.direccion} onChange={handleChange} />
              </div>
              
              <div>
                <Label htmlFor="trabajador-comuna">Comuna</Label>
                <B2BInput id="trabajador-comuna" name="comuna" value={formData.comuna} onChange={handleChange} />
              </div>
              <div>
                <Label htmlFor="trabajador-ciudad">Ciudad</Label>
                <B2BInput id="trabajador-ciudad" name="ciudad" value={formData.ciudad} onChange={handleChange} />
              </div>
              <div>
                <Label htmlFor="trabajador-contacto-emerg-telefono">Tel. Emergencia</Label>
                <B2BInput id="trabajador-contacto-emerg-telefono" name="contactoEmergTelefono" value={formData.contactoEmergTelefono} onChange={handleChange} className="border-[var(--status-error)] focus:ring-[var(--status-error)]" />
              </div>
              <div>
                <Label htmlFor="trabajador-contacto-emerg-nombre">Contacto Emergencia</Label>
                <B2BInput id="trabajador-contacto-emerg-nombre" name="contactoEmergNombre" placeholder="Nombre completo" value={formData.contactoEmergNombre} onChange={handleChange} />
              </div>
            </div>
          </B2BPanel>

          {/* DATOS CONTRACTUALES */}
          <B2BPanel relleno="amplio" className="border-[var(--text-primary)]">
            <SectionTitle icon={Briefcase} title="3. Datos contractuales" />
            
            <div className="grid grid-cols-1 @xl:grid-cols-2 @5xl:grid-cols-4 gap-6">
              <div>
                <Label htmlFor="trabajador-profesion">Profesión</Label>
                <B2BInput id="trabajador-profesion" name="profesion" placeholder="Sin profesión" value={formData.profesion} onChange={handleChange} />
              </div>
              <div>
                <Label htmlFor="trabajador-cargo-id">Cargo</Label>
                <B2BInput id="trabajador-cargo-id" name="cargoId" placeholder="Ej: jefe de obra" value={formData.cargoId} onChange={handleChange} />
              </div>
              <div>
                <Label htmlFor="trabajador-fecha-ingreso">Fecha de Ingreso</Label>
                <B2BInput id="trabajador-fecha-ingreso" type="date" name="fechaIngreso" value={formData.fechaIngreso} onChange={handleChange} />
              </div>
              <div>
                <Label htmlFor="trabajador-tipo-contrato">Tipo de Contrato</Label>
                <B2BSelect id="trabajador-tipo-contrato" name="tipoContrato" value={formData.tipoContrato} onChange={handleChange}>
                  <option value="indefinido">Indefinido</option>
                  <option value="plazo_fijo">Plazo fijo</option>
                  <option value="por_faena">Por faena</option>
                  <option value="subcontrato">Subcontrato</option>
                </B2BSelect>
              </div>

              <div>
                <Label htmlFor="trabajador-sueldo-base">Sueldo Base ($)</Label>
                <B2BInput id="trabajador-sueldo-base" type="text" inputMode="numeric" name="sueldoBase" placeholder="850.000" required value={formData.sueldoBase} onChange={handleChange} />
              </div>
              <div>
                <Label htmlFor="trabajador-colacion">Bono Colación ($)</Label>
                <B2BInput id="trabajador-colacion" type="text" inputMode="numeric" name="colacion" placeholder="0" value={formData.colacion} onChange={handleChange} />
              </div>
              <div>
                <Label htmlFor="trabajador-movilizacion">Bono Moviliz. ($)</Label>
                <B2BInput id="trabajador-movilizacion" type="text" inputMode="numeric" name="movilizacion" placeholder="0" value={formData.movilizacion} onChange={handleChange} />
              </div>

              <div className="@xl:col-span-2 @5xl:col-span-4">
                <Label htmlFor="trabajador-proyecto-id">Obra / proyecto asignado (opcional)</Label>
                <B2BSelect id="trabajador-proyecto-id" name="proyectoId" value={formData.proyectoId} onChange={handleChange}>
                  <option value="">Sin asignación a obra específica</option>
                  {proyectos.map((p) => (
                    <option key={p.id} value={p.id}>{p.nombre.toUpperCase()}</option>
                  ))}
                </B2BSelect>
              </div>
            </div>
          </B2BPanel>

          <div className="grid grid-cols-1 @4xl:grid-cols-2 gap-6">
            {/* BANCARIO */}
            <B2BPanel relleno="amplio" className="border-[var(--text-primary)]">
              <SectionTitle icon={CreditCard} title="4. Info bancaria" />
              <div className="space-y-4">
                <div>
                  <Label htmlFor="trabajador-banco">Banco</Label>
                  <B2BSelect id="trabajador-banco" name="banco" value={formData.banco} onChange={handleChange}>
                    <option value="">Seleccionar banco…</option>
                    {BANCOS.map((b) => <option key={b} value={b}>{b.toUpperCase()}</option>)}
                  </B2BSelect>
                </div>
                <div>
                  <Label htmlFor="trabajador-tipo-cuenta">Tipo de Cuenta</Label>
                  <B2BSelect id="trabajador-tipo-cuenta" name="tipoCuenta" value={formData.tipoCuenta} onChange={handleChange}>
                    <option value="vista">Cuenta vista</option>
                    <option value="corriente">Cuenta corriente</option>
                    <option value="ahorro">Ahorro</option>
                    <option value="rut">Cuenta RUT</option>
                  </B2BSelect>
                </div>
                <div>
                  <Label htmlFor="trabajador-numero-cuenta">Número Cuenta</Label>
                  <B2BInput id="trabajador-numero-cuenta" name="numeroCuenta" value={formData.numeroCuenta} onChange={handleChange} />
                </div>
              </div>
            </B2BPanel>

            {/* PREVISIÓN */}
            <B2BPanel relleno="amplio" className="border-[var(--text-primary)]">
              <SectionTitle icon={HeartPulse} title="5. Previsión y salud" />
              <div className="grid grid-cols-1 @xl:grid-cols-2 gap-4">
                <div className="min-w-0">
                  <Label htmlFor="trabajador-afp">AFP</Label>
                  <B2BSelect id="trabajador-afp" name="afp" value={formData.afp} onChange={handleChange}>
                    {AFPS.map((a) => (
                      <option key={a.value} value={a.value}>{a.label.toUpperCase()} ({a.tasa}%)</option>
                    ))}
                  </B2BSelect>
                  <p className="text-caption font-mono text-[var(--text-muted)] mt-2 uppercase">
                    Tasa cotización: {AFPS.find(a => a.value === formData.afp)?.tasa ?? "—"}%
                  </p>
                </div>

                <div>
                  <Label htmlFor="trabajador-prevision">Sistema de Salud</Label>
                  <B2BSelect id="trabajador-prevision" name="prevision" value={formData.prevision} onChange={handleChange}>
                    <option value="fonasa">Fonasa (7%)</option>
                    <option value="isapre">Isapre (pactada)</option>
                  </B2BSelect>
                </div>

                {formData.prevision === "isapre" && (
                  <div className="@xl:col-span-2">
                    <Label htmlFor="trabajador-nombre-isapre">Isapre</Label>
                    <B2BSelect id="trabajador-nombre-isapre" name="nombreIsapre" value={formData.nombreIsapre} onChange={handleChange}>
                      <option value="">Seleccionar Isapre…</option>
                      {ISAPRES.map((i) => <option key={i.value} value={i.value}>{i.label.toUpperCase()}</option>)}
                    </B2BSelect>
                  </div>
                )}

                {formData.prevision === "isapre" && (
                  <div>
                    <Label htmlFor="trabajador-valor-plan-salud">Valor del plan (UF)</Label>
                    <B2BInput id="trabajador-valor-plan-salud" type="number" step="0.01" min="0" max={PLAN_ISAPRE_UF_MAXIMO_CORDURA} name="valorPlanSalud" placeholder="Ej: 3,5" value={formData.valorPlanSalud} onChange={handleChange} />
                  </div>
                )}

                <div>
                  <Label htmlFor="trabajador-numero-cargas">Cargas Familiares</Label>
                  <B2BInput id="trabajador-numero-cargas" type="number" name="numeroCargas" value={formData.numeroCargas} onChange={handleChange} />
                </div>
              </div>
            </B2BPanel>
          </div>

          {/* ADICIONAL */}
          <B2BPanel relleno="amplio" className="border-[var(--text-primary)]">
            <SectionTitle icon={FileText} title="6. Info adicional" />
            <div className="grid grid-cols-1 @2xl:grid-cols-2 gap-6">
              <div>
                <Label htmlFor="trabajador-acerca-de">Acerca del Empleado</Label>
                <textarea 
                  id="trabajador-acerca-de" 
                  name="acercaDe" 
                  rows={3} 
                  value={formData.acercaDe} 
                  onChange={handleChange} 
                  className="w-full rounded-lg bg-transparent px-4 py-2 text-cuerpo text-[var(--text-primary)] ring-1 ring-inset ring-[var(--border-strong)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-[var(--text-primary)] resize-none uppercase" 
                />
              </div>
              <div>
                <Label htmlFor="trabajador-alergias-enfermedades">Enfermedades o Alergias</Label>
                <textarea 
                  id="trabajador-alergias-enfermedades" 
                  name="alergiasEnfermedades" 
                  rows={3} 
                  value={formData.alergiasEnfermedades} 
                  onChange={handleChange} 
                  className="w-full rounded-lg bg-transparent px-4 py-2 text-cuerpo text-[var(--text-primary)] ring-1 ring-inset ring-[var(--border-strong)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-[var(--text-primary)] resize-none uppercase" 
                />
              </div>
            </div>
          </B2BPanel>
          
          <div className="flex flex-wrap justify-end gap-4 pt-4">
            <Link href="/dashboard/rrhh/trabajadores">
              <B2BButton variant="outline" type="button">Cancelar</B2BButton>
            </Link>
            <B2BButton onClick={handleSubmit} disabled={loading} icon={loading ? Loader2 : Save}>
              {loading ? "Guardando..." : "Guardar ficha"}
            </B2BButton>
          </div>
        </form>
      </div>
    </div>
  );
}
