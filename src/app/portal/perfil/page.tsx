"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { 
  User, Briefcase, ShieldCheck, Landmark, Info, Wallet, RefreshCw,
  PhoneCall, HeartPulse, FileText, Calendar, Lock, KeyRound, Pencil, Save, X, AlertCircle
} from "lucide-react";
import { usePortalSession } from "@/hooks/usePortalSession";
import { FirmaSeguraModal } from "@/components/portal/FirmaSeguraModal";
import { toast } from "sonner";

interface PerfilDTO {
  trabajador: {
    nombres: string; apellidos: string; rut: string; cargo: string | null; estado: string;
    tipoContrato: string; fechaIngreso: string | null; 
    
    // Información Básica
    profesion: string | null;
    fechaNacimiento: string | null;
    nacionalidad: string | null;
    estadoCivil: string | null;
    sexo: string | null;
    genero: string | null;
    
    // Contacto
    emailEmpresa: string | null;
    emailPersonal: string | null;
    telefonoEmpresa: string | null;
    telefonoPersonal: string | null;
    anexo: string | null;
    direccion: string | null;
    comuna: string | null;
    ciudad: string | null;
    contactoEmergencia: { nombre: string; telefono: string; parentesco: string } | null;

    // Sueldo base — ver nota en la sección "INFORMACIÓN BANCARIA": se muestra
    // acá aunque no sea editable porque ya es visible en /portal/remuneraciones.
    sueldoBase: number | null;

    // Previsión y Salud
    afp: string | null;
    prevision: string | null;
    mutual: string | null;
    planSalud: string | null;
    valorPlanSalud: number | null;
    cargasFamiliares: number;

    // Información Adicional
    alergiasEnfermedades: string | null;
    acercaDe: string | null;

    cuentaDeposito: { banco: string; tipoCuenta: string; numeroCuenta: string } | null;
  };
  empresa: { nombre: string; rut: string };
}

export default function PerfilPage() {
  const router = useRouter();
  const { user, cargando: cargandoSesion, authFetch, salir } = usePortalSession();

  const [perfil, setPerfil] = useState<PerfilDTO | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // PIN State
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [hasPin, setHasPin] = useState(false);

  // Edit State
  const [isEditing, setIsEditing] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [formData, setFormData] = useState({
    emailPersonal: "",
    telefonoPersonal: "",
    direccion: "",
    comuna: "",
    ciudad: "",
    contactoEmergenciaNombre: "",
    contactoEmergenciaParentesco: "",
    contactoEmergenciaTelefono: "",
    alergiasEnfermedades: "",
  });

  useEffect(() => {
    if (!cargandoSesion && !user) router.replace("/portal/login");
  }, [cargandoSesion, user, router]);

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const res = await authFetch("/api/portal/perfil");
      if (res.status === 401) { await salir(); router.replace("/portal/login"); return; }
      if (!res.ok) {
        const errorText = await res.text();
        console.error("Error del API:", errorText);
        throw new Error("No se pudieron cargar tus datos: " + errorText);
      }
      const json = await res.json();
      setPerfil(json);

      // Populate Form Data
      setFormData({
        emailPersonal: json.trabajador.emailPersonal || "",
        telefonoPersonal: json.trabajador.telefonoPersonal || "",
        direccion: json.trabajador.direccion || "",
        comuna: json.trabajador.comuna || "",
        ciudad: json.trabajador.ciudad || "",
        contactoEmergenciaNombre: json.trabajador.contactoEmergencia?.nombre || "",
        contactoEmergenciaParentesco: json.trabajador.contactoEmergencia?.parentesco || "",
        contactoEmergenciaTelefono: json.trabajador.contactoEmergencia?.telefono || "",
        alergiasEnfermedades: json.trabajador.alergiasEnfermedades || "",
      });

      // El servidor es la única fuente de verdad de si hay PIN configurado —
      // antes esto se leía de `localStorage`, que no dice nada sobre lo que
      // el servidor realmente tiene guardado (ni sobrevive a cambiar de
      // dispositivo).
      setHasPin(Boolean(json.pinConfigurado));
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : "No se pudo cargar tu perfil.");
    } finally { setCargando(false); }
  }, [authFetch, router, salir]);

  useEffect(() => { if (user) void cargarDatos(); }, [user, cargarDatos]);

  const handleSetPin = async (pin: string) => {
    const res = await authFetch("/api/portal/perfil/pin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    });
    const cuerpo = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(cuerpo?.error ?? "No se pudo guardar el PIN.");
      throw new Error(cuerpo?.error ?? "No se pudo guardar el PIN.");
    }
    setHasPin(true);
    setIsPinModalOpen(false);
    toast.success("PIN de Firma Electrónica configurado correctamente.");
  };

  const handleGuardar = async () => {
    setGuardando(true);
    try {
      const payload = {
        emailPersonal: formData.emailPersonal,
        telefonoPersonal: formData.telefonoPersonal,
        direccion: formData.direccion,
        comuna: formData.comuna,
        ciudad: formData.ciudad,
        contactoEmergencia: {
          nombre: formData.contactoEmergenciaNombre,
          parentesco: formData.contactoEmergenciaParentesco,
          telefono: formData.contactoEmergenciaTelefono
        },
        alergiasEnfermedades: formData.alergiasEnfermedades
      };

      const res = await authFetch("/api/portal/perfil", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!res.ok) throw new Error("Error al guardar");
      toast.success("Perfil actualizado correctamente");
      setIsEditing(false);
      await cargarDatos();
    } catch (e) {
      toast.error("Hubo un error al actualizar tus datos");
    } finally {
      setGuardando(false);
    }
  };

  if (cargandoSesion || (cargando && !perfil)) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[50vh]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-[var(--pt-accent-ring)] border-t-[var(--pt-accent)] rounded-full animate-spin" />
          <p className="text-[14px] text-[var(--pt-text-muted)] font-medium">Cargando tu perfil...</p>
        </div>
      </div>
    );
  }

  // Antes acá la guardia era `|| !perfil` sin estado de error, y el `catch` de
  // `cargarDatos` solo hacía `console.error`: ante cualquier fallo de red o un
  // 500 quedaba `cargando=false` + `perfil=null`, el spinner giraba para
  // siempre y el trabajador no tenía forma de saber qué pasó ni de reintentar.
  if (!perfil) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[50vh] p-6">
        <div className="max-w-sm w-full text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[var(--pt-danger-soft)] text-[var(--pt-danger)] flex items-center justify-center mx-auto">
            <AlertCircle size={26} />
          </div>
          <h3 className="text-[17px] font-bold text-[var(--pt-text)]">No pudimos cargar tu perfil</h3>
          <p className="text-[14px] text-[var(--pt-text-muted)] leading-relaxed">
            {error ?? "Revisa tu conexión e inténtalo de nuevo."}
          </p>
          <button
            onClick={() => void cargarDatos()}
            className="inline-flex items-center gap-2 text-[13px] font-bold text-[var(--pt-text)] bg-[var(--pt-accent)] hover:bg-[var(--pt-accent-hover)] rounded-xl px-5 py-2.5 transition-colors"
          >
            <RefreshCw size={15} /> Reintentar
          </button>
        </div>
      </div>
    );
  }

  const t = perfil.trabajador;
  const parseDate = (d: string | null) => d ? new Date(d).toLocaleDateString("es-CL") : "No registrada";

  return (
    <div className="flex-1 p-4 sm:p-8 max-w-5xl mx-auto w-full space-y-6 sm:space-y-8 animate-in fade-in duration-500">
      
      <FirmaSeguraModal
        isOpen={isPinModalOpen}
        onClose={() => setIsPinModalOpen(false)}
        onSuccess={handleSetPin}
        title="Configurar PIN de Firma"
        subtitle="Ingresa un PIN de 4 dígitos. Lo usarás para firmar contratos y liquidaciones de sueldo."
        actionText="GUARDANDO PIN..."
      />

      {/* HEADER FICHA */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-[var(--pt-border)]">
        <div>
          <h2 className="text-[28px] sm:text-[34px] font-black font-sora text-[var(--pt-text)] tracking-widest uppercase">
            FICHA DEL EMPLEADO
          </h2>
          <p className="text-[12px] font-mono text-[var(--pt-text-muted)] mt-2 uppercase tracking-wide">
            REVISA TUS DATOS PERSONALES Y LABORALES REGISTRADOS EN <strong className="text-[var(--pt-text)]">{perfil.empresa.nombre}</strong>.
          </p>
        </div>
        <div className="flex items-center gap-3 self-start md:self-auto">
          {isEditing ? (
            <>
              <button
                onClick={() => setIsEditing(false)}
                disabled={guardando}
                className="flex items-center justify-center gap-2 text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text-muted)] hover:text-[var(--pt-text)] bg-[var(--pt-bg)] hover:pt-card border border-[var(--pt-border)] h-12 px-4 transition-all"
              >
                <X size={16} /> CANCELAR
              </button>
              <button
                onClick={() => void handleGuardar()}
                disabled={guardando}
                className="flex items-center justify-center gap-2 text-[12px] font-mono font-bold uppercase tracking-widest text-[#000] bg-[var(--pt-accent)] hover:bg-[var(--pt-accent-hover)] border border-[var(--pt-accent-ring)] h-12 px-5 transition-all"
              >
                {guardando ? <RefreshCw size={16} className="animate-spin" /> : <Save size={16} />}
                GUARDAR
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setIsEditing(true)}
                className="flex items-center justify-center gap-2 text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-accent)] bg-[var(--pt-accent-soft)] hover:pt-card border border-[var(--pt-accent-ring)] h-12 px-5 transition-all"
              >
                <Pencil size={16} /> EDITAR MIS DATOS
              </button>
            </>
          )}
        </div>
      </div>

      {/* ALERT BOX */}
      <div className="bg-[var(--pt-warn-soft)] border border-[var(--pt-warn-border)] p-5 flex gap-4">
        <Info size={24} className="text-[var(--pt-warn)] shrink-0" />
        <p className="text-[11px] font-mono text-[var(--pt-text-muted)] leading-relaxed uppercase tracking-wide font-bold">
          <strong className="text-[var(--pt-text)]">MANTÉN TUS DATOS DE CONTACTO ACTUALIZADOS.</strong> LOS DATOS LEGALES, PREVISIONALES Y BANCARIOS SOLO PUEDEN SER MODIFICADOS POR RECURSOS HUMANOS. SI ENCUENTRAS UN ERROR EN ELLOS, COMUNÍCATE CON TU ADMINISTRADOR.
        </p>
      </div>

      {/* TOP SUMMARY CARD */}
      <div className="pt-card border border-[var(--pt-border)] p-6 sm:p-8 flex flex-col md:flex-row gap-8 items-start md:items-center relative">
        <div className="absolute top-0 right-0 w-4 h-4 border-t border-r border-[var(--pt-accent)]" />
        <div className="absolute bottom-0 left-0 w-4 h-4 border-b border-l border-[var(--pt-accent)]" />
        
        <div className="w-24 h-24 bg-[var(--pt-accent-soft)] flex items-center justify-center shrink-0 border border-[var(--pt-accent-ring)] relative">
          <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-[var(--pt-accent)]" />
          <div className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-[var(--pt-accent)]" />
          <User size={40} className="text-[var(--pt-accent)]" strokeWidth={1.5} />
        </div>
        <div className="flex-1 space-y-2">
          <h3 className="text-[24px] font-black font-sora text-[var(--pt-text)] uppercase tracking-widest">
            {t.nombres} {t.apellidos}
          </h3>
          <div className="flex items-center gap-3 text-[12px] font-mono uppercase tracking-widest text-[var(--pt-text-muted)]">
            <Briefcase size={14} className="text-[var(--pt-accent)]" /> {t.cargo ?? "SIN CARGO"}
          </div>
          <div className="flex items-center gap-3 text-[12px] font-mono uppercase tracking-widest text-[var(--pt-text-muted)] mt-1">
            <Calendar size={14} className="text-[var(--pt-accent)]" /> INGRESO: {parseDate(t.fechaIngreso)}
          </div>
        </div>
        <div className="w-full md:w-auto bg-[var(--pt-bg)] border border-[var(--pt-border)] p-4 flex flex-col gap-2 min-w-[250px]">
          <DataRowInline label="EMAIL EMPRESA" value={t.emailEmpresa ?? "NO REGISTRADO"} />
          <DataRowInline label="TEL. EMPRESA" value={t.telefonoEmpresa ?? "NO REGISTRADO"} />
          <DataRowInline label="ANEXO" value={t.anexo ?? "-"} />
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        
        {/* SEGURIDAD Y FIRMA ELECTRÓNICA */}
        <div className="lg:col-span-2">
          <SectionCard icon={ShieldCheck} title="SEGURIDAD Y FIRMA ELECTRÓNICA" colorClass="bg-[var(--pt-text)] text-[var(--pt-bg)] border-[var(--pt-border)]">
            <div className="col-span-2 flex flex-col sm:flex-row items-center gap-6 p-2">
              <div className="flex-1 space-y-2">
                <h4 className="text-[14px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)]">FIRMA ELECTRÓNICA AVANZADA</h4>
                <p className="text-[11px] font-mono uppercase tracking-wide text-[var(--pt-text-muted)] leading-relaxed">
                  PARA FIRMAR CONTRATOS, ANEXOS Y LIQUIDACIONES DE SUELDO DIRECTAMENTE DESDE TU CELULAR, 
                  NECESITAS CONFIGURAR UN PIN DE SEGURIDAD DE 4 DÍGITOS.
                </p>
                {hasPin && (
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--pt-ok)] bg-[var(--pt-ok-soft)] border border-[var(--pt-ok-border)] px-3 py-1 mt-2">
                    <ShieldCheck size={14} /> PIN CONFIGURADO Y ACTIVO
                  </div>
                )}
              </div>
              <button
                onClick={() => setIsPinModalOpen(true)}
                className="w-full sm:w-auto flex items-center justify-center gap-2 bg-[var(--pt-text)] hover:bg-[var(--pt-accent)] text-[#000] border border-transparent hover:border-[var(--pt-accent)] px-6 h-12 font-mono font-bold uppercase tracking-widest text-[12px] transition-all active:scale-95"
              >
                <KeyRound size={16} />
                {hasPin ? "CAMBIAR PIN" : "CONFIGURAR PIN"}
              </button>
            </div>
          </SectionCard>
        </div>

        {/* INFORMACIÓN BÁSICA (Bloqueada) */}
        <SectionCard icon={User} title="INFORMACIÓN BÁSICA" colorClass="pt-card border-[var(--pt-border)] text-[var(--pt-text)]">
          <DataRow label="RUT" value={t.rut} />
          <DataRow label="PROFESIÓN" value={t.profesion ?? "SIN PROFESIÓN"} />
          <DataRow label="CARGO" value={t.cargo ?? "SIN CARGO"} />
          <DataRow label="FECHA NAC." value={parseDate(t.fechaNacimiento)} />
          <DataRow label="NACIONALIDAD" value={t.nacionalidad ?? "NO REGISTRADA"} />
          <DataRow label="ESTADO CIVIL" value={t.estadoCivil ? capitalize(t.estadoCivil) : "NO REGISTRADO"} />
          <DataRow label="SEXO" value={t.sexo ? capitalize(t.sexo) : "NO REGISTRADO"} />
          <DataRow label="GÉNERO" value={t.genero ? capitalize(t.genero) : "NO REGISTRADO"} />
        </SectionCard>

        {/* INFORMACIÓN DE CONTACTO (Editable) */}
        <SectionCard icon={PhoneCall} title="INFORMACIÓN DE CONTACTO" colorClass="pt-card border-[var(--pt-border)] text-[var(--pt-text)]">
          <DataRow 
            label="EMAIL PERSONAL" 
            value={t.emailPersonal ?? "NO REGISTRADO"} 
            isEditing={isEditing} name="emailPersonal" formData={formData} setFormData={setFormData} 
          />
          <DataRow 
            label="TEL. PERSONAL" 
            value={t.telefonoPersonal ?? "NO REGISTRADO"} 
            isEditing={isEditing} name="telefonoPersonal" formData={formData} setFormData={setFormData} 
          />
          <DataRow 
            label="DIRECCIÓN" 
            value={t.direccion ?? "NO REGISTRADA"} 
            isEditing={isEditing} name="direccion" formData={formData} setFormData={setFormData} 
          />
          <DataRow 
            label="COMUNA" 
            value={t.comuna ?? "NO REGISTRADA"} 
            isEditing={isEditing} name="comuna" formData={formData} setFormData={setFormData} 
          />
          <DataRow 
            label="CIUDAD" 
            value={t.ciudad ?? "NO REGISTRADA"} 
            isEditing={isEditing} name="ciudad" formData={formData} setFormData={setFormData} 
          />
          
          <div className="col-span-2 pt-4 border-t border-[var(--pt-border)] mt-2">
            <span className="text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text-muted)] block mb-3">CONTACTO DE EMERGENCIA</span>
            {isEditing ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text-muted)] mb-1 block">NOMBRE</label>
                  <input className="w-full bg-[var(--pt-bg)] border border-[var(--pt-border)] px-3 py-2 text-[12px] font-mono uppercase" value={formData.contactoEmergenciaNombre} onChange={e => setFormData({...formData, contactoEmergenciaNombre: e.target.value})} placeholder="NOMBRE COMPLETO" />
                </div>
                <div>
                  <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text-muted)] mb-1 block">PARENTESCO</label>
                  <input className="w-full bg-[var(--pt-bg)] border border-[var(--pt-border)] px-3 py-2 text-[12px] font-mono uppercase" value={formData.contactoEmergenciaParentesco} onChange={e => setFormData({...formData, contactoEmergenciaParentesco: e.target.value})} placeholder="EJ: MADRE, PAREJA" />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text-muted)] mb-1 block">TELÉFONO</label>
                  <input className="w-full bg-[var(--pt-bg)] border border-[var(--pt-border)] px-3 py-2 text-[12px] font-mono uppercase pt-num" value={formData.contactoEmergenciaTelefono} onChange={e => setFormData({...formData, contactoEmergenciaTelefono: e.target.value})} placeholder="+56 9..." />
                </div>
              </div>
            ) : (
              t.contactoEmergencia ? (
                <div className="bg-[var(--pt-bg)] p-4 border border-[var(--pt-border)] flex flex-col gap-1">
                  <div className="font-bold text-[14px] font-mono uppercase tracking-widest text-[var(--pt-text)]">{t.contactoEmergencia.nombre}</div>
                  <div className="text-[11px] text-[var(--pt-text-muted)] font-mono uppercase tracking-widest">{t.contactoEmergencia.parentesco}</div>
                  <div className="text-[11px] text-[var(--pt-text-muted)] font-mono uppercase tracking-widest mt-1 pt-num">TEL: {t.contactoEmergencia.telefono}</div>
                </div>
              ) : (
                <div className="text-[11px] text-[var(--pt-text-muted)] font-mono uppercase tracking-widest bg-[var(--pt-bg)] p-4 border border-[var(--pt-border)]">
                  NO HAY CONTACTO DE EMERGENCIA REGISTRADO.
                </div>
              )
            )}
          </div>
        </SectionCard>

        {/* INFORMACIÓN BANCARIA (Bloqueada) */}
        <SectionCard icon={Landmark} title="INFORMACIÓN BANCARIA" colorClass="pt-card border-[var(--pt-border)] text-[var(--pt-text)]">
          {/* Antes este dato se ocultaba acá "por seguridad", pero
              /portal/remuneraciones ya muestra el sueldo base de cada
              liquidación — esconderlo solo en esta pantalla no protegía nada
              y daba la impresión de que el sistema le escondía al trabajador
              su propio sueldo. */}
          <DataRow
            label="SUELDO BASE"
            value={
              t.sueldoBase != null
                ? t.sueldoBase.toLocaleString("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 })
                : "NO REGISTRADO"
            }
          />
          {t.cuentaDeposito ? (
            <>
              <DataRow label="BANCO" value={t.cuentaDeposito.banco.toUpperCase()} />
              <DataRow label="TIPO DE CUENTA" value={capitalize(t.cuentaDeposito.tipoCuenta).toUpperCase()} />
              <DataRow label="NÚMERO CUENTA" value={t.cuentaDeposito.numeroCuenta} />
              <div className="col-span-2 mt-2 pt-4 border-t border-[var(--pt-border)]">
                <p className="text-[10px] text-[var(--pt-warn)] font-mono uppercase tracking-wide font-bold flex items-start gap-2 leading-relaxed">
                  <Lock size={12} className="text-[var(--pt-warn)] shrink-0 mt-0.5" /> SOLO TÚ VES ESTOS DATOS EN TU PORTAL. SI ESTÁN ERRADOS, AVISA A RECURSOS HUMANOS.
                </p>
              </div>
            </>
          ) : (
            <div className="col-span-2 flex flex-col items-center justify-center py-6 text-center">
              <Wallet size={32} className="text-[var(--pt-text-muted)] mb-3" strokeWidth={1.5} />
              <p className="text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text-muted)]">NO HAY CUENTA BANCARIA REGISTRADA.</p>
              <p className="text-[10px] font-mono uppercase tracking-wide text-[var(--pt-text-soft)] mt-2">AVISA A RECURSOS HUMANOS PARA REGISTRAR TU CUENTA Y RECIBIR TU PAGO POR TRANSFERENCIA.</p>
            </div>
          )}
        </SectionCard>

        {/* PREVISIÓN Y SALUD (Bloqueada) */}
        <SectionCard icon={HeartPulse} title="PREVISIÓN Y SALUD" colorClass="pt-card border-[var(--pt-border)] text-[var(--pt-text)]">
          <DataRow label="AFP" value={t.afp ? t.afp.toUpperCase() : "NO REGISTRADO"} />
          <DataRow label="MUTUAL" value={t.mutual ? t.mutual.toUpperCase() : "NO REGISTRADA"} />
          <DataRow label="SALUD" value={t.prevision ? t.prevision.toUpperCase() : "NO REGISTRADA"} />
          <DataRow label="PLAN DE SALUD" value={t.planSalud ? t.planSalud.toUpperCase() : "NO REGISTRADO"} />
          <DataRow label="VALOR PLAN" value={t.valorPlanSalud ? `${t.valorPlanSalud} UF` : "NO REGISTRADO"} />
          <DataRow label="CARGAS FAMILIARES" value={String(t.cargasFamiliares)} />
        </SectionCard>
        
        {/* INFORMACIÓN ADICIONAL (Alergias Editable) */}
        <div className="lg:col-span-2">
          <SectionCard icon={FileText} title="INFORMACIÓN ADICIONAL" colorClass="pt-card border-[var(--pt-border)] text-[var(--pt-text)]">
            <div className="col-span-2 grid lg:grid-cols-2 gap-6">
              <div className="flex flex-col">
                <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text-muted)] mb-2">ENFERMEDADES O ALERGIAS</span>
                {isEditing ? (
                  <textarea 
                    className="w-full bg-[var(--pt-bg)] border border-[var(--pt-border)] px-3 py-2 text-[12px] font-mono uppercase min-h-[80px]"
                    value={formData.alergiasEnfermedades}
                    onChange={e => setFormData({...formData, alergiasEnfermedades: e.target.value})}
                    placeholder="ESCRIBE ALERGIAS, DIABETES, HIPERTENSIÓN, ETC."
                  />
                ) : (
                  <div className="bg-[var(--pt-bg)] border border-[var(--pt-border)] p-4 text-[12px] font-mono uppercase tracking-wide text-[var(--pt-text)] min-h-[80px]">
                    {t.alergiasEnfermedades || "NINGUNA DECLARADA."}
                  </div>
                )}
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text-muted)] mb-2">ACERCA DEL EMPLEADO (RRHH)</span>
                <div className="bg-[var(--pt-bg)] border border-[var(--pt-border)] p-4 text-[12px] font-mono uppercase tracking-wide text-[var(--pt-text-muted)] min-h-[80px]">
                  {t.acercaDe || "SIN INFORMACIÓN ADICIONAL."}
                </div>
              </div>
            </div>
          </SectionCard>
        </div>

      </div>
    </div>
  );
}

// -------------------------------------------------------------------------
// COMPONENTES DE APOYO
// -------------------------------------------------------------------------

function SectionCard({ icon: Icon, title, colorClass, children }: { icon: any, title: string, colorClass: string, children: React.ReactNode }) {
  return (
    <div className="pt-card border border-[var(--pt-border)] flex flex-col transition-all h-full">
      <div className="flex items-center gap-3 px-6 py-4 border-b border-[var(--pt-border)] bg-[var(--pt-bg)]">
        <div className={`w-10 h-10 flex items-center justify-center border ${colorClass}`}>
          <Icon size={18} strokeWidth={1.5} />
        </div>
        <h3 className="text-[14px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)]">{title}</h3>
      </div>
      <div className="p-6 grid grid-cols-2 gap-y-6 gap-x-4 flex-1">
        {children}
      </div>
    </div>
  );
}

function DataRow({ label, value, isEditing = false, name, formData, setFormData }: any) {
  return (
    <div className="flex flex-col col-span-2 sm:col-span-1">
      <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text-muted)] mb-1.5">{label}</span>
      {isEditing && name && setFormData ? (
        <input 
          type="text"
          className="bg-[var(--pt-bg)] border border-[var(--pt-border)] px-3 py-2 text-[12px] font-mono font-bold uppercase tracking-wide text-[var(--pt-text)] focus:border-[var(--pt-accent)] outline-none w-full transition-all"
          value={formData[name] || ""}
          onChange={(e) => setFormData({ ...formData, [name]: e.target.value })}
        />
      ) : (
        <span className="text-[13px] font-mono uppercase tracking-wide text-[var(--pt-text)] pt-num">{value}</span>
      )}
    </div>
  );
}

function DataRowInline({ label, value }: { label: string, value: string }) {
  return (
    <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-widest">
      <span className="font-bold text-[var(--pt-text-muted)] mr-4">{label}:</span>
      <span className="font-bold text-[var(--pt-text)] truncate pt-num">{value}</span>
    </div>
  );
}

function capitalize(s: string) {
  if (!s) return "";
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase().replace(/_/g, " ");
}
